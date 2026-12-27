import test from "node:test";
import assert from "node:assert/strict";
import { boardFor, diceCount, decksFor, sizes, cardTrip } from "../data.js";
import { chooseAction } from "../pilot.mjs";
import { fresh, move } from "../match.mjs";
import { events } from "../languages.js";
const names = ["A", "B"];
function draw(g, pos, index) {
  g.players[0].pos = pos - diceCount(g.size);
  assert(move(g, names, 0, "roll", g.rev, max => max === 6 ? 0 : index));
  assert.equal(g.phase, "card");
}
function proceed(g) {
  const rev = g.rev;
  const noRoll = () => assert.fail("A travel card must not roll again");
  assert(!move(g, names, 1, "continue", rev, noRoll));
  assert(move(g, names, 0, "continue", rev, noRoll));
  assert(!move(g, names, 0, "continue", rev, noRoll));
}

for (const size of sizes) {
  test(`All events on both sides of a ${size} × ${size} board`, () => {
    const board = boardFor({ size });
    board.forEach(({type}, n) => {
      if (!["chance", "chest"].includes(type)) return;
      const cards = decksFor({})[Number(type === "chest")];
      assert.equal(cards.length, 7);
      cards.forEach((card, j) => {
        const g = fresh(2, size);
        draw(g, n, j);
        assert.deepEqual(g.card, card);
        assert.equal(g.players[0].pos, n);
        if (card[3] === "choose") {
          assert.equal(cardTrip(g, card), null);
          const [action, assets] = chooseAction(g);
          assert(move(g, names, 0, action, g.rev, undefined, assets));
          assert.equal(g.players[0].pos, 0);
          assert.equal(g.players[0].cash, 17000);
          return;
        }
        const trip = cardTrip(g, card);
        proceed(g);
        let to = n, bonus = 0;
        switch (card[3]) {
          case "jail": to = size - 1; break;
          case "parking": to = 2 * (size - 1); break;
          case "start": to = 0; break;
          case "back": to--; break;
          case "forward": to++; break;
          case "skipRoll":
            assert.equal(g.players[0].skipVouchers, 1);
            assert.equal(trip, null);
            break;
        }
        // On a short edge, moving one space can trigger Go to Jail.
        if (board[to].type === "police") {
          to = size - 1;
          bonus -= 500;
        }
        assert.equal(g.players[0].pos, to);
        assert.equal(g.players[0].cash, 15000 + card[2] + bonus);
        assert.equal(g.phase, board[to].price ? "buy" : "roll");
        if (trip?.steps) assert.equal(g.motion.steps, trip.steps);
        assert(!g.logs.some(([m]) => /[+−]₹0/.test(m)));
      });
    });
  });
}

test("Travel triggers rent, upgrades and mortgage exemptions", () => {
  for (const [owner, loan, expected] of [[1, 0, "rent"], [0, 0, "upgrade"], [1, 600, "roll"]]) {
    const g = fresh();
    g.owners[2] = owner;
    g.loans[2] = loan;
    draw(g, 3, 3);
    proceed(g);
    assert.equal(g.phase, expected);
    assert.equal(g.motion.steps, -1);
  }
});
test("Jail fine and repair costs allow rescue before elimination", () => {
  for (const [n, j, cost] of [[3, 4, 500], [11, 1, 700]]) {
    const g = fresh();
    g.owners[1] = 0;
    g.players[0].cash = 200;
    draw(g, n, j);
    proceed(g);
    assert.equal(g.phase, "rescue");
    assert.equal(g.players[0].cash, 200 - cost);
  }
});
test("Every localized deck retains its effects", () => {
  const base = decksFor({}).flat();
  for (const [lang, labels] of Object.entries(events)) {
    const cards = decksFor({edition: {lang, cc: "IN"}}).flat();
    assert.deepEqual(cards.map(c => c[0]), labels.split("|"));
    assert.deepEqual(cards.map(c => c.slice(1)), base.map(c => c.slice(1)));
  }
});

test("Lucky Draw validates the destination before committing the turn", () => {
  const g = fresh();
  draw(g, 3, 6);
  const before = structuredClone(g);
  for (const destination of [undefined, -1, 32, 2.5, "0", 3, null]) {
    assert(!move(g, names, 0, "continue", g.rev, undefined, { destination }));
    assert.deepEqual(g, before);
  }
  assert(!move(g, names, 1, "continue", g.rev, undefined, { destination: 2 }));
  assert(move(g, names, 0, "continue", g.rev, undefined, { destination: 2 }));
  assert.equal(g.phase, "buy");
  assert.equal(g.players[0].cash, 15000);
  assert(!move(g, names, 0, "continue", before.rev, undefined, { destination: 0 }));
});

