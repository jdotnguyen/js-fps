import * as THREE from 'three';
import type { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { SYNTH_BENCH_TOP as top } from '../../chemSynth.ts';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe, plate } from '../../shapes.ts';
import { boolParam, numParam, type PieceBuilder } from '../../types.ts';
import { amber, blue, bottle, brass, cream, finishes, paint, pothos, stone, strip, wear } from './workshop.ts';

const water = paint(0x388c90, 0.2);
const vinyl = paint(0x342c29, 0.35);

export function casework(pb: PieceBuilder, m: Materials, rng: Rng, width: number, depth: number, drawers: number, desk = false) {
  const { box, bolt } = fittings(pb, m);
  const { enamel, nickel, counter } = finishes(m);
  const front = -depth / 2;
  const rear = depth / 2;
  const span = (width - 0.126) / drawers;
  box(m.steelDark, width - 0.11, 0.041, depth - 0.087, 0, 0.843, 0);
  for (const side of [-1, 1]) {
    const u = side * (width / 2 - 0.053);
    box(enamel, 0.035, 0.766, depth - 0.128, u, 0.48, 0);
    for (const z of [front + 0.066, rear - 0.066]) {
      pb.add(rounded(0.052, 0.811, 0.061, 0.021, 1), nickel, at(u, 0.456, z));
    }
  }
  for (let i = 0; i < drawers; i++) {
    const x = (i - (drawers - 1) / 2) * span;
    const recess = desk && i === Math.floor(drawers / 2);
    const d = recess ? depth * 0.27 : depth - 0.123;
    const z = (depth - 0.123 - d) / 2;
    box(enamel, span - 0.008, 0.732, d, x, 0.495, z);
    box(m.rubber, span, 0.066, d - 0.061, x, 0.033, z);
    box(nickel, span - 0.003, 0.095, d, x, 0.105, z);
    if (recess) continue;
    box(m.rubber, span, 0.705, 0.022, x, 0.504, front + 0.054);
    let base = 0.859;
    const faces = drawers === 3 && i === 1 ? [0.701] : i % 2 ? [0.22, 0.481] : [0.17, 0.219, 0.312];
    for (const h of faces) {
      const y = base - 0.084;
      pb.add(rounded(span - 0.012, h - 0.01, 0.031, 0.006, 1), enamel, at(x, base - h / 2, front + 0.033));
      wear(pb, m, rng, span - 0.041, x, base - 0.014, front + 0.014);
      box(nickel, 0.199, 0.076, 0.015, x, y, front + 0.009);
      box(m.steelDark, 0.179, 0.055, 0.015, x, y, front + 0.005);
      box(nickel, 0.175, 0.019, 0.009, x, y - 0.02, front - 0.003);
      box(nickel, 0.191, 0.012, 0.033, x, y + 0.025, front);
      base -= h;
    }
    bolt(x, 0.104, front + 0.057);
  }
  // Continuous stainless edge below a separately rolled, light stone counter.
  pb.add(plate(width - 0.022, depth - 0.022, 0.057, 0.052, 0.009), nickel, at(0, top - 0.031, 0, Math.PI / 2));
  pb.add(plate(width - 0.028, depth - 0.028, 0.012, 0.051, 0.004), counter, at(0, top - 0.006, 0, Math.PI / 2));
  if (desk) {
    box(nickel, width - 0.035, 0.109, 0.052, 0, top + 0.044, rear - 0.018);
    box(m.rubber, width - 0.042, 0.011, 0.017, 0, top + 0.006, rear - 0.049);
  }
  pb.solidC(0, top / 2, 0, width, top, depth, 'metal');
}

