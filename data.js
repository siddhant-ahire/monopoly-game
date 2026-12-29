import { word, symbol, events } from "./languages.js";
export const colors = [
  "#19b4a0",
  "#fb9940",
  "#ab75e8",
  "#3686ff",
  "#f25977",
  "#ffc137",
  "#32be71",
  "#5560da",
];
const original = `सुरुवात|Start|start
कुलाबा|Colaba|house
ताज हॉटेल|Taj Hotel|taj
लकी ड्रॉ|Lucky Draw|chance
गेटवे|Gateway|gate
चर्चगेट|Churchgate|train
मरीन ड्राइव्ह|Marine Drive|tower
गिरगाव|Girgaon|beach
तुरुंग|Jail|jail
भायखळा|Byculla|house
राणीची बाग|Rani Baug|park
मिस्ट्री बॉक्स|Mystery Box|chest
लालबाग|Lalbaug|temple
दादर|Dadar|train
शिवाजी पार्क|Shivaji Park|park
माहीम|Mahim|fort
विश्रांती|Free Parking|car
वांद्रे|Bandra|house
सी लिंक|Sea Link|bridge
लकी ड्रॉ|Lucky Draw|chance
जुहू|Juhu|beach
अंधेरी|Andheri|train
वर्सोवा|Versova|house
गोरेगाव|Goregaon|tower
तुरुंगात जा|Go to Jail|police
पवई|Powai|tower
घाटकोपर|Ghatkopar|house
मिस्ट्री बॉक्स|Mystery Box|chest
चेंबूर|Chembur|house
सीएसएमटी|CSMT|train
फोर्ट|Fort|fort
नरीमन पॉइंट|Nariman Point|tower`
  .split("\n")
  .map((line, i) => {
    const [mr, en, type] = line.split("|"),
      group = Math.floor(i / 4),
      price =
        i % 8 === 0 || i % 8 === 3
          ? 0
          : type === "train"
            ? 2000
            : 1000 + group * 400 + (i % 4) * 100;
    return { mr, en, type, price, group, color: colors[group] };
  });
export const defaultBudget = 15000;
export const validBudget = (value) =>
  Number.isSafeInteger(value) && value > 0 && value <= 999_999_999_999;
export const sizes = [4, 5, 6, 7, 8, 9, 10, 11, 12];
export const diceCount = (size = 9) => (size <= 6 ? 1 : 2);
export const diceTotal = (dice) => dice.reduce((sum, v) => sum + v, 0);
export function rollDice(size, random) {
  const dice = Array.from({ length: diceCount(size) }, () => random(6) + 1);
  return { dice, steps: diceTotal(dice), bonus: dice.every((v) => v === 6) };
}
export const luckyRollMs = 60_000;
// Each group owns a contiguous range of ranks. A tie-break can only
// subdivide that range, even when the new roll is lower than another group's.
export function luckyRound(groups, now, round = 1) {
  return {
    groups, round, phase: "roll", due: now + luckyRollMs,
    dice: Array(groups.flat().length).fill(null),
    history: groups.flat().map(() => []),
  };
}

export function luckyRoll(draw, seat, size, now, random) {
  if (draw.phase !== "roll" || draw.dice[seat] ||
      !draw.groups.some(group => group.length > 1 && group.includes(seat))) return false;
  draw.dice[seat] = rollDice(size, random).dice;
  if (draw.groups.every(group => group.length === 1 || group.every(i => draw.dice[i]))) {
    draw.phase = "reveal";
    draw.due = now + 1600;
  }
  return true;
}

