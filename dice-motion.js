import { Euler, Quaternion, Vector3, Matrix4 } from "three";

const pitch = [0, 0, -1, 0, 0, 1, 2];
const roll = [0, 0, 0, 1, -1, 0, 0];
const gravity = 36; // Board units per second squared
const restitution = 0.44;
export const tossMs = 1000;

// Render the roll already chosen by the game. Sample by elapsed time so a
// dropped frame never changes an impact, the upper face or the turn duration.
export function dieMotion(die, i, count, value) {
  const side = i ? 1 : -1;
  const start = die.quaternion.clone();
  const end = new Quaternion().setFromEuler(new Euler(
    pitch[value] * Math.PI / 2, side * 0.22, roll[value] * Math.PI / 2, "YXZ",
  ));
  const axis = new Vector3(-1, side * 0.38, side * 0.68).normalize();
  const spin = new Quaternion();
  const matrix = new Matrix4();
  const scale = die.scale.x;
  const flight = i ? 0.512 : 0.568;
  const restZ = count === 1 ? 2.35 : 2.24 + i * 0.21;

  return (seconds) => {
    let time = seconds, duration = flight, impact = 0;
    while (time >= duration && impact < 4) {
      time -= duration;
      duration *= restitution;
      impact++;
    }
    const u = impact === 4 ? 1 : time / duration;
    const arc = 4 * u * (1 - u);
    const lift = gravity * duration ** 2 * arc / 8;
    const angle = impact === 0
      ? 4 * Math.PI * u
      : 0.36 * (-restitution) ** (impact - 1) * arc;
    die.quaternion.copy(end);
    if (!impact) die.quaternion.slerpQuaternions(start, end, u);
    die.quaternion.premultiply(spin.setFromAxisAngle(axis, angle));

    // Support of the rounded cube along the board axes, including its bevel.
    const m = matrix.makeRotationFromQuaternion(die.quaternion).elements;
    const extent = (j) => scale * (0.13 + 0.335 *
      (Math.abs(m[j]) + Math.abs(m[j + 4]) + Math.abs(m[j + 8])));
    const spread = 0.56 + 0.21 * lift;
    die.position.set(
      count === 1 ? -0.21 * lift : side * Math.max(spread, extent(0) + 0.006),
      Math.max(0.465 * scale + lift, extent(1)),
      restZ + (i ? 0.18 : -0.24) * lift,
    );
    return lift;
  };
}