test("Choose any other tile, including events, jail, owned and rented property", () => {
  for (const [destination, owner, phase, pos, cash] of [
    [0, null, "roll", 0, 17000], [1, 0, "upgrade", 1, 15000],
    [2, 1, "rent", 2, 15000], [24, null, "roll", 8, 14500],
    [8, null, "roll", 8, 15000], [11, null, "card", 11, 15600],
    [19, null, "card", 19, 14700],
  ]) {
    const g = fresh();
    g.owners[destination] = owner;
    draw(g, 3, 6);
    assert(move(g, names, 0, "continue", g.rev, () => 0, { destination }));
    assert.deepEqual([g.phase, g.players[0].pos, g.players[0].cash], [phase, pos, cash]);
  }
});

test("Mystery Box vouchers stack, survive full rent and a pass, and work with another owner", () => {
  const g = fresh(3);
  const users = ["A", "B", "C"];
  const play = (action, who = 0) =>
    assert(move(g, users, who, action, g.rev, () => 0));
  for (let count = 1; count <= 2; count++) {
    g.turn = 0;
    draw(g, 11, 4);
    assert.equal(g.players[0].vouchers, count);
    assert.equal(g.players[0].cash, 15000);
    proceed(g);
  }
  g.owners[2] = 1;
  g.owners[6] = 2;
  g.players[0].passes = [0, 1, 0];
  const visit = n => {
    g.turn = 0;
    g.players[0].pos = n - 2;
    play("roll");
    assert.equal(g.phase, "rent");
  };
  visit(2);
  play("pay");
  visit(2);
  play("usePass");
  visit(2);
  play("ask");
  play("waive", 1);
  assert.equal(g.players[0].vouchers, 2);
  visit(6);
  play("ask");
  play("decline", 2);
  const before = structuredClone(g);
  assert(!move(g, users, 2, "useVoucher", g.rev));
  assert.deepEqual(g, before);
  play("useVoucher");
  assert.equal(g.players[0].vouchers, 1);
  assert.equal(g.players[2].cash, 15160);
  assert.equal(g.players[0].cash, 14600);
  assert(!move(g, users, 0, "useVoucher", before.rev));
  g.levels[2] = 3;
  visit(2);
  play("useVoucher");
  assert.equal(g.players[0].cash, 13640);
  assert.equal(g.players[0].vouchers, 0);
  visit(2);
  const empty = structuredClone(g);
  assert(!move(g, users, 0, "useVoucher", g.rev));
  assert.deepEqual(g, empty);
});

test("Discounted rent at zero or below still allows rescue", () => {
  for (const cash of [100, 120]) {
    const g = fresh();
    g.players[0].vouchers = 1;
    g.players[0].cash = cash;
    g.owners[1] = 0;
    g.owners[2] = 1;
    assert(move(g, names, 0, "roll", 0, () => 0));
    assert(move(g, names, 0, "useVoucher", 1));
    assert.equal(g.phase, "rescue");
    assert.equal(g.players[0].cash, cash - 120);
    assert.equal(g.players[1].cash, 15120);
    assert.equal(g.players[0].vouchers, 0);
  }
});

test("Each deck has exactly one cash-only reward and one cash-only expense", () => {
  for (const deck of decksFor({})) {
    const cash = deck.filter(card => !card[3]);
    assert.equal(cash.length, 2);
    assert.equal(cash.filter(card => card[2] > 0).length, 1);
    assert.equal(cash.filter(card => card[2] < 0).length, 1);
  }
});

function rejectVoucher(g, action, selection, seat = g.turn, rev = g.rev) {
  const before = structuredClone(g);
  assert(!move(g, names, seat, action, rev, undefined, selection));
  assert.deepEqual(g, before);
}
test("Mystery Box saves both kinds of property vouchers even with no property", () => {
  const g = fresh();
  for (const [index, key] of [[5, "upgradeVouchers"], [6, "swapVouchers"]]) {
    for (let count = 1; count <= 2; count++) {
      g.turn = 0;
      draw(g, 11, index);
      assert.equal(g.players[0][key], count);
      rejectVoucher(g, "freeUpgrade", {give: 1});
      proceed(g);
      assert.equal(g.players[0][key], count);
    }
  }
  g.turn = 0;
  rejectVoucher(g, "freeUpgrade", {give: 1});
  rejectVoucher(g, "swap", {give: 1, to: 1, take: 2});
  assert.equal(g.players[0].cash, 15000);
});

