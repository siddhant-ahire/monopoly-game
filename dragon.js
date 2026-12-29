import * as T from "three";

// Screen-facing 3D companion. One mesh group travels between the cage and its rider.
export function makeDragon(stage,{group,ball,box,cyl,mesh}) {
  const jade="#06b891", mint="#67f5b8", scale="#076877", gold="#ffb831", navy="#112c52";
  const cage=group(stage), pet=group(stage);
  const egg=(parent,color,x,y,z,w,h,d)=>{
    const o=ball(parent,color,1,x,y,z);
    o.scale.set(w,h,d);
    return o;
  };
  const wings=[];
  egg(pet,jade,0,-.1,0,.26,.27,.22);
  egg(pet,"#ffda77",0,-.12,.1,.197,.217,.15);
  const head=group(pet,0,.135,.12);
  box(head,jade,.625,.466,.465,0,0,0,.2);
  box(head,mint,.411,.177,.23,0,-.115,.195,.088);
  for(const s of [-1,1]) {
    egg(head,navy,.091*s,-.09,.31,.022,.016,.01);
    egg(head,"white",.145*s,.03,.196,.091,.108,.049);
    egg(head,navy,.145*s,.03,.229,.057,.081,.039);
    ball(head,"white",.021,.145*s-.014,.06,.263);
    cyl(head,gold,.076,.206,s*.204,.263,0,0).rotation.z=-s*.45;
    egg(head,scale,.306*s,.112,-.086,.131,.055,.052).rotation.z=s*.46;
    cyl(head,"white",0,.071,s*.126,-.224,.212,.028);
    egg(pet,jade,.18*s,-.31,.086,.115,.083,.164);
    egg(pet,jade,.238*s,-.082,.151,.069,.139,.085).rotation.z=-s*.37;
    const wing=group(pet,.19*s,-.046,-.12);
    wing.scale.x=s;
    const shape=new T.Shape();
    shape.moveTo(0,0);
    shape.quadraticCurveTo(.18,.38,.63,.42);
    shape.lineTo(.51,.15);
    shape.lineTo(.68,-.034);
    shape.quadraticCurveTo(.47,.03,.39,-.148);
    shape.quadraticCurveTo(.21,-.092,.02,-.22);
    shape.closePath();
    mesh(wing,new T.ExtrudeGeometry(shape,{depth:.037,bevelSize:.014,bevelThickness:.012,bevelSegments:1}),scale,0,0,0);
    for (const [x,y,a,h] of [[.28,.16,-.92,.616],[.21,.032,-1.28,.39]]) {
      const rib=cyl(wing,mint,.025,h,x,y,.06,.012);
      rib.rotation.z=a;
    }
    wings.push(wing);
  }
  for(let i=0;i<7;i++) {
    const r=.115-i*.012;
    ball(pet,jade,r,.11+i*.074,-.22+.014*(i-2)**2,-.21);
  }
  for(const s of [-1,1]) {
    box(cage,navy,1.59,.09,.81,0,s*.505,0,.04);
    box(cage,gold,1.61,.033,.84,0,s*.469,0,.016);
    for(const x of [-.72,-.43,.43,.72]) {
      cyl(cage,navy,.033,.96,x,0,s*.36);
      ball(cage,gold,.052,x,.523,s*.36);
    }
  }
  box(cage,gold,.2,.16,.09,0,-.403,.43,.025);
  ball(cage,navy,.036,0,-.386,.471);
  cage.rotation.x=.15;
  for(const node of [pet,cage]) node.traverse(o=>{o.castShadow=o.receiveShadow=false;});
  const dst=new T.Vector3();
  let rider, started, home=true;
  function perch() {
    const {position,scale}=rider.root;
    const size=Math.max(.44,scale.x*.69);
    const upper=position.y>5.4;
    const side=position.x>0 ? -1 : 1;
    const x=T.MathUtils.clamp(position.x+(upper ? side*.65 : 0),-5.8,5.8);
    const y=Math.min(6.4,position.y+(rider.hatHeight+.06)*scale.x+.52*size);
    return {x,y,size};
  }
  function sync(players,walkers,boardScale) {
    const i=players.findIndex(p=>p.dragon);
    const next=walkers[i];
    pet.visible=cage.visible=!!players.length;
    cage.scale.setScalar(.76*boardScale);
    cage.position.set(-.66*boardScale,-3.22*boardScale,4);
    if (!players.length) return;
    if (next!==rider) {
      rider=next;
      delete pet.userData.origin;
      started=performance.now();
    }
    home=!rider;
  }
  function tick(now,reduced) {
    if (!pet.visible) return;
    const t=reduced ? 0 : now*.005;
    const bob=Math.sin(t);
    const travel=reduced || started==null ? 1 : Math.min(1,Math.max(0,(now-started)/640));
    const progress=travel*travel*(3-2*travel);
    let size=cage.scale.x*.77;
    dst.copy(cage.position);
    if (!home) {
      const perchPoint=perch();
      size=perchPoint.size;
      dst.set(perchPoint.x,perchPoint.y+.047*bob,rider.root.position.z+.5);
    } else {
      dst.y+=.025*bob;
    }
    if (travel<1) {
      if (!pet.userData.origin) pet.userData.origin=pet.position.clone();
      pet.position.lerpVectors(pet.userData.origin,dst,progress);
      pet.position.y+=.47*Math.sin(Math.PI*progress);
    } else {
      pet.position.copy(dst);
      delete pet.userData.origin;
    }
    pet.scale.setScalar(size);
    head.rotation.z=.08*Math.sin(.73*t);
    pet.rotation.y=.21*Math.sin(t*.64);
    wings.forEach((wing,i)=>{
      const side=i ? 1 : -1;
      wing.rotation.z=side*(home ? -.18 : Math.sin(t*3.7)*.44);
      wing.rotation.y=side*(home ? .74 : .26+.28*Math.cos(t*3.7));
    });
  }
  return {sync,tick,perch:()=>rider && perch()};
}
