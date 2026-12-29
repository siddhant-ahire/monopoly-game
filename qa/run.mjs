import { cpSync, mkdtempSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { build } from "vite";
const root = process.cwd(),
  temp = mkdtempSync(join(tmpdir(), "tycoon-")),
  out = join(root, "test-results");
mkdirSync(out, { recursive: true });
const results = [];
import { report } from "./report.mjs";
async function check(name, task) {
  let log = "",
    start = Date.now(),
    ok = true;
  console.log("Running", name);
  try {
    await task((chunk) => {
      log += chunk;
    });
  } catch (e) {
    ok = false;
    process.exitCode = 1;
    log += "\n" + e.stack;
    console.error(log.slice(-1800));
  }
  const seconds = Math.round((Date.now() - start) / 100) / 10;
  results.push({ name, ok, seconds, log });
  report(out, results);
  console.log(ok ? "PASS" : "FAIL", name, seconds);
  return ok;
}
const env = {
  ...process.env,
  TMPDIR: temp,
  SHOTS: join(out, basename(temp)),
  GAME_DATA: join(temp, "accounts"),
  ICE_SERVERS: "[]",
  SECURE_COOKIE: "0",
  HOST: "127.0.0.1",
  PORT: "0",
  LOCAL_PORT: "",
  TLS_CERT: "",
  TEST_LOAN: "",
  TEST_RESCUE: "",
  TEST_PILOT: "",
  TEST_PASSES: "",
  TEST_COUPONS: "",
  TEST_TREASURE: "",
  TEST_WEBKIT: "",
};
mkdirSync(env.SHOTS);
function run(name, file, vars = {}) {
  return check(name, async (log) => {
    const child = spawn(
      process.execPath,
      Array.isArray(file) ? file : [join(root, file + ".mjs")],
      {
        cwd: temp,
        env: { ...env, ...vars },
        timeout: 180000,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    child.stdout.on("data", log);
    child.stderr.on("data", log);
    const [code, signal] = await once(child, "close");
    if (code !== 0) throw Error(signal || "exit " + code);
  });
}
let server;
try {
  cpSync("world", join(temp,"world"), {recursive:true});
  for (const f of [
    "world-server.mjs", "special-boards.js",
    "server.mjs",
    "api.mjs",
    "character.js",
    "pilot.mjs",
    "package.json",
    "match.mjs",
    "data.js",
    "languages.js",
  ])
    copyFileSync(f, join(temp, f));
  if (
    await check("Production build", () =>
      build({ build: { outDir: join(temp, "dist") }, logLevel: "error" }),
    )
  ) {
    Object.assign(process.env, env);
    process.chdir(temp);
    ({ server } = await import(join(temp, "server.mjs")));
    if (!server.listening) await once(server, "listening");
    env.TEST_URL = "http://127.0.0.1:" + server.address().port;
    await run("Character studio and shared portraits", "character.test");
    await run("Dragon and reactions", "dragon.test");
    await run("Offline characters and seat memory", "character-offline.test");
    await run("World boards and room sync", "world.test");
    await run("Login trailer · playback, seeking and close", "promo.test");
    await run("Room music and property colours", "music.test");
    await run("Starting budget · shared and individual", "budget.test");
    await run(
      "Auto Pilot · offline guest pays rent and reconnects",
      "bank-online.test",
      { TEST_PILOT: "1" },
    );
    await run("Board sizes, levels, trading, bonus and rescue", "updates.test");
    await run("Online · upgrade and swap vouchers", "bank-online.test", { TEST_COUPONS: "1" });
    await run("Online · upgrade and rent passes", "bank-online.test", { TEST_PASSES: "1" });
    await run("Online · rescue by trade and mortgage", "bank-online.test", {
      TEST_RESCUE: "1",
    });
    await run("Mystery Box and purchase receipts", "receipts.test");
    await run("Online · Mystery Box on both screens", "bank-online.test", {
      TEST_TREASURE: "1",
    });
    await run("Chrome · rooms, calls and multiplayer", "online.test");
    await run("Chrome → mobile WebKit · audio", "online.test", {
      TEST_WEBKIT: "1",
    });
    await run("Online · mortgage and purchase", "bank-online.test", {
      TEST_LOAN: "1",
    });
    await run("Online · sale and purchase", "bank-online.test");
    await run("Offline · Lucky Dice and tie-breaks", "lucky-offline.test");
    await run("Offline · turns and rent", "test");
    await run("Offline · selling", "bank.test");
    await run("Offline · borrowing", "mortgage.test");
    await run("Walking animation", "movement.test");
    await run("Names, deeds and handbook", "interface.test");
  }
  await run("Rules and API", ["--test", join(root, "qa")]);
} finally {
  server?.close();
  process.chdir(root);

  rmSync(temp, { recursive: true, force: true });
  report(out, results, true, basename(env.SHOTS));
  console.log("Report:", join(out, "index.html"));
}