export function advanceLucky(draw, size, now, random) {
  if (draw.phase === "result" || now < draw.due) return draw;
  if (draw.phase === "roll") {
    for (const i of draw.groups.flat()) luckyRoll(draw, i, size, now, random);
    return draw;
  }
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
    return { ...draw, groups, phase: "result", due: null };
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

// Preserve the original scoreboard even if seats change later.
export function recordLucky(game, draw, users) {
  game.luckyResult = { ...draw, users: [...users] };
  game.order = draw.groups.flat();
  game.turn = game.order[0];
}

// Seat indices still identify the host, assets, budgets and connections.
export function successor(g, leaving = -1) {
  const order = g.order ?? g.players.map((_, i) => i);
  const start = order.indexOf(g.turn);
  for (let offset = 1; offset <= order.length; offset++) {
    const seat = order[(start + offset) % order.length];
    if (seat !== leaving && !g.players[seat].out)
      return { seat, wrapped: start + offset >= order.length };
  }
  return { seat: order.find(i => i !== leaving), wrapped: true };
}

export function bonusLog(size, mr, en) {
  return diceCount(size) === 1
    ? [mr + " · ६! पुन्हा फासा टाका", en + " rolled a six · Roll again"]
    : [
        mr + " · ६ + ६! पुन्हा फासे टाका",
        en + " rolled double six · Roll again",
      ];
}
export const seats = Array.from({ length: 9 }, (_, i) => i + 2);
const additions = [
  [
    "वरळी|Worli|tower",
    "हाजी अली|Haji Ali|temple",
    "महालक्ष्मी|Mahalaxmi|train",
  ],
  ["परळ|Parel|tower", "शिवडी|Sewri|fort", "वडाळा|Wadala|house"],
  [
    "खार|Khar|house",
    "सांताक्रूझ|Santacruz|tower",
    "गोरेगाव पूर्व|Goregaon East|park",
  ],
  ["कुर्ला|Kurla|train", "माटुंगा|Matunga|house", "मुलुंड|Mulund|tower"],
];
function makeBoard(size) {
  const edge = size - 1;
  return additions.flatMap((extra, side) => {
    const row = original.slice(side * 8, side * 8 + 8);
    // Every edge keeps its corner and event. On the smallest board keep
    // Taj Hotel, Rani Baug, Sea Link and Ghatkopar as the four properties.
    if (size === 4) row.splice(1, 1);
    row.splice(edge);
    for (const text of extra.slice(0, Math.max(0, size - 9))) {
      const [mr, en, type] = text.split("|");
      row.splice(4, 0, { mr, en, type });
    }
    return row.map((t, j) => {
      // Use pairs across adjacent edges on 4×4, then one set per edge
      // until there are enough properties for two sets per edge.
      const group =
        size === 4
          ? Math.floor(side / 2)
          : size < 7
            ? side
            : side * 2 + Number(j >= Math.ceil(edge / 2));
      const price =
        t.price === 0
          ? 0
          : t.type === "train"
            ? 2000
            : 1000 + 100 * (side * edge + j);
      return { ...t, price, group, color: colors[group] };
    });
  });
}
const boards = new Map(sizes.map((size) => [size, makeBoard(size)]));
const variants = new WeakMap();
export function boardFor(g) {
  const base = boards.get(g.size ?? 9);
  const e = g.edition;
  if (!e || e.id === "IN:1275339") return base;
  const cached = variants.get(e);
  if (cached?.length === base.length) return cached;
  let slot = 0;
  const board = base.map((tile) => {
    if (!tile.price) return { ...tile, mr: word(e.lang, tile.en) };
    const [en, native, model] = e.places[slot] || [
      e.name + " · Plot " + (slot + 1),
      e.native + " · " + word(e.lang, "Plot") + " " + (slot + 1),
    ];
    slot++;
    return {
      ...tile,
      mr: native || en,
      en,
      model: model || (tile.type === "taj" ? "tower" : tile.type),
    };
  });
  variants.set(e, board);
  return board;
}
export let edition;
export function bilingual(mr, en) {
  if (!edition || edition.lang === "mr")
    return "<span>" + mr + "<small>" + en + "</small></span>";
  const local = (text) =>
    String(text).replaceAll("₹", symbol(edition.currency));
  en = local(en);
  mr = local(mr);
  const tile = tiles.some((t) => t.en === en && t.mr === mr);
  const card = decks.flat().find(([m, e]) => e === en && mr.startsWith(m));
  const key = en === "Roll die" ? "Roll Dice" : en;
  let label = tile || card ? mr : word(edition.lang, key);
  // Some original prompts only show the signed price in the first line.
  const currency = symbol(edition.currency);
  if (!tile && !card && mr.includes(currency) && !en.includes(currency)) {
    const index = mr.indexOf(currency);
    const sign = mr.slice(0, index).match(/[+−-]$/)?.[0] || "";
    const amount = mr.slice(index + currency.length).match(/^-?[0-9,]+/);
    if (amount) label += " " + sign + currency + amount[0];
  }
  if (/^Player [0-9]+$/.test(en) && !tile && !mr.includes(currency))
    label = word(edition.lang, "Player") + en.slice(6);
  if (mr.startsWith("🏆")) label = "🏆 " + label;
  return (
    "<span>" +
    label +
    (label === en ? "" : "<small>" + en + "</small>") +
    "</span>"
  );
}
// Browser view only. Server calculations always resolve the room's own board.
export let tiles = boards.get(9);
export function viewBoard(g) {
  if (edition !== g.edition) decks = decksFor(g);
  edition = g.edition;
  tiles = boardFor(g);
}
export function completeSet(g, n) {
  const owner = g.owners[n],
    board = boardFor(g);
  return (
    owner != null &&
    board.every(
      (t, j) => !t.price || t.group !== board[n].group || g.owners[j] === owner,
    )
  );
}
export function rentLevel(g, n) {
  return completeSet(g, n) ? 3 : g.levels[n];
}
export function rentFor(g, n) {
  return debt(g, n) ? 0 : (boardFor(g)[n].price / 5) * 2 ** rentLevel(g, n);
}
export const formatMoney = (n, board) =>
  symbol(board?.currency) +
  n.toLocaleString(board && board.cc !== "IN" ? "en-US" : "en-IN");
export const money = (n) => formatMoney(n, edition);
export const people = [
  "#ee4846",
  "#287efa",
  "#16b578",
  "#ffad12",
  "#8547ce",
  "#ed4b9b",
  "#009cb4",
  "#9b582e",
  "#738b0c",
  "#394862",
];

const originalDecks = [
  [
    ["लोकलचा पास", "Local train pass", -300],
    ["लॉटरी लागली!", "Lottery win!", 1500],
    ["एक घर पुढे जा", "Move forward 1 space", 0, "forward"],
    ["एक घर मागे जा", "Move back 1 space", 0, "back"],
    ["थेट तुरुंगात जा", "Go straight to Jail", -500, "jail"],
    ["विश्रांतीच्या जागी जा", "Go to Free Parking", 0, "parking"],
    ["तुमचे ठिकाण निवडा", "Choose your destination", 0, "choose"],
  ],
  [
    ["बँकेचे व्याज", "Bank interest", 600],
    ["दुरुस्ती खर्च", "Repair costs", -700],
    ["थेट सुरुवातीला जा", "Return to Start", 2000, "start"],
    ["चाल वगळण्याचे कूपन", "Skip Roll voucher", 0, "skipRoll"],
    ["भाड्यावर ५०% सवलतीचे कूपन", "50% off rent voucher", 0, "voucher"],
    ["मोफत स्तरवाढ कूपन", "Free upgrade voucher", 0, "freeUpgrade"],
    ["कार्ड अदलाबदल कूपन", "Card swap voucher", 0, "swap"],
  ],
];

export let decks = originalDecks;
export function decksFor({ edition: e }) {
  if (!e || e.lang === "mr") return originalDecks;
  const labels = events[e.lang]?.split("|");
  return originalDecks.map((deck, i) =>
    deck.map(([, en, ...effect], j) => [
      labels?.[i * originalDecks[0].length + j] || en, en, ...effect,
    ]),
  );
}

export function cardAmount(value, board = edition) {
  return value ? (value > 0 ? "+" : "−") + formatMoney(Math.abs(value), board) : "";
}

// Money is booked on reveal. Only travel waits for Continue. Direct transfers
// bypass the intervening squares, including Start (the Start card pays itself).
export function cardTrip(g, card, destination) {
  const effect = card?.[3];
  if (!effect || voucherKeys[effect]) return null;
  const board = boardFor(g), from = g.players[g.turn].pos;
  if (effect === "choose") {
    if (!Number.isInteger(destination) || destination < 0 ||
        destination >= board.length || destination === from) return null;
    return { to: destination, steps: 0, start: destination === 0 };
  }
  const direct = { jail: "jail", parking: "car", start: "start" }[effect];
  if (direct) return { to: board.findIndex(t => t.type === direct), steps: 0 };
  if (effect !== "forward" && effect !== "back") return null;
  const steps = effect === "back" ? -1 : 1;
  return { to: (from + steps + board.length) % board.length, steps };
}

// The bank uses the same valuation as the player's net worth.
export const propertyValue = (g, n) =>
  boardFor(g)[n].price * (1 + g.levels[n] / 2);
export function canUpgrade(g) {
  const n = g.players[g.turn].pos;
  return g.owners[n] === g.turn && boardFor(g)[n].price > 0 &&
    !debt(g, n) && rentLevel(g, n) < 3;
}
export function funding(g) {
  const tiles = boardFor(g);
  const p = g.players[g.turn],
    price = tiles[p.pos].price / (g.owners[p.pos] === g.turn ? 2 : 1);
  const assets = g.owners.flatMap((owner, n) =>
    owner === g.turn && n !== p.pos && !debt(g, n) && tiles[n].price ? [n] : [],
  );
  const maximum = assets.reduce((sum, n) => sum + propertyValue(g, n), p.cash);
  return { assets, maximum, price, cash: p.cash, gap: price - p.cash };
}

// Validate the whole selection before releasing any property.
export function sellToBank(g, selection) {
  if (
    !Array.isArray(selection) ||
    !selection.length ||
    selection.length > g.owners.length ||
    new Set(selection).size !== selection.length
  )
    return 0;
  const { assets, gap } = funding(g);
  const p = g.players[g.turn];
  if (
    gap <= 0 ||
    (g.owners[p.pos] != null && !canUpgrade(g)) ||
    !selection.every((n) => assets.includes(n))
  )
    return 0;
  const credit = selection.reduce((sum, n) => sum + propertyValue(g, n), 0);
  if (credit < gap) return 0;
  for (const n of selection) {
    g.owners[n] = null;
    g.levels[n] = 0;
  }
  p.cash += credit;
  return credit;
}
export function saleLog(
  selection,
  credit,
  mr,
  en,
  tiles = boards.get(9),
  region = edition,
) {
  return [
    mr +
      " · बँकेला विकले · " +
      selection.map((n) => tiles[n].mr).join(", ") +
      " +" +
      formatMoney(credit, region),
    en +
      " sold " +
      selection.map((n) => tiles[n].en).join(", ") +
      " to the bank for " +
      formatMoney(credit, region),
  ];
}

// A lien stays with its tile. Store the full payoff, including the one-time fee.
export const principal = (g, n) => propertyValue(g, n) / 2;
export const payoff = (g, n) =>
  principal(g, n) + Math.round(principal(g, n) / 10);
export const debt = (g, n) => g.loans?.[n] ?? 0;
export const dragonPrice = g => g.dragonPrice ?? 3 * defaultBudget;
export const dragonOwner = g => g.players.findIndex(p => p.dragon > 0);
export const hasAssets = (g,i) => !!g.players[i].dragon || g.owners.includes(i);

// Bank completed intervals in milliseconds. Only the current owner has a start time.
export function dragonTime(player, now = Date.now()) {
  const live = player.dragon && player.dragonSince != null
    ? Math.max(0, now - player.dragonSince) : 0;
  return (player.dragonMs ?? 0) + live;
}

function closeDragonInterval(player, now) {
  player.dragonMs = dragonTime(player, now);
  delete player.dragonSince;
}

export function syncDragonClock(game, now = Date.now()) {
  const owner = game.players.find(p => p.dragon);
  if (!owner) return;
  if (game.over) closeDragonInterval(owner, now);
  else owner.dragonSince ??= now;
}

export function dragonDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const pad = value => String(value).padStart(2, "0");
  return (hours ? pad(hours) + ":" : "") + pad(Math.floor(seconds / 60) % 60) + ":" + pad(seconds % 60);
}

