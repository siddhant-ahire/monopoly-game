import { bilingual as bi, people, diceTotal, luckyRollMs, luckyRoll, advanceLucky, recordLucky } from "./data.js";
import { createElement, Dices, Trophy } from "lucide";
import "./lucky.css";

const dots = ["", "5", "19", "159", "1379", "13579", "134679"];
function die(value) {
  return '<i class="lucky-die" aria-hidden="true">' +
    [...dots[value]].map(n => '<i style="grid-area:' +
      Math.ceil(n / 3) + '/' + ((n - 1) % 3 + 1) + '"></i>').join("") + "</i>";
}

export function luckyPanel(post) {
  const panel = document.createElement("dialog");
  panel.id = "lucky";
  panel.setAttribute("aria-labelledby", "lucky-title");
  panel.oncancel = e => e.preventDefault();
  document.body.append(panel);
  let timer, previous = "";

  let seenResult = false;
  return ({ opening, users, seat, code, local = false, game, review = false, onClose }) => {
    const dismissed = code && "lucky-dismissed:" + code + ":" + users[seat];
    if (!opening && game?.luckyResult) {
      if (!review && (seenResult || (dismissed && sessionStorage.getItem(dismissed)))) return;
      seenResult = true;
      opening = game.luckyResult;
      seat = opening.users.indexOf(users[seat]);
      users = opening.users;
    }
    if (!opening) {
      clearInterval(timer);
      panel.close();
      previous = "";
      return;
    }
    const { round, phase, groups, dice, remaining, due } = opening;
    const final = phase === "result";
    const key = [round, phase, due, dice].join("|");
    if (key === previous && panel.open) return;
    previous = key;
    clearInterval(timer);
    const title = final ? bi("खेळाचा क्रम", "Playing order")
      : round > 1 ? bi("बरोबरी · " + (round - 1), "Tie-breaker " + (round - 1))
      : bi("लकी डाइस", "Lucky Dice");
    const playoff = round > 1 && !final;
    const pending = groups.filter(g => g.length > 1 && g.some(i => !dice[i]));
    const hint = final ? bi(users[groups[0][0]] + " प्रथम खेळतील", users[groups[0][0]] + " goes first")
      : playoff && pending.length > 1 && !local
        ? bi("प्रत्येक गट एकाच वेळी खेळू शकतो", "Groups roll at the same time, each for its own places.")
      : round > 1 ? bi("फक्त बरोबरी झालेले खेळाडू पुन्हा फासे टाकतील", "Only tied players roll again. Other ranks are locked.")
      : bi("सर्वाधिक गुण मिळवणारा प्रथम खेळेल", "Highest roll goes first. This roll won’t move you.");
    const canRoll = phase === "roll" && seat >= 0 && !dice[seat];
    let rank = 1, match = 0;
    const rows = groups.map(group => {
      const locked = group.length === 1;
      const place = locked ? "#" + rank : round > 1 ? rank + "–" + (rank + group.length - 1) : "";
      rank += group.length;
      const active = playoff && !locked && canRoll && group.includes(seat);
      const rows = group.map(i => {
        const values = dice[i];
        const scores = opening.history[i];
        const prior = scores.length
          ? '<small>' + [...scores, values ? diceTotal(values) : "…"].join(" → ") + '</small>'
          : "";
        const tied = !locked && phase === "reveal" &&
          group.some(j => j !== i && diceTotal(values) === diceTotal(dice[j]));
        const result = values
          ? '<span class="lucky-faces">' + values.map(die).join("") + '</span><strong>' + diceTotal(values) + '</strong>'
          : '<span class="lucky-wait">•••</span>';
        return '<li style="--seat:' + people[i] + '" class="' +
          (locked ? "locked" : tied ? "tied" : "rolling") + '" data-seat="' + i + '">' +
          (playoff && canRoll && i === seat ? '<b class="rolling-now">' + bi("आता", local ? "Now" : "You") + '</b>' : place ? '<b>' + place + '</b>' : '') +
          '<span class="lucky-name">' + users[i] + (i === seat ? " ★" : "") + prior + '</span>' +
          result + '</li>';
      }).join("");
      if (!playoff) return rows;
      if (locked) return '<ol>' + rows + '</ol>';
      match++;
      const score = opening.history[group[0]].at(-1);
      const done = group.every(i => dice[i]);
      const next = local && pending[1] === group;
      const state = done ? bi("पूर्ण", "Rolled") : active ? bi("आता खेळा", local ? "Up now" : "Your roll")
        : next ? bi("यानंतर", "Up next") : local ? bi("प्रतीक्षा", "Waiting") : bi("सुरू आहे", "Live");
      return '<section class="tie-group' + (active ? " current" : done ? " done" : "") + '">' +
        '<header>' + bi("सामना " + match + " · समान गुण " + score, "Group " + match + " · Tied on " + score) +
        '<b>#' + place + '</b><em>' + state + '</em></header><ol>' + rows + '</ol></section>';
    }).join("");
    panel.dataset.phase = phase;
    panel.innerHTML = '<div class="lucky-emblem">' + createElement(final ? Trophy : Dices).outerHTML +
      '</div><h2 id="lucky-title">' + title + '</h2><p>' + hint + '</p>' +
      (playoff ? '<div class="tie-list">' + rows + '</div>' : '<ol>' + rows + '</ol>') +
      '<div class="lucky-action">' +
      (canRoll ? '<button id="lucky-roll">' + (local ? bi(users[seat] + " · फासे टाका", users[seat] + " · Roll for order") : bi("फासे टाका", "Roll for order")) + '</button>' : "") +
      (final ? '<button id="lucky-close">' + bi("बंद करा", "Close") + '</button>' : '<div role="status"></div>') +
      '</div>';
    if (!panel.open) panel.showModal();
    if (playoff && canRoll) {
      const current = panel.querySelector(".current");
      const target = current.offsetHeight < panel.clientHeight - 100 ? current : current.querySelector(".rolling-now");
      if (target.getBoundingClientRect().bottom > panel.getBoundingClientRect().bottom - 95 ||
          target.getBoundingClientRect().top < panel.getBoundingClientRect().top)
        target.scrollIntoView({block:"center"});
    }
    if (final) {
      panel.scrollTop = 0;
      panel.querySelector("#lucky-close").onclick = () => {
        panel.close();
        onClose?.();
        if (dismissed) sessionStorage.setItem(dismissed, "1");
      };
      return;
    }
    const status = panel.querySelector('[role="status"]');
    const deadline = performance.now() + remaining;
    function update() {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      const label = phase === "reveal" ? bi("गुण मोजत आहोत", "Ranking rolls")
        : bi("आपोआप फासे पडतील", "Auto-roll");
      status.innerHTML = label + (phase === "reveal" ? "" : "<b>" + seconds + "s</b>");
    }
    update();
    timer = setInterval(update, 250);
    const button = panel.querySelector("button");
    if (button) button.onclick = async () => {
      button.disabled = true;
      try {
        await post("luckyRoll", { code, round, due });
      } catch {
        button.disabled = false;
      }
    };
  };
}

