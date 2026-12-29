import { catalogue, editionFor, resolveBoard } from "./world-server.mjs";
import {
  luckyRound, luckyRoll, advanceLucky, recordLucky,
  sizes,
  seats,
  quickRounds,
  defaultBudget,
  validBudget,
} from "./data.js";
import { randomInt, randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { validLook } from "./character.js";
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { syncPilot, tickPilot, playMove, canRemove, ballotState, votePilot } from "./pilot.mjs";
import { fresh, removeSeat } from "./match.mjs";
const hash = promisify(scrypt),
  id = () => randomBytes(24).toString("hex");
const directory = resolve(process.env.GAME_DATA || ".private");
const accountFile = name => resolve(directory,
  createHash("sha256").update(name.toLowerCase()).digest("hex") + ".json");
// In hybrid mode ICE chooses a route independently for each pair of players.
export function callConfig({ CALL_MODE = "hybrid", ICE_SERVERS = "[]" } = process.env) {
  if (CALL_MODE === "direct")
    return { iceTransportPolicy: "all", iceServers: [] };
  const hybrid = CALL_MODE === "hybrid";
  if (!hybrid && CALL_MODE !== "relay") return null;

  const iceServers = [];
  const stun = new Set();
  let entries;
  try {
    entries = JSON.parse(ICE_SERVERS);
  } catch {
    return null;
  }
  if (!Array.isArray(entries)) return null;
  for (const entry of entries) {
    const urls = [];
    for (const url of [entry?.urls].flat()) {
      if (typeof url !== "string") continue;
      if (hybrid && /^stun:[^\s/?#@]+$/i.test(url)) stun.add(url);
      const turn = /^(turns?):([^\s/?#@]+)(?:\?transport=(udp|tcp))?$/i.exec(url);
      if (!turn || !entry.username || !entry.credential) continue;
      urls.push(url);
      // Existing Railway configs often contain just Coturn UDP and TCP URLs.
      if (hybrid && /^turn$/i.test(turn[1]) && !/^tcp$/i.test(turn[3]))
        stun.add("stun:" + turn[2]);
    }
    if (urls.length)
      iceServers.push({ urls, username: entry.username, credential: entry.credential });
  }
  if (stun.size) iceServers.push({ urls: [...stun] });
  if (!iceServers.length && (!hybrid || entries.length)) return null;
  return { iceTransportPolicy: hybrid ? "all" : "relay", iceServers };
}

function relaySignal(payload) {
  const candidate = payload?.candidate?.candidate;
  const sdp = payload?.description?.sdp;
  const relay = line => /\styp\s+relay(?:\s|$)/i.test(line);
  if (payload?.candidate && (typeof candidate !== "string" || (candidate && !relay(candidate))))
    return false;
  return !payload?.description || (typeof sdp === "string" &&
    sdp.split(/[\r\n]+/).every(line => !/^a=candidate:/i.test(line) || relay(line)));
}

const sessions = new Map(),
  rooms = new Map(),
  rates = new Map();
const member = (u) => [...rooms.values()].find((r) => r.users.includes(u));
const send = (stream, data) =>
  stream?.write("data: " + JSON.stringify(data) + "\n\n");
// Playback has its own revision and clock. Music commands never advance the match.
function musicSnapshot(room, now = Date.now()) {
  const { at, ...state } = room.music;
  return {
    ...state,
    position: state.position + (state.playing ? (now - at) / 1000 : 0),
  };
}
function changeMusic(room, user, b) {
  const prev = musicSnapshot(room);
  if (b.rev !== prev.rev) return false;
  let { videoId, position, playing } = prev;
  switch (b.action) {
    case "load":
      if (
        typeof b.videoId !== "string" ||
        !/^[a-zA-Z0-9_-]{11}$/.test(b.videoId)
      )
        return false;
      videoId = b.videoId;
      position = 0;
      playing = true;
      break;
    case "play":
    case "pause":
      if (!videoId) return false;
      // Initial buffering can put the video slightly behind the room clock.
      if (
        b.action === "pause" &&
        playing &&
        Number.isFinite(b.position) &&
        b.position >= 0 &&
        Math.abs(b.position - position) <= 5
      )
        position = b.position;
      playing = b.action === "play";
      break;
    case "seek":
      if (
        !videoId ||
        !Number.isFinite(b.position) ||
        b.position < 0 ||
        !Number.isFinite(b.duration) ||
        b.duration > Number.MAX_SAFE_INTEGER / 1000 ||
        b.position >= b.duration
      )
        return false;
      position = b.position;
      break;
    case "replay":
      if (!videoId) return false;
      position = 0;
      playing = true;
      break;
    case "ended":
      if (!videoId || !playing) return false;
      position = 0;
      playing = false;
      break;
    case "remove":
      videoId = null;
      position = 0;
      playing = false;
      break;
    default:
      return false;
  }
  room.music = {
    videoId,
    position,
    playing,
    at: Date.now(),
    by: user,
    rev: prev.rev + 1,
  };
  const music = musicSnapshot(room);
  for (const stream of room.streams)
    send(stream?.res, { type: "music", music });
  return true;
}
function broadcast(r, connectingSeat) {
  if (!rooms.has(r.code)) return;
  const now = Date.now();
  if (r.lucky && !r.game.order && r.users.length === r.capacity &&
      r.streams.every(Boolean) && !r.opening) {
    r.opening = luckyRound([r.users.map((_, i) => i)], now);
  }
  if (r.opening && now >= r.opening.due) {
    r.opening = advanceLucky(r.opening, r.game.size, now, randomInt);
    if (r.opening.phase === "result") {
      recordLucky(r.game, r.opening, r.users);
      r.opening = null;
      const order = r.game.order;
      r.game.rev++;
      const names = order.map(i => r.users[i]).join(" → ");
      r.game.logs.unshift(["खेळाचा क्रम · " + names, "Lucky Dice · " + names, -1]);
    }
  }
  syncPilot(r, now);
  clearTimeout(r.timer);
  if (r.opening) {
    r.timer = setTimeout(() => broadcast(r), Math.max(1, r.opening.due - now));
    r.timer.unref();
  } else if (r.pilot) {
    r.timer = setTimeout(
      () => {
        if (!rooms.has(r.code)) return;
        tickPilot(r);
        broadcast(r);
      },
      Math.max(1, r.pilot.due - now),
    );
    r.timer.unref();
  }

  const ballots = ballotState(r);
  r.streams.forEach((stream, i) =>
    send(stream?.res, {
      type: "state",
      serverNow: now,
      chat: i === connectingSeat ? r.chat : undefined,
      game: r.game.edition ? { ...r.game, edition: undefined } : r.game,
      music: musicSnapshot(r, now),
      users: r.users,
      capacity: r.capacity,
      online: r.streams.map(Boolean),
      ballots,
      ready: !!r.ready,
      opening: r.opening ? { ...r.opening, remaining: r.opening.due - now } : null,
      offlineRounds: r.absent.map((a) => a?.rounds ?? 0),
      pilot: r.pilot
        ? {
            seat: r.pilot.seat,
            running: r.pilot.running || !!ballots[r.pilot.seat]?.automated,
            remaining: Math.max(0, r.pilot.due - now),
          }
        : null,
      seat: i,
      code: r.code,
      epoch: r.epoch,
    }),
  );
}
function disconnect(r, i) {
  const stream = r.streams[i];
  if (!stream) return;
  r.streams[i] = null;
  stream.res.end();
  r.epoch++;
  r.last = Date.now();
  broadcast(r);
}
function remove(r) {
  clearTimeout(r.timer);
  rooms.delete(r.code);
  for (const conn of r.streams) {
    send(conn?.res, { type: "ended" });
    conn?.res.end();
  }
}
setInterval(() => {
  const now = Date.now();
  for (const [key, v] of sessions) if (v.exp < now) sessions.delete(key);
  for (const [key, v] of rates) if (v.until < now) rates.delete(key);
  for (const r of rooms.values()) {
    r.streams.forEach((conn, i) => {
      if (!conn) return;
      if (!sessions.has(conn.token)) disconnect(r, i);
      else conn.res.write(": ping\n\n");
    });
    if (!r.streams.some(Boolean) && now - r.last > 86400000) remove(r);
  }
}, 15000).unref();
export async function api(req, res, next) {
  if (!req.url.startsWith("/api/")) return next();
  const path = req.url.slice(5);
  const reply = (data = {}, code = 200) => {
    res.writeHead(code, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  const error = (message, status = 400) => reply({ error: message }, status);
  try {
    if (req.method === "GET" && (path === "world" || path.startsWith("world/"))) {
      const key = path.slice(6);
      const value = key.startsWith("resolve?")
        ? resolveBoard(new URLSearchParams(key.slice(8)))
        : !key ? catalogue() : key.includes(":") ? editionFor(key) : catalogue(key)?.list;
      if (!value) return error("Unknown board", 404);
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" });
      return res.end(JSON.stringify(value));
    }
    const token = req.headers.cookie?.match(/(?:^|; *)mt=([a-f0-9]+)/)?.[1];
    const session = sessions.get(token);
    const user = session?.exp > Date.now() ? session.user : null;
    const room = user && member(user);
    if (path === "events" && req.method === "GET") {
      if (!room || req.headers["sec-fetch-site"] === "cross-site")
        return error("Sign in again", 401);
      const i = room.users.indexOf(user);
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      });
      if (room.streams[i]) {
        send(room.streams[i].res, { type: "replaced" });
        room.streams[i].res.end();
      }
      room.streams[i] = { res, token };
      room.epoch++;
      broadcast(room, i);
      res.on("close", () => {
        const seat = room.users.indexOf(user);
        if (room.streams[seat]?.res === res) disconnect(room, seat);
      });
      return;
    }
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      !req.headers.origin ||
      new URL(req.headers.origin).host !== req.headers.host
    )
      return error("Invalid origin", 403);
    let data = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      data += chunk;
      if (data.length > 48000) return error("Message too large");
    }
    const b = JSON.parse(data);
    const secure =
      req.socket.encrypted || process.env.SECURE_COOKIE === "1"
        ? "; Secure"
        : "";
    const cookie = (key, age) =>
      res.setHeader(
        "Set-Cookie",
        "mt=" +
          key +
          "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
          age +
          secure,
      );
    if (path === "session")
      return reply({
        user,
        character: user ? session.character : undefined,
        room: room?.code,
        edition: room?.game.edition,
        rtc: user ? callConfig() : null,
      });
    if (["register", "login"].includes(path)) {
      const ip = req.socket.remoteAddress,
        now = Date.now();
      let limit = rates.get(ip);
      if (!limit || limit.until < now) {
        limit = { until: now + 60000, count: 0 };
        rates.set(ip, limit);
      }
      if (++limit.count > 25) return error("Try again in a minute", 429);
      const name =
        typeof b.name === "string" ? b.name.trim().normalize("NFC") : "";
      if (
        !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_-]{1,15}$/u.test(name) ||
        typeof b.password !== "string" ||
        b.password.length < 8 ||
        b.password.length > 128
      )
        return error(
          "Use 2–16 letters or digits and a password of 8–128 characters",
        );
      await mkdir(directory, { recursive: true, mode: 0o700 });
      const file = accountFile(name);
      const record = await readFile(file, "utf8")
        .then(JSON.parse)
        .catch((err) => {
          if (err.code === "ENOENT") return null;
          throw err;
        });
      const salt = record?.salt || id();
      const digest = await hash(b.password, salt, 64, {
        N: 32768,
        maxmem: 64 * 1024 * 1024,
      });
      if (path === "register") {
        try {
          await writeFile(
            file,
            JSON.stringify({ name, salt, key: digest.toString("hex") }),
            { flag: "wx", mode: 0o600 },
          );
        } catch (e) {
          if (e.code === "EEXIST") return error("Username already taken");
          throw e;
        }
      } else if (
        !record ||
        !timingSafeEqual(digest, Buffer.from(record.key, "hex"))
      )
        return error("Incorrect username or password", 401);
      const key = id();
      sessions.set(key, {
        user: record?.name || name,
        character: validLook(record?.character) ? record.character : undefined,
        exp: Date.now() + 86400000,
      });
      cookie(key, 86400);
      return reply();
    }
    if (!user) return error("Please sign in again", 401);
    if (path === "character") {
      if (room) return error("Leave the room before changing character", 409);
      if (!validLook(b.character)) return error("Invalid character");
      const file = accountFile(user);
      const record = JSON.parse(await readFile(file, "utf8"));
      const temp = file + "." + id() + ".tmp";
      try {
        await writeFile(temp, JSON.stringify({ ...record, character: b.character }), { flag: "wx", mode: 0o600 });
        await rename(temp, file);
      } catch (err) {
        await unlink(temp).catch(() => {});
        throw err;
      }
      for (const active of sessions.values())
        if (active.user === user) active.character = b.character;
      return reply({ character: b.character });
    }
    if (path === "logout") {
      if (room && room.streams[room.users.indexOf(user)]?.token === token)
        disconnect(room, room.users.indexOf(user));
      sessions.delete(token);
      cookie("", 0);
      return reply();
    }
    const capacity = b.capacity ?? 2;
    if ((path === "create" || path === "resize") && !seats.includes(capacity))
      return error("Choose 2–10 players");
    if (path === "create") {
      const {
        startingCash = defaultBudget,
        budgets = Array(capacity).fill(startingCash),
      } = b;
      if (
        !validBudget(startingCash) ||
        !Array.isArray(budgets) ||
        budgets.length !== capacity ||
        !budgets.every(validBudget)
      )
        return error(
          "प्रत्येकाची सुरुवातीची रक्कम तपासा · Check each starting budget",
        );
      const edition = b.edition == null ? null : editionFor(b.edition);
      if (b.edition != null && !edition) return error("Unknown board");
      const size = b.size ?? 9;
      const roundLimit = b.roundLimit ?? null;
      if (roundLimit !== null && !quickRounds.includes(roundLimit))
        return error("Choose 20, 30, 50 or 100 rounds");
      if (!sizes.includes(size))
        return error(`Choose board size ${sizes[0]}–${sizes.at(-1)}`);
      if (room) return error("You already have a room. Reload to resume.");
      let code;
      do {
        code = randomBytes(5).toString("hex").toUpperCase();
      } while (rooms.has(code));
      const game = fresh(1, size, roundLimit, budgets[0]);
      game.dragonPrice = 3 * Math.max(...budgets);
      if (edition) game.edition = edition;
      if (session.character) game.players[0].character = session.character;
      rooms.set(code, {
        code,
        capacity,
        users: [user],
        streams: [null],
        lucky: b.lucky === true,
        chat: [],
        absent: [],
        music: { videoId: null, playing: false, position: 0, rev: 0 },
        startingCash,
        budgets,
        game,
        last: Date.now(),
        epoch: 0,
      });
      return reply({ code });
    }
    if (path === "join") {
      const code = String(b.code || "")
        .normalize("NFKC")
        .replace(/[\s-]/g, "")
        .toUpperCase();
      if (!/^[A-F0-9]{10}$/.test(code))
        return error("१० अक्षरांचा कोड तपासा · Use 10 characters, A–F or 0–9");
      if (room?.code === code) return reply({ code });
      if (room)
        return error("You are in another room. Reload to resume or leave it.");
      const r = rooms.get(code);
      if (!r)
        return error(
          "खोली सापडली नाही · Room not found. Check the host’s address and latest code.",
          404,
        );
      if (r.game.over)
        return error("This match has ended. Ask for a new room.", 409);
      if (r.users.length >= r.capacity)
        return error(
          "खोली भरली आहे · Room full (" +
            r.users.length +
            "/" +
            r.capacity +
            "). " +
            (r.capacity < 10
              ? "Ask the host to add a seat."
              : "All ten seats are taken."),
          409,
        );
      r.game.order?.push(r.users.length);
      r.users.push(user);
      r.streams.push(null);
      r.game.players.push({
        ...(session.character && { character: session.character }),
        cash: r.budgets[r.game.players.length] ?? r.startingCash,
        pos: 0,
      });
      r.game.humans = r.users.length;
      r.last = Date.now();
      broadcast(r);
      return reply({ code });
    }
    if (!room || room.code !== b.code) return error("Room closed", 409);
    const i = room.users.indexOf(user);
    if (path === "leave" || path === "kick") {
      let target = i;
      if (path === "kick") {
        if (i !== 0 || room.streams[0]?.token !== token)
          return error("Host only", 403);
        target = room.users.indexOf(b.user);
        if (!canRemove(room, target) || b.epoch !== room.epoch)
          return error("Player is no longer eligible for removal", 409);
      }
      const departing = room.users[target];
      if (target === 0) {
        remove(room);
        return reply();
      }
      const conn = room.streams.splice(target, 1)[0];
      room.users.splice(target, 1);
      room.opening = null;
      // Keep remaining players and unfilled seats aligned after a departure.
      room.budgets.splice(target, 1);
      room.absent.splice(target, 1);
      removeSeat(room.game, target, departing);
      room.epoch++;
      broadcast(room);
      send(conn?.res, { type: "ended" });
      conn?.res.end();
      return reply();
    }
    if (room.streams[i]?.token !== token)
      return error("Reconnect to the room", 409);
    if (path === "luckyRoll") {
      const draw = room.opening;
      const now = Date.now();
      if (!draw || now >= draw.due || draw.round !== b.round || draw.due !== b.due ||
          !luckyRoll(draw, i, room.game.size, now, randomInt)) return error("Roll closed", 409);
      broadcast(room);
      return reply();
    }
    if (path === "pilotVote") {
      if (!votePilot(room, i, b)) return error("Vote changed or unavailable", 409);
      broadcast(room);
      return reply();
    }
    if (path === "chat") {
      const text = typeof b.text === "string" && b.text.trim();
      if (!text || text.length > 300) return error("Enter 1–300 characters");
      const now = Date.now();
      const stream = room.streams[i];
      if (now - stream.lastChat < 500) return error("Please wait a moment", 429);
      stream.lastChat = now;
      const message = { user, text, at: now };
      room.chat.push(message);
      if (room.chat.length > 50) room.chat.shift();
      for (const member of room.streams)
        send(member?.res, { type: "chat", message });
      return reply();
    }
    if (path === "music") {
      if (!changeMusic(room, user, b))
        return error("Playback changed or invalid video. Try again.", 409);
      return reply();
    }
    if (path === "resize") {
      if (i !== 0) return error("Only the host can change seats", 403);
      if (room.game.over) return error("Match ended", 409);
      if (room.opening) return error("Lucky Dice in progress", 409);
      if (capacity < room.users.length)
        return error("Occupied seats cannot be removed", 409);
      room.budgets.length = Math.min(room.budgets.length, capacity);
      room.capacity = capacity;
      broadcast(room);
      return reply({ capacity });
    }
    if (path === "retry" || path === "signal") {
      const rtc = callConfig();
      if (!rtc) return error("Calls disabled", 403);
      if (path === "signal" && rtc.iceTransportPolicy === "relay" && !relaySignal(b.payload))
        return error("TURN relay required", 403);
    }
    if (path === "retry") {
      room.epoch++;
      broadcast(room);
      return reply();
    }
    if (path === "signal") {
      if (b.epoch === room.epoch && Number.isInteger(b.to) && b.to !== i)
        send(room.streams[b.to]?.res, {
          from: i,
          type: "signal",
          epoch: b.epoch,
          payload: b.payload,
        });
      return reply();
    }
    if (path === "move") {
      if (!room.ready) return error("Waiting for players", 409);
      if (b.action === "offer" && !room.streams[b.assets?.to])
        return error("Player is offline", 409);
      if (!playMove(room, i, b.action, b.rev, b.assets))
        return error("Turn changed", 409);
      broadcast(room);
      return reply();
    }
    return error("Unknown request", 404);
  } catch (e) {
    if (path === "login" || path === "register")
      console.error("Account request failed", path, e.code || e.name, e.syscall || "");
    if (!res.headersSent) error("Request failed", 500);
    else res.end();
  }
}
