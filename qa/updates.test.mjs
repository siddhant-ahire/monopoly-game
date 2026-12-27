import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, move, removeSeat, actor } from "../match.mjs";
import {
  boardFor,
  rentLevel,
  rentFor,
  netWorth,
  sizes,
  viewBoard,
  propertyValue,
} from "../data.js";
const names = Array.from({ length: 10 }, (_, i) => "Player" + (i + 1));
function play(g, a, data = [], who = actor(g), random = () => 0) {
  assert(move(g, names, who, a, g.rev, random, data), g.phase + " " + a);
}
function invalid(g, a, data = [], who = actor(g)) {
  const old = structuredClone(g);
  assert.equal(
    move(g, names, who, a, g.rev, () => 0, data),
    false,
  );
  assert.deepEqual(g, old);
}
for (const size of sizes) {
  test("Dice count, movement and bonus on " + size + " × " + size, () => {
    for (let a = 1; a <= 6; a++) {
      for (let b = 1; b <= (size <= 6 ? 1 : 6); b++) {
        const g = fresh(2, size),
          values = size <= 6 ? [a] : [a, b];
        let index = 0;
        play(g, "roll", [], 0, () => (values[index++] ?? 1) - 1);
        assert.deepEqual(g.motion.dice, values);
        const steps = values.reduce((sum, v) => sum + v);
        const edge = size - 1;
        assert.equal(g.players[0].pos, steps === 3 * edge ? edge : steps);
        const bonus = size <= 6 ? a === 6 : a === 6 && b === 6;
        if (g.phase === "buy") play(g, "buy");
        if (g.phase === "card") play(g, "continue");
        assert.equal(g.turn, bonus ? 0 : 1);
        assert.equal(Boolean(g.bonus), bonus);
      }
    }
  });

  test(
    "Board " + size + " · 10 seats, 4 corners, wrapping and independent prices",
    () => {
      const g = fresh(10, size),
        t = boardFor(g),
        n = 4 * (size - 1);
      viewBoard({ size: size === 12 ? 8 : 12 });
      assert.equal(g.owners.length, n);
      assert.equal(g.levels.length, n);
      assert.equal(g.loans.length, n);
      assert.equal(
        new Set(t.filter((x) => x.price).map((x) => x.en)).size,
        n - 8,
      );
      assert.deepEqual(
        t.filter((x, i) => i % (size - 1) === 0).map((x) => x.type),
        ["start", "jail", "car", "police"],
      );
      g.turn = 9;
      g.players[9].pos = n - 1;
      const rollTwo = () => (size <= 6 ? 1 : 0);
      play(g, "roll", [], 9, rollTwo);
      play(g, "buy");
      assert.equal(g.players[9].cash, 15900);
      assert.equal(g.turn, 0);
      assert.equal(g.round, 2);
      g.players[0].pos = 3 * (size - 1) - 2;
      play(g, "roll", [], 0, rollTwo);
      assert.equal(g.players[0].pos, size - 1);
      assert.equal(g.players[0].cash, 14500);
      assert.equal(propertyValue(g, n - 1), t[n - 1].price);
    },
  );
  test(
    "Board " + size + " · complete colour sets, mortgages and loss of bonus",
    () => {
      const g = fresh(10, size),
        board = boardFor(g);
      for (const tile of board.filter((t) => t.price)) {
        const ids = board.flatMap((t, n) =>
          t.group === tile.group && t.price ? [n] : [],
        );
        assert(ids.length >= 2);
        for (const n of ids) g.owners[n] = 9;
        const [first, last] = ids;
        g.levels[first] = 1;
        for (const n of ids)
          assert.equal(rentFor(g, n), (board[n].price / 5) * 8);
        assert.equal(propertyValue(g, first), board[first].price * 1.5);
        g.loans[first] = 500;
        assert.equal(rentFor(g, first), 0);
        g.loans[first] = 0;
        g.owners[last] = 1;
        assert.equal(rentLevel(g, first), 1);
      }
    },
  );
}
test("Only two sixes grant another turn after purchase, repeated rolls, police and rent waiver", () => {
  const g = fresh();
  const six = () => play(g, "roll", [], 0, () => 5);
  six();
  assert.equal(g.phase, "buy");
  play(g, "buy");
  assert.deepEqual(
    [g.turn, g.round, g.players[0].pos, g.owners[12]],
    [0, 1, 12, 0],
  );
  six();
  assert.equal(g.players[0].pos, 8);
  assert.equal(g.turn, 0);
  g.owners[20] = 1;
  six();
  play(g, "ask");
  play(g, "waive");
  assert.equal(g.turn, 0);
  play(g, "roll");
  play(g, "skip");
  assert.equal(g.turn, 1);
});
test("Round 20 waits for bonus after a card", () => {
  const g = fresh(2, 9, 20);
  g.turn = 1;
  g.round = 20;
  g.players[1].pos = 31;
  play(g, "roll", [], 1, (max) => (max === 6 ? 5 : 0));
  assert.equal(g.phase, "card");
  play(g, "continue");
  assert(!g.over);
  assert.equal(g.turn, 1);
  play(g, "roll");
  play(g, "skip");
  assert(g.over);
});
const deal = {
  to: 1,
  give: { cards: [1, 2], cash: 50 },
  take: { cards: [4, 5, 6], cash: 10000 },
};
function setup() {
  const g = fresh(3);
  g.owners[1] = g.owners[2] = 0;
  g.owners[4] = g.owners[5] = g.owners[6] = 1;
  g.levels[2] = 2;
  return g;
}
for (const [give, take] of [
  [deal.give, deal.take],
  [
    { cards: [], cash: 10000 },
    { cash: 0, cards: [4] },
  ],
  [
    { cards: [1], cash: 0 },
    { cards: [], cash: 500 },
  ],
  [
    { cards: [1], cash: 0 },
    { cards: [4, 5, 6], cash: 0 },
  ],
]) {
  test("Trade " + JSON.stringify([give, take]), () => {
    const g = setup(),
      sum = netWorth(g, 0) + netWorth(g, 1);
    play(g, "offer", { to: 1, give, take });
    assert.equal(g.owners[1], 0);
    invalid(g, "accept", [], 0);
    invalid(g, "accept", [], 2);
    invalid(g, "cancel", [], 1);
    play(g, "accept");
    assert.equal(g.phase, "roll");
    assert.equal(g.turn, 0);
    for (const n of give.cards) assert.equal(g.owners[n], 1);
    for (const n of take.cards) assert.equal(g.owners[n], 0);
    assert.equal(g.players[0].cash, 15000 - give.cash + take.cash);
    assert.equal(g.levels[2], 2);
    assert.equal(netWorth(g, 0) + netWorth(g, 1), sum);
    invalid(g, "accept");
  });
}
test("Invalid trade, cancellation, rejection, disconnection, reassigned seat", () => {
  const g = setup();
  for (const cash of [-1, 0.5, 15001, "500"])
    invalid(g, "offer", { ...deal, give: { cash, cards: [1] } });
  for (const cards of [[1, 1], [0], [4], [100], ["1"]])
    invalid(g, "offer", { ...deal, give: { cash: 10, cards } });
  invalid(g, "offer", { ...deal, to: 0 });
  g.loans[1] = 605;
  invalid(g, "offer", deal);
  g.loans[1] = 0;
  play(g, "offer", deal);
  play(g, "cancel", [], 0);
  assert.equal(g.owners[1], 0);
  play(g, "offer", deal);
  play(g, "reject");
  assert.equal(g.players[1].cash, 15000);
  play(g, "offer", deal);
  removeSeat(g, 1, "B");
  assert(!g.deal);
  assert.equal(g.phase, "roll");
});
test("Rescue can require multiple sales and preserves the double six", () => {
  const g = fresh();
  g.owners[1] = g.owners[2] = 0;
  g.owners[12] = 1;
  g.levels[12] = 2;
  g.players[0].cash = 50;
  play(g, "roll", [], 0, () => 5);
  play(g, "pay");
  assert.equal(g.phase, "rescue");
  invalid(g, "roll");
  invalid(g, "cashOut", [12]);
  play(g, "cashOut", [1]);
  assert.equal(g.phase, "rescue");
  play(g, "cashOut", [2]);
  assert.equal(g.players[0].cash, 590);
  assert.equal(g.turn, 0);
  assert(!g.players[0].out);
});
test("Last asset gone and zero or negative cash means elimination", () => {
  for (const cash of [239, 240]) {
    const g = fresh();
    g.players[0].cash = cash;
    g.owners[2] = 1;
    play(g, "roll");
    play(g, "pay");
    assert(g.over && g.players[0].out);
  }
});

