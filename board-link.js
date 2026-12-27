// Keep campaign links independent of login, solo mode and the current room.
// Fall back to stable catalogue codes when names collide or data is offline.
export function boardLink(origin, edition, rows = []) {
  const { id, cc, name, parent } = edition;
  const key = id.split(":")[1];
  const url = new URL("/", origin);
  if (cc === "WT") {
    url.searchParams.set("board", key);
    return url.href;
  }
  url.searchParams.set("country", cc);
  if (key === cc + ".ALL") return url.href;

  const normalize = value => value.normalize("NFD").toLowerCase()
    .replace(/[\u0300-\u036f]/g, "").replace(/[\s._’'-]+/g, "");
  const region = rows.find(row => row[0] === parent);
  const unique = (title, candidates) => {
    const term = normalize(title);
    return term && candidates.filter(row =>
      [row[0],row[2],row[3]].some(value => normalize(value) === term)
    ).length === 1;
  };
  const regions = rows.filter(row => row[0] === row[1]);
  const state = region && unique(region[2], regions) ? region[2] : parent;
  url.searchParams.set("state", state);
  if (key !== parent) {
    const cities = rows.filter(row => row[1] === parent && row[0] !== parent);
    url.searchParams.set("city", unique(name, cities) ? name : key);
  }
  return url.href;
}
