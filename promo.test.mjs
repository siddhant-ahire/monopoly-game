import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [[1360, 768], [390, 844], [320, 568]]) {
    const p = await browser.newPage({ viewport: { width, height } });
    p.setDefaultTimeout(30000);
    const videos = [];
    p.on("request", (r) => {
      if (r.url().endsWith(".mp4")) videos.push(r.url());
    });
    await p.goto(process.env.TEST_URL);
    await p.waitForSelector(".promo-preview");
    await p.waitForFunction(() => document.querySelector(".promo-preview img").naturalWidth > 0);
    await p.screenshot({ path: process.env.SHOTS + "/login-" + width + ".png" });
    assert.equal(videos.length, 0);
    await p.fill('[name=name]', "Demo");
    await p.click(".promo-preview");
    await p.waitForFunction(() => document.querySelector(".promo-viewer video")?.currentTime > 0.2);
    assert.equal(new URL(videos[0]).hostname, "res.cloudinary.com");
    assert(videos[0].endsWith("/v1798545609/World-Tycoon-30s.mp4"));
    assert.match(await p.innerText(".promo-preview"), /English · 0:30/);
    await p.waitForSelector('.promo-viewer track[srclang="en"]', {state: "attached"});
    await p.evaluate(() => { document.querySelector(".promo-viewer video").textTracks[0].mode = "hidden"; });
    await p.waitForFunction(() => document.querySelector(".promo-viewer video").textTracks[0].cues?.length === 8);
    const vid = p.locator(".promo-viewer video");
    assert.equal(await vid.evaluate(v => Math.round(v.duration)), 30);
    assert((await vid.getAttribute("poster")).endsWith("/v1798545604/World-Tycoon-Cover.jpg"));
    const box = await vid.boundingBox();
    assert(box.width <= width && box.height <= height);
    assert.equal(await vid.evaluate((v) => v.muted), false);
    await vid.evaluate((v) => { v.currentTime = 15; });
    await p.waitForFunction(() => {
      const v = document.querySelector(".promo-viewer video");
      return !v.seeking && v.currentTime > 15.05;
    });
    await p.screenshot({ path: process.env.SHOTS + "/promo-" + width + ".png" });
    if (width === 1360) await p.keyboard.press("Escape");
    else await p.click(".promo-viewer button");
    await p.waitForSelector(".promo-viewer", { state: "detached" });
    assert.equal(await p.inputValue('[name=name]'), "Demo");
    await p.click(".switch");
    assert(await p.isVisible(".promo-preview"));
    if (width === 390) {
      await p.route("**/World-Tycoon-30s.mp4", (route) => route.abort());
      await p.click(".promo-preview");
      const backup = p.locator(".promo-viewer a");
      await backup.waitFor();
      assert.match(await backup.getAttribute("href"), /cloudinary\.com\/.*World-Tycoon-30s\.mp4$/);
      await p.click(".promo-viewer button");
      await p.fill('[name=name]', "TrailerDemo");
      await p.fill('[name=password]', "demo-pass-1234");
      await p.click(".primary");
      await p.waitForSelector("#create");
      assert.equal(await p.locator(".promo-preview").count(), 0);
    }
    await p.close();
    console.log("Trailer passed", width);
  }
} finally {
  await browser.close();
}
