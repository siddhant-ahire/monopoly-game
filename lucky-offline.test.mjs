import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(16000);
  page.on("pageerror", error => { throw error; });
  const state = () => page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  const clickWithDie = (selector, value) => page.evaluate(([selector, value]) => {
    const original = Math.random;
    Math.random = () => (value - 0.5) / 6;
    try { document.querySelector(selector).click(); } finally { Math.random = original; }
  }, [selector, value]);
  await page.goto(process.env.TEST_URL + "/?solo");
  await page.getByText("Lucky Dice", { exact: true }).waitFor();
  await page.getByLabel("सेटिंग्ज Settings").click();
  assert.equal(await page.inputValue("#turn-order"), "lucky");
  await page.selectOption("#board-size", "4");
  await page.selectOption("#total", "3");
  await page.selectOption("#human", "2");
  await page.locator("#nicknames input").first().fill("Asha");
  await page.locator("#nicknames input").last().fill("Ravi");
  await clickWithDie("dialog footer button", 2);
  assert.match(await page.innerText("#lucky-roll"), /Asha/);
  await clickWithDie("#lucky-roll", 6);
  await page.reload();
  await page.waitForSelector("#lucky-roll");
  assert.match(await page.innerText("#lucky-roll"), /Ravi/);
  assert.deepEqual((await state()).opening.dice, [[6], null, [2]]);
  await clickWithDie("#lucky-roll", 6);
  await page.waitForSelector("#lucky-roll");
  assert.match(await page.innerText("#lucky-title"), /Tie-breaker/);
  await clickWithDie("#lucky-roll", 1);
  await clickWithDie("#lucky-roll", 4);
  await page.waitForSelector('#lucky[data-phase=result]');
  await page.locator("#lucky").screenshot({path: process.env.SHOTS + "/lucky-offline.png"});
  await page.waitForSelector("#roll:enabled");
  const game = await state();
  assert.deepEqual(game.order, [1,0,2]);
  assert.equal(game.turn, 1);
  assert(game.players.every(p => p.pos === 0 && p.cash === 15000));
  assert(!game.bonus);
  await page.reload();
  await page.waitForSelector('.player.active[data-rank="#1"]');
  assert.equal((await state()).turn, 1);
  assert.equal(await page.locator("#lucky[open]").count(), 0);
  await page.getByLabel("सेटिंग्ज Settings").click();
  await page.selectOption("#total", "2");
  await page.selectOption("#human", "1");
  await page.selectOption("#board-size", "9");
  await clickWithDie("dialog footer button", 5);
  await clickWithDie("#lucky-roll", 1);
  await page.evaluate(() => { Math.random = () => 0; });
  await page.waitForSelector("#roll:enabled", { timeout: 25000 });
  const played = await state();
  assert.deepEqual(played.order, [1,0]);
  assert.equal(played.players[1].pos, 2);
  assert.equal(played.turn, 0);
  assert.equal(played.round, 1);
  console.log("Bot opened and handed the turn to the human in round one");
  console.log("Offline Lucky Dice, local players, bot, tie-break and reload passed");
} finally {
  await browser.close();
}
