import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

test(
  "Five actual offline turns unlock removal for the host and release the guest seat",
  { timeout: 15000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "tycoon-pilot-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    process.env.GAME_DATA = dir;
    for (const f of [
      "api.mjs", "character.js", "languages.js", "world-server.mjs", "special-boards.js",
      "match.mjs",
      "data.js",
      "pilot.mjs",
      "package.json",
    ]) {
      let src = await readFile(new URL("../" + f, import.meta.url), "utf8");
      if (f === "pilot.mjs")
        src = src
          .replace(/grace\s*=\s*15000/, "grace = 20")
          .replace(/stepDelay\s*=\s*1800/, "stepDelay = 10");
      if (f === "match.mjs")
        src = src.replace("random = randomInt", "random = () => 0");
      await writeFile(join(dir, f), src);
    }
    const { api } = await import(pathToFileURL(join(dir, "api.mjs")));
    const server = createServer(api).listen(0, "127.0.0.1");
    const stop = new AbortController();
    t.after(() => {
      stop.abort();
      server.closeAllConnections();
      server.close();
    });
    await once(server, "listening");
    const origin = "http://127.0.0.1:" + server.address().port;
    async function account(name) {
      let cookie = "";
      async function post(route, body = {}, status = 200) {
        const res = await fetch(origin + "/api/" + route, {
          method: "POST",
          headers: { origin, cookie, "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: stop.signal,
        });
        if (res.headers.get("set-cookie"))
          cookie = res.headers.get("set-cookie").split(";")[0];
        const value = await res.json();
        assert.equal(res.status, status, route + " " + JSON.stringify(value));
        return value;
      }
      await post("register", { name, password: "test-only123" });
      async function events() {
        return fetch(origin + "/api/events", {
          headers: { cookie },
          signal: stop.signal,
        });
      }
      return { post, events };
    }
    const host = await account("Host"),
      guest = await account("Guest");
    const { code } = await host.post("create");
    const stream = await host.events();
    await guest.post("join", { code });
    await guest.events();
    await guest.post("logout");
    let buf = "",
      removed = false,
      turns = 0;
    for await (const chunk of stream.body.pipeThrough(
      new TextDecoderStream(),
    )) {
      buf += chunk;
      while (buf.includes("\n\n")) {
        const end = buf.indexOf("\n\n"),
          line = buf.slice(0, end);
        buf = buf.slice(end + 2);
        if (!line.startsWith("data: ")) continue;
        const s = JSON.parse(line.slice(6));
        if (removed) {
          assert.deepEqual(s.users, ["Host"]);
          assert(s.game.over);
          assert(!s.game.owners.includes(1));
          return;
        }
        if (!s.ready || s.online[1] || s.game.turn !== 0) continue;
        const count = s.offlineRounds[1];
        const payload = { code, user: "Guest", epoch: s.epoch };
        if (count === 5) {
          assert.equal(turns, 5);
          await host.post("kick", payload);
          removed = true;
          continue;
        }
        const { phase, rev } = s.game;
        if (phase === "roll") {
          assert.equal(count, turns++);
          await host.post("kick", payload, 409);
        }
        const action = {
          roll: "roll",
          buy: "skip",
          rent: "pay",
          card: "continue",
        }[phase];
        assert(action, phase);
        await host.post("move", { code, action, rev, assets: s.game.card?.[3] === "choose" ? { destination: 0 } : [] });
      }
    }
    assert.fail("Room closed early");
  },
);
