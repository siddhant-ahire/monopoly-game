import {
  createElement,
  Landmark,
  TrainFront,
  Hotel,
  Building2,
  Trees,
  Waves,
  Castle,
  House,
  Church,
  Flag,
  Footprints,
  Coins,
  Trophy,
  KeyRound,
  Users,
  BookOpen,
  CircleHelp,
  Gift,
  Dices,
} from "lucide";
import { debt, tiles, decks, people, money } from "./data";
import "./handbook.css";
const icon = (i) => createElement(i).outerHTML;
const bi = (mr, en) => `<span>${mr}<small>${en}</small></span>`;
const symbols = {
  gate: Landmark,
  train: TrainFront,
  taj: Hotel,
  park: Trees,
  beach: Waves,
  fort: Castle,
  house: House,
  temple: Church,
  bridge: Waves,
};
const metric = (mr, en, value) => `<div>${bi(mr, en)}<b>${value}</b></div>`;

export function portfolio(numbers, state, player) {
  if (!numbers.length)
    return (
      '<p class="empty">' +
      bi("अद्याप मालमत्ता नाही", "No properties yet") +
      "</p>"
    );
  return `<section class="deed-section"><h3>${icon(Building2)}${bi("मालमत्ता · " + numbers.length, "Properties owned")}</h3>
 <div class="deeds">${numbers
   .map((n) => {
     const t = tiles[n],
       level = state.levels[n];
     return `<section class="deed" style="--district:${t.color};--owner:${people[player]}">
   <div class="deed-art">${icon(symbols[t.type] || Building2)}<span>${icon(Flag)} P${player + 1}</span></div>
   <h4>${bi(t.mr, t.en)}</h4>
   ${metric("किंमत", "Price", money(t.price))}
   ${metric("भाडे", "Rent", money(debt(state, n) ? 0 : t.price * 0.2 * 2 ** level))}
   ${metric("स्तर", "Level", level + " / 3")}
   ${debt(state, n) ? metric("तारण", "Loan due", money(debt(state, n))) : ""}
   <div class="deed-total">${bi("एकूण मूल्य", "Total value")}<b>${money(t.price * (1 + level / 2))}</b></div></section>`;
   })
   .join("")}</div></section>`;
}

