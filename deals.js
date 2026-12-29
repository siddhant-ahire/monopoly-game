import { symbol } from "./languages.js";
import { bilingual as bi, formatMoney } from "./data.js";
import {
  defaultBudget,
  validBudget,
  tiles,
  people,
  money,
  debt,
  holdings, voucherCards,
  validDeal,
  funding,
  saleValue,
  propertyValue,
  rentLevel,
  sizes,
  quickRounds,
} from "./data";
import "./deals.css";
import { loanDialog } from "./bank";
export const boardPicker = (size) =>
  `<label class="seats">${bi("पटाचा आकार", "Board size")}<select id="board-size" aria-label="Board size">${sizes.map((n) => `<option value="${n}" ${n === size ? "selected" : ""}>${n} × ${n}</option>`).join("")}</select></label>`;
function promptDialog(title, ok, back, content, setup) {
  const d = document.createElement("dialog");
  d.className = "deal-dialog";
  d.innerHTML = `<h2>${title}</h2><form><div class="deal-body">${content}</div>
 <footer><button type="submit" class="approve-deal">${ok}</button>${back ? `<button type="button" class="cancel-deal">${back}</button>` : ""}</footer></form>`;
  document.body.append(d);
  return new Promise((resolve) => {
    let result = null;
    const submit = d.querySelector("button[type=submit]");
    const read = setup(d, submit);
    d.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      if (submit.disabled) return;
      result = read();
      if (result) d.close();
    };
    if (back) d.querySelector(".cancel-deal").onclick = () => d.close();
    else d.oncancel = (e) => e.preventDefault();
    d.onclose = () => {
      d.remove();
      resolve(result);
    };
    d.showModal();
  });
}
function deeds(g, i, cards, selling = false, radio = "") {
  return `<div class="deal-cards">${
    cards
      .map((n) => {
        const t = tiles[n];
        return `<label style="--band:${t.color}"><input ${radio ? `type="radio" name="${radio}"` : 'type="checkbox"'} value="${n}">${bi(t.mr, t.en)}<b>${money(selling ? saleValue(g, n) : propertyValue(g, n))} · L${rentLevel(g, n)}</b>${debt(g, n) ? bi("कर्ज वजा", "After loan payoff") : ""}</label>`;
      })
      .join("") || bi("उपलब्ध कार्ड नाही", "No available cards")
  }</div>`;
}
const selected = (box) =>
  Array.from(box.querySelectorAll("input:checked"), (input) => +input.value);
export function sellDialog(g) {
  const i = g.turn,
    p = g.players[i],
    cards = holdings(g, i, p.cash <= 0);
  return promptDialog(
    bi("बँकेला विक्री", "Sell to bank"),
    bi("विका", "Confirm sale"),
    bi("रद्द करा", "Cancel"),
    `${bi("शिल्लक " + money(p.cash), "Choose cards to sell.")}
 ${deeds(g, i, cards, true)}<output></output>`,
    (d, submit) => {
      const update = () => {
        const list = selected(d);
        const sum = list.reduce((v, n) => v + saleValue(g, n), 0);
        d.querySelector("output").innerHTML = bi(
          "विक्रीनंतर " + money(p.cash + sum),
          "After sale · +" + money(sum),
        );
        submit.disabled = !list.length;
      };
      d.onchange = update;
      update();
      return () => selected(d);
    },
  );
}
export function upgradeBuyer(g, j, online) {
  const p = g.players[j];
  return j !== g.turn && !p.out && p.cash > 0 && online?.[j] !== false;
}

