import { word } from "./languages.js";
import { edition } from "./data.js";
import { bilingual as bi } from "./data.js";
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
  Music2,
  Dices,
} from "lucide";
import {
  rentLevel,
  completeSet,
  debt,
  tiles,
  decks, cardAmount,
  people,
  money,
} from "./data";
import "./handbook.css";
const icon = (i) => createElement(i).outerHTML;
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
       level = rentLevel(state, n);
     return `<section class="deed" style="--district:${t.color};--owner:${people[player]}">
   <div class="deed-art">${icon(symbols[t.type] || Building2)}<span>${icon(Flag)} P${player + 1}</span></div>
   <h4>${bi(t.mr, t.en)}</h4>
   ${metric("किंमत", "Price", money(t.price))}
   ${metric("भाडे", "Rent", money(debt(state, n) ? 0 : t.price * 0.2 * 2 ** level))}
   ${metric("स्तर", "Level", level + " / 3" + (completeSet(state, n) ? " ★" : ""))}
   ${debt(state, n) ? metric("तारण", "Loan due", money(debt(state, n))) : ""}
   <div class="deed-total">${bi("एकूण मूल्य", "Total value")}<b>${money(t.price * (1 + state.levels[n] / 2))}</b></div></section>`;
   })
   .join("")}</div></section>`;
}

const lessons = [
  [
    Dices,
    "लकी डाइस",
    "Lucky Dice",
    "ऑफलाइन खेळात प्रत्येकाने आळीपाळीने फासे टाका. संगणक आपोआप खेळतो. ऑनलाइन खोली भरल्यावर सर्वांनी फासे टाका. एका मिनिटात न टाकल्यास फासे आपोआप पडतील. सर्वाधिक गुण मिळवणारा प्रथम खेळतो. बरोबरी झालेल्यांनीच पुन्हा फासे टाकावेत. इतरांचा क्रम बदलत नाही. या फेरीत गोटी पुढे जात नाही व बोनस मिळत नाही.",
    "Lucky Dice is the default. Offline, pass the device to the named player. Bots roll automatically. Each player has one minute before auto-roll. Highest total starts. Only tied players reroll for their places until every rank is fixed. No movement or bonuses apply. Players who join after the draw go last. Choose Seat order offline or Join order online to start with Player 1.",
  ],
  [
    Trophy,
    "खेळाचे ध्येय",
    "How to win",
    "सुरुवातीची रक्कम प्रत्येकी ₹१५,००० आहे. खेळ सुरू करण्यापूर्वी सर्वांसाठी एकच किंवा प्रत्येकासाठी वेगळी रक्कम ठरवा. शेवटी उरलेला खेळाडू जिंकतो. क्लासिकमध्ये फेऱ्यांची मर्यादा नाही. क्विकमध्ये २०, ३०, ५० किंवा १०० फेऱ्यांनंतर कर्ज वजा करून सर्वाधिक संपत्ती असलेला खेळाडू जिंकतो.",
    "Starting cash defaults to ₹15,000 each. Set a shared amount or individual budgets before play. Online, the host takes seat 1 and guests fill seats in join order. Classic has no round limit. The last player wins. Quick ends after 20, 30, 50 or 100 rounds, or earlier if one player remains. Highest net worth wins, including upgrades and subtracting loans.",
  ],
  [
    Users,
    "मित्रांना जोडा",
    "Set up a room",
    "वेगवेगळ्या खात्यांनी लॉग इन करा. यजमानाने स्वतःसह ४×४ ते १२×१२ पट आणि २ ते १० जागा निवडून कोड पाठवावा. पहिल्या चालीपूर्वी सर्व जागा भराव्या लागतात. यजमान रिकाम्या जागा कमी करू शकतो किंवा नवीन जागा वाढवू शकतो.",
    "Sign in separately. The host picks a board from 4×4 to 12×12 and 2–10 seats including themselves and shares the room code. Fill every seat before the first roll. The host can change the limit without removing occupied seats.",
  ],
  [
    Users,
    "स्वयंचलित खेळ",
    "Auto Pilot",
    "ऑफलाइन खेळाडूच्या चालीसाठी १५ सेकंद थांबल्यावर संगणक फासे टाकतो, भाडे भरतो आणि खरेदी किंवा बांधकामासाठी ₹१,००० शिल्लक ठेवतो. पैसे कमी पडल्यास आधी तारण, नंतर विक्री. ऑफलाइन व्यवहार बंद असतात. परत आल्यावर नियंत्रण तुमचे. ऑनलाइन खेळाडूला वेळेचे बंधन नाही. त्याच्या निर्णयाची वाट पाहताना इतर सर्व सक्रिय मानवी खेळाडूंच्या मताने बॉट सुरू करता येतो. मतदानाने निवडलेला बॉट प्रत्येक चाल लगेच खेळतो. नियंत्रण परत देण्यासाठी पुन्हा सर्वांची संमती आवश्यक आहे. सलग पाच फेऱ्यांनंतर यजमान ऑफलाइन खेळाडूला काढू शकतो.",
    "After 15 seconds offline on your turn, Auto Pilot rolls, pays rent and keeps ₹1,000 in reserve when buying or upgrading. It mortgages before selling to cover deficits. No trades while offline. Rejoin to end offline automation. Online players have no time limit. While waiting for a decision, all other active human players must vote to enable a bot. A voted bot starts each turn immediately. Only a new unanimous vote restores control, even after reconnecting. The host can remove a guest after five consecutive offline turns.",
  ],
  [
    Dices,
    "तुमची चाल",
    "Take a turn",
    "४×४ ते ६×६ पटावर एक फासा टाका. ६ आल्यास पुन्हा संधी मिळते. ७×७ ते १२×१२ पटावर दोन फासे टाका आणि बेरजेइतके पुढे जा. फक्त ६ + ६ आल्यास पुन्हा संधी मिळते. आधी चाल पूर्ण करा. सुरुवात ओलांडल्यावर किंवा तिथे उतरल्यावर ₹२,००० मिळतात.",
    "On 4×4 to 6×6, roll one die. A six earns another roll. On 7×7 to 12×12, roll two dice and move by their sum. Only double six earns another roll. Resolve the space first. Collect ₹2,000 each time you pass or land on Start.",
  ],
  [
    KeyRound,
    "जागा विकत घ्या",
    "Buy or skip",
    "मोकळ्या जागेवर आल्यावर पुरेसे पैसे असल्यास ती विकत घ्या किंवा पुढे जा. कार्डचा रंग त्याचा गट दाखवतो. झेंड्यावरील रंग आणि क्रमांक मालक दाखवतात. खेळाडूच्या नावावर टॅप करून मालमत्ता पाहा.",
    "Buy an available space if you can afford it, or skip. The card colour identifies its set. The flag colour and number identify the owner. Tap a player to see their property cards.",
  ],
  [
    Coins,
    "भाडे आणि माफी",
    "Rent and waivers",
    "दुसऱ्याच्या जागेवर भाडे द्या किंवा त्या भेटीसाठी माफी मागा. मालकाचा भाडेमाफी पास असल्यास तो कधी वापरायचा हे तुम्ही ठरवा. नकार मिळाल्यावरही पास वापरता येतो. मिस्ट्री बॉक्सचे एक कूपन वापरून कोणत्याही मालकाला अर्धे भाडे द्या किंवा कूपन पुढच्या वेळेसाठी ठेवा. शिल्लक ऋण असल्यास मालमत्ता बँकेला विका, रोख रकमेसाठी व्यवहार करा किंवा तारण ठेवा. पैसे आणि मालमत्ता दोन्ही संपल्यावरच तुम्ही बाद होता.",
    "Pay the owner or request a waiver for this visit. You can use one rent pass from that owner, even after a refusal. Paying saves the pass for later. A Mystery Box voucher halves one rent payment to any owner. Choose it instead of a pass, even after a waiver is declined. The owner receives half. Unused vouchers carry over. Sell to the bank, trade for cash or mortgage assets to cover negative cash. Combine options until the shortfall is covered. At zero you can keep playing if you have property or the dragon. You are out when you have neither cash nor assets.",
  ],
  [
    KeyRound,
    "व्यवहार",
    "Trade",
    "फासे टाकण्यापूर्वी खेळाडू निवडा. कार्डे, रोख रक्कम आणि भाडेमाफी पास ठरवा. एक पास देणाऱ्याच्या कोणत्याही मालमत्तेवर एकदा चालतो. बांधकामासाठी पैसे कमी असल्यास व्यवहार करा, इतर मालमत्ता विका किंवा तारण ठेवा. मान्यता मिळाल्यावरच व्यवहार पूर्ण होतो. तारण ठेवलेली कार्डे वापरता येत नाहीत. संगणकाला मिळणारे मूल्य समान किंवा जास्त असल्यास तो व्यवहार मान्य करतो.",
    "Before rolling choose Trade, a player, and cards, cash or rent passes on either side. Each pass covers one visit to any property of its issuer. Short on an upgrade? Trade for cash, mortgage or sell other properties, then confirm the upgrade. Only acceptance transfers the assets. Bots accept equal or better value. Mortgaged deeds are excluded.",
  ],
  [
    Gift,
    "मिस्ट्री बॉक्स कूपन",
    "Mystery Box vouchers",
    "फासे टाकण्यापूर्वी कूपन वापरा किंवा पुढच्या चालीसाठी ठेवा. चाल वगळण्याचे एक कूपन वापरल्यास तुमची जागा बदलत नाही आणि पुढचा खेळाडू खेळतो. मोफत स्तरवाढ एका जागेचा एकच स्तर वाढवते (कमाल ३). अदलाबदलीत तुमचे एक कार्ड देऊन दुसऱ्याचे एक कार्ड लगेच घ्या. समोरच्या खेळाडूचा पूर्ण रंगसंच आणि तारण ठेवलेली कार्डे निवडता येत नाहीत.",
    "Before rolling, spend a saved voucher or keep it. Skip Roll spends one voucher to stay in place and pass the turn, even on a bonus roll. Free upgrade raises one property by one level, up to level 3. Swap exchanges one card each without approval. You may break your own set, but cannot take a card from another player’s complete set. Built levels stay with the cards. Mortgaged cards are excluded.",
  ],
  [
    Building2,
    "पूर्ण रंगसंच",
    "Full colour set",
    "एका रंगाच्या सर्व जागा तुमच्या असतील तर थेट स्तर ३ भाडे मिळते. कडेवरील ज्वाळा भाड्याचा स्तर दाखवतात. स्तर १ पिवळा, २ लाल आणि ३ निळा. संच फुटल्यास मूळ स्तर लागू होतो. तारण ठेवलेल्या जागेवर भाडे मिळत नाही.",
    "Own every property of a colour to charge level 3 rent. Border flames show the rent level. Yellow means level 1, red means level 2 and blue means level 3. Breaking a set restores built levels. Mortgaged cards earn no rent.",
  ],
  [
    Landmark,
    "तारण आणि कर्ज",
    "Mortgages and repayment",
    "फासे टाकण्यापूर्वी बँक उघडा. जागेच्या एकूण मूल्याच्या ५०% कर्ज मिळते. कर्जावर एकदाच १०% व्याज लागते. खरेदीसाठी पैसे कमी असतानाही तारण ठेवता येते. कर्ज फेडेपर्यंत मालकी कायम राहते पण भाडे आणि बांधकाम बंद राहतात. शिल्लक शून्य किंवा ऋण असल्यास बँकेला विकताना आधी बाकी कर्ज वजा होते.",
    "Open Bank before rolling, or mortgage when short on a purchase. Borrow half the total value. A ₹600 loan costs ₹660 to repay with the one-time 10% fee. Keep ownership and upgrades, but rent, sales and construction pause until you repay. At zero or below you can sell pledged cards after deducting debt.",
  ],
  [
    Landmark,
    "बँकेला विक्री",
    "Sell to the bank",
    "फासे टाकण्यापूर्वी किंवा खरेदीसाठी पैसे कमी असल्यास मालमत्ता विका. बँक खरेदीची किंमत आणि बांधकाम खर्च परत देते. विकलेल्या जागा पुन्हा रिकाम्या होतात. विक्री कायमची आहे. त्यानंतर खरेदीला स्वतंत्रपणे होकार द्या.",
    "Before rolling or when short on a purchase, select properties to sell for their full value including upgrades. Sold spaces become available at level zero. Confirm the sale, then choose whether to buy. If selling everything would still leave you short, choose Next without selling.",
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
    Music2,
    "संगीत",
    "Room music",
    "गाणे शोधण्यासाठी नाव लिहा. YouTube वरून व्हिडिओची लिंक कॉपी करून इथे पेस्ट करा. कोणताही खेळाडू व्हिडिओ चालवू, थांबवू, बदलू किंवा काढू शकतो. वेळपट्टी ओढा किंवा १० सेकंद पुढे किंवा मागे जा. आवाज फक्त तुमच्या उपकरणावर बदलतो.",
    "Search by name on YouTube, then paste the video link into Room music. Anyone can play, pause, replay, replace or remove the video. Drag the timeline or jump 10 seconds forward or back for everyone. My volume affects only your device.",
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
    "एकाच साधनावर माणसे किंवा संगणकासोबत खेळा. पैसे भरल्यावर ₹२,००० पेक्षा कमी उरणार असतील तर संगणक भाडेमाफी मागतो. अशा वेळी संगणक मालकाकडे किमान ₹२,००० असल्यास माफी मिळते. सर्व मानवी खेळाडू बाद झाल्यास संगणकाची पुढील चाल पाहण्यासाठी बटण दाबा.",
    "Play locally with friends or bots. Bots ask for a waiver if paying would leave them under ₹2,000. Bot owners grant it in that case if they hold at least ₹2,000. If all humans are eliminated, use Next bot turn to watch the remaining players.",
  ],
];
export function rentLadder(tile, activeLevel = null) {
  return `<div class="ladder" role="group" aria-label="Rent by level">${[0, 1, 2, 3]
    .map((level) => {
      const lang = edition?.lang || "mr";
      const en = level ? "Level " + level : "Base";
      const local = level ? word(lang,"Level")+" "+level : lang === "mr" ? "मूळ" : en;
      const label = local === en ? en : local + "<small>" + en + "</small>";
      const current = level === activeLevel ? ' aria-current="true"' : "";
      return `<span${current}>${label}<b>${money((tile.price / 5) * 2 ** level)}</b></span>`;
    })
    .join("")}</div>`;
}
function rates() {
  return `<label class="lookup"><input type="search" placeholder="Find a place" aria-label="Find a place"></label>
 <p>${bi("मूळ भाडे आणि प्रत्येक स्तरानंतरचे भाडे", "Base rent and rent after each upgrade")}</p>
 <div class="rates">${tiles
   .map((t) =>
     !t.price
       ? ""
       : `<section style="--district:${t.color}" data-name="${t.mr} ${t.en.toLowerCase()}">
 <h4>${bi(t.mr, t.en)}</h4>
 ${metric("किंमत", "Price", money(t.price))}${metric("बांधकाम", "Upgrade", money(t.price / 2))}
 ${rentLadder(t)}
 </section>`,
   )
   .join("")}</div>
 <p hidden class="empty">${bi("जागा सापडली नाही", "No matching places")}</p>`;
}
function specials() {
  return `<div class="lessons">${[
    [
      KeyRound, "ड्रॅगन", "Dragon",
      "फासे टाकण्यापूर्वी पिंजऱ्यावर टॅप करा. एकच ड्रॅगन आहे. किंमत सर्वाधिक सुरुवातीच्या रकमेच्या तिप्पट आहे. ड्रॅगन तुमच्यासोबत उडतो. तो विकल्यावर पूर्ण रक्कम परत मिळते. तो पुन्हा पिंजऱ्यात जातो.",
      "Tap the cage before rolling. There’s one dragon, priced at three times the highest starting budget. It flies with you and counts toward your net worth. Sell it for a full refund before a roll or when short of cash. It returns to the cage for anyone to buy.",
    ],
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
      "लकी ड्रॉ आणि मिस्ट्री बॉक्स",
      "Lucky Draw and Mystery Box",
      "रक्कम लगेच बदलते. पुढे गेल्यावर नवीन घराचे नियम लागू होतात. थेट तुरुंगात किंवा विश्रांतीला गेल्यास सुरुवातीचा बोनस मिळत नाही. ठिकाण निवडताना पटावर किंवा यादीत इतर कोणतेही घर निवडा. सुरुवात निवडल्यास ₹२,००० मिळतात.",
      "Cash changes immediately. Continue to move and follow the destination’s rules. Direct trips to Jail or Free Parking skip the Start bonus. With Choose your destination, tap any other space or pick it from the list and confirm. Only choosing Start earns the direct travel bonus of ₹2,000.",
    ],
  ]
    .map(lesson)
    .join(
      "",
    )}</div><div class="deck-pages">${decks.map((cards, i) => `<section><h4>${i ? bi("मिस्ट्री बॉक्स", "Mystery Box") : bi("लकी ड्रॉ", "Lucky Draw")}</h4>${cards.map(([m, e, v]) => metric(m, e, cardAmount(v))).join("")}</section>`).join("")}</div>`;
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
