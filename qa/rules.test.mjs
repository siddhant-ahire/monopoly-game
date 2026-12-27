import test from "node:test";
import assert from "node:assert/strict";
import { fresh, actor, move } from "../match.mjs";
import { tiles, netWorth, loanAssets, funding } from "../data.js";
const users = ["A", "B", "C", "D"];
const prices = [
  0, 1100, 1200, 0, 1400, 2000, 1600, 1700, 0, 1900, 2000, 0, 2200, 2000, 2400,
  2500, 0, 2700, 2800, 0, 3000, 2000, 3200, 3300, 0, 3500, 3600, 0, 3800, 2000,
  4000, 4100,
];
function play(g, action, assets = [], random = () => 0) {
  const rev = g.rev;
  assert(
    move(g, users, actor(g), action, rev, random, assets),
    g.phase + " → " + action,
  );
  assert.equal(g.rev, rev + 1);
}
function reject(g, action, assets = [], who = actor(g), rev = g.rev) {
  const before = structuredClone(g);
  assert.equal(
    move(g, users, who, action, rev, () => 0, assets),
    false,
  );
  assert.deepEqual(g, before);
}
function land(n, g = fresh(), card = 0) {
  g.players[g.turn].pos = (n + 30) % 32;
  play(g, "roll", [], (max) => (max === 6 ? 0 : card));
  return g;
}
test("32 bilingual spaces, 24 purchasable", () => {
  assert.deepEqual(
    tiles.map((t) => t.price),
    prices,
  );
  assert.equal(prices.filter(Boolean).length, 24);
  for (const t of tiles) {
    assert.match(t.mr, /\p{Script=Devanagari}/u);
    assert.match(t.en, /[a-z]/i);
  }
});
for (let a = 1; a <= 6; a++)
  for (let b = 1; b <= 6; b++)
    test("Dice " + a + " + " + b + " across Start", () => {
      const g = fresh(),
        seq = [a - 1, b - 1, 0];
      g.players[0].pos = 30;
      play(g, "roll", [], () => seq.shift());
      assert.deepEqual(g.motion, { dice: [a, b], i: 0, from: 30 });
      assert.equal(g.players[0].pos, a + b - 2);
      assert.equal(g.players[0].cash, 17000 - (a + b === 5 ? 300 : 0));
    });
for (const [n, price] of prices.entries()) {
  const name = tiles[n].en;
  test(name + " · landing and cost", () => {
    const g = land(n);
    assert.equal(g.players[0].pos, n === 24 ? 8 : n);
    if (price) {
      assert.equal(g.phase, "buy");
      play(g, "buy");
      assert.equal(g.owners[n], 0);
    } else if (n % 8 === 3) {
      assert.equal(g.phase, "card");
      play(g, "continue");
    }
    assert.equal(g.turn, 1);
    assert.equal(
      g.players[0].cash,
      15000 +
        (n < 2 ? 2000 : 0) -
        price +
        (n === 24 ? -500 : n % 8 === 3 ? (n % 16 === 3 ? -300 : 600) : 0),
    );
  });
  if (!price) continue;
  for (let level = 0; level <= 3; level++) {
    const setup = () => {
      const g = fresh();
      g.owners[n] = 0;
      g.levels[n] = level;
      return g;
    };
    test(name + " L" + level + " · rent and upgrade cap", () => {
      const g = setup();
      g.turn = 1;
      land(n, g);
      assert.equal(g.phase, "rent");
      play(g, "pay");
      const rent = (price / 5) * 2 ** level;
      assert.deepEqual(
        g.players.map((p) => p.cash),
        [15000 + rent, 15000 + (n === 1 ? 2000 : 0) - rent],
      );
      const h = land(n, setup());
      if (level === 3) {
        assert.equal(h.turn, 1);
        reject(h, "upgrade");
      } else {
        assert.equal(h.phase, "upgrade");
        play(h, "upgrade");
        assert.equal(h.levels[n], level + 1);
        assert.equal(
          h.players[0].cash,
          15000 + (n === 1 ? 2000 : 0) - price / 2,
        );
      }
    });
    test(
      name + " L" + level + " · loan, interest, suspension, exact repayment",
      () => {
        const g = setup(),
          principal = (price * (2 + level)) / 4,
          fee = Math.round(principal / 10);
        play(g, "mortgage", [n]);
        assert.equal(g.loans[n], principal + fee);
        assert.equal(g.players[0].cash, 15000 + principal);
        assert.equal(netWorth(g, 0), 15000 + 2 * principal - fee);
        reject(g, "mortgage", [n]);
        for (const turn of [0, 1]) {
          land(n, g);
          assert.equal(g.phase, "roll");
          assert.equal(g.turn, 1 - turn);
        }
        g.players[0].cash = principal + fee - 1;
        reject(g, "repay", [n]);
        g.players[0].cash++;
        play(g, "repay", [n]);
        assert.equal(g.players[0].cash, 0);
        assert.equal(g.loans[n], 0);
        g.turn = 1;
        land(n, g);
        assert.equal(g.phase, "rent");
      },
    );
  }
}
for (const n of [3, 11, 19, 27])
  for (const [i, v] of (n % 16 === 3
    ? [-300, 1500]
    : [600, -700]
  ).entries())
    test("Card " + n + "/" + i + " pays " + v + " once", () => {
      const g = land(n, fresh(), i);
      assert.equal(g.players[0].cash, 15000 + v);
      reject(g, "roll");
      play(g, "continue");
      reject(g, "continue");
      assert.equal(g.players[0].cash, 15000 + v);
    });