export function offerDialog(g, names, online, upgrading = false) {
  const i = g.turn;
  const side = (
    j,
    kind,
  ) => `<fieldset data-side="${kind}" style="--player:${people[j]}">
 <legend>${bi((kind === "give" ? "तुम्ही द्याल" : "तुम्हाला मिळेल") + " · " + names[j], kind === "give" ? "You give" : "You receive")}</legend>
 <label class="deal-price">${bi("रोख · " + money(g.players[j].cash), "Cash available")}<input name="cash" aria-label="${kind} cash" type="number" min="0" max="${Math.max(0, g.players[j].cash)}" ${g.players[j].cash <= 0 ? "disabled" : ""} step="1" inputmode="numeric" placeholder="${symbol(g.edition?.currency)} 0"></label>
 <label class="deal-price">${bi("भाडेमाफी पास", "Rent passes")}<input name="passes" aria-label="${kind} passes" type="number" min="0" step="1" inputmode="numeric" placeholder="0"></label>
 ${deeds(
   g,
   j,
   holdings(g, j).filter(
     (n) => !upgrading || j !== i || n !== g.players[i].pos,
   ),
 )}</fieldset>`;
  return promptDialog(
    bi("व्यवहार", "Make a trade"),
    bi("प्रस्ताव पाठवा", "Send offer"),
    bi("रद्द करा", "Cancel"),
    `<label class="deal-price">${bi("व्यवहार कोणाशी?", "Trade with")}<select id="trade-to">${g.players.map((p, j) => (j === i || p.out || online?.[j] === false || (upgrading && !upgradeBuyer(g, j, online)) ? "" : `<option value="${j}">${names[j]}</option>`)).join("")}</select></label>
 ${upgrading ? bi(money(funding(g).gap) + " कमी", "Upgrade shortfall · " + money(funding(g).gap)) : ""}
 <p>${bi("एक पास म्हणजे तो देणाऱ्याच्या कोणत्याही मालमत्तेवर एकदा भाडेमाफी. पास कधी वापरायचा ते घेणारा ठरवतो.", "Each pass waives one rent on any property of the giver. The recipient chooses when to use it.")}</p>
 <div class="deal-sides">${side(i, "give")}<div id="trade-request"></div></div>
 <output></output>`,
    (d, submit) => {
      const to = d.querySelector("select");
      const readSide = (kind) => {
        const box = d.querySelector("[data-side=" + kind + "]");
        return {
          cash: Number(box.querySelector("[name=cash]").value),
          passes: Number(box.querySelector("[name=passes]").value),
          cards: selected(box),
        };
      };
      const read = () => ({
        to: +to.value,
        give: readSide("give"),
        take: readSide("take"),
      });
      const update = () => {
        const deal = read();
        submit.disabled =
          !validDeal(g, deal) ||
          (upgrading && deal.take.cash <= deal.give.cash);
        d.querySelector("output").innerHTML = submit.disabled
          ? upgrading || g.players[i].cash < 0
            ? bi(
                "कार्ड किंवा भाडेमाफी पास द्या आणि रोख रक्कम मागा.",
                "Offer a card or rent passes and request cash.",
              )
            : bi(
                "दोन्ही बाजू निवडा · तारण कार्ड वगळले",
                "Choose both sides. Include a card or rent pass. Mortgaged cards are excluded.",
              )
          : bi(
              "तुमची नवीन शिल्लक " +
                money(g.players[i].cash - deal.give.cash + deal.take.cash),
              "Your balance after trade",
            );
      };
      to.onchange = () => {
        d.querySelector("#trade-request").innerHTML = side(+to.value, "take");
        update();
      };
      d.oninput = update;
      to.onchange();
      return read;
    },
  );
}
export function dealSummary(g, d, names) {
  return [
    [g.turn, d.give],
    [d.to, d.take],
  ]
    .map(
      ([i, side]) =>
        `<section class="deal-review" style="--player:${people[i]}">${bi(names[i] + " देणार", names[i] + " gives")}<b>${money(side.cash)}</b>${side.passes ? bi(side.passes + " भाडेमाफी पास", side.passes + " rent passes") : ""}${side.cards.map((n) => `<div>${bi(tiles[n].mr, tiles[n].en)}<b>L${g.levels[n]} · ${money(propertyValue(g, n))}</b></div>`).join("")}</section>`,
    )
    .join("");
}
export function confirmDeal(g, d, names) {
  return promptDialog(
    bi(names[d.to] + " · प्रस्ताव", "Review offer"),
    bi("मान्य", "Accept"),
    bi("नकार", "Decline"),
    dealSummary(g, d, names),
    () => () => true,
  );
}

