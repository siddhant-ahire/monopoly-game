import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const root = process.env.TEST_URL;
try {
  const page = async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 844 } });
    p.setDefaultTimeout(13000);
    p.on("pageerror", (e) => {
      throw e;
    });
    return p;
  };
  const a = await page(390);
  await a.goto(root + "/?solo");
  const cash = () =>
    a.evaluate(() =>
      JSON.parse(localStorage["mum-v1"]).players.map((p) => p.cash),
    );
  await a.getByLabel("सेटिंग्ज Settings").click();
  assert.equal(await a.inputValue("#starting-cash"), "15000");
  await a.fill("#starting-cash", "10000");
  await a.click(".budget summary");
  await a.fill('[aria-label="Player 2 budget"]', "९०००");
  await a.fill('[aria-label="Player 3 budget"]', "5000");
  await a.fill('[aria-label="Player 4 budget"]', "0");
  assert(await a.isDisabled("dialog footer button"));
  await a.fill('[aria-label="Player 4 budget"]', "1000");
  await a.selectOption("#total", "5");
  await a.selectOption("#human", "3");
  await a.selectOption("#turn-order", "seat");
  await a.locator("#nicknames input").first().fill("सिद्धांत");
  await a
    .locator(".budget")
    .screenshot({ path: process.env.SHOTS + "/budgets-solo.png" });
  await a.click("dialog footer button");
  assert.deepEqual(await cash(), [10000, 9000, 5000, 1000, 10000]);
  await a.reload();
  await a.waitForSelector("#roll:enabled");
  assert.deepEqual(await cash(), [10000, 9000, 5000, 1000, 10000]);
  const b = await page(1280);
  async function register(p, name) {
    await p.goto(root);
    await p.click(".switch");
    await p.fill("[name=name]", name);
    await p.fill("[name=password]", "test-only12345");
    await p.click(".primary");
    await p.waitForSelector("#create");
  }
  await Promise.all([register(a, "BudgetA"), register(b, "BudgetB")]);
  await a.fill("#starting-cash", "-500");
  assert(await a.isDisabled("#create"));
  await a.fill("#starting-cash", "9000");
  await a.click(".budget summary");
  await a.fill('[aria-label="Player 2 budget"]', "5000");
  await a
    .locator(".budget")
    .screenshot({ path: process.env.SHOTS + "/budgets-online.png" });
  await a.click("#create");
  await a.waitForSelector("#copy span");
  await b.fill("#code", await a.innerText("#copy span"));
  await b.click(".secondary");
  for (const p of [a, b]) {
    await p.waitForSelector(".player:nth-of-type(2)");
    assert.match(
      await p.locator(".player strong").first().innerText(),
      /₹9,000/,
    );
    assert.match(
      await p.locator(".player strong").nth(1).innerText(),
      /₹5,000/,
    );
  }
  await a.waitForSelector("#lucky-roll");
  assert(await a.isDisabled("#roll"));
  await a.click("#lucky-roll");
  await b.waitForSelector('#lucky [data-seat="0"] strong');
  await b.click("#lucky-roll");
  // Roll tied scores again without waiting for the one-minute auto-roll.
  while (true) {
    await a.waitForSelector('#lucky[data-phase=result], #lucky-roll');
    if (await a.locator('#lucky[data-phase=result]').count()) break;
    await a.click("#lucky-roll");
    await b.click("#lucky-roll");
  }
  await a.locator("#lucky").screenshot({path: process.env.SHOTS + "/lucky-mobile.png"});
  const order = await a.locator("#lucky li").evaluateAll(nodes => nodes.map(n => Number(n.dataset.seat)));
  const first = [a,b][order[0]], last = [a,b][order[1]];
  await last.waitForSelector("#lucky-close");
  await first.click("#lucky-close");
  await first.waitForSelector("#roll:enabled");
  assert(await last.isVisible("#lucky-close"));
  await last.click("#lucky-close");
  assert(await last.isDisabled("#roll"));
  for (const p of [a,b]) {
    assert.deepEqual(await p.locator("#players .player").evaluateAll(nodes=>nodes.map(n=>+n.dataset.seat)), order);
    assert.equal(await p.locator(".player").nth(0).getAttribute("data-rank"), "#1");
    assert.equal(await p.locator(".player").nth(1).getAttribute("data-rank"), "#2");
  }
  await b.reload();
  await b.waitForSelector(".player[data-rank]");
  assert.equal(await b.locator(".player").nth(0).getAttribute("data-rank"), "#1");
  assert(!await b.isVisible("#lucky-close"));
  await b.click("#lucky-results");
  assert.deepEqual(await b.locator("#lucky li").evaluateAll(nodes=>nodes.map(n=>+n.dataset.seat)), order);
  await b.click("#lucky-close");
  assert.match(await b.locator('.player[data-seat="1"] strong').innerText(), /₹5,000/);
  console.log(
    "Custom cash, offline bots, reload, validation and both online clients passed",
  );
} finally {
  await browser.close();
}