function rack(pb: PieceBuilder, m: Materials, x: number, y: number, z: number) {
  const { box, rod } = fittings(pb, m);
  const { nickel } = finishes(m);
  box(nickel, 0.344, 0.011, 0.127, x, y + 0.006, z);
  for (const s of [-1, 1]) {
    box(nickel, 0.013, 0.112, 0.124, x + s * 0.166, y + 0.056, z);
    box(nickel, 0.339, 0.019, 0.012, x, y + 0.104, z + 0.056 * s);
  }
  for (let i = 0; i < 6; i++) {
    const u = x + (i - 2.5) * 0.048;
    const h = 0.176 + 0.006 * (i % 3);
    rod(u, y + 0.012, z, u, y + h, z, 0.017, m.glass);
    rod(u, y + 0.014, z, u, y + 0.059 + (i % 4) * 0.021, z, 0.014, i % 3 ? water : amber);
    rod(u, y + h, z, u, y + h + 0.021, z, 0.019, i < 2 ? blue : cream);
  }
}

// The shallow end of the north run supports an open chair position immediately
// beside Neil. The freezer closes its right side. The swivel clears the handles.
const recordDesk = piece('synthesis_record_desk', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const { enamel, nickel, counter } = finishes(m);
  box(enamel, 0.75, 0.82, 0.231, 0, 0.41, 0.339);
  for (const s of [-1, 1]) {
    box(nickel, 0.036, 0.863, 0.864, s * 0.345, 0.432, 0.007);
    box(m.rubber, 0.056, 0.052, 0.86, s * 0.345, 0.026, 0.007);
  }
  box(enamel, 0.657, 0.101, 0.839, 0, 0.819, -0.009);
  box(nickel, 0.168, 0.033, 0.039, 0, 0.819, -0.442);
  box(nickel, 0.757, 0.052, 0.961, 0, top - 0.038, 0);
  box(counter, 0.757, 0.013, 0.961, 0, top - 0.0065, 0);
  box(nickel, 0.757, 0.089, 0.045, 0, top + 0.04, 0.453);
  box(blue, 0.259, 0.021, 0.304, -0.037, top + 0.011, -0.251);
  box(cream, 0.247, 0.003, 0.292, -0.037, top + 0.023, -0.251);
  box(nickel, 0.106, 0.016, 0.035, -0.037, top + 0.029, -0.104);
  rod(0.15, top + 0.005, -0.312, 0.191, top + 0.005, -0.142, 0.005, brass);
  rack(pb, m, 0.11, top, 0.194);
  bottle(pb, m, -0.237, top, 0.131, 0.184);
  pb.solidC(0, top / 2, 0, 0.757, top, 0.961, 'metal');
});

// The service rail, draining rack and stock at the back of the 0.98 m wall
// desk, fitted between the lamp, ledger and loose glassware W3 stands on it.
export function backBench(pb: PieceBuilder, m: Materials, rng: Rng) {
  const { box, rod } = fittings(pb, m);
  const { nickel, enamel } = finishes(m);
  box(enamel, 2.361, 0.288, 0.106, 0, top + 0.14, 0.39);
  box(nickel, 2.376, 0.022, 0.137, 0, top + 0.288, 0.39);
  for (const x of [-0.917, -0.303, 0.311, 0.925]) {
    box(nickel, 0.167, 0.106, 0.016, x, 1.084, 0.334);
    for (const dx of [-0.036, 0.036]) {
      rod(x + dx, 1.084, 0.309, x + dx, 1.084, 0.328, 0.028, m.rubber);
      rod(x + dx, 1.084, 0.306, x + dx, 1.084, 0.309, 0.019, brass);
    }
  }
  // Six pegs behind the scope, clear of the lamp base.
  box(nickel, 0.56, 0.024, 0.17, -0.86, top + 0.012, 0.245);
  for (let i = 0; i < 6; i++) {
    const x = -1.075 + i * 0.086;
    const h = top + rng.range(0.212, 0.311);
    rod(x, top + 0.024, 0.304, x, h, 0.242, 0.007, nickel);
    if (i % 3) {
      const g = lathe([[0, 0], [0.026, 0], [0.031, 0.07], [0.015, 0.094], [0.014, 0.16]], 12);
      pb.add(g, m.glass, at(x, h + 0.013, 0.238, Math.PI - 0.235));
    }
  }
  for (let i = 0; i < 4; i++) bottle(pb, m, -0.2 + i * 0.139, top, 0.26, rng.range(0.195, 0.295), i % 2);
  rack(pb, m, 0.86, top, 0.02);
}