test("Upgrade raises only the selected card by one without spending cash or the roll", () => {
  const g = fresh();
  const selection = {give: 2};
  g.owners[2] = 0;
  g.players[0].cash = 0;
  rejectVoucher(g, "freeUpgrade", selection);
  g.players[0].upgradeVouchers = 4;
  g.owners[1] = 0;
  rejectVoucher(g, "freeUpgrade", selection); // complete set already charges L3
  g.owners[1] = 1;
  rejectVoucher(g, "freeUpgrade", {give: 1});
  g.loans[2] = 660;
  rejectVoucher(g, "freeUpgrade", selection);
  g.loans[2] = 0;
  for (let level = 1; level <= 3; level++) {
    const rev = g.rev;
    assert(move(g, names, 0, "freeUpgrade", rev, undefined, selection));
    assert.equal(g.levels[2], level);
    assert.equal(g.players[0].upgradeVouchers, 4 - level);
    assert.deepEqual([g.players[0].cash, g.phase, g.turn], [0, "roll", 0]);
    rejectVoucher(g, "freeUpgrade", selection, 0, rev);
  }
  rejectVoucher(g, "freeUpgrade", selection);
});

test("Swap protects only complete opposing groups and preserves built levels", () => {
  const g = fresh();
  g.owners[1] = g.owners[2] = 0;
  for (const n of [4,5,6,7,9]) g.owners[n] = 1;
  g.levels[1] = 2;
  g.levels[9] = 3;
  const selection = {give: 1, to: 1, take: 9};
  rejectVoucher(g, "swap", selection);
  g.players[0].swapVouchers = 1;
  for (const take of [4,5,6,7,0,999,null,"9",1]) rejectVoucher(g, "swap", {...selection, take});
  rejectVoucher(g, "swap", {...selection, to: 0});
  rejectVoucher(g, "swap", selection, 1);
  for (const n of [1,9]) {
    g.loans[n] = 600;
    rejectVoucher(g, "swap", selection);
    g.loans[n] = 0;
  }
  assert(move(g, names, 0, "swap", g.rev, undefined, selection));
  assert.deepEqual([g.owners[1],g.owners[9],g.levels[1],g.levels[9]], [1,0,2,3]);
  assert.deepEqual(g.players.map(p => p.cash), [15000,15000]);
  assert.deepEqual([g.players[0].swapVouchers,g.phase,g.turn], [0,"roll",0]);
  rejectVoucher(g, "swap", {give: 9, to: 1, take: 1});
});

test("Skip Roll is optional, stacks and passes a bonus roll without drawing or moving", () => {
  const g = fresh(3);
  rejectVoucher(g, "skipRoll");
  for (let count = 1; count <= 2; count++) {
    g.turn = 0;
    draw(g, 11, 3);
    assert.equal(g.players[0].skipVouchers, count);
    rejectVoucher(g, "skipRoll");
    proceed(g);
  }
  g.turn = 0;
  g.bonus = true;
  g.players[1].out = true;
  const rev = g.rev;
  rejectVoucher(g, "skipRoll", [], 1);
  const before = structuredClone(g.players[0]);
  assert(move(g, ["A","B","C"], 0, "skipRoll", rev, () => assert.fail("unexpected roll")));
  assert.deepEqual(g.players[0], {...before, skipVouchers: 1});
  assert.deepEqual([g.turn, g.phase, g.motion, g.bonus], [2, "roll", undefined, undefined]);
  rejectVoucher(g, "skipRoll", [], 0, rev);
});

test("Skip Roll respects the last seat and Quick mode round limit", () => {
  for (const round of [19, 20]) {
    const g = fresh(2, 9, 20);
    g.turn = 1;
    g.round = round;
    g.players[1].skipVouchers = 1;
    assert(move(g, names, 1, "skipRoll", g.rev));
    assert.equal(g.players[1].skipVouchers, 0);
    assert.equal(g.phase, round === 20 ? "end" : "roll");
    assert.equal(g.round, 20);
    if (round === 19) assert.equal(g.turn, 0);
  }
});
