import * as THREE from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { at, boxUv, cylinderBetween, pipe, rounded } from '../../geom.ts';
import { batchFittings } from './batch.ts';
import { plate } from '../../shapes.ts';
import { rolledSteel } from './patina.ts';

// Berth W-1 uses a console bank. Security has a separate curved reception counter.
type PB = Parameters<typeof fittings>[0];
type M = Parameters<typeof fittings>[1];
type Put = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;
const half = Math.PI / 2;
const enamel = new THREE.MeshStandardMaterial({ color: 0x455c45, roughness: 0.43, metalness: 0.14 });
const nickel = new THREE.MeshStandardMaterial({ color: 0xc0b19a, roughness: 0.32, metalness: 0.56 });
const brass = new THREE.MeshStandardMaterial({ color: 0xa8763a, roughness: 0.3, metalness: 0.85 });
const reflector = new THREE.MeshStandardMaterial({
  color: 0xe8dcc4, roughness: 0.15, metalness: 0.9, emissive: 0xffb466, emissiveIntensity: 0.7, side: THREE.DoubleSide,
});
const glow = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffc98a, emissiveIntensity: 1.5 });
const ceramic = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.35, side: THREE.DoubleSide });
const paper = new THREE.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 0.9 });
const cloth = new THREE.MeshStandardMaterial({ color: 0x5a1f1a, roughness: 0.7 });
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Places parts in a local frame (a tilted shade, a turned book). */
function frame(pb: PB, base: THREE.Matrix4): Put {
  return (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => pb.add(g, mat, base.clone().multiply(at(x, y, z, rx, ry, rz)));
}

/** Enamel skin over the body: bays of drawers (d), louvred doors (v) or screwed panels (p). */
function front(pb: PB, m: M, w: number, pattern: string) {
  const f = fittings(pb, m);
  const face = -0.393;
  const bw = w / pattern.length;
  f.box(m.steelDark, w, 0.76, 0.006, 0, 0.47, -0.378); // shadow seams between panels
  f.box(m.rubber, w - 0.06, 0.09, 0.012, 0, 0.045, -0.38); // recessed plinth
  f.box(m.steelDark, w - 0.06, 0.012, 0.006, 0, 0.012, -0.388);
  f.box(m.steelBrushed, w + 0.03, 0.03, 0.016, 0, 0.105, -0.39); // kick trim
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 + 0.006);
    pb.add(rounded(0.012, 0.72, 0.7, 0.005, 1), enamel, at(x, 0.48, 0));
    f.box(m.steelBrushed, 0.016, 0.03, 0.76, x + sx * 0.002, 0.105, 0);
    for (const z of [-0.384, 0.37]) f.box(m.steelBrushed, 0.026, 0.73, 0.026, sx * (w / 2 + 0.004), 0.485, z);
    for (const z of [-0.28, 0, 0.28]) for (const y of [0.16, 0.8]) {
      pb.add(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 8), m.steelBrushed, at(x + sx * 0.008, y, z, 0, 0, half));
    }
  }
  const pull = (x: number, y: number, pw: number) => {
    f.box(m.steelDark, pw, 0.034, 0.003, x, y, face - 0.0015);
    f.box(m.steelBrushed, pw + 0.01, 0.006, 0.02, x, y + 0.017, face - 0.01);
  };
  let i = 0;
  for (const kind of pattern) {
    const cx = -w / 2 + bw * (i++ + 0.5);
    if (kind === 'd') {
      for (let k = 0; k < 3; k++) {
        const cy = 0.24 + k * 0.24;
        pb.add(rounded(bw - 0.012, 0.232, 0.012, 0.005, 1), enamel, at(cx, cy, -0.387));
        pull(cx, cy + 0.065, 0.16);
        f.box(m.steelBrushed, 0.076, 0.03, 0.003, cx, cy + 0.005, face - 0.0015); // card holder
        f.box(paper, 0.066, 0.02, 0.003, cx, cy + 0.005, face - 0.005);
      }
      continue;
    }
    pb.add(rounded(bw - 0.012, 0.712, 0.012, 0.005, 1), enamel, at(cx, 0.48, -0.387));
    for (const dx of [-1, 1]) for (const y of [0.16, 0.8]) f.bolt(cx + dx * (bw / 2 - 0.035), y, face - 0.004);
    if (kind === 'v') {
      const lw = bw * 0.62;
      f.box(m.steelDark, lw, 0.17, 0.003, cx, 0.25, face - 0.0015);
      for (let j = 0; j < 6; j++) pb.add(boxUv(lw - 0.012, 0.004, 0.024), m.steelBrushed, at(cx, 0.182 + j * 0.027, face - 0.008, -0.6));
      for (const dx of [-1, 1]) f.box(m.steelBrushed, 0.008, 0.18, 0.012, cx + dx * lw / 2, 0.25, face - 0.005);
      pull(cx, 0.74, 0.14);
    } else {
      for (const dx of [-1, 1]) f.bolt(cx + dx * (bw / 2 - 0.035), 0.48, face - 0.004);
      pb.add(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 16), brass, at(cx + bw * 0.3, 0.72, face - 0.004, half));
      f.box(m.steelDark, 0.003, 0.016, 0.004, cx + bw * 0.3, 0.72, face - 0.0095);
    }
  }
}

