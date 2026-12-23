import { roomText, roomHTML as bi } from "./room-labels.js";
import {
  createElement,
  Music2,
  Play,
  Pause,
  Trash2,
  RotateCcw,
  RotateCw,
  Volume2,
  Search,
} from "lucide";
import "./music.css";

const icon = (i) => createElement(i).outerHTML;
function formatTime(seconds) {
  const total = Math.floor(seconds),
    hours = Math.floor(total / 3600),
    minutes = Math.floor(total / 60) % 60;
  const two = (n) => String(n).padStart(2, "0");
  return (hours ? hours + ":" + two(minutes) : minutes) + ":" + two(total % 60);
}
function videoId(text) {
  try {
    const url = new URL(text.match(/^https?:\/\//i) ? text : "https://" + text);
    if (!["https:", "http:"].includes(url.protocol)) return;
    const host = url.hostname.replace(/^(www|m|music)\./, "");
    const [, kind, id] = url.pathname.split("/");
    let value;
    if (host === "youtu.be") value = kind;
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (kind === "watch") value = url.searchParams.get("v");
      else if (["embed", "shorts", "live"].includes(kind)) value = id;
    }
    return value && /^[\w-]{11}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

let loading;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => {
        clearTimeout(timeout);
        loading = null;
        script.remove();
        reject(new Error("YouTube unavailable"));
      };
      const timeout = setTimeout(fail, 15000);
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timeout);
        resolve(window.YT);
      };
      script.onerror = fail;
      script.src = "https://www.youtube.com/iframe_api";
      document.head.append(script);
    });
  return loading;
}

