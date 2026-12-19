import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { commonsFinish } from './commonsHall.ts';
import { morningSurface } from './commonsDaylight.ts';
import { at, cylinderBetween, type MergeBuilder, rounded } from './geom.ts';
import { lathe, plate, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function paint(color: number, roughness = 0.5) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness });
  mat.userData.flat = true;
  return mat;
}

function finishes(m: Materials) {
  function tint(source: THREE.MeshStandardMaterial, name: string, color: number, roughness: number) {
    const mat = source.clone();
    mat.name = 'commons-' + name;
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.metalnessMap = null;
    mat.metalness = 0;
    return mat;
  }
  return {
    timber: tint(m.woodPanel, 'timber', 0xffc890, 0.69),
    olive: tint(m.cleanWall, 'vinyl', 0x8c8544, 0.48),
    leather: tint(m.cleanWall, 'leather', 0x985333, 0.59),
    mustard: paint(0xb67d30), seam: paint(0x61442a), blue: paint(0x438185), milk: paint(0xffedce, 0.72),
  };
}
const cache = new WeakMap<Materials, ReturnType<typeof finishes>>();
export function breakfastFinish(m: Materials) {
  let set = cache.get(m);
  if (!set) cache.set(m, set = finishes(m));
  return set;
}

function pedestal(pb: PieceBuilder, m: Materials, x: number, z: number, h: number) {
  pb.add(lathe([[0.232, 0], [0.232, 0.012], [0.101, 0.042], [0.067, 0.071], [0.059, 0.095],
    [0.053, 0.101], [0.053, h - 0.069], [0.104, h - 0.034], [0.158, h - 0.021], [0.158, h]], 20), m.steelBrushed, at(x, 0, z));
}

function shaker(pb: PieceBuilder, m: Materials, x: number, h: number, z: number, dark = false) {
  pb.add(lathe([[0.026, 0], [0.03, 0.004], [0.028, 0.064], [0.02, 0.081]], 10),
    dark ? m.steelDark : breakfastFinish(m).milk, at(x, h, z));
  pb.add(lathe([[0.022, 0.079], [0.023, 0.093], [0.017, 0.101], [0, 0.104]], 10), m.steelBrushed, at(x, h, z));
}

export function mugAt(pb: PieceBuilder | MergeBuilder, mat: THREE.Material, x: number, y: number, z: number, ry: number): void {
  pb.add(lathe([[0, 0], [0.04, 0], [0.043, 0.095], [0.038, 0.095], [0.035, 0.01], [0, 0.01]], 14), mat, at(x, y, z, 0, ry, 0));
  pb.add(new THREE.TorusGeometry(0.026, 0.007, 6, 12, PI), mat, at(x, y + 0.048, z, 0, ry, 0).multiply(at(0.043, 0, 0, 0, 0, -PI / 2)));
}