export const modePicker = (english = false) => `<section class="mode-picker">
<label class="seats">${bi("खेळाचा प्रकार", "Game mode")}
<select id="game-mode" aria-label="Game mode">
<option value="classic">${english ? "Classic" : "क्लासिक · Classic"}</option>
<option value="quick">${english ? "Quick" : "क्विक · Quick"}</option>
</select></label>
<label class="seats" hidden>${bi("एकूण फेऱ्या", "Round limit")}
<select id="round-limit" aria-label="Round limit">${quickRounds.map((n) => "<option>" + n + "</option>").join("")}</select></label>
<div class="mode-hint"></div></section>`;
export function setupMode(root) {
  const mode = root.querySelector("#game-mode"),
    limit = root.querySelector("#round-limit");
  function update() {
    const quick = mode.value === "quick";
    limit.closest("label").hidden = !quick;
    limit.disabled = !quick;
    root.querySelector(".mode-hint").innerHTML = quick
      ? bi(
          "शेवटी सर्वाधिक संपत्ती असलेला खेळाडू जिंकतो.",
          "Highest net worth wins at the round limit.",
        )
      : bi("फेऱ्यांची मर्यादा नाही.", "Play until one player remains.");
  }
  mode.onchange = update;
  update();
}
export function readLimit(root) {
  return root.querySelector("#game-mode").value === "quick"
    ? Number(root.querySelector("#round-limit").value)
    : null;
}

export function rescueChoices(g, online) {
  const i = g.turn,
    cash = g.players[i].cash,
    free = holdings(g, i).length > 0;
  const buyer = g.players.some(
    (p, j) =>
      j !== i && !p.out && online?.[j] !== false && (cash === 0 || p.cash > 0),
  );
  const option = (action, m, e, enabled = true) =>
    `<button type="button" data-action="${action}" ${enabled ? "" : "disabled"}>${bi(m, e)}</button>`;
  return `<section class="rescue-options">
 <strong>${cash < 0 ? bi(money(-cash) + " कमी", "Cover your shortfall") : bi("शिल्लक ₹०", "Zero balance")}</strong>
 ${g.players[i].dragon ? option("sellDragon","ड्रॅगन विका","Sell dragon · "+money(g.players[i].dragon)) : ""}
 ${g.owners.includes(i) ? option("cashOut", "बँकेला विका", "Sell to bank") : ""}
 ${option("offer", "खेळाडूशी व्यवहार करा", "Trade", free && buyer)}
 ${option("mortgage", "तारण ठेवून कर्ज घ्या", "Mortgage", free)}
 ${!g.owners.includes(i) ? "" : !free ? bi("सर्व मालमत्ता तारण आहेत. विक्रीतून कर्ज वजा होईल.", "All properties are mortgaged. Sales deduct outstanding loans.") : !buyer ? bi("व्यवहारासाठी खरेदीदार उपलब्ध नाही.", "No eligible buyer available.") : ""}
 ${cash === 0 ? option("keep", "पुढे जा", "Keep playing") : ""}</section>`;
}
export function rescueDialog(g) {
  const d = document.createElement("dialog");
  d.className = "rescue-dialog";
  d.innerHTML = rescueChoices(g);
  document.body.append(d);
  return new Promise((resolve) => {
    d.oncancel = (e) => e.preventDefault();
    d.onclick = (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn && !btn.disabled) d.close(btn.dataset.action);
    };
    d.onclose = () => {
      d.remove();
      resolve(d.returnValue);
    };
    d.showModal();
  });
}
export async function rescueAction(g, names, action, online) {
  switch (action) {
    case "sellDragon":
    case "keep":
      return [];
    case "offer":
      return offerDialog(g, names, online);
    case "mortgage":
      return (await loanDialog(g, false, true))?.assets;
    case "cashOut":
      return sellDialog(g);
  }
}

