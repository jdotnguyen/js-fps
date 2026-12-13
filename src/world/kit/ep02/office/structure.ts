import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { resolvePalette } from '../../palettes.ts';
import { fittings, piece } from '../../researchBay.ts';
import { slab } from '../../shapes.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from '../../types.ts';
import { brass, coat, copper, dark, half, iron, lamp, nickel, print, wear } from './finishes.ts';

const deck: PieceDef = {
  id: 'floor_telemetry', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { floor, floorSurface } = resolvePalette(p, m);
    const satin = coat(floor, 0xb5aca4);
    satin.normalScale.setScalar(0.36);
    satin.roughness = 0.32;
    pb.add(slab(4, 0.1, 4), m.paintDark, at(0, -0.17, 0));
    // Four poured panels with recessed expansion joints and a continuous substrate.
    pb.add(slab(4, 0.074, 4), m.steelDark, at(0, -0.043, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      pb.add(slab(1.993, 0.012, 1.993, 1, 0.35), satin, at(x, -0.006, z));
    }
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

const wall: PieceDef = {
  id: 'wall_telemetry', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const { box } = fittings(pb, m);
    const h = numParam(p, 'height', 3.6);
    const sea = coat(m.paintBone, 0x708a80);
    const stone = coat(m.cleanWall, 0x998b7a);
    pb.add(slab(4, h + 0.1, 0.24), iron, at(0, h / 2, -1.875));
    // All three bands stop at the wall decal system's 60 mm panel relief.
    for (const x of [-1, 1]) {
      pb.add(slab(1.991, 1.089, 0.069), sea, at(x, 0.735, -1.728));
      pb.add(slab(1.991, 1.12, 0.068), stone, at(x, 1.845, -1.728));
      pb.add(slab(1.991, h - 2.41, 0.068), stone, at(x, 1.205 + h / 2, -1.728));
      for (const side of [-1, 1]) for (const y of [0.234, 1.21, 1.36, 2.91]) {
        pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.005, 6), nickel, at(x + side * 0.948, y, -1.691, half));
      }
      wear(pb, rng, 1.94, at(x, 1.274, -1.691, 0, 0, Math.PI));
    }
    box(m.steelBrushed, 4, 0.18, 0.067, 0, 0.09, -1.727);
    box(iron, 4, 0.031, 0.07, 0, 0.186, -1.725);
    box(sea, 4, 0.042, 0.07, 0, 1.286, -1.725);
    box(iron, 4, 0.092, 0.133, 0, h - 0.19, -1.672);
    box(m.woodPanel, 4, 0.027, 0.153, 0, h - 0.246, -1.668);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    pb.solid(-2, 0, -2, 2, h, -1.75);
    return pb.build();
  },
};

const lid: PieceDef = {
  id: 'ceiling_telemetry', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const h = numParam(p, 'height', 3.6);
    pb.add(slab(4, 0.12, 4), iron, at(0, h + 0.06, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      pb.add(slab(1.962, 0.073, 1.974), coat(m.cleanWall, 0xa69b89), at(x, h - 0.034, z));
    }
    pb.solid(-2, h, -2, 2, h + 0.12, 2);
    return pb.build();
  },
};

