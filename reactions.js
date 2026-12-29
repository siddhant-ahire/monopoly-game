import { Vector3, Quaternion } from "three";
import { stridePose } from "./figure.js";

// Both participants and spectators react to the same confirmed transaction.
export function reaction(kind, row) {
  if (!row) return kind === "trade" || kind === "swap" ? "surprise" : null;
  if (kind==="trade") return "deal";
  if (kind==="swap") return "surprise";
  if (kind==="buyDragon") return "dragon";
  if (kind==="sellDragon") return "farewell";
  if (kind==="buy") return "proud";
  if (kind==="upgrade" || kind==="freeUpgrade") return "level";
  if (kind==="repay" || kind==="mortgage") return "relief";
  if (row.to<row.from) return row.to<0 ? "panic" : "loss";
  return kind==="rent" ? "rich" : "cheer";
}

const tau = Math.PI * 2;
const clamp = x => Math.min(1, Math.max(0,x));
function smooth(x) {
  const t = clamp(x);
  return t*t*(3-2*t);
}
const down = new Vector3(0,-1,0);

// Solve the elbow in torso space. The two hands share the same contact
// point during a handshake regardless of the players' original board scale.
function reach({sign,arm,elbow,hand,forearm}, x,y,z, mix) {
  if (!mix) return;
  const target = new Vector3(x,y,z).sub(arm.position);
  const length = target.length();
  const axis = target.clone().normalize();
  const bend = new Vector3(sign*.45,-1,.06);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const radius = Math.max(.149,length*.51);
  const hinge = target.clone().multiplyScalar(.5)
    .addScaledVector(bend, Math.sqrt(radius*radius-length*length*.25));
  const upper = new Quaternion().setFromUnitVectors(down,hinge.clone().normalize());
  const lower = new Quaternion().setFromUnitVectors(down,target.sub(hinge).normalize());
  arm.quaternion.slerp(upper,mix);
  elbow.quaternion.slerp(upper.invert().multiply(lower),mix);
  elbow.position.y = -.105-(radius-.105)*mix;
  const span = .046+(radius-.046)*mix;
  forearm.position.y = -span/2;
  forearm.scale.y = span/.046;
  hand.position.y = -span;
}

// Only the render pass sees these transforms. Never write the temporary
// meeting positions back into the game, the walking path or a saved match.
function remember(w) {
  const nodes = [w.root,w.body,w.head,w.mouth,...w.tears];
  for(const {arm,leg,elbow,hand,forearm} of w.limbs)
    nodes.push(arm,leg,elbow,hand,forearm);
  const saved = nodes.map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone(),o.visible]);
  return ()=>{
    for(const [o,pos,q,scale,visible] of saved) {
      o.position.copy(pos);
      o.quaternion.copy(q);
      o.scale.copy(scale);
      o.visible=visible;
    }
  };
}

function perform(w, mood, u, side) {
  const {body,head,limbs,mouth,tears} = w;
  const a = smooth(u/.19)*smooth((1-u)/.2);
  const beat = Math.sin(3*tau*u), bounce = Math.abs(beat);
  if(mood==="deal") {
    const yaw = .64*side;
    body.rotation.y=yaw;
    head.rotation.x=.13*beat*a;
    head.rotation.y=.22*side*a;
    const hand=limbs.find(l=>l.sign===side);
    const x=side*.337, z=.04+side*.012;
    reach(hand,x*Math.cos(yaw)-z*Math.sin(yaw),.055+.043*beat,
      z*Math.cos(yaw)+x*Math.sin(yaw),a);
    return;
  }
  if(mood==="loss" || mood==="panic") {
    // Sit down, legs forward, with alternating swipes across the cheeks.
    const sit = smooth((u-.08)/.23)*smooth((1-u)/.22);
    body.position.y-=.174*sit;
    body.rotation.z=.048*beat*sit;
    head.rotation.x=(.18+.065*Math.sin(6*tau*u))*sit;
    mouth.rotation.z = a>.35 ? 0 : Math.PI;
    mouth.position.y-=.044*a;
    for(const [i,limb] of limbs.entries()) {
      const s=limb.sign, wipe=(1+s*beat)*.5;
      limb.leg.rotation.x=-1.45*sit;
      limb.leg.rotation.y=.2*s*sit;
      limb.arm.rotation.z+=s*(mood==="panic" ? 2.2 : .85)*(a-sit);
      reach(limb,s*(.09+.065*wipe),.21+.083*wipe,.24,sit);
      const drop=tears[i];
      drop.visible=sit>.45;
      drop.position.y=-.032-((u*3+i*.5)%1)*.13;
      drop.position.z=.25;
    }
    return;
  }
  if(mood==="rich" || mood==="cheer") {
    const dance = mood==="rich";
    body.position.x = dance ? .083*beat*a : 0;
    body.position.y += (dance ? .07 : .18)*bounce*a;
    body.rotation.z=.2*beat*a;
    body.rotation.y=(dance ? .45 : .18)*Math.sin(2*tau*u)*a;
    head.rotation.z=-.36*beat*a;
    for (const {arm,leg,sign} of limbs) {
      const kick = Math.max(0,sign*beat)*a;
      arm.rotation.z+=sign*(1.65+sign*.88*beat)*a;
      arm.rotation.x=sign*.54*beat*a;
      leg.rotation.x=-kick*(dance ? 1.12 : .46);
      leg.rotation.z=sign*kick*.46;
    }
    return;
  }
  if(mood==="surprise") {
    body.position.y+=.1*a*bounce;
    head.rotation.x=-.15*a;
    for (const l of limbs) reach(l,l.sign*(.048+.075*bounce),.122,.215,a);
  } else if(mood==="farewell" || mood==="dragon") {
    head.rotation.x=(mood==="dragon" ? -.42 : .09*beat)*a;
    limbs[1].arm.rotation.z+=(2.22+.48*beat)*a;
    body.rotation.z=-.11*a;
  } else if(mood==="level") {
    body.position.y+=.22*bounce*a;
    body.rotation.y=tau*smooth(u);
    limbs[1].arm.rotation.z+=2.6*a;
    limbs[0].leg.rotation.x=-.64*bounce*a;
  } else if(mood==="proud") {
    head.rotation.x=-.21*a;
    body.rotation.y=.39*beat*a;
    for(const l of limbs) reach(l,l.sign*.14,-.018,.08,a);
  } else {
    body.position.y+=.036*a;
    head.rotation.x=.23*beat*a;
    reach(limbs[0],-.05,.075,.153,a);
  }
}

