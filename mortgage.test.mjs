import { fresh, move } from "./match.mjs";
import { netWorth, funding, sellToBank } from "./data.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
function fixture() {
  const g = fresh();
  g.owners[2] = 0;
  g.owners[4] = 0;
  g.owners[5] = 1;
  g.levels[4] = 1;
  g.players[0].cash = 3000;
  return g;
}
const g = fixture();
const act = (action, assets, i = g.turn) =>
  move(g, ["Host", "Guest"], i, action, g.rev, () => 0, assets);
const net = netWorth(g, 0);
for (const item of [[2, 2], [5], [0], null, []]) assert(!act("mortgage", item));
assert(!act("mortgage", [2], 1));
assert(act("mortgage", [2, 4]));
assert.equal(g.loans[2], 660);
assert.equal(g.loans[4], 1155);
assert.equal(netWorth(g, 0), net - 165);
assert(!act("mortgage", [2]));
assert(act("repay", [4]));
assert.equal(g.levels[4], 1);
assert(act("roll"));
assert.equal(g.turn, 1);
assert(act("roll"));
assert.equal(g.phase, "roll");
assert.equal(g.turn, 0);
assert.equal(g.players[1].cash, 15000);
g.players[0].cash = 600;
assert(!act("repay", [2]));
g.players[0].cash = 660;
assert(act("repay", [2]));
assert.equal(g.players[0].cash, 0);
g.players[1].pos = 0;
g.turn = 1;
assert(act("roll"));
assert.equal(g.phase, "rent");
assert(act("pay"));
assert.equal(g.players[0].cash, 240);
const purchase = fixture();
purchase.players[0].pos = 26;
purchase.phase = "buy";
assert(move(purchase, ["Host", "Guest"], 0, "mortgage", 0, undefined, [2]));
assert.equal(purchase.players[0].cash, 3600);
assert(!funding(purchase).assets.includes(2));
assert(!sellToBank(purchase, [2]));
assert(move(purchase, ["Host", "Guest"], 0, "buy", 1));
assert.equal(purchase.owners[26], 0);
assert.equal(purchase.owners[2], 0);
console.log(
  "Mortgage validation, interest, net worth, upgrades, rent, repayment and purchase passed",
);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.on("pageerror", (e) => {
    throw e;
  });
  p.setDefaultTimeout(15000);
  await p.goto((process.env.TEST_URL || "http://localhost:5173") + "/?solo");
  const load = async (state) => {
    await p.evaluate(
      (s) => (localStorage["mum-v1"] = JSON.stringify(s)),
      state,
    );
    await p.reload();
    await p.waitForSelector(".player");
  };
  await load(fixture());
  await p.click("#loan-bank");
  await p.check('.loans input[value="2"]');
  await p.screenshot({ path: (process.env.SHOTS || "/tmp") + "/mortgage.png" });
  await p.click(".approve-loan");
  await p.reload();
  await p.click(".player");
  await p.getByText("Loan due").waitFor();
  await p.keyboard.press("Escape");
  await p.click("#loan-bank");
  await p.check('.loans input[value="2"]');
  await p.click(".approve-loan");
  assert.equal(
    await p.evaluate(() => JSON.parse(localStorage["mum-v1"]).players[0].cash),
    2940,
  );
  const state = fixture();
  state.players[0].pos = 24;
  await load(state);
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.getByText("Mortgage", { exact: true }).click();
  await p.check('.loans input[value="2"]');
  await p.click(".approve-loan");
  await p.getByText("Buy", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  const saved = await p.evaluate(() => JSON.parse(localStorage["mum-v1"]));
  assert.equal(saved.owners[26], 0);
  assert.equal(saved.loans[2], 660);
  console.log("Mobile offline borrowing, repay and purchase passed");
} finally {
  await browser.close();
}
