import { makeDragon } from "./dragon.js";
import { reactions } from "./reactions.js";
import { figure, pace, stridePose } from "./figure.js";
import { dieMotion, tossMs } from "./dice-motion";
import { propertyArt, miniature } from "./landmarks.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { edition as gameEdition, tiles as gameTiles, people, formatMoney, diceCount, boardFor } from "./data";
// A room preview only changes the scene. The lobby keeps its English UI.
let edition = gameEdition;
let tiles = gameTiles;
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-6.35, 6.35, 6.75, -6.85, 0.1, 100);
cam.position.set(0, 16, 10);
cam.lookAt(0, 0, 0);
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio * 1.3, 2));
const board = document.querySelector("#board");
board.prepend(renderer.domElement);
new ResizeObserver(() =>
  renderer.setSize(board.clientWidth, board.clientWidth, false),
).observe(board);
scene.add(new T.HemisphereLight(0xfffcf5, 0xd2e5ff, 1.85));
const light = new T.DirectionalLight(0xfff5dd, 2.15);
light.position.set(-5, 11, 4);
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
light.shadow.normalBias = 0.012;
scene.add(light);
const mats = {},
  geos = {};
function group(p, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  p.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(p, geo, c, x, y, z) {
  let m = new T.Mesh(
    geo,
    typeof c === "object"
      ? c
      : (mats[c] ??= new T.MeshStandardMaterial({ color: c })),
  );
  p.add(m);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function box(p, c, w, h, d, x = 0, y = 0, z = 0, r = 0) {
  let key = [w, h, d, r];
  return mesh(
    p,
    (geos[key] ??= r
      ? new RoundedBoxGeometry(w, h, d, 2, r)
      : new T.BoxGeometry(w, h, d)),
    c,
    x,
    y,
    z,
  );
}
function cyl(p, c, r, h, x, y, z, t = r) {
  return mesh(
    p,
    (geos[[r, h, t, "c"]] ??= new T.CylinderGeometry(t, r, h, 16)),
    c,
    x,
    y,
    z,
  );
}
function ball(p, c, r, x, y, z) {
  let m = mesh(p, (geos.ball ??= new T.SphereGeometry(1, 20, 14)), c, x, y, z);
  m.scale.setScalar(r);
  return m;
}
function ink(draw, w = 512, h = 512) {
  let cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  let a = cv.getContext("2d");
  a.textAlign = "center";
  draw(a);
  let map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, transparent: true });
}
function flat(p, m, w, d, x, y, z) {
  let o = mesh(p, new T.PlaneGeometry(w, d), m, x, y, z);
  o.rotation.x = -Math.PI / 2;
  o.castShadow = false;
  return o;
}
const navy = "#183358",
  cream = "#fff3cd",
  red = "#dc452e",
  gold = "#ffab19",
  white = "#ffffff",
  blue = "#4587bf";
