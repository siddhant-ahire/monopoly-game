import { roomText } from "./room-labels.js";
import {
  createElement,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  PhoneOff,
  LogOut,
  Copy,
  RefreshCw,
} from "lucide";
const icon = (i) => createElement(i).outerHTML;
export function callPanel(panel, post, rtc, leave) {
  const el = (s) => panel.querySelector(s);
  panel.innerHTML = `<div class="roomhead"><button id="copy" title="${roomText("कोड कॉपी करा", "Copy room code")}">${icon(Copy)} <span></span></button><span id="connection"></span><button id="leave" aria-label="${roomText("खोली बंद करा", "End room")}" title="${roomText("खोली बंद करा", "End room")}">${icon(LogOut)}</button></div>
 <div class="feeds">${["mine"].map((id) => `<div><video id="${id}" autoplay playsinline ${id === "mine" ? "muted" : ""}></video><span></span><strong></strong></div>`).join("")}</div>
 <div class="media"><button id="camera"></button><button id="microphone"></button><button id="speaker"></button><button id="retry" title="${roomText("पुन्हा जोडा", "Reconnect call")}">${icon(RefreshCw)}</button><button id="hangup" title="${roomText("कॅमेरा व माइक बंद करा", "Stop video and voice")}" aria-label="${roomText("कॅमेरा व माइक बंद करा", "Stop video and voice")}">${icon(PhoneOff)}</button></div>
 <button id="unlock-audio" hidden>${roomText("आवाज सुरू करा", "Tap for sound")}</button>
 <div id="notice" role="status"></div>`;
  const mine = el("#mine"),
    status = el("#connection"),
    notice = el("#notice");
  const local = new MediaStream();
  mine.muted = true;
  mine.playsInline = true;
  mine.srcObject = local;
  const cameraSelect = document.createElement("select");
  cameraSelect.id = "camera-device";
  cameraSelect.hidden = true;
  cameraSelect.setAttribute("aria-label", roomText("कॅमेरा निवडा", "Choose camera"));
  notice.before(cameraSelect);
  async function listCameras() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "videoinput" && d.deviceId,
    );
    cameraSelect.hidden = cameras.length < 2;
    cameraSelect.replaceChildren(
      ...cameras.map(
        (d, i) => new Option(d.label || "Camera " + (i + 1), d.deviceId),
      ),
    );
    const current = track("video")?.getSettings().deviceId;
    if (current) cameraSelect.value = current;
  }
  async function preview() {
    if (!track("video")) return;
    mine.hidden = false;
    mine.srcObject = new MediaStream([track("video")]);
    try {
      await mine.play();
    } catch {
      notice.textContent = roomText("व्हिडिओसाठी टॅप करा", "Tap to play video");
    }
    listCameras().catch(() => {});
  }
  const peers = new Map();
  let capture = 0,
    epoch,
    room,
    stopped = false,
    muted = false;
  const videos = () => [...panel.querySelectorAll(".feeds video:not(#mine)")];
  // An audio-only call must keep playing even when Safari hides the video.
  const speaker = el("#speaker"),
    unlock = el("#unlock-audio");
  let listening = true;
  function speakerState() {
    const blocked = [...peers.values()].some((p) => p.blocked);
    const on = listening && !blocked;
    speaker.innerHTML = icon(on ? Volume2 : VolumeX);
    speaker.setAttribute("aria-pressed", String(on));
    speaker.title = on
      ? roomText("आवाज बंद करा", "Mute call")
      : roomText("आवाज सुरू करा", "Play call audio");
    speaker.setAttribute("aria-label", speaker.title);
    unlock.hidden = !listening || !blocked;
  }
  function playAudio(link) {
    const audio = link.audio;
    if (!audio.srcObject || !audio.isConnected || !listening || stopped) return;
    audio.muted = false;
    audio.play().catch(() => {
      if (!audio.isConnected || !listening || !audio.paused) return;
      link.blocked = true;
      speakerState();
    });
  }
  function listen(value) {
    listening = value;
    for (const link of peers.values()) {
      link.audio.muted = !value;
      if (value) playAudio(link);
    }
    speakerState();
  }
  speaker.onclick = () => listen(!listening || !unlock.hidden);
  unlock.onclick = () => listen(true);
  speakerState();
  function resume() {
    if (!document.hidden && listening) peers.forEach(playAudio);
  }
  document.addEventListener("visibilitychange", resume);
  function mute(value) {
    muted = value;
    listen(!value);
  }
  function attach(kind, t) {
    return Promise.all(
      [...peers.values()].map(({ pc }) =>
        pc
          .getTransceivers()
          .find((tr) => tr.receiver.track.kind === kind)
          ?.sender.replaceTrack(t),
      ),
    );
  }
  const controls = { video: el("#camera"), audio: el("#microphone") };
  const track = (kind) => local.getTracks().find((t) => t.kind === kind);
  const relayOnly = rtc?.iceTransportPolicy === "relay";
  function mediaLocked() {
    return !rtc || (relayOnly && ![...peers.values()].some(
      link => link.pc.connectionState === "connected",
    ));
  }
  function send(payload, to) {
    if (stopped) return;
    for (const seat of to === undefined ? peers.keys() : [to]) {
      post("signal", { code: room.code, epoch, payload, to: seat }).catch(
        () => (status.textContent = roomText("पुन्हा जोडा", "Retry")),
      );
    }
  }
  function flags() {
    return { video: !!track("video"), audio: !!track("audio") };
  }
  function paint() {
    for (const [kind, button] of Object.entries(controls)) {
      const active = !!track(kind),
        camera = kind === "video";
      button.disabled = mediaLocked() || button.dataset.busy === "true";
      button.innerHTML = icon(
        camera ? (active ? Video : VideoOff) : active ? Mic : MicOff,
      );
      button.setAttribute("aria-pressed", String(active));
      button.title =
        (camera ? roomText("कॅमेरा", "Camera") : roomText("माइक", "Mic")) + (active ? " ON" : " OFF");
      button.setAttribute("aria-label", button.title);
    }
    mine.hidden = !track("video");
    if (mine.hidden) {
      cameraSelect.hidden = true;
      mine.srcObject = null;
    }
    if (!room) return;
    mine.nextElementSibling.textContent = roomText("तुम्ही", "You");
    mine.parentElement.lastChild.textContent = mine.hidden
      ? room.users[room.seat][0].toUpperCase()
      : "";
    for (const video of videos()) {
      const seat = Number(video.dataset.seat);
      const name = room.users[seat],
        flags = peers.get(seat)?.flags;
      video.hidden = muted || !flags?.video;
      video.nextElementSibling.textContent = name
        ? name +
          (room.online[seat] ? (flags?.audio ? "" : " · 🔇") : " · Offline")
        : roomText("प्रतीक्षा", "Waiting");
      video.parentElement.lastChild.textContent = video.hidden
        ? name?.[0].toUpperCase() || "…"
        : "";
    }
  }
  function closePeer() {
    for (const { pc, audio, timer } of peers.values()) {
      clearTimeout(timer);
      audio.onplaying = audio.onpause = null;
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      pc.onconnectionstatechange = pc.onicecandidate = pc.ontrack = null;
      pc.close();
    }
    peers.clear();
    speakerState();
    for (const video of videos()) video.parentElement.remove();
  }
  function stop() {
    stopped = true;
    document.removeEventListener("visibilitychange", resume);
    closePeer();
    local.getTracks().forEach((t) => t.stop());
  }
  window.addEventListener("pagehide", stop, { once: true });
  cameraSelect.onchange = async () => {
    const previous = track("video");
    if (!previous) return;
    const request = capture;
    cameraSelect.disabled = true;
    let next;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: cameraSelect.value } },
      });
      next = stream.getVideoTracks()[0];
      if (stopped || request !== capture || previous !== track("video")) {
        next.stop();
        return;
      }
      await attach("video", next);
      if (stopped || request !== capture || previous !== track("video")) {
        next.stop();
        return;
      }
      previous.stop();
      local.removeTrack(previous);
      local.addTrack(next);
      next.onended = () => {
        local.removeTrack(next);
        paint();
        send({ flags: flags() });
      };
      await preview();
      paint();
      send({ flags: flags() });
    } catch {
      next?.stop();
      notice.textContent = roomText("कॅमेरा बदला", "Camera unavailable");
      listCameras().catch(() => {});
    } finally {
      cameraSelect.disabled = false;
    }
  };
  for (const [kind, button] of Object.entries(controls)) {
    button.onclick = async () => {
      button.dataset.busy = "true";
      button.disabled = true;
      notice.textContent = "";
      if (muted) mute(false);
      else resume();
      try {
        let t = track(kind);
        if (t) {
          local.removeTrack(t);
          t.stop();
          await attach(kind, null);
        } else {
          if (!navigator.mediaDevices?.getUserMedia) throw Error("https");
          const request = capture;
          const stream = await navigator.mediaDevices.getUserMedia(
            kind === "video"
              ? {
                  video: {
                    width: { ideal: 640 },
                    height: { ideal: 360 },
                    facingMode: "user",
                  },
                }
              : { audio: { echoCancellation: true, noiseSuppression: true } },
          );
          t = stream.getTracks()[0];
          if (stopped || request !== capture) {
            t.stop();
            return;
          }
          local.addTrack(t);
          if (kind === "video") await preview();
          t.onended = () => {
            local.removeTrack(t);
            paint();
            send({ flags: flags() });
          };
          if (t.readyState === "live") await attach(kind, t);
          resume();
        }
        send({ flags: flags() });
      } catch (e) {
        const device = kind === "video" ? "Camera" : "Microphone";
        notice.textContent = !window.isSecureContext
          ? roomText("HTTPS आवश्यक", "Open over HTTPS")
          : e.name === "NotFoundError"
            ? kind === "video"
              ? roomText("कॅमेरा सापडला नाही", "Connect a webcam and retry")
              : roomText("माइक सापडला नाही", "Connect a microphone")
            : e.name === "NotAllowedError"
              ? roomText("परवानगी द्या", "Allow " + device + " in browser and device settings")
              : e.name === "NotReadableError"
                ? roomText("साधन व्यस्त", "Close other apps using your " + device)
                : roomText("पुन्हा प्रयत्न करा", device + " unavailable (" + e.name + ")");
      } finally {
        delete button.dataset.busy;
        paint();
      }
    };
  }
  function play(video) {
    if (!video.hidden && video.srcObject?.getVideoTracks().length)
      video.play().catch(() => {
        if (!video.hidden && video.paused && video.isConnected)
          notice.textContent = roomText("व्हिडिओसाठी टॅप करा", "Tap to play video");
      });
  }
  function connectionStatus() {
    const states = [...peers.values()].map((p) => p.pc.connectionState);
    if (!rtc) {
      status.textContent = roomText("कॉल बंद", "Calls disabled");
      return;
    }
    status.textContent = !states.length
      ? roomText("प्रतीक्षा", "Waiting")
      : states.every((s) => s === "connected")
        ? roomText("जोडले", "Connected")
        : states.some((s) => s === "closed" || s === "failed" || s === "disconnected")
          ? roomText("पुन्हा जोडा", "Retry")
          : roomText("जोडत आहे", "Connecting");
  }
  async function connect(seat, video) {
    const pc = new RTCPeerConnection(rtc),
      remote = new MediaStream();
    const audio = document.createElement("audio");
    audio.dataset.seat = seat;
    audio.muted = !listening;
    panel.append(audio);
    const link = {
      audio,
      blocked: false,
      pc,
      video,
      flags: {},
      pending: [],
      serial: Promise.resolve(),
    };
    peers.set(seat, link);
    const valid = () => peers.get(seat) === link && !link.failed;
    video.srcObject = remote;
    audio.onplaying = () => {
      link.blocked = false;
      speakerState();
    };
    audio.onpause = () => {
      if (valid() && listening && audio.srcObject && link.flags.audio) {
        link.blocked = true;
        speakerState();
      }
    };
    function failLink() {
      if (!valid()) return;
      clearTimeout(link.timer);
      link.failed = true;
      link.flags = {};
      pc.close();
      audio.srcObject = video.srcObject = null;
      link.blocked = false;
      speakerState();
      if ([...peers.values()].every(p => p.failed)) {
        releaseMedia();
        notice.textContent = roomText("कॉल उपलब्ध नाही. पुन्हा जोडा.", "Call unavailable. Tap Reconnect to retry.");
      }
      paint();
      connectionStatus();
    }
    if (relayOnly) link.timer = setTimeout(failLink, 20000);
    pc.onconnectionstatechange = () => {
      if (!valid()) return;
      if (relayOnly) {
        if (pc.connectionState === "failed") return failLink();
        if (pc.connectionState === "disconnected") {
          clearTimeout(link.timer);
          link.timer = setTimeout(failLink, 5000);
        }
        if (pc.connectionState === "connected") clearTimeout(link.timer);
        paint();
      }
      connectionStatus();
      if (pc.connectionState === "connected") send({ flags: flags() }, seat);
    };
    pc.ontrack = ({ track }) => {
      if (!valid()) return;
      if (track.kind === "audio") {
        audio.srcObject = new MediaStream([track]);
        track.onunmute = () => {
          if (valid()) playAudio(link);
        };
        playAudio(link);
        return;
      }
      remote.addTrack(track);
      track.onunmute = () => {
        if (valid()) {
          paint();
          play(video);
        }
      };
      play(video);
    };
    pc.onicecandidate = (e) => {
      if (valid() && e.candidate) send({ candidate: e.candidate }, seat);
    };
    if (room.seat < seat) {
      for (const kind of ["audio", "video"])
        pc.addTransceiver(track(kind) || kind, { direction: "sendrecv" });
      await pc.setLocalDescription(await pc.createOffer());
      if (valid()) send({ description: pc.localDescription }, seat);
    }
  }
  async function receive(data, link) {
    const { from } = data;
    if (link.failed || epoch !== data.epoch || peers.get(from) !== link) return;
    const { pc, pending, video } = link;
    const { description, candidate, flags: state } = data.payload;
    if (state) {
      link.flags = state;
      paint();
      if (state.audio) playAudio(link);
      if (state.video) play(video);
    }
    if (candidate) {
      if (!pc.remoteDescription) pending.push(candidate);
      else await pc.addIceCandidate(candidate);
    }
    if (description) {
      await pc.setRemoteDescription(description);
      if (peers.get(from) !== link) return;
      for (const c of pending) await pc.addIceCandidate(c);
      pending.length = 0;
      if (description.type === "offer") {
        for (const tr of pc.getTransceivers()) {
          tr.direction = "sendrecv";
          await tr.sender.replaceTrack(track(tr.receiver.track.kind) || null);
        }
        await pc.setLocalDescription(await pc.createAnswer());
        if (peers.get(from) === link)
          send({ description: pc.localDescription }, from);
      }
    }
  }
  notice.onclick = () => {
    mute(false);
    paint();
    notice.textContent = "";
    if (track("video")) mine.play().catch(() => {});
    videos().forEach(play);
  };
  el("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      notice.textContent = roomText("कोड कॉपी केला", "Room code copied");
    } catch {
      notice.textContent = room.code;
    }
  };
  function releaseMedia() {
    capture++;
    for (const t of local.getTracks()) {
      local.removeTrack(t);
      t.stop();
      attach(t.kind, null).catch(() => {});
    }
  }
  el("#hangup").onclick = () => {
    releaseMedia();
    mute(true);
    paint();
    send({ flags: flags() });
    notice.textContent = roomText("कॉल बंद", "Tap to hear your friend again");
  };
  el("#leave").onclick = leave;
  if (!rtc) {
    speaker.disabled = el("#retry").disabled = el("#hangup").disabled = true;
  }
  el("#retry").onclick = () =>
    post("retry", { code: room.code }).catch(
      () => (status.textContent = roomText("प्रतीक्षा", "Waiting")),
    );
  paint();
  return {
    stop,
    disconnect() {
      epoch = null;
      closePeer();
      if (relayOnly) { releaseMedia(); paint(); }
      status.textContent = roomText("पुन्हा जोडत आहे", "Reconnecting");
    },
    signal(data) {
      const link = peers.get(data.from);
      if (link)
        link.serial = link.serial
          .then(() => receive(data, link))
          .catch(() => {
            if (peers.get(data.from) === link)
              status.textContent = roomText("पुन्हा जोडा", "Retry");
          });
    },
    state(data) {
      room = data;
      el("#copy span").textContent = data.code;
      if (epoch === data.epoch) {
        paint();
        return;
      }
      epoch = data.epoch;
      closePeer();
      if (relayOnly) notice.textContent = "";
      const seats = data.users.map((_, i) => i).filter((i) => i !== data.seat);
      if (!seats.length) seats.push(1);
      for (const [index, seat] of seats.entries()) {
        const tile = document.createElement("div");
        tile.innerHTML =
          "<video autoplay playsinline></video><span></span><strong></strong>";
        const video = tile.firstChild;
        if (!index) video.id = "peer";
        video.dataset.seat = seat;
        video.muted = true;
        el(".feeds").append(tile);
        if (rtc && data.online[seat])
          connect(seat, video).catch(
            () => (status.textContent = roomText("पुन्हा जोडा", "Retry")),
          );
      }
      if (relayOnly && !peers.size) releaseMedia();
      paint();
      connectionStatus();
    },
  };
}