for (const size of sizes) {
  test(
    "10 players finish on " + size + " × " + size + " with trades and sales",
    () => {
      const g = fresh(10, size, 20);
      let seed = size;
      const rng = (n) =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
      const board = boardFor(g);
      let trades = 0,
        bonuses = 0;
      while (!g.over) {
        assert(g.rev < 1200);
        const i = g.turn,
          p = g.players[i];
        assert(!p.out);
        switch (g.phase) {
          case "roll": {
            if (g.bonus) bonuses++;
            const to = g.players.findIndex(
              (q, j) => j !== i && !q.out && q.cash > 3000,
            );
            const card = g.owners.indexOf(i);
            if (to >= 0 && card >= 0 && rng(3) === 0) {
              play(g, "offer", {
                to,
                give: { cards: [card], cash: 0 },
                take: { cards: [], cash: 2000 },
              });
              play(g, "accept");
              assert.equal(g.turn, i);
              trades++;
            }
            play(
              g,
              "roll",
              [],
              i,
              bonuses === 0 && g.rev === 0 ? (max) => max - 1 : rng,
            );
            break;
          }
          case "buy":
            play(g, p.cash >= board[p.pos].price ? "buy" : "skip");
            break;
          case "upgrade":
            play(g, p.cash >= board[p.pos].price / 2 ? "upgrade" : "skip");
            break;
          case "card":
            play(g, "continue", g.card[3] === "choose" ? { destination: 0 } : []);
            break;
          case "rent":
            play(g, "pay");
            break;
          case "rescue":
            play(g, "cashOut", [g.owners.indexOf(i)]);
            break;
          default:
            assert.fail(g.phase);
        }
        assert(
          g.players.every(
            (p) =>
              p.pos >= 0 &&
              p.pos < board.length &&
              Number.isSafeInteger(p.cash),
          ),
        );
        assert(g.owners.every((o) => o == null || !g.players[o].out));
      }
      assert(trades > 0 && bonuses > 0);
      assert(g.round === 20 || g.players.filter((p) => !p.out).length === 1);
    },
  );
}