box(scene, "#183e68", 10.24, 0.34, 11.8, 0, -0.35, 0, 0.16);
box(scene, "#3e7795", 10.16, 0.15, 11.72, 0, -0.16, 0, 0.07);
box(scene, "#3bc9da", 7.9, 0.15, 9.1, 0, -0.11, 0);
const sea = flat(
  scene,
  ink(
    (a) => {
      let grad = a.createRadialGradient(512, 512, 80, 512, 512, 700);
      grad.addColorStop(0, "#70e1e0");
      grad.addColorStop(1, "#1fa6c9");
      a.fillStyle = grad;
      a.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 950; i++) {
        a.fillStyle = i % 2 ? "#ffffff33" : "#007ca319";
        a.beginPath();
        a.ellipse(
          Math.random() * 1024,
          Math.random() * 1024,
          3 + Math.random() * 17,
          1 + Math.random() * 2,
          0,
          0,
          7,
        );
        a.fill();
      }
      a.strokeStyle = "#fff9";
      a.lineWidth = 3;
      a.setLineDash([11, 10]);
      a.roundRect(18, 18, 988, 988, 30);
      a.stroke();
    },
    1024,
    1024,
  ),
  7.78,
  8.99,
  0,
  -0.03,
  0,
);
function palm(p, x, z, s = 1) {
  let g = group(p, x, 0, z);
  g.scale.setScalar(s);
  cyl(g, "#ac6026", 0.045, 0.54, 0, 0.27, 0, 0.029);
  for (let i = 0; i < 7; i++) {
    let b = group(g, 0, 0.54, 0);
    b.rotation.y = i * 0.9;
    let leaf = ball(b, i % 2 ? "#229c46" : "#67c42b", 1, 0.13, 0, 0);
    leaf.scale.set(0.2, 0.04, 0.075);
    leaf.rotation.z = i % 2 ? 0.4 : -0.35;
  }
}
function ring(p, color, radius, width, x, y, z, arc = Math.PI * 2) {
  const key = ["ring", radius, width, arc];
  return mesh(p, geos[key] ??= new T.TorusGeometry(radius, width, 6, 24, arc), color, x, y, z);
}
const shapes = { box, cyl, ball, ring };
function model(p, type, i = 0) {
  let g = group(p),
    c = [gold, "#fd7945", "#65badf", "#ef8878", "#81d6c9"][i % 5];
  if (miniature(g, type, shapes)) return g;
  function building(x, z, w, h, col, rows = 3) {
    box(g, col, w, h, 0.26, x, h / 2, z, 0.012);
    for (let k = 0; k < rows; k++)
      box(
        g,
        "#285578",
        w * 0.78,
        0.045,
        0.27,
        x,
        (h * (k + 1)) / (rows + 1),
        z,
      );
    box(g, cream, w + 0.035, 0.045, 0.3, x, h, z);
  }
  if (type === "spire") {
    for(let j=-1;j<=1;j++) building(j*.24,0,.25,j===0?.96:.56,"#a7cee4",6);
    for(let i=0;i<3;i++)box(g,cream,.4-i*.11,.115,.29,.0,.78+i*.115,0);
    cyl(g,navy,.027,.31,0,1.18,0,.006);
  } else if(type === "lattice") {
    const metal=edition?.cc==="JP" ? red : "#895533";
    for(const side of [-1,1]){
      box(g,metal,.09,.61,.14,.213*side,.26,0).rotation.z=side*.41;
      box(g,metal,.064,.54,.12,.065*side,.77,0).rotation.z=side*.18;
    }
    for(const [h,w] of [[.29,.62],[.55,.36],[.94,.18]])box(g,cream,w,.057,.22,0,h,0);
    cyl(g,metal,.037,.28,0,1.12,0,.005);
  } else if(type==="lighthouse"){
    cyl(g,white,.2,.75,0,.375,0,.12);
    for(const y of [.21,.48])cyl(g,red,.19-(y-.21)*.11,.12,0,y,0);
    cyl(g,navy,.19,.08,0,.76,0);
    cyl(g,gold,.1,.14,0,.87,0);
    cyl(g,red,.18,.15,0,1,0,0);
  } else if(type==="palace"){
    box(g,cream,.97,.15,.45,0,.075,0);
    for(let row=0;row<2;row++){
      const w=.86-row*.23,y=.15+row*.34;
      box(g,red,w,.23,.33,0,y+.115,0);
      for(let j=-2;j<=2;j++)box(g,navy,.075,.15,.03,j*w*.18,y+.095,.18);
      for(let k=0;k<3;k++)box(g,k?gold:"#d58b20",w+.23-k*.19,.065,.56-k*.13,0,y+.23+.064*k,0);
    }
  } else if (type === "gate" || type === "fort") {
    let sand = type === "gate" ? "#edac52" : "#be7742";
    for (let j of [-1, 1]) {
      box(g, sand, 0.25, 0.57, 0.31, j * 0.28, 0.285, 0);
      for (let k of [0.18, 0.39]) {
        cyl(g, sand, 0.045, 0.68, j * k, 0.34, 0.16);
        cyl(g, gold, 0.068, 0.1, j * k, 0.72, 0.16, 0.01);
      }
      box(g, navy, 0.075, 0.18, 0.02, j * 0.28, 0.18, 0.16);
    }
    box(g, sand, 0.8, 0.17, 0.25, 0, 0.51, 0);
    box(g, "#ffe098", 0.91, 0.04, 0.29, 0, 0.61, 0);
    for (let k = -6; k <= 6; k++)
      box(g, "#aa632c", 0.027, 0.045, 0.012, k * 0.053, 0.542, 0.139);
    for (let k = -7; k <= 7; k++)
      box(g, sand, 0.033, 0.052, 0.035, k * 0.053, 0.64, 0.12);
    box(g, "#ffda81", 0.41, 0.035, 0.25, 0, 0.69, 0);
    for (let k of [-1, 1]) {
      cyl(g, "#b76621", 0.047, 0.04, k * 0.18, 0.67, 0.16);
      cyl(g, "#b76621", 0.047, 0.04, k * 0.39, 0.67, 0.16);
    }

    let arch = mesh(
      g,
      (geos.arch ??= new T.TorusGeometry(0.157, 0.036, 8, 24, Math.PI)),
      "#ffdd95",
      0,
      0.303,
      0.15,
    );
  } else if (type === "taj" || type === "temple") {
    building(0, 0, 0.8, 0.4, cream);
    for (let j of [-1, 0, 1]) {
      let h = j ? 0.48 : 0.68,
        r = j ? 0.09 : 0.16;
      cyl(g, "#f49854", r, h, j * 0.31, h / 2, 0);
      cyl(g, cream, r * 1.15, 0.05, j * 0.31, h, 0);
      ball(g, red, r, j * 0.31, h + 0.04, 0);
      cyl(g, gold, 0.023, 0.14, j * 0.31, h + r + 0.08, 0, 0.005);
    }
  } else if (type === "tower" || type === "house") {
    let tall = type === "tower";
    building(-0.12, 0, 0.32, tall ? 0.82 : 0.39, tall ? blue : c, tall ? 5 : 2);
    building(0.17, 0.08, 0.24, tall ? 0.57 : 0.28, tall ? "#94dbfa" : cream);
    if (!tall)
      cyl(g, red, 0.3, 0.17, -0.12, 0.48, 0, 0).geometry = geos.roof ??=
        new T.ConeGeometry(0.31, 0.18, 4, 1, Math.PI / 4);
    palm(g, 0.32, 0.16, 0.68);
  } else if (type === "park" || type === "beach") {
    cyl(g, type === "park" ? "#82c741" : "#ffd379", 0.34, 0.07, 0, 0.03, 0);
    palm(g, -0.14, 0);
    palm(g, 0.14, -0.08, 0.72);
    if (type === "beach") {
      cyl(g, white, 0.014, 0.25, 0.15, 0.17, 0.15);
      cyl(g, red, 0.17, 0.1, 0.15, 0.33, 0.15, 0);
    }
  } else if (type === "bridge") {
    box(g, white, 0.85, 0.06, 0.22, 0, 0.19, 0);
    for (let j of [-1, 1]) {
      box(g, cream, 0.05, 0.65, 0.07, j * 0.2, 0.325, 0);
      for (let k of [-1, 1])
        box(
          g,
          white,
          0.016,
          0.47,
          0.015,
          j * 0.2 + k * 0.1,
          0.4,
          0,
        ).rotation.z = k * 0.44;
    }
  } else if (["train", "car", "police"].includes(type)) {
    let train = type === "train";
    box(
      g,
      train ? "#ffcc35" : type === "car" ? red : white,
      0.7,
      0.24,
      0.34,
      0,
      0.2,
      0,
      0.06,
    );
    box(g, navy, 0.56, 0.19, 0.3, 0, 0.34, 0, 0.05);
    box(g, train ? "#b5c5d4" : white, 0.58, 0.05, 0.31, 0, 0.45, 0, 0.02);
    for (let j of [-1, 1]) {
      cyl(g, navy, 0.098, 0.39, j * 0.21, 0.11, 0).rotation.x = Math.PI / 2;
      box(g, train ? "#98489a" : white, 0.04, 0.16, 0.32, j * 0.1, 0.34, 0);
    }
    if (type === "police") box(g, red, 0.2, 0.07, 0.15, 0, 0.51, 0);
  } else if (type === "jail") {
    box(g, "#8895a2", 0.55, 0.49, 0.32, 0, 0.25, 0);
    box(g, navy, 0.44, 0.38, 0.03, 0, 0.21, 0.17);
    for (let j = -2; j <= 2; j++)
      box(g, white, 0.024, 0.4, 0.025, j * 0.08, 0.22, 0.195);
  } else if (type === "chest") {
    box(g, "#b95a22", 0.58, 0.38, 0.4, 0, 0.2, 0, 0.07);
    for (let j of [-1, 1])
      box(g, gold, 0.07, 0.4, 0.42, j * 0.19, 0.2, 0, 0.03);
    box(g, gold, 0.6, 0.05, 0.42, 0, 0.2, 0);
    box(g, cream, 0.1, 0.14, 0.04, 0, 0.2, 0.22);
  }
  return g;
}
const harbour = group(scene);
const cells = [],
  markers = [],
  boats = [];
