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
  await p.goto(process.env.TEST_URL + "/?solo");
  async function load(pos, rng) {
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
  await check("chest", ["Bank", "Treasure", "+₹600", "₹15,600"]);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  await load(7, 0.28);
  await check("chest", ["Repair", "−₹700", "₹14,300"]);
  await p.getByText("Continue", { exact: true }).click();
  await p.waitForSelector("#roll:enabled");
  await p.setViewportSize({ width: 1360, height: 850 });
  await load(4, 0);
  await p.getByText("Buy", { exact: true }).click();
  await check("buy", ["Marine", "मरीन ड्राइव्ह", "−₹1,600", "₹13,400"]);
  assert.equal(await p.locator(".receipt-item b").innerText(), "+");
  await p.waitForSelector(".receipt", { state: "detached" });
} finally {
  await browser.close();
}