// `backZ` seats the rearmost bottle ahead of whatever backs the surface.
export function samples(pb: PieceBuilder, m: Materials, backZ = 0.383) {
  const { box, rod } = fittings(pb, m);
  const { nickel } = finishes(m);
  const x = -0.792;
  box(nickel, 0.552, 0.012, 0.306, x, top + 0.006, -0.31);
  for (const s of [-1, 1]) {
    box(nickel, 0.551, 0.035, 0.009, x, top + 0.026, -0.31 + s * 0.15);
    box(nickel, 0.009, 0.035, 0.305, x + s * 0.271, top + 0.026, -0.31);
  }
  rack(pb, m, x, top + 0.012, -0.31);
  bottle(pb, m, 0.283, top, 0.052, 0.227);
  bottle(pb, m, 0.53, top, 0.292, 0.176, 1);
  bottle(pb, m, 0.67, top, backZ, 0.201, 1);
  pb.add(lathe([[0, 0], [0.07, 0], [0.07, 0.134], [0.063, 0.134], [0.063, 0.01], [0, 0.01]], 18), nickel, at(0.401, top, 0.202));
  for (let i = -2; i <= 2; i++) rod(0.4, 0.953, 0.204, 0.4 + i * 0.042, 1.142 + i * 0.017, 0.204, 0.007, nickel);
  for (let i = 0; i < 4; i++) {
    pb.add(new THREE.BoxGeometry(0.25, 0.006, 0.16), i ? cream : blue, at(-0.445, top + 0.003 + i * 0.006, -0.393, 0, i * 0.08));
  }
  rod(-0.357, 0.95, -0.418, -0.492, 0.95, -0.371, 0.006, nickel);
}

export function wetLab(pb: PieceBuilder, m: Materials, rng: Rng) {
  const { rod, box } = fittings(pb, m);
  const { nickel } = finishes(m);
  for (const y of [1.051, 1.263, 1.538]) rod(-0.729, y, 0.294, 0.73, y, 0.294, 0.007, nickel);
  for (const x of [-0.6, -0.28, 0.14, 0.37, 0.647]) {
    rod(x, 0.929, 0.28, x, 1.55, 0.28, 0.008, nickel);
    rod(x, 1.263, 0.28, x, 1.263, -0.011, 0.01, nickel);
    rod(x, 1.251, 0, x, 1.282, 0, 0.018, brass);
  }
  // A pair of clamped burettes, down to the stopcock and receiving flask.
  for (const x of [-0.6, -0.28]) {
    rod(x, 1.279, 0, x, 1.613, 0, 0.026, m.glass);
    rod(x, 1.28, 0, x, x < -0.4 ? 1.556 : 1.416, 0, 0.02, water);
    for (let i = 0; i <= 12; i++) box(blue, i % 4 ? 0.013 : 0.022, 0.002, 0.003, x - 0.003, 1.31 + 0.022 * i, -0.025);
    rod(x, 1.146, 0, x, 1.26, 0, 0.006, m.glass);
    rod(x - 0.032, 1.209, 0, x + 0.044, 1.209, 0, 0.009, nickel);
    rod(x + 0.039, 1.185, 0, x + 0.039, 1.233, 0, 0.007, blue);
    pb.add(lathe([[0, 0], [0.077, 0.006], [0.079, 0.025], [0.021, 0.146], [0.021, 0.195], [0.024, 0.203]], 16),
      m.glass, at(x, top, 0));
    pb.add(new THREE.CylinderGeometry(0.055, 0.071, 0.051, 16), amber, at(x, top + 0.036, 0));
  }
  for (let i = 0; i < 4; i++) bottle(pb, m, 0.004 + i * 0.16, top, -0.042, rng.range(0.148, 0.25), i % 2);
  rack(pb, m, -0.387, top, -0.214);
  box(nickel, 0.487, 0.012, 0.184, 0.345, top + 0.006, -0.244);
  for (let i = 0; i < 5; i++) {
    const x = 0.148 + i * 0.095;
    rod(x, 0.932, -0.245, x, 1.05, -0.245, 0.035, m.glass);
    rod(x, 0.934, -0.245, x, 0.975 + i * 0.009, -0.245, 0.03, i % 3 ? water : amber);
    rod(x, 1.05, -0.245, x, 1.067, -0.245, 0.038, i % 2 ? cream : blue);
  }
  box(cream, 0.044, 0.16, 0.009, -0.807, 1.684, -0.436);
  for (let i = 0; i < 6; i++) box(blue, 0.03, 0.005, 0.006, -0.807, 1.627 + i * 0.018, -0.443);
  pothos(pb, m, rng, 1.101, 2.188, -0.166, 1.16);
}