// Ownership lives on the seat so a departing player returns the dragon automatically.
export function dragonDeal(g, action, mr, en, now = Date.now()) {
  const p = g.players[g.turn];
  if (!p || p.out || g.over) return null;
  if (action === "buyDragon") {
    const price = dragonPrice(g);
    if (dragonOwner(g) !== -1 || p.cash < price) return null;
    p.cash -= price;
    p.dragon = price;
    p.dragonSince = now;
    const amount = formatMoney(price, g.edition);
    return [mr + " · ड्रॅगनची सुटका −" + amount, en + " freed the dragon for " + amount];
  }
  if (action === "sellDragon" && p.dragon) {
    const amount = formatMoney(p.dragon, g.edition);
    p.cash += p.dragon;
    closeDragonInterval(p, now);
    delete p.dragon;
    return [mr + " · ड्रॅगन विकला +" + amount, en + " returned the dragon for " + amount];
  }
  return null;
}

export function netWorth(g, i) {
  return g.owners.reduce(
    (value, owner, n) =>
      owner === i ? value + propertyValue(g, n) - debt(g, n) : value,
    g.players[i].cash + (g.players[i].dragon || 0),
  );
}
export function loanAssets(g, repay = false) {
  const tiles = boardFor(g);
  return g.owners.flatMap((owner, n) =>
    owner === g.turn && tiles[n].price && Boolean(debt(g, n)) === repay
      ? [n]
      : [],
  );
}
export function transactLoan(g, action, selection, purchasing = false) {
  const player = g.players[g.turn],
    repay = action === "repay";
  if (
    g.over ||
    player.out ||
    (!repay && action !== "mortgage") ||
    !Array.isArray(selection) ||
    !selection.length ||
    selection.length > g.owners.length ||
    new Set(selection).size !== selection.length
  )
    return 0;
  const allowed = loanAssets(g, repay);
  if (!selection.every((n) => allowed.includes(n))) return 0;
  const amount = selection.reduce(
    (sum, n) => sum + (repay ? debt(g, n) : principal(g, n)),
    0,
  );
  if (repay && amount > player.cash) return 0;
  if (purchasing) {
    const { gap, assets } = funding(g);
    if (repay || gap <= 0 || amount < gap ||
        (g.owners[player.pos] != null && !canUpgrade(g)) ||
        !selection.every(n => assets.includes(n)))
      return 0;
  }
  g.loans ??= Array(g.owners.length).fill(0);
  for (const n of selection) g.loans[n] = repay ? 0 : payoff(g, n);
  player.cash += repay ? -amount : amount;
  return amount;
}
export function loanLog(
  action,
  selection,
  amount,
  mr,
  en,
  tiles = boards.get(9),
  region = edition,
) {
  const repay = action === "repay";
  return [
    mr +
      (repay ? " · कर्ज फेडले −" : " · कर्ज घेतले +") +
      formatMoney(amount, region) +
      " · " +
      selection.map((n) => tiles[n].mr).join(", "),
    en +
      (repay ? " repaid " : " borrowed ") +
      formatMoney(amount, region) +
      " · " +
      selection.map((n) => tiles[n].en).join(", "),
  ];
}