/** Gooseneck task lamps on the outer edges, beside the display and clear of the keyboard. */
function lamps(pb: PB, m: M, w: number) {
  for (const sx of [-1, 1]) {
    const ex = sx * w / 2;
    const bx = ex - sx * 0.03;
    pb.add(new THREE.CylinderGeometry(0.05, 0.058, 0.022, 28), brass, at(bx, 0.911, 0.03));
    pb.add(new THREE.CylinderGeometry(0.03, 0.036, 0.012, 20), m.steelBrushed, at(bx, 0.928, 0.03));
    pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12), brass, at(bx, 0.945, 0.03));
    pb.add(boxUv(0.012, 0.008, 0.02), m.rubber, at(bx + sx * 0.03, 0.924, 0.0)); // rocker switch
    const tip = v(ex - sx * 0.005, 1.3, -0.165);
    const neck = [v(bx, 0.93, 0.03), v(bx, 1.08, 0.05), v(ex + sx * 0.02, 1.25, 0), v(ex + sx * 0.01, 1.33, -0.1), tip];
    pb.add(pipe(neck, 0.0075, 1, 8), m.steelBrushed);
    const curve = new THREE.CatmullRomCurve3(neck);
    for (let t = 0.06; t < 0.95; t += 0.065) pb.add(cylinderBetween(curve.getPointAt(t), curve.getPointAt(t + 0.012), 0.0098, 8), m.steelDark);
    const cord = [v(bx, 0.905, 0.08), v(ex + sx * 0.03, 0.905, 0.2), v(ex + sx * 0.06, 0.88, 0.25), v(ex + sx * 0.065, 0.1, 0.3), v(ex + sx * 0.08, 0.01, 0.4)];
    pb.add(pipe(cord, 0.0035, 1, 6), m.rubber);
    const shade = frame(pb, at(tip.x, tip.y, tip.z, 0.3, 0, -sx * 0.4));
    shade(new THREE.SphereGeometry(0.015, 12, 8), brass, 0, 0, 0);
    shade(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 20), brass, 0, -0.018, 0);
    shade(new THREE.CylinderGeometry(0.021, 0.072, 0.09, 28, 1, true), brass, 0, -0.073, 0);
    shade(new THREE.CylinderGeometry(0.019, 0.068, 0.086, 28, 1, true), reflector, 0, -0.073, 0);
    shade(new THREE.TorusGeometry(0.072, 0.0045, 6, 32), m.steelBrushed, 0, -0.118, 0, half);
    shade(new THREE.SphereGeometry(0.022, 16, 10), glow, 0, -0.075, 0);
    shade(new THREE.RingGeometry(0.05, 0.066, 32), glow, 0, -0.112, 0, half); // frosted diffuser ring
  }
}