export const budgetPicker = () => `<section class="budget">
<label>${bi("सुरुवातीची रक्कम", "Starting budget per player")}<span class="amount">₹<input id="starting-cash" aria-label="Starting budget" value="${defaultBudget}" inputmode="numeric" autocomplete="off" required></span></label>
<details><summary>${bi("प्रत्येकाची रक्कम बदला", "Customize by player")}</summary>
<div class="budget-help"></div><div class="allocations"></div></details>
<div class="budget-status" aria-live="polite"></div></section>`;

function rupees(input) {
  const digits = input.value
    .trim()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}
export function readBudgets(root) {
  const startingCash = rupees(root.querySelector("#starting-cash"));
  return {
    startingCash,
    budgets: Array.from(root.querySelectorAll(".allocations input"), (input) =>
      input.value.trim() ? rupees(input) : startingCash,
    ),
  };
}
export function setupBudgets(root, count, submit, host) {
  const panel = root.querySelector(".budget");
  const list = panel.querySelector(".allocations");
  const status = panel.querySelector(".budget-status");
  panel.querySelector(".budget-help").innerHTML = host
    ? bi(
        "पहिली जागा तुमची. इतर जागा प्रवेशाच्या क्रमाने.",
        "You’re first. Guests follow in join order. Blank uses the shared budget.",
      )
    : bi(
        "रिकाम्या जागी सर्वांसाठीची रक्कम लागू होईल.",
        "Leave blank to use the shared budget.",
      );
  const names = root.querySelector("#nicknames");
  function update() {
    const { startingCash, budgets } = readBudgets(root);
    const fields = list.querySelectorAll("input");
    const nicknames = names?.querySelectorAll("input");
    let custom = 0;
    fields.forEach((input, i) => {
      const name = host ? (i === 0 ? host : "") : nicknames[i]?.value.trim();
      const bot = !host && i >= nicknames.length;
      const caption = input.closest("label").querySelector(".budget-name");
      caption.textContent = name || (host ? "Player " : bot ? "संगणक " : "खेळाडू ") + (i + 1);
      input.placeholder = validBudget(startingCash) ? String(startingCash) : "";
      input.setAttribute("aria-invalid", String(!validBudget(budgets[i])));
      if (input.value.trim()) custom++;
    });
    const invalid = !validBudget(startingCash) || !budgets.every(validBudget);
    panel
      .querySelector("#starting-cash")
      .setAttribute("aria-invalid", String(!validBudget(startingCash)));
    submit.disabled = invalid;
    status.classList.toggle("invalid", invalid);
    status.innerHTML = invalid
      ? bi(
          "१ ते १२ अंकी धन पूर्णांक द्या.",
          "Enter a positive whole amount, up to 12 digits.",
        )
      : custom
        ? bi(
            custom +
              " वैयक्तिक रकमा · एकूण " +
              formatMoney(budgets.reduce((sum, v) => sum + v, 0), root.querySelector(".world-picker")?.edition),
            custom + " custom · Total starting cash",
          )
        : "";
  }
  function resize() {
    const old = Array.from(
      list.querySelectorAll("input"),
      (input) => input.value,
    );
    list.innerHTML = Array.from(
      { length: +count.value },
      (_, i) =>
        `<label><span><span class="budget-name"></span><small>Player ${i + 1}${host && i === 0 ? " · Host" : ""}</small></span><span class="amount">${symbol(panel.dataset.currency)}<input inputmode="numeric" autocomplete="off" aria-label="Player ${i + 1} budget"></span></label>`,
    ).join("");
    list
      .querySelectorAll("input")
      .forEach((input, i) => (input.value = old[i] ?? ""));
    update();
  }
  count.addEventListener("change", resize);
  panel.addEventListener("input", update);
  names?.addEventListener("input", update);
  root.querySelector("#human")?.addEventListener("change", update);
  resize();
  return update;
}

