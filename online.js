import { luckyPanel } from "./lucky";
import { eventCard, destinationPicker } from "./event-card";
import { roomText } from "./room-labels.js";
import { pickerHTML, setupWorld } from "./world-picker.js";
import { bilingual as bi } from "./data.js";
import { roomChat } from "./chat";
import { roomMusic } from "./music";
import {
  modePicker,
  setupMode,
  readLimit,
  budgetPicker,
  setupBudgets,
  readBudgets,
  boardPicker,
  rescueChoices,
  rescueAction,
  dealSummary, offerDialog, upgradeBuyer,
} from "./deals";
import { offer, selectSale, loanDialog } from "./bank";
import { callPanel } from "./call";
import { passesFor, voucherRent, money, tiles, viewBoard, seats, rentFor, diceTotal } from "./data";
import { createElement, Play, X, Users, KeyRound, LogOut } from "lucide";
import "./online.css";
const icon = (i) => createElement(i).outerHTML;
const $ = (s) => document.querySelector(s);
const promoCover = "https://res.cloudinary.com/u3gtkld9/image/upload/v1798390733/World-Tycoon-Cover.jpg";
const promoMobile = "https://res.cloudinary.com/u3gtkld9/video/upload/v1798390737/World-Tycoon-Mobile.mp4";
const promoFullHD = "https://res.cloudinary.com/u3gtkld9/video/upload/v1798390751/World-Tycoon-English.mp4";
const promoSubtitles = "https://res.cloudinary.com/u3gtkld9/raw/upload/v1798390732/World-Tycoon-English.srt";

