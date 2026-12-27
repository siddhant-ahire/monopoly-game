import { createElement, Gift, Ticket } from "lucide";
import { bilingual as bi, cardAmount, cardTrip, tiles, money, rentFor, rentLevel, debt } from "./data.js";
import "./event-card.css";

export function eventCard(game, card) {
  const [local, english, value] = card;
  const tile = tiles[game.players[game.turn].pos];
  const trip = cardTrip(game, card);
  const destination = trip && tiles[trip.to];
  return `<section class="event-card ${tile.type}">
    ${createElement(tile.type === "chance" ? Ticket : Gift).outerHTML}
    ${bi(local, english)}
    ${value ? `<strong class="${value > 0 ? "credit" : "charge"}">${cardAmount(value)}</strong>` : ""}
    ${card[3] === "skipRoll" ? bi("फासे टाकण्यापूर्वी हे कूपन वापरा. तुमची जागा बदलणार नाही आणि पुढचा खेळाडू खेळेल.",
      "Save this voucher. Use it before rolling to stay here and pass the turn.") : ""}
    ${card[3] === "voucher" ? bi("कोणत्याही मालकाचे एक भाडे अर्धे भरा",
      "Save it for one half-price rent payment to any owner.") : ""}
    ${card[3] === "freeUpgrade" ? bi("फासे टाकण्यापूर्वी एका जागेचा स्तर मोफत वाढवा.",
      "Before rolling, raise one property by one level for free. Save this voucher until you need it.") : ""}
    ${card[3] === "swap" ? bi("तुमचे एक कार्ड बदला. दुसऱ्या खेळाडूचा पूर्ण रंगसंच सुरक्षित आहे.",
      "Before rolling, swap one card for another. Your opponent’s complete sets are protected.") : ""}
    ${destination ? `<div>→ ${bi(destination.mr, destination.en)}</div>` : ""}
  </section>`;
}

// The board and the accessible list share one selection. Only confirmation moves.
export function destinationPicker(panel, game, confirm) {
  const current = game.players[game.turn].pos;
  const form = document.createElement("form");
  form.className = "destination-picker";
  form.innerHTML = `<label for="destination">${bi("पटावर किंवा यादीतून निवडा", "Tap a tile or choose below")}</label>
    <select id="destination" required></select>
    <output aria-live="polite"></output>
    <button type="submit" data-action="continue" disabled>${bi("येथे जा", "Go here")}</button>`;
  const select = form.querySelector("select"), button = form.querySelector("button");
  select.add(new Option("—", ""));
  tiles.forEach(({mr, en}, n) => {
    if (n === current) return;
    select.add(new Option(`${n + 1} · ${mr === en ? en : mr + " / " + en}`, String(n)));
  });
  select.onchange = () => {
    button.disabled = select.value === "";
    const n = Number(select.value), tile = tiles[n], owner = game.owners[n];
    let info = "";
    if (tile.type === "start") info = "+" + money(2000);
    else if (tile.type === "police") info = "−" + money(500);
    else if (tile.price) {
      if (owner == null) info = bi("खरेदी", "Buy") + money(tile.price);
      else if (debt(game, n)) info = bi("तारण", "Mortgaged");
      else if (owner !== game.turn) info = bi("भाडे", "Rent") + money(rentFor(game, n));
      else info = rentLevel(game, n) < 3
        ? bi("बांधकाम", "Upgrade") + money(tile.price / 2)
        : bi("तुमची मालमत्ता", "Your property");
    }
    form.querySelector("output").innerHTML = button.disabled ? "" : info;
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (!button.disabled) confirm(Number(select.value));
  };
  panel.append(form);
}
