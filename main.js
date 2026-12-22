import { receipts } from "./receipts";
import { offer, selectSale, loanDialog } from "./bank";
import { online } from "./online";
const solo = new URLSearchParams(location.search).has("solo");
import "@fontsource/mukta/700.css";
import "@fontsource/mukta/800.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/800.css";
import "./style.css";
import { guide, portfolio } from "./handbook";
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
  History,
  Building2,
  X,
  Bot,
  Flag,
} from "lucide";
import {
  tiles,
  people,
  money,
  decks,
  transactLoan,
  loanLog,
  debt,
  netWorth,
  sellToBank,
  saleLog,
} from "./data";
const $ = (s) => document.querySelector(s),
  icon = (i) => createElement(i).outerHTML,
  bi = (m, e) => "<span>" + m + "<small>" + e + "</small></span>";
const dialog = $("dialog"),
  roll = $("#roll");
const names = [
  ["खेळाडू १", "Player 1"],
  ["खेळाडू २", "Player 2"],
  ["खेळाडू ३", "Player 3"],
  ["खेळाडू ४", "Player 4"],
];
const avatar = (
  i,
) => `<svg class="avatar" viewBox="0 0 40 44" aria-hidden="true">
<path fill="${people[i]}" d="M3 43q0-16 17-16t17 16z"/>
<rect x="5" y="6" width="30" height="29" rx="13" fill="#362039"/>
<rect x="7" y="10" width="26" height="23" rx="10" fill="${["#f8ae77", "#c97e4f", "#ffbc86", "#e79860"][i]}"/>
<path fill="${people[i]}" d="M3 15Q3 1 20 1t17 14z"/><rect x="1" y="12" width="38" height="5" rx="2.5" fill="${people[i]}"/>
<circle cx="20" cy="8" r="2.7" fill="white"/>
<path d="M14 21v2m12-2v2m-9 4q3 3 6 0" fill="none" stroke="#241926" stroke-width="2.5" stroke-linecap="round"/></svg>`;
const notices = receipts(avatar, names, solo);
let audio,
  sound = true,
  busy = false,
  s,
  scale = 1;
function tone(hz, d = 0.12) {
  if (!sound) return;
  audio ??= new AudioContext();
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.connect(g);
  g.connect(audio.destination);
  o.frequency.value = hz;
  g.gain.value = 0.09;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d);
  o.start();
  o.stop(audio.currentTime + d);
}
function tools() {
  $("#tools").innerHTML = [sound ? Volume2 : VolumeX, BookOpen, Settings]
    .map(
      (i, j) =>
        '<button aria-label="' +
        ["आवाज Sound", "खेळ शिकूया Learn the game", "सेटिंग्ज Settings"][j] +
        '">' +
        icon(i) +
        "</button>",
    )
    .join("");
  let [vol, help, set] = $("#tools").children;
  vol.onclick = () => {
    sound = !sound;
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
    "<label>" +
      bi("एकूण खेळाडू", "Total players") +
      '<select id="total">' +
      [2, 3, 4]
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
          ),
      ],
    ],
  );
  const fillNames = () => {
    const inputs = $("#nicknames");
    const prior = Array.from(
      inputs.children,
      (l) => l.querySelector("input").value,
    );
    inputs.innerHTML = Array.from(
      { length: +$("#human").value },
      (_, i) =>
        "<label>" +
        bi("खेळाडू " + (i + 1), "Name (optional)") +
        '<input maxlength="16" placeholder="' +
        (i === 0 ? "सिद्धांत" : "Player " + (i + 1)) +
        '"></label>',
    ).join("");
    inputs
      .querySelectorAll("input")
      .forEach(
        (input, i) => (input.value = prior[i] ?? s.players[i]?.nickname ?? ""),
      );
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
}
await Promise.all([
  document.fonts.load("800 40px Mukta", "मुंबई"),
  document.fonts.load("800 40px Outfit", "Test"),
]);
const { sync, interact, toss, walk } = await import("./scene");
const owned = (i) => tiles.map((_, n) => n).filter((n) => s.owners[n] === i);
const cost = (n) => tiles[n].price / 2,
  rent = (n) => (debt(s, n) ? 0 : tiles[n].price * 0.2 * 2 ** s.levels[n]);