// Pivot at the centre of the room. Beams straddle the moving vent, leaving
// the full grate and the hanging cables a clear path through both flanges.
const services = piece('office_services', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const web = coat(m.paintBone, 0x52605a);
  // Dropped ceiling over the glazed four-metre work bay. The two-sided
  // partition stops short of the centre aisle so the crew can get out.
  const board = coat(m.cleanWall, 0xbdafa0);
  for (const x of [-4.84, -3.04]) for (const z of [0.295, 2.535]) {
    box(board, 1.792, 0.065, 2.23, x, 3.158, z);
  }
  for (const x of [-5.685, -3.94, -2.185]) box(web, 0.092, 0.083, 4.48, x, 3.094, 1.415);
  for (const z of [-0.806, 3.62]) box(web, 3.59, 0.106, 0.096, -3.94, 3.086, z);
  box(board, 2.76, 3.096, 0.067, -4.35, 1.548, -0.824);
  box(web, 2.76, 1.114, 0.035, -4.35, 0.602, -0.874);
  box(iron, 2.76, 0.116, 0.056, -4.35, 0.063, -0.9);
  box(brass, 2.76, 0.021, 0.049, -4.35, 1.161, -0.893);
  for (const x of [-5.688, -3.022]) {
    box(web, 0.081, 3.116, 0.187, x, 1.558, -0.813);
    for (let i = 0; i < 7; i++) rod(x, 0.208 + i * 0.438, -0.912, x, 0.208 + i * 0.438, -0.9, 0.014, nickel);
  }
  pb.solid(-5.73, 0, -0.928, -2.97, 3.096, -0.79, 'metal');
  for (const x of [-5.4, -3.54, -1.83, 0.06, 2.09, 4.12, 5.52]) {
    box(web, 0.09, 0.156, 7.4, x, 3.296, 0);
    box(web, 0.18, 0.043, 7.4, x, 3.216, 0);
    wear(pb, rng, 7.31, at(x - 0.091, 3.198, 0, 0, -half));
    for (const s of [-1, 1]) {
      box(web, 0.13, 0.215, 0.185, x, 3.417, s * 3.41);
      box(iron, 0.218, 0.056, 0.18, x, 3.188, s * 3.56);
      for (const d of [-1, 1]) rod(x + d * 0.065, 3.139, s * 3.56, x + d * 0.065, 3.17, s * 3.56, 0.018, nickel);
    }
  }
  for (const s of [-1, 1]) {
    for (const z of [0.95, 1.045, 1.98, 2.14, 2.89, 3.025]) {
      const r = z >= 1.98 && z < 2.5 ? 0.056 : 0.027;
      const mat = r > 0.05 ? copper : m.steelBrushed;
      rod(-5.7, 3.443, s * z, 5.42, 3.443, s * z, r, mat);
      for (const x of [-4.4, -2.12, -0.66, 1.3, 3.64, 5.2]) {
        rod(x, 3.443, s * z, x + 0.055, 3.443, s * z, r + 0.012, iron);
      }
      if (mat === copper) {
        const v = (x: number, y: number) => new THREE.Vector3(x, y, s * z);
        pb.add(pipe([v(5.4, 3.443), v(5.5, 3.42), v(5.55, 3.35), v(5.55, 3.12)], r), mat);
      }
    }
    box(web, 1.68, 0.123, 0.112, -0.9, 3.415, s * 0.782);
    box(web, 0.095, 0.123, 1.49, -0.9 + s * 0.78, 3.415, 0);
    for (const z of [-0.64, 0, 0.64]) rod(-0.9 + s * 0.78, 3.34, z, -0.9 + s * 0.78, 3.36, z, 0.015, nickel);
    const y = 3.12 + 0.124 * s;
    rod(5.51, y, -3.45, 5.51, y, 3.49, 0.045, copper);
    for (const z of [-3.3, -2, 0, 2, 3.3]) rod(5.51, y, z, 5.51, y, z + 0.078, 0.056, brass);
  }
});

// The housings and physical light positions stay fixed. Only the glass of
// the three failed luminaires swaps when the office is torn apart.
const fixtures = [
  { x: -3.54, z: -1.48, bay: false, survivor: false },
  { x: -4.91, z: 1.66, bay: true, survivor: false },
  { x: 0.245, z: -1.48, bay: false, survivor: true },
  { x: 0.245, z: 1.48, bay: false, survivor: false },
  { x: -3.06, z: 1.66, bay: true, survivor: true },
];