function showPromo() {
  const viewer = document.createElement("dialog");
  const mobile = matchMedia("(max-width: 760px), (pointer: coarse) and (max-height: 600px)").matches;
  viewer.className = "promo-viewer";
  viewer.setAttribute("aria-label", "World Tycoon trailer in English");
  viewer.innerHTML = `<button aria-label="Close">${icon(X)}</button>
    <video playsinline controls preload="none" poster="${promoCover}" src="${mobile ? promoMobile : promoFullHD}"></video>
    <a hidden href="${mobile ? promoFullHD : promoMobile}" target="_blank" rel="noopener">Open ${mobile ? "Full HD" : "mobile"} video</a>`;
  const video = viewer.querySelector("video");
  // Native tracks require WebVTT. The video already includes visible captions.
  const captions = new AbortController();
  let trackUrl;
  fetch(promoSubtitles, { signal: captions.signal })
    .then(response => response.ok ? response.text() : "")
    .then(srt => {
      if (!srt || captions.signal.aborted) return;
      const vtt = srt.trim().replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
      trackUrl = URL.createObjectURL(new Blob(["WEBVTT\n\n", vtt, "\n"], { type: "text/vtt" }));
      const track = document.createElement("track");
      Object.assign(track, { kind: "subtitles", srclang: "en", label: "English", src: trackUrl });
      video.append(track);
    })
    .catch(() => {}); // Optional captions must never interrupt playback.
  video.onerror = () => {
    viewer.querySelector("a").hidden = false;
  };
  viewer.onclick = (e) => {
    if (e.target === viewer || e.target.closest("button")) viewer.close();
  };
  viewer.onclose = () => {
    captions.abort();
    if (trackUrl) URL.revokeObjectURL(trackUrl);
    video.pause();
    video.removeAttribute("src");
    video.load();
    viewer.remove();
  };
  document.body.append(viewer);
  viewer.showModal();
  // Keep native controls available if the device requires a second tap.
  video.play().catch(() => {});
}
// The shared API also returns bilingual errors for older clients.
const lobbyError = (error) => error.message.replace(/^[\u0900-\u097f][^·]* · /, "");
async function post(path, body = {}) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Game server unavailable");
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
export async function online({ characterButton, render, motion, results, previewBoard, landing }) {
  const sidebar = $("aside"),
    roll = $("#roll");
  const lobby = document.createElement("section");
  lobby.id = "lobby";
  lobby.className = "panel";
  sidebar.prepend(lobby);
  document.body.classList.add("lobby");
  $("#tools").lastChild.hidden = true;
  const solo = '<a class="solo" href="?solo">Play offline</a>';
  let session;
  try {
    session = await post("session");
  } catch (e) {
    lobby.innerHTML = bi("सर्व्हर उपलब्ध नाही", e.message) + solo;
    return;
  }
  const auth = (register) => {
    lobby.innerHTML = `<button type="button" class="promo-preview" aria-haspopup="dialog">
    <img src="${promoCover}" alt="">
    <i>${icon(Play)}</i><span>Watch trailer<small>English · 4:50</small></span>
  </button><h2>${bi("मित्रासोबत खेळा", "Play with a friend")}</h2>
  <p>${bi("२ ते १० खेळाडू, एक खासगी खोली", "Private room for 2–10 players")}</p>
  <form><label>${bi("वापरकर्ता नाव", "Username")}<input name="name" required minlength="2" maxlength="16" autocomplete="username" placeholder="Siddhant"></label>
  <label>${bi("पासवर्ड", "Password")}<input name="password" required type="password" minlength="8" maxlength="128" autocomplete="${register ? "new" : "current"}-password" placeholder="8+ characters"></label>
  <div role="alert"></div><button class="primary">${icon(KeyRound)}${register ? bi("खाते तयार करा", "Create account") : bi("लॉग इन करा", "Sign in")}</button></form>
  <button class="switch">${register ? "Sign in" : "Create account"}</button>${solo}`;
    $(".promo-preview").onclick = showPromo;
    $(".switch").onclick = () => auth(!register);
    $("#lobby form").onsubmit = async (e) => {
      e.preventDefault();
      const b = $("#lobby .primary");
      b.disabled = true;
      try {
        await post(
          register ? "register" : "login",
          Object.fromEntries(new FormData(e.target)),
        );
        session = await post("session");
        enter();
      } catch (e) {
        $("#lobby [role=alert]").textContent = lobbyError(e);
        b.disabled = false;
      }
    };
  };
  const options = (size, min = 2) =>
    seats
      .map(
        (n) =>
          `<option value="${n}" ${n === size ? "selected" : ""} ${n < min ? "disabled" : ""}>${n}</option>`,
      )
      .join("");
  let validateBudget;
  async function join(path) {
    const buttons = lobby.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));

    try {
      await post(path, {
        code: $("#code").value,
        capacity: Number($("#capacity").value),
        lucky: $("#turn-order").value === "lucky",
        size: Number($("#board-size").value),
        edition: lobby.querySelector(".world-picker").edition?.id,
        roundLimit: readLimit(lobby),
        ...(path === "create" ? readBudgets(lobby) : {}),
      });
      location.reload();
    } catch (e) {
      $("#lobby [role=alert]").textContent = lobbyError(e);
      buttons.forEach((b) => (b.disabled = false));
      validateBudget();
    }
  }
  function enter() {
    if (!session.user) return auth(false);
    if (session.room) {
      viewBoard({edition:session.edition});
      return openRoom();
    }
    lobby.innerHTML = `<div class="symbol">${icon(Users)}</div>
  <h2>${bi("नमस्कार, " + session.user, "Welcome, " + session.user)}</h2>
  <button id="character" type="button"></button>
  ${pickerHTML}${modePicker(true)}${boardPicker(9)}<label class="seats">${bi("तुमच्यासह एकूण खेळाडू", "Total players including you")}<select id="capacity" aria-label="Room capacity">${options(2)}</select></label>
  <label class="seats">${bi("खेळाचा क्रम", "Turn order")}<select id="turn-order" aria-label="Turn order"><option value="lucky">Lucky Dice</option><option value="join">Join order</option></select></label>
  ${budgetPicker()}
  <button id="create" class="primary">${bi("खोली तयार करा", "Create room")}</button>
  <form><label>${bi("मित्राचा कोड", "Friend’s room code")}<input id="code" maxlength="32" autocapitalize="characters" spellcheck="false" required autocomplete="off" placeholder="XXXXXXXXXX"></label>
  <div role="alert"></div><button class="secondary">${bi("सामील व्हा", "Join room")}</button></form>
  <button id="logout">${icon(LogOut)} Sign out</button>${solo}`;
    characterButton($("#character"), session, post);
    setupMode(lobby);
    validateBudget = setupBudgets(
      lobby,
      $("#capacity"),
      $("#create"),
      session.user,
    );
    const size = lobby.querySelector("#board-size");
    const updatePreview = () =>
      previewBoard(lobby.querySelector(".world-picker").edition, Number(size.value), !!landing);
    setupWorld(lobby, landing, updatePreview);
    size.addEventListener("change", updatePreview);
    $("#create").onclick = () => join("create");
    $("#lobby form").onsubmit = (e) => {
      e.preventDefault();
      join("join");
    };
    $("#logout").onclick = async () => {
      await post("logout");
      location.reload();
    };
  }
  function openRoom() {
    document.body.classList.replace("lobby", "live");
    lobby.remove();
    sidebar.insertAdjacentHTML(
      "afterbegin",
      '<section id="call" class="panel"></section>',
    );
    roll.insertAdjacentHTML(
      "afterend",
      '<section id="prompt" class="panel" hidden></section>',
    );
    const prompt = $("#prompt");
    const showLucky = luckyPanel(post);
    let latest,
      seen = -1,
      animating = false,
      paused = true,
      closed = false;
    // Keep the video iframe mounted when the viewport changes.
    const gameColumn = document.createElement("div");
    gameColumn.className = "game-column";
    gameColumn.append(...sidebar.children);
    sidebar.append(gameColumn);
    const social = document.createElement("div");
    social.className = "social-column";
    sidebar.append(social);
    const chat = roomChat(social, post, session);
    const music = roomMusic(social, post, session.room);
    const events = new EventSource("/api/events");
    function close(message) {
      if (closed) return;
      closed = true;
      events.close();
      music.stop();
      call.stop();
      if (message) alert(message);
      location.reload();
    }
    roll.disabled = true;
    roll.innerHTML = bi("जोडत आहे", "Connecting…");
    const call = callPanel($("#call"), post, session.rtc, async () => {
      if (
        !confirm(
          latest?.seat === 0
            ? roomText("सर्वांसाठी खोली बंद करायची?", "End room for everyone?")
            : roomText("खोली सोडायची?", "Leave and give up your seat?"),
        )
      )
        return;
      try {
        await post("leave", { code: session.room });
      } finally {
        close();
      }
    });
    $(".roomhead").insertAdjacentHTML(
      "afterend",
      '<div class="seats" id="occupancy"></div><div id="away"></div><div id="bot-votes"></div>',
    );
    let countdown;
    function showVotes(data) {
      const box = $("#bot-votes");
      box.replaceChildren();
      const me = data.users[data.seat];
      data.ballots?.forEach((ballot, j) => {
        if (!ballot) return;
        const { automated, votes, voters, version } = ballot;
        const canVote = voters.includes(me);
        if (!automated && !canVote && !votes.length) return;
        const user = data.users[j], voted = votes.includes(me);
        const row = document.createElement("div");
        row.className = automated ? "bot-active" : "";
        const count = votes.length + "/" + voters.length;
        row.innerHTML = bi(
          user + (automated ? " · बॉट सुरू" : " · बॉटसाठी मते") + " · " + count,
          user + (automated ? " · Bot on · Restore " : " · Bot votes ") + count,
        );
        if (canVote) {
          const button = document.createElement("button");
          button.dataset.botSeat = j;
          button.setAttribute("aria-pressed", String(voted));
          button.innerHTML = voted ? bi("मत मागे घ्या", "Undo vote")
            : automated ? bi("नियंत्रण परत द्या", "Vote to restore")
              : bi("बॉटसाठी मत द्या", "Vote for bot");
          button.onclick = async () => {
            if (paused || closed || animating) return;
            button.disabled = true;
            try {
              await post("pilotVote", {
                code: data.code, user, version, rev: data.game.rev,
                enable: !automated, vote: !voted,
              });
            } catch (e) {
              $("#notice").textContent = e.message;
              button.disabled = false;
            }
          };
          row.append(button);
        }
        box.append(row);
      });
    }
    function showAway(data) {
      showVotes(data);
      clearInterval(countdown);
      const box = $("#away"),
        { pilot, users, online, game, offlineRounds, seat } = data;
      box.replaceChildren();
      if (game.over || !data.ready) return;
      users.forEach((name, j) => {
        const bot = data.ballots?.[j]?.automated;
        if ((online[j] && !bot) || game.players[j].out) return;
        if (bot && online[j] && pilot?.seat !== j) return;
        const row = document.createElement("div");
        const label = document.createElement("span");
        row.append(label);
        box.append(row);
        const rounds = offlineRounds[j];
        if (!bot && pilot?.seat === j && !pilot.running) {
          const deadline = performance.now() + pilot.remaining;
          const update = () => {
            const seconds = Math.max(
              0,
              Math.ceil((deadline - performance.now()) / 1000),
            );
            label.innerHTML = bi(
              name + " · " + seconds + " सेकंदांत स्वयंचलित खेळ",
              "Offline · Auto Pilot in " + seconds + "s",
            );
          };
          update();
          countdown = setInterval(update, 500);
        } else
          label.innerHTML =
            pilot?.seat === j
              ? bi(name + " · स्वयंचलित खेळ", "Auto Pilot playing")
              : bi(name + " · ऑफलाइन", "Offline · " + rounds + " / 5 rounds");
        if (!online[j] && seat === 0 && j > 0 && rounds >= 5) {
          const kick = document.createElement("button");
          kick.innerHTML = bi("हटवा", "Remove");
          kick.onclick = async () => {
            if (
              !confirm(
                roomText(
                  name + " यांना खेळातून काढायचे? मालमत्ता बँकेकडे जाईल.",
                  "Remove " + name + " and return their properties to the bank?",
                ),
              )
            )
              return;
            try {
              await post("kick", {
                code: data.code,
                user: name,
                epoch: data.epoch,
              });
            } catch (e) {
              $("#notice").textContent = e.message;
            }
          };
          row.append(kick);
        }
      });
    }
    function capacityBar(data) {
      showAway(data);
      const { seat, users, capacity, game } = data;
      $("#occupancy").innerHTML =
        bi(
          "खेळाडू " + users.length + " / " + capacity,
          users.length +
            " of " +
            capacity +
            " joined · " +
            game.size +
            " × " +
            game.size,
        ) +
        (seat === 0 && !game.over
          ? `<label>${bi("मर्यादा", "Seats")}<select id="resize" aria-label="Change room capacity">${options(capacity, users.length)}</select></label>`
          : bi("यजमान", users[0]));
      const resize = $("#resize");
      if (resize)
        resize.onchange = async () => {
          resize.disabled = true;
          try {
            await post("resize", {
              code: data.code,
              capacity: Number(resize.value),
            });
          } catch (err) {
            $("#notice").textContent = err.message;
            capacityBar(latest);
          }
        };
    }
    async function act(action, assets) {
      if (paused || animating || closed || latest.ballots?.[latest.seat]?.automated) return;
      roll.disabled = true;
      prompt.querySelectorAll("button").forEach((b) => (b.disabled = true));
      try {
        await post("move", {
          code: latest.code,
          action,
          assets,
          rev: latest.game.rev,
        });
      } catch (e) {
        $("#notice").textContent = e.message;
        draw();
      }
    }
    function draw() {
      if (!latest || closed || animating) return;
      const { game: g, seat, users, ballots } = latest;
      const automated = ballots?.[seat]?.automated;
      const online = latest.online.map((on, j) => on && !ballots?.[j]?.automated);
      viewBoard(g);
      const i = g.turn,
        n = g.players[i].pos,
        t = tiles[n],
        phase = g.phase;
      const owner = users[g.owners[n]],
        due = money(rentFor(g, n));
      const active = phase === "request" ? g.owners[n] : i;
      const missing = latest.online.findIndex((v, k) => !v && !g.players[k].out);
      const bankAction =
        phase === "roll" && seat === i && !automated && !paused && !g.over && latest.ready
          ? (action, assets) => {
              if (latest.game.rev === g.rev && latest.seat === seat)
                act(action, assets);
            }
          : null;
      render(g, users, seat, bankAction, online, latest.clockOffset);
      showLucky(latest);
      roll.hidden = false;
      roll.disabled = true;
      prompt.hidden = true;
      prompt.innerHTML = "";
      if (!g.over && (paused || !latest.ready)) {
        roll.innerHTML = latest.opening ? bi("लकी डाइस", "Lucky Dice") : paused
          ? bi("पुन्हा जोडत आहे", "Reconnecting…")
          : missing !== -1
            ? bi("पुन्हा जोडण्याची प्रतीक्षा", "Waiting for " + users[missing])
            : bi("मित्राला हा कोड पाठवा", latest.code);
        return;
      }
      if (g.over) {
        roll.disabled = false;
        roll.innerHTML = bi("निकाल", "Results");
        roll.onclick = results;
        return;
      }
      if (phase === "card") {
        roll.hidden = true;
        prompt.hidden = false;
        prompt.innerHTML =
          "<div><b>" + users[i] + "</b>" + bi(t.mr, t.en) + "</div>" +
          eventCard(g, g.card);
        if (!automated && seat === i && g.card[3] === "choose") {
          destinationPicker(prompt, g, destination => {
            if (g.rev === latest.game.rev) act("continue", { destination });
          });
        } else if (!automated && seat === i) {
          prompt.insertAdjacentHTML("beforeend", '<footer><button data-action="continue">' +
            bi("पुढे जा", "Continue") + "</button></footer>");
          prompt.querySelector("button").onclick = () => act("continue");
        }
        return;
      }
      if (g.players[seat].out && phase !== "trade") {
        roll.innerHTML = bi(
          "पैसे व मालमत्ता संपली · तुम्ही बाद",
          "No cash or property left · Spectating",
        );
        return;
      }
      if (phase === "trade") {
        const d = g.deal;
        roll.hidden = true;
        prompt.hidden = false;
        prompt.innerHTML =
          bi(
            "व्यवहार · " + users[d.to] + " यांचा निर्णय",
            "Trade · Waiting for " + users[d.to],
          ) +
          dealSummary(g, d, users) +
          (!automated && seat === d.to
            ? '<footer><button data-action="accept">' +
              bi("मान्य", "Accept") +
              '</button><button data-action="reject">' +
              bi("नकार", "Decline") +
              "</button></footer>"
            : !automated && seat === i
              ? '<footer><button data-action="cancel">' +
                bi("रद्द करा", "Cancel offer") +
                "</button></footer>"
              : "");
        const accept = prompt.querySelector("[data-action=accept]");
        if (accept && !online[i]) accept.disabled = true;
        prompt
          .querySelectorAll("button")
          .forEach((btn) => (btn.onclick = () => act(btn.dataset.action)));
        return;
      }
      if (latest.pilot) {
        roll.innerHTML = bi(
          users[latest.pilot.seat] + (ballots?.[latest.pilot.seat]?.automated ? " · बॉट" : " · ऑफलाइन"),
          latest.pilot.running
            ? "Auto Pilot playing"
            : "Waiting for " + users[latest.pilot.seat] + " · Auto Pilot",
        );
        return;
      }
      if (active !== seat) {
        roll.innerHTML = bi(
          users[active] + " चा डाव",
          phase === "request"
            ? "Considering rent waiver"
            : "Waiting for " +
                users[active] +
                (g.bonus && phase === "roll" ? " · Bonus roll" : ""),
        );
        return;
      }
      if (phase === "rescue") {
        roll.hidden = true;
        prompt.hidden = false;
        prompt.innerHTML = rescueChoices(g, online);
        prompt.querySelectorAll("[data-action]").forEach((btn) => {
          btn.onclick = async () => {
            const action = btn.dataset.action;
            const assets = await rescueAction(g, users, action, online);
            if (assets && g.rev === latest?.game?.rev && seat === latest.seat)
              act(action, assets);
          };
        });
        return;
      }
      if (phase === "roll") {
        roll.disabled = false;
        roll.onclick = () => act("roll");
        return;
      }
      roll.hidden = true;
      prompt.hidden = false;
      let text = bi(t.mr, t.en),
        actions = [];
      if (
        (phase === "buy" && g.players[i].cash < t.price) ||
        (phase === "upgrade" && g.players[i].cash < t.price / 2)
      ) {
        const trade =
          phase === "upgrade" &&
          g.players.some((_, j) => upgradeBuyer(g, j, online));
        const { summary, enough, sell, skip, canBorrow, borrow } = offer(
          g,
          trade,
        );
        prompt.innerHTML =
          "<div>" +
          text +
          bi("भाडे " + due, "Rent") +
          "</div>" +
          summary +
          "<footer>" +
          (g.players[i].dragon ? '<button data-action="sellDragon">' + bi("ड्रॅगन विका","Sell dragon") + '</button>' : "") +
          (canBorrow
            ? '<button data-action="mortgage">' + borrow + "</button>"
            : "") +
          (enough ? '<button data-action="sell">' + sell + "</button>" : "") +
          (trade
            ? '<button data-action="offer">' +
              bi("व्यवहार", "Trade") +
              "</button>"
            : "") +
          '<button data-action="skip">' +
          skip +
          "</button></footer>";
        const dragonSale = prompt.querySelector('[data-action="sellDragon"]');
        if (dragonSale) dragonSale.onclick = () => act("sellDragon");
        prompt.querySelector('[data-action="skip"]').onclick = () =>
          act("skip");
        if (trade)
          prompt.querySelector('[data-action="offer"]').onclick = async () => {
            const deal = await offerDialog(g, users, online, true);
            if (deal && latest.game.rev === g.rev && latest.seat === seat)
              act("offer", deal);
          };
        if (canBorrow)
          prompt.querySelector('[data-action="mortgage"]').onclick =
            async () => {
              const choice = await loanDialog(g, true);
              if (choice && latest.game.rev === g.rev && latest.seat === seat)
                act(choice.action, choice.assets);
            };
        if (enough)
          prompt.querySelector('[data-action="sell"]').onclick = async () => {
            const selection = await selectSale(g);
            if (selection && latest.game.rev === g.rev && latest.seat === seat)
              act("sell", selection);
          };
        return;
      }
      if (["buy", "upgrade"].includes(phase)) {
        const buy = phase === "buy",
          price = money(buy ? t.price : t.price / 2);
        text += bi("भाडे " + due, "Current rent");
        actions = [
          [
            phase,
            bi((buy ? "खरेदी " : "बांधकाम ") + price, buy ? "Buy" : "Upgrade"),
          ],
          ["skip", bi("पुढे जा", "Skip")],
        ];
      } else if (phase === "request") {
        text += bi(
          users[i] + " साठी " + due + " माफ करायचे?",
          users[i] + " asks for a one-time waiver",
        );
        actions = [
          ["waive", bi("माफ करा", "Waive rent")],
          ["decline", bi("भाडे घ्या", "Decline")],
        ];
      } else {
        text += bi(
          (phase === "due" ? "विनंती नाकारली · " : "") + "भाडे " + due,
          (phase === "due" ? "Declined · " : "") + "Pay " + owner,
        );
        const half = voucherRent(g);
        if (g.players[i].cash < (half || rentFor(g, n)))
          text += (g.owners.includes(i) || g.players[i].dragon)
            ? bi(
                "उरलेल्या रकमेसाठी विक्री, व्यवहार किंवा तारण निवडा",
                "After payment, sell, trade or mortgage assets",
              )
            : bi("भरल्यास बाद व्हाल", "Payment eliminates you");
        actions = [["pay", bi(owner + " ला द्या", "Pay " + due)]];
        if (half)
          actions.push(["useVoucher", bi(
            "५०% कूपन · " + money(half) + " द्या",
            "Use 50% voucher · Pay " + money(half) + " · " + g.players[i].vouchers + " left",
          )]);
        const count = passesFor(g, i, g.owners[n]);
        if (count)
          actions.push([
            "usePass",
            bi("पास वापरा · " + count, "Use rent pass · " + count + " left"),
          ]);
        if (phase === "rent")
          actions.push(["ask", bi("भाडेमाफी मागा", "Ask to waive")]);
      }
      prompt.innerHTML =
        "<div>" +
        text +
        "</div><footer>" +
        actions
          .map(
            ([id, label]) =>
              '<button data-action="' + id + '">' + label + "</button>",
          )
          .join("") +
        "</footer>";
      prompt
        .querySelectorAll("button")
        .forEach((b) => (b.onclick = () => act(b.dataset.action)));
    }
    let queue = Promise.resolve();
    async function update(data) {
      if (closed) return;
      const g = data.game;
      if (seen >= 0 && g.rev > seen && g.motion) {
        animating = true;
        roll.disabled = true;
        prompt.hidden = true;
        roll.hidden = false;
        roll.innerHTML = bi(
          "चाल सुरू आहे",
          g.motion.dice
            ? data.users[g.motion.i] + " rolled " + diceTotal(g.motion.dice)
            : data.users[g.motion.i] + " → " + tiles[g.motion.to].en,
        );
        await motion(g.motion);
        animating = false;
      }
      seen = g.rev;
      latest = data;
      draw();
    }
    events.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "ended") return close();
      if (data.type === "replaced") {
        closed = true;
        events.close();
        music.stop();
        call.stop();
        location.replace("?solo");
        return;
      }
      if (data.type === "chat") return chat.receive(data.message);
      if (data.chat) chat.connect(data.chat);
      if (data.type === "music") return music.receive(data.music);
      music.receive(data.music);
      if (data.type === "signal") return call.signal(data);
      data.clockOffset = (data.serverNow ?? Date.now()) - Date.now();
      if (session.edition) data.game.edition = session.edition;
      paused = false;
      call.state(data);
      capacityBar(data);
      queue = queue.then(() => update(data)).catch(() => location.reload());
    };
    events.onerror = () => {
      paused = true;
      chat.disconnect();
      music.disconnect();
      call.disconnect();
      draw();
      if (events.readyState === EventSource.CLOSED) close();
    };
    window.addEventListener("pagehide", () => events.close(), { once: true });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
  }
  enter();
}
