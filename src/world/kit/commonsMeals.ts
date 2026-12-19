import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { breakfastFinish, mugAt } from './commonsBreakfast.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

function crockery() {
  return lathe([[0, 0], [0.078, 0], [0.113, 0.009], [0.145, 0.026], [0.146, 0.032],
    [0.142, 0.035], [0.119, 0.025], [0.089, 0.012], [0, 0.012]], 32);
}

/** The cutlery lies along local X with the handle towards the diner. */
function fork(parts: PieceBuilder | MergeBuilder, m: Materials, base: THREE.Matrix4) {
  const local = (x: number, z = 0) => base.clone().multiply(at(x, 0, z));
  parts.add(rounded(0.14, 0.006, 0.015, 0.003, 1), m.steelBrushed, local(0.026));
  parts.add(rounded(0.025, 0.006, 0.026, 0.003, 1), m.steelBrushed, local(-0.055));
  for (const dz of [-0.011, -0.004, 0.004, 0.011]) {
    parts.add(slab(0.033, 0.004, 0.003), m.steelBrushed, local(-0.083, dz));
  }
}

/** Batch the flag-gated setting here as it is excluded from the static room merge. */
export const twoPlaces: PieceDef = {
  id: 'commons_two_places', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    const parts = new MergeBuilder();
    const { milk, blue: glaze, leather } = breakfastFinish(m);
    // The low pendant already lights these horizontal surfaces. Reserve the
    // extra projected daylight for the darker vinyl and timber underneath.
    const china = milk.clone();
    china.color.setHex(0xb8b4a9);
    for (const side of [-1, 1]) {
      const x = side * 0.287;
      const yaw = side < 0 ? Math.PI : 0;
      parts.add(crockery(), china, at(x, 0, 0));
      parts.add(new THREE.TorusGeometry(0.14, 0.0025, 5, 32), glaze, at(x, 0.034, 0, Math.PI / 2));
      mugAt(parts, glaze, side * 0.21, 0, 0.244, yaw);
      parts.add(new THREE.CylinderGeometry(0.043, 0.043, 0.01, 14, 1, true), china, at(side * 0.21, 0.068, 0.244));
      // A folded hem and woven twin stripe along the end of each napkin.
      parts.add(rounded(0.235, 0.011, 0.115, 0.005, 1), china, at(x, 0.0055, -0.235));
      parts.add(rounded(0.211, 0.007, 0.11, 0.003, 1), china, at(x - side * 0.012, 0.014, -0.235));
      for (const dx of [0.071, 0.079]) {
        parts.add(slab(0.003, 0.002, 0.105), leather, at(x + side * dx, 0.018, -0.235));
      }
      fork(parts, m, at(x, 0.0205, -0.237, 0, yaw));
      parts.add(rounded(0.19, 0.006, 0.017, 0.003, 1), m.steelBrushed, at(x, 0.0205, -0.204));
    }
    pb.object.add(parts.build('two-places'));
    return pb.build();
  },
};

/** Keep the breakfasts on the tables when the crew go. Space between each
 * plate and the central cruet leaves room for the existing cups and handles. */
export const interruptedBreakfast: PieceDef = {
  id: 'commons_breakfast_plate', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const pb = new PieceBuilder();
    const { milk, mustard, seam, olive, timber } = breakfastFinish(m);
    pb.add(crockery(), milk);
    const toast = at(-0.044, 0.021, 0.02, 0, rng.range(-0.8, 0.8));
    pb.add(rounded(0.061, 0.018, 0.095, 0.008, 1), seam, toast);
    pb.add(rounded(0.053, 0.003, 0.085, 0.0015, 1), timber, toast.clone().multiply(at(0, 0.01, 0)));
    for (let i = 0; i < 13; i++) {
      const r = rng.range(0.008, 0.017);
      const bite = new THREE.IcosahedronGeometry(r);
      bite.scale(1, 0.63, 0.9);
      pb.add(bite, rng.pick([mustard, milk, mustard, olive]), at(rng.range(0.012, 0.07), 0.013 + r / 2, rng.range(-0.053, 0.022)));
    }
    fork(pb, m, at(0.02, 0.03, -0.061, 0, rng.range(0.15, 0.5), 0.13));
    return pb.build();
  },
};
