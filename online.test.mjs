import { once } from "node:events";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fresh, move } from "./match.mjs";
const g = fresh(),
  users = ["Asha", "Ravi"];
assert(!move(g, users, 1, "roll", 0));
assert(move(g, users, 0, "roll", 0, () => 0));
assert(move(g, users, 0, "buy", 1));
assert(move(g, users, 1, "roll", 2, () => 0));
assert(move(g, users, 1, "ask", 3));
assert(!move(g, users, 1, "waive", 4));
assert(move(g, users, 0, "decline", 4));
assert(move(g, users, 1, "pay", 5));
assert(!move(g, users, 1, "pay", 5));
assert.deepEqual(
  g.players.map((p) => p.cash),
  [14040, 14760],
);
process.env.GAME_DATA = await mkdtemp(tmpdir() + "/mt-test-");
process.env.PORT = process.env.LOCAL_PORT = "0";
const testFallback = process.env.TEST_TURN === "hybrid";
process.env.CALL_MODE = process.env.TEST_TURN && !testFallback ? "relay" : "hybrid";
if (!process.env.TEST_TURN) process.env.ICE_SERVERS = "[]";
process.env.HOST = "127.0.0.1";
const { server, localServer } = await import("./server.mjs");
for (const listener of [server, localServer])
  if (!listener.listening) await once(listener, "listening");
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const url = "http://127.0.0.1:" + server.address().port + "/";
const a = await browser.newPage({ viewport: { width: 1360, height: 850 } });
const mobile = process.env.TEST_WEBKIT ? await webkit.launch() : browser;
const b = await mobile.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
});
await b.addInitScript(() => {
  // Reproduce the first-play restriction until the user taps the recovery button.
  const play = HTMLMediaElement.prototype.play;
  window.blockAudio = true;
  HTMLMediaElement.prototype.play = function () {
    if (this.tagName === "AUDIO" && window.blockAudio)
      return Promise.reject(
        new DOMException("Tap required", "NotAllowedError"),
      );
    return play.call(this);
  };
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest("#unlock-audio")) window.blockAudio = false;
    },
    true,
  );
  const Original = window.RTCPeerConnection;
  window.RTCPeerConnection = class extends Original {
    constructor(config) {
      super(config);
      window.testConnection = this;
    }
  };
});

// Simulate one restrictive network while the other browser uses normal hybrid ICE.
if (testFallback) await a.addInitScript(() => {
  window.RTCPeerConnection = class extends window.RTCPeerConnection {
    constructor(config) {
      super({ ...config, iceTransportPolicy: "relay" });
    }
  };
});

