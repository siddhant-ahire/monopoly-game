import { colors, defaultLook } from "./character.js";
const white = "#ffffff", ink = "#231d35", gold = "#ffb614";
const sides = [-1,1];

// In local coordinates the shoes touch y=-.416 and the face looks along +Z.
export function figure({group,box,ball,cyl,ring}, root, team, seat, custom) {
  const look = custom || {...defaultLook, skin:seat%4, hat:1};
  const tint = key => colors[key][look[key]];
  const skin = tint("skin"), hair = tint("hairColor"), jacket = custom ? tint("jacket") : team;
  const pants = tint("pants"), trim = look.jacket === 7 ? ink : white;
  const body = group(root,0,-.09,0);
  const head = group(body,0,.32,0);
  ball(root,team,1,0,-.416,-.09).scale.set(.31,.075,.15);
  box(head,skin,.38,.36,.35,0,0,.018,.14);
  const oval = (color,x,y,z,w,h,d) => {
    const part = ball(head,color,1,x,y,z);
    part.scale.set(w,h,d);
    return part;
  };
  for (const s of sides) {
    ball(head,skin,.052,s*.18,-.02,.02);
    const x = s*.083;
    if (look.eyes===2 || (look.eyes===1 && s===1))
      ring(head,ink,.026,.009,x,-.005,.192,Math.PI);
    else {
      oval(ink,x,0,.19,.025,.038,.023);
      ball(head,white,.008,x+.006,.013,.211);
    }
    if (look.eyes===3) box(head,hair,.075,.015,.016,x,.046,.197,.007).rotation.z = s*.32;
    if (look.glasses===2) box(head,ink,.145,.09,.045,x,0,.218,.022);
    if (look.glasses===1 || look.glasses===3)
      ring(head,look.glasses===3?gold:ink,.066,.011,x,0,.218);
    if (look.glasses) box(head,ink,.014,.016,.22,s*.164,0,.092);
  }
  if (look.glasses) box(head,ink,.05,.012,.014,0,.006,.219);
  const mouth = ring(head,ink,.04,.009,0,-.06,.195,Math.PI);
  mouth.rotation.z = Math.PI;
  const tears = sides.map(s=>{
    const drop = oval("#46cfff",s*.102,-.04,.222,.018,.034,.016);
    drop.visible=false;
    return drop;
  });
  if (look.beard===1) for(const s of sides) oval(hair,s*.03,-.057,.204,.046,.018,.014).rotation.z=-s*.28;
  if (look.beard===2) ring(head,hair,.124,.043,0,-.017,.107,Math.PI).rotation.z=Math.PI;
  if (look.beard===3) oval(hair,0,-.14,.149,.046,.046,.035);

  if (look.hair!==6) {
    oval(hair,0,.05,-.04,.205,.165,.169);
    oval(hair,0,.127,.013,.199,.081,.173);
    if (look.hair===0) oval(hair,-.044,.127,.145,.153,.065,.064).rotation.z=.26;
    if (look.hair===1) for (let j=0;j<9;j++)
      ball(head,hair,.076,.15*Math.cos(j*.698),.135+.016*(j%2),.142*Math.sin(j*.698));
    if (look.hair===2) for (let j=-2;j<=2;j++)
      cyl(head,hair,.067,look.hat?.08:.175,j*.069,.188,.05,0).rotation.z=-j*.21;
    if (look.hair===3 || look.hair===4) for(const s of sides)
      oval(hair,s*.18,look.hair===3?-.041:.16,-.06,.077,look.hair===3?.23:.093,.124);
  }
  if (look.hat===1 || look.hat===2) {
    oval(jacket,0,.152,0,.23,.161,.223);
    if (look.hat===1) {
      box(head,jacket,.45,.05,.33,0,.113,.115,.024);
      ball(head,trim,.032,0,.2,.208);
    } else {
      cyl(head,trim,.233,.066,0,.141,0);
      ball(head,trim,.063,0,.331,0);
    }
  } else if (look.hat===3) {
    cyl(head,gold,.195,.093,0,.194,0,.213);
    for (let j=0;j<8;j++) cyl(head,gold,.07,.142,Math.sin(j*Math.PI/4)*.17,.256,Math.cos(j*Math.PI/4)*.17,0);
    ball(head,"#ef3655",.032,0,.197,.21);
  } else if (look.hat===4) {
    cyl(head,ink,.261,.034,0,.14,0);
    cyl(head,ink,.177,.208,0,.252,0,.183);
    cyl(head,jacket,.183,.057,0,.193,0);
  } else if (look.hat===5) {
    ring(head,ink,.241,.024,0,.005,0,Math.PI);
    for(const s of sides) oval(jacket,s*.224,-.014,.01,.057,.09,.089);
  }
  box(body,jacket,.283,.29,.205,0,.035,0,.072);
  if (look.outfit===0) {
    box(body,trim,.275,.03,.21,0,-.043,0,.014);
    box(body,trim,.016,.16,.01,0,.049,.104);
  } else if (look.outfit===1) {
    for (let j=0;j<3;j++) box(body,trim,.284,.028,.21,0,.11-j*.073,0,.012);
  } else if (look.outfit===2) {
    box(body,jacket,.35,.186,.212,0,.116,-.07,.08);
    for(const s of sides) box(body,trim,.012,.072,.01,s*.032,.086,.105);
    box(body,trim,.138,.05,.02,0,-.027,.103,.01);
  } else if (look.outfit===3) {
    box(body,white,.105,.144,.012,0,.071,.104);
    box(body,"#e82e52",.036,.113,.016,0,.061,.116,.007);
    for(const s of sides) box(body,jacket,.067,.17,.025,s*.076,.066,.113,.01).rotation.z=-s*.32;
  } else {
    box(body,pants,.273,.137,.212,0,-.023,0,.036);
    for(const s of sides) {
      box(body,pants,.035,.115,.02,s*.076,.075,.101);
      ball(body,gold,.013,s*.076,.042,.118);
    }
  }
  const limbs = sides.map(sign=>{
    const arm=group(body,sign*.165,.12,0), leg=group(body,sign*.074,-.087,0);
    arm.rotation.z=sign*.18;
    box(arm,look.outfit===0 && custom ? trim : jacket,.098,.148,.119,0,-.05,0,.044);
    const elbow=group(arm,0,-.105,0);
    const forearm=box(elbow,skin,.078,.046,.082,0,-.023,0,.02);
    const hand=group(elbow,0,-.046,0);
    ball(hand,skin,.057,0,0,0);
    if(tint("polish")) for(const x of [-.022,0,.022])
      ball(hand,tint("polish"),.009,x,-.017,.05);
    box(leg,pants,.118,.213,.13,0,-.083,0,.035);
    box(leg,tint("shoes"),.137,.096,.21,0,-.19,.033,.034);
    box(leg,trim,.139,.021,.213,0,-.228,.033,.01);
    return {arm,leg,elbow,hand,forearm,sign};
  });
  root.traverse(o=>{o.castShadow=o.receiveShadow=false});
  return {body,head,mouth,tears,limbs,gait:look.gait,hatHeight:look.hat >= 2 && look.hat <= 4 ? .62 : .53};
}

export const pace = [1,.88,.68,1.04,1.06,1.18];
export function stridePose({body,limbs,gait}, phase) {
  const wave = Math.sin(phase), lift = (1-Math.cos(phase))/2;
  const hop = gait===4, limp = gait===5, skip = gait===3;
  const speed = gait===2 ? 1.28 : gait===1 ? 1.09 : .86;
  const height = hop ? .245*lift : skip ? .17*lift+.025*wave*wave :
    limp ? .028*wave*wave : .047*speed*wave*wave;
  body.position.y = -.09+height;
  body.rotation.z = limp ? -.17*lift : .074*wave;
  body.rotation.x = (gait===2 ? .26 : gait===1 ? .13 : 0)*wave*wave;
  for(const {arm,leg,sign} of limbs) {
    const step = wave*sign*speed;
    arm.rotation.x = hop ? -.75*lift : step;
    arm.rotation.z = sign*(.18+(hop ? 1.18*lift : .26*Math.abs(wave)));
    leg.rotation.x = hop ? -.59*lift : limp && sign===1 ? -.2*step : -step;
    leg.position.y = -.087+(hop ? .04*lift : limp && sign===1 ? 0 : .051*Math.max(0,sign*Math.cos(phase))*Math.abs(wave));
  }
}