const strips = piece('office_luminaires', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const survivor = lamp(0xffca87, 0.94);
  const off = coat(m.vinylPanel, 0x918770);
  for (const { x, z, bay, survivor: lit } of fixtures) {
    if (bay) {
      pb.add(rounded(0.385, 0.096, 1.421, 0.019, 1), m.steelBrushed, at(x, 2.948, z));
      box(m.paintBone, 0.361, 0.016, 1.394, x, 2.895, z);
      for (const d of [-1, 1]) {
        rod(x, 2.964, z + d * 0.48, x, 3.133, z + d * 0.48, 0.014, iron);
        box(iron, 0.372, 0.09, 0.034, x, 2.877, z + d * 0.671);
      }
      for (const d of [-1, 0, 1]) rod(x + d * 0.11, 2.85, z - 0.664, x + d * 0.11, 2.85, z + 0.664, 0.034, lit ? survivor : off);
      pb.light([x, 2.787, z], 'ceiling', 0, undefined, {
        embedded: true, aim: [x < -4 ? 0.18 : -0.61, -1, -0.26], cone: 66, fill: true, optics: { penumbra: 0.7 },
      });
      continue;
    }
    pb.add(rounded(1.45, 0.083, 0.278, 0.03, 1), m.steelBrushed, at(x, 3.119, z));
    box(m.vinylPanel, 1.42, 0.019, 0.252, x, 3.072, z);
    for (const s of [-1, 1]) {
      rod(x + s * 0.57, 3.14, z, x + s * 0.57, 3.53, z, 0.014, iron);
      box(m.steel, 0.043, 0.088, 0.243, x + s * 0.675, 3.048, z);
      rod(x - 0.665, 3.031, z + s * 0.059, x + 0.665, 3.031, z + s * 0.059, 0.035, lit ? survivor : off);
    }
    const aimX = x < 0 ? 0.52 : z > 0 ? 0.48 : -0.35;
    pb.light([x, 2.966, z], 'ceiling', half, undefined, {
      embedded: true, aim: [aimX, -1, z * 0.09], cone: 69, fill: true, optics: { penumbra: 0.76 },
    });
  }
});

const tubes = piece('office_tubes', (pb, m) => {
  const { rod } = fittings(pb, m);
  const glow = lamp(0xffca87, 0.94);
  for (const { x, z, bay, survivor } of fixtures) {
    if (survivor) continue;
    if (bay) {
      for (const d of [-1, 0, 1]) rod(x + d * 0.11, 2.85, z - 0.659, x + d * 0.11, 2.85, z + 0.659, 0.035, glow);
      continue;
    }
    for (const s of [-1, 1]) rod(x - 0.656, 3.031, z + s * 0.059, x + 0.656, 3.031, z + s * 0.059, 0.036, glow);
  }
});

const plate = piece('office_enamel_sign', (pb, m, p, rng) => {
  const { box } = fittings(pb, m);
  const main = boolParam(p, 'main', false);
  const width = main ? 1.5 : 1.21;
  const face = print(720, 170, g => {
    g.fillStyle = '#243f3b';
    g.fillRect(0, 0, 720, 170);
    g.strokeStyle = '#988567';
    g.lineWidth = 3;
    g.strokeRect(8, 8, 704, 154);
    g.textAlign = 'center';
    g.fillStyle = '#f4dab1';
    g.font = main ? 'bold 63px monospace' : 'bold 97px monospace';
    g.fillText(main ? 'VAULT TELEMETRY' : 'TELEMETRY', 360, main ? 80 : 117);
    if (main) {
      g.font = 'bold 41px monospace';
      g.fillText('CLEARED STAFF ONLY', 360, 140);
    }
  });
  box(dark, width, width * 0.247, 0.028, 0, 0, 0);
  for (const s of [-1, 1]) box(iron, 0.039, 0.164, main ? 0.043 : 0.157, width * 0.37 * s, 0, main ? 0.026 : 0.089);
  pb.add(new THREE.PlaneGeometry(width, width * 0.237), face, at(0, 0, -0.016, 0, Math.PI));
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    pb.add(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 6), brass, at(s * (width / 2 - 0.04), width * 0.083 * t, -0.019, half));
  }
  wear(pb, rng, width, at(0, -width * 0.118, -0.018, 0, Math.PI), 0.007);
});

export const structure = [deck, wall, lid, services, strips, tubes, plate];
