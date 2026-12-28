import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1360, height: 850 } });
page.on("pageerror", (e) => {
  throw e;
});
page.on("console", (e) => {
  if (e.type() === "error") console.log(e.text());
});
await page.goto((process.env.TEST_URL || "http://localhost:5173") + "/?solo");
await page.waitForTimeout(2300);
await page.screenshot({ path: (process.env.SHOTS || "/tmp") + "/board.png" });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
await page.screenshot({ path: (process.env.SHOTS || "/tmp") + "/mobile.png" });
await page.getByLabel("सेटिंग्ज Settings").click();
assert.equal(await page.inputValue("#game-mode"), "classic");
assert(await page.isHidden("#round-limit"));
await page.selectOption("#game-mode", "quick");
await page.selectOption("#round-limit", "20");
await page.selectOption("#total", "2");
await page.selectOption("#human", "2");
await page.selectOption("#turn-order", "seat");
await page.locator("footer button").first().click();
await page.evaluate(() => (Math.random = () => 0));
await page.locator("#roll").click();
await page.locator("footer button").first().click({ timeout: 12000 });
await page.waitForFunction(() => !document.querySelector("#roll").disabled);
const beforeRent = await page.evaluate(() => localStorage["mum-v1"]);
const choice = (text) =>
  page
    .locator("dialog footer button")
    .filter({ hasText: text })
    .click({ timeout: 15000 });
await page.locator("#roll").click();
await page.waitForSelector(".rent-card");
await page.keyboard.press("Escape");
assert.equal(await page.locator("dialog[open]").count(), 1);
await page.screenshot({ path: (process.env.SHOTS || "/tmp") + "/rent.png" });
await choice("Pay ₹240 to Player 1");
await page.waitForFunction(() => !document.querySelector("#roll").disabled);
const data = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
console.log(data.players, data.owners[2], data.round);
if (
  data.players[0].cash !== 14040 ||
  data.players[1].cash !== 14760 ||
  data.round !== 2
)
  throw Error("wrong balance");
await page.locator(".player").first().click();
await page.waitForSelector(".wallet b", { timeout: 3000 });
await page.keyboard.press("Escape");
await page.getByLabel("Zoom in").click();
console.log(
  "zoom width",
  await page.locator("#board").evaluate((b) => b.clientWidth),
);
await page.reload();
await page.waitForSelector(".player");
console.log(await page.locator(".player").first().innerText());
for (const accept of [true, false]) {
  await page.evaluate(
    (snapshot) => (localStorage["mum-v1"] = snapshot),
    beforeRent,
  );
  await page.reload();
  await page.waitForSelector(".player");
  await page.evaluate(() => (Math.random = () => 0));
  await page.locator("#roll").click();
  await choice("Request a one-time waiver");
  assert.match(await page.locator("dialog h2").innerText(), /Player 1 decides/);
  await choice(accept ? "Waive this time" : "Decline request");
  await choice(accept ? "Continue" : "Pay ₹240 to Player 1");
  await page.waitForFunction(() => !document.querySelector("#roll").disabled);
  const state = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  assert.deepEqual(
    state.players.map((p) => p.cash),
    accept ? [13800, 15000] : [14040, 14760],
  );
  assert.equal(state.round, 2);
  console.log(accept ? "waiver approved" : "waiver declined", state.players);
}
// Resume on the bot’s final turn. Its purchase must count towards the tied score.
await page.addInitScript(() => {
  Math.random = () => 0;
});
await page.evaluate(() => {
  const state = JSON.parse(localStorage["mum-v1"]);
  state.humans = 1;
  state.turn = 1;
  state.round = 20;
  state.players[1].pos = 2;
  state.players[0].cash = 13800;
  state.players[1].cash = 15000;
  localStorage["mum-v1"] = JSON.stringify(state);
});
await page.reload();
await page.getByText("Game over", { exact: true }).waitFor({ timeout: 15000 });
const end = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
assert.equal(end.over, true);
assert.equal(end.round, 20);
assert.equal(end.roundLimit, 20);
assert.equal(end.owners[4], 1);
assert.equal(end.players[1].cash, 13600);
assert.equal(
  (await page.locator("dialog").innerText()).match(/🏆/gu)?.length,
  2,
);
console.log("Bot resumed, purchased and tied on net worth at round 20");
await page.evaluate(() => {
  const g = JSON.parse(localStorage["mum-v1"]);
  delete g.roundLimit;
  localStorage["mum-v1"] = JSON.stringify(g);
});
await page.reload();
await page.click("#roll");
await page.getByText("Continue in Classic").click();
await page.reload();
await page.waitForSelector("#roll:enabled");
const resumed = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
assert.equal(resumed.round, 21);
assert.equal(resumed.roundLimit, null);
assert.equal(resumed.over, false);
for (const k of ["players", "owners", "levels", "loans"])
  assert.deepEqual(resumed[k], end[k]);
console.log(
  "Legacy match resumed in Classic round 21 without resetting assets",
);
await browser.close();
