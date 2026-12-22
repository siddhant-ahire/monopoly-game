// Generate one LAN leaf certificate. The temporary CA key is never saved.
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { isIPv4 } from "node:net";
const host = process.env.HOST;
if (!isIPv4(host)) throw Error("Set HOST to the Wi-Fi IPv4 address");
const dir = ".private/lan-" + host;
mkdirSync(dir, { recursive: true, mode: 0o700 });
const ca = dir + "/root.pem",
  key = dir + "/server.key",
  leaf = dir + "/server.pem";
const run = (args, input) => execFileSync("openssl", args, { input });
if (!existsSync(leaf)) {
  process.umask(0o077);
  const rootKey = run([
    "genpkey",
    "-algorithm",
    "EC",
    "-pkeyopt",
    "ec_paramgen_curve:P-256",
  ]);
  run(
    [
      "req",
      "-x509",
      "-new",
      "-key",
      "/dev/stdin",
      "-sha256",
      "-days",
      "100",
      "-subj",
      "/CN=Mumbai Tycoon LAN " + host,
      "-addext",
      "basicConstraints=critical,CA:TRUE,pathlen:0",
      "-addext",
      "keyUsage=critical,keyCertSign,cRLSign",
      "-out",
      ca,
    ],
    rootKey,
  );
  run([
    "req",
    "-new",
    "-newkey",
    "ec",
    "-pkeyopt",
    "ec_paramgen_curve:P-256",
    "-noenc",
    "-keyout",
    key,
    "-out",
    dir + "/server.csr",
    "-subj",
    "/CN=" + host,
  ]);
  writeFileSync(
    dir + "/extensions",
    "basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=IP:" +
      host +
      "\n",
  );
  run(
    [
      "x509",
      "-req",
      "-in",
      dir + "/server.csr",
      "-CA",
      ca,
      "-CAkey",
      "/dev/stdin",
      "-CAcreateserial",
      "-sha256",
      "-days",
      "90",
      "-extfile",
      dir + "/extensions",
      "-out",
      leaf,
    ],
    rootKey,
  );
  rootKey.fill(0);
}
run([
  "verify",
  "-CAfile",
  ca,
  "-purpose",
  "sslserver",
  "-verify_ip",
  host,
  leaf,
]);
const root = new X509Certificate(readFileSync(ca));
writeFileSync("Mumbai-Tycoon-iPhone.cer", root.raw);
console.log("Public CA SHA-256", root.fingerprint256);
console.log("Server expires", new X509Certificate(readFileSync(leaf)).validTo);
