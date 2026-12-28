import test from "node:test";
import assert from "node:assert/strict";
import { fresh, move, removeSeat } from "../match.mjs";
import { luckyRound, luckyRoll, advanceLucky } from "../data.js";
import { syncPilot } from "../pilot.mjs";

function wave(draw, scores, size = 9) {
  let count = 0;
  const next = advanceLucky(draw, size, draw.due, () => scores[count++] - 1);
  assert.equal(count, scores.length);
  assert.equal(next.phase, "reveal");
  return advanceLucky(next, size, next.due);
}

test("11 vs 11 rerolls for places 1 and 2 only, even if both then score below 8", () => {
  const draw = luckyRound([[0,1,2,3]], 100);
  assert(luckyRoll(draw, 0, 9, 200, (() => {let v=5; return () => v--;})()));
  assert(!luckyRoll(draw, 0, 9, 201));
  assert(!luckyRoll(draw, 5, 9, 201));
  assert.equal(draw.due, 60100);
  assert.equal(advanceLucky(draw, 9, 60099).phase, "roll");
  const tie = wave(draw, [5,6,4,4,2,3]);
  assert.deepEqual(tie.groups, [[0,1],[2],[3]]);
  assert.equal(tie.due - draw.due, 60000);
  assert(!luckyRoll(tie, 2, 9, draw.due + 100));
  const tieAgain = wave(tie, [1,2,2,1]);
  assert.deepEqual(tieAgain.groups, tie.groups);
  const result = wave(tieAgain, [1,2,3,4]);
  assert.equal(result.phase, "result");
  assert.deepEqual(result.history, [[11,3],[11,3],[],[]]);
  assert.deepEqual(result.groups.flat(), [1,0,2,3]);
  assert.equal(advanceLucky(result, 9, result.due), null);
});

test("10 players on a small board resolve multiple and nested ties independently", () => {
  const draw = luckyRound([Array.from({length:10}, (_,i)=>i)], 0);
  const tie = wave(draw, [6,6,6,5,5,4,3,2,1,1], 4);
  const next = wave(tie, [1,2,2,5,6,6,5], 4);
  assert.deepEqual(next.groups, [[1,2],[0],[4],[3],[5],[6],[7],[8],[9]]);
  assert.deepEqual(wave(next, [1,2], 4).groups.flat(), [2,1,0,4,3,5,6,7,8,9]);
});

test("Pilot and game decisions wait for the opening", () => {
  const r = {game:fresh(), users:["A","B"], capacity:2, streams:[null,true],
    opening:luckyRound([[0,1]],0), ready:true, absent:[]};
  syncPilot(r, 0);
  assert(!r.ready && !r.pilot);
});

test("Turn order determines bonus, eliminated seats, quick round wrap and removal", () => {
  const g = fresh(4,9,20), users = ["A","B","C","D"];
  Object.assign(g, { order:[2,0,3,1], turn:2, rev:1, phase:"buy", bonus:true });
  assert(move(g,users,2,"skip",g.rev));
  assert.equal(g.turn,2);
  assert(move(g,users,2,"roll",g.rev,()=>0));
  assert(move(g,users,2,"skip",g.rev));
  assert.equal(g.turn,0);
  assert.equal(g.round,1);
  g.players[3].out=true;
  g.phase="buy";
  assert(move(g,users,0,"skip",g.rev));
  assert.equal(g.turn,1);
  removeSeat(g,1,"B");
  assert.deepEqual(g.order,[1,0,2]);
  assert.equal(g.turn,1);
  assert.equal(g.round,2);
  g.round=20;
  g.phase="buy";
  assert(move(g,["A","C","D"],1,"skip",g.rev));
  assert(!g.over);
  g.phase="buy";
  assert(move(g,["A","C","D"],0,"skip",g.rev));
  assert(g.over);
});
