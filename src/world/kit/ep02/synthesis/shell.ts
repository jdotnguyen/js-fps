import { at, pipe } from '../../geom.ts';
import { resolvePalette } from '../../palettes.ts';
import { Vector3, type MeshStandardMaterial } from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { slab } from '../../shapes.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from '../../types.ts';
import { brass, finishes, LabFinish, strip, wear } from './workshop.ts';

// Preserve the study's four reflected panels per cell, with the campaign's
// painted concrete substrate and contact surface.
const coated = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
const floor: PieceDef = {
  id: 'floor_synthesis', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { floor, floorSurface } = resolvePalette(p, m);
    let finish = coated.get(floor);
    if (!finish) {
      finish = new LabFinish().copy(floor);
      finish.roughness *= 0.38;
      finish.color.multiplyScalar(1.35);
      finish.normalScale.multiplyScalar(0.52);
      coated.set(floor, finish);
    }
    pb.add(slab(4, 0.1, 4), m.paintDark, at(0, -0.17, 0));
    pb.add(slab(4, 0.065, 4), m.steelDark, at(0, -0.041, 0));
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      pb.add(slab(1.99, 0.052, 1.99, 1, 0.35), finish, at(x, -0.026, z));
    }
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

// The enamel liner and turned flanges fit inside the same 250 mm wall envelope
// as the glass partitions. +Z is inward on a structural tile.
const wall: PieceDef = {
  id: 'wall_synthesis', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const { box, rod } = fittings(pb, m);
    const h = numParam(p, 'height', 3.6);
    const { enamel, nickel } = finishes(m);
    box(m.steelDark, 4, h + 0.1, 0.158, 0, h / 2, -1.919);
    for (const x of [-1, 1]) {
      pb.add(slab(1.985, 2.173, 0.061, 1, 0.45), m.cleanWall, at(x, 1.305, -1.815));
      box(enamel, 1.985, 0.39, 0.072, x, 2.605, -1.807);
      for (let j = 0; j < 3; j++) {
        box(nickel, 1.982, 0.027, 0.061, x, 2.842 + j * 0.057, -1.801);
      }
      for (const s of [-1, 1]) {
        const u = x + s * 0.951;
        box(nickel, 0.023, 2.181, 0.025, u, 1.304, -1.778);
        for (const y of [0.29, 1.4, 2.318, 2.73]) {
          rod(u, y, -1.771, u, y, -1.757, 0.012, m.steelDark);
        }
      }
      // Folded return at the ceiling. The backing closes the space above it.
      box(m.steel, 1.988, 0.445, 0.118, x, h - 0.263, -1.798);
      box(m.steelDark, 1.992, 0.094, 0.2, x, h - 0.53, -1.758);
      for (let i = 0; i < 2; i++) {
        const v = x + rng.range(-0.83, 0.83);
        box(m.steelDark, 0.03, 0.18, 0.028, v, 2.901, -1.759);
      }
    }
    box(m.rubber, 4, 0.09, 0.08, 0, 0.045, -1.801);
    box(nickel, 4, 0.155, 0.087, 0, 0.146, -1.797);
    box(m.steel, 4, 0.026, 0.086, 0, 2.402, -1.796);
    pb.solid(-2, 0, -2, 2, h, -1.75);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    return pb.build();
  },
};

