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
  await page.waitForTimeout(3800);
  assert(await page.isVisible("#lucky-close"));
  assert.match(await page.locator("#lucky .lucky-name small").first().innerText(), /6 → 4/);
  await page.click("#lucky-close");
  await page.waitForSelector("#roll:enabled");
  const seats = () => page.locator("#players .player").evaluateAll(nodes => nodes.map(n => +n.dataset.seat));
  assert.deepEqual(await seats(), [1,0,2]);
  await page.locator("#players .player").first().click();
  assert.match(await page.innerText("dialog[open] h2"), /Ravi/);
  await page.click("dialog[open] .close");
  const game = await state();
  assert.deepEqual(game.order, [1,0,2]);
  assert.equal(game.turn, 1);
  assert(game.players.every(p => p.pos === 0 && p.cash === 15000));
  assert(!game.bonus);
  await page.reload();
  await page.waitForSelector('.player.active[data-rank="#1"]');
  assert.equal((await state()).turn, 1);
  assert.equal(await page.locator("#lucky[open]").count(), 0);
  assert.equal(await page.locator("#lucky-results").count(), 0);
  await page.getByLabel("सेटिंग्ज Settings").click();
  await page.selectOption("#total", "2");
  await page.selectOption("#human", "1");
  await page.selectOption("#board-size", "9");
  await clickWithDie("dialog footer button", 5);
  await clickWithDie("#lucky-roll", 1);
  await page.evaluate(() => { Math.random = () => 0; });
  await page.click("#lucky-close");
  await page.waitForSelector("#roll:enabled", { timeout: 25000 });
  const played = await state();
  assert.deepEqual(played.order, [1,0]);
  assert.equal(played.players[1].pos, 2);
  assert.equal(played.turn, 0);
  assert.equal(played.round, 1);
  console.log("Bot opened and handed the turn to the human in round one");
  game.order = [1,2,3,4,5,6,7,0,8,9];
  game.humans = 10;
  game.players = game.order.map((_, i) => ({...game.players[0], nickname: "Seat" + i}));
  delete game.luckyResult;
  game.opening = {phase:"result", round:1, due:null, users:game.players.map(p=>p.nickname),
    groups:game.order.map(i=>[i]), dice:game.players.map(()=>[3]), history:game.players.map(()=>[])};
  await page.evaluate(g => localStorage["mum-v1"] = JSON.stringify(g), game);
  await page.reload();
  await page.waitForSelector("#lucky-close");
  assert.deepEqual(await seats(), game.order);
  assert.equal(await page.locator("#lucky li").count(), 10);
  assert(await page.locator("#lucky-close").evaluate(el=>el.getBoundingClientRect().bottom <= innerHeight));
  await page.locator("#lucky").screenshot({path: process.env.SHOTS + "/lucky-ten.png"});
  await page.click("#lucky-close");
  const cluster = await page.locator(".name-tag.compact").evaluateAll(tags => {
    const board = document.querySelector("#board").getBoundingClientRect();
    return tags.map(t => {
      const rect = t.getBoundingClientRect();
      return [(rect.left-board.left)/board.width, (rect.top-board.top)/board.height];
    });
  });
  assert.equal(cluster.length, 10);
  assert(cluster.every(([x,y])=>x > .81 && x < 1 && y > .86 && y < 1));
  await page.locator("#board").screenshot({path: process.env.SHOTS + "/start-ten.png"});
  await page.locator("#players .player").nth(7).click();
  assert.match(await page.innerText("dialog[open] h2"), /Seat0/);
  delete game.opening;
  delete game.order;
  game.opening = {phase:"roll", round:2, due:Date.now()+60000,
    groups:[[7,8],[0,1,2],[3,4],[5],[6],[9]],
    dice: [null,null,null,null,null,[3],[2],null,null,[1]],
    history:[[5],[5],[5],[4],[4],[],[],[6],[6],[]]};
  await page.evaluate(g => localStorage["mum-v1"] = JSON.stringify(g), game);
  await page.reload();
  await page.waitForSelector("#lucky-roll");
  assert.match(await page.innerText(".tie-group.current header"), /Tied on 6/);
  assert.match(await page.locator(".tie-group header").nth(1).innerText(), /Up next/);
  assert.match(await page.innerText("#lucky-roll"), /Seat7/);
  await page.locator("#lucky").screenshot({path:process.env.SHOTS + "/tie-groups.png"});
  await clickWithDie("#lucky-roll", 2);
  await clickWithDie("#lucky-roll", 1);
  assert.match(await page.innerText(".tie-group.current header"), /Tied on 5/);
  assert.match(await page.innerText("#lucky-roll"), /Seat0/);
  console.log("Offline Lucky Dice, local players, bot, tie-break and reload passed");
} finally {
  await browser.close();
}
