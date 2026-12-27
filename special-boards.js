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
const sets = {
  crowns: ["Iron Crowns", "fortresses",
    "Frosthold|Ember Vale|Thorncourt|Ivory Watch|Crow Pass|Red Quarry|Gilded Firth|Ashen Gate|Wolfspire|Rose Bastion|Flint Harbor|Stormseat|Thistle Keep|Mist Chapel|Sunward Hall|Black Orchard|Wyvern Peak|Rimewall|Oak Throne|Stagford|Glass Citadel|Silver March|Foxbarrow|High Pyre|Bellmoor|Snowglass|Raven Crag|Wintermill|Dusk Abbey|Copper Fell|Salt Tower|Veil Crossing|Sable Court|Windscar|Hollow Crown|Dawn Palace"],
  tides: ["Corsair Isles", "islands",
    "Parrot Cay|Opal Reef|Anchor Bay|Galleon Isle|Siren Shoal|Pepper Port|Coconut Key|Skull Atoll|Turtle Cove|Compass Cay|Pearl Harbor|Rumrunner Key|Mango Lagoon|Storm Eye|Whale Rock|Cannon Beach|Violet Reef|Salt Crown|Crab Claw|Jade Atoll|Goldfin Cay|Moonlit Dock|Lantern Bay|Azure Haven|Kraken Rock|Coral Drum|Starfish Key|Mermaid Isle|Shark Tooth|Captain’s Rest|Palm Crown|Ruby Cove|Wreck Reef|Silk Strait|Silver Lagoon|Last Horizon"],
  ninja: ["Ninja Clans", "ninja",
    "Ash Kite|Mist Fox|Ruby Crane|Silent Thorn|Cloud Lynx|Dusk Finch|Iron Cicada|Jade Moth|Sable Viper|Dawn Crow|Frost Hare|Indigo Wasp|Swift Lotus|Amber Fang|Storm Reed|Cedar Ghost|Night Plum|Copper Toad|Bamboo Owl|Moon Needle|Onyx Heron|Scarlet Leaf|Shadow Bell|Flame Carp|Pine Wolf|Winter Silk|Thunder Paw|River Bat|Ivory Koi|Flint Spider|Echo Orchid|Rain Jackal|Pale Comet|Azure Hawk|Sun Weaver|Void Panther"],
  anime: ["Anime All-Stars", "heroes",
    "Nova Rune|Mika Prism|Orin Flux|Echo Bloom|Zia Voltage|Pico Dash|Sora Mint|Luma Fable|Kai Orbit|Ari Static|Yuna Pulse|Riku Frost|Tavi Sonic|Rin Comet|Ivo Spark|Juno Byte|Kira Moss|Milo Drift|Tora Blaze|Remi Quartz|Hana Jet|Niko Bolt|Uma Flare|Kota Wave|Iris Vex|Rei Tempo|Nori Cloud|Mira Halo|Rumi Glow|Aki Spiral|Vera Shade|Theo Blitz|Lio Zenith|Ava Circuit|Ren Meteor|Momo Star"],
};
function edition(key, name, unit, places) {
  return { id: "WT:" + key, cc: "WT", name, native: name, lang: "en", currency: "USD", unit, places };
}
export const worldMap = edition("world", "World", "cities", world.map(([name, model]) => [name, name, model]));
export const specialBoards = [
  worldMap,
  ...Object.entries(sets).map(([key, [name, unit, roster]]) =>
    edition(key, name, unit, roster.split("|").map((place, i) => [place, place, key + "/" + i]))),
];
export const specialBoard = id => specialBoards.find(board => board.id === id);