function shortfall() {
  const g = fresh(3, 8);
  g.phase = "rescue";
  g.players[0].cash = -1080;
  g.owners[11] = g.owners[12] = 0;
  g.levels[11] = 2;
  return g;
}
const rescueOffer = {
  to: 1,
  give: { cards: [11], cash: 0 },
  take: { cards: [], cash: 10000 },
};
test("Lalbaug trade settles the deficit and advances exactly once", () => {
  const g = shortfall();
  invalid(g, "roll");
  invalid(g, "keep");
  invalid(g, "offer", { ...rescueOffer, give: { cards: [11], cash: 1 } });
  invalid(g, "offer", { ...rescueOffer, take: { cards: [], cash: 15001 } });
  play(g, "offer", rescueOffer);
  invalid(g, "accept", [], 0);
  play(g, "accept");
  assert.deepEqual(
    [
      g.turn,
      g.phase,
      g.players[0].cash,
      g.players[1].cash,
      g.owners[11],
      g.levels[11],
    ],
    [1, "roll", 8920, 5000, 1, 2],
  );
  invalid(g, "accept");
});
test("Declining, cancelling or leaving a rescue deal never releases the debtor", () => {
  const g = shortfall();
  for (const a of ["reject", "cancel", "leave"]) {
    play(g, "offer", rescueOffer);
    if (a === "leave") removeSeat(g, 1, names[1]);
    else play(g, a, [], a === "cancel" ? 0 : 1);
    assert.deepEqual(
      [g.phase, g.turn, g.players[0].cash, g.owners[11]],
      ["rescue", 0, -1080, 0],
    );
    invalid(g, "roll");
  }
});
test("Partial mortgage, pledged deed restrictions and rescue bonus", () => {
  const g = shortfall();
  g.bonus = true;
  g.players[0].cash = -3000;
  play(g, "mortgage", [11]);
  assert.deepEqual(
    [g.phase, g.players[0].cash, g.loans[11], g.owners[11]],
    ["rescue", -900, 2310, 0],
  );
  invalid(g, "repay", [11]);
  invalid(g, "mortgage", [11]);
  invalid(g, "offer", rescueOffer);
  play(g, "offer", {
    ...rescueOffer,
    give: { cash: 0, cards: [12] },
    take: { cards: [], cash: 900 },
  });
  play(g, "accept");
  assert.deepEqual(
    [g.phase, g.turn, g.players[0].cash, g.bonus],
    ["roll", 0, 0, true],
  );
});