const wash = piece('synthesis_basin', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const { nickel, enamel } = finishes(m);
  box(enamel, 1.366, 0.598, 0.71, 0, 0.403, 0);
  box(nickel, 1.367, 0.117, 0.707, 0, 0.0585, 0);
  for (const s of [-1, 1]) {
    box(enamel, 0.673, 0.572, 0.025, s * 0.343, 0.409, -0.364);
    rod(s * 0.043, 0.422, -0.403, s * 0.043, 0.6, -0.403, 0.012, nickel);
    for (const y of [0.432, 0.59]) rod(s * 0.043, y, -0.403, s * 0.043, y, -0.372, 0.011, nickel);
    box(nickel, 1.414, 0.205, 0.137, 0, 0.811, s * 0.327);
    box(nickel, 0.327, 0.204, 0.527, s * 0.539, 0.81, 0);
    rod(s * 0.122, 0.91, 0.315, s * 0.122, 1.04, 0.315, 0.018, nickel);
    rod(s * 0.122, 1.04, 0.315, s * 0.223, 1.04, 0.315, 0.009, nickel);
  }
  box(m.steel, 0.775, 0.042, 0.53, 0, 0.725, 0);
  rod(0, 0.741, 0, 0, 0.749, 0, 0.051, m.rubber);
  box(nickel, 1.411, 0.19, 0.024, 0, 1.006, 0.391);
  pb.add(pipe([[0.918, 0.313], [1.211, 0.313], [1.256, 0.282], [1.22, 0.142], [1.24, 0.036], [1.167, -0.038]]
    .map(([y, z]) => new THREE.Vector3(0, y, z)), 0.019), nickel);
  bottle(pb, m, 0.563, 0.913, 0.096, 0.228, 1);
  // Towel over the sink lip, with the woven stripe following its pleated folds.
  const towel = new THREE.PlaneGeometry(0.32, 0.361, 26, 18);
  const pos = towel.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setXYZ(i, x, y, 0.009 * Math.sin(93 * x + y) + 0.012 * Math.cos(37 * x) + Math.max(0, y - 0.13) * 1.6);
  }
  towel.computeVertexNormals();
  pb.add(towel, cream, at(0.282, 0.76, -0.424, 0, Math.PI));
  box(cream, 0.321, 0.012, 0.138, 0.282, 0.922, -0.344);
  for (const y of [0.631, 0.64]) box(blue, 0.32, 0.005, 0.004, 0.282, y, -0.448);
  wear(pb, m, rng, 1.32, 0, 0.686, -0.38);
  pb.solidC(0, 0.46, 0, 1.414, 0.92, 0.797, 'metal');
});