for (let j = -6; j <= 6; j++) {
  let g = model(harbour, "tower", j + 6);
  g.position.set(j * 0.49, -0.07, -3.36 + Math.abs(j) * 0.055);
  g.scale.set(0.88, 0.9 + Math.cos(j * 4) * 0.44, 1);
}
box(harbour, "#ffda91", 6.85, 0.24, 1.1, 0, 0.04, -2.98, 0.12);
box(harbour, "#c48451", 6.75, 0.095, 1.13, 0, 0.07, -2.98);
const monuments = group(harbour);
function skyline() {
  monuments.clear();
  const id = edition?.id || "";
  const seed = [...id].reduce((n,c)=>n+c.charCodeAt(0),0);
  const local = !!id && id !== "IN:1275339";
  sea.material.color.set(local ? ["#ffd4f0","#cce3ff","#b5ffd9","#ffdfb8","#c7cbff"][seed%5] : "#ffffff");
  for (let [type, x, s] of [
  ["gate", 0, 2.04],
  ["taj", -1.91, 1.68],
  ["tower", 1.5, 1.55],
  ["house", 2.45, 1.6],
]) {
  const place = edition?.places.find(p=>p[2]);
  if (local) {
    type = x === 0 ? place?.[2] || "tower" : ["house","tower","park","tower","fort"][(seed+Math.round((x+3)*3))%5];
    if (id === "preview" || id === "WT:world") type = x === 0 ? "lattice" : x < 0 ? "palace" : x < 2 ? "spire" : "tower";
    if (id === "GB:2643743") {
      type = x === 0 ? "clock" : x < 0 ? "wheel" : x < 2 ? "bridge" : "tower";
      if (x === 0) s = 1.54;
      if (x < 0) s = 1.45;
    }
    if(x === 0 && id === "US:5128581") type = "spire";
    if(x === 0 && (id === "JP:1850147" || id === "FR:2988507")) type = "lattice";
    if(x === 0 && edition.cc === "CN") type = "palace";
    if(x === 0 && id === "IN:1264527") type = "lighthouse";
    if(x === 0 && id === "IN:1277333") type = "fort";
  }
  let g = model(monuments,type,local ? seed%5 : 0);
  g.position.set(x, 0.16, -2.42);
  if (type === "lattice" || type === "spire") s *= 0.70;
  g.scale.set(s, s * 1.24, s);
  g.rotation.x = -0.38;
  g.rotation.y = x * -0.07;
}
}
skyline();
for (let x of [-3.08, -1.03, 1, 2.01, 3.05]) {
  let g = group(harbour, x, 0.16, -2.56);
  palm(g, 0, 0, 1.5);
}
for (let [x, z] of [
  [-3.14, -1.33],
  [3.16, 0.67],
  [-2.67, 3.87],
  [2.88, 3.79],
]) {
  let g = group(harbour, x, 0, z);
  boats.push(g);
  box(g, white, 0.47, 0.12, 0.2, 0, 0.05, 0, 0.055);
  cyl(g, navy, 0.012, 0.54, 0, 0.29, 0);
  for (let k of [-1, 1]) {
    let s = new T.Shape();
    s.moveTo(0.02 * k, 0.16);
    s.lineTo(k * 0.21, 0.16);
    s.lineTo(k * 0.02, k === 1 ? 0.58 : 0.45);
    let m = mesh(g, new T.ShapeGeometry(s), k === 1 ? white : gold, 0, 0, 0);
    m.material.side = T.DoubleSide;
    m.rotation.x = -0.48;
  }
  g.rotation.y = x * 0.09;
}

