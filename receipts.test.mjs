import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fresh } from "./match.mjs";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.addInitScript(() => {
    window.notes = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      if (document.querySelector(".receipt") && this.context.state === "running")
        window.notes.push(this.frequency.value);
      return start.apply(this, args);
    };
  });
  await p.goto(process.env.TEST_URL + "/?solo");
  async function load(pos, rng, muted = false) {
    const g = fresh();
    g.players[0].nickname = "सिद्धांत";
    g.players[0].pos = pos;
    await p.evaluate(
      (state) => localStorage.setItem("mum-v1", JSON.stringify(state)),
      g,
    );
    await p.reload();
    await p.waitForSelector("#roll:enabled");
    assert.equal(await p.locator(".receipt").count(), 0);
    await p.evaluate((v) => (Math.random = () => v), rng);
    if (muted) await p.click("#tools button:first-child");
    await p.click("#roll");
  }
  async function check(kind, items) {
    const receipt = p.locator(".receipt[data-kind=" + kind + "]");
    await receipt.waitFor();
    const txt = await receipt.innerText();
    for (const item of ["सिद्धांत", ...items]) assert(txt.includes(item), txt);
    if (await p.locator("dialog[open]").count())
      assert(await p.locator("#receipts:popover-open").count());
    const box = await receipt.boundingBox();
    assert(box.x >= 0 && box.x + box.width <= p.viewportSize().width + 1);
    if (kind === "buy") {
      await p.waitForSelector(".flying-deed");
      await p.waitForTimeout(370);
    } else await p.waitForTimeout(630);
    await p.screenshot({
      path: process.env.SHOTS + "/receipt-" + kind + "-" + items[0] + ".png",
    });
    console.log(txt);
  }
  await load(9, 0);
  await check("chest", ["Bank", "Mystery Box", "+₹600", "₹15,600"]);
  assert.deepEqual(await p.evaluate(() => notes.filter((n) => n < 1500)), [784, 1175]);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  await load(7, 0.24);
  await check("chest", ["Repair", "−₹700", "₹14,300"]);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  assert.deepEqual(await p.evaluate(() => notes), [440, 294]);
  await p.setViewportSize({ width: 1360, height: 850 });
  await load(1, 0);
  await check("chance", ["Lucky Draw", "लकी ड्रॉ", "−₹300"]);
  await load(4, 0);
  await p.getByText("Buy", { exact: true }).click();
  await check("buy", ["Marine", "मरीन ड्राइव्ह", "−₹1,600", "₹13,400"]);
  assert.equal(await p.locator(".receipt-item b").innerText(), "+");
  assert.deepEqual(await p.evaluate(() => notes), [880, 659, 440]);
  await p.waitForSelector(".receipt", { state: "detached" });
  await load(30, 0);
  await check("start", ["+₹2,000"]);
  assert.deepEqual(await p.evaluate(() => notes.filter((n) => n < 1050)), [523, 659, 784, 1047]);
  // Three on each die, then draw the first movement card.
  await load(29, 0.36);
  const event = p.locator(".event-card");
  await event.waitFor();
  assert.match(await event.innerText(), /Move forward 1 space/);
  assert.match(await event.innerText(), /Gateway/);
  await p.getByText("Continue", { exact: true }).click();
  await p.getByText("Buy", { exact: true }).waitFor();
  assert.match(await p.innerText("dialog[open]"), /Gateway/);
  await p.getByText("Skip", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  await load(23, 0.99);
  await p.waitForSelector("#destination");
  await p.reload();
  await p.waitForSelector("#destination");
  assert(await p.isDisabled(".destination-picker button"));
  const board = await p.locator("#board canvas").boundingBox();
  await p.mouse.click(board.x + board.width * .7, board.y + board.height * .8);
  assert.equal(await p.inputValue("#destination"), "2");
  await p.click(".destination-picker button");
  await p.getByText("Buy", { exact: true }).waitFor();
  assert.match(await p.innerText("dialog[open]"), /Taj Hotel/);
  await p.getByText("Skip", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  await load(3, 0.50);
  await p.locator(".event-card.chest").waitFor();
  assert.match(await p.innerText(".event-card"), /Skip Roll voucher/);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  const readSave = () => p.evaluate(() => JSON.parse(localStorage.getItem("mum-v1")));
  const drawn = await readSave();
  assert.equal(drawn.turn, 1);
  assert.equal(drawn.players[0].skipVouchers, 1);
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.getByText("Skip", {exact:true}).click();
  await p.waitForSelector("[data-coupon=skipRoll]");
  await p.reload();
  await p.click("[data-coupon=skipRoll]");
  await p.locator("dialog[open] footer button").last().click();
  assert.equal((await readSave()).players[0].skipVouchers, 1);
  await p.click("[data-coupon=skipRoll]");
  await p.locator("dialog[open] footer button").first().click();
  await p.waitForSelector("#roll:enabled");
  const skipped = await readSave();
  assert.equal(skipped.turn, 1);
  assert.equal(skipped.players[0].skipVouchers, 0);
  assert.equal(skipped.players[0].pos, drawn.players[0].pos);
  assert.equal(skipped.players[0].cash, drawn.players[0].cash);
  await load(3, 0.65);
  await p.locator(".event-card.chest").waitFor();
  assert.match(await p.innerText(".event-card"), /50% off rent voucher/);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("mum-v1")));
  assert.equal(saved.players[0].vouchers, 1);
  // Resume on the voucher holder’s next turn.
  saved.turn = 0;
  saved.owners[13] = 1;
  await p.evaluate(g => localStorage.setItem("mum-v1", JSON.stringify(g)), saved);
  await p.reload();
  await p.waitForSelector("#roll:enabled");
  await p.evaluate(() => (Math.random = () => 0));
  await p.click("#roll");
  await p.locator(".voucher").waitFor();
  assert.match(await p.innerText(".voucher"), /Pay ₹200/);
  await p.click(".voucher");
  await p.waitForSelector("#roll:enabled");
  const paid = await p.evaluate(() => JSON.parse(localStorage.getItem("mum-v1")));
  assert.equal(paid.players[0].vouchers, 0);
  assert.equal(paid.players[0].cash, saved.players[0].cash - 200);
  assert.equal(paid.players[1].cash, saved.players[1].cash + 200);
  // Sixes bring the same player back to roll with the newly saved voucher.
  await load(31, 0.99);
  await p.locator(".event-card.chest").waitFor();
  assert.match(await p.innerText(".event-card"), /Card swap voucher/);
  await p.getByText("Continue", { exact: true }).click();
  await p.click("[data-coupon=swap]");
  assert(await p.isDisabled(".approve-deal"));
  await p.click(".cancel-deal");
  const held = await p.evaluate(() => JSON.parse(localStorage.getItem("mum-v1")));
  assert.equal(held.players[0].swapVouchers, 1);
  held.players[0].upgradeVouchers = 1;
  held.owners[2] = 0;
  held.owners[4] = 1;
  await p.evaluate(g => localStorage.setItem("mum-v1", JSON.stringify(g)), held);
  await p.reload();
  await p.click("[data-coupon=freeUpgrade]");
  await p.check("[name=give]");
  await p.click(".approve-deal");
  await p.click("[data-coupon=swap]");
  await p.check("[name=give]");
  await p.check("[name=take]");
  await p.click(".approve-deal");
  await p.waitForSelector("[data-coupon]", {state: "detached"});
  const swapped = await p.evaluate(() => JSON.parse(localStorage.getItem("mum-v1")));
  assert.deepEqual([swapped.owners[2], swapped.owners[4], swapped.levels[2]], [1, 0, 1]);
  assert.equal(swapped.players[0].cash, held.players[0].cash);
  await load(9, 0, true);
  await check("chest", ["+₹600"]);
  assert.deepEqual(await p.evaluate(() => notes), []);
} finally {
  await browser.close();
}
