// Add a TLS listener to the already-running local server without resetting matches.
import https from "node:https";
import http from "node:http";
import fs from "node:fs";
import { isIPv4 } from "node:net";
const host = process.env.HOST,
  port = Number(process.env.LAN_TLS_PORT || 4443);
if (!isIPv4(host)) throw Error("Set HOST to your LAN IPv4 address");
const dir = ".private/lan-" + host;
const tls = {
  key: fs.readFileSync(dir + "/server.key"),
  cert: fs.readFileSync(dir + "/server.pem"),
  minVersion: "TLSv1.2",
};
export const proxy = https
  .createServer(tls, (req, res) => {
    const authority = host + ":" + proxy.address().port;
    if (
      req.headers.host !== authority ||
      !req.url.startsWith("/") ||
      req.url.startsWith("//") ||
      (req.method !== "GET" && req.headers.origin !== "https://" + authority)
    ) {
      res.writeHead(403);
      res.end();
      return;
    }
    const headers = { host: authority };
    for (const field of [
      "origin",
      "sec-fetch-site",
      "content-type",
      "accept",
      "cookie",
      "user-agent",
    ]) {
      if (req.headers[field]) headers[field] = req.headers[field];
    }
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: Number(process.env.LAN_UPSTREAM_PORT || 5173),
        path: req.url,
        method: req.method,
        headers,
      },
      (response) => {
        const out = { ...response.headers };
        delete out.connection;
        delete out["keep-alive"];
        if (out["set-cookie"])
          out["set-cookie"] = out["set-cookie"].map((c) => c + "; Secure");
        res.writeHead(response.statusCode, out);
        res.flushHeaders();
        response.pipe(res);
        response.on("error", () => res.destroy());
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    res.on("close", () => upstream.destroy());
    req.pipe(upstream);
  })
  .listen(port, host, () =>
    console.log("https://" + host + ":" + proxy.address().port),
  );
