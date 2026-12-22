// A separate, session-only invitation gate for the game hosted on this Mac.
import http from "node:http";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
Object.assign(process.env, {
  HOST: "127.0.0.1",
  PORT: "0",
  LOCAL_PORT: "",
  TLS_CERT: "",
  SECURE_COOKIE: "1",
  GAME_DATA: resolve(".private/friends-accounts"),
});
const { server } = await import("./server.mjs");
if (!server.listening) await once(server, "listening");
const pass = randomBytes(12).toString("base64url");
const ticket = randomBytes(32).toString("hex");
const accessFile = ".private/friends-" + process.pid + ".txt";
mkdirSync(".private", { recursive: true, mode: 0o700 });
const form = `<!doctype html><html lang="mr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mumbai Tycoon</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;background:#def2ff;color:#142f53;font:16px system-ui;display:grid;place-items:center}main{background:white;width:min(90vw,370px);padding:28px;border-radius:22px;box-shadow:0 8px 30px #112f5320}h1{margin:0}small{display:block;margin:4px 0 26px;color:#59728c;font-weight:700;letter-spacing:.1em}input,button{border-radius:12px;width:100%;padding:14px;font:inherit;margin:10px 0;border:1px solid #a9cde4}button{background:#145dd7;color:white;border:none;font-weight:700;cursor:pointer}</style>
<main><h1>मुंबई व्यापार</h1><small>MUMBAI TYCOON</small><form method="post" action="/invite"><label>आमंत्रण संकेतशब्द · Invite passcode<input name="pass" type="password" required autocomplete="off" maxlength="64"></label><button>प्रवेश करा · Enter game</button></form>`;
let host;
const gate = http.createServer(async (req, res) => {
  const finish = (status, body = "") => {
    res.writeHead(status);
    res.end(body);
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("Referrer-Policy", "same-origin");
  if (
    !host ||
    req.headers.host !== host ||
    req.headers["x-forwarded-proto"] !== "https"
  )
    return finish(403);
  if (
    req.method !== "GET" &&
    (req.method !== "POST" || req.headers.origin !== "https://" + host)
  )
    return finish(403);
  if (req.url === "/invite" && req.method === "POST") {
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 512) return finish(413);
      }
    } catch {
      return finish(400);
    }
    if (new URLSearchParams(body).get("pass") !== pass) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return finish(
        403,
        form + "<p>चुकीचा संकेतशब्द · Incorrect passcode</p></main>",
      );
    }
    res.setHeader(
      "Set-Cookie",
      "__Host-invite=" + ticket + "; Secure; HttpOnly; SameSite=Lax; Path=/",
    );
    res.setHeader("Location", "/");
    return finish(303);
  }
  const cookies = (req.headers.cookie || "").split(/; */);
  if (!cookies.includes("__Host-invite=" + ticket)) {
    if (req.url !== "/" || req.method !== "GET") return finish(403);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return finish(200, form + "</main>");
  }
  if (!/^\/(?:api\/[a-z]+|assets\/[\w.-]+|index\.html)?$/.test(req.url))
    return finish(404);
  const headers = {
    host,
    cookie: cookies.find((c) => c.startsWith("mt=")) || "",
  };
  for (const k of ["accept", "content-type", "origin", "sec-fetch-site"])
    if (req.headers[k]) headers[k] = req.headers[k];
  const upstream = http.request(
    {
      host: "127.0.0.1",
      port: server.address().port,
      path: req.url,
      method: req.method,
      headers,
    },
    (response) => {
      const send = { ...response.headers };
      delete send.connection;
      delete send["keep-alive"];
      res.writeHead(response.statusCode, send);
      res.flushHeaders();
      response.on("error", () => res.destroy());
      response.pipe(res);
    },
  );
  upstream.on("error", () => (res.headersSent ? res.destroy() : finish(502)));
  res.on("close", () => upstream.destroy());
  req.pipe(upstream);
});
gate.listen(0, "127.0.0.1");
await once(gate, "listening");
const target = "http://127.0.0.1:" + gate.address().port;
const agent = resolve(".private/ngrok-3.39.17/ngrok");
const tunnel = spawn(
  existsSync(agent) ? agent : "ngrok",
  ["http", target, "--inspect=false", "--log=stdout", "--log-format=json"],
  { stdio: ["ignore", "pipe", "pipe"] },
);
process.on("exit", () => {
  tunnel.kill();
  rmSync(accessFile, { force: true });
});
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => process.exit(0));
tunnel.on("error", (err) => {
  console.error(err.message);
  process.exit(1);
});
tunnel.on("exit", (code) => process.exit(code ?? 1));
tunnel.stderr.on("data", (buf) =>
  console.error(
    buf.toString().replace(/authtoken[^\n]*/gi, "token configuration error"),
  ),
);
const { createInterface } = await import("node:readline");
for await (const line of createInterface({ input: tunnel.stdout })) {
  let event;
  try {
    event = JSON.parse(line);
  } catch {
    continue;
  }
  if (event.lvl === "eror" || event.lvl === "error")
    console.error(event.msg, event.err?.match(/ERR_NGROK_\d+/)?.[0] || "");
  if (event.msg === "started tunnel" && event.url?.startsWith("https://")) {
    host = new URL(event.url).host;
    writeFileSync(accessFile, event.url + "\n" + pass + "\n", { mode: 0o600 });
    console.log("Invite ready", event.url, accessFile);
  }
}
