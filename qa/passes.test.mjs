import test from "node:test";
import assert from "node:assert/strict";
import { fresh, actor, move, removeSeat } from "../match.mjs";
import { funding, passesFor, rentFor } from "../data.js";

const names = ["Amy", "Bea", "Cam"];
function play(g, action, assets, ok = true, who = actor(g)) {
  const before = structuredClone(g);
  assert.equal(
    move(g, names, who, action, g.rev, () => 0, assets),
    ok,
    action,
  );
  if (!ok) assert.deepEqual(g, before);
}
const offer = {
  to: 1,
  give: { cash: 0, cards: [], passes: 5 },
  take: { cash: 400, cards: [] },
};
function short() {
  const g = fresh(3);
  g.players[0].cash = 200;
  g.owners[2] = g.owners[6] = 0;
  play(g, "roll");
  assert.equal(g.phase, "upgrade");
  assert.equal(funding(g).gap, 400);
  return g;
}
for (const method of ["sell", "mortgage", "offer"]) {
  test("Short upgrade funded by " + method + " keeps the target", () => {
    const g = short();
    play(g, "upgrade", [], false);
    play(g, "sell", [2], false);
    play(g, "mortgage", [2], false);
    play(g, "offer", { ...offer, give: { cards: [2], cash: 0 } }, false);
    if (method === "offer") {
      play(g, method, offer);
      play(g, "reject");
      assert.equal(passesFor(g, 1, 0), 0);
      play(g, method, offer);
      play(g, "accept");
      assert.equal(passesFor(g, 1, 0), 5);
    } else play(g, method, [6]);
    assert.equal(g.phase, "upgrade");
    const cash = g.players[0].cash;
    play(g, "upgrade");
    assert.equal(g.players[0].cash, cash - 600);
    assert.equal(g.levels[2], 1);
    assert.equal(g.turn, 1);
  });
}
test("Passes for a card, issuer-specific, optional and usable after refusal", () => {
  const g = fresh(3);
  g.owners[2] = g.owners[6] = 0;
  g.owners[10] = 1;
  for (const passes of [-1, 1.5, null, "5", 2 ** 53])
    play(g, "offer", { ...offer, give: { ...offer.give, passes } }, false);
  play(g, "offer", { ...offer, take: { cash: 0, cards: [10], passes: 2 } });
  play(g, "accept");
  assert.equal(g.owners[10], 0);
  assert.equal(passesFor(g, 0, 1), 2);
  const visit = (n) => {
    g.players[1].pos = n - 2;
    g.turn = 1;
    play(g, "roll");
    assert.equal(g.phase, "rent");
  };
  visit(2);
  play(g, "pay");
  assert.equal(passesFor(g, 1, 0), 5);
  assert.equal(g.players[1].cash, 15000 - rentFor(g, 2));
  g.owners[6] = 2;
  visit(6);
  play(g, "usePass", [], false);
  play(g, "ask");
  play(g, "waive");
  g.owners[6] = 0;
  const balances = g.players.map((p) => p.cash);
  for (let left = 4; left >= 0; left--) {
    visit(left % 2 ? 6 : 10);
    play(g, "ask");
    play(g, "decline");
    play(g, "usePass", [], false, 0);
    play(g, "usePass");
    assert.equal(passesFor(g, 1, 0), left);
    assert.deepEqual(
      g.players.map((p) => p.cash),
      balances,
    );
  }
  visit(2);
  play(g, "usePass", [], false);
});
test("Trade cancellation on departure restores upgrade and passes follow seats", () => {
  const g = short();
  g.players[2].passes = [4, 5, 0];
  play(g, "offer", offer);
  removeSeat(g, 1, "Bea");
  assert.equal(g.phase, "upgrade");
  assert.deepEqual(g.players[1].passes, [4, 0]);
});
test("Partial funding stacks promises and a completed set avoids the upgrade charge", () => {
  const g = short();
  g.owners[1] = 1;
  play(g, "offer", { ...offer, take: { cash: 100, cards: [] } });
  play(g, "accept");
  assert.equal(g.phase, "upgrade");
  play(g, "upgrade", [], false);
  play(g, "offer", { ...offer, take: { cash: 300, cards: [1] } });
  play(g, "accept");
  assert.equal(passesFor(g, 1, 0), 10);
  assert.equal(g.players[0].cash, 600);
  assert.equal(g.levels[2], 0);
  assert.equal(g.turn, 1);
  assert.equal(rentFor(g, 2), 1920);
});

test("A mortgage never consumes a pass, a bonus roll survives redemption", () => {
  const g = fresh();
  g.players[0].passes = [0, 2];
  g.owners[2] = g.owners[12] = 1;
  g.loans[2] = 660;
  play(g, "roll");
  assert.equal(passesFor(g, 0, 1), 2);
  g.turn = 0;
  g.players[0].pos = 0;
  assert(move(g, names, 0, "roll", g.rev, () => 5));
  play(g, "usePass");
  assert.equal(g.turn, 0);
  assert.equal(g.phase, "roll");
  assert.equal(passesFor(g, 0, 1), 1);
});