export function reactions(board,walkers,tags) {
  let active;
  function clear() {
    if (!active) return;
    for(const {i} of active.actors) delete tags[i].dataset.reaction;
    delete board.dataset.performance;
    active=null;
  }
  function play(kind,rows) {
    clear();
    const actors=[];
    walkers.forEach((w,i)=>{
      const index=rows.findIndex(r=>r.i===i);
      const mood=reaction(kind,rows[index]);
      if(!mood || !w.root.visible) return;
      actors.push({w,i,mood,index,body:w.body});
      tags[i].dataset.reaction=mood;
    });
    const pair=actors.filter(a=>a.index>=0).sort((a,b)=>a.w.root.position.x-b.w.root.position.x);
    if(pair.length===2) {
      pair[0].side=1;
      pair[1].side=-1;
    }
    active={actors,start:performance.now(),kind,duration:pair.length===2?3050:2100};
  }
  function frame(now,reduced) {
    if(!active) return;
    const {actors,start,duration,kind}=active;
    const t=clamp((now-start)/duration);
    if(t===1 || reduced || actors.some(a=>a.w.body!==a.body || !a.w.root.visible)) {
      clear();
      return;
    }
    const restore=[];
    for(const {w,mood,side,index} of actors) {
      const {root,body}=w;
      restore.push(remember(w));
      if(index<0) {
        perform(w,"surprise",t,0);
        continue;
      }
      const paired=!!side;
      const travel=paired ? .265 : .17;
      const approach=clamp(Math.min(t,1-t)/travel);
      const blend=smooth(approach);
      const out=t>.5;
      const shake=mood==="deal" && paired;
      const scale=paired ? 2.95 : 2.25;
      const dx=paired ? -side*scale*(shake ? .375 : .56)-root.position.x : -root.position.x*.22;
      const dy=paired ? -.24-root.position.y : -root.position.y*.22;
      root.position.x+=dx*blend;
      root.position.y+=dy*blend;
      root.position.z+=3*blend;
      root.scale.setScalar(root.scale.x+(scale-root.scale.x)*blend);
      if(paired) board.dataset.performance=kind;
      if(approach<1 && paired) {
        const heading=Math.atan2(out?-dx:dx,out?-dy:dy);
        const target=shake ? side*.64 : 0;
        body.rotation.y=heading*smooth(approach*5)+(target-heading)*smooth((approach-.79)/.21);
        stridePose(w,approach*tau*3);
      } else {
        perform(w,shake ? "deal" : mood==="deal" ? "cheer" : mood,clamp((t-travel)/(1-2*travel)),side);
      }
    }
    return ()=>{for(const undo of restore) undo();};
  }
  // A quick second roll may arrive while the two actors are still walking back.
  // Let them reach their tiles before showing the next throw.
  async function beforeMove() {
    if (!active) return;
    const remaining = active.start + active.duration - performance.now();
    if (remaining>0 && (active.kind==="trade" || active.kind==="rent"))
      await new Promise(resolve=>setTimeout(resolve,remaining));
    clear();
  }
  return {play,frame,clear,beforeMove};
}
