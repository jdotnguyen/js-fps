import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { fittings, prop } from './fittings.ts';
import { dampFloor } from './patina.ts';

// The foot of the wide stair is a three-bay arcade with a central walk-through.
// It leaves the same path up to Heins and a direct view of the timetable.
export const waitingFor = (lift: boolean) => prop('ep02_platform_bays', (pb, m) => {
  const { box, cage, brass, bronze, iron, enamel, ivory, yellow, hide } = fittings(pb, m);
  box(dampFloor(), -0.98, 0.0004, 0, 6.34, 0.004, 11.64);
  box(iron, 0.074, 4.86, 0, 11.68, 0.13, 11.71);
  for (const s of [-1, 1]) {
    const z = s * 3.86;
    box(enamel, -3.69, 0.76, z, 0.46, 1.52, 3.84);
    box(ivory, -3.69, 3.04, z, 0.46, 3.04, 3.84);
    box(yellow, -3.689, 1.524, z, 0.489, 0.07, 3.84);
    box(iron, -3.69, 0.116, z, 0.528, 0.226, 3.84);
    pb.solid(-3.96, 0, z - 1.92, -3.427, 4.61, z + 1.92, 'metal');
    for (const face of [-1, 1]) {
      const x = -3.69 + face * 0.262;
      for (const dz of [-1.82, 1.82]) {
        box(bronze, x, 2.33, z + dz, 0.094, 4.43, 0.138);
        for (let i = 0; i < 14; i++) box(brass, x + face * 0.05, 0.33 + 0.29 * i, z + dz, 0.031, 0.031, 0.03);
      }
      pb.add(new THREE.CylinderGeometry(0.032, 0.032, 3.59, 10), brass,
        at(x + face * 0.095, 0.966, z, Math.PI / 2));
      for (const dz of [-1.71, -0.53, 0.57, 1.71]) {
        box(bronze, x + face * 0.041, 0.966, z + dz, 0.163, 0.076, 0.081);
      }
      for (const dz of [-1.52, 1.52]) {
        cage(x + face * 0.042, 2.23, z + dz, -face * Math.PI / 2);
      }
    }
    for (const dz of [-1.67, 1.67]) {
      for (const w of [-0.042, 0.042]) {
        pb.add(new THREE.CylinderGeometry(0.031, 0.031, 3.88, 10), iron, at(-3.396, 2.093, z + dz + w));
        for (const y of [0.276, 1.336, 2.994]) box(brass, -3.4, y, z + dz + w, 0.094, 0.047, 0.081);
      }
    }
    // Varnished ply shell seats on a continuous beam, with curved hand stops.
    for (const p of [-0.606, 0, 0.606]) {
      const q = z + p;
      box(hide, -3.023, 0.464, q, 0.494, 0.112, 0.58, 0.042);
      pb.add(rounded(0.094, 0.62, 0.577, 0.041, 2), hide, at(-3.263, 0.711, q, 0, 0, 0.194));
      for (const dz of [-0.205, 0.205]) {
        box(brass, -3.253, 0.919, q + dz, 0.027, 0.026, 0.026);
        box(brass, -2.764, 0.463, q + dz, 0.027, 0.026, 0.026);
      }
    }
    box(iron, -3.012, 0.326, z, 0.119, 0.14, 1.889);
    for (const dz of [-0.94, 0.94]) {
      const p = z + dz;
      pb.add(pipe([
        new THREE.Vector3(-3.211, 0.056, p), new THREE.Vector3(-3.255, 0.633, p),
        new THREE.Vector3(-3.181, 0.723, p), new THREE.Vector3(-2.82, 0.723, p),
        new THREE.Vector3(-2.724, 0.641, p), new THREE.Vector3(-2.796, 0.027, p),
      ], 0.031, 1, 10), brass);
      box(iron, -3.011, 0.035, p, 0.57, 0.063, 0.087);
    }
    pb.solid(-3.429, 0, z - 0.971, -2.719, 0.95, z + 0.971, 'metal');

    // Closed return at the rail end. Keep the southern maintenance door clear.
    if (s < 0 && lift) {
      box(ivory, -3.42, 2.36, -5.53, 4.36, 4.45, 0.16);
      box(iron, -1.18, 1.5, -5.45, 0.12, 3, 0.17);
      box(ivory, 0, 3.8, -5.53, 2.54, 1.58, 0.16);
    } else if (s < 0) {
      const tx = -1.921, len = 7.57;
      box(enamel, tx, 0.747, -5.532, len, 1.49, 0.16);
      box(yellow, tx, 1.504, -5.505, len, 0.083, 0.159);
      box(ivory, tx, 3.062, -5.534, len, 3.03, 0.16);
      box(iron, -0.393, 1.43, -5.394, 2.479, 2.862, 0.133, 0.066);
      for (const sign of [-1, 1]) {
        const x = -0.393 + sign * 0.534;
        box(bronze, x, 1.346, -5.298, 1.042, 2.623, 0.104, 0.047);
        box(iron, x, 1.329, -5.221, 0.938, 2.461, 0.058, 0.027);
        box(m.black, x, 1.448, -5.184, 0.944, 0.295, 0.029);
        for (let i = -1; i <= 1; i++) {
          pb.add(slab(0.151, 0.342, 0.025), yellow, at(x + i * 0.302, 1.448, -5.161, 0, 0, -0.586));
        }
      }
      cage(-0.397, 3.22, -5.322, Math.PI);
      for (const x of [-2.27, 1.17]) cage(x, 2.299, -5.357, Math.PI);
      pb.solid(-1.64, 0, -5.73, 0.851, 2.862, -5.158, 'metal');
    } else {
      for (const [x, w] of [[-3.46, 4.31], [1.63, 0.772]] as const) {
        box(enamel, x, 0.759, 5.531, w, 1.5, 0.136);
        box(ivory, x, 3.001, 5.531, w, 2.983, 0.136);
        box(yellow, x, 1.5, 5.458, w, 0.063, 0.036);
      }
      box(ivory, 0, 3.749, 5.521, 2.633, 1.484, 0.131);
      for (const x of [-1.237, 1.237]) {
        box(iron, x, 1.536, 5.415, 0.159, 3.056, 0.21);
        box(bronze, x, 1.56, 5.3, 0.043, 3.021, 0.031);
      }
    }
    box(iron, -3.69, 2.396, s * 1.94, 0.6, 4.689, 0.226);
    box(brass, -3.69, 1.503, s * 1.94, 0.629, 0.078, 0.25);
  }
  // Spring from the inner faces of the iron jambs. The bronze lining
  // follows the same quarter circles on both sides of the passage.
  const half = 1.94 - 0.226 / 2;
  const radius = 0.67;
  const cx = half - radius;
  const cy = 3.505 - radius;
  const profile = (r: number) => new THREE.Shape()
    .moveTo(-cx - r, cy)
    .absarc(-cx, cy, r, Math.PI, Math.PI / 2, true)
    .lineTo(cx, cy + r)
    .absarc(cx, cy, r, Math.PI / 2, 0, true);
  const lintel = profile(radius + 0.055)
    .lineTo(half + 0.055, 4.554).lineTo(-half - 0.055, 4.554).closePath();
  const rim = radius + 0.094;
  const lining = profile(radius)
    .lineTo(cx + rim, cy).absarc(cx, cy, rim, 0, Math.PI / 2, false)
    .lineTo(-cx, cy + rim).absarc(-cx, cy, rim, Math.PI / 2, Math.PI, false).closePath();
  for (const [shape, depth, mat] of [[lintel, 0.48, ivory], [lining, 0.62, bronze]] as const) {
    pb.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 }),
      mat, at(-3.69 - depth / 2, 0, 0, 0, Math.PI / 2));
  }
});
