import * as THREE from 'three';
import { at, cylinderBetween } from './geom.ts';
import { directoryPlate } from './stationSigns.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

/** Same reader and stair name on both visits. A solid wall backs the closed version. */
const reader: PieceDef = {
  id: 'staff_door', family: 'prop', footprint: [0, 0],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
      b.add(new THREE.BoxGeometry(w, h, d), mat, at(x, y, z));
    if (!p.staff) {
      box(m.steelDark, 2.35, 2.46, 0.12, 0, 1.23, -0.06);
      for (const s of [-1, 1]) {
        box(m.steelBrushed, 1.02, 2.31, 0.03, s * 0.526, 1.16, -0.132);
        box(m.steelDark, 1.02, 0.12, 0.022, s * 0.526, 1.26, -0.157);
        box(m.diamond, 0.99, 0.24, 0.022, s * 0.526, 0.16, -0.157);
      }
      b.solid(-1.18, 0, -0.17, 1.18, 2.46, 0);
    }
    directoryPlate(b, 1.38, 2.78, 'TAG    /    AUTHORISED PERSONNEL', 'STAFF STAIR', p.upper ? '↓  DECK 01    ·    ADMIN' : '↑  DECK 02    ·    CREW QUARTERS', true);
    const x = p.upper ? 1.46 : -1.46;
    box(m.steelDark, 0.28, 0.45, 0.23, x, 1.32, -0.09);
    box(m.black, 0.21, 0.26, 0.03, x, 1.32, -0.216);
    box(new THREE.MeshBasicMaterial({ color: p.staff ? 0x78f1c7 : 0xff7352 }), 0.17, 0.033, 0.018, x, 1.39, -0.24);
    return b.build();
  },
};

/** Two opposing 2 m flights share the south landing. The north landings are stacked. */
const stair: PieceDef = {
  id: 'staff_stair', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const slab = (x: number, top: number, z: number, w: number, h: number, d: number) => {
      b.add(new THREE.BoxGeometry(w, h, d), m.diamond, at(x, top - h / 2, z));
      b.solid(x - w / 2, top - h, z - d / 2, x + w / 2, top, z + d / 2, 'metal');
    };
    slab(0, 4, -2, 4, 0.26, 4);
    slab(0, 2, 6, 4, 2, 4);
    // Fill the part of each tall wall above or below its single-deck door frame.
    slab(0, 7.2, -3.93, 4, 4, 0.14);
    slab(-1.93, 4, -2, 0.14, 4, 4);
    slab(-1, 4, 0.07, 2, 4, 0.14);
    b.light([0, 3.68, -2], 'ceiling');
    const yellow = new THREE.MeshStandardMaterial({ color: 0xe7b75d, roughness: 0.54 });
    const rail = (a: THREE.Vector3, z: THREE.Vector3) => b.add(cylinderBetween(a, z, 0.039), m.steelBrushed);
    for (const s of [1, -1]) {
      const z0 = s > 0 ? 0 : 4;
      const base = s > 0 ? 0 : 2;
      for (let i = 0; i < 10; i++) {
        const top = base + (i + 1) * 0.2;
        const z = z0 + s * (i + 0.5) * 0.4;
        slab(s, top, z, 2, top, 0.4);
        b.add(new THREE.BoxGeometry(1.89, 0.013, 0.048), yellow, at(s, top + 0.006, z - s * 0.17));
        b.solid(-0.055, 0, z - 0.2, 0.055, top + 0.9, z + 0.2);
      }
      for (const edge of [0.065, 1.57]) {
        const foot = (i: number) => new THREE.Vector3(s * edge, base + i * 0.2, z0 + s * i * 0.4);
        const cap = (i: number) => foot(i).add(new THREE.Vector3(0, 1, 0));
        rail(cap(0), cap(10));
        for (const i of [0, 2, 4, 6, 8, 10]) rail(foot(i), cap(i));
      }
    }
    return b.build();
  },
};

export const STAFF_PIECES = [reader, stair];
