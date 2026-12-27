import { once } from "node:events";
// Seed an isolated copy of the server without exposing any fixture API in the game.
import { mkdtemp, readFile, writeFile, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const passes = !!process.env.TEST_PASSES;
const pilot = !!process.env.TEST_PILOT;
const rescue = !!process.env.TEST_RESCUE;
const treasure = !!process.env.TEST_TREASURE;
const mortgage = !!process.env.TEST_LOAN;
const tmp = await mkdtemp(tmpdir() + "/bank-match-");
for (const file of [
  "api.mjs", "languages.js", "world-server.mjs", "special-boards.js",
  "pilot.mjs",
  "server.mjs",
  "package.json",
  "data.js",
])
  await copyFile(file, tmp + "/" + file);
let engine = await readFile("match.mjs", "utf8");
if (passes) engine = engine.replace("random = randomInt", "random = () => 0");
if (pilot) {
  const source = await readFile("pilot.mjs", "utf8");
  await writeFile(
    tmp + "/pilot.mjs",
    source.replace(/grace\s*=\s*60000/, "grace = 3000"),
  );
  engine = engine.replace("random = randomInt", "random = () => 0");
}
await writeFile(
  tmp + "/match.mjs",
  treasure
    ? engine
        .replace("random = randomInt", "random = () => 0")
        .replace("pos: 0,", "pos: 9,")
    : engine.replace("export function fresh(", "function original(") +
        `
export function fresh(n){
 const g=original(n)
 g.players[0]={pos:26,cash:${mortgage ? 2700 : 700}}
 g.owners[1]=0;g.owners[2]=0;g.levels[2]=1
 g.phase='buy'
 if(${passes}){
   g.players[0]={pos:2,cash:200}
   g.owners[1]=null;g.owners[6]=0;g.levels[2]=0
   g.phase='upgrade'
 }
 if(${pilot}){g.players[0].cash=15000}
 if(${rescue}){g.phase='rescue';g.players[0].cash=-1080}
 return g
}`,
);
process.env.GAME_DATA = tmp + "/accounts";
process.env.PORT = "0";
process.env.HOST = "127.0.0.1";
const { server } = await import(tmp + "/server.mjs");
if (!server.listening) await once(server, "listening");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const host = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const guest = await browser.newPage();
  async function register(p, name) {
    p.setDefaultTimeout(17000);
    p.on("pageerror", (e) => {
      throw e;
    });
    await p.goto("http://127.0.0.1:" + server.address().port);
    await p.click(".switch");
    await p.fill("[name=name]", name);
    await p.fill("[name=password]", "testing12345");
    await p.click(".primary");
    await p.waitForSelector("#create");
  }
  await Promise.all([register(host, "Host"), register(guest, "Guest")]);
  await host.click("#create");
  await host.waitForFunction(
    () => document.querySelector("#copy span")?.textContent.length === 10,
  );
  await guest.fill("#code", await host.innerText("#copy span"));
  await guest.click(".secondary");
  if (passes) {
    await host.click("#prompt [data-action=offer]");
    await host.fill('[aria-label="give passes"]', "5");
    await host.fill('[aria-label="take cash"]', "400");
    await host.click(".approve-deal");
    await guest.getByText("5 rent passes", { exact: true }).waitFor();
    await guest.click("[data-action=accept]");
    await host.click("[data-action=upgrade]");
    await guest.click("#roll");
    await guest.click("[data-action=ask]");
    await host.click("[data-action=decline]");
    await guest.click("[data-action=usePass]");
    await host.waitForSelector("#roll:enabled");
    for (const page of [host, guest]) {
      await page.locator(".player").nth(1).click();
      await page.getByText(/4 rent passes from Host/).waitFor();
    }
    console.log("Upgrade and pass balance synced across both screens");
    await browser.close();
    process.exit(0);
  }
  if (pilot) {
    await host.click("[data-action=buy]");
    await guest.waitForSelector("#roll:enabled");
    const url = guest.url();
    await guest.goto("about:blank");
    await host.getByText(/Offline · Auto Pilot in/).waitFor();
    await host.screenshot({
      path: process.env.SHOTS + "/auto-pilot.png",
      fullPage: true,
    });
    await host.waitForSelector("#roll:enabled");
    assert.match(await host.locator(".player").nth(1).innerText(), /13,080/);
    assert.equal(await host.locator("#make-trade").count(), 0);
    await guest.goto(url);
    await guest.waitForSelector("#roll:disabled");
    await host.waitForSelector("#make-trade");
    assert.equal(await host.locator("#away>div").count(), 0);
    console.log("Offline guest rolled, paid rent and reconnected");
    await browser.close();
    process.exit(0);
  }
  if (rescue) {
    async function offer() {
      await host.click("[data-action=offer]:enabled");
      await host.check('[data-side=give] input[value="1"]');
      await host.fill('[aria-label="take cash"]', "600");
      await host.click(".approve-deal");
    }
    await offer();
    await guest.click("[data-action=reject]");
    await offer();
    await guest.click("[data-action=accept]");
    await host.click("[data-action=mortgage]");
    assert.equal(await host.locator('.loans input[value="1"]').count(), 0);
    await host.check('.loans input[value="2"]');
    await host.click(".approve-loan");
    await guest.waitForSelector("#roll:enabled");
    console.log("Rejected offer, partial trade and mortgage passed");
    await browser.close();
    process.exit(0);
  }
  if (treasure) {
    await host.click("#roll:enabled");
    await Promise.all(
      [host, guest].map(async (p) => {
        const receipt = p.locator(".receipt[data-kind=chest]");
        await receipt.waitFor();
        const msg = await receipt.innerText();
        for (const text of [
          "Host",
          "+₹600",
          "₹15,600",
          "मिस्ट्री बॉक्स",
          "Bank interest",
        ])
          assert(msg.includes(text), msg);
      }),
    );
    await guest.screenshot({
      path: process.env.SHOTS + "/receipt-online-guest.png",
    });
    await host.click("[data-action=continue]");
    await guest.waitForSelector("#roll:enabled");
    await guest.reload();
    await guest.waitForSelector("#roll:enabled");
    assert.equal(await guest.locator(".receipt").count(), 0);
    console.log(
      "Host and guest saw Mystery Box credit. Reload did not replay it.",
    );
    await browser.close();
    process.exit(0);
  }
  if (mortgage) {
    await host.click("[data-action=mortgage]");
    await host.check('.loans input[value="2"]');
    await host.click(".approve-loan");
  } else {
    await host.click("[data-action=sell]");
    assert(await guest.isDisabled("#roll"));
    await host.check('.bank input[value="1"]');
    await host.check('.bank input[value="2"]');
    await host.click("#confirm-sale");
  }
  await host.waitForSelector("[data-action=buy]");
  await guest.waitForFunction(() =>
    document.querySelector(".player strong").textContent.includes("₹3,600"),
  );
  for (const p of [host, guest]) {
    const r = p.locator(
      mortgage ? ".receipt[data-kind=mortgage]" : ".receipt[data-kind=sell]",
    );
    await r.waitFor();
    const text = await r.innerText();
    assert(
      text.includes("Host") &&
        text.includes(mortgage ? "+₹900" : "+₹2,900") &&
        text.includes("Taj Hotel"),
      text,
    );
    if (!mortgage)
      assert.equal(await r.locator(".receipt-item b").innerText(), "−");
  }
  await host.reload();
  await host.click("[data-action=buy]");
  await guest.waitForSelector("#roll:enabled");
  assert.match(await guest.locator(".player strong").first().innerText(), /₹0/);
  for (const p of [host, guest]) {
    const r = p.locator(".receipt[data-kind=buy]");
    await r.waitFor();
    assert.match(await r.innerText(), /−₹3,600/);
    assert.match(await r.innerText(), /Ghatkopar/);
  }
  await guest.locator(".player").first().click();
  assert.equal(await guest.locator(".deed").count(), mortgage ? 3 : 1);
  if (mortgage) await guest.getByText("Loan due").waitFor();
  assert.match(await guest.locator(".deeds").innerText(), /Ghatkopar/);
  console.log(
    "Both players synced after",
    mortgage ? "mortgage" : "sale",
    "reload and purchase",
  );
  await browser.close();
  process.exit(0);
} catch (e) {
  console.error(e);
  await browser.close();
  process.exit(1);
}