/** The window seat Priya mentions. No activity spots here, even after the crew change tables. */
export function windowBooth(pb: PieceBuilder, m: Materials): void {
  const { green, cream } = commonsFinish(m);
  const { timber, olive } = breakfastFinish(m);
  const fabric = morningSurface(olive, true);
  fabric.name = 'commons-booth-fabric';
  const top = morningSurface(timber, true);
  top.name = 'commons-booth-timber';
  for (const s of [-1, 1]) {
    const x = s * 0.81;
    pb.add(rounded(0.685, 0.35, 1.55, 0.025), cream, at(x, 0.175, 0.045));
    pb.add(slab(0.686, 0.076, 1.552), m.steelDark, at(x, 0.038, 0.045));
    pb.add(rounded(0.098, 1.075, 1.55, 0.034), m.steelBrushed, at(s * 1.124, 0.538, 0.045));
    pb.add(rounded(0.028, 0.946, 1.485, 0.012), green, at(s * 1.161, 0.566, 0.045));
    pb.add(rounded(0.65, 0.13, 1.53, 0.05, 3), fabric, at(x, 0.415, 0.045));
    pb.add(rounded(0.16, 0.61, 1.53, 0.05, 3), fabric, at(s * 1.008, 0.785, 0.045, 0, 0, -s * 0.085));
    pb.add(slab(0.318, 0.131, 0.013), m.steelBrushed, at(x, 0.207, -0.734));
    for (let i = 0; i < 5; i++) pb.add(slab(0.281, 0.011, 0.008), m.steelDark, at(x, 0.166 + i * 0.02, -0.742));
    for (const dx of [-0.263, 0.263]) for (const y of [0.106, 0.305]) {
      pb.add(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 6), m.steelBrushed, at(x + dx, y, -0.732, PI / 2));
    }
    pb.solid(x - 0.345, 0, -0.74, x + 0.345, 0.48, 0.82, 'rubber');
    pb.solid(s * 1.045 - 0.13, 0.48, -0.73, s * 1.045 + 0.13, 1.09, 0.82, 'rubber');
  }
  pedestal(pb, m, 0, 0.165, 0.708);
  pb.add(plate(1, 1.06, 0.055, 0.089, 0.01), top, at(0, 0.7325, 0.165, -PI / 2));
  pb.solid(-0.51, 0, -0.375, 0.51, 0.76, 0.705, 'metal');
}

/** Loose objects are visit-dependent. The seat, pedestal and top always stay put. */
export function windowBoothPaper(pb: PieceBuilder, m: Materials): void {
  const { blue, milk, seam } = breakfastFinish(m);
  mugAt(pb, blue, 0.245, 0.76, -0.065, 0.28);
  pb.add(new THREE.CylinderGeometry(0.037, 0.037, 0.004, 14), seam, at(0.245, 0.845, -0.065));
  shaker(pb, m, 0.025, 0.76, 0.482);
  const page = at(-0.194, 0.764, 0.126, 0, -0.22);
  pb.add(slab(0.24, 0.008, 0.305), milk, page);
  for (let i = 0; i < 7; i++) {
    pb.add(slab(0.146 + (i % 3) * 0.014, 0.002, i ? 0.003 : 0.012), seam, page.clone().multiply(at(0, 0.005, 0.097 - i * 0.024)));
  }
}

/** A stainless bent tube carries the seat and continues around the padded back. */
function chairFrame() {
  const legs = [];
  for (const s of [-1, 1]) {
    const x = s * 0.191;
    legs.push(cylinderBetween(V(x, 0.02, -0.203), V(x, 0.431, -0.145), 0.014, 7));
    legs.push(cylinderBetween(V(x, 0.02, 0.21), V(x, 0.431, 0.154), 0.014, 7));
    legs.push(cylinderBetween(V(x, 0.421, -0.184), V(x, 0.421, 0.18), 0.014, 7));
  }
  const bend = new THREE.CatmullRomCurve3([
    V(-0.191, 0.42, 0.168), V(-0.221, 0.56, 0.193), V(-0.221, 0.857, 0.24), V(-0.182, 0.91, 0.246),
    V(0.182, 0.91, 0.246), V(0.221, 0.857, 0.24), V(0.221, 0.56, 0.193), V(0.191, 0.42, 0.168),
  ]);
  legs.push(new THREE.TubeGeometry(bend, 20, 0.015, 7));
  return legs;
}

