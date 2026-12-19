import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import type { Rng } from '../../core/rng.ts';
import type { PieceBuilder } from './types.ts';
import { catchScreen } from './catchScreen.ts';
import { brass, detail, enamel, ice, lens, orange, paint, slate, teal, warm } from './ep01RoundsParts.ts';

const rose = lens(0xff319e, 3.3);
const greens = [paint(0x8aaf32), paint(0xb4ce46), paint(0x527921), paint(0x60a345)];
const sage = paint(0x72907a);
const canvas = paint(0xd5c7a4);
const blue = paint(0x389cba);

// Fold each blade down its central vein. An eight-face closed leaf keeps both sides lit.
function leaf() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, -0.065, -0.073, 0.074, 0, -0.185, 0.103, 0.065, -0.073, 0.074,
    0, -0.068, 0.11, 0, -0.079, 0.047,
  ], 3));
  g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3, 5]);
  const blade = g.toNonIndexed();
  blade.computeVertexNormals();
  return blade;
}

// Batch a whole bed of overlapping leaves before the room merge. A single stem
// can carry dozens of angled leaflets without allocating a Mesh for each one.
const blade = leaf().getAttribute('position');
function canopy(pb: PieceBuilder, rng: Rng) {
  const groups = greens.map((): number[] => []);
  const point = new THREE.Vector3();
  function spray(x: number, y: number, z: number, size: number, yaw: number, pitch: number) {
    const matrix = at(x, y, z, pitch, yaw, rng.range(-0.57, 0.57));
    const dst = rng.pick(groups);
    for (let i = 0; i < blade.count; i++) {
      point.fromBufferAttribute(blade, i).multiplyScalar(size).applyMatrix4(matrix);
      dst.push(point.x, point.y, point.z);
    }
  }
  function runner(x: number, y: number, z: number, length: number) {
    const phase = rng.range(0, 6.28);
    const n = Math.ceil(length * 14);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      spray(x + Math.sin(phase + t * 5) * 0.055, y - length * t, z + Math.cos(phase + t * 7) * 0.043,
        rng.range(1.06, 1.72) * (1 - t * 0.37), phase + 2.4 * i, rng.range(-0.56, 0.02));
    }
  }
  function finish() {
    groups.forEach((vertices, i) => {
      if (!vertices.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      g.computeVertexNormals();
      pb.add(g, greens[i]!);
    });
  }
  return { runner, spray, finish };
}