export function holdings(g, i, pledged = false) {
  return g.owners.flatMap((o, n) =>
    o === i && (pledged || !debt(g, n)) ? [n] : [],
  );
}
export const saleValue = (g, n) => propertyValue(g, n) - debt(g, n);
export function cashOut(g, ids) {
  const p = g.players[g.turn],
    eligible = holdings(g, g.turn, p.cash <= 0);
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > eligible.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((n) => eligible.includes(n))
  )
    return 0;
  const credit = ids.reduce((sum, n) => sum + saleValue(g, n), 0);
  for (const n of ids) {
    g.owners[n] = null;
    g.levels[n] = 0;
    if (g.loans) g.loans[n] = 0;
  }
  p.cash += credit;
  return credit;
}
const voucherKeys = {
  skipRoll: "skipVouchers",
  voucher: "vouchers",
  freeUpgrade: "upgradeVouchers",
  swap: "swapVouchers",
};
export function awardCard(player, card) {
  player.cash += card[2];
  const key = voucherKeys[card[3]];
  if (key) player[key] = (player[key] ?? 0) + 1;
}

export function spendSkipRoll(g, mr, en) {
  const player = g.players[g.turn];
  if (player.out || !(player.skipVouchers > 0)) return null;
  player.skipVouchers--;
  delete g.bonus;
  return [
    mr + " · कूपन वापरून चाल वगळली",
    en + " used a Skip Roll voucher",
  ];
}