/** Round ends leave the existing two rows of three facing the table at their authored marks. */
export function diningGroup(pb: PieceBuilder, m: Materials, rng: Rng, w: number, seats: number, mugs: number, round = false): void {
  const { timber, mustard, olive, blue, milk } = breakfastFinish(m);
  if (round) {
    const r = w / 2;
    pb.add(lathe([[0, 0.71], [r - 0.02, 0.71], [r, 0.723], [r, 0.755], [r - 0.01, 0.765], [0, 0.765]], 40), timber, at(0, 0, 0));
    pb.add(lathe([[r, 0.728], [r + 0.002, 0.73], [r + 0.002, 0.736], [r, 0.738]], 40), m.steelBrushed, at(0, 0, 0));
    pedestal(pb, m, 0, 0, 0.71);
  } else {
    pb.add(plate(w - 0.022, 0.9, 0.055, 0.45, 0.011), timber, at(0, 0.7375, 0, -PI / 2));
    for (const s of [-1, 1]) pedestal(pb, m, s * w * 0.28, 0, 0.711);
  }
  const frame = chairFrame();
  const pad = rounded(0.438, 0.067, 0.413, 0.032, 1);
  const back = rounded(0.419, 0.284, 0.059, 0.029, 1);
  const foot = new THREE.CylinderGeometry(0.018, 0.016, 0.033, 7);
  for (let i = 0; i < seats; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    // Opposite pairs. The body, backrest and seat spot use the same cardinal axis.
    const alongX = round && (seats === 2 || i >= 2);
    const distance = w / 2 + 0.34;
    const x = round ? (alongX ? side * distance : 0)
      : -w / 2 + (w / Math.ceil(seats / 2)) * (Math.floor(i / 2) + 0.5) + rng.range(-0.05, 0.05);
    const z = round ? (alongX ? 0 : side * distance) : side * 0.8 + rng.range(-0.04, 0.04);
    const yaw = alongX ? side * PI / 2 : side < 0 ? PI : 0;
    const place = at(x, 0, z, 0, yaw);
    const vinyl = i === 2 || i === 5 ? mustard : olive;
    for (const tube of frame) pb.add(tube, m.steelBrushed, place);
    for (const dx of [-0.191, 0.191]) for (const dz of [-0.203, 0.21]) pb.add(foot, m.black, place.clone().multiply(at(dx, 0.017, dz)));
    pb.add(pad, vinyl, place.clone().multiply(at(0, 0.4565, -0.014)));
    pb.add(back, vinyl, place.clone().multiply(at(0, 0.755, 0.21, 0.15)));
    pb.solid(x - 0.226, 0, z - 0.22, x + 0.226, 0.49, z + 0.22, 'rubber');
    if (alongX) pb.solid(x + side * 0.215 - 0.052, 0.49, z - 0.226, x + side * 0.215 + 0.052, 0.925, z + 0.226, 'rubber');
    else pb.solid(x - 0.226, 0.49, z + side * 0.215 - 0.052, x + 0.226, 0.925, z + side * 0.215 + 0.052, 'rubber');
    pb.spot('sit_chair', x, 0, z, yaw, 0.49);
  }
  for (let i = 0; i < mugs; i++) {
    const s = i % 2 ? -1 : 1;
    mugAt(pb, s < 0 ? milk : blue, s * w * 0.261, 0.765, -s * 0.235, rng.range(0, 6));
  }
  pb.add(new THREE.CylinderGeometry(0.139, 0.123, 0.014, 16), m.steelBrushed, at(0, 0.772, 0));
  shaker(pb, m, -0.077, 0.779, 0.026, true);
  shaker(pb, m, 0.077, 0.779, 0.026);
  pb.add(lathe([[0.032, 0], [0.036, 0.092], [0.02, 0.114], [0.022, 0.158]], 10), blue, at(0, 0.779, -0.037));
  for (let i = -2; i <= 2; i++) {
    const tip = V(i * 0.045, 1.07 - i * i * 0.018, i % 2 ? 0.016 : -0.057);
    pb.add(cylinderBetween(V(0, 0.916, -0.037), tip, 0.003, 4), olive);
    pb.add(new THREE.IcosahedronGeometry(0.022), mustard, at(tip.x, tip.y, tip.z));
  }
  const depth = round ? w / 2 : 0.45;
  pb.solid(-w / 2, 0, -depth, w / 2, 0.765, depth, 'metal');
}

