import test from "node:test";
import assert from "node:assert/strict";
import { fresh } from "../match.mjs";
import { syncPilot, tickPilot, playMove, canRemove, votePilot, ballotState } from "../pilot.mjs";

function room() {
  const r = {
    streams: [true, true, true],
    capacity: 3,
    users: ["Host", "B", "C"],
    absent: [],
    game: fresh(3),
  };
  syncPilot(r, 0);
  r.game.turn = 1;
  r.streams[1] = null;
  syncPilot(r, 0);
  return r;
}
function step(r, dice = 0) {
  const now = r.pilot.due;
  assert(tickPilot(r, now, () => dice));
  syncPilot(r, now);
}
test("15s grace survives unrelated events, double six runs once, reconnect stops automation", () => {
  const r = room(),
    g = r.game;
  assert.equal(r.pilot.due, 15000);
  syncPilot(r, 10000);
  assert(!tickPilot(r, 14999));
  assert(tickPilot(r, 15000, () => 5));
  assert(!tickPilot(r, 15000));
  syncPilot(r, 15000);
  assert.equal(g.phase, "buy");
  assert(r.pilot.running);
  step(r);
  assert.equal(g.owners[12], 1);
  assert.equal(g.turn, 1);
  assert.equal(r.absent[1].rounds, 0);
  r.streams[1] = true;
  syncPilot(r, 17000);
  assert(!tickPilot(r, 80000));
  assert.equal(g.rev, 2);
  assert.equal(r.absent[1], null);
});
test("No automated actions with an empty room or incomplete lobby", () => {
  const r = room();
  r.streams.fill(null);
  syncPilot(r);
  assert.equal(r.pilot, null);
  r.capacity = 4;
  r.streams[0] = true;
  syncPilot(r);
  assert(!r.ready);
  assert.equal(r.pilot, null);
});
test("Rent is fully paid before borrowing and selling, including payoff", () => {
  const r = room(),
    g = r.game;
  g.players[1].cash = 0;
  g.owners[1] = 1;
  g.owners[2] = 0;
  g.levels[2] = 2;
  step(r);
  step(r);
  assert.equal(g.players[0].cash, 15960);
  assert.equal(g.phase, "rescue");
  step(r);
  assert.equal(g.loans[1], 605);
  assert.equal(g.players[1].cash, -410);
  step(r);
  assert.equal(g.owners[1], null);
  assert.equal(g.players[1].cash, 85);
  assert.equal(g.turn, 2);
  assert.equal(r.absent[1].rounds, 1);
});
test("An offline owner cannot waive rent or spend their next turn's grace", () => {
  const r = room(),
    g = r.game;
  g.turn = 0;
  g.players[0].pos = 2;
  g.owners[2] = 1;
  g.phase = "request";
  g.rev = 1;
  syncPilot(r, 0);
  step(r);
  assert.equal(g.phase, "due");
  assert(!r.pilot);
  assert(playMove(r, 0, "pay", g.rev));
  syncPilot(r, 16000);
  assert.equal(r.pilot.due, 31000);
  assert.equal(r.absent[1].rounds, 0);
});
test("No offline trades, cancel pending rescue offer without transfers", () => {
  const r = room(),
    g = r.game;
  g.turn = 0;
  g.players[0].cash = -200;
  g.phase = "rescue";
  g.owners[1] = 0;
  const d = {
    to: 1,
    give: { cash: 0, cards: [1] },
    take: { cash: 500, cards: [] },
  };
  assert(!playMove(r, 0, "offer", 0, d));
  r.streams[1] = true;
  syncPilot(r);
  assert(playMove(r, 0, "offer", 0, d));
  r.streams[1] = null;
  syncPilot(r);
  assert.equal(g.phase, "trade");
  assert(!playMove(r, 1, "accept", g.rev));
  step(r);
  assert.equal(g.phase, "rescue");
  assert.equal(g.owners[1], 0);
  assert.equal(g.players[0].cash, -200);
});
test("Host removal eligibility requires five consecutive completed turns", () => {
  const r = room(),
    g = r.game;
  for (let j = 0; j < 5; j++) {
    g.turn = 1;
    g.round = j + 1;
    g.phase = "card";
    syncPilot(r, 0);
    assert(!canRemove(r, 1));
    step(r);
  }
  assert(canRemove(r, 1));
  assert(!canRemove(r, 0));
  r.streams[1] = true;
  syncPilot(r);
  assert(!canRemove(r, 1));
  r.streams[1] = null;
  syncPilot(r);
  assert.equal(r.absent[1].rounds, 0);
});
for (const [phase, cash, expected] of [
  ["buy", 2200, 1],
  ["buy", 2199, null],
  ["upgrade", 1600, 1],
  ["upgrade", 1599, 0],
]) {
  test(phase + " reserves cash at " + cash, () => {
    const r = room(),
      g = r.game;
    g.players[1] = { pos: 2, cash };
    g.phase = phase;
    if (phase === "upgrade") g.owners[2] = 1;
    step(r);
    assert.equal(phase === "upgrade" ? g.levels[2] : g.owners[2], expected);
  });
}