// Local players share one button. Only the current human has a deadline.
// Keep the draw in the save so that reloading never rerolls a settled score.
export function offlineDraw(game, users, show, save, finish) {
  const random = max => Math.floor(Math.random() * max);
  let timer;
  function refresh(clicked = false) {
    clearTimeout(timer);
    const now = Date.now();
    let draw = game.opening;
    if (draw.phase === "reveal" && now >= draw.due)
      game.opening = draw = advanceLucky(draw, game.size, now, random);
    if (draw.phase === "result") {
      recordLucky(game, draw, users);
      save();
      show({ opening: draw, users, seat: -1, local: true, onClose() {
        delete game.opening;
        finish();
      } });
      return;
    }
    const waiting = () => draw.groups.flat().find(i => !draw.dice[i] && i < game.humans) ?? -1;
    if (draw.phase === "roll") {
      for (let i = game.humans; i < users.length; i++)
        if (!draw.dice[i]) luckyRoll(draw, i, game.size, now, random);
      const seat = waiting();
      if (seat >= 0 && (clicked || now >= draw.due)) {
        luckyRoll(draw, seat, game.size, now, random);
        if (draw.phase === "roll") draw.due = now + luckyRollMs;
      }
    }
    save();
    const remaining = Math.max(0, draw.due - now);
    show({ opening: { ...draw, remaining }, users, seat: waiting(), local: true });
    timer = setTimeout(refresh, remaining);
  }
  refresh();
  return () => refresh(true);
}