// Fit the projected silhouette above both lines of text, including tall spires.
function fitMiniature(root, key) {
  root.rotation.set(key === "stadium" ? 0 : -0.38, -0.24, 0);
  const bounds = new T.Box2();
  const point = new T.Vector3(), projected = new T.Vector2();
  function measure(node, transform) {
    node.updateMatrix();
    const matrix = new T.Matrix4().multiplyMatrices(transform, node.matrix);
    const geo = node.geometry;
    if (geo) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const {min,max} = geo.boundingBox;
      for (const x of [min.x,max.x])
        for (const y of [min.y,max.y])
          for (const z of [min.z,max.z]) {
            point.set(x,y,z).applyMatrix4(matrix);
            bounds.expandByPoint(projected.set(point.x,point.z-point.y*cam.position.z/cam.position.y));
          }
    }
    for (const child of node.children) measure(child, matrix);
  }
  const tilt = new T.Matrix4().makeRotationFromEuler(root.rotation).scale(root.scale);
  for (const child of root.children) measure(child, tilt);
  const size = bounds.getSize(new T.Vector2());
  const center = bounds.getCenter(new T.Vector2());
  const scale = Math.min(.96/size.x, .65/size.y, .97);
  root.scale.multiplyScalar(scale);
  root.position.x = -center.x * scale;
  root.position.z = -.295 - center.y * scale;
}
let edge = 8;
function buildCells(lobby = false, linked = false) {
  const local = edition && edition.id !== "IN:1275339";
  const preview = edition?.id === "preview";
  const title = local ? edition.native : "मुंबई व्यापार";
  const en = local ? edition.name+" Tycoon" : "Mumbai Tycoon";
  board.dataset.edition = edition?.id || "IN:1275339";
  board.classList.toggle("world", !!local);
  const home = preview || lobby;
  document.body.classList.toggle("world-home", home);
  document.body.classList.toggle("world-view", !!local && !home);
  const brand = linked ? en : "World Tycoon";
  document.title = home ? brand : title+" · "+en;
  for(const el of document.querySelectorAll("#brand span, #logo")){
    const sub=document.createElement("small");
    if (home && el.parentElement.id === "brand") {
      el.textContent = brand;
      continue;
    }
    sub.textContent = preview ? "195 COUNTRIES" : en.toUpperCase();
    el.replaceChildren(title,sub);
    if (el.id==="logo") {
      el.style.fontSize = local ? Math.min(7,69/Array.from(title).length)+"cqw" : "";
      if(local && en.length>22)sub.style.fontSize="1.45cqw";
    }
  }
  for (const cell of cells) {
    scene.remove(cell);
    const label = cell.children.at(-1);
    label.material.map.dispose();
    label.material.dispose();
    label.geometry.dispose();
  }
  cells.length = markers.length = 0;
  edge = tiles.length / 4;
  board.dataset.size = edge + 1;
  const scale = 9 / (edge + 1);
  // Fit the centrepiece to the clear space inside the ring of tiles.
  const innerScale = Math.min(1, (scale * (edge - 1)) / 7);
  harbour.scale.setScalar(innerScale);
  board.style.setProperty("--harbour-scale", innerScale);
  const art = propertyArt(tiles, edition?.id);
  tiles.forEach(({ mr, en, type, color, price }, i) => {
    const x = T.MathUtils.clamp(
      Math.abs(i - 1.5 * edge) - edge,
      -edge / 2,
      edge / 2,
    );
    const z = T.MathUtils.clamp(
      Math.abs(i - 2.5 * edge) - edge,
      -edge / 2,
      edge / 2,
    );
    const g = group(scene, x * 1.12 * scale, 0, z * 1.295 * scale);
    g.scale.setScalar(scale);
    cells.push(g);
    box(g, price ? color : "#fffcef", 1.106, 0.23, 1.277, 0, 0.024, 0, 0.055);
    const m = model(g, art[i] || type, i);
    m.position.set(0, 0.147, -0.272);
    if (price) fitMiniature(m, art[i]);
    else {
      m.scale.setScalar(0.713);
      m.rotation.y = -0.32;
    }
    let marker = group(g, -0.405, 0.15, -0.3);
    markers.push({ marker });
    flat(
      g,
      ink((a) => {
        if (price) {
          // The deed retains its district colour, even under a mortgage or owner flag.
          const wash = a.createLinearGradient(0, 0, 0, 512);
          wash.addColorStop(0, "#ffffff22");
          wash.addColorStop(0.46, "#ffffff65");
          wash.addColorStop(0.5, "#ffffffbb");
          wash.addColorStop(1, "#ffffff98");
          a.fillStyle = wash;
          a.beginPath();
          a.roundRect(16, 16, 480, 480, 31);
          a.fill();
        }
        a.fillStyle = navy;
        function write(str, size, y, font = "Mukta") {
          a.font = "800 " + size + "px " + font;
          a.fillText(str, 256, y, 492);
        }
        if (local && mr === en && en.length > 11) {
          const words = en.split(" ");
          const split = words.length > 1 ? Math.ceil(words.length/2) : 0;
          if (split) {
            write(words.slice(0,split).join(" "),72,328,"Outfit");
            write(words.slice(split).join(" "),65,402,"Outfit");
          } else write(en,77,364,"Outfit");
        } else if (local && mr === en) write(en,86,368,"Outfit");
        else {
          write(mr, 83, price ? 328 : 392);
          write(en, 60, price ? 402 : 469, "Outfit");
        }
        if (price) write(formatMoney(price, edition), 65, 476, "Outfit");
        if (type === "chance" || !i) {
          a.fillStyle = i ? "#eb4280" : "#06a474";
          write(i ? "?" : "←", 236, 254, "Outfit");
        }
      }),
      1.09,
      1.26,
      0,
      0.145,
      0,
    );
  });
}
buildCells();
const deckLabels=[];
for (let [k, c] of [
  [-1, "#22519e"],
  [1, "#ff6746"],
]) {
  let g = group(harbour, k * 2.5, 0.05, 2.16);
  g.rotation.y = -0.21 * k;
  g.userData.deck = k < 0 ? "chance" : "chest";
  for (let j = 0; j < 5; j++)
    box(g, j % 2 ? cream : c, 1.39, 0.05, 1.82, 0, j * 0.052, 0, 0.023);
  const face = flat(
    g,
    ink((a) => {
      a.strokeStyle = "#fff3cc";
      a.lineWidth = 6;
      a.beginPath();
      a.roundRect(22, 18, 468, 476, 24);
      a.stroke();
      a.fillStyle = white;
      const deck = tiles.find(t => t.type === g.userData.deck);
      a.font = "800 72px Mukta, sans-serif";
      if (deck.mr !== deck.en) a.fillText(deck.mr, 256, 372, 428);
      a.font = "bold 44px Outfit";
      a.fillText(deck.en.toUpperCase(), 256, 446, 428);
      if (k < 0) {
        a.fillStyle = "#ffdc53";
        a.font = "900 287px Outfit";
        a.fillText("?", 256, 270);
      }
    }),
    1.38,
    1.81,
    0,
    0.236,
    0,
  );
  deckLabels.push([face, g.userData.deck]);
  if (k > 0) {
    let m = model(g, "chest");
    m.position.set(0, 0.24, -0.24);
    m.scale.setScalar(1.4);
    m.rotation.y = -0.22;
  }
}
// Keep the promenade aligned with the projected tile centres at every zoom.
const promenade = group(scene);
promenade.quaternion.copy(cam.quaternion);
const extent = 5.73,
  bottom = 6.24;
