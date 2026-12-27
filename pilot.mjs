import { actor, move } from "./match.mjs";
import {
  boardFor,
  loanAssets,
  holdings,
  principal,
  saleValue,
} from "./data.js";

const grace = 60000,
  stepDelay = 1800;
export function chooseAction(g) {
  const p = g.players[g.turn],
    price = boardFor(g)[p.pos].price;
  switch (g.phase) {
    case "roll":
      return ["roll"];
    case "buy":
      return [p.cash >= price + 1000 ? "buy" : "skip"];
    case "upgrade":
      return [p.cash >= price / 2 + 1000 ? "upgrade" : "skip"];
    case "rent":
    case "due":
      return ["pay"];
    case "request":
      return ["decline"];
    case "card":
      return g.card?.[3] === "choose"
        ? ["continue", { destination: 0 }]
        : ["continue"];
    case "rescue": {
      if (p.cash === 0) return ["keep"];
      // Start with the smallest loan covering the gap, or the largest available.
      const available = loanAssets(g);
      const value = available.length ? principal : saleValue;
      const ids = available.length ? available : holdings(g, g.turn, true);
      ids.sort((a, b) => value(g, a) - value(g, b));
      const n = ids.find((id) => value(g, id) >= -p.cash) ?? ids.at(-1);
      return [available.length ? "mortgage" : "cashOut", [n]];
    }
  }
}

export function canRemove(r, i) {
  return (
    i > 0 &&
    !r.game.over &&
    !r.streams[i] &&
    !r.game.players[i]?.out &&
    r.absent[i]?.rounds >= 5
  );
}

export function playMove(r, who, action, rev, assets, random) {
  const g = r.game,
    i = g.turn;
  if (action === "offer" && !r.streams[assets?.to]) return false;
  if (action === "accept" && (!r.streams[i] || !r.streams[who])) return false;
  if (!move(g, r.users, who, action, rev, random, assets)) return false;
  if (g.turn !== i && r.absent[i]) r.absent[i].rounds++;
  return true;
}

function pendingSeat(r) {
  const g = r.game;
  return g.phase === "trade" && !r.streams[g.turn] ? g.turn : actor(g);
}

// Called before each broadcast. A deadline belongs to a player, not a connection
// or a seat number. Unrelated room events must not restart the countdown.
export function syncPilot(r, now = Date.now()) {
  const g = r.game;
  if (!g.rev) {
    if (r.users.length !== r.capacity) r.ready = false;
    else if (r.streams.every(Boolean)) r.ready = true;
  } else r.ready = true;
  r.streams.forEach((connection, i) => {
    if (connection) r.absent[i] = null;
    else r.absent[i] ??= { rounds: 0 };
  });
  const i = pendingSeat(r),
    away = r.absent[i];
  if (
    !r.ready ||
    g.over ||
    !away ||
    !r.streams.some((s, j) => s && !g.players[j].out)
  ) {
    r.pilot = null;
    return;
  }
  if (r.pilot?.away === away && r.pilot.rev === g.rev) {
    r.pilot.seat = i;
    return;
  }
  const running =
    away.automaticRound === g.round && away.turnOwner === g.players[g.turn];
  r.pilot = {
    seat: i,
    away,
    rev: g.rev,
    running,
    due: now + (running ? stepDelay : grace),
  };
}

export function tickPilot(r, now = Date.now(), random) {
  const timer = r.pilot,
    g = r.game;
  if (
    !timer ||
    now < timer.due ||
    timer.rev !== g.rev ||
    timer.seat !== pendingSeat(r) ||
    r.streams[timer.seat] ||
    r.absent[timer.seat] !== timer.away
  )
    return false;
  const [action, assets] =
    g.phase === "trade"
      ? [timer.seat === g.turn ? "cancel" : "reject"]
      : chooseAction(g);
  const round = g.round,
    turnOwner = g.players[g.turn];
  if (!playMove(r, timer.seat, action, g.rev, assets, random)) return false;
  timer.away.automaticRound = round;
  timer.away.turnOwner = turnOwner;
  if (!timer.running) {
    const name = r.users[timer.seat];
    g.logs.unshift([
      name + " · स्वयंचलित खेळ",
      name + " · Auto Pilot",
      timer.seat,
    ]);
    g.logs.splice(30);
  }
  return true;
}
