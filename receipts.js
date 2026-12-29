import { bilingual as bi } from "./data.js";
import { money, people, tiles } from "./data.js";
import { snapshot, transactions } from "./transactions.js";
import {
  createElement,
  Building2,
  Coins,
  Landmark,
  Gift,
  Ticket,
  ArrowLeftRight,
  ShieldAlert,
  Flag,
} from "lucide";
import "./receipts.css";

const labels = {
  buyDragon: ["ड्रॅगनची सुटका", "Dragon freed", Gift],
  sellDragon: ["ड्रॅगन विकला", "Dragon returned", Coins],
  buy: ["मालमत्ता खरेदी", "Purchased", Building2],
  sell: ["बँकेला विक्री", "Sold to bank", Landmark],
  upgrade: ["बांधकाम", "Upgraded", Building2],
  mortgage: ["कर्ज मिळाले", "Mortgage received", Landmark],
  repay: ["कर्ज फेडले", "Loan repaid", Landmark],
  freeUpgrade: ["मोफत स्तरवाढ", "Free upgrade · +1 level", Building2],
  swap: ["कार्ड अदलाबदल", "Cards swapped", ArrowLeftRight],
  trade: ["व्यवहार पूर्ण", "Trade complete", ArrowLeftRight],
  rent: ["भाडे", "Rent paid", ArrowLeftRight],
  chance: ["लकी ड्रॉ", "Lucky Draw", Ticket],
  chest: ["मिस्ट्री बॉक्स", "Mystery Box", Gift],
  start: ["सुरुवात", "Passed Start", Flag],
  police: ["दंड", "Police fine", ShieldAlert],
};
const icon = (x) => createElement(x).outerHTML;
const signed = (n) => (n >= 0 ? "+" : "−") + money(Math.abs(n));
const cash = (n) => (n < 0 ? signed(n) : money(n));
function flyDeed(tray, el, player, tile, buying) {
  const target = player.querySelector("strong small");
  if (!target) return;
  const dest = target.getBoundingClientRect();
  if (dest.top < 0 || dest.bottom > innerHeight) return;
  const source = el.querySelector(".receipt-item").getBoundingClientRect();
  const card = document.createElement("div");
  card.className = "flying-deed";
  card.setAttribute("aria-hidden", "true");
  card.style.setProperty("--band", tile.color);
  card.innerHTML = icon(Building2);
  tray.append(card);
  const key = (x, y, angle, scale, opacity) => ({
    transform:
      "translate(" +
      x +
      "px," +
      y +
      "px) translate(-50%,-50%) rotate(" +
      angle +
      "deg) scale(" +
      scale +
      ")",
    opacity,
  });
  const x = source.left + source.width / 2,
    y = source.bottom;
  const tx = dest.left + dest.width / 2,
    ty = dest.top + dest.height / 2;
  const motion = card.animate(
    [
      key(x, y, -12, 0.45, 0),
      key(x + (tx - x) * 0.15, y + (ty - y) * 0.15 + 18, -8, 1, 1),
      key(x + (tx - x) * 0.66, y + (ty - y) * 0.66 + 26, 9, 1, 1),
      key(tx, ty, 0, 0.26, 0),
    ],
    {
      duration: 810,
      easing: "ease-in-out",
      direction: buying ? "normal" : "reverse",
    },
  );
  motion.onfinish = () => card.remove();
}
export function receipts(avatar, names, solo, playSound, react) {
  const tray = document.createElement("div");
  tray.id = "receipts";
  tray.setAttribute("role", "status");
  tray.setAttribute("aria-live", "polite");
  tray.setAttribute("aria-atomic", "false");
  document.body.append(tray);
  // Keep the receipt above modal backdrops without stealing focus from the action.
  if (tray.showPopover) {
    tray.popover = "manual";
    new MutationObserver(() => {
      if (!tray.childElementCount) return;
      if (tray.matches(":popover-open")) tray.hidePopover();
      tray.showPopover();
    }).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
  }
  let previous;
  const queue = [];
  let timer;
  function show() {
    const { kind, rows, assets, card, players, seat } = queue.shift();
    const [mr, en, symbol] = labels[kind];
    const el = document.createElement("div");
    el.className = "receipt";
    el.dataset.kind = kind;
    const plus = kind === "buy" ? "+" : kind === "sell" ? "−" : "";
    const places = assets.slice(0, 2).map((n) => tiles[n]);
    const more = assets.length > 2 ? " +" + (assets.length - 2) : "";
    const detail =
      card ||
      (places.length && [
        places.map((t) => t.mr).join(kind === "swap" ? " ⇄ " : " · ") + more,
        places.map((t) => t.en).join(kind === "swap" ? " ⇄ " : " · ") + more,
      ]);
    el.innerHTML =
      rows
        .map(
          ({ i, from, to }) => `
 <div class="receipt-player" style="--player:${people[i]}">
 ${avatar(i)}<div class="receipt-person"><div class="receipt-name"></div>
 <div class="receipt-balance">${cash(from)} <span>→</span> ${cash(to)}</div></div>
 <div class="receipt-delta ${to > from ? "credit" : "debit"}">${to === from ? icon(ArrowLeftRight) : icon(Coins) + signed(to - from)}</div>
 </div>`,
        )
        .join("") +
      `
 <div class="receipt-note">${icon(symbol)}
 <div>${bi(mr,en)}</div>
 ${detail ? `<div class="receipt-item">${plus ? `<b>${plus}</b>` : ""}<div>${bi(...detail)}</div></div>` : ""}
 </div>`;
    el.querySelectorAll(".receipt-name").forEach(
      (node, j) => (node.textContent = players[j]),
    );
    tray.replaceChildren(el);
    playSound(kind, rows, seat);
    if (tray.showPopover && !tray.matches(":popover-open")) tray.showPopover();
    for (const { i, to, from } of rows) {
      const player = document.querySelector(`#players .player[data-seat="${i}"]`);
      if (player && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        player.animate(
          [
            { boxShadow: "0 0 0 3px " + (to === from ? "#2572df" : to > from ? "#12be89" : "#ff6559") },
            { boxShadow: "0 0 0 9px transparent" },
          ],
          { duration: 850, iterations: 2 },
        );
    }
    if (plus && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTimeout(() => {
        const player = document.querySelector(`#players .player[data-seat="${rows[0].i}"]`);
        if (el.isConnected && player)
          flyDeed(tray, el, player, places[0], kind === "buy");
      }, 560);
    }
    timer = setTimeout(() => {
      el.remove();
      timer = null;
      if (queue.length) show();
      else tray.hidePopover?.();
    }, 3200);
  }
  return {
    reset() {
      previous = null;
      queue.length = 0;
      clearTimeout(timer);
      timer = null;
      tray.replaceChildren();
      tray.hidePopover?.();
    },
    update(game, seat) {
      const current = snapshot(game);
      if (solo) current.rev = undefined;
      const changes = transactions(previous, current, game);
      previous = current;
      // React to the live transaction, even if a previous receipt is still on screen.
      const latest = changes.at(-1);
      if (latest) react?.(latest.kind,latest.rows);
      for (const change of changes) {
        queue.push({
          ...change,
          seat,
          players: change.rows.map(({ i }) => names[i][1]),
        });
      }
      if (queue.length && !timer) show();
    },
  };
}
