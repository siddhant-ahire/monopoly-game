import test from "node:test";
import assert from "node:assert/strict";
import {Group,Vector3} from "three";
import {reactions} from "../reactions.js";

function rig(x) {
  const add = parent=>{
    const node=new Group();
    parent.add(node);
    return node;
  };
  const root=new Group();
  root.position.set(x,5,0);
  root.scale.setScalar(.46);
  const body=add(root),head=add(body),mouth=add(head);
  body.position.y=-.09;
  const tears=[add(head),add(head)];
  for(const drop of tears) drop.visible=false;
  const limbs=[-1,1].map(sign=>{
    const arm=add(body),elbow=add(arm);
    arm.position.set(.165*sign,.12,0);
    return {sign,arm,elbow,hand:add(elbow),forearm:add(elbow),leg:add(body)};
  });
  return {root,body,head,mouth,tears,limbs,gait:0};
}
function pose(w) {
  w.root.updateMatrixWorld();
  const result=[];
  w.root.traverse(n=>result.push([...n.matrixWorld.elements,n.visible]));
  return result;
}
const rows=[{i:0,from:400,to:200},{i:1,from:800,to:1000}];
test("A deal brings both hands into contact and restores every joint and board position",()=>{
  const walkers=[rig(-4),rig(5),rig(2)];
  const tags=walkers.map(()=>({dataset:{}}));
  const action=reactions({dataset:{}},walkers,tags);
  const idle=walkers.map(pose);
  action.play("trade",rows);
  const now=performance.now();
  for(const ms of [1200,1450,1660,1880]) {
    const restore=action.frame(now+ms,false);
    const hands=[0,1].map(i=>walkers[i].limbs[1-i].hand.getWorldPosition(new Vector3()));
    const distance=hands[0].distanceTo(hands[1]);
    assert(distance>.15 && distance<.337);
    assert.notDeepEqual(pose(walkers[2]),idle[2]);
    restore();
    assert.deepEqual(walkers.map(pose),idle);
  }
  action.frame(now+3100,false);
  assert(tags.every(t=>!t.dataset.reaction));
});
test("Rent triggers a seated crying pose and a dancing kick, with reduced motion respected",()=>{
  const walkers=[rig(-5),rig(5)];
  const action=reactions({dataset:{}},walkers,walkers.map(()=>({dataset:{}})));
  const idle=walkers.map(pose);
  action.play("rent",rows);
  const restore=action.frame(performance.now()+1420,false);
  assert(walkers[0].tears.every(t=>t.visible));
  assert(walkers[0].limbs.every(l=>l.leg.rotation.x< -1));
  assert(walkers[1].limbs.some(l=>l.leg.rotation.x<-.3));
  restore();
  assert.deepEqual(walkers.map(pose),idle);
  action.play("rent",rows);
  assert.equal(action.frame(performance.now()+1400,true),undefined);
  assert.deepEqual(walkers.map(pose),idle);
});
