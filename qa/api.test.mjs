import { defaultLook } from "../character.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { join } from "node:path";

test("Local API with temporary accounts", { timeout: 30000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "qa-rooms-"));
  process.env.GAME_DATA = dir;
  process.env.ICE_SERVERS = "[]";
  process.env.CALL_MODE = "relay";
  const { api } = await import("../api.mjs");
  const server = createServer(api).listen(0, "127.0.0.1");
  const controller = new AbortController();
  t.after(() => {
    controller.abort();
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  function client(name) {
    let cookie = "";
    const credentials = { name, password: "test-only123" };
    async function post(route, body = {}, status = 200) {
      const r = await fetch(origin + "/api/" + route, {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const value = await r.json();
      assert.equal(r.status, status, route + " " + JSON.stringify(value));
      if (r.headers.has("set-cookie"))
        cookie = r.headers.get("set-cookie").split(";")[0];
      return value;
    }
    async function events() {
      const r = await fetch(origin + "/api/events", {
        headers: { cookie },
        signal: controller.signal,
      });
      assert.equal(r.status, 200);
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      return async (type = "state", predicate = () => true) => {
        for (;;) {
          while (!buffer.includes("\n\n")) {
            const chunk = await reader.read();
            assert(!chunk.done, "unexpected disconnect");
            buffer += chunk.value;
          }
          const end = buffer.indexOf("\n\n"),
            line = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          if (!line.startsWith("data: ")) continue;
          const msg = JSON.parse(line.slice(6));
          if (msg.type === type && predicate(msg)) return msg;
        }
      };
    }
    return {
      post,
      events,
      credentials,
      register: () => post("register", credentials),
    };
  }
  const [a, b, c, d] = ["सिद्धांत", "Guest02", "Guest03", "Guest04"].map(
    client,
  );
  await t.test(
    "Guest limits, Marathi name, duplicate, wrong password, logout and login",
    async () => {
      await a.post("create", {}, 401);
      await a.post("register", { name: "A", password: "short" }, 400);
      await a.register();
      await b.post("register", a.credentials, 400);
      await a.post("logout");
      assert.equal((await a.post("session")).user, null);
      await a.post("login", { ...a.credentials, password: "invalid123" }, 401);
      await a.post("login", a.credentials);
      assert.equal((await a.post("session")).user, "सिद्धांत");
      await Promise.all([b.register(), c.register(), d.register()]);
    },
  );
  const custom = {...defaultLook, hat:3, glasses:1, gait:4};
  await t.test("Character edits require login, validate options and survive sign-in", async () => {
    await client("Anon").post("character",{character:custom},401);
    for (const value of [null, {}, {...custom,gait:6}, {...custom,hat:"3"}, {...custom,key:1}])
      await a.post("character",{character:value},400);
    await a.post("character",{character:custom});
    await b.post("character",{character:defaultLook});
    await a.post("logout");
    await a.post("login", a.credentials);
    assert.deepEqual((await a.post("session")).character,custom);
  });
  await t.test(
    "Starting budgets are assigned by the host, including new seats",
    async () => {
      for (const startingCash of [0, -5, 1.2, null, "500", 1000000000000])
        await a.post("create", { startingCash }, 400);
      for (const budgets of [[1], [2, -1], [1, 2, 3], [null, 1000], {}])
        await a.post("create", { budgets }, 400);
      const { code } = await a.post("create", {
        capacity: 3,
        startingCash: 9000,
        budgets: [10000, 5000, 1000],
      });
      const stream = await a.events();
      await b.post("join", { code, startingCash: 100000, budgets: [999999] });
      await c.post("join", { code });
      await a.post("resize", { code, capacity: 4 });
      await d.post("join", { code });
      const state = await stream("state", (s) => s.users.length === 4);
      assert.equal(state.game.dragonPrice,30000);
      assert.deepEqual(state.game.players[0].character, custom);
      assert.deepEqual(state.game.players[1].character, defaultLook);
      assert.equal(state.game.players[2].character, undefined);
      await a.post("character",{character:defaultLook},409);
      assert.deepEqual(
        state.game.players.map((p) => p.cash),
        [10000, 5000, 1000, 9000],
      );
      await a.post("leave", { code });
      await stream("ended");
    },
  );
  await t.test("Dragon price and ownership are authoritative across four clients", async () => {
    const {code}=await a.post("create",{capacity:4,startingCash:5000});
    const streams=[await a.events()];
    for (const player of [b,c,d]) {
      await player.post("join",{code});
      streams.push(await player.events());
    }
    await streams[0]("state",s=>s.ready);
    await a.post("move",{code,rev:0,action:"buyDragon",assets:[1]},409);
    let rev=0;
    for (const [to,player,cash] of [[1,b,4000],[2,c,4000],[3,d,2000]]) {
      await a.post("move",{code,rev:rev++,action:"offer",assets:{to,
        give:{cash:0,cards:[],passes:1},take:{cash,cards:[]}}});
      await player.post("move",{code,rev:rev++,action:"accept"});
    }
    await a.post("move",{code,rev:rev++,action:"buyDragon"});
    let since, elapsed;
    for(const stream of streams) {
      const {game,serverNow}=await stream("state",s=>s.game.rev===rev);
      since ??= game.players[0].dragonSince;
      assert(since > 0 && since <= serverNow);
      assert.equal(game.players[0].dragonSince,since);
      assert.equal(game.players[0].dragon,15000);
      assert.equal(game.players[0].cash,0);
    }
    await b.post("move",{code,rev,action:"sellDragon"},409);
    await a.post("move",{code,rev:rev++,action:"sellDragon"});
    for(const stream of streams) {
      const {game}=await stream("state",s=>s.game.rev===rev);
      assert.equal(game.players[0].dragon,undefined);
      elapsed ??= game.players[0].dragonMs;
      assert(elapsed >= 0);
      assert.equal(game.players[0].dragonMs,elapsed);
      assert.equal(game.players[0].dragonSince,undefined);
      assert.equal(game.players[0].cash,15000);
    }
    await a.post("leave",{code});
  });
  await t.test("Lucky Dice gates gameplay and preserves rolls across reconnect", async () => {
    const { code } = await a.post("create", { capacity: 2, lucky: true });
    const host = await a.events();
    await b.post("join", { code });
    await b.events();
    const state = await host("state", s => s.opening);
    assert(!state.ready);
    assert.equal(state.pilot, null);
    const { round, due } = state.opening;
    const request = { code, round, due };
    await a.post("move", { code, rev: 0, action: "roll" }, 409);
    await a.post("resize", { code, capacity: 3 }, 409);
    await a.post("luckyRoll", request);
    await a.post("luckyRoll", request, 409);
    const rolled = await host("state", s => s.opening.dice[0]);
    const refresh = await a.events();
    assert.deepEqual((await refresh()).opening.dice, rolled.opening.dice);
    await b.post("luckyRoll", { ...request, round: 2 }, 409);
    await b.post("luckyRoll", request);
    const reveal = await refresh("state", s => s.opening.phase === "reveal");
    assert(reveal.opening.dice.every(d => d.length === 2));
    assert.equal(reveal.game.rev, 0);
    assert(reveal.game.players.every(p => p.pos === 0));
    await a.post("leave", { code });
  });
  await t.test("Three independent votes enable and restore a bot, even across reconnect", async () => {
    const { code } = await a.post("create", { capacity: 4 });
    const host = await a.events();
    for (const player of [b,c,d]) {
      await player.post("join", { code });
      await player.events();
    }
    const initial = await host("state", s => s.ready);
    const ballot = initial.ballots[0];
    assert.equal(ballot.voters.length, 3);
    const body = { code, user: initial.users[0], enable: true, vote: true,
      version: ballot.version, rev: 0 };
    await a.post("pilotVote", body, 409);
    await b.post("pilotVote", body);
    await b.post("pilotVote", body, 409);
    await b.post("pilotVote", { ...body, vote: false });
    await b.post("pilotVote", body);
    await c.post("pilotVote", body);
    const partial = await host("state", s => s.ballots[0].votes.length === 2);
    assert.equal(partial.pilot, null);
    await d.post("pilotVote", body);
    const bot = await host("state", s => s.ballots[0].automated);
    assert.equal(bot.pilot.remaining, 0);
    assert.equal(bot.pilot.running, true);
    await host("state", s => s.game.rev > 0);
    assert.equal(bot.ballots[0].votes.length, 0);
    await a.post("move", { code, rev: 0, action: "roll" }, 409);
    const again = await a.events();
    assert((await again()).ballots[0].automated);
    const restore = { ...body, enable: false, version: bot.ballots[0].version };
    await a.post("pilotVote", restore, 409);
    await b.post("pilotVote", restore);
    await c.post("pilotVote", restore);
    assert((await again("state", s => s.ballots[0].votes.length === 2)).ballots[0].automated);
    await d.post("pilotVote", restore);
    const restored = await again("state", s => !s.ballots[0]?.automated);
    assert(!restored.pilot);
    await b.post("pilotVote", body, 409);
    await a.post("leave", { code });
  });
  let code, host, guest;
  await t.test(
    "Capacity, normalized code, duplicate join, full vs missing, host only resize",
    async () => {
      for (const roundLimit of [0, -1, 25, 101, "30", false])
        await a.post("create", { roundLimit }, 400);
      for (const capacity of [1, 11, "3"])
        await a.post("create", { capacity }, 400);
      ({ code } = await a.post("create", { capacity: 2 }));
      assert.match(code, /^[0-9A-F]{10}$/);
      host = await a.events();
      await a.post("move", { code, rev: 0, action: "roll" }, 409);
      await b.post("join", { code: "bad" }, 400);
      await b.post(
        "join",
        { code: (code[0] === "0" ? "1" : "0") + code.slice(1) },
        404,
      );
      await b.post("join", {
        code: code.slice(0, 5).toLowerCase() + " - " + code.slice(5),
      });
      await b.post("join", { code });
      await c.post("join", { code }, 409);
      guest = await b.events();
      assert.equal((await guest()).seat, 1);
      await b.post("resize", { code, capacity: 3 }, 403);
      await a.post("resize", { code, capacity: 3 });
      await c.post("join", { code });
      await a.post("resize", { code, capacity: 2 }, 409);
      await a.post("move", { code, rev: 0, action: "roll" }, 409);
    },
  );
  await t.test("Room chat verifies sender and does not advance the game", async () => {
    await a.post("chat", { code, text: "   " }, 400);
    await a.post("chat", { code, text: "a".repeat(301) }, 400);
    await c.post("chat", { code, text: "offline" }, 409);
    await a.post("chat", { code: "wrong", text: "other room" }, 409);
    await a.post("chat", { code, user: "Guest02", text: "  hello  " });
    const { message } = await guest("chat");
    assert.equal(message.text, "hello");
    assert.equal(message.user, a.credentials.name);
    assert.deepEqual((await host("chat")).message, message);
  });
  await t.test(
    "Reconnect replaces old stream, retry changes call epoch and drops previous signals",
    async () => {
      const replacement = await b.events();
      await guest("replaced");
      guest = replacement;
      const state = await guest();
      assert.equal(state.users.length, 3);
      assert.equal(state.game.rev, 0);
      assert.deepEqual(state.chat.map(m => m.text), ["hello"]);
      assert.equal((await a.post("session")).rtc, null);
      await a.post("retry", { code }, 403);
      await a.post("signal", { code }, 403);
      process.env.ICE_SERVERS = JSON.stringify([{
        urls: ["stun:test.invalid", "turn:test.invalid"],
        username: "user", credential: "test",
      }]);
      const { rtc } = await a.post("session");
      assert.equal(rtc.iceTransportPolicy, "relay");
      assert.deepEqual(rtc.iceServers[0].urls, ["turn:test.invalid"]);
      const candidate = "candidate:1 1 UDP 1 127.0.0.1 5000 typ host";
      for (const payload of [{ candidate: { candidate } },
        { description: { sdp: "v=0\r\na=" + candidate } }])
        await a.post("signal", { code, payload }, 403);
      delete process.env.CALL_MODE;
      const hybrid = (await a.post("session")).rtc;
      assert.equal(hybrid.iceTransportPolicy, "all");
      assert.deepEqual(hybrid.iceServers, [...rtc.iceServers, { urls: ["stun:test.invalid"] }]);
      await a.post("signal", { code, payload: { candidate: { candidate } } });
      process.env.CALL_MODE = "relay";
      await a.post("retry", { code });
      const next = await guest();
      assert(next.epoch > state.epoch);
      for (const epoch of [state.epoch, next.epoch])
        await a.post("signal", { code, to: 1, epoch, payload: { epoch } });
      const signal = await guest("signal");
      assert.equal(signal.from, 0);
      assert.equal(signal.payload.epoch, next.epoch);
    },
  );
  await t.test(
    "Offline guest does not block movement, concurrent rolls commit exactly once",
    async () => {
      const third = await c.events();
      await c.post("logout");
      await host("state", (s) => s.users.length === 3 && s.online[2] === true);
      const { epoch: nextEpoch } = await host(
        "state",
        (s) => s.users.length === 3 && !s.online[2],
      );
      const roll = { code, rev: 0, action: "roll" };
      await b.post("kick", { code, user: c.credentials.name }, 403);
      await a.post(
        "kick",
        { code, user: c.credentials.name, epoch: nextEpoch },
        409,
      );
      await a.post(
        "move",
        { code, action: "offer", rev: 0, assets: { to: 2 } },
        409,
      );
      await b.post("move", roll, 409);
      const responses = await Promise.allSettled([
        a.post("move", roll),
        a.post("move", roll),
      ]);
      assert.equal(responses.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(
        responses.find((r) => r.status === "rejected").reason.actual,
        409,
      );
      const [h, g] = await Promise.all(
        [host, guest].map((stream) => stream("state", (s) => s.game.rev === 1)),
      );
      assert.deepEqual(g.game, h.game);
      assert.equal(g.online[2], false);
      await c.post("login", c.credentials);
      assert.equal((await c.post("session")).room, code);
      await c.events();
      assert.equal(
        h.game.logs.filter((l) => l[1].includes(" rolled ")).length,
        1,
      );
    },
  );
  await t.test("Guest leaves, host closes, previous code retired", async () => {
    await c.post("leave", { code });
    const state = await guest("state", (s) => s.game.rev === 2);
    assert.equal(state.users.length, 2);
    await a.post("leave", { code });
    await guest("ended");
    assert.equal((await b.post("session")).room, undefined);
    await d.post("join", { code }, 404);
  });
  await t.test("World Map syncs to guests using the server roster", async () => {
    await a.post("create", { edition: "WT:unknown" }, 400);
    for (const id of ["crowns", "tides", "ninja", "anime"])
      await a.post("create", { edition: "WT:" + id }, 400);
    const edition = "WT:world";
    const { code } = await a.post("create", { edition, size: 12 });
    const read = await a.events();
    await read();
    await b.post("join", { code });
    const host = await a.post("session");
    const guest = await b.post("session");
    assert.equal(host.edition.id, edition);
    assert.equal(host.edition.places.length, 36);
    assert.deepEqual(guest.edition, host.edition);
    await a.post("leave", { code });
    await read("ended");
  });
  await t.test(
    "Ten concurrent players share a 12 × 12 board and synchronize their first roll",
    async () => {
      for (const size of [3, 13, "10", 4.5])
        await a.post("create", { size }, 400);
      for (const size of [4, 5, 6, 7]) {
        const { code } = await a.post("create", { size });
        const read = await a.events();
        const { game } = await read();
        assert.equal(game.size, size);
        assert.equal(game.owners.length, 4 * (size - 1));
        await a.post("leave", { code });
        await read("ended");
      }
      const { code } = await a.post("create", { capacity: 10, size: 12 });
      const roster = [
        a,
        b,
        c,
        d,
        ...Array.from({ length: 6 }, (_, i) => client("New" + i)),
      ];
      const streams = [await a.events()];
      for (const p of roster.slice(1)) {
        if (streams.length >= 4) await p.register();
        await p.post("join", { code });
        streams.push(await p.events());
      }
      const states = await Promise.all(
        streams.map((events) =>
          events(
            "state",
            (s) => s.online.length === 10 && s.online.every(Boolean),
          ),
        ),
      );
      assert.deepEqual(
        states.map((s) => s.seat),
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      );
      assert(
        states.every((s) => s.game.size === 12 && s.game.owners.length === 44),
      );
      await a.post(
        "music",
        { code, rev: 0, action: "load", videoId: "not a video" },
        409,
      );
      let rev = 0;
      for (const [seat, action, videoId] of [
        [5, "load", "M7lc1UVf-VE"],
        [1, "pause"],
        [3, "seek"],
        [2, "play"],
        [9, "load", "abcdefghijk"],
        [4, "replay"],
        [8, "remove"],
      ]) {
        if (action === "seek") {
          for (const position of [-1, null, "20", 121, 120]) {
            await roster[seat].post(
              "music",
              { code, rev, action, position, duration: 120 },
              409,
            );
          }
        }
        await roster[seat].post("music", {
          code,
          rev,
          action,
          videoId,
          ...(action === "seek" ? { position: 45, duration: 120 } : {}),
        });
        const updates = await Promise.all(streams.map((read) => read("music")));
        rev++;
        for (const { music } of updates) {
          assert.equal(music.rev, rev);
          assert.equal(
            music.videoId,
            action === "remove"
              ? null
              : rev < 5
                ? "M7lc1UVf-VE"
                : "abcdefghijk",
          );
          if (action === "seek") assert.equal(music.position, 45);
          assert.equal(
            music.playing,
            !["pause", "seek", "remove"].includes(action),
          );
          assert.equal(music.by, roster[seat].credentials.name);
        }
      }
      await a.post("music", { code, action: "play", rev: 1 }, 409);
      await a.post("move", { code, action: "roll", rev: 0 });
      const next = await Promise.all(
        streams.map((events) => events("state", (s) => s.game.rev === 1)),
      );
      for (const state of next) assert.deepEqual(state.game, next[0].game);
      await a.post("leave", { code });
    },
  );
});

test("Hybrid handles Coturn IPv6, STUN, disabled and strict modes", async () => {
  const { callConfig } = await import("../api.mjs");
  const entry = {
    urls: ["turn:[2001:db8::1]:3478?transport=udp", "turn:[2001:db8::1]:3478?transport=tcp"],
    username: "test", credential: "test",
  };
  const ICE_SERVERS = JSON.stringify([entry]);
  assert.deepEqual(callConfig({ ICE_SERVERS }), {
    iceTransportPolicy: "all",
    iceServers: [entry, { urls: ["stun:[2001:db8::1]:3478"] }],
  });
  assert.deepEqual(callConfig({ CALL_MODE: "relay", ICE_SERVERS }).iceServers, [entry]);
  assert.equal(callConfig({ CALL_MODE: "off", ICE_SERVERS }), null);
  assert.equal(callConfig({ CALL_MODE: "relay" }), null);
  assert.equal(callConfig({ ICE_SERVERS: "bad json" }), null);
  assert.deepEqual(callConfig({}), { iceTransportPolicy: "all", iceServers: [] });
  assert.deepEqual(callConfig({ ICE_SERVERS: '[{"urls":"stun:stun.example.org"}]' }).iceServers,
    [{ urls: ["stun:stun.example.org"] }]);
});