let stops = [];
function track() {
  stops = cells.map(({ position: { x, z } }, i) => {
    const horizontal = Math.floor(i / edge) % 2 === 0;
    return new T.Vector3(
      !horizontal || i % edge === 0 ? Math.sign(x) * extent : x,
      horizontal || i % edge === 0 ? (z > 0 ? -bottom : extent) : -z * 0.848,
      5,
    );
  });
  return ink(
    (a) => {
      a.translate(1024, 1024);
      a.scale(2048 / 13.6, -2048 / 13.6);
      a.beginPath();
      a.roundRect(-extent, -bottom, extent * 2, extent + bottom, 0.32);
      for (const [width, color] of [
        [0.47, "#97bed6"],
        [0.42, "#effaff"],
        [0.3, "#c2dfed"],
        [0.045, "#fff"],
      ]) {
        a.strokeStyle = color;
        a.lineWidth = width;
        if (width < 0.1) a.setLineDash([0.15, 0.1]);
        a.stroke();
      }
      for (const { x, y } of stops) {
        for (const [radius, color] of [
          [0.113, "#fff"],
          [0.065, "#729eba"],
        ]) {
          a.fillStyle = color;
          a.beginPath();
          a.arc(x, y, radius, 0, Math.PI * 2);
          a.fill();
        }
      }
    },
    2048,
    2048,
  );
}
const road = mesh(
  promenade,
  new T.PlaneGeometry(13.6, 13.6),
  track(),
  0,
  0,
  -6,
);
road.castShadow = road.receiveShadow = false;

export function buildCharacter(root, look, seat = 0) {
  return figure({group, ...shapes}, root, people[seat], seat, look);
}
const walkers = people.map((color, i) => {
  const root = group(promenade);
  const pointer = group(promenade);
  const arrow = mesh(
    pointer,
    new T.ConeGeometry(0.115, 0.175, 3),
    new T.MeshBasicMaterial({ color }),
    0,
    0,
    0,
  );
  arrow.castShadow = arrow.receiveShadow = false;
  return { root, pointer, ...buildCharacter(root, null, i) };
});

const dragon=makeDragon(promenade,{...shapes,group,mesh});

// Position name tags in screen space so the text stays sharp on small displays.
const tags = people.map((color, i) => {
  const tag = document.createElement("span");
  tag.className = "name-tag";
  tag.dataset.number = i + 1;
  tag.style.setProperty("--player", color);
  tag.hidden = true;
  board.append(tag);
  return tag;
});
const emotes=reactions(board,walkers,tags);
export const react=emotes.play;
export const resetEmotes=emotes.clear;
let tagMetrics = [];
function measureLabels() {
  tagMetrics = tags.map((t) => ({ w: t.offsetWidth, h: t.offsetHeight }));
  positionLabels();
}
function positionLabels() {
  const size = board.clientWidth;
  if (!size || !tagMetrics.length) return;
  const items = [];
  const perch = dragon.perch();
  walkers.forEach(({ root }, i) => {
    const tag = tags[i];
    if (tag.hidden || !root.visible) return;
    const { w, h } = tagMetrics[i];
    const x = ((root.position.x - cam.left) / (cam.right - cam.left)) * size;
    const y =
      ((cam.top - root.position.y - (walkers[i].hatHeight || 0.49) * root.scale.y) /
        (cam.top - cam.bottom)) *
      size;
    items.push({tag, walker:walkers[i], x, y, w, h, top: Math.max(0, y-h-2)});
  });
  // Reserve the projected faces and dragon before placing labels. At an edge
  // a horizontal adjustment alone can push a name into the owner's face.
  const blocked = [];
  if (perch) {
    const cx=(perch.x-cam.left)*size/12.7, cy=(cam.top-perch.y)*size/13.6;
    const halfW=perch.size*size*.073, halfH=(perch.size*.57+.055)*size/13.6;
    blocked.push({left:cx-halfW,top:cy-halfH,w:2*halfW,h:2*halfH});
    for (const item of items) {
      const {root,hatHeight}=item.walker;
      const width=.59*root.scale.x*size/12.7;
      blocked.push({left:item.x-width/2,top:item.y,w:width,
        h:(hatHeight+.02)*root.scale.x*size/13.6});
    }
  }
  // Neighbours and players sharing a square get separate, colour-matched tags.
  items.sort((a, b) => a.x - b.x);
  for (const [i, item] of items.entries()) {
    const neighbours = items
      .slice(0, i)
      .filter((other) => Math.abs(other.top - item.top) < item.h + 1);
    item.left = Math.max(
      1,
      item.x - item.w / 2,
      ...neighbours.map((o) => o.left + o.w + 2),
    );
  }
  items.reverse();
  for (const [i, item] of items.entries()) {
    const neighbours = items
      .slice(0, i)
      .filter((other) => Math.abs(other.top - item.top) < item.h + 1);
    item.left = Math.max(
      1,
      Math.min(
        item.left,
        size - item.w - 1,
        ...neighbours.map((o) => o.left - item.w - 2),
      ),
    );
    placeTag(item,blocked,size);
    blocked.push(item);
    item.tag.style.transform = "translate(" + item.left + "px," + item.top + "px)";
  }
}

