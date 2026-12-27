// Explicit model IDs keep every tile stable across board sizes and clients.
const world = [
  ["Tokyo","lattice"], ["Paris","arch"], ["Delhi","gate"], ["London","clock"],
  ["New York","spire"], ["Sydney","sail"], ["Lisbon","train"], ["Singapore","grove"],
  ["Kyoto","palace"], ["Berlin","portico"], ["Vancouver","tower"], ["Rome","rotunda"],
  ["Cape Town","beach"], ["San Francisco","bridge"], ["Rio","stadium"], ["Seoul","antenna"],
  ["Pune","fort"], ["Dubai","jewel"], ["Toronto","cubes"], ["Hong Kong","market"],
  ["Barcelona","church"], ["Chennai","lighthouse"], ["Cairo","obelisk"], ["Beijing","courtyard"],
  ["Amsterdam","terrace"], ["Nairobi","park"], ["Istanbul","dome"], ["Lima","fountain"],
  ["Mexico City","column"], ["Vienna","wheel"], ["Bangkok","flagship"], ["Dublin","castle"],
  ["Mumbai","taj"], ["Melbourne","cricket"], ["Marrakesh","keep"], ["Buenos Aires","manor"],
];
export const worldMap = {
  id: "WT:world", cc: "WT", name: "World", native: "World",
  lang: "en", currency: "USD",
  places: world.map(([name, model]) => [name, name, model]),
};
