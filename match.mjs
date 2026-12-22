import { randomInt } from "node:crypto";
import {
  tiles,
  money,
  decks,
  transactLoan,
  loanLog,
  debt,
  sellToBank,
  saleLog,
} from "./data.js";

export function fresh(count = 2) {
  return {
    players: Array.from({ length: count }, () => ({ cash: 15000, pos: 0 })),
    owners: Array(32).fill(null),
    levels: Array(32).fill(0),
    loans: Array(tiles.length).fill(0),
    turn: 0,
    humans: count,
    round: 1,
    logs: [["खेळ सुरू झाला!", "Game started!", -1]],
    phase: "roll",
    rev: 0,
  };
}
export function actor(g) {
  return g.phase === "request" ? g.owners[g.players[g.turn].pos] : g.turn;
}
export function move(
  g,
  users,
  who,
  action,
  rev,
  random = randomInt,
  assets = [],
) {
  const i = g.turn,
    p = g.players[i],
    owner = g.owners[p.pos],
    other = g.players[owner],
    name = users[i],
    peer = users[owner];
  const allowed = {
    roll: ["roll", "mortgage", "repay"],
    buy: ["buy", "skip", "sell", "mortgage"],
    upgrade: ["upgrade", "skip"],
    rent: ["pay", "ask"],
    request: ["waive", "decline"],
    due: ["pay"],
    card: ["continue"],
  };
  if (actor(g) !== who || rev !== g.rev || !allowed[g.phase]?.includes(action))
    return false;
  const log = (m, e, id = i) => {
    g.logs.unshift([m, e, id]);
    g.logs.splice(30);
  };
  const finish = () => {
    if (p.cash < 0) {
      p.out = true;
      g.owners.forEach((o, k) => {
        if (o === i) {
          g.owners[k] = null;
          g.levels[k] = 0;
          if (g.loans) g.loans[k] = 0;
        }
      });
      log(name + " बाद", name + " eliminated");
    }
    let next = (i + 1) % g.players.length;
    while (g.players[next].out && next !== i)
      next = (next + 1) % g.players.length;
    if (
      g.players.filter((p) => !p.out).length <= 1 ||
      (g.round === 20 && next <= i)
    ) {
      g.over = true;
      g.phase = "end";
      return;
    }
    g.turn = next;
    if (next <= i) g.round++;
    g.phase = "roll";
  };
  if (action === "buy" && (owner != null || p.cash < tiles[p.pos].price))
    return false;
  if (action === "mortgage" || action === "repay") {
    const amount = transactLoan(g, action, assets, g.phase === "buy");
    if (!amount) return false;
    log(...loanLog(action, assets, amount, name, name));
    g.rev++;
    delete g.motion;
    return true;
  }
  if (action === "sell") {
    const credit = sellToBank(g, assets);
    if (!credit) return false;
    log(...saleLog(assets, credit, name, name));
    g.rev++;
    delete g.motion;
    return true;
  }
  g.rev++;
  delete g.motion;
  if (action === "roll") {
    const dice = [random(6) + 1, random(6) + 1],
      steps = dice[0] + dice[1];
    g.motion = { dice, i, from: p.pos };
    log(name + " · फासे " + steps, name + " rolled " + steps);
    if (p.pos + steps >= 32) {
      p.cash += 2000;
      log(name + " · +₹2,000", name + " passed Start");
    }
    p.pos = (p.pos + steps) % 32;
    const n = p.pos,
      t = tiles[n],
      o = g.owners[n];
    log(name + " · " + t.mr, name + " landed on " + t.en);
    if (debt(g, n)) {
      log(t.mr + " · तारण, भाडे नाही", t.en + " is mortgaged. No rent due.");
    } else if (t.price) {
      if (o != null && o !== i) {
        g.phase = "rent";
        return true;
      }
      if (g.levels[n] < 3) {
        if (o == null || p.cash >= t.price / 2) {
          g.phase = o == null ? "buy" : "upgrade";
          return true;
        }
        log(name + " · अपुरे पैसे", name + " has insufficient funds");
      }
    } else if (t.type === "police") {
      p.pos = 8;
      p.cash -= 500;
      log(name + " · तुरुंग −₹500", name + " went to jail");
    } else if (["chance", "chest"].includes(t.type)) {
      const deck = decks[+(t.type === "chest")];
      g.card = deck[random(deck.length)];
      const [m, e, v] = g.card;
      p.cash += v;
      const amount = (v > 0 ? "+" : "−") + money(Math.abs(v));
      log(m + " " + amount, name + " · " + e + " " + amount);
      g.phase = "card";
      return true;
    }
  } else {
    const n = p.pos,
      t = tiles[n],
      fee = t.price * 0.2 * 2 ** g.levels[n];
    if (action === "ask") {
      log(name + " ने भाडेमाफी मागितली", name + " requested a rent waiver");
      g.phase = "request";
      return true;
    }
    if (action === "decline") {
      log(peer + " ने विनंती नाकारली", peer + " declined the request", owner);
      g.phase = "due";
      return true;
    }
    if (action === "waive")
      log(
        peer + " ने " + money(fee) + " भाडे माफ केले",
        peer + " waived rent for this visit",
        owner,
      );
    if (action === "pay") {
      p.cash -= fee;
      other.cash += fee;
      log(
        name + " ने " + peer + " ला " + money(fee) + " भाडे दिले",
        name + " paid " + money(fee) + " to " + peer,
      );
    }
    if (action === "buy" || action === "upgrade") {
      const buy = action === "buy",
        cost = buy ? t.price : t.price / 2;
      p.cash -= cost;
      g.owners[n] = i;
      if (!buy) g.levels[n]++;
      log(
        name + " · " + t.mr + " −" + money(cost),
        name + (buy ? " bought " : " upgraded ") + t.en,
      );
    }
  }
  finish();
  return true;
}

export function removeSeat(g, i, user) {
  const remap = (seat) => (seat === i ? null : seat > i ? seat - 1 : seat);
  const tenantLeft = g.turn === i;
  const ownerLeft =
    ["rent", "request", "due"].includes(g.phase) &&
    g.owners[g.players[g.turn].pos] === i;
  g.players.splice(i, 1);
  g.humans = g.players.length;
  g.owners = g.owners.map((o, k) => {
    if (o === i) {
      g.levels[k] = 0;
      if (g.loans) g.loans[k] = 0;
    }
    return remap(o);
  });
  g.logs.forEach((entry) => (entry[2] = remap(entry[2]) ?? -1));
  g.logs.unshift([user + " बाहेर पडले", user + " left the room", -1]);
  g.logs.splice(30);
  if (g.rev) {
    g.rev++;
    delete g.motion;
    if (tenantLeft || ownerLeft) {
      let next =
        (g.turn + (tenantLeft ? 0 : 1) - (i < g.turn ? 1 : 0)) %
        g.players.length;
      for (let j = 0; j < g.players.length && g.players[next].out; j++)
        next = (next + 1) % g.players.length;
      if (next <= g.turn - (i <= g.turn ? 1 : 0)) {
        if (g.round >= 20) g.over = true;
        else g.round++;
      }
      g.turn = next;
      g.phase = "roll";
    } else g.turn = remap(g.turn);
    if (g.over || g.players.filter((p) => !p.out).length <= 1) {
      g.over = true;
      g.phase = "end";
    }
  }
}