export function loungeSeat(pb: PieceBuilder, m: Materials, w: number): void {
  const { leather, timber, seam } = breakfastFinish(m);
  const count = Math.max(1, Math.round(w / 0.7));
  const width = (w - 0.4) / count;
  pb.add(rounded(w - 0.09, 0.23, 0.79, 0.055), leather, at(0, 0.235, 0));
  pb.add(rounded(w - 0.08, 0.58, 0.125, 0.05), leather, at(0, 0.565, 0.36));
  for (const s of [-1, 1]) {
    pb.add(rounded(0.19, 0.49, 0.84, 0.079), leather, at(s * (w / 2 - 0.095), 0.392, 0));
    pb.add(rounded(0.21, 0.137, 0.851, 0.062), leather, at(s * (w / 2 - 0.105), 0.594, 0));
    for (const z of [-0.32, 0.32]) pb.add(slab(0.094, 0.149, 0.094), timber, at(s * (w / 2 - 0.138), 0.075, z));
  }
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + 0.2 + width * (i + 0.5);
    pb.add(rounded(width - 0.004, 0.167, 0.649, 0.068), leather, at(x, 0.4265, -0.091));
    pb.add(rounded(width - 0.004, 0.472, 0.184, 0.075), leather, at(x, 0.697, 0.242, 0.152));
    pb.add(slab(width - 0.097, 0.008, 0.007), seam, at(x, 0.424, -0.416));
    pb.spot('sit_sofa', x, 0, -0.04, 0, 0.51);
  }
  pb.solid(-w / 2, 0, -0.43, w / 2, 0.93, 0.43, 'rubber');
}

/** The end of the planting trough doubles as a lending shelf and crew pinboard. */
export function readingShelf(pb: PieceBuilder, m: Materials, x: number, rng: Rng): void {
  const { timber, mustard, leather, milk, blue, olive } = breakfastFinish(m);
  pb.add(slab(1.44, 2.01, 0.06), timber, at(x, 1.005, -0.156));
  for (const s of [-1, 1]) pb.add(slab(0.05, 2.015, 0.392), timber, at(x + s * 0.705, 1.008, 0));
  for (let i = 0; i < 4; i++) {
    const y = i * 0.392 + 0.044;
    pb.add(slab(1.36, 0.04, 0.375), timber, at(x, y, 0.013));
    if (i === 3) break;
    for (let j = 0; j < 20; j++) {
      const h = rng.range(0.212, 0.334);
      const bx = x + (j - 9.5) * 0.066;
      pb.add(slab(0.062, h, 0.25), rng.pick([mustard, leather, milk, blue, olive]), at(bx, y + 0.02 + h / 2, 0.031));
      pb.add(slab(0.049, 0.016, 0.006), milk, at(bx, y + h - 0.054, 0.159));
    }
  }
  pb.add(slab(1.36, 0.05, 0.39), timber, at(x, 1.99, 0));
  // Use the back of the shelves as the crew board facing the serving line.
  pb.add(slab(1.32, 0.89, 0.022), mustard, at(x, 1.46, -0.198));
  for (const back of [false, true]) for (let i = 0; i < 10; i++) {
    const p = at(x + (i % 5 - 2) * 0.247, (i < 5 ? 1.432 : 1.779) - (back ? 0.15 : 0),
      back ? -0.218 : -0.118, 0, back ? PI : 0, rng.range(-0.12, 0.12));
    pb.add(slab(0.207, 0.277, 0.012), milk, p);
    pb.add(slab(0.176, 0.106, 0.005), rng.pick([olive, blue, leather]), p.clone().multiply(at(0, 0.042, 0.009)));
    for (let j = 0; j < 3; j++) pb.add(slab(0.144, 0.005, 0.005), m.steelDark, p.clone().multiply(at(0, -0.036 - j * 0.02, 0.009)));
    pb.add(new THREE.IcosahedronGeometry(0.011), mustard, p.clone().multiply(at(0, 0.119, 0.013)));
  }
  pb.solid(x - 0.73, 0, -0.196, x + 0.73, 2.015, 0.21, 'metal');
}