// A complete set protects only the other player's cards in that set.
// You can voluntarily give up a card from your own set.
export function voucherCards(g, action, seat) {
  if (!g.players[seat] || g.players[seat].out) return [];
  const board = boardFor(g);
  return holdings(g, seat).filter(n => {
    if (!board[n].price) return false;
    if (action === "freeUpgrade") return seat === g.turn && rentLevel(g, n) < 3;
    return action === "swap" && (seat === g.turn || !completeSet(g, n));
  });
}

export function redeemPropertyVoucher(g, action, selection, names) {
  const i = g.turn, player = g.players[i];
  if (action !== "freeUpgrade" && action !== "swap") return null;
  const key = voucherKeys[action], n = selection?.give;
  if (!(player[key] > 0) || !voucherCards(g, action, i).includes(n)) return null;
  const board = boardFor(g), tile = board[n];
  if (action === "freeUpgrade") {
    player[key]--;
    g.levels[n]++;
    return [
      names[i] + " · " + tile.mr + " · मोफत स्तरवाढ L" + g.levels[n],
      names[i] + " upgraded " + tile.en + " for free to L" + g.levels[n],
    ];
  }
  const { to, take } = selection;
  if (!Number.isInteger(to) || to === i || !voucherCards(g, action, to).includes(take))
    return null;
  player[key]--;
  g.owners[n] = to;
  g.owners[take] = i;
  return [
    names[i] + " · " + tile.mr + " ⇄ " + board[take].mr + " · " + names[to],
    names[i] + " swapped " + tile.en + " for " + names[to] + "’s " + board[take].en,
  ];
}