const counter = piece('synthesis_counter', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const { nickel, enamel } = finishes(m);
  const length = numParam(p, 'length', 2.5);
  const shelf = boolParam(p, 'shelf', false);
  const desk = boolParam(p, 'desk', false);
  const half = length / 2;
  const depth = desk ? 1.11 : 0.791;
  casework(pb, m, rng, length, depth, desk ? 5 : Math.round(length / 0.69), desk);
  if (shelf) {
    const z = depth / 2 - 0.217;
    for (const s of [-1, 1]) {
      const x = s * (half - 0.038);
      for (const offset of [-0.169, 0.169]) {
        box(nickel, 0.034, 1.381, 0.032, x, 1.607, z + offset);
        for (const y of [1.505, 2.247]) {
          box(m.steelDark, 0.063, 0.068, 0.054, x, y, z + offset);
        }
      }
      pb.solidC(x, 1.607, z, 0.05, 1.381, 0.371, 'metal');
    }
    box(enamel, length - 0.036, 1.38, 0.041, 0, 1.61, depth / 2 - 0.022);
    for (const y of [1.508, 1.902, 2.261]) {
      box(enamel, length, 0.04, 0.372, 0, y, z);
      box(nickel, length, 0.023, 0.019, 0, y, z - 0.184);
      wear(pb, m, rng, length - 0.08, 0, y + 0.018, z - 0.196);
      if (y > 2.2) continue;
      for (let x = -half + 0.16; x < half - 0.129; x += 0.153) {
        if (rng.chance(0.27)) continue;
        if (rng.chance(0.22)) {
          box(blue, 0.119, 0.277, 0.239, x, y + 0.16, z);
          box(cream, 0.082, 0.104, 0.006, x, y + 0.205, z - 0.122);
        } else bottle(pb, m, x, y + 0.02, z + rng.range(-0.08, 0.062), rng.range(0.147, 0.276), rng.int(0, 2));
      }
    }
    strip(pb, m, 0, 1.386, z - 0.116, length * 0.75);
    pothos(pb, m, rng, half - 0.329, 2.282, z - 0.094, 0.85);
    for (const s of [-1, 1]) {
      const x = 0.34 - half;
      box(stone, 0.42, 0.115, 0.309, x, 2.35 + s * 0.061 + 0.06, z);
      box(cream, 0.161, 0.045, 0.006, x, 2.362 + s * 0.061 + 0.06, z - 0.157);
    }
  }
  if (boolParam(p, 'plant', false)) pothos(pb, m, rng, half - 0.268, top, -0.177);
  if (boolParam(p, 'rack', true)) rack(pb, m, -half + 0.439, top, -0.137);
  for (let i = 0; i < 3; i++) {
    bottle(pb, m, (desk ? -1.362 : 0.044) + i * 0.134, top, rng.range(-0.113, 0.1), rng.range(0.182, 0.241), i % 2);
  }
  if (desk) {
    samples(pb, m);
    box(blue, 0.312, 0.018, 0.233, 0.037, top + 0.009, -0.364);
    box(cream, 0.294, 0.003, 0.221, 0.038, top + 0.02, -0.366);
    rod(0.157, top + 0.027, -0.452, 0.146, top + 0.027, -0.298, 0.005, brass);
  }
  if (boolParam(p, 'stand', false)) {
    // A jacketed condenser above the flasks. Offset the coil towards the
    // observation pane so its rings are visible against the far bench.
    const coil: THREE.Vector3[] = [];
    for (let i = 0; i <= 80; i++) {
      const a = i * Math.PI / 8;
      coil.push(new THREE.Vector3(-0.74 + Math.cos(a) * 0.043, 1.414 + i * 0.0044, 0.042 + Math.sin(a) * 0.043));
    }
    pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 80, 0.006, 6), brass);
    rod(-0.74, 1.365, 0.042, -0.74, 1.806, 0.042, 0.067, m.glass);
    for (const y of [1.37, 1.803]) {
      rod(-0.74, y - 0.022, 0.042, -0.74, y + 0.022, 0.042, 0.073, nickel);
      rod(-0.74, y, 0.042, -0.74, y, 0.216, 0.012, nickel);
    }
    rod(-0.74, 1.57, 0.214, -0.74, 1.875, 0.214, 0.011, nickel);
    pb.add(pipe([
      new THREE.Vector3(-0.74, 1.816, 0.042), new THREE.Vector3(-0.64, 1.947, 0.047),
      new THREE.Vector3(-0.33, 1.883, 0.059), new THREE.Vector3(0.536, 1.619, 0.059),
      new THREE.Vector3(0.73, 1.523, 0.042), new THREE.Vector3(0.73, 1.32, 0.042),
    ], 0.013, 1, 8), nickel);
    for (const x of [-0.74, 0.73]) {
      rod(x, top, 0.042, x, 0.97, 0.042, 0.111, m.steelDark);
      rod(x, 0.956, 0.042, x, 0.977, 0.042, 0.103, nickel);
    }
    for (const x of [-0.74, 0.73]) {
      rod(x, top, 0.214, x, 1.573, 0.214, 0.011, nickel);
      box(nickel, 0.128, 0.026, 0.204, x, top + 0.013, 0.216);
      rod(x, 1.294, 0.214, x, 1.294, 0.043, 0.014, nickel);
      rod(x, 1.258, 0.042, x, 1.357, 0.042, 0.023, brass);
      pb.add(lathe([[0, 0], [0.096, 0.007], [0.098, 0.044], [0.021, 0.216], [0.021, 0.365]], 16), m.glass, at(x, 0.972, 0.042));
      pb.add(new THREE.CylinderGeometry(0.061, 0.092, 0.088, 16), water, at(x, 1.026, 0.042));
    }
  }
});

