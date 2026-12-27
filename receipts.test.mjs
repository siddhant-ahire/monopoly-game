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
  await load(7, 0.28);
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
  await load(9, 0, true);
  await check("chest", ["+₹600"]);
  assert.deepEqual(await p.evaluate(() => notes), []);
} finally {
  await browser.close();
}
