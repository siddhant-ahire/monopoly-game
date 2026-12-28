import assert from "node:assert/strict";
import { chromium } from "playwright";
import { fresh } from "./match.mjs";
import { boardFor } from "./data.js";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const root = process.env.TEST_URL;
async function client(name, width) {
  const p = await browser.newPage({ viewport: { width, height: 860 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    throw e;
  });
  // Exercise the room protocol and browser events without relying on third-party media.
  await p.addInitScript(() => {
    window.YT = {
      Player: class {
        constructor(el, config) {
          this.el = el;
          this.events = config.events;
          el.dataset.video = config.videoId;
          this.t = config.playerVars.start;
          this.playing = null;
          setTimeout(() => this.events.onReady(), 10);
        }
        getDuration() {
          return 125;
        }
        getCurrentTime() {
          return this.t;
        }
        getPlayerState() {
          return this.playing === null ? -1 : this.playing ? 1 : 2;
        }
        setVolume(v) {
          this.el.dataset.volume = v;
        }
        seekTo(t) {
          this.t = t;
          this.el.dataset.position = t;
        }
        playVideo() {
          if (window.blocked) {
            this.events.onAutoplayBlocked();
            return;
          }
          this.playing = true;
          this.el.dataset.playing = "yes";
          this.events.onStateChange({ data: 1 });
        }
        pauseVideo() {
          this.playing = false;
          this.el.dataset.playing = "no";
          this.events.onStateChange({ data: 2 });
        }
        unMute() {
          window.blocked = false;
        }
        destroy() {
          this.el.remove();
        }
      },
    };
  });
  await p.goto(root);
  await p.click(".switch");
  await p.fill("[name=name]", name);
  await p.fill("[name=password]", "test-only123");
  await p.click(".primary");
  await p.waitForSelector("#create");
  return p;
}
try {
  const [a, b] = await Promise.all([
    client("MusicA", 1360),
    client("MusicB", 390),
  ]);
  await a.selectOption("#turn-order", "join");
  await a.click("#create");
  await a.waitForSelector("#copy span");
  await b.fill("#code", await a.innerText("#copy span"));
  await b.click(".secondary");
  await a.waitForSelector("#roll:enabled");
  async function checkMusicPosition() {
    for (const page of [a, b]) {
      const panel = page.locator("#room-music");
      await panel.waitFor();
      const history = await page.locator("#history").boundingBox();
      const music = await panel.boundingBox();
      const chat = await page.locator("#room-chat").boundingBox();
      assert(music.y >= chat.y + chat.height);
      assert(Math.abs(music.x - chat.x) < 1);
      const controls = await page.locator("#call").boundingBox();
      const board = await page.locator("#stage").boundingBox();
      if (page.viewportSize().width >= 1240) {
        assert(board.x + board.width <= controls.x);
        assert(music.x >= controls.x + controls.width);
        assert(Math.abs(chat.y - controls.y) < 1);
        assert(music.x + music.width <= page.viewportSize().width);
      } else {
        assert(chat.y >= history.y + history.height);
      }
    }
  }
  await checkMusicPosition();
  await b.click(".chat-heading");
  await a.fill("#room-chat input", "डील करूया? 🎲 <img src=x>");
  await a.press("#room-chat input", "Enter");
  await b.waitForSelector(".chat-heading strong:not([hidden])");
  assert.equal(await b.innerText(".chat-heading strong"), "1");
  await b.click(".chat-heading");
  assert.match(await b.innerText(".chat-log"), /डील करूया.*<img src=x>/);
  assert.equal(await b.locator(".chat-log img").count(), 0);
  await b.fill("#room-chat input", "Five passes for Paris?");
  await b.click("#room-chat form button");
  await a.waitForSelector(".chat-log .theirs");
  assert.match(await a.innerText(".chat-log .theirs"), /Five passes for Paris/);
  assert.equal(await a.locator(".chat-log .mine").count(), 1);
  assert(await a.isEnabled("#roll"));
  await checkMusicPosition();
  assert(await a.isVisible(".music-box"));
  await a.screenshot({ path: process.env.SHOTS + "/music-wide.png" });
  await b.click(".music-heading");
  const load = async (p, url) => {
    await p.fill(".music-box input", url);
    await p.click(".music-box form button");
  };
  await load(b, "https://example.com/watch?v=M7lc1UVf-VE");
  await b.waitForSelector(".music-error:not(:empty)");
  await a.evaluate(() => (window.blocked = true));
  await load(b, "https://youtu.be/M7lc1UVf-VE?si=abc");
  await a.click(".music-enable");
  for (const p of [a, b])
    await p.waitForSelector('[data-video="M7lc1UVf-VE"][data-playing=yes]', {
      state: "attached",
    });
  await checkMusicPosition();
  for (const width of [1024, 1240, 1920]) {
    await a.setViewportSize({ width, height: 860 });
    await checkMusicPosition();
    assert.equal(await a.locator("[data-playing=yes]").count(), 1);
  }
  await a.click("[data-music=toggle]");
  await b.waitForSelector("[data-playing=no]", { state: "attached" });
  const timeAt = async (p, t) =>
    p.waitForFunction(
      (value) =>
        Math.abs(
          Number(document.querySelector("[data-video]")?.dataset.position) -
            value,
        ) < 0.2,
      t,
    );
  await b.locator(".music-seek input").fill("60");
  await Promise.all([a, b].map((p) => timeAt(p, 60)));
  await a.click('[data-music="back"]');
  await timeAt(b, 50);
  assert.equal(await b.getAttribute("[data-video]", "data-playing"), "no");
  await b.reload();
  await b.waitForSelector(".chat-log .mine");
  assert.equal(await b.locator(".chat-log > div").count(), 2);
  assert.equal(await a.locator(".chat-log > div").count(), 2);
  await b.waitForSelector("[data-playing=no]", { state: "attached" });
  assert.equal(await b.inputValue(".music-seek input"), "50");
  await b.click("[data-music=toggle]");
  await a.waitForSelector("[data-playing=yes]", { state: "attached" });
  await b.click('[data-music="forward"]');
  await timeAt(a, 60);
  assert.equal(await a.getAttribute("[data-video]", "data-playing"), "yes");
  await load(a, "https://www.youtube.com/watch?v=abcdefghijk");
  await b.waitForSelector("[data-video=abcdefghijk][data-playing=yes]", {
    state: "attached",
  });
  await b
    .locator("#room-music")
    .screenshot({ path: process.env.SHOTS + "/music-panel.png" });
  assert(
    await b
      .locator("#room-music")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await b.click("[data-music=remove]");
  await a.waitForSelector(".music-track", { state: "hidden" });
  assert(await a.isEnabled("#roll"));
  await b.close();
  await a.goto(root + "/?solo");
  const g = fresh(4);
  boardFor(g).forEach((t, n) => {
    if (t.price && n % 3) {
      g.owners[n] = n % 4;
      g.levels[n] = n % 3;
    }
  });
  g.loans[2] = 660;
  await a.evaluate((g) => localStorage.setItem("mum-v1", JSON.stringify(g)), g);
  await a.reload();
  await a.waitForSelector("#roll:enabled");
  await a.waitForTimeout(400);
  await a
    .locator("#board")
    .screenshot({ path: process.env.SHOTS + "/card-colours.png" });
  console.log(
    "Guest load, unlock, host pause, reload, resume, replacement, removal and game controls passed",
  );
} finally {
  await browser.close();
}
