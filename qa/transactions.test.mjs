import { cashNotes } from "../effects.js";
import test from "node:test";
import assert from "node:assert/strict";
import { snapshot, transactions } from "../transactions.js";
import { fresh, move, actor } from "../match.mjs";
function act(g, action, assets = []) {
  const before = snapshot(g);
  assert(move(g, ["A", "B"], actor(g), action, g.rev, () => 0, assets));
  const after = snapshot(g);
  assert.deepEqual(transactions(after, after, g), []);
  return transactions(before, after, g);
}
test("Receipt · split passing Start and Lucky Draw instead of netting the charge", () => {
  const g = fresh();
  g.players[0].pos = 31;
  // Roll four to cross Start and land on Lucky Draw.
  const before = snapshot(g);
  assert(move(g, ["A", "B"], 0, "roll", 0, (max) => (max === 6 ? 1 : 0)));
  const events = transactions(before, snapshot(g), g);
  assert.deepEqual(
    events.map((e) => [e.kind, e.rows[0].from, e.rows[0].to]),
    [
      ["start", 15000, 17000],
      ["chance", 17000, 16700],
    ],
  );
  assert.deepEqual(act(g, "continue"), []);
});
test("Receipt · rent shows payer and owner, waiver does not move money", () => {
  const g = fresh();
  g.owners[2] = 1;
  assert.deepEqual(act(g, "roll"), []);
  assert.deepEqual(act(g, "ask"), []);
  const waived = structuredClone(g);
  assert.deepEqual(act(waived, "waive"), []);
  assert.deepEqual(act(g, "decline"), []);
  assert.deepEqual(act(g, "pay"), [
    {
      kind: "rent",
      assets: [2],
      rows: [
        { i: 0, from: 15000, to: 14760 },
        { i: 1, from: 15000, to: 15240 },
      ],
    },
  ]);
});
test("Receipt · mortgage, repayment, upgrade and police fine", () => {
  const g = fresh();
  g.owners[2] = 0;
  assert.equal(act(g, "mortgage", [2])[0].kind, "mortgage");
  assert.equal(act(g, "repay", [2])[0].kind, "repay");
  act(g, "roll");
  assert.equal(act(g, "upgrade")[0].kind, "upgrade");
  g.players[1].pos = 22;
  assert.equal(act(g, "roll")[0].kind, "police");
});
test("Receipt · Mystery Box then acknowledgement does not replay cash on elimination", () => {
  const g = fresh();
  g.players[0] = { pos: 7, cash: 100 };
  const before = snapshot(g);
  assert(move(g, ["A", "B"], 0, "roll", 0, () => 1));
  const [receipt] = transactions(before, snapshot(g), g);
  assert.equal(receipt.kind, "chest");
  assert.equal(receipt.rows[0].to, -600);
  assert.deepEqual(act(g, "continue"), []);
});
test("Receipt · no invented purchase on load, seat change or missed revisions", () => {
  const g = fresh(),
    before = snapshot(g);
  assert.deepEqual(transactions(null, before, g), []);
  g.rev = 3;
  g.players[0].cash = 500;
  g.owners[1] = 0;
  assert.deepEqual(transactions(before, snapshot(g), g), []);
  g.players.pop();
  g.rev = 1;
  assert.deepEqual(transactions(before, snapshot(g), g), []);
});

test("Sound · money in rises, money out falls, no cash means silence", () => {
  const rows = [
    { i: 1, from: 500, to: 0 },
    { i: 0, from: 0, to: 500 },
  ];
  for (const kind of ["rent", "trade", "chance", "chest"]) {
    const incoming = cashNotes(kind, rows, 0);
    const outgoing = cashNotes(kind, rows, 1);
    assert(incoming.at(-1) > incoming[0]);
    assert(outgoing.at(-1) < outgoing[0]);
    assert.deepEqual(cashNotes(kind, rows), outgoing);
    assert.deepEqual(cashNotes(kind, rows, 2), []);
  }
  assert.deepEqual(cashNotes("trade", [{ i: 1, from: 40, to: 40 }], 1), []);
  for (const kind of ["start", "sell", "mortgage"]) {
    const notes = cashNotes(kind, rows, 0);
    assert(notes.every((n, i) => !i || n > notes[i - 1]));
  }
  for (const kind of ["buy", "upgrade", "police", "repay"]) {
    const notes = cashNotes(kind, rows, 1);
    assert(notes.every((n, i) => !i || n < notes[i - 1]));
  }
});
