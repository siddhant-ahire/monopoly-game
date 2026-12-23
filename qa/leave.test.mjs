import test from "node:test";
import assert from "node:assert/strict";
import { fresh, removeSeat, actor, move } from "../match.mjs";
for (const phase of [
  "roll",
  "buy",
  "rent",
  "request",
  "due",
  "card",
  "upgrade",
]) {
  test(
    "Final active seat leaving in round 20 ends match during " + phase,
    () => {
      const g = fresh(4, 9, 20);
      Object.assign(g, { rev: 80, round: 20, turn: 3, phase });
      g.players[3].pos = 2;
      g.owners[2] = 1;
      removeSeat(g, 3, "D");
      assert.equal(g.phase, "end");
      assert.equal(g.over, true);
      assert.equal(move(g, ["A", "B", "C"], 0, "roll", g.rev), false);
    },
  );
}
for (const phase of ["rent", "request", "due"]) {
  test("Rent owner leaves · " + phase, () => {
    const g = fresh(4, 9, 20);
    Object.assign(g, { rev: 20, round: 19, turn: 3, phase });
    g.players[3].pos = 2;
    g.owners[2] = 1;
    g.owners[1] = 1;
    g.loans[1] = 605;
    g.levels[2] = 2;
    removeSeat(g, 1, "B");
    assert.deepEqual(
      [
        g.phase,
        g.turn,
        g.round,
        g.rev,
        g.humans,
        g.owners[2],
        g.levels[2],
        g.loans[1],
      ],
      ["roll", 0, 20, 21, 3, null, 0, 0],
    );
  });
}
test("Unrelated guest leaves while waiver awaits owner", () => {
  const g = fresh(4, 9, 20);
  Object.assign(g, { rev: 9, turn: 3, phase: "request" });
  g.players[3].pos = 2;
  g.owners[2] = 2;
  removeSeat(g, 1, "B");
  assert.equal(actor(g), 1);
  assert.equal(g.turn, 2);
  assert(move(g, ["A", "C", "D"], 1, "waive", 10));
  assert.equal(g.turn, 0);
});