const bridge = detail('grow_bridge', ({ pb, bar, box, m }, _p, rng) => {
  const vines = canopy(pb, rng);
  // Two mains over the inner ends of the racks, below the four separate mist rails.
  for (const x of [-1.78, 1.78]) {
    bar(teal, 0.147, [x, 3.44, -5.76], [x, 3.44, 5.76], 16);
    for (const z of [-5.46, -3.64, -1.46, 1.46, 3.64, 5.46]) {
      bar(m.steelBrushed, 0.18, [x, 3.44, z - 0.045], [x, 3.44, z + 0.045], 16);
      box(slate, 0.065, 1, 0.07, x, 4, z);
    }
  }
  for (const z of [-2.4, 2.4]) {
    bar(teal, 0.117, [-5.77, 3.44, z], [5.77, 3.44, z], 16);
    for (const s of [-1, 1]) {
      for (const x of [1.46, 2.1, 4.72]) {
        bar(slate, 0.165, [s * x - 0.047, 3.44, z], [s * x + 0.047, 3.44, z], 16);
        bar(brass, 0.174, [s * x - 0.012, 3.44, z], [s * x + 0.012, 3.44, z], 16);
      }
      bar(teal, 0.06, [s * 3.96, 2.25, z], [s * 3.96, 3.44, z]);
      box(slate, 2.97, 0.095, 0.345, s * 2.8, 3.01, z);
      for (const dx of [-1.19, 1.19]) bar(m.steelBrushed, 0.018,
        [s * 2.8 + dx, 3, z], [s * 2.8 + dx, 3.4, z]);
      for (const dz of [-0.13, 0, 0.13]) bar(dz && (z < 0 || s > 0) ? rose : warm,
        0.033, [2.8 * s - 1.43, 2.94, z + dz], [2.8 * s + 1.43, 2.94, z + dz]);
      for (let i = 0; i < 5; i++) {
        const x = s * (1.57 + i * 0.62);
        bar(m.steelBrushed, 0.012, [x, 3, z], [x, 4.5, z], 6);
        bar(teal, 0.038, [x, 3.76, z], [x, 3.76, z + (i % 2 ? -1.2 : 1.2)]);
      }
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 1.78;
    for (let i = 0; i < 48; i++) {
      const z = -5.12 + i * 0.214;
      const l = rng.range(0.26, 1.07);
      vines.runner(x - 0.135 * s, 3.48, z, l);
      if (i % 4 === 0) vines.runner(x + 0.135 * s, 3.48, z, rng.range(0.42, 1.08));
      for (const dx of [-0.08, 0.08]) vines.spray(x + dx, 3.56, z, 1.74, i * 2.4, -0.72);
    }
    for (const z of [-2.4, 2.4]) {
      for (let j = 0; j < 6; j++) vines.runner(s * (0.91 + j * 0.14), 3.43, z + 0.09, rng.range(0.32, 0.89));
      // Long edge tubes frame the cross-aisle. Offset them from the mist rails.
      const u = s * 1.365;
      box(teal, 0.174, 0.12, 2.01, u, 2.95, z);
      for (const end of [-0.91, 0.91]) {
        bar(m.steelBrushed, 0.027, [u, 2.94, z + end], [x, 3.41, z + end]);
      }
      bar(rose, 0.051, [u, 2.863, z - 0.966], [u, 2.863, z + 0.966]);
      if (Math.sign(z) === s) {
        // Two real pools overlap across the wet aisle. Other strips are merged glows.
        pb.light([u, 2.756, z], 'pendant', 0, undefined, {
          embedded: true, aim: [-s * 0.28, -0.94, -s * 0.19], cone: 67, fill: true,
        });
      }
    }
  }
  vines.finish();
});

const trellis = detail('grow_trellis', ({ pb, box, bar }, p, rng) => {
  const fruit = p['tomatoes'] === true;
  const vines = canopy(pb, rng);
  box(teal, 2.98, 0.105, 0.61, 0, 2.295, 0);
  box(slate, 2.95, 0.042, 0.56, 0, 2.341, 0);
  for (const side of [-1, 1]) {
    // Drape the ends facing the main aisle as well as the broad faces. Keep the
    // falling shoots above the deck and immediately against the rack uprights.
    const edge = side * 1.499;
    bar(teal, 0.032, [edge, 0.23, 0], [edge, 2.36, 0]);
    for (let tier = 0; tier < 3; tier++) {
      const y = 0.39 + tier * 0.64;
      bar(tier === 0 ? warm : rose, 0.021, [edge, y + 0.46, -0.301], [edge, y + 0.46, 0.301]);
      for (let i = 0; i < 5; i++) {
        const z = -0.24 + i * 0.12;
        vines.runner(edge, y + 0.37, z, rng.range(0.29, 0.56));
        for (let j = 0; j < 4; j++) vines.spray(edge, y + 0.09, z, rng.range(1.22, 1.81),
          side * 1.57 + rng.range(-1.15, 1.15), rng.range(-2.29, -1.08));
      }
      for (let i = -5; i <= 5; i++) {
        const x = i * 0.254;
        const z = side * 0.271;
        for (let j = 0; j < 5; j++) vines.spray(x, y + 0.11, z, rng.range(0.87, 1.41),
          (side > 0 ? 0 : Math.PI) + rng.range(-1.41, 1.41), rng.range(-2.42, -0.52));
        if (tier && (i + tier) % 3 === 0) vines.runner(x, y + 0.08, z * 1.27, 0.39);
      }
      for (const z of [-0.18, 0.14]) {
        if (!fruit) {
          vines.runner(edge + side * 0.116, y + 0.25, z, 0.31);
          continue;
        }
        const u = edge + side * 0.161;
        bar(greens[2]!, 0.009, [edge, y + 0.39, z], [u, y + 0.048, z], 5);
        for (let j = 0; j < 3; j++) pb.add(new THREE.SphereGeometry(0.063, 7, 5), j ? tomato : orange,
          at(u + side * (j * 0.021 - 0.028), y + 0.235 - j * 0.087, z + (j % 2) * 0.079));
      }
    }
    for (const z of [-0.27, 0, 0.25]) vines.runner(edge, 2.62, z, rng.range(0.44, 0.82));
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 0.216;
      const z = side * 0.25;
      const h = rng.range(0.24, 0.59);
      bar(greens[2]!, 0.011, [x, 2.32, z], [x, 2.32 + h, z], 5);
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4 + i;
        const size = rng.range(0.78, 1.23);
        vines.spray(x, 2.35 + h * j / 8, z, size * 1.27, a, rng.range(-1.18, 0.15));
      }
      if (fruit && i % 2 === 1) {
        bar(greens[2]!, 0.007, [x, 2.47, z], [x, 2.14, side * 0.425], 5);
        for (let j = 0; j < 3; j++) pb.add(new THREE.SphereGeometry(0.058, 8, 5),
          j ? tomato : orange, at(x + (j % 2 ? 0.042 : -0.034), 2.31 - j * 0.078, side * (0.368 + j * 0.036)));
      }
    }
  }
  vines.finish();
});
const tomato = paint(0xe13f19);

