import { bilingual as bi } from "./data.js";
import {
  tiles,
  funding,
  money,
  propertyValue,
  loanAssets,
  debt,
  principal,
  payoff,
} from "./data";
import { createElement, Landmark } from "lucide";
import "./bank.css";
export function offer(g, trade = false) {
  const { maximum, price, cash, gap, assets } = funding(g);
  const upgrade = g.owners[g.players[g.turn].pos] === g.turn;
  const enough = maximum >= price;
  const loanLimit = assets.reduce((sum, n) => sum + principal(g, n), 0);
  const canBorrow = loanLimit >= gap;
  const message = g.players[g.turn].dragon
    ? bi("ड्रॅगन विकून पैसे मिळवा", "Return the dragon for " + money(g.players[g.turn].dragon) + " or choose another option.")
    : upgrade
    ? trade
      ? enough
        ? bi(
            "इतर मालमत्ता वापरा किंवा रोख रकमेसाठी व्यवहार करा.",
            "Fund this upgrade with other properties or a trade for cash.",
          )
        : bi(
            "बांधकामासाठी रोख रकमेचा व्यवहार करा.",
            "Trade for cash to fund this upgrade.",
          )
      : enough
        ? bi(
            "बांधकामासाठी इतर मालमत्ता वापरा.",
            "Use other properties to fund this upgrade.",
          )
        : bi(
            "सध्या पुरेसे पैसे उभे करता येत नाहीत.",
            "No available funding. Skip this upgrade.",
          )
    : canBorrow
      ? bi("तारण ठेवायचे की विकायचे?", "Mortgage or sell properties?")
      : enough
        ? bi(
            "कर्जाची मर्यादा " + money(loanLimit) + " आहे.",
            "The maximum loan is too small. Sell properties instead?",
          )
        : bi(
            "अपुरे पैसे · आणखी " + money(price - maximum) + " हवे",
            assets.length
              ? "Even selling everything leaves you " +
                  money(price - maximum) +
                  " short. Nothing will be sold."
              : "Insufficient balance. No properties to sell.",
          );
  const summary = `<section class="bank-summary">
 ${upgrade ? bi("बांधकाम " + money(price), "Upgrade cost") : bi("किंमत " + money(price), "Price")}${bi("शिल्लक " + money(cash), "Balance")}${bi("कमी " + money(gap), "Shortfall")}
 </section><div class="bank-question">${message}</div>`;
  return {
    summary,
    canBorrow,
    borrow: bi("तारण ठेवा", "Mortgage"),
    enough,
    sell: bi("मालमत्ता विका", "Sell assets"),
    skip: enough || upgrade ? bi("पुढे जा", "Skip") : bi("पुढे जा", "Next"),
  };
}

export function selectSale(g) {
  const { assets, price, cash, gap } = funding(g);
  const t = tiles[g.players[g.turn].pos];
  const dialog = document.createElement("dialog");
  dialog.className = "bank";
  dialog.innerHTML = `<h2>${createElement(Landmark).outerHTML}${bi("बँकेला विक्री", "Sell to the bank")}</h2>
 <div class="bank-target">${bi(t.mr, t.en)}<strong>${money(price)}</strong></div>
 <p>${bi("विकायच्या मालमत्ता निवडा. पूर्ण मूल्य मिळेल.", "Choose properties to sell for their full value, including upgrades.")}</p>
 <div class="bank-grid">${assets
   .map((n) => {
     const tile = tiles[n];
     return `<label style="--band:${tile.color}"><input type="checkbox" value="${n}">${bi(tile.mr, tile.en)}
   <small>स्तर · Level ${g.levels[n]}</small><strong>+${money(propertyValue(g, n))}</strong></label>`;
   })
   .join("")}</div>
 <div class="bank-preview" aria-live="polite"></div>
 <div class="bank-warning">${bi("विक्री कायमची आहे. पुढचा निर्णय स्वतंत्रपणे घ्या.", "Sales are final. Confirm the purchase or upgrade separately.")}</div>
 <footer><button id="confirm-sale"></button><button id="cancel-sale">${bi("परत", "Back")}</button></footer>`;
  document.body.append(dialog);
  const confirm = dialog.querySelector("#confirm-sale");
  const selected = () =>
    Array.from(dialog.querySelectorAll("input:checked"), (el) =>
      Number(el.value),
    );
  function update() {
    const credit = selected().reduce((sum, n) => sum + propertyValue(g, n), 0);
    dialog.querySelector(".bank-preview").innerHTML =
      bi("विक्रीनंतर " + money(cash + credit), "Balance after sale") +
      (credit < gap
        ? bi("अजून " + money(gap - credit) + " हवे", "Still needed")
        : bi("खर्चानंतर " + money(credit - gap), "Left after cost"));
    confirm.disabled = credit < gap;
    confirm.innerHTML = bi(money(credit) + " ला विका", "Confirm sale");
  }
  return new Promise((resolve) => {
    dialog.onchange = update;
    dialog.onclose = () => {
      const result = dialog.returnValue === "sell" ? selected() : null;
      dialog.remove();
      resolve(result);
    };
    confirm.onclick = () => dialog.close("sell");
    dialog.querySelector("#cancel-sale").onclick = () => dialog.close();
    update();
    dialog.showModal();
  });
}

