import { chromium } from "playwright";
import { decks } from "./data.js";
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
  await page.selectOption("#turn-order", "seat");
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
    Object.assign(state.players[0], {
      cash: 14998, vouchers: 2, upgradeVouchers: 1, swapVouchers: 3,
      passes: [0, 4, 2, 1],
    });
    state.players[1].nickname = "AveryLongName123";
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
    // The two centre stacks and the two kinds of perimeter tile.
    for (const [x, y, deck] of [
      [0.303, 0.62, 0], [0.697, 0.62, 1],
      [0.588, 0.82, 0], [0.147, 0.58, 1],
    ]) {
      await page.mouse.click(board.x + board.width * x, board.y + board.height * y);
      const list = page.locator("dialog[open] .deck-list");
      await list.waitFor();
      assert.equal(await page.innerText("dialog h2 small"), deck ? "Mystery Box" : "Lucky Draw");
      assert.equal(await list.locator("li").count(), 7);
      assert.deepEqual(await list.locator("li small").allTextContents(), decks[deck].map(c => c[1]));
      if (y === 0.62) await snap(deck ? "mystery-box" : "lucky-draw");
      await page.keyboard.press("Escape");
    }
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
    const profile = page.locator(".profile-body");
    assert.equal(await profile.locator(".profile-perks > div > span").count(), 6);
    const layout = await profile.evaluate(el => {
      const rows = [...el.children].map(c => c.getBoundingClientRect());
      return el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth &&
        rows.every((row, i) => !i || row.top >= rows[i - 1].bottom);
    });
    assert(layout, "Profile sections must stack without overlap and scroll vertically");
    const close = page.locator("dialog[open] .close");
    const top = (await close.boundingBox()).y;
    await snap("cards");
    await profile.evaluate(el => el.scrollTop = el.scrollHeight);
    assert.equal((await close.boundingBox()).y, top);
    await page.locator(".deed").last().waitFor();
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
  // Reproduce the single voucher and Churchgate portfolio from the report.
  await page.evaluate(() => {
    const state = JSON.parse(localStorage["mum-v1"]);
    Object.assign(state.players[0], {
      nickname: "siddhant", cash: 14640, vouchers: 0, upgradeVouchers: 1,
      swapVouchers: 0, passes: [],
    });
    state.owners.fill(null);
    state.owners[5] = 0;
    localStorage["mum-v1"] = JSON.stringify(state);
  });
  await page.reload();
  for (const width of [1370, 390, 320]) {
    await page.setViewportSize({ width, height: 753 });
    await page.locator(".player").first().click();
    const modal = page.locator("dialog[open]");
    const voucher = await modal.locator(".profile-perks").boundingBox();
    const deeds = await modal.locator(".deed-section").boundingBox();
    assert(voucher.y + voucher.height < deeds.y);
    assert(await modal.locator(".profile-body").evaluate(el => el.scrollWidth <= el.clientWidth));
    await modal.screenshot({ path: (process.env.SHOTS || "/tmp") + "/profile-" + width + ".png" });
    await modal.locator(".close").click();
  }
} finally {
  await browser.close();
}
