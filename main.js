import { luckyPanel, offlineDraw } from "./lucky";
import { eventCard, destinationPicker } from "./event-card";
import { worldMap } from "./special-boards.js";
import { word, symbol } from "./languages.js";
import { pickerHTML, setupWorld, landingBoard } from "./world-picker.js";
import { bilingual as bi } from "./data.js";
import {
  modePicker,
  setupMode,
  readLimit,
  budgetPicker,
  setupBudgets,
  readBudgets,
  boardPicker,
  upgradeBuyer,
  offerDialog, propertyVoucherDialog,
  confirmDeal,
  sellDialog,
  rescueDialog,
  rescueAction,
} from "./deals";
import {
  viewBoard,
  defaultBudget,
  diceCount,
  diceTotal,
  rollDice, luckyRound, successor,
  bonusLog,
  atRoundLimit,
  seats,
  passesFor, redeemPass, passLog,
  rentLevel,
  rentFor,
  completeSet,
  holdings,
  cashOut, redeemPropertyVoucher,
  exchange,
  tradeText,
  propertyValue,
  validDeal,
} from "./data";
import { gameSounds } from "./effects.js";
import { receipts } from "./receipts";
import { offer, selectSale, loanDialog } from "./bank";
import { online } from "./online";
const solo = new URLSearchParams(location.search).has("solo");
const linkedBoard = solo ? null : landingBoard(location.search);
import "@fontsource/mukta/700.css";
import "@fontsource/mukta/800.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/800.css";
import "./style.css";
import { guide, portfolio, rentLadder } from "./handbook";
import {
  createElement,
  Users,
  Volume2,
  VolumeX,
  BookOpen,
  Settings,
  Plus,
  Minus,
  Maximize,
  Dices,
  Dice5,
  History,
  Ticket,
  Wallet,
  ChartNoAxesCombined,
  Building2,
  X,
  Bot,
  Flag,
} from "lucide";
import {
  tiles,
  people,
  money,
  decks, cardTrip, cardAmount, awardCard, spendSkipRoll, voucherRent, useVoucher,
  transactLoan,
  loanLog,
  debt,
  netWorth, dragonPrice, dragonDeal, dragonOwner, hasAssets, dragonTime, dragonDuration, syncDragonClock,
  sellToBank,
  saleLog,
} from "./data";
const $ = (s) => document.querySelector(s),
  icon = (i) => createElement(i).outerHTML;
const dialog = $("dialog"),
  roll = $("#roll");
const names = people.map((_, i) => [
  "खेळाडू " + (i + 1).toLocaleString("mr-IN"),
  "Player " + (i + 1),
]);
const avatar = (
  i,
) => s?.players[i]?.character ? portrait(s.players[i].character,i) : `<svg class="avatar" viewBox="0 0 40 44" aria-hidden="true">
<path fill="${people[i]}" d="M3 43q0-16 17-16t17 16z"/>
<rect x="5" y="6" width="30" height="29" rx="13" fill="#362039"/>
<rect x="7" y="10" width="26" height="23" rx="10" fill="${["#f8ae77", "#c97e4f", "#ffbc86", "#e79860"][i % 4]}"/>
<path fill="${people[i]}" d="M3 15Q3 1 20 1t17 14z"/><rect x="1" y="12" width="38" height="5" rx="2.5" fill="${people[i]}"/>
<circle cx="20" cy="8" r="2.7" fill="white"/>
<path d="M14 21v2m12-2v2m-9 4q3 3 6 0" fill="none" stroke="#241926" stroke-width="2.5" stroke-linecap="round"/></svg>`;
// The lobby is a display-only board. Room creation sends only the picker's ID.
if (!solo) {
  viewBoard({ edition: { ...worldMap, id: "preview", native: "World Tycoon", currency: "INR" } });
}
const sounds = gameSounds();
const { tone } = sounds;
const notices = receipts(avatar, names, solo, sounds.transaction, (kind,rows)=>react(kind,rows));
let busy = false,
  s,
  scale = 1;
function tools() {
  $("#tools").innerHTML = [sounds.enabled ? Volume2 : VolumeX, BookOpen, Settings]
    .map(
      (i, j) =>
        '<button aria-label="' +
        (solo
          ? ["आवाज Sound", "खेळ शिकूया Learn the game", "सेटिंग्ज Settings"]
          : ["Sound", "Learn the game", "Settings"])[j] +
        '">' +
        icon(i) +
        "</button>",
    )
    .join("");
  let [vol, help, set] = $("#tools").children;
  vol.onclick = () => {
    sounds.toggle();
    tools();
    tone(660);
  };
  help.id = "guide-button";
  help.innerHTML += bi("खेळ शिकूया", "Learn the game");
  help.onclick = () => guide(modal, dialog);
  set.onclick = settings;
  set.disabled = busy;
  set.hidden = !solo;
}
tools();
$("#zoom").innerHTML = [Plus, Minus, Maximize]
  .map(
    (i, j) =>
      '<button aria-label="' +
      ["Zoom in", "Zoom out", "Fit"][j] +
      '">' +
      icon(i) +
      "</button>",
  )
  .join("");
