import { worldMap } from "./special-boards.js";
// Immutable country packs are loaded only on demand. Never use client-supplied
// prices, place lists or language strings for a room.
import { readFileSync } from "node:fs";
const packs = new Map();
const read = (file) =>
  JSON.parse(
    readFileSync(new URL("./world/" + file + ".json", import.meta.url), "utf8"),
  );
let countries;
export function catalogue(code) {
  countries ??= read("countries");
  if (!code)
    return Object.entries(countries)
      .map(([cc, [name]]) => [cc, name])
      .sort((a, b) => a[1].localeCompare(b[1]));
  if (!/^[A-Z]{2}$/.test(code) || !Object.hasOwn(countries, code)) return null;
  if (!packs.has(code)) {
    const data = read(code);
    addCountryBoard(code, data);
    const list = Object.entries(data).map(
      ([id, [parent, name, native, lang, places]]) => [
        id,
        parent,
        name,
        native,
        lang,
        places.length,
      ],
    );
    if (packs.size >= 8) packs.delete(packs.keys().next().value);
    packs.set(code, { data, list });
  }
  return packs.get(code);
}
export function editionFor(id) {
  if (typeof id !== "string" || !/^[A-Z]{2}:[a-zA-Z0-9.]{1,18}$/.test(id))
    return null;
  const [cc, key] = id.split(":");
  if (cc === "WT") return id === worldMap.id ? worldMap : null;
  const data = catalogue(cc)?.data;
  if (!data || !Object.hasOwn(data, key)) return null;
  const [parent, name, native, lang, places] = data[key];
  return {
    id,
    cc,
    parent,
    name,
    native,
    lang,
    currency: countries[cc][1] || "USD",
    places,
  };
}

// Country links use the same board/room protocol as regional editions.
function addCountryBoard(cc, data) {
  const id = cc + ".ALL";
  if (data[id]) return;
  const [name, , lang] = countries[cc];
  const places = [];
  const seen = new Set();
  function add(en, local, model = "") {
    const key = normalize(en);
    if (!key || seen.has(key) || places.length >= 36) return;
    seen.add(key);
    places.push([en, local !== en ? local : "", model]);
  }
  const regions = Object.entries(data).filter(([key, row]) => key === row[0]);
  // Take one major place per region first, then fill in smaller countries.
  for (let i = 0; i < 36 && places.length < 36; i++) {
    for (const [, row] of regions) {
      const place = row[4][i];
      if (place) add(...place);
    }
    if (!i) for (const [, row] of regions) add(row[1], row[2]);
  }
  data[id] = [id, name, name, lang, places];
}

const normalize = (s) => s.normalize("NFD").toLowerCase()
  .replace(/[\u0300-\u036f]/g, "").replace(/[\s._’'-]+/g, "");
const aliases = new Map([["usa", "US"], ["uk", "GB"], ["uae", "AE"]]);
const lookup = new Map();
function namesFor(cc) {
  if (!lookup.has(cc)) {
    const names = catalogue(cc).list.map(([key, parent, en, local]) => ({
      key, parent, names: [normalize(en), normalize(local), normalize(key), ...(key === "5128581" ? ["newyork", "nyc"] : [])],
    }));
    lookup.set(cc, names);
  }
  return lookup.get(cc);
}

export function resolveBoard(params) {
  if (params.has("board")) {
    if (params.getAll("board").length !== 1 ||
        ["country", "state", "region", "city"].some(k => params.has(k))) return null;
    return editionFor("WT:" + params.get("board").toLowerCase());
  }
  const country = normalize(params.get("country") ?? "");
  const state = normalize(params.get("state") ?? params.get("region") ?? "");
  const city = normalize(params.get("city") ?? "");
  if (!country && !state && !city) return null;
  if (["country", "state", "region", "city"].some(key =>
      params.getAll(key).length > 1 || (params.has(key) && !normalize(params.get(key))))) return null;
  if (params.has("state") && params.has("region") && state !== normalize(params.get("region"))) return null;
  const codes = catalogue().filter(([cc, name]) => !country ||
    cc.toLowerCase() === country || aliases.get(country) === cc || normalize(name) === country);
  if (!city && !state) return codes.length === 1 ? editionFor(codes[0][0]+":"+codes[0][0]+".ALL") : null;
  const hits = [];
  for (const [cc] of codes) {
    const rows = namesFor(cc);
    const parents = new Set(rows.filter(r => r.key === r.parent &&
      (!state || r.names.includes(state) || (country && normalize(r.key.split(".")[1]) === state)))
      .map(r => r.key));
    for (const row of rows) {
      if (!parents.has(row.parent)) continue;
      const region = row.key === row.parent;
      if (city ? !region && row.names.includes(city) : region) hits.push(cc+":"+row.key);
    }
  }
  // Bare names must be unambiguous. Never pick a different state or country.
  return hits.length === 1 ? editionFor(hits[0]) : null;
}