for (const action of ["mortgage", "sell"])
  test("Ghatkopar · atomic " + action + " then buy with exact funds", () => {
    const g = fresh();
    g.owners[1] = g.owners[2] = 0;
    g.owners[4] = 1;
    g.levels[2] = 1;
    g.players[0].cash = 3600 - 2900 / (action === "sell" ? 1 : 2);
    land(26, g);
    reject(g, "buy");
    for (const bad of [
      null,
      [],
      [1],
      [1, 1, 2],
      [1, 2, 4],
      [1, 2, 26],
      [1, 2, 32],
      ["1", 2],
    ])
      reject(g, action, bad);
    play(g, action, [1, 2]);
    assert.equal(g.phase, "buy");
    assert.equal(g.players[0].cash, 3600);
    assert.equal(g.owners[2], action === "sell" ? null : 0);
    assert.equal(g.levels[2], action === "sell" ? 0 : 1);
    play(g, "buy");
    assert.equal(g.players[0].cash, 0);
    assert.equal(g.owners[26], 0);
  });
test("Insufficient funds · pledged property excluded, explicit skip", () => {
  const g = fresh();
  g.owners[1] = 0;
  g.players[0].cash = 0;
  play(g, "mortgage", [1]);
  land(26, g);
  assert.equal(funding(g).maximum, 550);
  reject(g, "sell", [1]);
  reject(g, "buy");
  play(g, "skip");
  assert.equal(g.turn, 1);
});
for (const waive of [true, false])
  test(
    "Owner decides waiver " + waive + " · stale or duplicate actions rejected",
    () => {
      const g = fresh();
      g.owners[2] = 1;
      land(2, g);
      reject(g, "pay", [], 0, 0);
      play(g, "ask");
      reject(g, "waive", [], 0);
      play(g, waive ? "waive" : "decline");
      if (!waive) {
        reject(g, "ask");
        play(g, "pay");
      }
      reject(g, "pay");
      assert.deepEqual(
        g.players.map((p) => p.cash),
        waive ? [15000, 15000] : [14760, 15240],
      );
    },
  );
test("Selling a mortgaged building clears the shortfall and leaves the tenant in play", () => {
  const g = fresh();
  g.owners[2] = 1;
  g.owners[1] = 0;
  g.levels[1] = 2;
  g.loans[1] = 1210;
  g.players[0].cash = 239;
  land(2, g);
  play(g, "pay");
  assert.equal(g.phase, "rescue");
  reject(g, "roll");
  play(g, "cashOut", [1]);
  assert.deepEqual(
    [g.players[0].cash, g.owners[1], g.levels[1], g.loans[1], g.turn],
    [989, null, 0, 0, 1],
  );
  assert(!g.over && !g.players[0].out);
});
for (const count of [2, 3, 4])
  test(count + " players · 300 complete seeded matches", () => {
    for (let seed = 1; seed <= 300; seed++) {
      let state = seed;
      const rng = (n) =>
        Math.floor(
          ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32) *
            n,
        );
      const g = fresh(count, 9, 20);
      try {
        while (!g.over) {
          assert(g.rev < 500 && g.round <= 20 && !g.players[actor(g)].out);
          let action = {
              roll: "roll",
              upgrade: rng(2) && g.players[g.turn].cash >= funding(g).price ? "upgrade" : "skip",
              card: "continue",
              rent: rng(2) ? "ask" : "pay",
              request: rng(2) ? "decline" : "waive",
              due: "pay",
            }[g.phase],
            assets = [];
          if (g.phase === "rescue") {
            action = g.players[g.turn].cash === 0 ? "keep" : "cashOut";
            assets = [g.owners.indexOf(g.turn)];
          }
          if (g.phase === "roll" && rng(6) === 0) {
            const repay = loanAssets(g, true).filter(
              (n) => g.loans[n] <= g.players[g.turn].cash,
            );
            if (repay.length) {
              action = "repay";
              assets = [repay[0]];
            } else if (loanAssets(g).length) {
              action = "mortgage";
              assets = [loanAssets(g)[0]];
            }
          }
          if (g.phase === "buy") {
            const f = funding(g);
            action =
              f.gap <= 0
                ? rng(5)
                  ? "buy"
                  : "skip"
                : f.maximum >= f.price
                  ? "sell"
                  : "skip";
            if (action === "sell") assets = f.assets;
          }
          if (g.card?.[3] === "choose") assets = { destination: 0 };
          play(g, action, assets, rng);
          for (const [i, p] of g.players.entries()) {
            assert(p.pos >= 0 && p.pos < 32 && Number.isInteger(p.cash));
            assert(
              p.cash >= 0 ||
                p.out ||
                (i === g.turn && ["card", "rescue"].includes(g.phase)),
            );
          }
          g.owners.forEach((o, n) => {
            if (o === null) {
              assert(!g.levels[n] && !g.loans[n]);
              return;
            }
            assert(prices[n] && !g.players[o].out && g.levels[n] <= 3);
          });
        }
        assert.equal(g.phase, "end");
        assert(g.round === 20 || g.players.filter((p) => !p.out).length === 1);
        reject(g, "roll");
      } catch (e) {
        throw Error("seed " + seed + " rev " + g.rev, { cause: e });
      }
    }
  });