let stage = $("#stage");
stage.after($("#zoom"));
function zoom(v) {
  scale = Math.max(1, Math.min(2.5, v));
  $("#board").style.width = scale * 100 + "cqmin";
  stage.scrollTo(
    (stage.scrollWidth - stage.clientWidth) / 2,
    (stage.scrollHeight - stage.clientHeight) / 2,
  );
}
Array.from($("#zoom").children).forEach(
  (b, i) => (b.onclick = () => zoom(i === 2 ? 1 : scale + (i ? -0.25 : 0.25))),
);
function modal(title, html, actions = [], lock = false) {
  dialog.innerHTML =
    (lock
      ? ""
      : '<button class="close" aria-label="Close">' + icon(X) + "</button>") +
    "<h2>" +
    title +
    "</h2>" +
    html +
    "<footer>" +
    actions
      .map(
        ([label], i) => '<button data-index="' + i + '">' + label + "</button>",
      )
      .join("") +
    "</footer>";
  dialog.oncancel = (e) => {
    if (lock) e.preventDefault();
  };
  dialog.onclick = (e) => {
    let b = e.target.closest("button");
    if (!b) return;
    if (b.className === "close") dialog.close();
    else if (b.dataset.index != null) {
      dialog.close();
      actions[b.dataset.index][1]();
    }
  };
  dialog.showModal();
}
const para = (m, e) => "<p>" + bi(m, e) + "</p>";
function settings() {
  if (!solo) return;
  if (busy) return;
  modal(
    bi("नवीन खेळ", "New game"),
    pickerHTML + modePicker() +
      boardPicker(s.size ?? 9) +
      "<label>" +
      bi("एकूण खेळाडू", "Total players") +
      '<select id="total">' +
      seats
        .map(
          (n) =>
            "<option " +
            (n === s.players.length ? "selected" : "") +
            ">" +
            n +
            "</option>",
        )
        .join("") +
      "</select></label><label>" +
      bi("मानवी खेळाडू", "Local human players") +
      '<select id="human"></select></label><div id="nicknames"></div>' +
      '<label>' + bi("खेळाचा क्रम", "Turn order") +
      '<select id="turn-order" aria-label="Turn order"><option value="lucky">Lucky Dice</option><option value="seat">Seat order</option></select></label>' +
      budgetPicker() +
      para(
        "नवीन खेळ सुरू केल्यास सध्याची प्रगती मिटेल.",
        "Starting over replaces this game.",
      ),
    [
      [
        bi("सुरू करा", "Start new game"),
        () =>
          start(
            +$("#total").value,
            +$("#human").value,
            Array.from(dialog.querySelectorAll("#nicknames input"), (input) =>
              cleanName(input.value),
            ),
            +$("#board-size").value,
            readLimit(dialog),
            readBudgets(dialog).budgets,
            dialog.querySelector(".world-picker").edition,
            $("#turn-order").value,
          ),
      ],
    ],
  );
  setupMode(dialog);
  const prior = s.players.map(p=>p.nickname);
  const fillNames = () => {
    const inputs = $("#nicknames");
    inputs.querySelectorAll("input").forEach((input,i)=> prior[i]=input.value);
    const looks = offlineLooks();
    inputs.innerHTML = Array.from(
      { length: +$("#human").value },
      (_, i) =>
        '<div class="local-seat"><label>' +
        bi("खेळाडू " + (i + 1), "Name (optional)") +
        '<input maxlength="16" placeholder="' +
        (i === 0 ? "सिद्धांत" : "Player " + (i + 1)) +
        '"></label><button type="button" class="local-character"></button></div>',
    ).join("");
    inputs.querySelectorAll(".local-seat").forEach((row,i)=>{
      row.querySelector("input").value = prior[i] ?? "";
      localCharacterButton(row.querySelector("button"),i,looks[i]);
    });
  };
  $("#human").onchange = fillNames;
  let fill = () => {
    $("#human").innerHTML = Array.from(
      { length: +$("#total").value },
      (_, i) =>
        "<option " +
        (i + 1 === Math.min(s.humans, +$("#total").value) ? "selected" : "") +
        ">" +
        (i + 1) +
        "</option>",
    ).join("");
    fillNames();
  };
  $("#total").onchange = fill;
  fill();
  setupBudgets(dialog, $("#total"), dialog.querySelector("footer button"));
  setupWorld(dialog,s.edition);
}
await Promise.all([
  document.fonts.load("800 40px Mukta", "मुंबई"),
  document.fonts.load("800 40px Outfit", "Test"),
]);
const { sync, interact, toss, walk, previewBoard, react, resetEmotes } = await import("./scene");
const { portrait, characterButton, localCharacterButton, offlineLooks } = await import("./studio.js");
const owned = (i) => tiles.map((_, n) => n).filter((n) => s.owners[n] === i);
const cost = (n) => tiles[n].price / 2,
  rent = (n) => rentFor(s, n);
