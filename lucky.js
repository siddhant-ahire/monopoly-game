import { bilingual as bi, people, diceTotal, luckyRollMs, luckyRoll, advanceLucky } from "./data.js";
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

  return ({ opening, users, seat, code, local = false }) => {
    if (!opening) {
      clearInterval(timer);
      panel.close();
      previous = "";
      return;
    }
    const { round, phase, groups, dice, remaining, due } = opening;
    const final = phase === "result";
    const key = [round, phase, due, dice].join("|");
    if (key === previous) return;
    previous = key;
    clearInterval(timer);
    const title = final ? bi("खेळाचा क्रम", "Playing order")
      : round > 1 ? bi("बरोबरी · " + (round - 1), "Tie-breaker " + (round - 1))
      : bi("लकी डाइस", "Lucky Dice");
    const hint = final ? bi(users[groups[0][0]] + " प्रथम खेळतील", users[groups[0][0]] + " goes first")
      : round > 1 ? bi("फक्त बरोबरी झालेले खेळाडू पुन्हा फासे टाकतील", "Only tied players roll again. Other ranks are locked.")
      : bi("सर्वाधिक गुण मिळवणारा प्रथम खेळेल", "Highest roll goes first. This roll won’t move you.");
    const canRoll = phase === "roll" && seat >= 0 && !dice[seat];
    let rank = 1;
    const rows = groups.map(group => {
      const locked = group.length === 1;
      const place = locked ? "#" + rank : round > 1 ? rank + "–" + (rank + group.length - 1) : "";
      rank += group.length;
      return group.map(i => {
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
          (place ? '<b>' + place + '</b>' : '') +
          '<span class="lucky-name">' + users[i] + (i === seat ? " ★" : "") + prior + '</span>' +
          result + '</li>';
      }).join("");
    }).join("");
    panel.dataset.phase = phase;
    panel.innerHTML = '<div class="lucky-emblem">' + createElement(final ? Trophy : Dices).outerHTML +
      '</div><h2 id="lucky-title">' + title + '</h2><p>' + hint + '</p><ol>' + rows +
      '</ol><div class="lucky-action">' +
      (canRoll ? '<button id="lucky-roll">' + (local ? bi(users[seat] + " · फासे टाका", users[seat] + " · Roll for order") : bi("फासे टाका", "Roll for order")) + '</button>' : "") +
      '<div role="status"></div></div>';
    if (!panel.open) panel.showModal();
    const status = panel.querySelector('[role="status"]');
    const deadline = performance.now() + remaining;
    function update() {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      const label = final ? bi("खेळ सुरू होईल", "Game starts")
        : phase === "reveal" ? bi("गुण मोजत आहोत", "Ranking rolls")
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
    if (draw.phase !== "roll" && now >= draw.due) {
      const next = advanceLucky(draw, game.size, now, random);
      if (!next) {
        game.order = draw.groups.flat();
        game.turn = game.order[0];
        delete game.opening;
        show({});
        finish();
        return;
      }
      game.opening = draw = next;
    }
    const waiting = () => draw.dice.findIndex((d, i) => !d && i < game.humans);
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
