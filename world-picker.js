import { specialBoards, specialBoard, worldMap } from "./special-boards.js";
import { boardLink } from "./board-link.js";
import { Globe2, Castle, Sailboat, Swords, Sparkles, ChevronRight, Share2, Copy, X, createElement } from "lucide";
import { symbol, word } from "./languages.js";
import "./world.css";

const mumbai = "IN:1275339";
const featured = [
  ["IN:1275339", "Mumbai"],
  ["IN:1259229", "Pune"],
  ["IN:1273294", "Delhi"],
  ["IN:1264527", "Chennai"],
  ["IN:1277333", "Bengaluru"],
  ["US:5128581", "New York City"],
  ["CN:1816670", "Beijing"],
  ["JP:1850147", "Tokyo"],
  ["FR:2988507", "Paris"],
];
const languages = new Intl.DisplayNames(["en"], { type: "language" });
const language = (code) => languages.of(code) || code;
async function get(key) {
  const res = await fetch("/api/world" + (key ? "/" + key : ""));
  if (!res.ok) throw Error("Catalogue unavailable");
  return res.json();
}
export async function landingBoard(search) {
  const input = new URLSearchParams(search);
  const query = new URLSearchParams();
  for (const key of ["board", "country", "state", "region", "city"]) {
    for (const value of input.getAll(key)) query.append(key, value);
  }
  if (!query.size) return null;
  try {
    return await get("resolve?" + query);
  } catch {
    // A stale ad or unavailable catalogue must never prevent sign-in.
    return null;
  }
}

const label = (en, local) =>
  !document.body.classList.contains("world-home") && local && local !== en
    ? local + " · " + en
    : en;
