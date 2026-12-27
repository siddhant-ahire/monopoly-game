import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const root = process.env.TEST_URL;
const errors = [];
async function page(width, solo = false) {
  const p = await browser.newPage({ viewport: { width, height: 860 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.goto(root + (solo ? "/?solo" : ""));
  return p;
}
async function checkHome(p) {
  assert.equal(await p.title(), "World Tycoon");
  assert.equal(await p.locator("html").getAttribute("lang"), "en");
  assert.equal(await p.innerText("#brand"), "World Tycoon");
  const controls = await p.locator("header, #lobby, dialog[open]").allInnerTexts();
  assert.doesNotMatch(controls.join(" "), /[\u0900-\u097f]|Mumbai Tycoon/i);
  if (await p.locator(".switch").count())
    assert.equal(await p.getAttribute("#board","data-edition"), "preview");
}
async function shot(p, name) {
  await p.waitForTimeout(450);
  await p.screenshot({ path: process.env.SHOTS + "/world-" + name + ".png" });
}
async function select(p, name) {
  await p.click(".world-picker");
  await p.getByRole("button", { name, exact: true }).click();
  await p.waitForFunction(
    (name) =>
      document
        .querySelector(".world-summary")
        .textContent.startsWith(name + " ·"),
    name,
  );
  await p.click(".world-apply");
  await p.waitForSelector(".world-dialog", { state: "detached" });
}
try {
  const room = await page(1540);
  await room.click(".switch");
  await room.fill("[name=name]", "RoomKannada");
  await room.fill("[name=password]", "test-only123");
  await room.click(".primary");
  await select(room, "Bengaluru");
  await room.click("#create");
  await room.waitForSelector('#board[data-edition="IN:1277333"]');
  await room.waitForSelector("#copy span");
  const panels = async p => p.locator("#call, #room-music").evaluateAll(nodes =>
    nodes.map(node => [node.textContent, ...Array.from(node.querySelectorAll("[aria-label],[title],[placeholder]"),
      el => [el.title,el.placeholder,el.getAttribute("aria-label")].join(" "))].join(" ")).join(" "));
  assert.doesNotMatch(await panels(room), /[\u0900-\u097f]/);
  assert.match(await room.innerText("#connection"), /ನಿರೀಕ್ಷೆ · Waiting/);
  assert.match(await room.innerText(".feeds"), /ನೀವು · You/);
  assert.match(await room.getAttribute(".music-box input","placeholder"), /ಹಾಡು ಅಥವಾ ಲಿಂಕ್ · Song or link/);
  assert.match(await room.innerText(".music-hint"), /ಹುಡುಕಿ/);
  await shot(room,"kannada-room");
  await room.setViewportSize({width:390,height:844});
  await room.reload();
  await room.waitForSelector("#copy span");
  await room.click(".music-heading");
  await room.fill(".music-box input", "https://youtube.com/watch?v=bad");
  await room.click(".music-box button");
  await room.waitForSelector(".music-error");
  assert.doesNotMatch(await panels(room), /[\u0900-\u097f]/);
  await room.close();

  const ad = await page(1360);
  for (const [query, id, brand] of [
    ["board=world", "WT:world", "World Tycoon"],
    ["board=anime", "WT:anime", "Anime All-Stars Tycoon"],
    ["city=London", "GB:2643743", "London Tycoon"],
    ["city=Tokyo&utm_source=ad", "JP:1850147", "Tokyo Tycoon"],
    ["country=China", "CN:CN.ALL", "China Tycoon"],
    ["country=India&state=Maharashtra", "IN:IN.16", "Maharashtra Tycoon"],
    ["country=JP&city=Pune", "preview", "World Tycoon"],
    ["country=CN&city=Beijing", "CN:1816670", "Beijing Tycoon"],
  ]) {
    await ad.goto(root + "/?" + query);
    await ad.waitForSelector(".switch");
    await ad.waitForSelector('#board[data-edition="' + id + '"]');
    assert.equal(await ad.title(), brand);
    assert.equal(await ad.innerText("#brand"), brand);
    if (id === "GB:2643743") await shot(ad,"London");
    if (id === "JP:1850147") await shot(ad,"ad-tokyo");
  }
  await ad.setViewportSize({width:390,height:844});
  await ad.reload();
  await ad.waitForSelector(".switch");
  assert.equal(await ad.innerText("#brand"), "Beijing Tycoon");
  await shot(ad, "ad-beijing-mobile");
  await ad.click(".switch");
  await ad.fill("[name=name]", "AdGuest");
  await ad.fill("[name=password]", "test-only123");
  await ad.click(".primary");
  await ad.waitForSelector("#create");
  assert.match(await ad.innerText(".world-picker"), /Beijing/);
  await ad.click("#lobby .share-board");
  const link = await ad.inputValue(".board-link textarea");
  assert.equal(link, root + "/?country=CN&state=Beijing&city=Beijing");
  await ad.evaluate(() => Object.defineProperty(navigator, "clipboard", {
    value: {writeText: async text => { window.copied = text; }}
  }));
  await ad.click(".copy-link");
  assert.equal(await ad.evaluate(() => window.copied), link);
  await shot(ad, "share-url");
  await ad.click(".board-link .close");
  await ad.click("#create");
  await ad.waitForSelector("#copy span");
  assert.doesNotMatch(await panels(ad), /[\u0900-\u097f]/);
  await ad.goto(root + "/?city=Tokyo");
  await ad.waitForSelector("#copy span");
  await ad.waitForSelector('#board[data-edition="CN:1816670"]');
  await ad.close();
  const p = await page(1360, true);
  for (const [name, id] of [
    ["World Map", "WT:world"],
    ["Iron Crowns", "WT:crowns"],
    ["Corsair Isles", "WT:tides"],
    ["Ninja Clans", "WT:ninja"],
    ["Anime All-Stars", "WT:anime"],
    ["Pune", "IN:1259229"],
    ["Beijing", "CN:1816670"],
    ["New York City", "US:5128581"],
    ["Chennai", "IN:1264527"],
    ["Mumbai", "IN:1275339"],
  ]) {
    await p.click("#tools button:last-child");
    await select(p, name);
    await p.locator("dialog[open] footer button").first().click();
    await p.waitForSelector('#board[data-edition="' + id + '"]');
    await shot(p, name);
    if (name === "Pune") {
      await p.reload();
      await p.waitForSelector('#board[data-edition="IN:1259229"]');
      await p.click("#roll");
      // A non-purchase landing can trigger several complete bot turns.
      await p.waitForSelector("#roll:enabled,dialog[open]", {timeout: 50000});
      await p.reload();
    }
  }
  await p.close();
  const a = await page(390),
    b = await page(1360);
  for (const [i, q] of [a, b].entries()) {
    await q.waitForSelector(".switch");
    await checkHome(q);
    await shot(q,"home-"+q.viewportSize().width);
    await q.click("#guide-button");
    await q.waitForSelector(".guide");
    await checkHome(q);
    await q.click("dialog[open] .close");
    await q.click(".switch");
    await checkHome(q);
    await q.fill("[name=name]", "World" + i);
    await q.fill("[name=password]", "test-only123");
    await q.click(".primary");
    await q.waitForSelector("#create");
    await q.waitForSelector('#board[data-edition="IN:1275339"]');
    assert.match(await q.innerText("#logo"), /MUMBAI TYCOON/i);
    await checkHome(q);
  }
  await select(a, "World Map");
  await a.click(".world-picker");
  await a.waitForSelector('[data-board="WT:world"][aria-pressed="true"]');
  await shot(a, "map-picker");
  await a.click(".world-dialog .share-board");
  assert.equal(await a.inputValue(".board-link textarea"), root + "/?board=world");
  await a.click(".board-link .close");
  await a.click(".world-apply");
  await select(a, "Mumbai");
  await b.click(".world-picker");
  await b.selectOption("#world-country", "GB");
  await b.waitForSelector('#world-region option[value="GB.ENG"]', {state:"attached"});
  await b.fill(".world-dialog input", "London");
  await b.waitForFunction(() => document.querySelector(".world-summary").textContent.startsWith("London ·"));
  await b.click(".world-apply");
  await b.selectOption("#board-size","12");
  await b.waitForSelector('#board[data-edition="GB:2643743"][data-size="12"]');
  await shot(b,"London-12");
  await b.selectOption("#board-size","9");
  await select(b, "Pune");
  await b.waitForSelector('#board[data-edition="IN:1259229"]');
  await b.click(".world-picker");
  await b.waitForSelector("#world-city option", {state:"attached"});
  await b.fill(".world-dialog input", "Jalgaon");
  await b.click(".world-apply");
  await b.waitForSelector('#board[data-edition="IN:1269407"]');
  assert.match(await b.innerText("#logo"), /JALGAON TYCOON/i);
  await shot(b,"lobby-Jalgaon");
  await b.selectOption("#board-size","4");
  await b.waitForSelector('#board[data-size="4"][data-dice="1"]');
  await select(b,"New York City");
  await b.waitForSelector('#board[data-edition="US:5128581"][data-size="4"]');
  await b.selectOption("#board-size","12");
  await b.waitForSelector('#board[data-size="12"][data-dice="2"]');
  await checkHome(b);
  await a.fill("#code", "BAD");
  await a.click(".secondary");
  await a.waitForFunction(() => document.querySelector("#lobby [role=alert]").textContent.includes("10 characters"));
  await checkHome(a);
  await a.click(".world-picker");
  await a.waitForSelector("#world-city option", { state: "attached" });
  await checkHome(a);
  await a.fill(".world-dialog input", "not-a-place-123");
  assert(await a.isDisabled(".world-apply"));
  await a.fill(".world-dialog input", "Pune");
  await shot(a, "picker");
  await a.evaluate(() => Object.defineProperty(navigator, "share", {
    value: async data => { window.shared = data; }
  }));
  await a.click(".world-dialog .share-board");
  await a.click(".send-link");
  assert.equal(await a.evaluate(() => window.shared.url), root + "/?country=IN&state=Maharashtra&city=Pune");
  await a.click(".board-link .close");
  await a.click(".world-apply");
  await a.waitForSelector('#board[data-edition="IN:1259229"]');
  await a.click("#create");
  await a.waitForSelector("#copy span");
  assert.match(await panels(a), /प्रतीक्षा · Waiting/);
  await b.fill("#code", await a.innerText("#copy span"));
  await b.click(".secondary");
  for (const q of [a, b])
    await q.waitForSelector('#board[data-edition="IN:1259229"]');
  assert.match(await a.title(), /Pune Tycoon/);
  assert.match(await b.innerText("#brand"), /पुणे/);
  await a.waitForSelector("#roll:enabled");
  await a.click("#roll");
  await b.waitForFunction(() =>
    document.querySelector("#history").innerText.includes("rolled"),
  );
  await b.reload();
  await b.waitForSelector('#board[data-edition="IN:1259229"]');
  await shot(b, "guest");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