const lessons = [
  [
    Trophy,
    "खेळाचे ध्येय",
    "How to win",
    "प्रत्येकाला ₹१५,००० मिळतात. शेवटी उरलेला खेळाडू जिंकतो. २० फेऱ्यांनंतर रोख रक्कम, खरेदी किंमत आणि बांधकाम खर्च यांची सर्वाधिक बेरीज असलेला खेळाडू जिंकतो.",
    "Start with ₹15,000. Be the last player standing, or have the highest net worth after 20 rounds. Add cash, purchase prices and upgrade costs.",
  ],
  [
    Users,
    "मित्रांना जोडा",
    "Set up a room",
    "वेगवेगळ्या खात्यांनी लॉग इन करा. यजमानाने स्वतःसह २ ते ४ जागा निवडून कोड पाठवावा. पहिल्या चालीपूर्वी सर्व जागा भराव्या लागतात. यजमान रिकाम्या जागा कमी करू शकतो किंवा नवीन जागा वाढवू शकतो.",
    "Sign in separately. The host picks 2–4 seats including themselves and shares the room code. Fill every seat before the first roll. The host can change the limit without removing occupied seats.",
  ],
  [
    Dices,
    "तुमची चाल",
    "Take a turn",
    "फासे टाका. दोन्ही फाशांच्या बेरजेइतके पुढे जा. सुरुवात ओलांडल्यावर किंवा तिथे उतरल्यावर ₹२,००० मिळतात.",
    "Roll both dice. Your character walks the total number of spaces. Collect ₹2,000 each time you pass or land on Start.",
  ],
  [
    KeyRound,
    "जागा विकत घ्या",
    "Buy or skip",
    "मोकळ्या जागेवर आल्यावर पुरेसे पैसे असल्यास ती विकत घ्या किंवा पुढे जा. रंगीत चौकट आणि झेंड्यावरील क्रमांक मालक दाखवतात. खेळाडूच्या नावावर टॅप करून मालमत्ता पाहा.",
    "Buy an available space if you can afford it, or skip. The border and numbered flag identify its owner. Tap a player to see their property cards.",
  ],
  [
    Coins,
    "भाडे आणि माफी",
    "Rent and waivers",
    "दुसऱ्याच्या जागेवर भाडे द्या किंवा त्या भेटीसाठी माफी मागा. मालकाने नकार दिल्यास भाडे भरावे लागेल. शिल्लक शून्यापेक्षा कमी झाल्यास तुम्ही बाद होता आणि तुमच्या जागा पुन्हा विक्रीसाठी उपलब्ध होतात.",
    "Pay the owner or request a waiver for this visit. If declined, pay the rent. A negative balance eliminates you and puts your properties back on sale.",
  ],
  [
    Landmark,
    "तारण आणि कर्ज",
    "Mortgages and repayment",
    "फासे टाकण्यापूर्वी बँक उघडा. जागेच्या एकूण मूल्याच्या ५०% कर्ज मिळते. कर्जावर एकदाच १०% व्याज लागते. खरेदीसाठी पैसे कमी असतानाही तारण ठेवता येते. कर्ज फेडेपर्यंत मालकी कायम राहते पण भाडे, बांधकाम व विक्री बंद राहतात. एकूण संपत्तीतून बाकी कर्ज वजा होते.",
    "Open Bank before rolling, or mortgage when short on a purchase. Borrow half the total value. A ₹600 loan costs ₹660 to repay with the one-time 10% fee. Keep ownership and upgrades, but rent, sales and construction pause until you repay. Outstanding debt reduces net worth.",
  ],
  [
    Landmark,
    "बँकेला विक्री",
    "Sell to the bank",
    "खरेदीसाठी पैसे कमी असल्यास स्वतःच्या मालमत्ता निवडा. बँक खरेदीची किंमत आणि बांधकाम खर्च परत देते. विकलेल्या जागा पुन्हा रिकाम्या होतात. विक्री कायमची आहे. त्यानंतर खरेदीला स्वतंत्रपणे होकार द्या.",
    "If you are short on cash, select properties to sell for their full value including upgrades. Sold spaces become available at level zero. Confirm the sale, then choose whether to buy. If selling everything would still leave you short, choose Next without selling.",
  ],
  [
    Building2,
    "बांधकाम करा",
    "Upgrade property",
    "स्वतःच्या जागेवर पुन्हा आल्यावर एक स्तर वाढवता येतो. प्रत्येक वेळी मूळ किमतीच्या निम्मा खर्च येतो आणि भाडे दुप्पट होते. जास्तीत जास्त तीन स्तर आहेत.",
    "Each time you land on your own property you may add one level, up to three. Each level costs half the original price and doubles the rent.",
  ],
  [
    Hotel,
    "उदाहरण · ताज हॉटेल",
    "Example · Taj Hotel",
    "₹१,२०० ला खरेदी केल्यावर भाडे ₹२४० आहे. ₹६०० खर्चून पहिला स्तर बांधल्यावर भाडे ₹४८० आणि मालमत्तेचे मूल्य ₹१,८०० होते.",
    "Buy for ₹1,200 and collect ₹240 in rent. Spend ₹600 on the first upgrade to collect ₹480. The property now counts for ₹1,800.",
  ],
  [
    Footprints,
    "पुन्हा खेळात या",
    "Rejoin and talk",
    "पान पुन्हा उघडून त्याच खात्यातून खेळात या. कॅमेरा, माइक आणि कॉलचा आवाज स्वतंत्रपणे चालू करता येतो. यजमान बाहेर पडल्यास खोली बंद होते.",
    "Reload with the same account to rejoin. Camera, microphone and call sound have separate controls. A guest can leave. The host’s exit closes the room.",
  ],
  [
    CircleHelp,
    "ऑफलाइन खेळ",
    "Offline play",
    "एकाच साधनावर माणसे किंवा संगणकासोबत खेळा. पैसे भरल्यावर ₹२,००० पेक्षा कमी उरणार असतील तर संगणक भाडेमाफी मागतो. अशा वेळी संगणक मालकाकडे किमान ₹२,००० असल्यास माफी मिळते. सर्व मानवी खेळाडू बाद झाल्यास संपत्तीवर निकाल ठरतो.",
    "Play locally with friends or bots. Bots ask for a waiver if paying would leave them under ₹2,000. Bot owners grant it in that case if they hold at least ₹2,000. If all humans are eliminated, highest net worth wins.",
  ],
];
function rates() {
  return `<label class="lookup"><input type="search" placeholder="जागा शोधा · Find a place" aria-label="जागा शोधा · Find a place"></label>
 <p>${bi("मूळ भाडे आणि प्रत्येक स्तरानंतरचे भाडे", "Base rent and rent after each upgrade")}</p>
 <div class="rates">${tiles
   .map((t) =>
     !t.price
       ? ""
       : `<section style="--district:${t.color}" data-name="${t.mr} ${t.en.toLowerCase()}">
 <h4>${bi(t.mr, t.en)}</h4>
 ${metric("किंमत", "Price", money(t.price))}${metric("बांधकाम", "Upgrade", money(t.price / 2))}
 <div class="ladder">${[0, 1, 2, 3].map((l) => `<span>${l ? "स्तर " + l : "मूळ"}<small>${l ? "Level " + l : "Base"}</small><b>${money(t.price * 0.2 * 2 ** l)}</b></span>`).join("")}</div>
 </section>`,
   )
   .join("")}</div>
 <p hidden class="empty">${bi("जागा सापडली नाही", "No matching places")}</p>`;
}
function specials() {
  return `<div class="lessons">${[
    [Flag, "सुरुवात", "Start", "₹२,००० मिळवा.", "Collect ₹2,000."],
    [
      Footprints,
      "तुरुंग आणि विश्रांती",
      "Jail and Free Parking",
      "थेट आल्यावर दंड नाही. पुढची चाल नेहमीप्रमाणे खेळा.",
      "Landing here directly is free. Take your next turn normally.",
    ],
    [
      Castle,
      "तुरुंगात जा",
      "Go to Jail",
      "₹५०० दंड भरा आणि थेट तुरुंगात जा. सुरुवातीचे पैसे मिळणार नाहीत.",
      "Pay ₹500 and move straight to Jail without collecting the Start bonus.",
    ],
    [
      Gift,
      "संधी आणि खजिना",
      "Chance and Treasure",
      "खालीलपैकी एक कार्ड मिळते. रक्कम लगेच जमा होते किंवा वजा होते.",
      "Draw one random card from the corresponding deck. Its effect is immediate.",
    ],
  ]
    .map(lesson)
    .join(
      "",
    )}</div><div class="deck-pages">${decks.map((cards, i) => `<section><h4>${i ? bi("खजिना", "Treasure") : bi("संधी", "Chance")}</h4>${cards.map(([m, e, v]) => metric(m, e, (v < 0 ? "−" : "+") + money(Math.abs(v)))).join("")}</section>`).join("")}</div>`;
}
function lesson([symbol, m, e, mr, en]) {
  return `<section>${icon(symbol)}<div><h4>${bi(m, e)}</h4>${bi(mr, en)}</div></section>`;
}
export function guide(modal, dialog) {
  modal(
    icon(BookOpen) + bi("खेळ शिकूया", "Learn the game"),
    `<section class="guide"><div class="chapters">${[
      ["नियम", "Rules"],
      ["जागा व भाडे", "Prices & rent"],
      ["विशेष घरे", "Spaces & cards"],
    ]
      .map(([m, e], i) => `<button data-page="${i}">${bi(m, e)}</button>`)
      .join("")}</div><div class="page"></div></section>`,
  );
  const page = dialog.querySelector(".page");
  const buttons = dialog.querySelectorAll("[data-page]");
  function show(index) {
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", i === index),
    );
    page.innerHTML = [
      () => '<div class="lessons">' + lessons.map(lesson).join("") + "</div>",
      rates,
      specials,
    ][index]();
    page.scrollTop = 0;
    const search = page.querySelector("input");
    if (search)
      search.oninput = () => {
        const query = search.value.trim().toLowerCase().normalize();
        let count = 0;
        for (const entry of page.querySelectorAll("[data-name]")) {
          entry.hidden = !entry.dataset.name.normalize().includes(query);
          if (!entry.hidden) count++;
        }
        page.querySelector(".empty").hidden = count > 0;
      };
  }
  buttons.forEach((button, i) => (button.onclick = () => show(i)));
  show(0);
}
