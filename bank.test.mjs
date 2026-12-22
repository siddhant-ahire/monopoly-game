import assert from "node:assert/strict";
import { chromium } from "playwright";
import { fresh, move } from "./match.mjs";
import { funding } from "./data.js";

function fixture(cash) {
  const g = fresh();
  g.players[0] = { pos: 24, cash };
  g.owners[1] = g.owners[2] = 0;
  g.levels[2] = 1;
  g.owners[9] = 1;
  return g;
}
const g = fixture(700);
const act = (action, assets, seat = 0, rev = g.rev) =>
  move(g, ["A", "B"], seat, action, rev, () => 0, assets);
assert(act("roll"));
assert.equal(g.phase, "buy");
assert.equal(g.turn, 0);
assert.deepEqual(funding(g), {
  assets: [1, 2],
  price: 3600,
  cash: 700,
  gap: 2900,
  maximum: 3600,
});
const before = structuredClone(g);
assert(!act("buy"));
for (const invalid of [[1, 1, 2], [9, 1, 2], [1], [], [26], ["1", 2], null])
  assert(!act("sell", invalid));
assert(!act("sell", [1, 2], 1));
assert.deepEqual(g, before);
assert(act("sell", [1, 2]));
assert(!act("sell", [1, 2], 0, 1));
assert.equal(g.players[0].cash, 3600);
assert.equal(g.levels[2], 0);
assert.equal(g.owners[2], null);
assert.equal(g.owners[9], 1);
assert.equal(g.turn, 0);
assert(act("buy"));
assert.equal(g.owners[26], 0);
assert.equal(g.players[0].cash, 0);
assert.equal(g.turn, 1);
const short = fixture(600);
assert(move(short, ["A", "B"], 0, "roll", 0, () => 0));
assert.equal(short.turn, 0);
assert.equal(short.phase, "buy");
assert(move(short, ["A", "B"], 0, "skip", 1));
assert.equal(short.owners[1], 0);
assert.equal(short.players[0].cash, 600);
console.log("Server validation, exact balance and skip passed");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto((process.env.TEST_URL || "http://localhost:5173") + "/?solo");
  const load = async (cash) => {
    await page.evaluate(
      (state) => localStorage.setItem("mum-v1", JSON.stringify(state)),
      fixture(cash),
    );
    await page.reload();
    await page.waitForSelector(".player");
    await page.evaluate(() => (Math.random = () => 0));
    await page.click("#roll");
    await page.waitForSelector(".bank-summary");
  };
  await load(700);
  await page.getByText("Sell assets").click();
  await page.check('.bank input[value="2"]');
  assert(await page.isDisabled("#confirm-sale"));
  await page.click("#cancel-sale");
  await page.getByText("Sell assets").click();
  assert.equal(await page.locator(".bank input:checked").count(), 0);
  await page.check('.bank input[value="2"]');
  await page.check('.bank input[value="1"]');
  await page.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/bank-test.png",
  });
  await page.click("#confirm-sale");
  await page.getByText("Buy", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("Buy", { exact: true }).click();
  await page.waitForSelector("#roll:enabled");
  const saved = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  assert.equal(saved.owners[26], 0);
  assert.equal(saved.owners[1], null);
  assert.equal(saved.owners[2], null);
  assert.equal(saved.players[0].cash, 0);
  assert.equal(saved.turn, 1);
  await load(600);
  await page.getByText(/Even selling everything/).waitFor();
  await page.getByText("Next", { exact: true }).click();
  await page.waitForSelector("#roll:enabled");
  const after = await page.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  assert.equal(after.turn, 1);
  assert.equal(after.players[0].cash, 600);
  assert.equal(after.owners[2], 0);
  console.log(
    "Mobile sell, cancel, resume, buy and insufficient balance passed",
  );
} finally {
  await browser.close();
}
