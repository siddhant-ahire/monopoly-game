import { randomInt } from "node:crypto";
import {
  boardFor,
  defaultBudget,
  rollDice,
  diceTotal,
  bonusLog,
  atRoundLimit,
  canUpgrade,
  redeemPass,
  passLog,
  rentLevel,
  rentFor,
  validDeal,
  exchange,
  tradeText,
  cashOut,
  formatMoney,
  decksFor, cardTrip, cardAmount, awardCard, useVoucher, spendSkipRoll, redeemPropertyVoucher,
  transactLoan,
  loanLog,
  debt,
  sellToBank,
  saleLog,
} from "./data.js";

export function fresh(
  count = 2,
  size = 9,
  roundLimit = null,
  startingCash = defaultBudget,
) {
  const tiles = boardFor({ size });
  return {
    players: Array.from({ length: count }, () => ({
      cash: startingCash,
      pos: 0,
    })),
    size,
    roundLimit,
    owners: Array(tiles.length).fill(null),
    levels: Array(tiles.length).fill(0),
    loans: Array(tiles.length).fill(0),
    turn: 0,
    humans: count,
    round: 1,
    logs: [["खेळ सुरू झाला!", "Game started!", -1]],
    phase: "roll",
    rev: 0,
  };
}
// Seat indices still identify the host, assets, budgets and connections.
function successor(g, leaving = -1) {
  const order = g.order ?? g.players.map((_, i) => i);
  const start = order.indexOf(g.turn);
  for (let offset = 1; offset <= order.length; offset++) {
    const seat = order[(start + offset) % order.length];
    if (seat !== leaving && !g.players[seat].out)
      return { seat, wrapped: start + offset >= order.length };
  }
  return { seat: order.find(i => i !== leaving), wrapped: true };
}