const stool = piece('synthesis_stool', (pb, m) => {
  const { rod, box } = fittings(pb, m);
  const { nickel } = finishes(m);
  rod(0, 0.073, 0, 0, 0.507, 0, 0.036, nickel);
  rod(0, 0.127, 0, 0, 0.317, 0, 0.046, m.steelDark);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * i * 0.4;
    const x = Math.cos(a) * 0.268, z = Math.sin(a) * 0.268;
    rod(0, 0.126, 0, x, 0.075, z, 0.019, nickel);
    rod(x, 0.075, z, x, 0.031, z, 0.013, nickel);
    rod(x - 0.021, 0.032, z, x + 0.021, 0.032, z, 0.032, m.rubber);
  }
  pb.add(new THREE.TorusGeometry(0.191, 0.011, 6, 22), nickel, at(0, 0.247, 0, Math.PI / 2));
  // Piped black vinyl with a curved back, separate chromium band and a
  // two-point tilt bracket facing the aisle. Local -Z always faces the desk.
  pb.add(plate(0.427, 0.414, 0.021, 0.103, 0.006), nickel, at(0, 0.501, 0, Math.PI / 2));
  pb.add(plate(0.429, 0.42, 0.088, 0.108, 0.022), vinyl, at(0, 0.551, 0, Math.PI / 2));
  for (const x of [-0.133, 0.133]) {
    pb.add(pipe([[0.454, 0.021], [0.462, 0.22], [0.537, 0.248], [0.879, 0.277]]
      .map(([y, z]) => new THREE.Vector3(x, y, z)), 0.014), nickel);
    box(nickel, 0.052, 0.127, 0.018, x, 0.845, 0.267);
    for (const y of [0.803, 0.886]) rod(x, y, 0.27, x, y, 0.29, 0.011, brass);
  }
  for (const [mat, z, d] of [[nickel, 0.244, 0.015], [vinyl, 0.206, 0.068]] as const) {
    const back = plate(0.442, 0.309, d, 0.082, d / 4);
    const v = back.getAttribute('position');
    for (let i = 0; i < v.count; i++) v.setZ(i, v.getZ(i) - 0.846 * v.getX(i) ** 2);
    back.computeVertexNormals();
    pb.add(back, mat, at(0, 0.854, z, 0.09));
  }
  pb.solidC(0, 0.297, 0, 0.456, 0.594, 0.452, 'metal');
  pb.solidC(0, 0.8, 0.214, 0.45, 0.432, 0.139, 'metal');
});

export const benchKit = [wash, counter, stool, recordDesk];
