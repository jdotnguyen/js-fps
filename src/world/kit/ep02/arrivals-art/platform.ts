import * as THREE from 'three';
import { at } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { fittings, prop } from './fittings.ts';

// Centred at (84, -0.6, 36). Knees bear on the two waiting bays either side
// of the centre stair. No supports in the track envelope.
export const platform = prop('ep02_platform_canopy', (pb, m) => {
  const { box, brass, ivory, yellow, enamel, cage, tube, iron, bronze } = fittings(pb, m);
  // Continuous rolled clerestory fascia over the boarding lane.
  box(ivory, -0.431, 4.196, 0, 0.181, 0.394, 11.457, 0.057);
  box(enamel, -0.432, 4.187, 0, 0.192, 0.12, 11.461);
  for (const y of [4.093, 4.277]) box(brass, -0.432, y, 0, 0.196, 0.023, 11.461);
  for (const x of [0.659, 0.897]) box(x < 0.8 ? enamel : yellow, x, 0.006, 0, 0.068, 0.01, 11.53);
  for (const z of [-5.38, -3.81, -1.94, 0, 1.94, 3.87, 5.33]) {
    // The centre roof beam spans the arch with no wall bracket over the stairs.
    if (z !== 0) {
      pb.add(slab(1.46, 0.36, 0.276), ivory, at(-2.793, 4.07, z, 0, 0, 0.76));
      pb.add(slab(1.56, 0.054, 0.34), bronze, at(-2.686, 3.941, z, 0, 0, 0.76));
      box(ivory, -3.292, 3.479, z, 0.31, 0.788, 0.276);
      box(brass, -3.302, 3.114, z, 0.332, 0.063, 0.32);
      pb.add(new THREE.TorusGeometry(0.732, 0.052, 6, 14, Math.PI / 2), brass,
        at(-2.435, 3.535, z, 0, 0, Math.PI / 2));
    }
    box(bronze, -0.432, 4.229, z, 0.221, 0.486, 0.082);
    pb.add(slab(1.67, 0.33, 0.277), ivory, at(4.947, 4.071, z, 0, 0, -0.67));
    box(ivory, 1.04, 4.57, z, 6.622, 0.353, 0.277);
    box(bronze, 1.063, 4.38, z, 6.448, 0.054, 0.35);
    box(iron, -1.186, 4.22, z, 0.488, 0.232, 1.184, 0.057);
    for (const x of [-1.28, -1.092]) box(tube, x, 4.083, z, 0.109, 0.07, 1.07, 0.031);
    for (const dz of [-0.451, -0.149, 0.149, 0.451]) box(bronze, -1.186, 4.036, z + dz, 0.477, 0.022, 0.023);
    for (const x of [-1.416, -0.956]) box(brass, x, 4.071, z, 0.026, 0.059, 1.12);
    for (const x of [-2.034, 0.023, 2.16, 4.044]) box(iron, x, 4.563, z, 0.218, 0.385, 0.337);
  }
  // Insulated feed, saddle straps and open return cable tray.
  pb.add(new THREE.CylinderGeometry(0.175, 0.175, 11.51, 16), iron, at(1.44, 4.15, 0, Math.PI / 2));
  for (const x of [-2.167, -1.847, 1.809]) {
    pb.add(new THREE.CylinderGeometry(0.094, 0.094, 11.51, 12), bronze, at(x, 3.914, 0, Math.PI / 2));
    for (const z of [-5.09, -2.496, -0.344, 1.763, 4.622]) {
      pb.add(new THREE.CylinderGeometry(0.116, 0.116, 0.077, 12), brass, at(x, 3.914, z, Math.PI / 2));
      box(iron, x, 4.233, z, 0.042, 0.608, 0.061);
    }
  }
  for (const z of [-5.52, -3.34, -0.73, 0.44, 3.57, 5.42]) {
    pb.add(new THREE.CylinderGeometry(0.197, 0.197, 0.11, 16), brass, at(1.44, 4.15, z, Math.PI / 2));
    box(m.steelDark, 1.44, 4.53, z, 0.08, 0.85, 0.095);
  }
  for (const x of [0.18, 0.72]) box(bronze, x, 4.28, 0, 0.038, 0.22, 11.45);
  for (let i = 0; i < 43; i++) box(iron, 0.45, 4.18, -5.44 + i * 0.26, 0.57, 0.035, 0.035);
  for (const x of [0.28, 0.41, 0.54]) box(x > 0.5 ? brass : m.cable, x, 4.26, 0, 0.091, 0.093, 11.46);
  // Keep the centre key and approach pool below the cable tray and fascia.
  for (const z of [0, 4]) {
    box(bronze, 0, 4.073, z, 0.446, 0.178, 1.426, 0.052);
    for (const dx of [-0.083, 0.083]) {
      pb.add(new THREE.CylinderGeometry(0.042, 0.042, 1.28, 10), tube, at(dx, 3.957, z, Math.PI / 2));
    }
    for (const dz of [-0.61, -0.21, 0.21, 0.61]) box(iron, 0, 3.907, z + dz, 0.374, 0.018, 0.022);
    for (const x of [-0.185, 0.185]) box(brass, x, 3.942, z, 0.023, 0.087, 1.358);
  }
  for (const [z, len, posts] of [[-4.275, 2.95, 3], [3.275, 4.95, 5]] as const) {
    box(m.grating, 1.46, 0.005, z, 0.28, 0.009, len);
    box(yellow, 1.139, 0.006, z, 0.25, 0.01, len);
    for (let i = 0; i < posts; i++) {
      const pz = z - len / 2 + 0.06 + (len - 0.12) * i / (posts - 1);
      pb.add(new THREE.CylinderGeometry(0.046, 0.046, 1.03, 10), yellow, at(1.75, 0.54, pz));
      for (const y of [0.07, 0.56, 1.04]) box(brass, 1.75, y, pz, 0.108, 0.092, 0.11, 0.014);
    }
    pb.add(new THREE.CylinderGeometry(0.044, 0.044, len, 12), yellow, at(1.75, 1.04, z, Math.PI / 2));
    pb.add(new THREE.CylinderGeometry(0.029, 0.029, len, 10), brass, at(1.75, 0.555, z, Math.PI / 2));
    for (let dz = -len / 2; dz < len / 2; dz += 0.069) box(iron, 1.46, 0.011, z + dz, 0.285, 0.01, 0.019);
  }
  cage(-1.64, 2.48, 5.42);
  cage(1.66, 2.57, 5.42);
});

