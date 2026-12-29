import { actor, move } from "./match.mjs";
import {
  boardFor,
  loanAssets,
  holdings,
  principal,
  saleValue,
} from "./data.js";

const grace = 15000,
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
      if (p.dragon) return ["sellDragon"];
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

// Votes follow members, independently of seat changes and offline counters.
const bot = (r, i) => r.bots?.get(r.users[i]);
const human = (r, i) => !!r.streams[i] && !bot(r, i);
const controller = (r, i) => bot(r, i) || r.absent[i];

export function ballotState(r) {
  return r.users.map((name, i) => {
    const automated = !!bot(r, i);
    if (r.game.over || r.game.players[i].out || !r.ready ||
        (!automated && (!r.streams[i] || pendingSeat(r) !== i))) return null;
    const voters = r.users.filter((_, j) =>
      j !== i && !r.game.players[j].out && !bot(r, j));
    const votes = [...(r.votes.get(name) || [])];
    return { automated, voters, votes, version: r.voteVersion };
  });
}

export function votePilot(r, who, { user, enable, vote, version, rev }) {
  const target = r.users.indexOf(user);
  if (target < 0 || !human(r, who) || typeof vote !== "boolean") return false;
  const ballot = ballotState(r)[target];
  const voter = r.users[who];
  if (!ballot || version !== ballot.version || enable !== !ballot.automated ||
      (enable && rev !== r.game.rev) || !ballot.voters.includes(voter) ||
      ballot.votes.includes(voter) === vote) return false;
  const votes = r.votes.get(user) || new Set();
  if (vote) votes.add(voter);
  else votes.delete(voter);
  r.votes.set(user, votes);
  if (ballot.voters.every(name => votes.has(name))) {
    if (enable) r.bots.set(user, {});
    else r.bots.delete(user);
    r.votes.clear();
    r.voteVersion++;
    r.game.logs.unshift(enable
      ? [user + " · मतदानाने बॉट सुरू", user + " · Bot enabled by vote", target]
      : [user + " · नियंत्रण परत", user + " · Control restored by vote", target]);
    r.game.logs.splice(30);
  }
  return true;
}

export function playMove(r, who, action, rev, assets, random) {
  if (bot(r, who)) return false;
  return applyMove(r, who, action, rev, assets, random);
}

function applyMove(r, who, action, rev, assets, random) {
  const g = r.game,
    i = g.turn;
  if (action === "offer" && !human(r, assets?.to)) return false;
  if (action === "accept" && (!human(r, i) || !human(r, who))) return false;
  if (!move(g, r.users, who, action, rev, random, assets)) return false;
  if (g.turn !== i && r.absent[i]) r.absent[i].rounds++;
  return true;
}

function pendingSeat(r) {
  const g = r.game;
  return g.phase === "trade" && !human(r, g.turn) ? g.turn : actor(g);
}

// Called before each broadcast. A deadline belongs to a player, not a connection
// or a seat number. Unrelated room events must not restart the countdown.
export function syncPilot(r, now = Date.now()) {
  const g = r.game;
  if (r.opening) r.ready = false;
  else if (!g.rev) {
    if (r.users.length !== r.capacity) r.ready = false;
    else if (r.streams.every(Boolean)) r.ready = true;
  } else r.ready = true;
  r.streams.forEach((connection, i) => {
    if (connection) r.absent[i] = null;
    else r.absent[i] ??= { rounds: 0 };
  });
  r.bots ??= new Map();
  r.votes ??= new Map();
  r.voteVersion ??= 0;
  const roster = JSON.stringify(r.users.filter((_, j) => !g.players[j].out));
  if (r.roster !== roster) {
    r.roster = roster;
    r.votes.clear();
    r.voteVersion++;
    for (const name of r.bots.keys()) {
      const j = r.users.indexOf(name);
      if (j < 0 || g.players[j].out) r.bots.delete(name);
    }
  }
  const i = pendingSeat(r), away = controller(r, i);
  // Only restore votes survive an action by the target.
  for (const name of r.votes.keys()) {
    if (!r.bots.has(name) && (r.users[i] !== name || r.voteRev !== g.rev || away))
      r.votes.delete(name);
  }
  r.voteRev = g.rev;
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
    // Only involuntary disconnects need time to reconnect.
    due: now + (running ? stepDelay : bot(r, i) ? 0 : grace),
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
    controller(r, timer.seat) !== timer.away
  )
    return false;
  const [action, assets] =
    g.phase === "trade"
      ? [timer.seat === g.turn ? "cancel" : "reject"]
      : chooseAction(g);
  const round = g.round,
    turnOwner = g.players[g.turn];
  if (!applyMove(r, timer.seat, action, g.rev, assets, random)) return false;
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