test("Auto Pilot uses a single die on 6×6 and keeps a six after buying", () => {
  const r = room();
  r.game = fresh(3, 6);
  r.game.turn = 1;
  syncPilot(r, 0);
  step(r, 5);
  assert.deepEqual(r.game.motion.dice, [6]);
  assert.equal(r.game.players[1].pos, 6);
  assert.equal(r.game.phase, "buy");
  step(r);
  assert.equal(r.game.owners[6], 1);
  assert.equal(r.game.turn, 1);
  assert.equal(r.game.bonus, true);
  step(r, 0);
  assert.deepEqual(r.game.motion.dice, [1]);
  assert.equal(r.game.players[1].pos, 7);
});

function cast(r, who, enable = true) {
  return votePilot(r, who, {
    user: "B", vote: true, enable, version: r.voteVersion, rev: r.game.rev,
  });
}

test("No online timeout, immediate play after unanimity, restore votes survive bot moves", () => {
  const r = room();
  r.streams[1] = true;
  syncPilot(r, 0);
  assert(!tickPilot(r, 999999));
  assert(cast(r, 0));
  assert(!cast(r, 1));
  assert(!r.pilot);
  assert(cast(r, 2));
  syncPilot(r, 100);
  assert(!playMove(r, 1, "roll", 0));
  assert(cast(r, 0, false));
  r.streams[1] = null;
  syncPilot(r, 100);
  r.streams[1] = true;
  syncPilot(r, 100);
  assert.equal(r.pilot.due, 100);
  assert(tickPilot(r, 100, () => 0));
  syncPilot(r, 100);
  assert.equal(r.pilot.due, 1900);
  assert.equal(r.game.phase, "buy");
  assert.deepEqual(ballotState(r)[1].votes, ["Host"]);
  assert(!playMove(r, 1, "buy", r.game.rev));
  assert(cast(r, 2, false));
  syncPilot(r, 101);
  assert(!tickPilot(r, 30000));
  assert(playMove(r, 1, "buy", r.game.rev));
});

test("Voted bots start later turns immediately while offline humans still get 15 seconds", () => {
  const r = room();
  r.streams[1] = true;
  syncPilot(r, 0);
  assert(cast(r, 0) && cast(r, 2));
  syncPilot(r, 0);
  step(r);
  step(r);
  assert.equal(r.game.turn, 2);
  r.streams[2] = null;
  syncPilot(r, 2000);
  assert.equal(r.pilot.due, 17000);
  r.game.round++;
  r.game.turn = 1;
  syncPilot(r, 25000);
  assert.equal(r.pilot.due, 25000);
  assert(tickPilot(r, 25000, () => 0));
});

test("Acting clears pending votes, eliminated players do not vote", () => {
  const r = room();
  r.streams[1] = true;
  syncPilot(r);
  assert(cast(r, 0));
  assert(playMove(r, 1, "roll", 0, undefined, () => 0));
  syncPilot(r);
  assert.deepEqual(ballotState(r)[1].votes, []);
  r.game.players[2].out = true;
  syncPilot(r);
  assert(!cast(r, 2));
  assert(cast(r, 0));
  syncPilot(r);
  assert(r.pilot);
});
