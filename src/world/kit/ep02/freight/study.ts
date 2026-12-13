import * as THREE from 'three';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, MergeBuilder } from '../../geom.ts';
import { PieceBuilder, joltSwing, newJolt, swingAngle, type PieceDef, type PieceOutput, type SwingJolt } from '../../types.ts';
import { Q, brass, cageLamp, copper, finish, forge, gold, green, iron, rim, stamp, zinc } from './foundry.ts';
import { stock, mail } from './rackwork.ts';
import { bondedBay } from './bonded.ts';
import { bridge, lift } from './lift.ts';
import { booth, gate, dispatch } from './dispatch.ts';

const paint = finish(0xb18538, 0.81, 0.06);

function receiving(out: PieceOutput) {
  // The travelling bridge still runs on the other side of this cross girder.
  out.object.clear();
  const pb = new PieceBuilder();
  const { bar, slab, panel, plate } = forge(pb);
  const x = -10;
  slab(green, 0.297, 0.824, 23.52, x, 5.457, 0);
  for (const y of [5.046, 5.87]) {
    slab(iron, 0.672, 0.082, 23.52, x, y, 0);
    slab(green, 0.038, 0.087, 23.52, x - 0.344, y, 0);
  }
  for (const y of [6.291, 6.739]) bar(gold, 0.035, x - 0.24, y, -11.71, x - 0.24, y, 11.71);
  for (let z = -11.6; z < 11.75; z += 1.16) {
    bar(gold, 0.031, x - 0.24, 5.899, z, x - 0.24, 6.74, z);
    slab(green, 0.586, 0.778, 0.049, x, 5.457, z);
    for (const y of [5.179, 5.715]) bar(zinc, 0.038, x - 0.171, y, z + 0.14, x - 0.145, y, z + 0.14, 6);
  }
  for (const z of [-11.35, -6.94, -0.45, 5, 11.35]) {
    slab(iron, 0.23, 1.23, 0.272, x + 0.123, 6.51, z);
    for (const s of [-1, 1]) bar(iron, 0.059, x + 0.123, 6.137, z, x + 0.123, 7.1, z + s * 0.842);
  }
  panel(green, 0.051, 0.712, 6.166, x - 0.305, 5.46, -3.7);
  plate(stamp('TAG    |    FREIGHT STORAGE', 9.52, '', '#fcdfb1', 0.12), 5.928, 0.643, x - 0.334, 5.465, -3.7, -Q);
  // Drive drum, flanged bearings, rope guides and feed to the upper rail.
  for (const z of [0.212, 0.539, 1.911, 2.223]) {
    slab(iron, 0.872, 0.125, 0.182, x - 0.465, 5.058, z);
    bar(green, 0.341, x - 0.582, 5.442, z, x - 0.582, 5.442, z + 0.119, 20);
    bar(iron, 0.294, x - 0.582, 5.442, z - 0.019, x - 0.582, 5.442, z, 20);
  }
  bar(copper, 0.244, x - 0.582, 5.442, 0.04, x - 0.582, 5.442, 2.551, 20);
  for (let n = 0; n < 24; n++) {
    pb.add(new THREE.TorusGeometry(0.248, 0.024, 5, 16), iron, at(x - 0.582, 5.442, 0.702 + n * 0.051));
  }
  for (const z of [0.879, 1.721]) bar(iron, 0.024, x - 0.833, 5.442, z, x - 0.833, 7.1, z);
  for (const z of [3.333, -1.471, -4.003, -6.384, -9.06, 6.349]) {
    slab(paint, 22.481, 0.003, 0.085, 0, 0.002, z);
  }
  for (const x of [-8.11, -5.31, 0.44, 3.023, 6.72, 10.248]) {
    for (const z of [-8.11, -3.211, 5.01, 9.152]) slab(paint, 0.069, 0.003, 2.305, x, 0.002, z);
  }
  for (const x of [-12.09, -9.471]) slab(paint, 0.091, 0.003, 9.1, x, 0.002, -3.882);
  for (let i = 0; i < 12; i++) slab(paint, 0.56, 0.004, 0.143, -9.75, 0.003, -1.023 + 0.323 * i, 0, 0.62);
  {
    const x = 1.5, z = 11.631;
    slab(rim, 3.73, 4.851, 0.122, x, 2.43, z);
    for (let i = 0; i < 29; i++) slab(green, 3.623, 0.154, 0.132, x, 0.089 + i * 0.161, z - 0.038, -0.09);
    for (const dx of [-1.8, 1.8]) slab(iron, 0.14, 4.87, 0.183, x + dx, 2.435, z - 0.079);
    panel(iron, 3.855, 0.47, 0.42, x, 4.774, z - 0.1);
    plate(stamp('D  /  CHILL', 5), 1.892, 0.382, x, 4.784, z - 0.315, Math.PI);
  }
  out.object.add(pb.object);
}

const replacements = new Set(['freight_rack', 'freight_lane_cage', 'freight_hoist_container',
  'freight_shell_dressing', 'freight_booth', 'freight_grille', 'freight_dispatch', 'freight_hoist']);