/** The security officer's things, resting on the keyboard zone, all below the display. */
function effects(pb: PB, m: M) {
  const book = frame(pb, at(-0.42, 0.94, -0.19, 0, 0.14));
  for (const s of [-1, 1]) {
    book(boxUv(0.158, 0.004, 0.22), cloth, s * 0.079, 0.003, 0, 0, 0, s * 0.06);
    book(boxUv(0.146, 0.016, 0.206), paper, s * 0.075, 0.013, 0, 0, 0, s * 0.045);
  }
  book(new THREE.CylinderGeometry(0.007, 0.007, 0.22, 8), cloth, 0, 0.005, 0, half);
  book(boxUv(0.006, 0.002, 0.06), cloth, 0.012, 0.012, -0.13, -0.6); // ribbon marker
  const mug = frame(pb, at(-0.77, 0.94, -0.16, 0, 0.5));
  mug(new THREE.CylinderGeometry(0.04, 0.036, 0.092, 24, 1, true), ceramic, 0, 0.046, 0);
  mug(new THREE.CircleGeometry(0.038, 20), m.rubber, 0, 0.074, 0, -half); // coffee
  mug(new THREE.TorusGeometry(0.04, 0.0035, 6, 24), ceramic, 0, 0.092, 0, half);
  mug(new THREE.TorusGeometry(0.024, 0.0065, 8, 16, Math.PI), ceramic, 0.038, 0.048, 0, 0, 0, -half);
  pb.add(boxUv(0.102, 0.003, 0.142), cloth, at(0.12, 0.9415, -0.2, 0, 0.25));
  pb.add(boxUv(0.1, 0.006, 0.14), paper, at(0.12, 0.946, -0.2, 0, 0.25));
  const pen = (x: number, z: number, a: number, y: number, mat: THREE.Material) => {
    const p = (t: number) => v(x + Math.cos(a) * t, y, z + Math.sin(a) * t);
    pb.add(cylinderBetween(p(-0.07), p(0.07), 0.005, 8), mat);
    pb.add(cylinderBetween(p(0.04), p(0.047), 0.0056, 8), brass);
    pb.add(cylinderBetween(p(-0.07), p(-0.079), 0.0025, 6), m.steelBrushed);
  };
  pen(0.1, -0.22, 0.35, 0.954, m.steelDark);
  pen(0.15, -0.17, 0.1, 0.954, cloth);
  pen(-0.12, -0.28, -0.2, 0.945, m.steelDark);
}

export const counters = [
  piece('arrival_berth_fittings', (pb, m) => {
    front(pb, m, 3.2, 'dvddvd');
    lamps(pb, m, 3.2);
  }),
  piece('arrival_desk_fittings', (pb, m, _p, rng) => {
    if (!enamel.map) rolledSteel(enamel);
    const { box } = fittings(pb, m);
    // Counter curves around the officer's side, with a rolled metal cap
    // and a brushed toe rail echoing the steel arch.
    pb.add(plate(3.09, 0.69, 0.13, 0.17), nickel, at(0, 0.085, 0, half));
    pb.add(plate(3.09, 0.689, 0.705, 0.17), enamel, at(0, 0.5, 0, half));
    pb.add(plate(3.13, 0.757, 0.078, 0.172), nickel, at(0, 0.881, 0, half));
    pb.add(plate(3.06, 0.685, 0.021, 0.156, 0.004), m.steelBrushed, at(0, 0.929, 0, half));
    for (const x of [-1.33, -0.45, 0.45, 1.33]) {
      box(m.rubber, 0.006, 0.696, 0.01, x, 0.499, -0.354);
      for (const y of [0.183, 0.505, 0.8]) for (const offset of [-0.024, 0.024]) {
        pb.add(new THREE.CylinderGeometry(0.009, 0.012, 0.009, 6), nickel, at(x + offset, y, -0.359, half));
      }
    }
    for (let i = 0; i < 96; i++) {
      const y = rng.pick([0.172, 0.827]) + rng.range(-0.011, 0.011);
      box(rng.chance(0.5) ? nickel : brass, rng.range(0.004, 0.027), 0.003, 0.003, rng.range(-1.36, 1.36), y, -0.357);
    }
    for (const s of [-1, 1]) box(enamel, 0.05, 0.862, 0.38, 1.49 * s, 0.431, 0.44);
    pb.solid(-1.56, 0, -0.38, 1.56, 1, 0.62, 'metal');
    effects(pb, m);
    batchFittings(pb, 'arrival_desk_fittings');
  }),
];