const shareButton = `<button type="button" class="share-board" aria-haspopup="dialog">${createElement(Share2).outerHTML}Share URL</button>`;
function shareBoard(edition, rows) {
  const dialog = document.createElement("dialog");
  dialog.className = "board-link";
  dialog.setAttribute("aria-labelledby", "link-title");
  dialog.innerHTML = `<button type="button" class="close" aria-label="Close">${createElement(X).outerHTML}</button>
    <h2 id="link-title">Share URL</h2>
    <strong></strong>
    <p>Open this board on the landing page. To invite players to a match, use the room code.</p>
    <textarea readonly rows="3" aria-label="Board URL"></textarea>
    <div class="link-actions">
      <button type="button" class="copy-link">${createElement(Copy).outerHTML}Copy URL</button>
      <button type="button" class="send-link">${createElement(Share2).outerHTML}Share</button>
    </div>
    <small role="status"></small>`;
  const field = dialog.querySelector("textarea");
  const status = dialog.querySelector("[role=status]");
  const share = dialog.querySelector(".send-link");
  const title = edition.name + " Tycoon";
  dialog.querySelector("strong").textContent = title;
  if (["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) {
    const note = document.createElement("small");
    note.className = "local-note";
    note.textContent = "This link works on this device only. For ads, copy the URL from your public site.";
    dialog.append(note);
  }
  field.value = boardLink(location.origin, edition, rows);
  field.onclick = () => field.select();
  dialog.querySelector(".close").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.querySelector(".copy-link").onclick = async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      status.textContent = "URL copied!";
    } catch {
      field.focus();
      field.select();
      status.textContent = "Link selected. Use Copy on your device.";
    }
  };
  share.hidden = !navigator.share;
  share.onclick = async () => {
    try {
      await navigator.share({ title, url: field.value });
    } catch (error) {
      if (error.name !== "AbortError") status.textContent = "Use Copy URL to share this link.";
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}
export const pickerHTML = `<button type="button" class="world-picker" aria-haspopup="dialog">${createElement(Globe2).outerHTML}<span></span>${createElement(ChevronRight).outerHTML}</button>${shareButton}`;
export function setupWorld(root, initial, onSelect) {
  const button = root.querySelector(".world-picker");
  let selectedRows;
  function select(e, rows) {
    selectedRows = rows;
    button.edition = e;
    const name = e?.id === worldMap.id ? "World Map" : e ? label(e.name, e.native) : label("Mumbai","मुंबई");
    const line = button.querySelector("span");
    line.textContent = name;
    const hint = document.createElement("small");
    hint.textContent = "Change board · " + (e?.currency || "INR");
    line.append(hint);
    root.querySelectorAll(".amount").forEach((node) => {
      if (node.firstChild.nodeType === 3)
        node.firstChild.data = symbol(e?.currency);
    });
    const budget = root.querySelector(".budget");
    budget.dataset.currency = e?.currency || "INR";
    budget.dispatchEvent(new Event("input"));
    onSelect?.();
  }
  select(initial);
  button.onclick = () => choose(button.edition, select);
  root.querySelector(".share-board").onclick = async () => {
    const edition = button.edition ?? {
      id: mumbai, cc: "IN", name: "Mumbai", parent: "IN.16",
    };
    const rows = selectedRows ?? (edition.cc === "WT" ? [] : await get(edition.cc).catch(() => []));
    if (button.isConnected && (button.edition?.id ?? mumbai) === edition.id)
      shareBoard(edition, rows);
  };
}
function choose(initial, apply) {
  const dialog = document.createElement("dialog");
  dialog.className = "world-dialog";
  dialog.innerHTML = `<form method="dialog">
    <header><div>Choose a board<small>195 countries</small></div><button aria-label="Close" type="button">×</button></header>
    <div class="special-boards"></div>
    <div class="world-chips"></div>
    <label>Country<select id="world-country"></select></label>
    <label>Search<input type="search" placeholder="Region or city" autocomplete="off"></label>
    <label>Region<select id="world-region"></select></label>
    <label>City<select id="world-city"></select></label>
    <div class="world-summary" role="status"></div>
    <div class="picker-actions"><button class="world-apply" disabled>Use board</button>${shareButton}</div>
    <small>Places © <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> · Adapted under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small>
  </form>`;
  document.body.append(dialog);
  const $ = (s) => dialog.querySelector(s);
  const country = $("#world-country"),
    region = $("#world-region"),
    city = $("#world-city"),
    search = $("input"),
    summary = $(".world-summary"),
    submit = $(".world-apply"),
    share = $(".share-board");
  share.onclick = () => {
    if (specialBoard(current)) return shareBoard(specialBoard(current), []);
    const item = list.find(row => row[0] === (city.value || region.value));
    if (item) shareBoard({id: current, cc: country.value, parent: item[1], name: item[2]}, list);
  };
  $("header button").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  let list = [],
    filtered = [],
    version = 0,
    current;
  function highlight(id) {
    for (const chip of dialog.querySelectorAll("[data-board]"))
      chip.setAttribute("aria-pressed", String(chip.dataset.board === id));
    dialog.classList.toggle("special-selected", !!specialBoard(id));
  }
  function status(msg) {
    share.disabled = submit.disabled = true;
    summary.textContent = msg;
  }
  const failed = () =>
    status("Could not load boards. Check your connection and reopen.");
  function preview() {
    ++version;
    const id = city.value || region.value;
    const item = list.find((x) => x[0] === id);
    if (!item) return status("No results");
    const lang = item[4];
    current = country.value + ":" + id;
    highlight(current);
    const real = current === mumbai ? 36 : item[5];
    summary.textContent =
      item[2] +
      " · " +
      (lang === "en"
        ? "English"
        : language(lang) +
          (word(lang, "Mystery Box") === "Mystery Box"
            ? " names where available"
            : "") +
          " + English") +
      (real < 36
        ? " · " + real + " named places, then numbered game plots"
        : " · 36 places") +
      (current === mumbai ? "" : " · May include nearby places");
    share.disabled = submit.disabled = false;
  }
  function cities(id) {
    const items = filtered.filter(
      (x) => x[1] === region.value && x[0] !== x[1],
    );
    city.replaceChildren(
      new Option(region.value.endsWith(".ALL") ? "Entire country" : "Entire region", ""),
      ...items.map((x) => new Option(label(x[2], x[3]), x[0])),
    );
    city.disabled = !items.length;
    if (items.some((x) => x[0] === id)) city.value = id;
    else if (
      search.value &&
      !filtered.some((x) => x[0] === region.value) &&
      items.length
    )
      city.selectedIndex = 1;
    preview();
  }
  const normalize = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  function filter(id) {
    const q = normalize(search.value.trim());
    const matches = (x) => normalize(x[2] + " " + x[3]).includes(q);
    const matchedRegions = new Set(
      list.filter((x) => x[0] === x[1] && matches(x)).map((x) => x[0]),
    );
    filtered = list.filter((x) => matchedRegions.has(x[1]) || matches(x));
    const parents = new Set(filtered.map((x) => x[1]));
    const regions = list.filter((x) => x[0] === x[1] && parents.has(x[0]));
    region.replaceChildren(
      ...regions.map((x) => new Option(label(x[2], x[3]), x[0])),
    );
    const selected = filtered.find((x) => x[0] === id);
    if (selected) region.value = selected[1];
    cities(id);
  }
  async function load(id) {
    const request = ++version;
    highlight();
    list = [];
    search.value = "";
    region.replaceChildren();
    city.replaceChildren();
    status("Loading…");
    try {
      const rows = await get(country.value);
      if (request !== version) return;
      list = rows.sort((a, b) => a[2].localeCompare(b[2]));
      filter(id);
    } catch {
      if (request === version) failed();
    }
  }
  function jump(key) {
    const board = specialBoard(key);
    if (board) {
      ++version;
      current = key;
      country.value = "";
      list = [];
      highlight(key);
      summary.textContent = (board === worldMap ? "World Map" : board.name) +
        " · " + board.places.length + " " + board.unit + " · English · USD";
      share.disabled = submit.disabled = false;
      return;
    }
    const [cc, id] = key.split(":");
    country.value = cc;
    load(id);
  }
  country.onchange = () => { if (country.value) load(); };
  search.oninput = () => filter();
  region.onchange = () => cities();
  city.onchange = preview;
  $("form").onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const request = ++version,
      key = current;
    status("Loading…");
    try {
      const edition = key === mumbai ? null : specialBoard(key) ?? await get(key);
      if (dialog.open && current === key && request === version) {
        apply(edition, list);
        dialog.close();
      }
    } catch {
      if (request === version) failed();
    }
  };
  status("Loading…");
  specialBoards.forEach((board, i) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.dataset.board = board.id;
    const icon = createElement([Globe2, Castle, Sailboat, Swords, Sparkles][i]);
    icon.setAttribute("aria-hidden", "true");
    chip.append(icon, board === worldMap ? "World Map" : board.name);
    chip.onclick = () => jump(board.id);
    $(".special-boards").append(chip);
  });
  if (specialBoard(initial?.id)) jump(initial.id);
  get("")
    .then((items) => {
      country.replaceChildren(
        new Option("Select a country", "", false, true),
        ...items.map(([code, name]) => new Option(name, code)),
      );
      for (const [id, title] of featured) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.textContent = title;
        chip.dataset.board = id;
        chip.onclick = () => jump(id);
        $(".world-chips").append(chip);
      }
      country.options[0].disabled = true;
      if (!specialBoard(current)) jump(initial?.id || mumbai);
    })
    .catch(() => { if (!specialBoard(current)) failed(); });
}
