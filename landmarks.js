// Reserve distinctive landmarks before allocating the remaining property art.
// This keeps a generic museum from taking Big Ben's clock, even on a small board.
const london = new Map(
  Object.entries({
    "Big Ben": "clock",
    "Nelson's Column": "column",
    "National Gallery": "dome",
    "Guards Memorial": "guards",
    "Somerset House": "courtyard",
    "Hermitage Rooms": "jewel",
    "London Dungeon": "keep",
    "Royal Academy of Arts": "palette",
    "Hayward Gallery": "cubes",
    "Poets' Corner": "book",
    "Edith Cavell Memorial": "obelisk",
    "BT Tower": "antenna",
    "Gilbert Collection": "goblet",
    "British Museum": "portico",
    "The Weiss Gallery": "landscape",
    "Churchill War Rooms": "radio",
    "St. James's Palace": "manor",
    "National Portrait Gallery": "portrait",
    "Lambeth Palace": "castle",
    "Tate Modern": "factory",
    "London Transport Museum": "bus",
    "Victoria Memorial": "crown",
    "Temple Bar memorial": "arch",
    "St Alban": "church",
    "Prince Henry's Room": "tudor",
    "Tate Gallery": "rotunda",
    "Buckingham Palace": "flagship",
    "Dr Johnson's House": "terrace",
    "Courtauld Institute of Art": "pencil",
    "Ripley's Believe It Or Not!": "wheel",
    "The Oval": "stadium",
    "Brit Oval": "cricket",
    "Imperial War Museum": "plane",
    "R. Twining  Company Limited": "tea",
    "Museum of London": "roundhouse",
    "Madame Tussauds": "bust",
  }),
);
const preferred = [
  [/big ben|clock tower/i, "clock"],
  [/taj hotel/i, "taj"],
  [/gateway/i, "gate"],
  [/eiffel|tokyo tower/i, "lattice"],
  [/empire state/i, "spire"],
  [/skytree|bt tower/i, "antenna"],
  [/lighthouse/i, "lighthouse"],
  [/palace|wada/i, "castle"],
  [/temple|pagoda|forbidden city/i, "palace"],
  [/park|garden|baug|bagh/i, "grove"],
  [/bridge|sea link/i, "bridge"],
  [/beach|chowpatty/i, "beach"],
  [/airport/i, "plane"],
  [/station|central|junction/i, "train"],
  [/stadium|arena/i, "stadium"],
  [/gallery/i, "landscape"],
  [/museum/i, "portico"],
  [/market|bazaar/i, "market"],
  [/fort|gad$/i, "keep"],
  [/church|cathedral/i, "church"],
];
const families = {
  house: [
    "house",
    "terrace",
    "tudor",
    "manor",
    "market",
    "courtyard",
    "flagship",
    "cubes",
  ],
  tower: [
    "tower",
    "spire",
    "roundhouse",
    "antenna",
    "portico",
    "rotunda",
    "factory",
    "clock",
  ],
  gate: ["gate", "arch", "column", "obelisk", "guards", "bust"],
  park: ["park", "grove", "fountain", "stadium", "wheel", "cricket"],
  beach: ["beach", "sail", "lighthouse", "bridge"],
  train: ["train", "bus", "plane", "radio"],
  temple: ["dome", "church", "palace", "rotunda"],
  fort: ["castle", "keep", "manor", "flagship"],
};
const pool = [
  ...new Set([...Object.values(families).flat(), ...london.values()]),
];

export function propertyArt(tiles, id) {
  if (id?.startsWith("WT:") || id === "preview") return tiles.map(t => t.price ? t.model : null);
  const result = tiles.map(() => null);
  const used = new Set();
  function assign(index, key) {
    if (!key || used.has(key)) return false;
    result[index] = key;
    used.add(key);
    return true;
  }
  tiles.forEach(({ price, en }, i) => {
    if (!price) return;
    if (id === "GB:2643743" && assign(i, london.get(en))) return;
    assign(i, preferred.find(([pattern]) => pattern.test(en))?.[1]);
  });
  tiles.forEach(({ price, model, type, en }, i) => {
    if (!price || result[i]) return;
    const family = families[model || type] || families.house;
    if (family.some((key) => assign(i, key))) return;
    // Stable across reloads and clients, without consuming any gameplay randomness.
    let seed = 0;
    for (const char of en) seed = (seed * 31 + char.codePointAt(0)) >>> 0;
    for (let j = 0; j < pool.length; j++)
      if (assign(i, pool[(seed + j) % pool.length])) break;
  });
  return result;
}