// Full-length east-west steam and cold-water runs and cable baskets. Keep the
// middle of the bay clear for the independent access grille over Neil's aisle.
const ceiling: PieceDef = {
  id: 'ceiling_synthesis', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const { box, rod } = fittings(pb, m);
    const { nickel } = finishes(m);
    const h = numParam(p, 'height', 3.6);
    pb.add(slab(4, 0.12, 4), m.steelDark, at(0, h + 0.06, 0));
    pb.solid(-2, h, -2, 2, h + 0.12, 2);
    const main = numParam(p, 'bank', 1);
    for (const x of [-1, 1]) {
      box(m.steel, 0.095, 0.16, 4, x, h - 0.08, 0);
      box(nickel, 0.16, 0.015, 4, x, h - 0.16, 0);
      for (const z of [-1.79, 1.79]) {
        box(nickel, 0.185, 0.18, 0.13, x, h - 0.085, z);
      }
    }
    for (const [off, radius, metal] of [
      [0, 0.1, nickel], [0.237, 0.078, brass], [0.427, 0.063, m.steel], [0.573, 0.042, nickel],
    ] as const) {
      const z = main * (1.02 + off);
      const y = 3.18 + radius;
      rod(-2, y, z, 2, y, z, radius, metal);
      const joint = rng.range(-0.83, 0.83);
      for (const x of [joint, -1.32, 1.32]) {
        rod(x - 0.024, y, z, x + 0.024, y, z, radius + 0.017, x === joint ? m.steel : nickel);
      }
    }
    for (const x of [-1.32, 1.32]) {
      box(nickel, 0.065, 0.042, 0.889, x, 3.142, main * 1.299);
      for (const offset of [0.883, 1.704]) rod(x, 3.11, main * offset, x, h, main * offset, 0.011, nickel);
    }
    const tray = -main * 1.166;
    // At the hood, stop the trays either side of the extraction riser.
    // Two armoured cables bend around the duct and rejoin the run.
    const extraction = boolParam(p, 'extraction', false);
    const runs = extraction ? [[-2, -1.49], [-0.41, 2]] as const : [[-2, 2]] as const;
    for (const z of [-0.19, -0.065, 0.065, 0.19]) {
      for (const [a, b] of runs) {
        box(nickel, b - a, 0.022, 0.046, (a + b) / 2, 3.16, z + tray);
        if (Math.abs(z) > 0.1) box(m.steel, b - a, 0.12, 0.014, (a + b) / 2, 3.21, z + tray);
        else rod(a, 3.212, z + tray, b, 3.212, z + tray, 0.038, m.cable);
      }
      if (extraction && Math.abs(z) < 0.1) {
        pb.add(pipe([[-1.54, 0], [-1.36, 0.13], [-1.16, 0.259], [-0.74, 0.259], [-0.54, 0.13], [-0.36, 0]]
          .map(([x, dz]) => new Vector3(x, 3.212, tray + z + dz!)), 0.038, 1, 8), m.cable);
      }
    }
    for (let i = 0; i < 28; i++) {
      const x = (i - 13.5) / 7;
      if (!extraction || Math.abs(x + 0.95) >= 0.54) box(nickel, 0.054, 0.016, 0.422, x, 3.166, tray);
    }
    for (const x of extraction ? [-1.55, -0.35, 1] : [-1, 1]) {
      box(m.steelDark, 0.07, 0.039, 0.498, x, 3.134, tray);
      for (const s of [-1, 1]) rod(x, 3.113, tray + s * 0.227, x, 3.5, tray + s * 0.227, 0.011, nickel);
    }
    if (boolParam(p, 'fixture', true)) {
      strip(pb, m, numParam(p, 'x', 0), 2.93, numParam(p, 'z', 0), 1.66, true);
    }
    if (boolParam(p, 'locker', false)) strip(pb, m, 1.29, 2.93, 0.662, 1.218, true);
    return pb.build();
  },
};

const reveal = piece('synthesis_reveal', (pb, m, _p, rng) => {
  const { box, bolt } = fittings(pb, m);
  const { enamel, nickel } = finishes(m);
  // Only the inner faces of the observation sill and head. W2 owns the exterior trim.
  for (const y of [0.28, 2.676]) {
    box(enamel, 4, 0.152, 0.082, 0, y, -0.278);
    box(nickel, 4, 0.018, 0.105, 0, y - 0.058, -0.28);
    wear(pb, m, rng, 3.9, 0, y + 0.068, -0.323);
    for (const x of [-1.93, -0.65, 0.65, 1.93]) bolt(x, y, -0.324);
  }
  box(m.steelDark, 4, 0.84, 0.12, 0, 3.18, -0.23);
  for (const y of [2.837, 3.014]) box(nickel, 4, 0.034, 0.15, 0, y, -0.23);
});

// A short return between the hatch flange and the ceiling, clear of the pipe bank.
const duct = piece('synthesis_duct', (pb, m) => {
  const { box } = fittings(pb, m);
  box(m.steelDark, 1.16, 0.52, 1.16, 0, 3.34, 0);
  for (const y of [3.12, 3.53]) box(m.steelBrushed, 1.2, 0.036, 1.2, 0, y, 0);
});

export const shell = [floor, wall, ceiling, reveal, duct];