function net(i) {
  return netWorth(s, i);
}
function localLoan(action, assets) {
  const amount = transactLoan(s, action, assets, busy);
  if (!amount) return;
  log(...loanLog(action, assets, amount, ...names[s.turn]));
  if (!busy) save();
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
function start(total = 4, humans = 1, nicknames = []) {
  notices.reset();
  s = {
    players: names
      .slice(0, total)
      .map((_, i) => ({ cash: 15000, pos: 0, nickname: nicknames[i] })),
    owners: Array(32).fill(null),
    levels: Array(32).fill(0),
    logs: [],
    turn: 0,
    round: 1,
    humans,
  };
  log("खेळ सुरू झाला!", "Game started!", -1);
  save();
}
function wallet(cash) {
  let rest = cash;
  return (
    para("रोख रक्कम " + money(cash), "Cash balance") +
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
              '"><b>₹' +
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
function render(bankAction = solo && !busy && !s.over ? localLoan : null) {
  if (solo)
    s.players.forEach(
      (player, i) =>
        (names[i][1] = cleanName(player.nickname) || "Player " + (i + 1)),
    );
  sync(
    s.players,
    s.owners,
    s.levels,
    names.map((pair, i) =>
      solo && !s.players[i]?.nickname ? pair[0] : pair[1],
    ),
    s.loans,
  );
  $("#tools").lastChild.disabled = busy;
  $("#players").innerHTML =
    "<h3>" +
    icon(Users) +
    bi("खेळाडू", "Players") +
    (bankAction && owned(s.turn).length
      ? '<button id="loan-bank">' + bi("बँक", "Bank") + "</button>"
      : "") +
    "<b>" +
    bi("फेरी " + s.round, "Round " + s.round) +
    "</b></h3>" +
    s.players
      .map(
        (p, i) =>
          '<button style="--c:' +
          people[i] +
          '" class="player ' +
          (s.turn === i ? "active" : "") +
          '">' +
          avatar(i) +
          bi(names[i][0], names[i][1]) +
          (i >= s.humans ? icon(Bot) : "") +
          (p.out
            ? ""
            : '<span class="location">' +
              bi(tiles[p.pos].mr, tiles[p.pos].en) +
              "</span>") +
          "<strong>" +
          (p.out ? "बाद · Out" : money(p.cash)) +
          "<small>" +
          icon(Building2) +
          owned(i).length +
          "</small></strong></button>",
      )
      .join("");
  notices.update(s);
  const bank = $("#loan-bank");
  if (bank)
    bank.onclick = async () => {
      const choice = await loanDialog(s);
      if (choice) bankAction(choice.action, choice.assets);
    };
  document.querySelectorAll(".player").forEach(
    (b, i) =>
      (b.onclick = () => {
        if (!busy)
          modal(
            avatar(i) + bi(...names[i]),
            wallet(s.players[i].cash) +
              para(
                "एकूण संपत्ती " + money(net(i)),
                "Net worth " + money(net(i)),
              ) +
              portfolio(owned(i), s, i),
          );
      }),
  );
  roll.disabled = busy;
  roll.innerHTML =
    icon(Dices) +
    (s.over
      ? bi("निकाल", "Results")
      : busy
        ? bi(names[s.turn][0] + " खेळत आहे", "Playing…")
        : bi("फासे टाका", "Roll Dice"));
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
  return t.price
    ? '<div class="stripe" style="background:' +
        t.color +
        '"></div>' +
        para(
          "किंमत " + money(t.price) + " · भाडे " + money(rent(n)),
          "Price · Rent",
        ) +
        para(
          o == null
            ? "विक्रीसाठी उपलब्ध"
            : names[o][0] + " · स्तर " + s.levels[n],
          o == null
            ? "Available for purchase"
            : names[o][1] + " · Level " + s.levels[n],
        ) +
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
  return decks[i]
    .map(([m, e, v]) =>
      para(m + " " + (v > 0 ? "+" : "−") + money(Math.abs(v)), e),
    )
    .join("");
}
interact((n) => {
  if (busy || dialog.open || !s?.players.length) return;
  if (n === "roll") roll.click();
  else if (n === "deck")
    modal(bi("संधी व खजिना", "Chance & Treasure"), deckInfo(0) + deckInfo(1));
  else modal(bi(tiles[n].mr, tiles[n].en), details(n));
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
  const balance =
    remaining < 0
      ? '<div class="rent-warning">' +
        para(
          "भाडे भरल्यास तुम्ही खेळातून बाद व्हाल.",
          "Paying this rent will eliminate you.",
        ) +
        "</div>"
      : para(
          "भाडे भरल्यानंतर शिल्लक " + money(remaining),
          "Balance after payment",
        );
  const ask = human
    ? !(await choose(
        bi("भाडे देय आहे", "Rent due"),
        receipt + balance,
        pay,
        bi("यावेळी भाडेमाफी मागा", "Request a one-time waiver"),
      ))
    : remaining < 2000;
  if (ask) {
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
    if (human)
      await choose(
        bi("विनंती नाकारली", "Request declined"),
        receipt + balance,
        pay,
      );
  }
  tenant.cash -= amount;
  owner.cash += amount;
  tone(690, 0.16);
  log(
    `${fromMr} ने ${toMr} ला ${fee} भाडे दिले`,
    `${fromEn} paid ${fee} to ${toEn} at ${tile.en}`,
  );
}

async function turn() {
  let i = s.turn,
    p = s.players[i],
    human = i < s.humans,
    [m, e] = names[i];
  const resumingPurchase = s.pendingPurchase;
  delete s.pendingPurchase;
  if (!resumingPurchase) {
    let dice = [1, 2].map(() => 1 + Math.floor(Math.random() * 6)),
      sum = dice[0] + dice[1];
    render();
    tone(240);
    await toss(dice);
    log(m + " · फासे " + sum, e + " rolled " + sum);
    for (let j = 0; j < sum; j++) {
      p.pos = (p.pos + 1) % 32;
      await walk(i, p.pos, s.players, j === sum - 1);
      const current = tiles[p.pos];
      document
        .querySelectorAll(".player")
        [i].querySelector(".location").innerHTML = bi(current.mr, current.en);
      tone(420 + j * 36, 0.07);
      if (!p.pos) {
        p.cash += 2000;
        log(m + " · +₹2,000", e + " passed Start");
      }
    }
  }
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
    } else if (s.levels[n] < 3) {
      let v = o == null ? t.price : cost(n),
        act = o == null ? ["खरेदी करा", "Buy"] : ["बांधकाम करा", "Upgrade"];
      if (human && o == null && p.cash < v) {
        const { summary, enough, sell, skip, canBorrow, borrow } = offer(s);
        while (true) {
          const action = await new Promise((resolve) =>
            modal(
              title,
              summary,
              [
                ...(canBorrow ? [[borrow, () => resolve("mortgage")]] : []),
                ...(enough ? [[sell, () => resolve("sell")]] : []),
                [skip, () => resolve("skip")],
              ],
              true,
            ),
          );
          if (action === "skip") break;
          if (action === "mortgage") {
            const choice = await loanDialog(s, true);
            if (!choice) continue;
            localLoan(choice.action, choice.assets);
          } else {
            const selection = await selectSale(s);
            if (!selection) continue;
            const credit = sellToBank(s, selection);
            if (credit) log(...saleLog(selection, credit, m, e));
          }
          if (p.cash >= v) {
            s.pendingPurchase = true;
            save();
            delete s.pendingPurchase;
            break;
          }
        }
      }
      if (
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
        tone(880, 0.3);
        log(
          m + " · " + t.mr + " −" + money(v),
          e + (o == null ? " bought " : " upgraded ") + t.en,
        );
      } else if (p.cash < v) log("अपुरे पैसे", e + " has insufficient funds");
    }
  } else if (t.type === "police") {
    p.pos = 8;
    p.cash -= 500;
    log(m + " · तुरुंग −₹500", e + " went to jail");
  } else if (["chance", "chest"].includes(t.type)) {
    let [a, b, v] = decks[+(t.type === "chest")][Math.floor(Math.random() * 4)],
      amount = (v > 0 ? "+" : "−") + money(Math.abs(v));
    p.cash += v;
    log(a + " " + amount, e + " · " + b);
    if (human)
      await choose(title, para(a + " " + amount, b), bi("ठीक आहे", "Continue"));
  }
  if (p.cash < 0) {
    p.out = true;
    owned(i).forEach((n) => {
      s.owners[n] = null;
      s.levels[n] = 0;
      if (s.loans) s.loans[n] = 0;
    });
    log(m + " बाद", e + " eliminated");
  }
  await delay(500);
  if (
    s.players.filter((p) => !p.out).length === 1 ||
    s.players.slice(0, s.humans).every((p) => p.out)
  )
    s.over = true;
  else
    do {
      s.turn = (s.turn + 1) % s.players.length;
      if (!s.turn && ++s.round > 20) {
        s.round = 20;
        s.over = true;
        break;
      }
    } while (s.players[s.turn].out);
  save();
}
function results() {
  let rank = s.players
    .map((_, i) => i)
    .filter((i) => !s.players[i].out)
    .sort((a, b) => net(b) - net(a));
  modal(
    bi("खेळ संपला", "Game over"),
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
    solo ? [[bi("नवीन खेळ", "New game"), settings]] : [],
  );
}
async function play() {
  if (busy) return;
  if (s.over) return results();
  busy = true;
  do {
    await turn();
  } while (!s.over && s.turn >= s.humans);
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
  roll.onclick = play;
  s = JSON.parse(localStorage.getItem("mum-v1"));
  if (!s) start();
  else {
    render();
    if (!s.over && (s.pendingPurchase || s.turn >= s.humans)) play();
  }
} else {
  s = { players: [], levels: Array(32).fill(0), owners: Array(32).fill(null) };
  sync(s.players, s.owners, s.levels);
  await online({
    render(game, users, seat, bankAction) {
      s = game;
      users.forEach((name, i) => (names[i][1] = name));
      render(bankAction);
      document.querySelectorAll(".player")[seat].classList.add("self");
    },
    async motion({ dice, i, from }) {
      busy = true;
      try {
        const steps = dice[0] + dice[1];
        await toss(dice);
        for (let j = 1; j <= steps; j++) {
          const pos = (from + j) % 32;
          s.players[i].pos = pos;
          await walk(i, pos, s.players, j === steps);
          tone(420 + j * 36, 0.07);
          document
            .querySelectorAll(".player")
            [i].querySelector(".location").innerHTML = bi(
            tiles[pos].mr,
            tiles[pos].en,
          );
        }
      } finally {
        busy = false;
      }
    },
    results,
  });
}
