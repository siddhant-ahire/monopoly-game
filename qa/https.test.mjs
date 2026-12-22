import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request } from "node:https";
test(
  "LAN HTTPS · verified certificate, Secure session, room shared with HTTP listener",
  { timeout: 15000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "qa-tls-")),
      cwd = process.cwd();
    process.chdir(dir);
    let server, proxy;
    t.after(() => {
      for (const s of [proxy, server]) {
        s?.closeAllConnections();
        s?.close();
      }
      process.chdir(cwd);
      rmSync(dir, { recursive: true, force: true });
    });
    Object.assign(process.env, {
      HOST: "127.0.0.1",
      GAME_DATA: join(dir, "accounts"),
      PORT: "0",
      LOCAL_PORT: "",
      TLS_CERT: "",
      ICE_SERVERS: "[]",
      LAN_TLS_PORT: "0",
    });
    await import("../local-cert.mjs");
    ({ server } = await import("../server.mjs"));
    if (!server.listening) await once(server, "listening");
    process.env.LAN_UPSTREAM_PORT = String(server.address().port);
    ({ proxy } = await import("../lan-https.mjs"));
    if (!proxy.listening) await once(proxy, "listening");
    const ca = readFileSync(".private/lan-127.0.0.1/root.pem"),
      port = proxy.address().port;
    let cookie = "";
    async function post(route, data) {
      const req = request({
        host: "127.0.0.1",
        port,
        ca,
        path: "/api/" + route,
        method: "POST",
        headers: {
          origin: "https://127.0.0.1:" + port,
          "content-type": "application/json",
          cookie,
        },
      });
      req.end(JSON.stringify(data));
      const [r] = await once(req, "response");
      assert.equal(r.statusCode, 200);
      if (r.headers["set-cookie"]) {
        const header = r.headers["set-cookie"][0];
        assert.match(header, /; Secure/);
        assert.match(header, /; HttpOnly/);
        cookie = header.split(";")[0];
      }
      let text = "";
      for await (const chunk of r) text += chunk;
      return JSON.parse(text);
    }
    await post("register", { name: "Phone", password: "temporary123" });
    const { code } = await post("create", { capacity: 2 });
    assert.equal((await post("session", {})).room, code);
    const origin = "http://127.0.0.1:" + server.address().port;
    const send = (route, data, cookie = "") =>
      fetch(origin + "/api/" + route, {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify(data),
      });
    const guest = await send("register", {
      name: "Computer",
      password: "temporary123",
    });
    assert.equal(guest.status, 200);
    const joined = await send(
      "join",
      { code },
      guest.headers.get("set-cookie").split(";")[0],
    );
    assert.equal(joined.status, 200);
    assert.equal((await joined.json()).code, code);
  },
);
