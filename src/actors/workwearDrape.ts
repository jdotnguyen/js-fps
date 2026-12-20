import * as THREE from 'three';
import { JOINT_INDEX, type JointName } from './skeleton.ts';

const smooth = THREE.MathUtils.smoothstep;
const bell = (x: number) => Math.exp(-x * x);

/** The imported coats are already skinned. Shape their slack in millimetres
 * in the same bind space, so the skin still carries every fold through a turn. */
export function drapeUniform(
  geometry: THREE.BufferGeometry,
  joints: ReadonlyMap<JointName, THREE.Vector3>,
  unit: number,
  trench: boolean,
  add: (name: string) => THREE.BufferAttribute,
): void {
  const lap = add('sit'), left = add('sleeve_L'), right = add('sleeve_R');
  const pos = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  const indices = geometry.getAttribute('skinIndex'), weights = geometry.getAttribute('skinWeight');
  const hip = joints.get('pelvis')!;
  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) - hip.x) / unit, a = Math.abs(x), side = Math.sign(x);
    const h = (pos.getY(i) - hip.y) / unit, depth = (hip.z - pos.getZ(i)) / unit;
    if (h > 430 || h < -490) continue;
    let arm = 0, thigh = 0;
    for (let slot = 0; slot < 4; slot++) {
      const bone = indices.getComponent(i, slot), w = weights.getComponent(i, slot);
      if (bone === JOINT_INDEX.thigh_L || bone === JOINT_INDEX.thigh_R) thigh += w;
      if (bone === JOINT_INDEX.foreArm_L || bone === JOINT_INDEX.upperArm_L ||
        bone === JOINT_INDEX.foreArm_R || bone === JOINT_INDEX.upperArm_R) arm += w;
    }
    if (arm > 0) {
      const elbow = joints.get(x < 0 ? 'foreArm_L' : 'foreArm_R')!;
      const u = (pos.getX(i) - elbow.x) / unit;
      const v = (pos.getY(i) - elbow.y) / unit;
      const z = (pos.getZ(i) - elbow.z) / unit - (trench ? 0 : 23);
      const span = Math.abs(v), radius = Math.max(20, Math.hypot(u, z));
      if (span >= 202) continue; // The hands share the trench material.
      // Across the inside of the bend, folds converge at the elbow and
      // become wider and shallower towards the cuff. Spare the outer elbow.
      const bias = z * 0.51 + u * side * (v < 0 ? 0.65 : -0.53);
      const compression = (1 - smooth(z, 7, 68)) * (1 - smooth(span, 110, 198));
      const t = span + bias * smooth(span, 0, 54) + 5 * Math.sin(u * 0.055 + v * 0.031);
      const roll = 0.86 * bell((t - 31) / 16) - 0.74 * bell((t - 53) / 10)
        + bell((t - 72) / 18) - 0.83 * bell((t - 94) / 12) + 0.56 * bell((t - 122) / 24);
      const radial = (trench ? 7 : 10) * compression * roll;
      const sag = (trench ? 4 : 8) * bell((v + 113) / 76) * smooth(-v, 0, 40);
      const k = arm * unit * (1 - smooth(span, 172, 202));
      (x < 0 ? left : right).setXYZ(i, u / radius * radial * k,
        -0.065 * v * compression * k, (z / radius * radial + sag) * k);
      continue;
    }

    if (h > -70) {
      // Pull the waist in under the belt and roll excess cloth above each hip.
      const front = smooth(depth, 42, 140) * (1 - smooth(a, 148, 208));
      const waist = bell((h - 83) / 84) * smooth(a, 5, 66) * smooth(h, -70, -12) * front;
      const t = h + 0.39 * a + 0.13 * x + 14 * Math.sin(x * 0.022);
      const roll = 9 * bell((t - 92) / 16) - 16 * bell((t - 121) / 22)
        + 10 * bell((t - 146) / 11) - 8 * bell((t - 172) / 17);
      lap.setXYZ(i, side * 6 * waist * unit, -11 * waist * unit, (roll - 3) * waist * unit);
      continue;
    }
    if (thigh === 0) continue;

    const length = -h;
    // The coat and bare legs occupy different islands of Mina's body atlas.
    if (trench) {
      if (uv.getY(i) > 0.25) continue;
      const front = smooth(depth, -58, 132);
      const loose = smooth(length, 122, 307);
      const across = smooth(length, 112, 369);
      const edge = smooth(length, 307, 399);
      const centre = bell((x + 9) / 46);
      const pleat = 13 * Math.sin(0.052 * x + 0.009 * length)
        + 5 * Math.cos(x * 0.089 - 0.008 * length);
      // Carry the front out to the kneecaps, then turn the hem down.
      // The two side panels hang lower beside the thighs.
      const panel = Math.tanh(x / 68);
      const reach = across * (41 + 128 * front) + edge * (5 * panel - 6 * centre + 0.4 * pleat);
      // Clear the high point of the thighs before rounding the knees.
      const ease = 16 * bell((length - 205) / 64) * front;
      // Relax the pleats at the free edge and even out the higher left panel.
      const hem = 94 + 23 * bell((x + 104) / 53) - 11 * bell((x - 85) / 55);
      const fall = loose * (45 * front + 29 * centre + pleat) - ease
        + edge * (hem - 0.74 * pleat);
      const k = smooth(depth, -124, -18) * unit;
      lap.setXYZ(i, (pleat * 0.37 - panel * (9 + 30 * smooth(a, 105, 226))) * across * k, -reach * k, fall * k);
    } else if (uv.getY(i) > 0.745) {
      // The lab coat is open. Gather its tails beside the seat rather than
      // stretching them flat over the trousers as the thighs rise.
      const free = smooth(length, 70, 334) * smooth(depth, -152, 15);
      const outside = smooth(a, 106, 206);
      const fold = Math.sin(0.052 * depth + 0.016 * length + side) * 14;
      const k = free * unit;
      lap.setXYZ(i, side * (42 - 35 * outside + fold) * k,
        -(40 + 44 * outside + 0.48 * fold) * k, (33 + 96 * outside + fold) * k);
    } else {
      // Compression folds on the upper trousers, fading before the knee.
      const crease = length + 0.53 * a + 18 * Math.sin(x * 0.033);
      const k = smooth(depth, 10, 92) * smooth(length, 70, 125) * (1 - smooth(length, 268, 378)) * unit;
      lap.setZ(i, k * (9 * Math.sin(crease * 0.082) - 6 * Math.cos(crease * 0.123)));
    }
  }
}