export function actor(g) {
  return g.phase === "trade"
    ? g.deal.to
    : g.phase === "request"
      ? g.owners[g.players[g.turn].pos]
      : g.turn;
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
  const money = (n) => formatMoney(n, g.edition);
  const tiles = boardFor(g),
    i = g.turn,
    p = g.players[i],
    owner = g.owners[p.pos],
    other = g.players[owner],
    name = users[i],
    peer = users[owner];
  const allowed = {
    roll: ["roll", "skipRoll", "mortgage", "repay", "offer", "cashOut", "freeUpgrade", "swap"],
    trade: ["accept", "reject", "cancel"],
    rescue: ["cashOut", "keep", "mortgage", "offer"],
    buy: ["buy", "skip", "sell", "mortgage"],
    upgrade: ["upgrade", "skip", "offer", "sell", "mortgage"],
    rent: ["pay", "ask", "usePass", "useVoucher"],
    request: ["waive", "decline"],
    due: ["pay", "usePass", "useVoucher"],
    card: ["continue"],
  };
  const authorized = action === "cancel" ? g.turn : actor(g);
  if (
    g.over ||
    authorized !== who ||
    rev !== g.rev ||
    !allowed[g.phase]?.includes(action)
  )
    return false;
  const log = (m, e, id = i) => {
    g.logs.unshift([m, e, id]);
    g.logs.splice(30);
  };
  const finish = () => {
    const forcedCharge =
      action === "pay" || action === "useVoucher" ||
      action === "continue" ||
      (action === "roll" && tiles[p.pos].type === "jail");
    if (
      (p.cash < 0 || (p.cash === 0 && forcedCharge)) &&
      g.owners.includes(i)
    ) {
      g.phase = "rescue";
      return;
    }
    if (p.cash <= 0 && !g.owners.includes(i)) {
      p.out = true;
      log(name + " बाद", name + " eliminated");
    }
    if (g.bonus && !p.out && g.players.filter((p) => !p.out).length > 1) {
      g.phase = "roll";
      log(...bonusLog(g.size, name, name));
      return;
    }
    delete g.bonus;
    const { seat: next, wrapped } = successor(g);
    if (
      g.players.filter((p) => !p.out).length <= 1 ||
      (atRoundLimit(g) && wrapped)
    ) {
      g.over = true;
      g.phase = "end";
      return;
    }
    g.turn = next;
    if (wrapped) g.round++;
    g.phase = "roll";
  };
  const commit = () => {
    g.rev++;
    delete g.motion;
    delete g.transfer;
  };
  if (action === "skipRoll") {
    const entry = spendSkipRoll(g, name, name);
    if (!entry) return false;
    commit();
    log(...entry);
    finish();
    return true;
  }
  if (action === "freeUpgrade" || action === "swap") {
    const entry = redeemPropertyVoucher(g, action, assets, users);
    if (!entry) return false;
    commit();
    log(...entry);
    return true;
  }
  if (action === "offer") {
    if (!validDeal(g, assets)) return false;
    const upgrading = g.phase === "upgrade";
    if (
      upgrading &&
      (assets.give.cards.includes(p.pos) ||
        assets.take.cash <= assets.give.cash ||
        p.cash >= tiles[p.pos].price / 2)
    )
      return false;
    const side = ({ cash, cards, passes }) => ({
      cash,
      cards: [...cards],
      ...(passes ? { passes } : {}),
    });
    g.deal = {
      ...(upgrading ? { upgrade: true } : {}),
      ...(g.phase === "rescue" ? { rescue: true } : {}),
      to: assets.to,
      give: side(assets.give),
      take: side(assets.take),
    };
    g.phase = "trade";
    commit();
    log(
      name + " · व्यवहाराचा प्रस्ताव",
      name + " made an offer to " + users[g.deal.to],
    );
    return true;
  }
  if (g.phase === "trade") {
    const d = g.deal;
    if (action === "accept" && !exchange(g, d)) return false;
    commit();
    if (action === "accept") {
      g.transfer = d;
      log(...tradeText(g, d, users));
    } else
      log(
        users[who] + " · व्यवहार रद्द",
        users[who] +
          (action === "reject"
            ? " declined the offer"
            : " cancelled the offer"),
        who,
      );
    delete g.deal;
    g.phase = d.upgrade ? "upgrade" : d.rescue ? "rescue" : "roll";
    if (action === "accept" && (d.rescue || (d.upgrade && !canUpgrade(g))))
      finish();
    return true;
  }
  if (action === "keep") {
    if (p.cash !== 0) return false;
    commit();
    finish();
    return true;
  }
  if (action === "cashOut") {
    const amount = cashOut(g, assets);
    if (!amount) return false;
    commit();
    log(...saleLog(assets, amount, name, name, tiles, g.edition));
    if (g.phase === "rescue") finish();
    return true;
  }
  if (action === "useVoucher") {
    const entry = useVoucher(g, users);
    if (!entry) return false;
    commit();
    log(...entry);
    finish();
    return true;
  }
  if (action === "usePass") {
    if (!redeemPass(g, i, owner)) return false;
    commit();
    log(...passLog(g, i, owner, users));
    finish();
    return true;
  }
  if (
    action === "upgrade" &&
    (!canUpgrade(g) || p.cash < tiles[p.pos].price / 2)
  )
    return false;
  if (action === "buy" && (owner != null || p.cash < tiles[p.pos].price))
    return false;
  if (action === "mortgage" || action === "repay") {
    const amount = transactLoan(
      g,
      action,
      assets,
      g.phase === "buy" || g.phase === "upgrade",
    );
    if (!amount) return false;
    log(...loanLog(action, assets, amount, name, name, tiles, g.edition));
    commit();
    if (g.phase === "rescue") finish();
    return true;
  }
  if (action === "sell") {
    const credit = sellToBank(g, assets);
    if (!credit) return false;
    log(...saleLog(assets, credit, name, name, tiles, g.edition));
    commit();
    return true;
  }
  const trip = action === "continue" && cardTrip(g, g.card, assets?.destination);
  if (action === "continue" && g.card?.[3] === "choose" && !trip) return false;
  commit();
  if (action === "continue") delete g.card;
  if (action === "roll" || trip) {
    if (trip) {
      if (trip.steps)
        g.motion = { i, from: p.pos, steps: trip.steps, to: trip.to };
      if (trip.start || (trip.steps > 0 && trip.to < p.pos)) {
        p.cash += 2000;
        log(name + " · +" + money(2000), name + " passed Start");
      }
      p.pos = trip.to;
    } else {
      const { dice, steps, bonus } = rollDice(g.size, random);
      g.bonus = bonus;
      g.motion = { dice, i, from: p.pos };
      log(
        name + (dice.length === 1 ? " · फासा " : " · फासे ") + steps,
        name + " rolled " + steps,
      );
      if (p.pos + steps >= tiles.length) {
        p.cash += 2000;
        log(name + " · +" + money(2000), name + " passed Start");
      }
      p.pos = (p.pos + steps) % tiles.length;
    }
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
      if (rentLevel(g, n) < 3) {
        g.phase = o == null ? "buy" : "upgrade";
        return true;
      }
    } else if (t.type === "police") {
      p.pos = tiles.length / 4;
      p.cash -= 500;
      log(name + " · तुरुंग −" + money(500), name + " went to jail");
    } else if (["chance", "chest"].includes(t.type)) {
      const deck = decksFor(g)[+(t.type === "chest")];
      g.card = deck[random(deck.length)];
      const [m, e, v] = g.card;
      awardCard(p, g.card);
      const amount = cardAmount(v, g.edition);
      log((m + " " + amount).trim(), (name + " · " + e + " " + amount).trim());
      g.phase = "card";
      return true;
    }
  } else {
    const n = p.pos,
      t = tiles[n],
      fee = rentFor(g, n);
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
  const next = successor(g, i);
  if (g.order) g.order = g.order.filter(seat => seat !== i).map(remap);
  const tenantLeft = g.turn === i;
  const ownerLeft =
    ["rent", "request", "due"].includes(g.phase) &&
    g.owners[g.players[g.turn].pos] === i;
  if (g.deal) {
    if (tenantLeft || g.deal.to === i) {
      g.phase = g.deal.upgrade ? "upgrade" : g.deal.rescue ? "rescue" : "roll";
      delete g.deal;
    } else g.deal.to = remap(g.deal.to);
  }
  delete g.transfer;
  g.players.splice(i, 1);
  for (const p of g.players) p.passes?.splice(i, 1);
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
    if (tenantLeft) delete g.bonus;
    if (ownerLeft && g.bonus) {
      g.turn = remap(g.turn);
      g.phase = "roll";
    } else if (tenantLeft || ownerLeft) {
      if (next.wrapped) {
        if (atRoundLimit(g)) g.over = true;
        else g.round++;
      }
      g.turn = remap(next.seat);
      g.phase = "roll";
    } else g.turn = remap(g.turn);
    if (g.over || g.players.filter((p) => !p.out).length <= 1) {
      g.over = true;
      g.phase = "end";
    }
  }
}

