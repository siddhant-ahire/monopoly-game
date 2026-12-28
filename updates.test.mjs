import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fresh } from "./match.mjs";
import { boardFor } from "./data.js";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const root = process.env.TEST_URL;
const shot = (page, name) =>
  page.screenshot({ path: process.env.SHOTS + "/updates-" + name + ".png" });
async function page(width) {
  const p = await browser.newPage({ viewport: { width, height: 850 } });
  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => {
    throw e;
  });
  return p;
}
try {
  const p = await page(1360);
  await p.goto(root + "/?solo");
  const state = () => p.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  async function load(g) {
    await p.evaluate(
      (g) => localStorage.setItem("mum-v1", JSON.stringify(g)),
      g,
    );
    await p.reload();
    await p.waitForSelector("#roll:enabled");
  }
  for (const size of [4, 5, 6, 7, 8, 10, 11, 12, 9]) {
    await p.getByLabel("सेटिंग्ज Settings").click();
    await p.selectOption("#total", "10");
    await p.selectOption("#human", "10");
    await p.selectOption("#turn-order", "seat");
    await p.selectOption("#board-size", String(size));
    await p.locator("dialog footer button").first().click();
    await p.waitForSelector('#board[data-size="' + size + '"]');
    assert.equal(
      await p.getAttribute("#board", "data-dice"),
      size <= 6 ? "1" : "2",
    );
    assert.equal((await state()).owners.length, 4 * (size - 1));
    assert.equal(await p.locator(".name-tag:visible").count(), 10);
    if (size <= 7) {
      await p.waitForTimeout(350);
      await shot(p, "board-" + size);
    }
    if (size === 12) await shot(p, "ten");
  }
  const g = fresh(10, 12);
  g.players.forEach((p, i) => (p.pos = i * 4));
  for (let j = 0; j < g.owners.length; j++) {
    if (!boardFor(g)[j].price) continue;
    if (boardFor(g)[j].group === 0) g.owners[j] = 0;
    else if (j % 3) {
      g.owners[j] = j % 10;
      g.levels[j] = j % 3;
    }
  }
  await load(g);
  assert.equal((await p.getAttribute("#board", "data-rent-levels"))[1], "3");
  await p.waitForTimeout(550);
  await shot(p, "levels");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "levels-phone");
  await load(fresh(2, 4));
  await shot(p, "four-phone");
  await p.evaluate(() => (Math.random = () => 0.99));
  await p.click("#roll");
  await p.waitForSelector("#roll:enabled");
  assert.match(await p.innerText("#roll"), /Roll again/);
  const lap = await state();
  assert.deepEqual(
    [lap.players[0].pos, lap.players[0].cash, lap.turn],
    [6, 15000, 0],
  );
  assert.doesNotMatch(await p.innerText("#roll"), /Double six/);
  await p.click("#roll");
  await p.waitForSelector("#roll:enabled");
  const secondSix = await state();
  assert.deepEqual(
    [secondSix.players[0].pos, secondSix.players[0].cash, secondSix.turn],
    [0, 17000, 0],
  );
  const h = fresh();
  h.owners[1] = h.owners[2] = 0;
  h.owners[4] = h.owners[5] = h.owners[6] = 1;
  await load(h);
  await p.click("#make-trade");
  await p.check('[data-side=give] input[value="1"]');
  await p.check('[data-side=give] input[value="2"]');
  await p.fill('[aria-label="take cash"]', "1000");
  await p.check('[data-side=take] input[value="4"]');
  await shot(p, "offer");
  await p.click(".approve-deal");
  await p.waitForSelector(".deal-review");
  await shot(p, "review");
  await p.click(".approve-deal");
  await p.waitForSelector(".receipt[data-kind=trade]");
  const after = await state();
  assert.deepEqual(
    [
      after.owners[1],
      after.owners[2],
      after.owners[4],
      after.players[0].cash,
      after.players[1].cash,
    ],
    [1, 1, 0, 16000, 14000],
  );
  await load(fresh());
  await p.evaluate(() => (Math.random = () => 0.99));
  await p.click("#roll");
  await p.getByText("Buy", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  assert.match(await p.innerText("#roll"), /Roll again/);
  assert.equal((await state()).owners[12], 0);
  const build = fresh();
  build.players[0].cash = 200;
  build.owners[2] = build.owners[6] = 0;
  await load(build);
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.waitForSelector(".bank-summary");
  await shot(p, "upgrade-funding");
  await p.locator("dialog footer").getByText("Mortgage", { exact: true }).click();
  assert.equal(await p.locator('.loans input[value="2"]').count(), 0);
  await p.locator(".loans footer button").last().click();
  await p.locator("dialog footer").getByText("Trade", { exact: true }).click();
  assert.equal(await p.locator('[data-side=give] input[value="2"]').count(), 0);
  await p.fill('[aria-label="give passes"]', "5");
  await p.fill('[aria-label="take cash"]', "400");
  await p.click(".approve-deal");
  await p.waitForSelector(".deal-review");
  await p.click(".approve-deal");
  await p.getByText("Upgrade", { exact: true }).waitFor();
  await p.reload();
  await p.getByText("Upgrade", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  assert.equal((await state()).levels[2], 1);
  assert.equal((await state()).players[0].cash, 0);
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.getByText(/Use rent pass/).click();
  await p.waitForSelector("#roll:enabled");
  assert.equal((await state()).players[1].passes[0], 4);
  assert.equal((await state()).players[1].cash, 14600);
  const short = fresh();
  short.owners[1] = 0;
  short.owners[2] = 1;
  short.players[0].cash = 200;
  await load(short);
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.getByText(/Pay ₹240 to/).click();
  await p.click("[data-action=cashOut]");
  await p.waitForSelector(".deal-dialog");
  await shot(p, "rescue");
  await p.check('.deal-dialog input[value="1"]');
  await p.click(".approve-deal");
  await p.waitForSelector("#roll:enabled");
  assert.equal((await state()).players[0].cash, 1060);
  const rescue = fresh(2, 8);
  rescue.players[0].cash = -1080;
  rescue.rescue = true;
  const n = boardFor(rescue).findIndex((t) => t.en === "Lalbaug");
  for (const j of [n, 12, 13, 25, 26, 27]) rescue.owners[j] = 0;
  rescue.levels[n] = 2;
  async function resume() {
    await p.evaluate(
      (g) => localStorage.setItem("mum-v1", JSON.stringify(g)),
      rescue,
    );
    await p.reload();
    await p.waitForSelector(".rescue-options");
  }
  await resume();
  await shot(p, "shortfall");
  await p.click("[data-action=cashOut]");
  await p.click(".cancel-deal");
  await p.click("[data-action=offer]");
  await p.check('[data-side=give] input[value="' + n + '"]');
  await p.fill('[aria-label="take cash"]', "10000");
  await p.click(".approve-deal");
  await p.waitForSelector(".deal-review");
  await p.click(".approve-deal");
  await p.waitForSelector("#roll:enabled");
  const traded = await state();
  assert.deepEqual(
    [
      traded.turn,
      traded.players[0].cash,
      traded.players[1].cash,
      traded.owners[n],
    ],
    [1, 8920, 5000, 1],
  );
  await resume();
  await p.click("[data-action=mortgage]");
  await p.click(".loans .back");
  await p.click("[data-action=mortgage]");
  await p.check('.loans input[value="' + n + '"]');
  await p.click(".approve-loan");
  await p.waitForSelector("#roll:enabled");
  const borrowed = await state();
  assert.deepEqual(
    [
      borrowed.turn,
      borrowed.players[0].cash,
      borrowed.loans[n],
      borrowed.owners[n],
    ],
    [1, 1020, 2310, 0],
  );
  await p.close();
  console.log(
    "Offline board sizes, 10 players, trade, double six, rescue passed",
  );
  const a = await page(1360),
    b = await page(390);
  async function register(p, name) {
    await p.goto(root);
    await p.click(".switch");
    await p.fill("[name=name]", name);
    await p.fill("[name=password]", "testing12345");
    await p.click(".primary");
    await p.waitForSelector("#create");
  }
  await Promise.all([register(a, "TradeA"), register(b, "TradeB")]);
  assert.equal(await a.inputValue("#game-mode"), "classic");
  await a.selectOption("#game-mode", "quick");
  await a.selectOption("#round-limit", "50");
  await shot(a, "quick");
  await a.selectOption("#capacity", "10");
  await a.selectOption("#board-size", "12");
  await a.selectOption("#turn-order", "join");
  await a.click("#create");
  await a.waitForSelector("#resize");
  assert.equal(await a.inputValue("#resize"), "10");
  await a.selectOption("#resize", "2");
  await a.waitForSelector("#resize:enabled");
  await b.fill("#code", await a.innerText("#copy span"));
  await b.click(".secondary");
  await a.waitForSelector("#roll:enabled");
  await b.waitForSelector('#board[data-size="12"]');
  for (const client of [a, b])
    assert.match(await client.innerText(".round-count"), /Quick · 1\/50/);
  // Actual random opening turns until someone has bought a card.
  let p1 = a,
    p2 = b;
  for (let i = 0; i < 15; i++) {
    await p1.click("#roll");
    await p1.waitForFunction(
      () =>
        document.querySelector("#prompt button") ||
        document.querySelector("#roll")?.textContent.includes("Waiting for"),
    );
    const bought = await p1.locator("[data-action=buy]").count();
    if (await p1.locator("#prompt button").count())
      await p1.locator("#prompt button").first().click();
    await p1.waitForFunction(
      () =>
        document.querySelector("#roll:enabled") ||
        document.querySelector("#roll")?.textContent.includes("Waiting for"),
    );
    if (!(await p1.isEnabled("#roll"))) [p1, p2] = [p2, p1];
    await p1.waitForSelector("#roll:enabled");
    if (bought) break;
  }
  const giving = await p1.locator("#sell-owned").count();
  await p1.click("#make-trade");
  await p1
    .locator(
      "[data-side=" + (giving ? "give" : "take") + "] input[type=checkbox]",
    )
    .first()
    .check();
  await p1.fill(
    '[aria-label="' + (giving ? "take" : "give") + ' cash"]',
    "10000",
  );
  await p1.click(".approve-deal");
  await p2.waitForSelector("[data-action=accept]");
  await shot(p2, "online");
  await p2.reload();
  await p2.click("[data-action=accept]");
  await Promise.all(
    [p1, p2].map(async (page) => {
      await page.waitForSelector(".receipt[data-kind=trade]");
      assert.match(await page.innerText(".receipt"), /₹10,000/);
    }),
  );
  assert.deepEqual(
    await p1.locator(".player strong").allTextContents(),
    await p2.locator(".player strong").allTextContents(),
  );
  console.log(
    "Online 12 × 12, host resize 10 → 2, trade survives reload and both balances synced",
  );
} finally {
  await browser.close();
}
