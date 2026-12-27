import { test } from "node:test";
import assert from "node:assert/strict";
import { Object3D, Vector3 } from "three";
import { dieMotion, tossMs } from "../dice-motion.js";

const normals = [null, [0,1,0], [0,0,1], [1,0,0], [-1,0,0], [0,0,-1], [0,-1,0]];
for (const count of [1, 2]) {
  test(`${count} dice settle on the game result after diminishing bounces`, () => {
    for (let i = 0; i < count; i++) {
      const die = new Object3D();
      const scale = count === 1 ? 1.18 : 1;
      die.scale.setScalar(scale);
      const rest = 0.465 * scale;
      for (let previous = 1; previous <= 6; previous++) {
        for (let value = 1; value <= 6; value++) {
          dieMotion(die, i, count, previous)(1);
          const before = die.quaternion.clone();
          const sample = dieMotion(die, i, count, value);
          sample(0);
          assert(die.quaternion.angleTo(before) < 1e-6);
          let last = 0, rising = false;
          const peaks = [];
          for (let ms = 0; ms <= tossMs; ms++) {
            const lift = sample(ms / 1000);
            if (rising && lift < last) peaks.push(last);
            if (lift !== last) rising = lift > last;
            last = lift;
            assert(die.position.y >= rest - 1e-8);
            if (count === 2) {
              die.updateMatrix();
              const m = die.matrix.elements;
              const radius = 0.13 + 0.335 * (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8]));
              assert(Math.abs(die.position.x) >= radius);
            }
          }
          assert.equal(peaks.length, 4);
          assert(peaks.every((p, k) => k === 0 || p < peaks[k-1] * 0.21));
          assert(Math.abs(die.position.y - rest) < 1e-8);
          assert(new Vector3(...normals[value]).applyQuaternion(die.quaternion).y > 0.99999);
          const resting = die.quaternion.clone();
          sample(0.138);
          sample(tossMs / 1000);
          assert(die.quaternion.angleTo(resting) < 1e-6);
        }
      }
    }
  });
}