function placeTag(item,blocked,size) {
  const {w,h,x,y}=item;
  const free = (left,top) => top>=0 && top+h<=size && left>=0 && left+w<=size &&
    !blocked.some(b=>left<b.left+b.w+1 && left+w+1>b.left &&
      top<b.top+b.h+1 && top+h+1>b.top);
  if (free(item.left,item.top)) return;
  const center=T.MathUtils.clamp(x-w/2,1,size-w-1);
  let best=Infinity;
  function tryAt(left,top) {
    const cost=Math.abs(left-center)+Math.abs(top-(y-h-2))+(top>y ? h : 0);
    if (cost<best && free(left,top)) {
      item.left=left;
      item.top=top;
      best=cost;
    }
  }
  // Search the edges of the occupied rectangles, preferring the nearest
  // clear spot above the head, then beside it or below it.
  const columns=[center,item.left], rows=[item.top];
  for (const b of blocked) {
    columns.push(b.left-w-2,b.left+b.w+2);
    rows.push(b.top-h-2,b.top+b.h+2);
  }
  for(const top of rows) {
    for(const left of columns) tryAt(left,top);
  }
}
new ResizeObserver(measureLabels).observe(board);
document.fonts.ready.then(measureLabels);
const badges = people.map((color, i) =>
  ink((a) => {
    a.fillStyle = color;
    a.strokeStyle = "#ffffff";
    a.lineWidth = 34;
    a.beginPath();
    a.moveTo(24, 20);
    a.lineTo(488, 20);
    a.lineTo(488, 469);
    a.lineTo(256, 382);
    a.lineTo(24, 469);
    a.closePath();
    a.fill();
    a.stroke();
    a.font = "800 286px Outfit";
    a.fillStyle = i === 3 ? "#142f53" : "white";
    a.fillText("P" + (i + 1), 256, 312, 410);
  }),
);
// Compute the destination without changing the visible pose between frames.
function stopPose(players, i) {
  const player = players[i];
  const here = players.filter((p) => !p.out && p.pos === player.pos);
  const count = here.length;
  const index = here.indexOf(player);
  const offset = index - (count - 1) / 2;
  const position = stops[player.pos].clone();
  const corner = player.pos % edge === 0;
  const horizontal = Math.abs(position.y) >= extent;
  const pointer = horizontal
    ? new T.Vector3(
        (corner ? Math.sign(position.x) * 4.48 : position.x) + offset * 0.205,
        position.y > 0 ? 5.27 : -5.35,
        5,
      )
    : new T.Vector3(
        Math.sign(position.x) * 5.26,
        position.y + offset * 0.205,
        5,
      );
  const rotation = horizontal
    ? position.y > 0
      ? Math.PI
      : 0
    : (Math.sign(position.x) * Math.PI) / 2;
  let size = 1;
  if (corner && count >= 3) {
    // Keep both rows in the corner lane, even on a twelve-square edge.
    const columns = count <= 4 ? count : Math.ceil(count / 2);
    const row = Math.floor(index / columns);
    const width = row ? count - columns : columns;
    const spacing = 2.04 / columns;
    size = count <= 4 ? spacing * 1.2 : 0.46;
    position.x = Math.sign(position.x) * 5.18 + (index % columns - (width - 1) / 2) * spacing;
    position.y = Math.sign(position.y) * (count <= 4 ? 6.12 : 5.81 + row * 0.74);
    pointer.x = Math.sign(position.x) * 4.48 + offset * Math.min(0.19, 0.75 / count);
  } else if (corner && count === 2) {
    size = 0.96;
    position.x = Math.sign(position.x) * 5.66 + offset * 0.7;
  } else if (count > 1) {
    size = count > 4 ? 0.43 : count > 2 ? 0.51 : 0.83;
    const spacing = count > 4 ? 0.24 : count > 2 ? 0.285 : 0.49;
    if (horizontal) position.x += offset * spacing;
    else position.y += offset * spacing;
  }
  return { position, size, pointer, rotation, compact: corner && count >= 5, arrowScale: corner ? Math.min(1, 3.5 / count) : 1 };
}