const phases = {
  roll: ["roll", "skipRoll", "mortgage", "repay", "freeUpgrade", "swap"],
  buy: ["buy", "sell", "mortgage", "skip"],
  rent: ["pay", "ask", "usePass", "useVoucher"],
  request: ["decline", "waive"],
  due: ["pay", "usePass", "useVoucher"],
  upgrade: ["upgrade", "skip", "mortgage", "sell", "offer"],
  card: ["continue"],
  end: [],
};
for (const [phase, allowed] of Object.entries(phases)) {
  test(
    phase +
      " · wrong player, wrong phase and stale revision leave state intact",
    () => {
      const g = fresh(3);
      g.players[0].pos = 2;
      g.owners[1] = 0;
      if (["rent", "request", "due"].includes(phase)) g.owners[2] = 1;
      if (phase === "upgrade") g.owners[2] = 0;
      Object.assign(g, { phase, rev: 5, over: phase === "end" });
      for (const action of new Set(Object.values(phases).flat())) {
        if (!allowed.includes(action)) reject(g, action, [1]);
        reject(g, action, [1], 2);
        reject(g, action, [1], actor(g), 4);
      }
    },
  );
}
test("Card loss eliminates player only after acknowledgement, next rounds skip them", () => {
  const g = fresh(3);
  g.players[0].cash = 299;
  land(3, g);
  assert.equal(g.players[0].cash, -1);
  assert.equal(g.phase, "card");
  play(g, "continue");
  assert.equal(g.players[0].out, true);
  assert.equal(g.turn, 1);
  land(8, g);
  land(16, g);
  assert.deepEqual([g.turn, g.round], [1, 2]);
});
test("Final round skips an eliminated last seat and stops", () => {
  const g = fresh(4, 9, 20);
  g.round = 20;
  g.turn = 2;
  g.players[3].out = true;
  land(8, g);
  assert.equal(g.phase, "end");
  assert.equal(g.round, 20);
});
test("Rent leaves zero cash but property protects the tenant", () => {
  const g = fresh();
  g.owners[2] = 1;
  g.owners[1] = 0;
  g.players[0].cash = 240;
  land(2, g);
  play(g, "pay");
  assert.equal(g.players[0].cash, 0);
  assert(!g.players[0].out && !g.over);
  assert.equal(g.phase, "rescue");
  const sale = structuredClone(g);
  play(sale, "cashOut", [1]);
  assert.equal(sale.players[0].cash, 1100);
  play(g, "keep");
  assert.equal(g.turn, 1);
  assert.equal(g.owners[1], 0);
});
test("Upgrade refused below cost and accepted with exact cash", () => {
  for (const cash of [599, 600]) {
    const g = fresh();
    g.players[0].cash = cash;
    g.owners[2] = 0;
    land(2, g);
    assert.equal(g.phase, "upgrade");
    if (cash === 600) play(g, "upgrade");
    else {
      reject(g, "upgrade");
      play(g, "skip");
    }
    assert.equal(g.turn, 1);
    assert.equal(g.levels[2], cash === 600 ? 1 : 0);
    assert.equal(g.players[0].cash, cash % 600);
  }
});
