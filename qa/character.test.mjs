import test from "node:test";
import assert from "node:assert/strict";
import { choices, colors, defaultLook, validLook } from "../character.js";
import { pace, stridePose } from "../figure.js";

test("Every editor option fits its palette and saves, with unknown indices rejected", () => {
  for (const [key, values] of Object.entries(choices)) {
    if (colors[key]) assert.equal(colors[key].length, values.length);
    for (const value of values.keys()) assert(validLook({...defaultLook, [key]:value}));
    for (const invalid of [-1, values.length, 0.25, null, "0"])
      assert(!validLook({...defaultLook, [key]:invalid}));
  }
});

test("Each gait has a distinct stride and returns to its resting pose per step", () => {
  const poses = new Set();
  const joint = () => ({rotation:{},position:{}});
  for (const gait of choices.gait.keys()) {
    const model = {gait, body:joint(),limbs:[-1,1].map(sign=>({sign,arm:joint(),leg:joint()}))};
    assert(pace[gait] > 0);
    const sample = phase => {
      stridePose(model,phase);
      return JSON.stringify([model.body,model.limbs],(_,v)=>typeof v==="number"? +v.toFixed(5) : v);
    };
    const resting = sample(0);
    poses.add(sample(Math.PI/2));
    assert.equal(sample(2*Math.PI), resting);
  }
  assert.equal(poses.size,choices.gait.length);
});