async function register(p, name) {
  p.setDefaultTimeout(process.env.TEST_WEBKIT ? 45000 : 22000);
  p.on("pageerror", (e) => {
    throw e;
  });
  p.on("console", (m) => {
    if (m.type() === "error" && !/status of (404|409)/.test(m.text()))
      throw Error(m.text());
  });
  await p.goto(
    p === a ? "http://127.0.0.1:" + localServer.address().port + "/" : url,
  );
  await p.click(".switch");
  await p.fill("[name=name]", name);
  await p.fill("[name=password]", "testing12345");
  await p.click(".primary");
  await p.waitForSelector("#create");
}
try {
  await Promise.all([register(a, "Asha"), register(b, "Ravi")]);
  await a.selectOption("#capacity", "3");
  await a.selectOption("#turn-order", "join");
  await a.click("#create");
  await a.waitForFunction(
    () => document.querySelector("#copy span")?.textContent.length === 10,
  );
  const code = await a.innerText("#copy span");
  console.log("created");
  await a.waitForSelector("#resize");
  assert.equal(await a.inputValue("#resize"), "3");
  await a.selectOption("#resize", "2");
  await a.waitForSelector("#resize:enabled");
  await b.fill("#code", "0000000000");
  await b.click(".secondary");
  await b.getByText(/Room not found/).waitFor();
  await b.fill("#code", code.toLowerCase().slice(0, 5) + " - " + code.slice(5));
  await b.click(".secondary");
  await Promise.all(
    [a, b].map((p) =>
      p.waitForFunction(() =>
        document
          .querySelector("#connection")
          ?.textContent.includes("Connected"),
      ),
    ),
  );
  assert.deepEqual(await b.locator(".name-tag:visible").allTextContents(), [
    "Asha",
    "Ravi",
  ]);
  console.log("connected");
  await a.evaluate(() => {
    const devices = navigator.mediaDevices,
      real = devices.getUserMedia.bind(devices);
    devices.getUserMedia = (opts) => {
      devices.getUserMedia = real;
      return Promise.reject(new DOMException("No device", "NotFoundError"));
    };
  });
  await a.click("#camera");
  await a.getByText(/Connect a webcam/).waitFor();
  console.log("missing camera handled");
  await a.click("#microphone");
  await a.waitForSelector('#microphone[aria-pressed="true"]');
  await b.click("#unlock-audio");
  await b.waitForFunction(async () => {
    const sound = document.querySelector("#call audio");
    if (
      !sound ||
      sound.paused ||
      sound.muted ||
      sound.currentTime <= 0 ||
      !document.querySelector("#peer").hidden
    )
      return false;
    const reports = await window.testConnection.getStats();
    return [...reports.values()].some(
      (r) =>
        r.type === "inbound-rtp" &&
        (r.kind || r.mediaType) === "audio" &&
        r.totalAudioEnergy > 0,
    );
  });
  console.log(
    "audio-only received with positive energy after blocked playback",
  );
  await b.click("#speaker");
  assert(await b.locator("#call audio").evaluate((a) => a.muted));
  await b.click("#speaker");
  await b.waitForFunction(() => {
    const audio = document.querySelector("#call audio");
    return !audio.paused && !audio.muted;
  });
  if (process.env.TEST_WEBKIT) {
    await mobile.close();
    await browser.close();
    console.log("WebKit playback passed");
    process.exit(0);
  }
  await b.click("#microphone");
  await b.waitForSelector('#microphone[aria-pressed="true"]');
  for (const p of [a, b]) {
    await p.waitForFunction(() => {
      const sound = document.querySelector("#call audio");
      return (
        !sound.paused &&
        !sound.muted &&
        sound.currentTime > 0 &&
        !sound.srcObject.getAudioTracks()[0]?.muted
      );
    });
    await p.click("#camera");
    await p.waitForFunction(() => {
      const v = document.querySelector("#mine");
      return v.videoWidth > 0 && v.currentTime > 0 && !v.hidden && !v.paused;
    });
  }
  await Promise.all(
    [a, b].map((p) =>
      p.waitForFunction(() => {
        const v = document.querySelector("#peer");
        return (
          v?.videoWidth > 0 &&
          v.currentTime > 0 &&
          v.srcObject.getAudioTracks().length === 0 &&
          !document.querySelector("#call audio").paused &&
          !v.hidden
        );
      }),
    ),
  );
  console.log("bidirectional tracks");
  if (testFallback || !process.env.TEST_TURN) {
    const route = await b.evaluate(async () => {
      const pc = window.testConnection;
      const stats = await pc.getStats();
      const transport = [...stats.values()].find(s => s.selectedCandidatePairId);
      const pair = stats.get(transport.selectedCandidatePairId);
      return [pc.getConfiguration().iceTransportPolicy,
        stats.get(pair.localCandidateId).candidateType,
        stats.get(pair.remoteCandidateId).candidateType];
    });
    console.log("selected ICE route", route);
    assert.equal(route[0], "all");
    if (testFallback) {
      assert.equal(route[2], "relay");
      await browser.close();
      process.exit(0);
    }
    assert(!route.includes("relay"));
  }
  if (process.env.TEST_TURN) {
    assert.equal(await b.evaluate(() => window.testConnection.getConfiguration().iceTransportPolicy), "relay");
    console.log("ready for test relay shutdown");
    for (const page of [a, b]) {
      await page.waitForFunction(() =>
        document.querySelector("#camera:disabled") &&
        document.querySelector("#microphone:disabled") &&
        !document.querySelector("#mine").srcObject &&
        !document.querySelector("#peer").srcObject &&
        !document.querySelector("#call audio").srcObject,
        null, { timeout: 55000 });
    }
    console.log("both clients released media");
    await a.click("#retry");
    await b.waitForFunction(() => window.testConnection.connectionState !== "closed");
    await b.waitForFunction(() => window.testConnection.connectionState === "closed", null, { timeout: 30000 });
    assert.equal(await b.innerText("#copy span"), code);
    console.log("no direct fallback, room preserved");
    await browser.close();
    process.exit(0);
  }
  await a.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/call-test.png",
  });
  await b.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/call-mobile.png",
    fullPage: true,
  });
  assert(await b.isDisabled("#roll"));
  async function finishRoll(page) {
    for (let attempt = 0; attempt < 12; attempt++) {
      await page.waitForSelector("#roll:enabled");
      await page.click("#roll");
      await page.waitForFunction(
        () =>
          document.querySelector("#prompt button") ||
          document
            .querySelector("#roll")
            ?.textContent.includes("Waiting for") ||
          document
            .querySelector("#roll:enabled")
            ?.textContent.includes("Roll again"),
      );
      if (await page.locator("#prompt button").count())
        await page.locator("#prompt button").first().click();
      await page.waitForFunction(
        () =>
          document
            .querySelector("#roll")
            ?.textContent.includes("Waiting for") ||
          document
            .querySelector("#roll:enabled")
            ?.textContent.includes("Roll again"),
      );
      if ((await page.innerText("#roll")).includes("Waiting for")) return;
    }
    throw Error("Unexpected roll chain");
  }
  await finishRoll(a);
  await b.waitForSelector("#roll:enabled");
  await a.waitForFunction(() =>
    document.querySelector("#roll")?.textContent.includes("Waiting for"),
  );
  assert.deepEqual(
    await b.locator(".location").allTextContents(),
    await a.locator(".location").allTextContents(),
  );
  console.log("move synced");
  await a.click("#camera");
  await b.waitForFunction(() => document.querySelector("#peer").hidden);
  await b.reload();
  await b.waitForSelector("#roll:enabled");
  await b.waitForFunction(() =>
    document.querySelector("#connection")?.textContent.includes("Connected"),
  );
  console.log("reconnected");
  await a.click("#hangup");
  assert.equal(
    await a
      .locator("#mine")
      .evaluate((v) => v.srcObject?.getTracks().length ?? 0),
    0,
  );
  assert(await a.locator("#call audio").evaluate((v) => v.muted));
  assert(await b.isEnabled("#roll"));
  const c = await browser.newPage({ viewport: { width: 375, height: 820 } });
  const d = await browser.newPage({ viewport: { width: 375, height: 820 } });
  await Promise.all([register(c, "Rita"), register(d, "Amit")]);
  await c.fill("#code", code);
  await c.click(".secondary");
  await c.getByText(/Room full/).waitFor();
  await a.selectOption("#resize", "4");
  await a.waitForSelector("#resize:enabled");
  await c.click(".secondary");
  await c.waitForSelector("#call");
  await d.fill("#code", code);
  await d.click(".secondary");
  const pages = [a, b, c, d];
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction(
        () =>
          document.querySelectorAll(".player").length === 4 &&
          document
            .querySelector("#connection")
            .textContent.includes("Connected"),
      ),
    ),
  );
  assert.equal(await b.locator("#resize").count(), 0);
  assert(await a.locator('#resize option[value="3"]').isDisabled());
  await a.click("#camera");
  await Promise.all(
    [b, c, d].map((p) =>
      p.waitForFunction(() =>
        [...document.querySelectorAll(".feeds video")].some(
          (v) => v.dataset.seat === "0" && !v.hidden && v.videoWidth > 0,
        ),
      ),
    ),
  );
  await a.screenshot({
    path: (process.env.SHOTS || "/tmp") + "/room-four.png",
  });
  console.log("4 connected and host video received on 3 peers");
  for (const page of [b, c, d]) await finishRoll(page);
  await a.waitForSelector("#roll:enabled");
  console.log("4 player cycle verified");
  b.once("dialog", (dialog) => dialog.accept());
  await b.click("#leave");
  await b.waitForSelector("#logout");
  await a.waitForFunction(
    () => document.querySelectorAll(".player").length === 3,
  );
  await a.selectOption("#resize", "3");
  await a.waitForSelector("#resize:enabled");
  a.once("dialog", (dialog) => dialog.accept());
  await a.click("#leave");
  await a.waitForSelector("#logout");
  await a.click("#logout");
  await a.fill("[name=name]", "Asha");
  await a.fill("[name=password]", "testing12345");
  await a.click(".primary");
  await a.waitForSelector("#create");
  console.log("login verified");
  await browser.close();
  process.exit(0);
} catch (e) {
  console.error(e);
  console.log(
    await b.evaluate(() => {
      const pc = window.testConnection;
      return [
        pc?.iceConnectionState,
        pc?.signalingState,
        pc?.iceGatheringState,
        pc?.connectionState,
      ];
    }),
  );
  for (const p of [a, b])
    console.log((await p.innerText("body")).slice(0, 500));
  if (mobile !== browser) await mobile.close();
  await browser.close();
  process.exit(1);
}
