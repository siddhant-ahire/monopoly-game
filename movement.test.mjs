import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1120, height: 760 },
  });
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto((process.env.TEST_URL || "http://localhost:5173") + "/?solo");
  await page.waitForSelector(".name-tag");
  await page.getByLabel("सेटिंग्ज Settings").click();
  await page.selectOption("#turn-order", "seat");
  await page.locator("dialog footer button").first().click();
  const frames = await page.evaluate(async () => {
    // Track the red character's rendered pixels on the bottom promenade.
    const canvas = document.querySelector("#board canvas");
    const sample = document.createElement("canvas");
    sample.width = 640;
    sample.height = 40;
    const ctx = sample.getContext("2d", { willReadFrequently: true });
    const values = [];
    Math.random = () => 0.4;
    document.querySelector("#roll").click();
    while (!document.querySelector("dialog").open && values.length < 600) {
      await new Promise(requestAnimationFrame);
      ctx.clearRect(0, 0, 640, 40);
      ctx.drawImage(
        canvas,
        0,
        canvas.height * 0.9375,
        canvas.width,
        canvas.height / 16,
        0,
        0,
        640,
        40,
      );
      const pixels = ctx.getImageData(0, 0, 640, 40).data;
      let count = 0,
        total = 0;
      for (let k = 0; k < pixels.length; k += 4) {
        if (
          pixels[k] > 165 &&
          Math.abs(pixels[k + 1] - pixels[k + 2]) < 32 &&
          pixels[k + 1] < 110 &&
          pixels[k + 2] < 110 &&
          pixels[k + 3] > 200
        ) {
          total += (k / 4) % 640;
          count++;
        }
      }
      if (count > 10) values.push(total / count);
    }
    return values;
  });
  console.log(
    frames.filter((_, i) => i % 12 === 0).map(Math.round),
    await page.locator(".location").first().innerText(),
  );
  const reversals = frames.slice(1).map((x, i) => x - frames[i]);
  console.log(
    "Sampled frames",
    frames.length,
    "Travel",
    frames[0] - frames.at(-1),
    "Largest reversal",
    Math.max(0, ...reversals),
  );
  assert(frames.length > 10);
  assert(frames[0] - frames.at(-1) > 290);
  // Allow a few pixels for swinging arms and head rotation.
  assert(Math.max(...reversals) < 8);
} finally {
  await browser.close();
}
