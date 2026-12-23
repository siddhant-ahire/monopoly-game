import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import { api } from "./api.mjs";
const serve = (req, res) =>
  api(req, res, () => {
    const path = req.url.split("?")[0];
    const file = path === "/" ? "/index.html" : path;
    if (file !== "/index.html" && !/^\/assets\/[\w.-]+$/.test(file)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const type = {
      html: "text/html; charset=utf-8",
      css: "text/css",
      js: "text/javascript",
      woff2: "font/woff2",
      woff: "font/woff",
    }[file.split(".").pop()];
    if (!type) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader("Content-Type", type);
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(self)");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    fs.createReadStream("dist" + file)
      .on("error", () => {
        res.writeHead(404);
        res.end();
      })
      .pipe(res);
  });
export const server = process.env.TLS_CERT
  ? https.createServer(
      {
        cert: fs.readFileSync(process.env.TLS_CERT),
        key: fs.readFileSync(process.env.TLS_KEY),
      },
      serve,
    )
  : http.createServer(serve);
server.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
);

// Both listeners share the same in-memory sessions, room registry and event streams.
export let localServer;
if (process.env.LOCAL_PORT) {
  localServer = http
    .createServer(serve)
    .listen(Number(process.env.LOCAL_PORT), "127.0.0.1");
}