const reservoir = lens(0x137ea0, 0.61);
const waterline = lens(0x46c9e4, 0.72);
const irrigation = detail('irrigation_cabinet', ({ pb, box, bar, disc, dial, m }) => {
  // Recessed water sight glass behind the irrigation control desk.
  pb.add(rounded(3.72, 3.03, 0.174, 0.08, 1), slate, at(0, 2.153, -0.089));
  for (const [w, h, depth, mat] of [
    [2.33, 1.79, 0.091, teal], [2.188, 1.635, 0.122, brass],
    [2.113, 1.559, 0.153, slate], [1.945, 1.398, 0.176, reservoir],
  ] as const) {
    const shape = new THREE.Shape();
    const x = w / 2, y = h / 2, r = 0.331;
    shape.moveTo(-x + r, -y);
    shape.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
    shape.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
    shape.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
    shape.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
    pb.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 }),
      mat, at(0, 2.427, -0.171 - depth));
  }
  box(waterline, 1.927, 0.034, 0.012, 0, 2.819, -0.354);
  for (const s of [-1, 1]) {
    const x = s * 1.435;
    bar(teal, 0.069, [x, 1.04, -0.216], [x, 4.5, -0.216]);
    box(m.steelBrushed, 0.484, 1.24, 0.239, x, 2.076, -0.336);
    dial(x, 2.397, -0.484, 0.184, s);
    for (let i = -1; i <= 1; i++) {
      disc(i ? warm : rose, 0.041, 0.048, x + i * 0.117, 2.04, -0.477);
      box(slate, 0.071, 0.271, 0.035, x + i * 0.117, 1.736, -0.469);
      box(orange, 0.054, 0.046, 0.046, x + i * 0.117, 1.732 + i * s * 0.074, -0.497);
    }
    for (let i = -7; i <= 7; i++) box(ice, i % 3 ? 0.04 : 0.095, 0.008, 0.012,
      s * 0.814, 2.412 + i * 0.074, -0.36);
  }
  box(teal, 3.36, 0.168, 0.583, 0, 3.555, -0.339);
  bar(warm, 0.04, [-1.53, 3.438, -0.561], [1.53, 3.438, -0.561]);
});