export function propertyVoucherDialog(g, action, names) {
  const swap = action === "swap", i = g.turn;
  const own = voucherCards(g, action, i);
  const targets = swap ? names.flatMap((name, seat) => {
    if (seat === i || !g.players[seat]) return [];
    const cards = voucherCards(g, action, seat);
    return cards.length ? [{ seat, name, cards }] : [];
  }) : [];
  const available = own.length && (!swap || targets.length);
  const intro = swap
    ? bi("एका कार्डच्या बदल्यात एक कार्ड लगेच मिळेल. इतर खेळाडूंचे पूर्ण रंगसंच सुरक्षित आहेत.",
        "Swap one card immediately without approval. Other players’ complete colour sets are protected.")
    : bi("तुमच्या एका जागेचा स्तर मोफत वाढवा.", "Raise one property by one level for free. Level 3 is the maximum.");
  const partner = swap ? `<label class="deal-price">${bi("खेळाडू","Player")}
    <select name="partner">${targets.map(t => `<option value="${t.seat}">${t.name}</option>`).join("")}</select></label>` : "";
  const side = (seat, title, content) => `<fieldset style="--player:${people[seat]}"><legend>${title}</legend>${content}</fieldset>`;
  const choices = available ? `${partner}<div class="deal-sides ${swap ? "" : "upgrade-choice"}">
    ${side(i, swap ? bi("तुम्ही द्याल", "You give") : bi("तुमची मालमत्ता", "Your property"), deeds(g, i, own, false, "give"))}
    ${swap ? side(targets[0].seat, bi("तुम्हाला मिळेल", "You receive"), '<div class="swap-target"></div>') : ""}
    </div><output aria-live="polite"></output>`
    : `<output>${bi("पात्र कार्ड नाही. कूपन तुमच्याकडे राहील.", "No eligible cards yet. Your voucher stays saved.")}</output>`;
  return promptDialog(
    swap ? bi("कार्ड अदलाबदल कूपन", "Card swap voucher") : bi("मोफत स्तरवाढ कूपन", "Free upgrade voucher"),
    swap ? bi("अदलाबदल करा", "Confirm swap") : bi("स्तर वाढवा", "Upgrade free"),
    bi("रद्द करा", "Cancel"),
    intro + choices,
    (d, submit) => {
      submit.disabled = true;
      if (!available) return () => null;
      const partner = d.querySelector("select");
      const read = () => ({
        give: Number(d.querySelector('[name=give]:checked')?.value),
        ...(swap ? { to: Number(partner.value), take: Number(d.querySelector('[name=take]:checked')?.value) } : {}),
      });
      function update(event) {
        if (swap && (!event || event.target === partner)) {
          const {seat, cards} = targets[partner.selectedIndex];
          const target = d.querySelector(".swap-target");
          target.closest("fieldset").style.setProperty("--player", people[seat]);
          target.innerHTML = deeds(g, seat, cards, false, "take");
        }
        const { give, take } = read();
        submit.disabled = !Number.isInteger(give) || (swap && !Number.isInteger(take));
        const out = d.querySelector("output");
        out.hidden = submit.disabled;
        if (!submit.disabled) {
          out.textContent = swap
            ? tiles[give].en + " ⇄ " + tiles[take].en
            : tiles[give].en + " · L" + g.levels[give] + " → L" + (g.levels[give] + 1)
              + " · " + money(tiles[give].price / 5 * 2 ** (g.levels[give] + 1));
        }
      }
      d.onchange = update;
      update();
      return read;
    },
  );
}