export function loanDialog(g, purchasing = false, rescue = false) {
  const dialog = document.createElement("dialog");
  const cash = g.players[g.turn].cash;
  const gap = purchasing ? funding(g).gap : 0;
  const owned = purchasing ? funding(g).assets : loanAssets(g),
    pledged = loanAssets(g, true);
  let finish;
  let repay = !rescue && !purchasing && pledged.length > 0;
  dialog.className = "bank loans";
  document.body.append(dialog);
  const selected = () =>
    Array.from(dialog.querySelectorAll("input:checked"), (el) =>
      Number(el.value),
    );
  function render() {
    const options = repay ? pledged : owned;
    dialog.innerHTML = `<h2>${createElement(Landmark).outerHTML}${bi("मालमत्ता तारण", "Property loans")}</h2>
    ${
      purchasing
        ? `<div class="bank-target">${bi(tiles[g.players[g.turn].pos].mr, tiles[g.players[g.turn].pos].en)}${bi(money(gap) + " कमी", "Shortfall")}</div>`
        : rescue
          ? bi("तारण ठेवा", "Mortgage")
          : `<div class="chapters"><button data-mode="borrow" aria-pressed="${!repay}">${bi("कर्ज घ्या", "Mortgage")}</button><button data-mode="repay" aria-pressed="${repay}">${bi("कर्ज फेडा", "Repay")} </button></div>`
    }
    <p>${repay ? bi("कर्ज फेडल्यावर पुन्हा भाडे मिळेल.", "Repay the full amount to restore rent, upgrades and sale rights.") : bi("मूल्याच्या ५०% कर्जावर एकदाच १०% व्याज.", "Borrow 50% of the property value. Interest is 10% once.")}</p>
    <div class="bank-grid">${options
      .map(
        (
          n,
        ) => `<label style="--band:${tiles[n].color}"><input type="checkbox" value="${n}">${bi(tiles[n].mr, tiles[n].en)}
      <small>कर्ज · Loan ${money(principal(g, n))}</small>
      <small>व्याज · Fee ${money(payoff(g, n) - principal(g, n))}</small>
      <strong>${repay ? "−" + money(debt(g, n)) : "+" + money(principal(g, n))}</strong>
      ${repay ? "" : "<small>फेड · Repay " + money(payoff(g, n)) + "</small>"}</label>`,
      )
      .join("")}</div>
    ${options.length ? "" : bi(repay ? "बाकी कर्ज नाही" : "उपलब्ध मालमत्ता नाही", repay ? "No outstanding loans" : "No eligible properties")}
    <div class="bank-preview" aria-live="polite"></div>
    <div class="bank-warning"></div>
    <footer><button class="approve-loan"></button><button class="back">${bi("परत", "Back")}</button></footer>`;
    dialog.querySelectorAll("[data-mode]").forEach(
      (b) =>
        (b.onclick = () => {
          repay = b.dataset.mode === "repay";
          render();
        }),
    );
    dialog.querySelector(".back").onclick = () => dialog.close();
    dialog.querySelector(".approve-loan").onclick = () =>
      finish({ action: repay ? "repay" : "mortgage", assets: selected() });
    update();
  }
  function update() {
    const selection = selected();
    const credit = selection.reduce((v, n) => v + principal(g, n), 0);
    const total = selection.reduce(
      (v, n) => v + (debt(g, n) || payoff(g, n)),
      0,
    );
    const balance = cash + (repay ? -total : credit);
    const button = dialog.querySelector(".approve-loan");
    button.disabled =
      !selection.length || (!rescue && balance < 0) || credit < gap;
    button.innerHTML = repay
      ? bi(money(total) + " फेडा", "Confirm repayment")
      : bi(money(credit) + " घ्या", "Confirm loan");
    dialog.querySelector(".bank-preview").innerHTML =
      bi("शिल्लक " + money(cash), "Cash") +
      bi("नंतर " + money(balance), "New balance") +
      bi("फेड " + money(total), "Repayment");
    dialog.querySelector(".bank-warning").innerHTML =
      balance < 0
        ? rescue
          ? bi(
              "अजून " + money(-balance) + " हवे. आणखी एक पर्याय निवडता येईल.",
              money(-balance) + " still needed. You can combine options.",
            )
          : bi("अपुरे पैसे", "Insufficient balance")
        : credit < gap
          ? bi(
              "अजून " + money(gap - credit) + " हवे",
              "Select enough to cover the shortfall",
            )
          : repay
            ? bi(
                "निवडलेल्या मालमत्ता कर्जमुक्त होतील.",
                "The selected properties will be released.",
              )
            : bi(
                "मालकी तुमचीच राहील. कर्ज फेडेपर्यंत भाडे, विक्री व बांधकाम बंद.",
                "Keep ownership. No rent, sales or upgrades until repaid.",
              );
  }
  return new Promise((resolve) => {
    dialog.onchange = update;
    finish = (choice) => {
      dialog.onclose = null;
      dialog.close();
      dialog.remove();
      resolve(choice);
    };
    dialog.onclose = () => finish(null);
    render();
    dialog.showModal();
  });
}