function layout(players, moving = -1) {
  let destination;
  walkers.forEach(({ root, body, pointer }, i) => {
    const p = players[i];
    root.visible = !!p && !p.out;
    pointer.visible = root.visible && i !== moving;
    if (!root.visible) return;
    const pose = stopPose(players, i);
    tags[i].classList.toggle("compact", pose.compact && i !== moving);
    tags[i].classList.toggle("left-corner", pose.position.x < 0);
    pointer.scale.setScalar(pose.arrowScale);
    pointer.position.copy(pose.pointer);
    pointer.rotation.z = pose.rotation;
    if (i === moving) {
      destination = pose;
      return;
    }
    root.position.copy(pose.position);
    root.scale.setScalar(pose.size);
    body.rotation.y = 0;
  });
  return destination;
}
let labelsDirty = false;
export async function walk(i, n, players, last) {
  await emotes.beforeMove();
  const walker = walkers[i];
  const { root, body, gait } = walker;
  const from = root.position.clone(),
    initial = root.scale.x,
    heading = body.rotation.y;
  const { position: to, size, compact } = layout(players, i);
  measureLabels();
  labelsDirty = true;
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const turnOut = (n === edge + 1 || n === 3 * edge + 1) && Math.abs(dx) > 0.45;
  const turnIn = (n === 0 || n === 2 * edge) && Math.abs(dx) > 0.45;
  const bend = turnOut ? stops[n - 1] : turnIn ? stops[n] : null;
  const angle =
    Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) * 1.18 : dy > 0 ? 2.62 : 0.35;
  const long = from.distanceTo(to) > 1.65;
  const cycles = long ? 2 : 1;
  await animate((long ? 525 : 335) * pace[gait], (t) => {
    labelsDirty = true;
    const phase = t * cycles * Math.PI * 2;

    if (bend) {
      const split = turnOut ? 0.35 : 0.65;
      if (t < split) root.position.lerpVectors(from, bend, t / split);
      else root.position.lerpVectors(bend, to, (t - split) / (1 - split));
    } else root.position.lerpVectors(from, to, t);
    root.scale.setScalar(T.MathUtils.lerp(initial, size, t));
    body.rotation.y =
      T.MathUtils.lerp(heading, angle, Math.min(1, t * 4)) *
      (last ? Math.min(1, (1 - t) * 4) : 1);
    stridePose(walker,phase);
  });
  walkers[i].pointer.visible = true;
  tags[i].classList.toggle("compact", compact);
  measureLabels();
}
const lien = ink((a) => {
  a.fillStyle = "#172c50";
  a.beginPath();
  a.roundRect(5, 5, 502, 502, 90);
  a.fill();
  a.strokeStyle = "#ffdc54";
  a.lineWidth = 52;
  a.beginPath();
  a.arc(256, 219, 107, Math.PI, 2 * Math.PI);
  a.stroke();
  a.fillStyle = "#ffdc54";
  a.fillRect(91, 204, 330, 230);
  a.fillStyle = "#172c50";
  a.fillRect(232, 280, 48, 95);
});
// In this orthographic view, moving along the camera axis preserves the
// tile footprint. Lift overlays above the miniature, but let the depth
// buffer keep the foreground characters in front during reactions.
const markerLift = cam.position.clone().normalize().multiplyScalar(0.65);
lien.depthWrite = false;
// One transparent surface per upgraded tile. The fire grows inward so it
// stays inside the deed, including when adjacent properties have different levels.
const fireTime = { value: 0 };
const flameMaterials = [
  ["#ffa000", "#ffdb00", "#fff891"],
  ["#c30822", "#ff2027", "#ff9a52"],
  ["#153adf", "#0076ff", "#69f6ff"],
].map(([rim, flame, core], index) => new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    clock: fireTime,
    level: { value: index + 1 },
    rim: { value: new T.Color(rim) },
    flame: { value: new T.Color(flame) },
    core: { value: new T.Color(core) },
  },
  vertexShader: `
    varying vec2 point;
    varying float phase;
    void main() {
      point = uv - 0.5;
      phase = dot(modelMatrix[3].xz, vec2(2.31, 4.17));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }
  `,
  fragmentShader: `
    varying vec2 point;
    varying float phase;
    uniform float clock, level;
    uniform vec3 rim, flame, core;
    void main() {
      vec2 q = abs(point) - 0.451;
      float d = 0.043 - length(max(q, 0.)) - min(max(q.x, q.y), 0.);
      float aa = max(0.002, fwidth(d) * 0.58);
      if (d < -aa || d > 0.18) discard;
      // Use the coordinate along each edge. Warp the tips more than the base.
      float along = q.x > q.y ? point.y * sign(point.x) : -point.x * sign(point.y);
      float t = clock * (3.4 + level * 0.35) + phase;
      float x = along * 66. + phase;
      x += d * 18. * sin(x * 0.39 - t) + 0.4 * sin(2.3 * x + t);
      float wave = 0.5 + 0.5 * sin(x + 0.9 * sin(t + x * 0.6));
      float tips = wave * wave * (0.65 + 0.35 * sin(1.72 * x - t * 1.6));
      // Leave room for the price at the bottom and long place names at the sides.
      float room = mix(0.48, 1., smoothstep(-0.39, 0.06, point.y));
      float base = 0.021 + level * 0.005;
      float height = base + room * (0.035 + level * 0.031) * (0.12 + tips);
      float price = (1. - smoothstep(0.22, 0.34, abs(point.x))) *
                    (1. - smoothstep(-0.4, -0.3, point.y));
      height = mix(height, 0.024 + 0.009 * tips, price);
      float fill = 1. - smoothstep(height - aa, height + aa, d);
      float glow = 1. - smoothstep(height, height + 0.035, d);
      vec3 color = mix(rim, flame, smoothstep(0., 0.018, d));
      color = mix(color, core, 1. - smoothstep(0., height * 0.65, abs(d - 0.019)));
      gl_FragColor = vec4(color, smoothstep(-aa, aa, d) * (fill * 0.77 + glow * 0.23));
      #include <colorspace_fragment>
    }
  `,
}));
const levelBadges = [1, 2, 3].map((n) =>
  ink((a) => {
    a.fillStyle = "#102c4a";
    a.beginPath();
    a.roundRect(8, 106, 496, 300, 100);
    a.fill();
    a.fillStyle = "white";
    a.font = "800 264px Outfit";
    a.fillText("L" + n, 256, 346);
  }),
);
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
function addFlames(border, level) {
  const badge = mesh(
    border,
    geos.badge,
    levelBadges[level - 1],
    0.302,
    0.32,
    -0.245,
  );
  badge.quaternion.copy(cam.quaternion);
  badge.renderOrder = 4;
  badge.material.depthWrite = false;
  badge.castShadow = false;
  const ring = mesh(
    border,
    (geos.flame ??= new T.PlaneGeometry(1.12, 1.295)),
    flameMaterials[level - 1],
    0, 0.003, 0,
  );
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = ring.receiveShadow = false;
  ring.renderOrder = 3;
}
function displayBoard(nextTiles, nextEdition, lobby = false, linked = false) {
  if (tiles === nextTiles) return;
  tiles = nextTiles;
  edition = nextEdition;
  buildCells(lobby, linked);
  skyline();
  for (const [face,type] of deckLabels) {
    const tex=face.material.map,ctx=tex.image.getContext("2d");
    ctx.clearRect(36,302,440,90);
    ctx.fillStyle=white;
    ctx.font="800 72px Mukta, sans-serif";
    const deck = tiles.find(t => t.type === type);
    if (deck.mr !== deck.en) ctx.fillText(deck.mr,256,372,428);
    tex.needsUpdate=true;
  }
  arrangeDice();
  road.material.map.dispose();
  road.material.dispose();
  road.material = track();
}

export function previewBoard(selected, size, linked = false) {
  displayBoard(boardFor({edition: selected, size}), selected, true, linked);
}