export function voucherRent(g) {
  const player = g.players[g.turn], owner = g.owners[player.pos];
  if (!(player.vouchers > 0) || owner == null || owner === g.turn) return 0;
  return rentFor(g, player.pos) / 2;
}

export function useVoucher(g, names) {
  const fee = voucherRent(g);
  if (!fee) return null;
  const i = g.turn, player = g.players[i], owner = g.owners[player.pos];
  player.vouchers--;
  player.cash -= fee;
  g.players[owner].cash += fee;
  const paid = formatMoney(fee, g.edition);
  return [
    names[i] + " · ५०% सवलत · " + names[owner] + " ला " + paid + " भाडे दिले",
    names[i] + " used a 50% voucher · paid " + paid + " to " + names[owner],
  ];
}

export const passesFor = (g, holder, issuer) =>
  g.players[holder]?.passes?.[issuer] ?? 0;

export function redeemPass(g, payer, owner) {
  const n = g.players[payer].pos;
  if (g.turn !== payer || owner === payer || g.owners[n] !== owner ||
      !passesFor(g, payer, owner) || !(rentFor(g, n) > 0)) return false;
  g.players[payer].passes[owner]--;
  return true;
}

export function passLog(g, payer, owner, names) {
  const left = passesFor(g, payer, owner);
  const fee = formatMoney(rentFor(g, g.players[payer].pos), g.edition);
  return [
    names[payer] + " · " + names[owner] + " यांचा भाडेमाफी पास वापरला · " + fee + " · उरले " + left,
    names[payer] + " used a rent pass from " + names[owner] + " · " + fee + " waived · " + left + " left",
  ];
}

export function validDeal(g, d) {
  if (
    !d ||
    !Number.isInteger(d.to) ||
    d.to === g.turn ||
    !g.players[d.to] ||
    g.players[d.to].out ||
    g.players[g.turn].out ||
    g.over
  )
    return false;
  function valid(i, side) {
    if (
      !side ||
      !Number.isSafeInteger(side.cash) ||
      side.cash < 0 ||
      side.cash > Math.max(0, g.players[i].cash) ||
      !Array.isArray(side.cards) ||
      side.cards.length > g.owners.length
    )
      return false;
    const recipient = i === g.turn ? d.to : g.turn;
    const count = side.passes === undefined ? 0 : side.passes;
    if (!Number.isSafeInteger(count) || count < 0 ||
        !Number.isSafeInteger(count + passesFor(g, recipient, i))) return false;
    const own = holdings(g, i);
    return (
      (side.cash > 0 || count > 0 || side.cards.length > 0) &&
      new Set(side.cards).size === side.cards.length &&
      side.cards.every((n) => own.includes(n))
    );
  }
  return (
    valid(g.turn, d.give) &&
    valid(d.to, d.take) &&
    (g.players[g.turn].cash >= 0 || d.take.cash > 0) &&
    (d.give.cards.length + d.take.cards.length > 0 || d.give.passes > 0 || d.take.passes > 0)
  );
}
export function exchange(g, d) {
  if (!validDeal(g, d)) return false;
  for (const [holder, issuer, side] of [[d.to, g.turn, d.give], [g.turn, d.to, d.take]]) {
    if (!side.passes) continue;
    const wallet = g.players[holder].passes ??= Array(g.players.length).fill(0);
    wallet[issuer] += side.passes;
  }
  const difference = d.give.cash - d.take.cash;
  g.players[g.turn].cash -= difference;
  g.players[d.to].cash += difference;
  for (const n of d.give.cards) g.owners[n] = d.to;
  for (const n of d.take.cards) g.owners[n] = g.turn;
  return true;
}
export function tradeText(g, d, names) {
  const board = boardFor(g);
  return ["mr", "en"].map((lang) => {
    const part = (i, side) =>
      names[i] +
      " · " +
      [
        ...(side.passes ? [side.passes + (lang === "mr" ? " भाडेमाफी पास" : " rent passes")] : []),
        ...side.cards.map((n) => board[n][lang]),
        ...(side.cash ? [formatMoney(side.cash, g.edition)] : []),
      ].join(" + ");
    return part(g.turn, d.give) + " ⇄ " + part(d.to, d.take);
  });
}

// null is an unlimited Classic match. Quick games end only at a round boundary.
export const quickRounds = [20, 30, 50, 100];
export function atRoundLimit(game) {
  return game.roundLimit != null && game.round >= game.roundLimit;
}