// Dimensions are local to the tile. All shapes use the scene's geometry and material caches.
export function miniature(g, kind, { box, cyl, ball, ring }) {
  const ink = "#183058",
    red = "#e73b38",
    gold = "#ffb829",
    stone = "#ffebbd",
    white = "#fffaf0",
    blue = "#3283df",
    teal = "#1ebbb7",
    leaf = "#48ab38",
    clay = "#ba5534",
    slate = "#526384",
    plum = "#9354cf";
  const b = (c, w, h, d, x, y, z = 0) => box(g, c, w, h, d, x, y, z);
  const c = (color, r, h, x, y, z = 0, top = r) =>
    cyl(g, color, r, h, x, y, z, top);
  const dot = (color, r, x, y, z = 0) => ball(g, color, r, x, y, z);
  const sides = [-1, 1];
  const base = (color = stone) => {
    b(ink, 0.8, 0.09, 0.42, 0, 0.05);
    b(color, 0.68, 0.1, 0.36, 0, 0.14);
  };
  const door = (x, z, color = ink) => b(color, 0.12, 0.22, 0.03, x, 0.12, z);
  const roof = (x, y, w, color) => {
    for (const j of sides)
      b(color, w * 0.59, 0.08, 0.44, x + j * w * 0.24, y).rotation.z =
        -j * 0.49;
  };
  const wing = (x, w, h, color, cap) => {
    b(color, w, h, 0.32, x, h / 2);
    b(cap, w + 0.05, 0.07, 0.38, x, h);
    for (const j of sides)
      b(ink, 0.075, 0.11, 0.025, x + j * w * 0.24, h * 0.6, 0.17);
  };
  const disc = (color, r, x, y, z) => {
    c(color, r, 0.045, x, y, z).rotation.x = Math.PI / 2;
  };
  // Six palettes and six silhouettes per set, independent of dice randomness.
  if (kind.includes("/")) {
    const [theme, index] = kind.split("/");
    const n = Number(index), style = Math.floor(n / 6);
    const accent = [red, teal, plum, gold, blue, "#ec568e"][n % 6];
    if (theme === "crowns") {
      const wall = [stone, "#ffc38c", "#a0bfd6"][style % 3];
      b(wall, .67, .36, .35, 0, .19);
      door(0, .19);
      for (const j of [-1, 0, 1]) {
        const h = j ? .38 + .07 * ((style + j + 2) % 3) : .63 + .06 * (style % 2);
        const x = j * .29, z = j ? .12 : -.08;
        c(wall, .135, h, x, h / 2, z);
        c(accent, .17, style >= 3 && j ? .08 : .25, x, h + .06, z, style >= 3 && j ? .17 : .01);
        b(ink, .05, .11, .025, x, h - .11, z + .13);
      }
      if (style % 2) {
        b(ink,.02,.25,.02,0,.88);
        b(accent,.19,.12,.035,.09,.95);
      }
    } else if (theme === "tides") {
      c(teal, .46, .06, 0, .03);
      c("#ffda78", .4, .13, 0, .11, 0, .33);
      const x = style % 2 ? -.2 : .2;
      b(clay,.055,.42,.06,x,.36).rotation.z = -x;
      for (let k = 0; k < 5; k++) {
        const angle = k * Math.PI * .4;
        const frond = dot(leaf, .1, x*1.2 + .115*Math.cos(angle), .57, .115*Math.sin(angle));
        frond.scale.set(.18,.045,.073);
        frond.rotation.y = -angle;
      }
      if (style < 2) {
        b(white,.27,.23,.23,-x*.7,.28);
        c(accent,.23,.2,-x*.7,.49,0,0);
        b(ink,.08,.14,.04,-x*.7,.25,.12);
      } else if (style < 4) {
        c(white,.125,.45,-x*.7,.39,0,.08);
        for (const y of [.32,.5,.65]) c(accent,.122,.08,-x*.7,y);
        dot(gold,.074,-x*.7,.74);
      } else {
        b(clay,.038,.58,.04,-x*.75,.45);
        b(accent,.25,.2,.05,-x*1.3,.64);
        b(gold,.25,.15,.19,-x*.55,.24,.1);
      }
    } else {
      const ninja = theme === "ninja";
      const hair = ninja ? [ink, slate, "#552450"][style % 3] : accent;
      const skin = ["#f9ba83","#b66c48","#ffdaa6","#e99a70"][(style+n)%4];
      box(g, accent, .55,.26,.35,0,.12,0,.085);
      box(g, hair,.68,.56,.47,0,.52,-.055,.12);
      box(g, skin,.56,.43,.36,0,.43,.078,.115);
      for (const j of sides) {
        b(ink,.085,.12,.035,j*.129,.446,.261);
        b(white,.033,.04,.012,j*.129,.474,.285);
        b(hair,.103,.23,.16,j*.29,.57,.135);
        if (style === 1 || style === 4) dot(hair,.13,j*.305,.74,-.055);
        if (style === 2 || style === 5)
          c(accent,.108,.28,j*.238,.824,0,.01).rotation.z = -j*.38;
      }
      if (ninja) {
        box(g, accent,.596,.166,.155,0,.308,.212,.046);
        b(accent,.64,.094,.07,0,.648,.231);
        b(gold,.085,.085,.03,0,.652,.281).rotation.z = Math.PI/4;
      } else {
        b(clay,.085,.022,.02,0,.334,.263);
        for (const j of [-1,0,1])
          b(hair,.162,.19,.12,j*.161,.641,.219).rotation.z = .27 + j*.15;
      }
      if (style >= 3) {
        dot(hair,.156,0,.862,-.08);
        b(gold,.231,.05,.21,0,.797,-.06);
      }
    }
    return true;
  }
  switch (kind) {
    case "clock":
      b("#d5953d", 0.34, 0.64, 0.29, 0, 0.32);
      for (const x of [-0.11, 0, 0.11])
        b(ink, 0.042, 0.28, 0.03, x, 0.18, 0.15);
      for (const y of [0.36, 0.74]) b(gold, 0.44, 0.065, 0.38, 0, y);
      b(ink, 0.39, 0.34, 0.31, 0, 0.55);
      disc(white, 0.156, 0, 0.55, 0.17);
      b(ink, 0.03, 0.13, 0.02, 0, 0.6, 0.21);
      b(ink, 0.1, 0.03, 0.02, 0.04, 0.55, 0.21);
      c(teal, 0.276, 0.35, 0, 0.947, 0, 0.018);
      dot(gold, 0.04, 0, 1.14);
      break;
    case "column":
      base(slate);
      c(stone, 0.135, 0.62, 0, 0.5, 0, 0.086);
      b(gold, 0.32, 0.09, 0.3, 0, 0.81);
      c(ink, 0.105, 0.2, 0, 0.95, 0, 0.068);
      dot(ink, 0.07, 0, 1.09);
      for (const j of sides) dot("#9a612b", 0.115, j * 0.3, 0.22);
      break;
    case "obelisk":
      base();
      c(white, 0.23, 0.68, 0, 0.52, 0, 0.08);
      c(gold, 0.09, 0.17, 0, 0.94, 0, 0);
      for (const j of sides) b(slate, 0.13, 0.29, 0.24, j * 0.28, 0.31);
      b(red, 0.14, 0.05, 0.04, 0, 0.44, 0.19);
      b(red, 0.05, 0.15, 0.04, 0, 0.44, 0.19);
      break;
    case "guards":
      base(slate);
      for (const j of [-1, 0, 1]) {
        const x = j * 0.24;
        b(red, 0.19, 0.29, 0.21, x, 0.34);
        dot(stone, 0.085, x, 0.54);
        b(ink, 0.21, 0.25, 0.22, x, 0.71);
        b(white, 0.18, 0.055, 0.22, x, 0.32);
      }
      break;
    case "dome":
    case "portico":
      b(stone, 0.95, 0.1, 0.48, 0, 0.05);
      b(slate, 0.79, 0.36, 0.25, 0, 0.26, -0.09);
      for (const j of [-3, -1, 1, 3])
        c(white, 0.055, 0.39, j * 0.12, 0.28, 0.16);
      b(gold, 0.94, 0.075, 0.47, 0, 0.5);
      if (kind === "dome") {
        c(white, 0.226, 0.16, 0, 0.59);
        dot(teal, 0.22, 0, 0.68);
        dot(gold, 0.055, 0, 0.92);
      } else roof(0, 0.63, 0.94, "#bf6334");
      break;
    case "rotunda":
      c(stone, 0.39, 0.1, 0, 0.06);
      c(plum, 0.29, 0.38, 0, 0.29);
      for (let j = 0; j < 8; j++)
        c(
          white,
          0.043,
          0.4,
          0.31 * Math.cos(j * 0.785),
          0.3,
          0.31 * Math.sin(j * 0.785),
        );
      c(gold, 0.405, 0.26, 0, 0.62, 0, 0.03);
      break;
    case "courtyard":
      wing(0, 0.82, 0.5, stone, slate);
      for (const j of sides) b(white, 0.18, 0.28, 0.5, j * 0.34, 0.14, 0.12);
      c(blue, 0.16, 0.05, 0, 0.04, 0.24);
      dot(white, 0.064, 0, 0.13, 0.24);
      break;
    case "manor":
      wing(0, 0.79, 0.42, clay, ink);
      for (const j of sides) {
        b(red, 0.21, 0.69, 0.31, j * 0.32, 0.35);
        roof(j * 0.32, 0.75, 0.22, ink);
      }
      door(0, 0.17);
      b(gold, 0.17, 0.06, 0.05, 0, 0.26, 0.18);
      break;
    case "flagship":
      wing(0, 0.92, 0.39, white, gold);
      wing(0, 0.41, 0.55, stone, slate);
      door(0, 0.18);
      c(ink, 0.025, 0.43, 0, 0.78);
      b(red, 0.31, 0.17, 0.05, 0.15, 0.91);
      break;
    case "castle":
    case "keep":
      b(kind === "keep" ? slate : clay, 0.8, 0.4, 0.34, 0, 0.2);
      for (const j of sides) {
        if (kind === "castle") {
          c(stone, 0.16, 0.56, 0.32 * j, 0.28);
          c(blue, 0.21, 0.31, 0.32 * j, 0.72, 0, 0);
        } else {
          b(ink, 0.25, 0.66, 0.39, 0.32 * j, 0.33);
          for (const k of sides)
            b(slate, 0.085, 0.14, 0.37, 0.32 * j + k * 0.09, 0.71);
        }
      }
      b(kind === "keep" ? gold : ink, 0.17, 0.27, 0.025, 0, 0.135, 0.18);
      break;
    case "arch":
      for (const j of sides) {
        b(stone, 0.18, 0.53, 0.34, 0.3 * j, 0.27);
        b(clay, 0.23, 0.1, 0.4, 0.3 * j, 0.52);
      }
      ring(g, gold, 0.3, 0.087, 0, 0.54, 0, Math.PI);
      break;
    case "church":
      wing(-0.1, 0.56, 0.35, white, red);
      roof(-0.1, 0.47, 0.55, red);
      b(stone, 0.27, 0.65, 0.31, 0.25, 0.33);
      c(ink, 0.208, 0.42, 0.25, 0.86, 0, 0);
      door(0.25, 0.17);
      break;
    case "tudor":
      b(white, 0.62, 0.51, 0.32, 0, 0.26);
      roof(0, 0.63, 0.76, clay);
      for (const j of sides)
        b(ink, 0.06, 0.6, 0.027, j * 0.15, 0.26, 0.17).rotation.z = j * 0.52;
      b(ink, 0.65, 0.06, 0.36, 0, 0.51);
      b(clay, 0.11, 0.42, 0.15, 0.21, 0.65, -0.04);
      break;
    case "terrace":
      for (const j of [-1, 0, 1]) {
        const x = j * 0.29,
          h = j === 0 ? 0.61 : 0.45;
        wing(x, 0.27, h, [teal, red, gold][j + 1], white);
        door(x, 0.18);
      }
      break;
    case "antenna":
      c(slate, 0.116, 0.84, 0, 0.42);
      for (const j of [0, 1, 2])
        c(j === 1 ? blue : ink, 0.245, 0.099, 0, 0.63 + j * 0.12);
      c(white, 0.03, 0.22, 0, 1);
      dot(red, 0.045, 0, 1.115);
      break;
    case "roundhouse":
      for (let i = 0; i < 5; i++)
        c(i % 2 ? ink : teal, 0.34, 0.122, 0, 0.07 + i * 0.124);
      c(white, 0.365, 0.07, 0, 0.66);
      c(blue, 0.2, 0.08, 0, 0.73);
      break;
    case "factory":
      b(clay, 0.9, 0.36, 0.37, 0, 0.18);
      for (let j = -1; j <= 1; j++)
        b(ink, 0.31, 0.09, 0.39, j * 0.29, 0.4).rotation.z = 0.36;
      b(clay, 0.155, 0.92, 0.21, 0.23, 0.46);
      b(stone, 0.18, 0.074, 0.24, 0.23, 0.91);
      b(gold, 0.75, 0.08, 0.03, 0, 0.17, 0.2);
      break;
    case "cubes":
      for (const [x, y, col] of [
        [-0.21, 0.18, blue],
        [0.18, 0.18, red],
        [0.04, 0.53, gold],
      ]) {
        b(col, 0.37, 0.35, 0.36, x, y);
        b(ink, 0.18, 0.16, 0.02, x, y, 0.19);
      }
      break;
    case "bus":
      b(red, 0.9, 0.58, 0.34, 0, 0.37);
      for (const y of [0.32, 0.56])
        for (const j of [-1, 0, 1]) b(ink, 0.205, 0.134, 0.36, j * 0.26, y);
      for (const j of sides) disc(ink, 0.106, j * 0.28, 0.11, 0.18);
      b(white, 0.89, 0.04, 0.35, 0, 0.43);
      break;
    case "radio":
      b("#748447", 0.77, 0.48, 0.31, 0, 0.26);
      b(ink, 0.45, 0.45, 0.21, 0, 0.69);
      disc(ink, 0.17, -0.16, 0.26, 0.16);
      disc(gold, 0.078, 0.19, 0.32, 0.18);
      b(white, 0.17, 0.05, 0.02, 0.19, 0.17, 0.16);
      // A folding handle and aerial.
      b(stone, 0.32, 0.32, 0.22, 0, 0.69);
      b(ink, 0.032, 0.6, 0.04, -0.37, 0.66).rotation.z = 0.25;
      break;
    case "plane":
      b(white, 0.18, 0.9, 0.22, 0, 0.49);
      b(blue, 1, 0.18, 0.15, 0, 0.54, 0.09);
      b(red, 0.45, 0.13, 0.21, 0, 0.13);
      dot(blue, 0.091, 0, 0.87, 0.08);
      for (const j of sides) b(ink, 0.09, 0.26, 0.08, j * 0.28, 0.54, 0.16);
      break;
    case "stadium":
      c(leaf, 0.35, 0.1, 0, 0.06);
      ring(g, slate, 0.35, 0.117, 0, 0.14, 0).rotation.x = Math.PI / 2;
      ring(g, white, 0.35, 0.085, 0, 0.22, 0).rotation.x = Math.PI / 2;
      b(stone, 0.085, 0.03, 0.3, 0, 0.12);
      g.scale.z = 0.7;
      break;
    case "cricket":
      c(leaf, 0.4, 0.08, 0, 0.04);
      dot(red, 0.17, 0.19, 0.24, 0.1);
      b(stone, 0.23, 0.62, 0.13, -0.12, 0.36).rotation.z = -0.4;
      b(blue, 0.09, 0.32, 0.1, 0.06, 0.77).rotation.z = -0.4;
      break;
    case "crown":
      c(gold, 0.27, 0.23, 0, 0.16);
      dot(red, 0.25, 0, 0.32);
      for (const j of [-1, 0, 1]) {
        b(gold, 0.1, 0.42, 0.1, j * 0.24, 0.41, 0.18).rotation.z = -j * 0.45;
        dot(gold, 0.087, j * 0.33, 0.63, 0.18);
      }
      disc(blue, 0.072, 0, 0.25, 0.285);
      break;
    case "bust":
      base();
      c(plum, 0.33, 0.25, 0, 0.32, 0, 0.13);
      dot(stone, 0.214, 0, 0.64);
      dot(ink, 0.206, 0, 0.75, -0.05);
      break;
    case "goblet":
      c(gold, 0.25, 0.09, 0, 0.07);
      c(gold, 0.069, 0.4, 0, 0.27);
      c(gold, 0.11, 0.38, 0, 0.58, 0, 0.32);
      for (const j of sides) ring(g, gold, 0.134, 0.04, j * 0.27, 0.6, 0);
      c(clay, 0.25, 0.03, 0, 0.78);
      break;
    case "jewel":
      base(plum);
      c(teal, 0.03, 0.39, 0, 0.39, 0, 0.38);
      c("#76eaff", 0.38, 0.16, 0, 0.665, 0, 0.235);
      break;
    case "tea":
      c(white, 0.44, 0.06, 0, 0.05);
      c(white, 0.21, 0.41, 0, 0.3, 0, 0.31);
      ring(g, white, 0.12, 0.045, 0.31, 0.32, 0);
      c("#ae5124", 0.264, 0.018, 0, 0.51);
      c(blue, 0.27, 0.06, 0, 0.31);
      break;
    case "book":
      for (const j of sides) {
        b(red, 0.4, 0.64, 0.13, j * 0.21, 0.37).rotation.y = j * 0.35;
        b(white, 0.35, 0.56, 0.13, j * 0.2, 0.37, 0.045).rotation.y = j * 0.35;
        for (const y of [0.34, 0.46, 0.58])
          b(ink, 0.24, 0.031, 0.02, j * 0.2, y, 0.12).rotation.y = j * 0.35;
      }
      break;
    case "pencil":
      for (const j of [-1, 0, 1]) {
        const x = 0.21 * j,
          h = j === 0 ? 0.78 : 0.55;
        c([red, gold, teal][j + 1], 0.102, h, x, h / 2);
        c(stone, 0.102, 0.2, x, h + 0.1, 0, 0);
        dot(ink, 0.033, x, h + 0.19);
      }
      break;
    case "landscape":
    case "portrait": {
      const wide = kind === "landscape",
        w = wide ? 0.91 : 0.59,
        h = wide ? 0.61 : 0.83;
      b(gold, w, h, 0.16, 0, 0.45);
      b(wide ? blue : plum, w - 0.13, h - 0.13, 0.04, 0, 0.45, 0.1);
      if (wide) {
        disc(gold, 0.087, 0.21, 0.55, 0.14);
        for (const j of sides) c(leaf, 0.19, 0.29, 0.16 * j, 0.365, 0.14, 0);
      } else {
        disc(stone, 0.128, 0, 0.55, 0.14);
        c(ink, 0.183, 0.21, 0, 0.266, 0.135, 0.086);
      }
      break;
    }
    case "palette":
      disc("#e4a764", 0.389, 0, 0.43, 0);
      [red, gold, leaf, blue, plum].forEach((col, j) =>
        disc(
          col,
          0.083,
          0.27 * Math.cos(j * 1.1),
          0.43 + 0.27 * Math.sin(j * 1.1),
          0.05,
        ),
      );
      b(ink, 0.065, 0.84, 0.065, 0.12, 0.44, 0.145).rotation.z = -0.75;
      dot(red, 0.09, 0.42, 0.76, 0.14);
      break;
    case "wheel":
      ring(g, ink, 0.374, 0.042, 0, 0.5, 0);
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        if (j < 4) b(white, 0.03, 0.73, 0.04, 0, 0.5).rotation.z = a;
        dot(
          j % 2 ? red : gold,
          0.076,
          0.38 * Math.sin(a),
          0.5 + 0.38 * Math.cos(a),
        );
      }
      for (const j of sides)
        b(blue, 0.064, 0.55, 0.06, j * 0.12, 0.24, 0.1).rotation.z = j * 0.48;
      break;
    case "grove":
      c(leaf, 0.39, 0.055, 0, 0.035);
      for (const j of [-1, 0, 1]) {
        const h = j === 0 ? 0.85 : 0.52;
        c(clay, 0.05, 0.31, 0.26 * j, 0.16);
        c(j ? "#06926b" : leaf, 0.217, h, 0.26 * j, 0.19 + h / 2, 0, 0);
      }
      break;
    case "market":
      b(clay, 0.76, 0.27, 0.35, 0, 0.16);
      for (const j of sides) b(ink, 0.052, 0.4, 0.05, j * 0.34, 0.44);
      for (let j = -2; j <= 2; j++)
        b(j % 2 ? white : red, 0.18, 0.13, 0.46, 0.18 * j, 0.62).rotation.x =
          0.2;
      break;
    case "fountain":
      c(white, 0.425, 0.14, 0, 0.08);
      c(blue, 0.38, 0.03, 0, 0.16);
      c(stone, 0.085, 0.55, 0, 0.36);
      c(teal, 0.08, 0.18, 0, 0.5, 0, 0.288);
      dot(blue, 0.123, 0, 0.73);
      break;
    case "sail":
      c(blue, 0.43, 0.07, 0, 0.04);
      b(red, 0.82, 0.17, 0.31, 0, 0.16);
      b(ink, 0.04, 0.74, 0.04, 0, 0.59);
      for (const j of sides)
        c(
          j < 0 ? gold : white,
          0.167,
          j < 0 ? 0.46 : 0.64,
          j * 0.18,
          j < 0 ? 0.51 : 0.6,
          0,
          0,
        );
      break;
    default:
      return false;
  }
  return true;
}