export function sync(players, owners, levels, labels = [], loans = []) {
  displayBoard(gameTiles, gameEdition);
  board.dataset.rentLevels = levels.map((l, n) => (loans[n] ? 0 : l)).join("");

  dragon.sync(players,walkers,harbour.scale.x);
  players.forEach(({character}, i) => {
    const walker = walkers[i];
    const key = JSON.stringify(character);
    if (walker.key === key) return;
    walker.root.clear();
    Object.assign(walker, buildCharacter(walker.root, character, i), { key });
  });
  layout(players);
  tags.forEach((tag, i) => {
    tag.hidden = !walkers[i].root.visible;
    tag.textContent = labels[i] || "";
    tag.title = labels[i] || "";
  });
  measureLabels();
  markers.forEach(({ marker: g }, i) => {
    const owner = owners[i],
      key = [owner, levels[i], loans[i]].join("/");
    if (g.name === key) return;
    g.name = key;
    g.clear();
    if (owner == null) return;
    const border = group(g, 0.405, 0, 0.3);
    border.position.add(markerLift);
    const badge = mesh(
      border,
      (geos.badge ??= new T.PlaneGeometry(0.42, 0.44)),
      badges[owner],
      -0.32,
      0.315,
      -0.276,
    );
    badge.quaternion.copy(cam.quaternion);
    badge.renderOrder = 5;
    badge.material.depthWrite = false;
    badge.castShadow = false;
    if (loans[i]) {
      const lock = mesh(border, geos.badge, lien, 0.33, 0.315, -0.276);
      lock.quaternion.copy(cam.quaternion);
      lock.renderOrder = 3;
      lock.castShadow = false;
    }
    if (!loans[i] && levels[i]) addFlames(border, levels[i]);
  });
}
const dice = [-1, 1].map((k, i) => {
  let g = group(harbour, k * 0.56, 0.56, 2.24 + i * 0.21);
  box(g, "#fffcf4", 0.93, 0.93, 0.93, 0, 0, 0, 0.13);
  for (let [v, x, y] of [
    [1, -1, 0],
    [6, 1, 0],
    [2, 0, 0],
    [5, 0, 2],
    [3, 0, 1],
    [4, 0, -1],
  ]) {
    let f = group(g);
    f.rotation.set((x * Math.PI) / 2, (y * Math.PI) / 2, 0);
    let dots = v % 2 ? [[0, 0]] : [];
    if (v > 1) dots.push([-1, 1], [1, -1]);
    if (v >= 4) dots.push([1, 1], [-1, -1]);
    if (v === 6) dots.push([1, 0], [-1, 0]);
    dots.forEach(([a, b]) => {
      ball(f, navy, 0.081, a * 0.236, b * 0.236, 0.463).scale.z = 0.015;
    });
  }
  return g;
});
const diceShadows = dice.map(() => {
  const shadow = flat(harbour, ink((ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#092447");
    gradient.addColorStop(1, "#09244700");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }, 128, 128), 1.65, 1.65, 0, 0, 0);
  shadow.material.depthWrite = false;
  return shadow;
});
function dicePose(values) {
  const paths = values.map((v, i) => dieMotion(dice[i], i, values.length, v));
  return (progress) => paths.forEach((path, i) => {
    const lift = path(progress * tossMs / 1000);
    const shadow = diceShadows[i];
    shadow.position.x = dice[i].position.x;
    shadow.position.z = dice[i].position.z;
    shadow.scale.setScalar(dice[i].scale.x + lift * 0.18);
    shadow.material.opacity = 0.43 / (1 + 2 * lift);
  });
}
function arrangeDice() {
  const count = diceCount(edge + 1);
  dice[1].visible = count === 2;
  diceShadows[1].visible = count === 2;
  dice[0].scale.setScalar(count === 1 ? 1.18 : 1);
  dicePose(count === 1 ? [5] : [5, 3])(1);
  board.dataset.dice = String(count);
}
arrangeDice();
function animate(ms, fn) {
  return new Promise((done) => {
    let start = performance.now();
    function step(now) {
      const t = T.MathUtils.clamp((now - start) / ms, 0, 1);
      fn(t);
      if (t < 1) requestAnimationFrame(step);
      else done();
    }
    requestAnimationFrame(step);
  });
}
export async function toss(values) {
  await emotes.beforeMove();
  const pose = dicePose(values);
  if (motionPreference.matches) return pose(1);
  await animate(tossMs, pose);
}
export function interact(click) {
  let ray = new T.Raycaster(),
    hover;
  function pick(e) {
    let r = board.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((e.clientX - r.left) * 2) / r.width - 1,
        y: 1 - ((e.clientY - r.top) * 2) / r.height,
      },
      cam,
    );
    let obj = ray.intersectObjects([
      ...cells,
      ...dice.filter((d) => d.visible),
      ...harbour.children.filter((o) => o.userData.deck),
    ])[0]?.object;
    while (obj && obj.parent !== scene && obj.parent !== harbour)
      obj = obj.parent;
    return obj;
  }
  board.onpointermove = (e) => {
    hover = pick(e);
    board.style.cursor = hover ? "pointer" : "";
  };
  board.onpointerleave = () => (hover = null);
  board.onclick = (e) => {
    let o = pick(e);
    if (o) click(cells.includes(o) ? cells.indexOf(o) : o.userData.deck ?? "roll");
  };
  renderer.setAnimationLoop((now) => {
    cells.forEach(
      (g) => (g.position.y += ((g === hover ? 0.1 : 0) - g.position.y) * 0.23),
    );
    fireTime.value = motionPreference.matches ? 0 : now * 0.001;
    boats.forEach((g, i) => {
      g.rotation.z = 0.07 * Math.sin(now * 0.002 + i);
      g.position.y = 0.02 * Math.sin(now * 0.003 + i);
    });
    // Project the labels from the exact pose used for this frame.
    const restore = emotes.frame(now,motionPreference.matches);
    if (labelsDirty || restore) positionLabels();
    labelsDirty = !!restore;
    dragon.tick(now,motionPreference.matches);
    renderer.render(scene, cam);
    restore?.();
  });
}
