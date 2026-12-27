import { decks, tiles } from "./data.js";

// Keep a small independent snapshot. Offline turns mutate the current game in place.
export function snapshot(g) {
  return {
    rev: g.rev,
    turn: g.turn,
    cash: g.players.map((p) => p.cash),
    owners: [...g.owners],
    levels: [...g.levels],
    loans: g.loans?.slice() ?? tiles.map(() => 0),
  };
}

export function transactions(before, after, game) {
  if (
    !before ||
    before.cash.length !== after.cash.length ||
    (after.rev != null && before.rev != null && after.rev !== before.rev + 1)
  )
    return [];
  const i = before.turn;
  const balance = after.cash[i];
  const from = before.cash[i];
  if (
    game.transfer &&
    (from !== balance || before.owners.some((o, n) => o !== after.owners[n]))
  ) {
    const { to, give, take } = game.transfer;
    return [
      {
        kind: "trade",
        assets: [...give.cards, ...take.cards],
        rows: [i, to].map((j) => ({
          i: j,
          from: before.cash[j],
          to: after.cash[j],
        })),
      },
    ];
  }
  if (from === balance) return [];
  const n = game.players[i].pos;
  const entry = (kind, assets = [], old = from) => ({
    kind,
    assets,
    rows: [{ i, from: old, to: balance }],
  });
  const peer = after.cash.findIndex((v, j) => j !== i && v !== before.cash[j]);
  if (peer >= 0) {
    const rent = entry("rent", [n]);
    rent.rows.push({ i: peer, from: before.cash[peer], to: after.cash[peer] });
    return [rent];
  }

  const changed = (key) =>
    after[key].flatMap((v, j) => (v !== before[key][j] ? [j] : []));
  const deeds = changed("owners");
  if (deeds.length) return [entry(balance > from ? "sell" : "buy", deeds)];
  const loans = changed("loans");
  if (loans.length)
    return [entry(balance > from ? "mortgage" : "repay", loans)];
  if (changed("levels").length) return [entry("upgrade", [n])];
  const type = tiles[n].type;
  if (type === "chance" || type === "chest") {
    // An online roll can cross Start and draw a card in the very same update.
    const card =
      game.phase === "card"
        ? game.card
        : decks[+(type === "chest")].find((c) => c[2] === balance - from);
    if (card) {
      const mid = balance - card[2];
      const draw = { ...entry(type, [], mid), card };
      return mid === from
        ? [draw]
        : [{ kind: "start", assets: [], rows: [{ i, from, to: mid }] }, draw];
    }
  }
  return [entry(balance > from ? "start" : "police")];
}
