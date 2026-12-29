// The account and the wire format contain only bounded option indices.
// Append options rather than reordering them in existing profiles.
export const colors = {
  skin: ["#ffcf9b","#f0aa71","#d48756","#b66942","#864831","#593021"],
  hairColor: ["#2c2031","#633727","#bb562f","#ffc857","#e1e6ff","#6546ce","#df468b","#057b83"],
  jacket: ["#2864ef","#e7364c","#059979","#fab01c","#7547dc","#fc729c","#162444","#f7f6ec"],
  pants: ["#183358","#4c87c9","#513660","#39967c","#e4bb86","#303039"],
  shoes: ["#ffffff","#30293a","#ed4051","#ffb51c","#34d9bc","#647aff"],
  polish: [null,"#f74065","#ffa61b","#4bdbde","#7560ea","#202238"],
};
export const choices = {
  skin: ["Honey","Peach","Caramel","Bronze","Umber","Espresso"],
  eyes: ["Bright","Wink","Happy","Focused"],
  hair: ["Sweep","Curls","Spikes","Long","Buns","Buzz","Bald"],
  hairColor: ["Midnight","Chestnut","Copper","Gold","Silver","Violet","Rose","Teal"],
  hat: ["None","Cap","Beanie","Crown","Top hat","Headphones"],
  glasses: ["None","Round","Shades","Gold"],
  beard: ["None","Moustache","Beard","Goatee"],
  outfit: ["Varsity","Stripes","Hoodie","Suit","Overalls"],
  jacket: ["Blue","Red","Jade","Mango","Purple","Pink","Navy","Snow"],
  pants: ["Navy","Denim","Plum","Green","Sand","Charcoal"],
  shoes: ["Snow","Black","Red","Gold","Mint","Blue"],
  polish: ["Natural","Pink","Orange","Teal","Purple","Black"],
  gait: ["Walk","Jog","Sprint","Skip","Hop","Limp"],
};
export const defaultLook = Object.fromEntries(Object.keys(choices).map(k=>[k,0]));
export function validLook(value) {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === Object.keys(choices).length &&
    Object.entries(choices).every(([key, options]) =>
      Number.isInteger(value[key]) && value[key] >= 0 && value[key] < options.length);
}
