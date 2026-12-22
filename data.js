export const colors = [
  "#19b4a0",
  "#fb9940",
  "#ab75e8",
  "#3686ff",
  "#f25977",
  "#ffc137",
  "#32be71",
  "#5560da",
];
export const tiles = `सुरुवात|Start|start
कुलाबा|Colaba|house
ताज हॉटेल|Taj Hotel|taj
संधी|Chance|chance
गेटवे|Gateway|gate
चर्चगेट|Churchgate|train
मरीन ड्राइव्ह|Marine Drive|tower
गिरगाव|Girgaon|beach
तुरुंग|Jail|jail
भायखळा|Byculla|house
राणीची बाग|Rani Baug|park
खजिना|Treasure|chest
लालबाग|Lalbaug|temple
दादर|Dadar|train
शिवाजी पार्क|Shivaji Park|park
माहीम|Mahim|fort
विश्रांती|Free Parking|car
वांद्रे|Bandra|house
सी लिंक|Sea Link|bridge
संधी|Chance|chance
जुहू|Juhu|beach
अंधेरी|Andheri|train
वर्सोवा|Versova|house
गोरेगाव|Goregaon|tower
तुरुंगात जा|Go to Jail|police
पवई|Powai|tower
घाटकोपर|Ghatkopar|house
खजिना|Treasure|chest
चेंबूर|Chembur|house
सीएसएमटी|CSMT|train
फोर्ट|Fort|fort
नरीमन पॉइंट|Nariman Point|tower`
  .split("\n")
  .map((line, i) => {
    const [mr, en, type] = line.split("|"),
      group = Math.floor(i / 4),
      price =
        i % 8 === 0 || i % 8 === 3
          ? 0
          : type === "train"
            ? 2000
            : 1000 + group * 400 + (i % 4) * 100;
    return { mr, en, type, price, group, color: colors[group] };
  });
export const money = (n) => "₹" + n.toLocaleString("en-IN");
export const people = ["#ee4846", "#287efa", "#16b578", "#ffad12"];

export const decks = [
  [
    ["लोकलचा पास", "Local train pass", -300],
    ["लॉटरी लागली!", "Lottery win!", 1500],
    ["वाहतूक दंड", "Traffic fine", -500],
    ["दिवाळी बोनस", "Diwali bonus", 900],
  ],
  [
    ["बँकेचे व्याज", "Bank interest", 600],
    ["दुरुस्ती खर्च", "Repair costs", -700],
    ["गणेशोत्सव बक्षीस", "Festival prize", 1200],
    ["वैद्यकीय खर्च", "Medical bill", -400],
  ],
];

// The bank uses the same valuation as the player's net worth.
export const propertyValue = (g, n) => tiles[n].price * (1 + g.levels[n] / 2);
export function funding(g) {
  const p = g.players[g.turn],
    price = tiles[p.pos].price;
  const assets = g.owners.flatMap((owner, n) =>
    owner === g.turn && n !== p.pos && !debt(g, n) && tiles[n].price ? [n] : [],
  );
  const maximum = assets.reduce((sum, n) => sum + propertyValue(g, n), p.cash);
  return { assets, maximum, price, cash: p.cash, gap: price - p.cash };
}

// Validate the whole selection before releasing any property.
export function sellToBank(g, selection) {
  if (
    !Array.isArray(selection) ||
    !selection.length ||
    selection.length > tiles.length ||
    new Set(selection).size !== selection.length
  )
    return 0;
  const { assets, gap } = funding(g);
  const p = g.players[g.turn];
  if (
    gap <= 0 ||
    g.owners[p.pos] != null ||
    !selection.every((n) => assets.includes(n))
  )
    return 0;
  const credit = selection.reduce((sum, n) => sum + propertyValue(g, n), 0);
  if (credit < gap) return 0;
  for (const n of selection) {
    g.owners[n] = null;
    g.levels[n] = 0;
  }
  p.cash += credit;
  return credit;
}
export function saleLog(selection, credit, mr, en) {
  return [
    mr +
      " · बँकेला विकले · " +
      selection.map((n) => tiles[n].mr).join(", ") +
      " +" +
      money(credit),
    en +
      " sold " +
      selection.map((n) => tiles[n].en).join(", ") +
      " to the bank for " +
      money(credit),
  ];
}

// A lien stays with its tile. Store the full payoff, including the one-time fee.
export const principal = (g, n) => propertyValue(g, n) / 2;
export const payoff = (g, n) =>
  principal(g, n) + Math.round(principal(g, n) / 10);
export const debt = (g, n) => g.loans?.[n] ?? 0;
export function netWorth(g, i) {
  return g.owners.reduce(
    (value, owner, n) =>
      owner === i ? value + propertyValue(g, n) - debt(g, n) : value,
    g.players[i].cash,
  );
}
export function loanAssets(g, repay = false) {
  return g.owners.flatMap((owner, n) =>
    owner === g.turn && tiles[n].price && Boolean(debt(g, n)) === repay
      ? [n]
      : [],
  );
}
export function transactLoan(g, action, selection, purchasing = false) {
  const player = g.players[g.turn],
    repay = action === "repay";
  if (
    g.over ||
    player.out ||
    (!repay && action !== "mortgage") ||
    !Array.isArray(selection) ||
    !selection.length ||
    selection.length > tiles.length ||
    new Set(selection).size !== selection.length
  )
    return 0;
  const allowed = loanAssets(g, repay);
  if (!selection.every((n) => allowed.includes(n))) return 0;
  const amount = selection.reduce(
    (sum, n) => sum + (repay ? debt(g, n) : principal(g, n)),
    0,
  );
  if (repay && amount > player.cash) return 0;
  if (purchasing) {
    const gap = tiles[player.pos].price - player.cash;
    if (repay || gap <= 0 || amount < gap || g.owners[player.pos] != null)
      return 0;
  }
  g.loans ??= Array(tiles.length).fill(0);
  for (const n of selection) g.loans[n] = repay ? 0 : payoff(g, n);
  player.cash += repay ? -amount : amount;
  return amount;
}
export function loanLog(action, selection, amount, mr, en) {
  const repay = action === "repay";
  return [
    mr +
      (repay ? " · कर्ज फेडले −" : " · कर्ज घेतले +") +
      money(amount) +
      " · " +
      selection.map((n) => tiles[n].mr).join(", "),
    en +
      (repay ? " repaid " : " borrowed ") +
      money(amount) +
      " · " +
      selection.map((n) => tiles[n].en).join(", "),
  ];
}
