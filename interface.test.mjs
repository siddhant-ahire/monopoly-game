import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 850 },
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto((process.env.TEST_URL || "http://localhost:5173") + "/?solo");
  await page.waitForSelector(".player");
  await page.getByLabel("सेटिंग्ज Settings").click();
  await page.selectOption("#human", "4");
  for (const [index, name] of ["सिद्धांत", "Asha", "Ravi", "Meera"].entries())
    await page.locator("#nicknames input").nth(index).fill(name);
  await page.locator("footer button").first().click();
  assert.equal(await page.locator(".name-tag").first().innerText(), "सिद्धांत");
  await page.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/mt-shared.png",
  });
  await page.evaluate(() => {
    const state = JSON.parse(localStorage["mum-v1"]);
    state.players.forEach((p, i) => (p.pos = [2, 12, 18, 26][i]));
    for (const n of [2, 4, 5, 9, 13, 18]) state.owners[n] = 0;
    state.owners[21] = 1;
    state.owners[23] = 2;
    state.owners[29] = 3;
    state.levels[2] = 2;
    localStorage["mum-v1"] = JSON.stringify(state);
  });
  await page.reload();
  await page.waitForSelector(".name-tag");
  for (const [size, width, height] of [
    ["wide", 1360, 850],
    ["phone", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(650);
    const snap = (name) =>
      page.screenshot({
        path:
          (process.env.SHOTS || "/tmp") + "/mt-" + size + "-" + name + ".png",
      });
    await snap("board");
    // Taj Hotel is two tiles left of Start on the default board.
    const board = await page.locator("#board").boundingBox();
    await page.mouse.click(board.x + board.width * 0.676, board.y + board.height * 0.82);
    const rents = page.locator("dialog > .ladder");
    await rents.waitFor();
    assert.equal(
      (await page.locator("dialog > p").first().innerText()).replace(/\s+/g, " "),
      "किंमत ₹1,200 Price",
    );
    assert.deepEqual(await rents.locator("b").allTextContents(), [
      "₹240", "₹480", "₹960", "₹1,920",
    ]);
    assert.equal(await rents.locator("[aria-current] b").innerText(), "₹960");
    assert(await rents.evaluate((row) => row.scrollWidth <= row.clientWidth));
    await page.locator("dialog").screenshot({
      path: (process.env.SHOTS || "/tmp") + "/mt-" + size + "-detail.png",
    });
    await page.keyboard.press("Escape");
    assert.equal(
      await page.locator(".name-tag").first().innerText(),
      "सिद्धांत",
    );
    await page.locator(".player").first().click();
    assert.equal(await page.locator(".deed").count(), 6);
    const cards = await page
      .locator(".deed")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.getBoundingClientRect().toJSON()),
      );
    assert.equal(cards[0].top, cards[1].top);
    assert(cards[0].right <= cards[1].left);
    assert(cards.every((c) => c.left >= 0 && c.right <= width));
    await snap("cards");
    await page.keyboard.press("Escape");
    await page.click("#guide-button");
    await snap("rules");
    await page.click('[data-page="1"]');
    assert.equal(await page.locator(".rates section:visible").count(), 24);
    await snap("rent");
    for (const q of ["ताज", "Taj"]) {
      await page.fill(".lookup input", q);
      assert.equal(await page.locator(".rates section:visible").count(), 1);
    }
    await page.click('[data-page="2"]');
    await snap("special");
    await page.keyboard.press("Escape");
  }
} finally {
  await browser.close();
}
