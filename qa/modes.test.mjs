import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, move, removeSeat } from "../match.mjs";
const names = ["A", "B", "C", "D"];
function act(g, action, random = () => 0) {
  assert(move(g, names, g.turn, action, g.rev, random));
}
for (const limit of [20, 30, 50, 100]) {
  test(
    "Quick " + limit + " · skip eliminated seats, allow bonus roll then finish",
    () => {
      const g = fresh(3, 9, limit);
      g.players[2].out = true;
      g.turn = 1;
      g.round = limit - 1;
      g.players[1].pos = 6;
      act(g, "roll");
      assert.equal(g.round, limit);
      assert.equal(g.turn, 0);
      g.players[0].pos = 14;
      act(g, "roll");
      assert.equal(g.turn, 1);
      g.players[1].pos = 0;
      act(g, "roll", () => 5);
      act(g, "buy");
      assert.equal(g.turn, 1);
      assert(!g.over);
      act(g, "roll");
      act(g, "skip");
      assert.equal(g.phase, "end");
      assert.equal(g.round, limit);
    },
  );
  test("Quick " + limit + " · final player leaves", () => {
    const g = fresh(4, 9, limit);
    Object.assign(g, { round: limit, rev: 1, turn: 3 });
    removeSeat(g, 3, "D");
    assert(g.over);
  });
}
test("Classic · round 20 purchase and beyond round 100 with two solvent players", () => {
  const g = fresh();
  assert.equal(g.roundLimit, null);
  g.round = 20;
  g.turn = 1;
  g.players[1].pos = 20;
  act(g, "roll");
  act(g, "buy");
  assert.equal(g.owners[22], 1);
  assert.equal(g.round, 21);
  while (g.round <= 101) {
    g.players[g.turn].pos = 6;
    act(g, "roll");
  }
  assert.equal(g.round, 102);
  assert(!g.over);
});
test("Classic · a departure can wrap an unlimited round, only the last survivor wins", () => {
  const g = fresh(3);
  Object.assign(g, { round: 20, turn: 2, rev: 5 });
  removeSeat(g, 2, "C");
  assert.equal(g.round, 21);
  assert(!g.over);
  g.players[0].cash = 5;
  g.owners[2] = 1;
  act(g, "roll");
  act(g, "pay");
  assert(g.over);
});