// Each group owns a contiguous range of ranks. A tie-break can only
// subdivide that range, even when the new roll is lower than another group's.
export function luckyRound(groups, now, round = 1) {
  return {
    groups, round, phase: "roll", due: now + 8000,
    dice: Array(groups.flat().length).fill(null),
    history: groups.flat().map(() => []),
  };
}

export function luckyRoll(draw, seat, size, now, random = randomInt) {
  if (draw.phase !== "roll" || draw.dice[seat] ||
      !draw.groups.some(group => group.length > 1 && group.includes(seat))) return false;
  draw.dice[seat] = rollDice(size, random).dice;
  if (draw.groups.every(group => group.length === 1 || group.every(i => draw.dice[i]))) {
    draw.phase = "reveal";
    draw.due = now + 1600;
  }
  return true;
}

export function advanceLucky(draw, size, now, random = randomInt) {
  if (now < draw.due) return draw;
  if (draw.phase === "roll") {
    for (const i of draw.groups.flat()) luckyRoll(draw, i, size, now, random);
    return draw;
  }
  if (draw.phase === "result") return null;
  const groups = draw.groups.flatMap(group => {
    if (group.length === 1) return [group];
    const scores = new Map();
    for (const i of group) {
      const score = diceTotal(draw.dice[i]);
      if (!scores.has(score)) scores.set(score, []);
      scores.get(score).push(i);
    }
    return [...scores.keys()].sort((a, b) => b - a).map(score => scores.get(score));
  });
  if (groups.every(group => group.length === 1))
    return { ...draw, groups, phase: "result", due: now + 3500 };
  const next = luckyRound(groups, now, draw.round + 1);
  for (const group of groups) {
    for (const seat of group) {
      next.history[seat] = draw.history[seat];
      if (group.length === 1) next.dice[seat] = draw.dice[seat];
      else next.history[seat] = [...draw.history[seat], diceTotal(draw.dice[seat])];
    }
  }
  return next;
}
