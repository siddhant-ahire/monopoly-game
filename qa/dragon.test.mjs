import test from "node:test";
import assert from "node:assert/strict";
import { fresh, move, removeSeat } from "../match.mjs";
import { dragonOwner, netWorth, dragonDeal, dragonTime, dragonDuration, syncDragonClock } from "../data.js";
import { chooseAction } from "../pilot.mjs";
import { reaction } from "../reactions.js";
import { snapshot, transactions } from "../transactions.js";
const act=(g,action,seat=g.turn,rev=g.rev)=>move(g,["A","B","C"],seat,action,rev,()=>0);

test("One dragon, fixed price, full refund and no turn or net worth change",()=>{
  const g=fresh(3,9,null,5000);
  assert.equal(g.dragonPrice,15000);
  assert(!act(g,"buyDragon"));
  g.players[0].cash=15000;
  assert(!act(g,"buyDragon",1));
  const before=snapshot(g);
  assert(act(g,"buyDragon"));
  assert.equal(transactions(before,snapshot(g),g)[0].kind,"buyDragon");
  assert.equal(netWorth(g,0),15000);
  assert.equal(g.players[0].cash,0);
  assert.equal(g.turn,0);
  assert(!act(g,"sellDragon",0,0));
  g.turn=1;
  g.players[1].cash=50000;
  assert(!act(g,"buyDragon"));
  assert(!act(g,"sellDragon"));
  g.turn=0;
  const after=snapshot(g);
  assert(act(g,"sellDragon"));
  assert.equal(transactions(after,snapshot(g),g)[0].kind,"sellDragon");
  assert.equal(g.players[0].cash,15000);
  assert(!act(g,"sellDragon"));
  g.turn=1;
  assert(act(g,"buyDragon"));
  removeSeat(g,0,"A");
  assert.equal(dragonOwner(g),0);
  removeSeat(g,0,"B");
  assert.equal(dragonOwner(g),-1);
});
test("Dragon alone prevents bankruptcy and can cover rent through Auto Pilot",()=>{
  const g=fresh();
  g.players[0].cash=g.dragonPrice;
  g.owners[2]=1;
  assert(act(g,"buyDragon"));
  assert(act(g,"roll"));
  assert(act(g,"pay"));
  assert.equal(g.phase,"rescue");
  assert(!g.players[0].out);
  const debt=g.players[0].cash;
  assert(debt<0);
  assert(act(g,chooseAction(g)[0]));
  assert.equal(g.players[0].cash,g.dragonPrice+debt);
  assert.equal(g.turn,1);
  assert.equal(dragonOwner(g),-1);
});
test("Dragon sale can fund a purchase and does not erase outstanding debt",()=>{
  const g=fresh();
  g.players[0].cash=g.dragonPrice;
  assert(act(g,"buyDragon"));
  assert(act(g,"roll"));
  assert.equal(g.phase,"buy");
  assert(act(g,"sellDragon"));
  assert.equal(g.phase,"buy");
  assert(act(g,"buy"));
  const h=fresh();
  h.phase="rescue";
  Object.assign(h.players[0],{dragon:15000,cash:-16000});
  assert(act(h,"sellDragon"));
  assert(h.players[0].out);
  assert.equal(h.players[0].cash,-1000);
});
test("Emotes distinguish trade partners, spectators, rent and negative balance",()=>{
  assert.equal(reaction("trade",{}),"deal");
  assert.equal(reaction("trade"),"surprise");
  assert.equal(reaction("rent",{from:500,to:0}),"loss");
  assert.equal(reaction("rent",{from:0,to:500}),"rich");
  assert.equal(reaction("chance",{from:10,to:-500}),"panic");
  assert.equal(reaction("rent"),null);
});

test("Dragon breath starts after fifteen seconds and repeats without drifting",async()=>{
  const {breathStrength}=await import("../dragon.js");
  assert.equal(breathStrength(14999),0);
  for(const start of [15000,30000,45000]) {
    assert(breathStrength(start+125)>0);
    assert.equal(breathStrength(start+500),1);
    assert(breathStrength(start+1250)<1);
    assert.equal(breathStrength(start+1650),0);
    assert.equal(breathStrength(start+14999),0);
  }
});

test("Dragon time only adds owned intervals for each player",()=>{
  const g=fresh(2,9,null,5000);
  g.players.forEach(p=>p.cash=20000);
  const [a,b]=g.players;
  const deal=(action,min)=>dragonDeal(g,action,"A","A",min*60000);
  assert(deal("buyDragon",0));
  assert(!deal("buyDragon",5));
  assert(deal("sellDragon",10));
  g.turn=1;
  assert(deal("buyDragon",11));
  assert(deal("sellDragon",14));
  assert.equal(dragonDuration(dragonTime(b,19*60000)),"03:00");
  assert(deal("buyDragon",20));
  const saved=JSON.parse(JSON.stringify(g));
  assert.equal(dragonDuration(dragonTime(saved.players[1],25*60000)),"08:00");
  assert(deal("sellDragon",25));
  assert.equal(dragonDuration(dragonTime(a)),"10:00");
  assert.equal(dragonDuration(dragonTime(b)),"08:00");
  saved.over=true;
  syncDragonClock(saved,25*60000);
  assert.equal(dragonTime(saved.players[1],40*60000),480000);
  saved.over=false;
  syncDragonClock(saved,40*60000);
  assert.equal(dragonDuration(dragonTime(saved.players[1],100*60000)),"01:08:00");
});