export function freightStudyPiece(def: PieceDef): PieceDef {
  if (!replacements.has(def.id)) return def;
  return { ...def, generate(p, rng, m, models) {
    const out = def.generate(p, rng, m, models);
    switch (def.id) {
      case 'freight_rack': if (!p.knockId && !p.receiving) stock(out, p); break;
      case 'freight_lane_cage': mail(out); break;
      case 'freight_hoist_container': lift(out); break;
      case 'freight_hoist': bridge(out, m); break;
      case 'freight_shell_dressing': receiving(out); break;
      case 'freight_booth': booth(out, m); break;
      case 'freight_grille': gate(out); break;
      case 'freight_dispatch': dispatch(out, m); break;
    }
    return out;
  } };
}

// Each arc is a caster track, not a stamp found under every rack.
function tracks() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 64; i++) {
    const phase = Math.sin(i * 14.8);
    ctx.beginPath();
    ctx.arc(317, 244, 417 + phase * 20 + (i % 3) * 81, 0.12 + 0.36 * Math.abs(phase), 1.48 + phase * 0.21);
    ctx.lineWidth = 1 + i % 4;
    ctx.strokeStyle = i % 5 === 0 ? '#ecd7b359' : '#0e10145c';
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.38 });
}

// Independent fixture slots appended after all live kit lights. The station controls their power.
const lamps = [
  [-2, 3.52, 7.4],
  [-4.28, 3.52, 2.8],
  [-2, 3.52, -9.2],
  [-21.03, 4.99, -1.2],
  [0.33, 5.03, 6.92],
  [0.33, 5.03, 0.46],
  [4.16, 2.79, -2],
  [-22.93, 4.879, -1.2],
] as const;

/**
 * The dispatch grille's bars in apron space (the apron stands at [64, 0, 66], the grille at [67, 0, 64]). A body
 * slammed into them (`freight:grille_slam`, ep02-freight-sound-and-escape D5) swings the fittings hung within
 * `GATE_REACH` m of them, the one in the portal toward the vestibule hardest.
 */
export const APRON_GRILLE = { x: 3, z: -2 } as const;
export const GATE_REACH = 4.5;

export const apron: PieceDef = {
  id: 'ep02_freight_apron', family: 'prop', footprint: [0, 0],
  generate() {
    const pb = new PieceBuilder();
    const { plate, bar, slab } = forge(pb);
    plate(tracks(), 4, 4, -1.45, 0.006, 4.6, 0, -Q);
    const swingers: Array<{ pivot: THREE.Group; swing: { amp: number; period: number; jolt: SwingJolt }; reach: number }> = [];
    for (const [x, y, z] of lamps) {
      const bulb = fixtureMaterial(0xffbe75, 0.98);
      const ceiling = y < 3 ? 3.1 : x < -22 ? 5.32 : y < 4 ? 6.821 : 5.449;
      slab(brass, 0.18, 0.068, 0.161, x, ceiling - 0.012, z);
      const spill = y < 4 && x < 0 ? 0.56 : x < -20 ? 0.24 : x < 1 ? 0.45 : 0;
      const near = Math.hypot(x - APRON_GRILLE.x, z - APRON_GRILLE.z);
      if (near >= GATE_REACH) {
        bar(iron, 0.035, x, ceiling, z, x, y + 0.128, z);
        cageLamp(pb, at(x, y, z), bulb, 0.155);
        pb.light([x + spill, y - 0.34, z], 'wall', 0, undefined, { embedded: true, emissive: bulb });
        continue;
      }
      // Hung from its mount plate on a pivot, still until a slam on the bars swings it (its light rides the same swing).
      const pivot = new THREE.Group();
      pivot.name = 'freight-apron-fitting';
      pivot.position.set(x, ceiling, z);
      pivot.rotation.order = 'YXZ';
      const fitting = new MergeBuilder();
      forge(fitting).bar(iron, 0.035, 0, 0, 0, 0, y + 0.128 - ceiling, 0);
      cageLamp(fitting, at(0, y - ceiling, 0), bulb, 0.155);
      const built = fitting.build('swinging fitting');
      built.traverse((o) => { o.userData['noShadow'] = true; });
      pivot.add(built);
      pb.dynamic(pivot);
      const swing = { pivot: [x, ceiling, z] as [number, number, number], amp: 0, period: 1.3, jolt: newJolt() };
      swingers.push({ pivot, swing, reach: 1 - near / (GATE_REACH + 1.5) });
      pb.light([x + spill, y - 0.34, z], 'wall', 0, swing, { embedded: true, emissive: bulb });
    }
    pb.on('freight:grille_slam', (payload) => {
      const raw = (payload as { strength?: unknown } | null)?.strength;
      const s = Math.max(0, Math.min(1, typeof raw === 'number' ? raw : 1));
      for (const w of swingers) joltSwing(w.swing.jolt, s * 0.6 * w.reach);
    });
    pb.on('level:reset', () => {
      for (const w of swingers) Object.assign(w.swing.jolt, newJolt());
    });
    pb.tick((t) => {
      for (const w of swingers) w.pivot.rotation.x = swingAngle(w.swing, t);
    });
    bondedBay(pb);
    return pb.build();
  },
};