export const dispatchTrim = prop('ep02_dispatch_trim', (pb, m) => {
  const { box, brass, enamel, ivory, cage, bronze, iron } = fittings(pb, m);
  for (const z of [-1.18, 1.18]) {
    for (const offset of [-0.13, 0, 0.13]) {
      pb.add(new THREE.CylinderGeometry(offset ? 0.045 : 0.069, offset ? 0.045 : 0.069, 7.48, 10),
        offset > 0 ? bronze : iron, at(0, 3.19, z + offset, 0, 0, Math.PI / 2));
    }
    for (let i = -3; i <= 3; i++) {
      box(m.steelDark, i, 3.11, z, 0.062, 0.045, 0.5);
      for (const dz of [-0.212, 0.212]) box(m.steelDark, i, 3.34, z + dz, 0.04, 0.52, 0.04);
    }
  }
  for (const x of [-2.955, -0.7]) {
    for (const dx of [-0.047, 0.047]) box(m.steelBrushed, x + dx, 2.26, -1.61, 0.059, 2.65, 0.068, 0.02);
    box(enamel, x, 1.62, -1.56, 0.34, 0.56, 0.19, 0.035);
    for (const dx of [-0.08, 0, 0.08]) box(brass, x + dx, 1.65, -1.45, 0.04, 0.086, 0.049);
  }
  // Clipped shift ledgers on the north wall.
  for (const x of [-2.28, -1.77]) {
    box(m.steelDark, x, 1.83, -1.63, 0.48, 0.68, 0.06, 0.02);
    box(ivory, x, 1.83, -1.588, 0.416, 0.587, 0.032);
    box(brass, x, 2.11, -1.56, 0.19, 0.085, 0.04);
    for (let i = 0; i < 13; i++) box(m.steelDark, x, 1.6 + i * 0.034, -1.566, i % 5 ? 0.32 : 0.2, 0.005, 0.008);
  }
  cage(0.56, 2.18, 1.56);
  cage(-3.46, 2.07, 1.53);
});