function net(i) {
  return netWorth(s, i);
}
function localLoan(action, assets) {
  const amount = transactLoan(s, action, assets, busy && !s.rescue);
  if (!amount) return;
  log(...loanLog(action, assets, amount, ...names[s.turn], tiles));
  if (!busy || s.rescue) save();
}
function save() {
  localStorage.setItem("mum-v1", JSON.stringify(s));
}
function log(m, e, i = s.turn) {
  s.logs.unshift([m, e, i]);
  s.logs.length = Math.min(30, s.logs.length);
  render();
}
const cleanName = (value) =>
  String(value ?? "")
    .normalize()
    .replace(/[^\p{L}\p{M}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 16);
function start(
  total = 4,
  humans = 1,
  nicknames = [],
  size = 9,
  roundLimit = null,
  budgets = [],
  edition,
  orderMode = "prompt",
) {
  viewBoard({ size, edition });
  notices.reset();
  resetEmotes();
  const looks = offlineLooks();
  s = {
    edition,
    size,
    roundLimit,
    dragonPrice: 3 * (budgets.length ? Math.max(...budgets) : defaultBudget),
    players: names
      .slice(0, total)
      .map((_, i) => ({
        cash: budgets[i] ?? defaultBudget,
        pos: 0,
        nickname: nicknames[i],
        ...(i < humans && looks[i] && {character: looks[i]}),
      })),
    owners: Array(tiles.length).fill(null),
    levels: Array(tiles.length).fill(0),
    logs: [],
    ...(orderMode === "prompt" && { pendingLucky: true }),
    turn: 0,
    round: 1,
    humans,
  };
  log("खेळ सुरू झाला!", "Game started!", -1);
  if (orderMode === "lucky") beginLucky();
  else save();
}
let showLucky, rollLucky;
function beginLucky() {
  busy = true;
  delete s.pendingLucky;
  s.opening ??= luckyRound([s.players.map((_, i) => i)], Date.now());
  render();
  const users = s.players.map((_, i) => names[i][1]);
  showLucky ??= luckyPanel(() => rollLucky());
  rollLucky = offlineDraw(s, users, showLucky, save, () => {
    busy = false;
    const order = s.order.map(i => users[i]).join(" → ");
    log("खेळाचा क्रम · " + order, "Lucky Dice · " + order, -1);
    save();
    if (s.turn >= s.humans) play();
  });
}
function wallet(cash) {
  if (cash <= 0) return "";
  let rest = cash;
  return (
    '<div class="wallet">' +
    [500, 200, 100, 50, 20, 10, 5, 2, 1]
      .map((v, i) => {
        let count = Math.floor(rest / v);
        rest %= v;
        return count > 0
          ? '<div style="--note:' +
              [
                "#5b9877",
                "#da9341",
                "#7363bd",
                "#389db4",
                "#b56c42",
                "#cd5f89",
                "#927552",
                "#65859e",
                "#80926c",
              ][i] +
              '"><b>' + symbol(s.edition?.currency) +
              v +
              "</b> × " +
              count +
              "</div>"
          : "";
      })
      .join("") +
    "</div>"
  );
}
let clockOffset = 0, dragonTick;
function dragonClock(player) {
  return dragonDuration(dragonTime(player, Date.now() + clockOffset));
}
function updateDragonTimers() {
  clearTimeout(dragonTick);
  const i = dragonOwner(s);
  const profile = dialog.open && dialog.querySelector(".dragon-asset");
  if (profile) {
    const seat = solo ? Number(profile.dataset.seat) :
      s.players.findIndex((_,j)=>names[j][1]===profile.dataset.user);
    const p = s.players[seat];
    if (p) {
      profile.querySelector("time").textContent = dragonClock(p);
      profile.querySelector(".dragon-value").textContent = p.dragon ? money(p.dragon) : "";
      profile.classList.toggle("holding", !!p.dragon);
    } else profile.hidden = true;
  }
  if (i < 0 || s.over) return;
  const p = s.players[i];
  const time = document.querySelector(`#players [data-seat="${i}"] .dragon-time`);
  if (time) time.textContent = dragonClock(p);
  dragonTick = setTimeout(updateDragonTimers, 1000 - dragonTime(p,Date.now()+clockOffset)%1000);
}
function playerProfile(i) {
  const player = s.players[i];
  const perks = [
    [player.skipVouchers, "चाल वगळण्याचे कूपन", "Skip Roll vouchers"],
    [player.upgradeVouchers, "मोफत स्तरवाढ", "Free upgrade vouchers"],
    [player.swapVouchers, "कार्ड अदलाबदल", "Card swap vouchers"],
    [player.vouchers, "५०% भाडे कूपन", "50% rent vouchers"],
  ].filter(([count]) => count).map(([count, mr, en]) =>
    bi(mr + " × " + count, en + " × " + count)
  );
  player.passes?.forEach((count, j) => {
    if (count && !s.players[j].out)
      perks.push(bi(names[j][0] + " · भाडेमाफी पास " + count, count + " rent passes from " + names[j][1]));
  });
  return `<div class="profile-body" tabindex="0">
    ${solo && i < s.humans ? '<button type="button" class="local-character"></button>' : ""}
    <div class="profile-totals">
      <div>${icon(Wallet)}${bi("रोख रक्कम", "Cash balance")}<strong>${money(player.cash)}</strong></div>
      <div>${icon(ChartNoAxesCombined)}${bi("एकूण संपत्ती", "Net worth")}<strong>${money(net(i))}</strong></div>
    </div>
    <div class="dragon-asset" data-seat="${i}">
      🐉 ${bi("ड्रॅगनसोबतचा वेळ","Dragon Time")}
      <span class="dragon-value"></span><time></time>
    </div>
    ${wallet(player.cash)}
    ${perks.length ? `<section class="profile-perks">
      <h3>${icon(Ticket)}${bi("कूपन आणि पास", "Vouchers & passes")}</h3>
      <div>${perks.join("")}</div>
    </section>` : ""}
    ${portfolio(owned(i), s, i)}
  </div>`;
}

async function localAction(action, assets) {
  if (action === "buyDragon" || action === "sellDragon") {
    const entry = dragonDeal(s,action,...names[s.turn]);
    if (entry) { log(...entry); save(); }
    return;
  }
  if (action === "skipRoll") return play(true);
  if (action === "freeUpgrade" || action === "swap") {
    const entry = redeemPropertyVoucher(s, action, assets, names.map(pair => pair[1]));
    if (!entry) return;
    log(...entry);
  } else if (action === "cashOut") {
    const credit = cashOut(s, assets);
    if (credit) log(...saleLog(assets, credit, ...names[s.turn], tiles));
  } else if (action === "offer") {
    if (!validDeal(s, assets)) return;
    const users = names.map((pair) => pair[1]);
    const value = (side) =>
      side.cash + side.cards.reduce((v, n) => v + propertyValue(s, n), 0);
    const accepted =
      assets.to < s.humans
        ? await confirmDeal(s, assets, users)
        : value(assets.give) >= value(assets.take);
    if (accepted && exchange(s, assets)) {
      s.transfer = assets;
      log(...tradeText(s, assets, users));
      delete s.transfer;
    } else {
      log("प्रस्ताव नाकारला", users[assets.to] + " declined the offer");
      await choose(
        bi("प्रस्ताव नाकारला", "Offer declined"),
        para(users[assets.to], "No assets changed hands"),
        bi("ठीक", "OK"),
      );
    }
  } else return localLoan(action, assets);
  save();
}
const dragonButton = document.createElement("button");
dragonButton.id = "dragon";
dragonButton.hidden = true;
$("#board").append(dragonButton);
function dragonControl(bankAction) {
  const owner = dragonOwner(s), i = s.turn, p = s.players[i];
  const price = dragonPrice(s);
  const mine = owner === i;
  dragonButton.hidden = false;
  dragonButton.dataset.owner = owner;
  dragonButton.setAttribute("aria-label", "Dragon · " + money(price));
  dragonButton.innerHTML = '<span>' + (owner < 0 ? money(price) : "🐉 P" + (owner+1)) + '</span>';
  dragonButton.onclick = e => {
    e.stopPropagation();
    if (busy || dialog.open) return;
    const action = mine ? "sellDragon" : "buyDragon";
    const allowed = bankAction && (mine || (owner < 0 && p.cash >= price));
    const detail = owner >= 0
      ? para("मालक · "+names[owner][0], "Flying with "+names[owner][1])
      : para("एकच ड्रॅगन · "+money(price), "Free the dragon for "+money(price));
    const hint = !bankAction ? para("तुमच्या चालीत फासे टाकण्यापूर्वी", "Buy or sell before rolling on your turn.")
      : owner < 0 && p.cash < price ? para("आणखी "+money(price-p.cash)+" हवे", "You need "+money(price-p.cash)+" more.") : "";
    modal("🐉 "+bi("ड्रॅगन","Dragon"), detail +
      para("विक्री किंमत · "+money(price), "Sell for "+money(price)+" to return it to the cage.") + hint,
      allowed ? [[mine ? bi("ड्रॅगन विका","Sell dragon") : bi("ड्रॅगन सोडवा","Buy dragon"),()=>bankAction(action)]] : []);
  };
}
function render(
  bankAction = solo && !busy && !s.over ? localAction : null,
  connected,
  seat,
) {
  viewBoard(s);
  const lang = s.edition?.lang || "mr";
  if (document.documentElement.lang !== lang) {
    document.documentElement.lang = lang;
    const link = $(".back-live");
    if (link) link.textContent = lang === "mr" ? "ऑनलाइन · Online" : "Online";
    const help = $("#guide-button");
    help.innerHTML = icon(BookOpen) + bi("खेळ शिकूया","Learn the game");
  }
  names.forEach((pair,i) => {
    pair[0] = word(lang,"Player")+" "+(i+1).toLocaleString(lang === "mr" ? "mr-IN" : "en");
  });
  if (solo && (s.pendingLucky || s.turn >= s.humans)) bankAction = null;

  if (solo)
    s.players.forEach(
      (player, i) =>
        (names[i][1] = cleanName(player.nickname) || "Player " + (i + 1)),
    );
  sync(
    s.players,
    s.owners,
    s.levels.map((_, n) => rentLevel(s, n)),
    names.map((pair, i) =>
      solo && !s.players[i]?.nickname ? pair[0] : pair[1],
    ),
    s.loans,
  );
  dragonControl(bankAction);
  $("#tools").lastChild.disabled = busy;
  const canSell = holdings(s, s.turn, s.players[s.turn].cash <= 0).length > 0;
  const canTrade = s.players.some(
    (p, j) =>
      j !== s.turn &&
      !p.out &&
      connected?.[j] !== false &&
      (holdings(s, s.turn).length || holdings(s, j).length),
  );
  const controls = bankAction && s.players.length > 1 && (canTrade || canSell);
  const {upgradeVouchers = 0, swapVouchers = 0, skipVouchers = 0} = s.players[s.turn];
  const coupons = bankAction && (upgradeVouchers || swapVouchers || skipVouchers);
  $("#players").innerHTML =
    "<h3>" +
    icon(Users) +
    bi("खेळाडू", "Players") +
    (bankAction && owned(s.turn).length
      ? '<button id="loan-bank">' + bi("बँक", "Bank") + "</button>"
      : "") +
    '<b class="round-count">' +
    bi(
      "फेरी " + s.round + (s.roundLimit ? " / " + s.roundLimit : ""),
      s.roundLimit
        ? "Quick · " + s.round + "/" + s.roundLimit
        : "Classic · " + s.round,
    ) +
    "</b></h3>" +
    (coupons ? `<div class="finance-bar voucher-bar">
      ${skipVouchers ? '<button data-coupon="skipRoll">' + bi("चाल वगळा × " + skipVouchers, "Skip Roll × " + skipVouchers) + "</button>" : ""}
      ${upgradeVouchers ? '<button data-coupon="freeUpgrade">' + bi("मोफत स्तरवाढ × " + upgradeVouchers, "Free upgrade × " + upgradeVouchers) + "</button>" : ""}
      ${swapVouchers ? '<button data-coupon="swap">' + bi("अदलाबदल × " + swapVouchers, "Swap cards × " + swapVouchers) + "</button>" : ""}
    </div>` : "") +
    (controls
      ? `<div class="finance-bar">
      ${canTrade ? '<button id="make-trade">' + bi("व्यवहार", "Trade") + "</button>" : ""}
      ${canSell ? '<button id="sell-owned" class="' + (s.players[s.turn].cash === 0 ? "urgent" : "") + '">' + bi("मालमत्ता विका", "Sell assets") + "</button>" : ""}
    </div>`
      : "") +
    (s.order ?? s.players.map((_, i) => i))
      .map(
        (i, rank) =>
          '<button data-seat="' + i + '"' +
          (s.order ? ' data-rank="#' + (rank + 1) + '"' : "") +
          ' style="--c:' +
          people[i] +
          '" class="player ' +
          (s.turn === i ? "active" : "") +
          '">' +
          avatar(i) +
          bi(names[i][0], names[i][1]) +
          (i >= s.humans ? icon(Bot) : "") +
          (s.players[i].out
            ? ""
            : '<span class="location">' +
              bi(tiles[s.players[i].pos].mr, tiles[s.players[i].pos].en) +
              "</span>") +
          "<strong>" +
          (s.players[i].out ? "बाद · Out" : money(s.players[i].cash)) +
          "<small>" +
          icon(Building2) +
          owned(i).length +
          (s.players[i].dragon || s.players[i].dragonMs != null
            ? `<span class="dragon-stat${s.players[i].dragon ? " holding" : ""}" title="Dragon Time">🐉 <time class="dragon-time">${dragonClock(s.players[i])}</time></span>`
            : "") +
          "</small></strong></button>",
      )
      .join("");
  updateDragonTimers();
  if (controls || coupons) $("#players").scrollTop = 0;
  for (const button of document.querySelectorAll("[data-coupon]")) {
    button.onclick = async () => {
      const action = button.dataset.coupon;
      if (action === "skipRoll") {
        const yes = await choose(
          bi("चाल वगळायची?", "Skip this roll?"),
          para("एक कूपन वापरा. तुमची जागा बदलणार नाही आणि पुढचा खेळाडू खेळेल.",
            "Spend one voucher to stay here and pass the turn to the next player."),
          bi("चाल वगळा", "Skip Roll"), bi("रद्द करा", "Cancel"),
        );
        if (yes) await bankAction(action);
        return;
      }
      const selection = await propertyVoucherDialog(s, action, names.map(pair => pair[1]));
      if (selection) bankAction(action, selection);
    };
  }
  notices.update(s, solo && s.humans === 1 ? 0 : seat);
  if ($("#make-trade"))
    $("#make-trade").onclick = async () => {
      const d = await offerDialog(
        s,
        names.map((pair) => pair[1]),
        connected,
      );
      if (d) bankAction("offer", d);
    };
  if ($("#sell-owned"))
    $("#sell-owned").onclick = async () => {
      const cards = await sellDialog(s);
      if (cards) bankAction("cashOut", cards);
    };
  const bank = $("#loan-bank");
  if (bank)
    bank.onclick = async () => {
      const choice = await loanDialog(s);
      if (choice) bankAction(choice.action, choice.assets);
    };
  for (const button of document.querySelectorAll("#players .player")) {
    const i = Number(button.dataset.seat);
    if (seat === i) button.classList.add("self");
    button.onclick = () => {
      if (busy) return;
      modal(avatar(i) + bi(...names[i]), playerProfile(i));
      dialog.querySelector(".dragon-asset").dataset.user = names[i][1];
      updateDragonTimers();
      const editor = dialog.querySelector(".local-character");
      if (editor) localCharacterButton(editor, i, s.players[i].character, character => {
        s.players[i].character = character;
        save();
        render();
        dialog.querySelector("h2").innerHTML = avatar(i) + bi(...names[i]);
      });
    };
  }
  roll.disabled = busy;
  roll.innerHTML =
    icon(diceCount(s.size) === 1 ? Dice5 : Dices) +
    (s.over
      ? bi("निकाल", "Results")
      : busy
        ? bi(names[s.turn][0] + " खेळत आहे", "Playing…")
        : solo && !humanLeft()
          ? bi("संगणकाची चाल", "Next bot turn")
          : s.bonus
            ? diceCount(s.size) === 1
              ? bi("६ · पुन्हा टाका", "Six · Roll again")
              : bi("६ + ६ · पुन्हा टाका", "Double six · Roll again")
            : diceCount(s.size) === 1
              ? bi("फासा टाका", "Roll die")
              : bi("फासे टाका", "Roll Dice"));
  if (s.pendingLucky) roll.innerHTML = icon(Dices) + bi("लकी डाइस", "Lucky Dice");
  $("#history").innerHTML =
    "<h3>" +
    icon(History) +
    bi("खेळाचा इतिहास", "Game Log") +
    "</h3><div>" +
    s.logs
      .map(
        ([m, e, i]) =>
          "<article>" +
          (i < 0
            ? icon(Flag)
            : '<i style="background:' + people[i] + '"></i>') +
          bi(m, e) +
          "</article>",
      )
      .join("") +
    "</div>";
}
function details(n) {
  let t = tiles[n],
    o = s.owners[n];
  const group = tiles.flatMap((tile, j) =>
    tile.group === t.group && tile.price ? [j] : [],
  );
  const holder = o ?? s.turn;
  const progress =
    group.filter((j) => s.owners[j] === holder).length + " / " + group.length;
  return t.price
    ? '<div class="stripe" style="background:' +
        t.color +
        '"></div>' +
        para("किंमत " + money(t.price), "Price") +
        rentLadder(t, o == null || debt(s, n) ? null : rentLevel(s, n)) +
        para(
          o == null
            ? "विक्रीसाठी उपलब्ध"
            : names[o][0] + " · स्तर " + rentLevel(s, n),
          o == null
            ? "Available for purchase"
            : names[o][1] + " · Level " + rentLevel(s, n),
        ) +
        (completeSet(s, n)
          ? para("पूर्ण रंगसंच · स्तर ३", "Full set · Level 3 rent")
          : para("रंगसंच · " + progress, "Colour set · " + names[holder][1])) +
        (debt(s, n)
          ? para(
              "तारण · फेड " + money(debt(s, n)),
              "Mortgaged · Repay before earning rent or upgrading",
            )
          : para("बांधकाम " + money(cost(n)), "Upgrade cost"))
    : ["chance", "chest"].includes(t.type)
      ? deckInfo(t.type === "chance" ? 0 : 1)
      : para(
          ...({
            start: ["₹२,००० मिळवा", "Collect ₹2,000"],
            police: ["तुरुंगात जा आणि ₹५०० भरा", "Go to jail and pay ₹500"],
          }[t.type] || ["इथे थांबा", "Rest here"]),
        );
}
function deckInfo(i) {
  const items = decks[i].map(([m, e, v]) =>
    `<li>${bi((m + " " + cardAmount(v)).trim(), e)}</li>`,
  );
  return `<ol class="deck-list">${items.join("")}</ol>`;
}
interact((n) => {
  const picker = document.querySelector("#destination");
  if (picker && !dialog.open) {
    if (Number.isInteger(n) && n !== s.players[s.turn].pos) {
      picker.value = String(n);
      picker.onchange();
      picker.scrollIntoView({ block: "nearest" });
    }
    return;
  }
  if (busy || dialog.open || !s?.players.length) return;
  if (n === "roll") return roll.click();
  // The centre stacks and their matching perimeter tiles share one preview.
  const index = typeof n === "string" ? tiles.findIndex(t => t.type === n) : n;
  const tile = tiles[index];
  if (tile) modal(bi(tile.mr, tile.en), details(index));
});
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const choose = (title, html, yes, no) =>
  new Promise((resolve) =>
    modal(
      title,
      html,
      [[yes, () => resolve(true)], ...(no ? [[no, () => resolve(false)]] : [])],
      true,
    ),
  );
async function settleRent(i, o, n) {
  const tenant = s.players[i],
    owner = s.players[o],
    tile = tiles[n];
  const amount = rent(n),
    fee = money(amount),
    remaining = tenant.cash - amount;
  const [fromMr, fromEn] = names[i],
    [toMr, toEn] = names[o];
  const human = i < s.humans;
  const receipt = `<section class="rent-card" style="--district:${tile.color}">
    <div>${bi(tile.mr, tile.en)}<strong>${fee}</strong></div>
    <div>${avatar(i)}${bi(fromMr, fromEn)}<span class="transfer">→</span>${avatar(o)}${bi(toMr, toEn)}</div>
  </section>`;
  const pay = bi(`${toMr} ला ${fee} द्या`, `Pay ${fee} to ${toEn}`);
  const count = passesFor(s, i, o), half = voucherRent(s);
  const balance =
    half && remaining < 0
      ? para("पूर्ण भाड्यानंतर शिल्लक " + money(remaining), "Balance at full rent " + money(remaining))
      : remaining < 0
      ? '<div class="rent-warning">' +
        (hasAssets(s,i)
          ? para(
              "भाड्यानंतर " +
                money(-remaining) +
                " कमी पडतील. विक्री, व्यवहार किंवा तारण निवडा.",
              "After payment, sell, trade or mortgage assets to cover " +
                money(-remaining) +
                ".",
            )
          : para(
              "भाडे भरल्यास तुम्ही खेळातून बाद व्हाल.",
              "Paying this rent will eliminate you.",
            )) +
        "</div>"
      : para(
          "भाडे भरल्यानंतर शिल्लक " + money(remaining),
          "Balance after payment",
        );
  async function decide(declined = false) {
    const action = await new Promise((resolve) =>
      modal(
        declined
          ? bi("विनंती नाकारली", "Request declined")
          : bi("भाडे देय आहे", "Rent due"),
        receipt + balance + (half
          ? para("कूपन वापरल्यानंतर शिल्लक " + money(tenant.cash - half),
              "Balance with voucher " + money(tenant.cash - half))
          : ""),
        [
          [pay, () => resolve("pay")],
          ...(half ? [[
            '<span class="voucher">' + bi("५०% कूपन वापरा · " + money(half) + " द्या",
              "Use 50% voucher · Pay " + money(half) + " · " + tenant.vouchers + " left") + "</span>",
            () => resolve("useVoucher"),
          ]] : []),
          ...(count
            ? [
                [
                  bi(
                    "पास वापरा · " + count,
                    "Use rent pass · " + count + " left",
                  ),
                  () => resolve("pass"),
                ],
              ]
            : []),
          ...(declined
            ? []
            : [
                [
                  bi("यावेळी भाडेमाफी मागा", "Request a one-time waiver"),
                  () => resolve("ask"),
                ],
              ]),
        ],
        true,
      ),
    );
    if (action === "pass" && redeemPass(s, i, o))
      log(
        ...passLog(
          s,
          i,
          o,
          names.map((pair) => pair[1]),
        ),
      );
    return action;
  }
  if (!human && count && redeemPass(s, i, o)) {
    log(
      ...passLog(
        s,
        i,
        o,
        names.map((pair) => pair[1]),
      ),
    );
    return;
  }
  let choice = human ? await decide() : remaining < 2000 ? "ask" : half ? "useVoucher" : "pay";
  if (choice === "pass") return;
  if (choice === "ask") {
    log(
      `${fromMr} ने भाडेमाफी मागितली`,
      `${fromEn} requested a waiver of ${fee} at ${tile.en}`,
    );
    const waived =
      o < s.humans
        ? await choose(
            avatar(o) + bi(toMr + " चा निर्णय", toEn + " decides"),
            receipt +
              para(
                `${fromMr} ने यावेळी भाडे माफ करण्याची विनंती केली आहे. मान्य कराल का?`,
                `${fromEn} asks to skip rent for this visit. Do you agree?`,
              ),
            bi("यावेळी माफ करा", "Waive this time"),
            bi("भाडे घ्या", "Decline request"),
          )
        : remaining < 2000 && owner.cash >= 2000;
    if (waived) {
      log(
        `${toMr} ने ${fee} भाडे माफ केले`,
        `${toEn} waived ${fromEn}’s rent at ${tile.en} this time`,
        o,
      );
      if (human)
        await choose(
          bi("भाडे माफ झाले!", "Rent waived!"),
          receipt +
            para(
              "यावेळी तुमच्या खात्यातून पैसे कापले जाणार नाहीत.",
              "Your balance stays the same for this visit.",
            ),
          bi("पुढे जा", "Continue"),
        );
      return;
    }
    log(`${toMr} ने विनंती नाकारली`, `${toEn} declined ${fromEn}’s request`, o);
    choice = human ? await decide(true) : half ? "useVoucher" : "pay";
    if (choice === "pass") return;
  }
  if (choice === "useVoucher") {
    const entry = useVoucher(s, names.map(pair => pair[1]));
    if (entry) log(...entry);
    return;
  }
  tenant.cash -= amount;
  owner.cash += amount;
  log(
    `${fromMr} ने ${toMr} ला ${fee} भाडे दिले`,
    `${fromEn} paid ${fee} to ${toEn} at ${tile.en}`,
  );
}

async function turn() {
  let i = s.turn,
    p = s.players[i],
    [m, e] = names[i];
  const resumingPurchase = s.pendingPurchase;
  delete s.pendingPurchase;
  if (s.rescue) return finishTurn(true);
  if (s.pendingDestination) return travelChoice(s.pendingDestination);
  if (!resumingPurchase) {
    const {
      dice,
      steps: sum,
      bonus,
    } = rollDice(s.size, (max) => Math.floor(Math.random() * max));
    s.bonus = bonus;
    render();
    tone(240);
    await toss(dice);
    log(
      m + (dice.length === 1 ? " · फासा " : " · फासे ") + sum,
      e + " rolled " + sum,
    );
    await walkSteps(i, p.pos, sum, true);
  }
  return resolveLanding(resumingPurchase);
}

async function walkSteps(i, from, steps, local = false) {
  const p = s.players[i];
  for (let j = 1; j <= Math.abs(steps); j++) {
    p.pos = (from + j * Math.sign(steps) + tiles.length) % tiles.length;
    await walk(i, p.pos, s.players, j === Math.abs(steps));
    const current = tiles[p.pos];
    $(`#players .player[data-seat="${i}"] .location`).innerHTML =
      bi(current.mr, current.en);
    tone(420 + (j - 1) * 36, 0.07);
    if (local && steps > 0 && !p.pos) {
      p.cash += 2000;
      log(names[i][0] + " · +" + money(2000), names[i][1] + " passed Start");
    }
  }
}

async function travelChoice(card) {
  const i = s.turn, p = s.players[i];
  let destination = 0;
  if (i < s.humans) {
    s.pendingDestination = card;
    save();
    const panel = document.createElement("section");
    panel.className = "panel travel-choice";
    panel.innerHTML = bi(tiles[p.pos].mr, tiles[p.pos].en) + eventCard(s, card);
    roll.hidden = true;
    roll.before(panel);
    destination = await new Promise(resolve => destinationPicker(panel, s, resolve));
    panel.remove();
    roll.hidden = false;
    delete s.pendingDestination;
  }
  const trip = cardTrip(s, card, destination);
  p.pos = trip.to;
  if (trip.start) {
    p.cash += 2000;
    log(names[i][0] + " · +" + money(2000), names[i][1] + " reached Start");
  }
  return resolveLanding();
}

async function resolveLanding(resumingPurchase = false) {
  const i = s.turn, p = s.players[i], human = i < s.humans, [m, e] = names[i];
  let n = p.pos,
    t = tiles[n],
    o = s.owners[n],
    title = bi(t.mr, t.en);
  if (!resumingPurchase) log(m + " · " + t.mr, e + " landed on " + t.en);
  if (debt(s, n)) {
    log(t.mr + " · तारण, भाडे नाही", t.en + " is mortgaged. No rent due.");
  } else if (t.price) {
    if (o != null && o !== i) {
      await settleRent(i, o, n);
    } else if (rentLevel(s, n) < 3) {
      let v = o == null ? t.price : cost(n),
        act = o == null ? ["खरेदी करा", "Buy"] : ["बांधकाम करा", "Upgrade"];
      if (human && p.cash < v) {
        s.pendingPurchase = true;
        save();
        while (p.cash < v && rentLevel(s, n) < 3) {
          const trade = o === i && s.players.some((_, j) => upgradeBuyer(s, j));
          const { summary, enough, sell, skip, canBorrow, borrow } = offer(
            s,
            trade,
          );
          const action = await new Promise((resolve) =>
            modal(
              title,
              summary,
              [
                ...(p.dragon ? [[bi("ड्रॅगन विका","Sell dragon"), () => resolve("sellDragon")]] : []),
                ...(canBorrow ? [[borrow, () => resolve("mortgage")]] : []),
                ...(enough ? [[sell, () => resolve("sell")]] : []),
                ...(trade
                  ? [[bi("व्यवहार", "Trade"), () => resolve("offer")]]
                  : []),
                [skip, () => resolve("skip")],
              ],
              true,
            ),
          );
          if (action === "skip") break;
          if (action === "sellDragon") {
            await localAction(action);
          } else if (action === "offer") {
            const deal = await offerDialog(
              s,
              names.map((pair) => pair[1]),
              null,
              true,
            );
            if (deal) await localAction("offer", deal);
          } else if (action === "mortgage") {
            const choice = await loanDialog(s, true);
            if (!choice) continue;
            localLoan(choice.action, choice.assets);
          } else {
            const selection = await selectSale(s);
            if (!selection) continue;
            const credit = sellToBank(s, selection);
            if (credit) log(...saleLog(selection, credit, m, e, tiles));
          }
          save();
        }
        delete s.pendingPurchase;
      }
      if (rentLevel(s, n) >= 3) {
        log("पूर्ण रंगसंच · स्तर ३", e + " completed the set · Level 3 rent");
      } else if (
        p.cash >= v &&
        (human
          ? await choose(
              title,
              details(n),
              bi(act[0] + " " + money(v), act[1]),
              bi("पुढे जा", "Skip"),
            )
          : p.cash - v > 900)
      ) {
        p.cash -= v;
        if (o == null) s.owners[n] = i;
        else s.levels[n]++;
        log(
          m + " · " + t.mr + " −" + money(v),
          e + (o == null ? " bought " : " upgraded ") + t.en,
        );
      } else if (p.cash < v) log("अपुरे पैसे", e + " has insufficient funds");
    }
  } else if (t.type === "police") {
    p.pos = tiles.length / 4;
    p.cash -= 500;
    log(m + " · तुरुंग −₹500", e + " went to jail");
  } else if (["chance", "chest"].includes(t.type)) {
    const deck = decks[+(t.type === "chest")];
    const card = deck[Math.floor(Math.random() * deck.length)];
    const [a, b, v] = card;
    const amount = cardAmount(v);
    const trip = cardTrip(s, card);
    awardCard(p, card);
    log((a + " " + amount).trim(), (e + " · " + b + " " + amount).trim());
    if (card[3] === "choose") return travelChoice(card);
    if (human)
      await choose(title, eventCard(s, card), bi("ठीक आहे", "Continue"));
    if (trip) {
      if (trip.steps) await walkSteps(i, n, trip.steps, true);
      else p.pos = trip.to;
      return resolveLanding();
    }
  }
  await finishTurn(
    (t.type === "police" || t.type === "jail" ||
      t.type === "chance" ||
      t.type === "chest" ||
      (o != null && o !== i && !debt(s, n))) &&
      p.cash === 0,
  );
}
async function finishTurn(offerAtZero = false) {
  const i = s.turn,
    p = s.players[i],
    [m, e] = names[i];
  while (
    (p.cash < 0 || (offerAtZero && p.cash === 0 && i < s.humans)) &&
    hasAssets(s,i)
  ) {
    s.rescue = true;
    save();
    if (i >= s.humans) {
      if (p.dragon) await localAction("sellDragon");
      else await localAction("cashOut", [owned(i)[0]]);
      continue;
    }
    const action = await rescueDialog(s);
    if (action === "keep") break;
    const assets = await rescueAction(
      s,
      names.map((pair) => pair[1]),
      action,
    );
    if (!assets) continue;
    await localAction(action, assets);
    offerAtZero = false;
  }
  delete s.rescue;
  if (p.cash <= 0 && !hasAssets(s,i)) {
    p.out = true;
    log(m + " बाद", e + " eliminated");
    if (i < s.humans)
      await choose(
        bi("खेळाडू बाद", "Player eliminated"),
        para(e, "No cash or assets left"),
        bi("पुढे जा", "Continue"),
      );
  }
  await delay(500);
  if (s.players.filter((p) => !p.out).length === 1) s.over = true;
  else if (s.bonus && !p.out) log(...bonusLog(s.size, m, e));
  else {
    const next = successor(s);
    if (next.wrapped && atRoundLimit(s)) s.over = true;
    else {
      s.turn = next.seat;
      if (next.wrapped) s.round++;
    }
  }
  if (s.over) syncDragonClock(s);
  if (p.out) delete s.bonus;
  save();
}
function humanLeft() {
  return s.players.slice(0, s.humans).some((p) => !p.out);
}
function resumeClassic() {
  s.roundLimit = null;
  s.over = false;
  syncDragonClock(s);
  s.turn = s.order?.find(i => !s.players[i].out) ?? s.players.findIndex(p => !p.out);
  s.round++;
  s.bonus = false;
  log("क्लासिक खेळ पुढे सुरू", "Continued in Classic mode", -1);
  save();
  if (s.turn >= s.humans && humanLeft()) play();
}
function results() {
  let rank = s.players
    .map((_, i) => i)
    .filter((i) => !s.players[i].out)
    .sort((a, b) => net(b) - net(a));
  modal(
    bi("खेळ संपला", "Game over"),
    (rank.length === 1
      ? para("एकच खेळाडू शिल्लक", "Last player standing")
      : para(
          "क्विक · " + s.round + " फेऱ्या पूर्ण",
          "Quick · Round limit reached. Highest net worth wins.",
        )) +
      rank
        .map((i) =>
          para(
            (net(i) === net(rank[0]) ? "🏆 " : "") +
              names[i][0] +
              " · " +
              money(net(i)),
            names[i][1],
          ),
        )
        .join(""),
    solo
      ? [
          ...(rank.length > 1 && atRoundLimit(s)
            ? [
                [
                  bi("क्लासिकमध्ये पुढे खेळा", "Continue in Classic"),
                  resumeClassic,
                ],
              ]
            : []),
          [bi("नवीन खेळ", "New game"), settings],
        ]
      : [],
  );
}
async function play(skipRoll = false) {
  if (busy) return;
  if (s.over) return results();
  if (s.pendingLucky) return beginLucky();
  const skipped = skipRoll && spendSkipRoll(s, ...names[s.turn]);
  if (skipRoll && !skipped) return;
  busy = true;
  if (s.rescue) render();
  if (skipped) {
    log(...skipped);
    await finishTurn();
  } else await turn();
  while (!s.over && s.turn >= s.humans && humanLeft()) await turn();
  busy = false;
  render();
  if (s.over) results();
}
if (solo) {
  document
    .querySelector("header")
    .insertAdjacentHTML(
      "beforeend",
      '<a class="back-live" href="/">ऑनलाइन · Online</a>',
    );
  roll.onclick = () => play();
  s = JSON.parse(localStorage.getItem("mum-v1"));
  // Retired theme saves use the same tile indices, prices and ownership rules.
  if (s?.edition?.cc === "WT" && s.edition.id !== worldMap.id)
    s.edition = worldMap;
  if (!s) start();
  else {
    // Legacy saves don't contain the purchase time. Count from this load.
    if (!s.over && s.players.some(p=>p.dragon && p.dragonSince == null)) {
      syncDragonClock(s);
      save();
    }
    // Old offline games stopped at 20 before modes existed. Keep the score
    // available and let players resume at the first live seat of round 21.
    if (s.roundLimit === undefined)
      s.roundLimit = s.over && s.round === 20 ? 20 : null;
    render();
    if (s.opening) beginLucky();
    else if (
      !s.over &&
      (s.rescue || s.pendingPurchase || s.pendingDestination || (s.turn >= s.humans && humanLeft()))
    )
      play();
  }
} else {
  s = {
    players: [],
    levels: Array(tiles.length).fill(0),
    owners: Array(tiles.length).fill(null),
  };
  sync(s.players, s.owners, s.levels);
  const landing = await linkedBoard;
  if (landing) previewBoard(landing, 9, true);
  document.documentElement.classList.remove("resolving-board");
  await online({
    characterButton,
    previewBoard,
    landing,
    render(game, users, seat, bankAction, connected, offset = 0) {
      clockOffset = offset;
      s = game;
      users.forEach((name, i) => (names[i][1] = name));
      render(bankAction, connected, seat);
    },
    async motion({ dice, i, from, steps }) {
      busy = true;
      try {
        if (dice) await toss(dice);
        await walkSteps(i, from, dice ? diceTotal(dice) : steps);
      } finally {
        busy = false;
      }
    },
    results,
  });
}