const seeds = detail('seed_inventory', ({ pb, hood, box, m }, _p, rng) => {
  hood(2.58, 2.34, enamel, ice);
  box(m.steelBrushed, 2.54, 0.052, 0.33, 0, 1.84, -0.17);
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.158;
    const h = rng.range(0.15, 0.275);
    pb.add(new THREE.CylinderGeometry(0.062, 0.063, h, 12), i % 3 ? brass : teal, at(x, 1.866 + h / 2, -0.18));
    pb.add(new THREE.CylinderGeometry(0.058, 0.06, 0.032, 12), slate, at(x, 1.878 + h, -0.18));
    box(enamel, 0.087, 0.077, 0.023, x, 1.951, -0.239);
    box(slate, 0.05, 0.009, 0.006, x, 1.961, -0.254);
  }
});

const dosing = detail('nutrient_header', ({ bar, box, disc, dial, m }) => {
  bar(teal, 0.075, [-1.54, 2.69, -0.38], [1.54, 2.69, -0.38]);
  box(slate, 0.48, 1.34, 0.46, 0, 1.53, 0.02);
  box(enamel, 0.437, 1.275, 0.04, 0, 1.53, -0.223);
  for (const s of [-1, 1]) {
    const x = s * 0.9;
    const accent = s > 0 ? orange : blue;
    bar(teal, 0.075, [x, 2.2, -0.38], [x, 2.69, -0.38]);
    for (const dx of [-0.54, -0.3, 0.3, 0.54]) bar(m.steelBrushed, 0.104,
      [x + dx - 0.026, 2.69, -0.38], [x + dx + 0.026, 2.69, -0.38]);
    for (const y of [0.8, 1.91]) bar(accent, 0.643, [x, y, 0], [x, y + 0.135, 0], 36);
    bar(brass, 0.033, [s * 0.12, 2.14, -0.12], [s * 0.12, 2.69, -0.12]);
    bar(brass, 0.033, [s * 0.12, 2.69, -0.12], [s * 0.12, 2.69, -0.38]);
    dial(0, 1.7 + s * 0.172, -0.27, 0.14, s * 0.67);
    for (const y of [1.074, 1.25]) disc(y > 1.1 ? warm : accent, 0.049, 0.06, s * 0.092, y, -0.265);
  }
});

const berth = detail('grow_berth', ({ pb, box, bar, m }) => {
  box(m.woodPanel, 2.09, 0.063, 0.52, 0, 2.24, -0.27);
  for (const x of [-0.89, 0.89]) {
    box(slate, 0.055, 0.35, 0.08, x, 2.05, -0.05);
    bar(slate, 0.022, [x, 1.92, -0.08], [x, 2.22, -0.45]);
    bar(m.steelBrushed, 0.018, [x, 2.25, -0.88], [x, 3.2, -0.88]);
  }
  bar(m.steelBrushed, 0.021, [-1.04, 2.24, -0.88], [1.04, 2.24, -0.88]);
  for (let i = 0; i < 8; i++) {
    const x = 0.5 + i * 0.067;
    pb.add(new THREE.TorusGeometry(0.043, 0.007, 4, 10), brass, at(x, 2.23, -0.88, 0, Math.PI / 2));
    for (let j = 0; j < 7; j++) {
      const h = 0.234;
      pb.add(new THREE.CylinderGeometry(0.048, 0.05, h, 8), j % 2 ? sage : canvas,
        at(x, 2.075 - j * h, -0.884 + 0.023 * (i % 2)));
    }
  }
  for (const x of [-0.69, 0, 0.69]) {
    pb.add(rounded(0.62, 0.334, 0.46, 0.022, 1), x ? sage : canvas, at(x, 2.44, -0.27));
    box(slate, 0.17, 0.056, 0.014, x, 2.475, -0.505);
  }
  bar(brass, 0.027, [-0.59, 1.64, 0], [-0.59, 1.64, -0.33]);
  pb.add(new THREE.CylinderGeometry(0.059, 0.15, 0.17, 16), slate, at(-0.59, 1.565, -0.33));
  pb.add(new THREE.SphereGeometry(0.074, 12, 8), warm, at(-0.59, 1.47, -0.33));
});

export const HYDRO_FITTINGS = [bridge, trellis, irrigation, seeds, dosing, berth, catchScreen];
