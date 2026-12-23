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
      jpg: "image/jpeg",
      mp4: "video/mp4",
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
    const source = "dist" + file;
    if (type === "video/mp4") {
      // Safari probes the first bytes before playback and requests ranges on seek.
      fs.stat(source, (error, stat) => {
        if (error || !stat.isFile()) return res.writeHead(404).end();
        const size = stat.size;
        res.setHeader("Accept-Ranges", "bytes");
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
        let start = 0, end = size - 1;
        if (range && req.method === "GET") {
          start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
          if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
          if (start > end)
            return res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
          res.statusCode = 206;
          res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
        }
        res.setHeader("Content-Length", end - start + 1);
        if (req.method === "HEAD") return res.end();
        const stream = fs.createReadStream(source, { start, end });
        res.on("close", () => stream.destroy());
        stream.on("error", () => res.destroy()).pipe(res);
      });
      return;
    }
    fs.createReadStream(source)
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