export function roomMusic(sidebar, post, code) {
  const panel = document.createElement("section");
  panel.className = "panel";
  panel.id = "room-music";
  panel.innerHTML = `<button class="music-heading" aria-expanded="false">${icon(Music2)}${bi("संगीत", "Room music")}<b>＋</b></button>
 <div class="music-box" hidden>
 <form><input type="text" autocomplete="off" aria-label="${roomText("गाणे किंवा YouTube लिंक", "Song or YouTube link")}" placeholder="${roomText("गाणे किंवा लिंक", "Song or link")}" required>
 <button type="submit">${icon(Search)}${bi("शोधा", "Search")}</button></form>
 <small class="music-hint">${roomText("YouTube वर शोधा व लिंक पेस्ट करा", "Search on YouTube, then paste a link to play for everyone.", "<br>")}</small>
 <div class="music-error" role="alert"></div>
 </div>
 <div class="music-track" hidden>
 <div class="music-by"></div>
 <div class="music-screen"></div>
 <button class="music-enable" hidden>${bi("या उपकरणावर ऐका", "Tap to listen on this device")}</button>
 <div class="music-seek">
 <button data-music="back" aria-label="${roomText("१० सेकंद मागे", "Back 10 seconds")}" disabled>${icon(RotateCcw)}10</button>
 <div><input type="range" min="0" max="0" step="1" value="0" disabled aria-label="${roomText("व्हिडिओची वेळ", "Seek for everyone")}">
 <div class="music-times"><span>0:00</span><span>–:––</span></div></div>
 <button data-music="forward" aria-label="${roomText("१० सेकंद पुढे", "Forward 10 seconds")}" disabled>10${icon(RotateCw)}</button>
 </div>
 <div class="music-actions">
 <button data-music="toggle"></button>
 <button data-music="replay">${icon(RotateCcw)}${bi("पुन्हा", "Replay")}</button>
 <button data-music="remove">${icon(Trash2)}${bi("काढा", "Remove")}</button>
 </div>
 <label>${icon(Volume2)}${bi("माझा आवाज", "My volume")}<input type="range" min="0" max="100" value="45" aria-label="${roomText("संगीताचा आवाज", "My music volume")}"></label>
 <div class="music-status" role="status"></div>
 </div>`;
  sidebar.append(panel);
  const find = (s) => panel.querySelector(s);
  const heading = find(".music-heading"),
    box = find(".music-box"),
    form = find("form"),
    input = find("form input"),
    submit = find("form button"),
    track = find(".music-track"),
    screen = find(".music-screen"),
    toggle = find("[data-music=toggle]"),
    volume = find("label input[type=range]"),
    timeline = find(".music-seek input"),
    elapsed = find(".music-times span:first-child"),
    totalTime = find(".music-times span:last-child"),
    back = find("[data-music=back]"),
    forward = find("[data-music=forward]"),
    enable = find(".music-enable"),
    status = find(".music-status"),
    error = find(".music-error");
  let state,
    stamp,
    player,
    ready = false,
    generation = 0,
    blocked = false,
    offline = true,
    watchdog,
    failed = false;
  const position = () =>
    state.position + (state.playing ? (performance.now() - stamp) / 1000 : 0);
  function expand(open) {
    box.hidden = !open;
    heading.setAttribute("aria-expanded", String(open));
    heading.querySelector("b").textContent = open ? "−" : "＋";
  }
  const wide = matchMedia("(min-width: 1240px) and (min-height: 591px)");
  expand(wide.matches);
  wide.onchange = () => {
    if (!state?.videoId && !input.value) expand(wide.matches);
  };
  heading.onclick = () => expand(box.hidden);
  function updateInput() {
    const value = input.value.trim();
    const link = videoId(value) || /^(https?:\/\/|www\.|youtu)/i.test(value);
    submit.innerHTML = link
      ? icon(Play) +
        (state?.videoId ? bi("बदला", "Replace") : bi("चालवा", "Play"))
      : icon(Search) + bi("शोधा", "Search");
  }
  input.oninput = () => {
    error.textContent = "";
    updateInput();
  };
  async function send(action, extra = {}) {
    if (offline || !state) return;
    error.textContent = "";
    try {
      await post("music", { code, action, rev: state.rev, ...extra });
      return true;
    } catch (e) {
      expand(true);
      error.textContent = e.message;
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const value = input.value.trim(),
      id = videoId(value);
    if (!value) return;
    if (id) {
      if (await send("load", { videoId: id })) {
        input.value = "";
        updateInput();
      }
    } else if (/^(https?:\/\/|www\.|youtu)/i.test(value)) {
      error.innerHTML = bi(
        "योग्य YouTube लिंक द्या",
        "Paste a valid YouTube video link.",
      );
    } else {
      window.open(
        "https://www.youtube.com/results?search_query=" +
          encodeURIComponent(value),
        "_blank",
        "noopener,noreferrer",
      );
      input.select();
    }
  };
  toggle.onclick = () => {
    if (!state.playing) return send("play");
    const position =
      ready && player.getPlayerState() === 1
        ? player.getCurrentTime()
        : undefined;
    return send("pause", { position });
  };
  find("[data-music=replay]").onclick = () => send("replay");
  find("[data-music=remove]").onclick = () => send("remove");
  volume.oninput = () => {
    if (ready) player.setVolume(+volume.value);
  };
  let dragging = false;
  function currentTime() {
    return state.playing && player.getPlayerState() === 1
      ? player.getCurrentTime()
      : position();
  }
  function displayTime(value) {
    elapsed.textContent = formatTime(value);
    timeline.setAttribute(
      "aria-valuetext",
      elapsed.textContent + " / " + totalTime.textContent,
    );
  }
  function progress() {
    const duration = ready && !offline ? player.getDuration() : 0;
    const available = Number.isFinite(duration) && duration > 0;
    timeline.disabled = back.disabled = forward.disabled = !available;
    if (!available) {
      dragging = false;
      timeline.value = 0;
      totalTime.textContent = "–:––";
      displayTime(0);
      return;
    }
    if (dragging) return;
    timeline.max = Math.ceil(duration) - 1;
    totalTime.textContent = formatTime(duration);
    const time = Math.min(duration, Math.max(0, currentTime()));
    timeline.value = Math.floor(time);
    displayTime(time);
  }
  function seek(seconds) {
    if (!ready || offline || timeline.disabled) return;
    const duration = player.getDuration();
    if (duration > 0)
      send("seek", {
        position: Math.max(0, Math.min(seconds, Math.ceil(duration) - 1)),
        duration,
      });
  }
  back.onclick = () => seek(currentTime() - 10);
  forward.onclick = () => seek(currentTime() + 10);
  timeline.oninput = () => {
    dragging = true;
    displayTime(+timeline.value);
  };
  timeline.onchange = () => {
    dragging = false;
    seek(+timeline.value);
  };
  timeline.onpointercancel = timeline.onblur = () => {
    dragging = false;
  };
  const clock = setInterval(() => {
    if (ready && !offline) progress();
  }, 500);
  function reset() {
    generation++;
    clearTimeout(watchdog);
    ready = false;
    blocked = false;
    failed = false;
    player?.destroy();
    player = null;
    progress();
    screen.replaceChildren();
    enable.hidden = true;
    status.textContent = "";
  }
  function prompt() {
    if (!state?.playing || offline || failed) return;
    blocked = true;
    enable.hidden = false;
  }
  function sync() {
    if (!ready || offline || failed) return;
    clearTimeout(watchdog);
    progress();
    if (!state.playing) {
      if (player.getPlayerState() !== 2) player.pauseVideo();
      if (Math.abs(player.getCurrentTime() - state.position) > 0.1) {
        player.seekTo(state.position, true);
        // YouTube can ignore a seek while buffering a previous paused frame.
        watchdog = setTimeout(() => {
          if (
            ready &&
            !offline &&
            !state.playing &&
            Math.abs(player.getCurrentTime() - state.position) > 1
          )
            player.seekTo(state.position, true);
        }, 2200);
      }
      enable.hidden = true;
      blocked = false;
      return;
    }
    const pos = position();
    if (Math.abs(player.getCurrentTime() - pos) > 0.5) player.seekTo(pos, true);
    player.playVideo();
    watchdog = setTimeout(() => {
      if (ready && player.getPlayerState() !== 1) prompt();
    }, 4000);
  }
  enable.onclick = () => {
    if (failed) {
      mount();
      return;
    }
    if (!ready) return;
    blocked = false;
    enable.hidden = true;
    player.unMute();
    player.setVolume(+volume.value);
    sync();
  };
  function unavailable() {
    failed = true;
    ready = false;
    status.innerHTML = bi(
      "व्हिडिओ उपलब्ध नाही. दुसरी लिंक वापरा.",
      "Unable to play. Check your connection or try another video.",
    );
    enable.innerHTML = bi("पुन्हा प्रयत्न करा", "Retry on this device");
    enable.hidden = false;
  }
  async function mount() {
    reset();
    const token = generation;
    enable.innerHTML = bi("या उपकरणावर ऐका", "Tap to listen on this device");
    status.innerHTML = bi("जोडत आहे…", "Connecting to YouTube…");
    try {
      const YT = await youtube();
      if (token !== generation) return;
      const target = document.createElement("div");
      screen.append(target);
      watchdog = setTimeout(() => {
        if (!ready) unavailable();
      }, 15000);
      player = new YT.Player(target, {
        width: "100%",
        height: "100%",
        videoId: state.videoId,
        playerVars: {
          origin: location.origin,
          playsinline: 1,
          controls: 0,
          disablekb: 1,
          start: Math.floor(position()),
        },
        events: {
          onReady: () => {
            if (token !== generation) return;
            ready = true;
            failed = false;
            status.textContent = "";
            player.setVolume(+volume.value);
            sync();
          },
          onAutoplayBlocked: () => {
            if (token === generation) prompt();
          },
          onError: () => {
            if (token === generation) unavailable();
          },
          onStateChange: ({ data }) => {
            if (token !== generation || !ready || offline) return;
            if (data === 1) {
              if (!state.playing) {
                player.pauseVideo();
                return;
              }
              clearTimeout(watchdog);
              blocked = false;
              enable.hidden = true;
            } else if (data === 2 && state.playing) prompt();
            else if (
              data === 0 &&
              state.playing &&
              position() >= player.getDuration() - 2
            )
              send("ended");
          },
        },
      });
    } catch {
      if (token === generation) unavailable();
    }
  }
  const drift = setInterval(() => {
    if (
      !ready ||
      offline ||
      blocked ||
      !state?.playing ||
      player.getPlayerState() !== 1
    )
      return;
    const pos = position();
    if (
      Math.abs(player.getCurrentTime() - pos) > 2 &&
      pos < player.getDuration()
    )
      player.seekTo(pos, true);
  }, 5000);
  function receive(next) {
    if (!next || next.rev < (state?.rev ?? 0)) return;
    const changed = !state || state.rev !== next.rev || offline;
    const replace = next.videoId !== state?.videoId;
    state = next;
    stamp = performance.now();
    if (!changed) return;
    offline = false;
    panel.querySelectorAll("button").forEach((b) => (b.disabled = false));
    track.hidden = !state.videoId;
    updateInput();
    if (!state.videoId) {
      reset();
      return;
    }
    if (replace) {
      expand(true);
      error.textContent = "";
    }
    find(".music-by").textContent =
      (state.playing ? roomText("सुरू", "Playing") : roomText("थांबले", "Paused")) + " · " + state.by;
    toggle.innerHTML = state.playing
      ? icon(Pause) + bi("थांबवा", "Pause")
      : icon(Play) + bi("चालवा", "Play");
    if (replace) mount();
    else if (ready) sync();
    else progress();
  }
  function disconnect() {
    offline = true;
    progress();
    if (ready) player.pauseVideo();
    panel.querySelectorAll("button").forEach((b) => (b.disabled = true));
  }
  return {
    receive,
    disconnect,
    stop() {
      wide.onchange = null;
      clearInterval(clock);
      clearInterval(drift);
      reset();
    },
  };
}
