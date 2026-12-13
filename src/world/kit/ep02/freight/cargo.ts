import * as THREE from 'three';
import type { PieceBuilder } from '../../types.ts';
import { at, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { finish, timber } from './foundry.ts';

// Procedural pallet cargo for the freight storage racks (loads only: no frame, no colliders). Rack-local space:
// x along the rack (-x end nearest the viewer), z across it, y up. Each load keeps to its bay's clear footprint
// (bayW-0.24 x depth-0.24) and stays under 1.10 m including its pallet (0.88 m on the top tier, so <= 4.77).
type Rnd = () => number;
type Geo = THREE.BufferGeometry;
type Mat = THREE.MeshStandardMaterial;
type Axis = 'x' | 'y' | 'z';
const mat = (color: number, roughness: number, metalness = 0, side: THREE.Side = THREE.FrontSide): Mat => {
  const paint = finish(color, roughness, metalness);
  paint.side = side;
  return paint;
};
// Shared palette (9 materials): amber, timber x2, navy, olive, bone, brushed steel, black rubber, tarp blue.
const AMBER = mat(0xc98a2b, 0.55, 0.15), TIMBER = timber, PALLET = mat(0x775233, 0.9);
const NAVY = mat(0x24364f, 0.6, 0.25), OLIVE = mat(0x5a5f3b, 0.7, 0.15), BONE = mat(0xd8cfbb, 0.8);
const STEEL = mat(0xa7aaab, 0.35, 0.85), RUBBER = mat(0x17181a, 0.9), TARP = mat(0x2d5e9e, 0.75, 0, THREE.DoubleSide);
const PH = 0.14; // pallet height
const Q = Math.PI / 2;
const TIERS = [0.16, 1.38, 2.6, 3.82];
// One row of load codes per tier (bottom first), one code per bay from the -x end. Codes:
// . bare shelf  e empty pallet  T tarped load  R reels  r reel + flat reel  C case stacks  c one case stack
// K big crate  k crates  D drums  d three drums  B cartons  P pipe bundles on bearers
const LAYOUTS: readonly (readonly string[])[] = [
  ['dRk', 'BTe', 'K.P', 'DCB'], ['KCd', 'Pr.', 'eDB', 'c.K'], ['RBk', '.C.', '.re', '.Tc'],
  ['CDK', 'e.R', 'BkC', 'Pd.'], ['dKR', 'CBP', 'Te.', 'kB.'], ['BPD', 'k.C', 'rdK', 'e.c'],
];
const rng = (seed: number): Rnd => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
const cyl = (r: number, h: number, seg: number): Geo => new THREE.CylinderGeometry(r, r, h, seg);
function put(pb: PieceBuilder, g: Geo, m: Mat, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
  pb.add(g, m, at(x, y, z, rx, ry, rz));
}
function box(pb: PieceBuilder, m: Mat, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
  put(pb, slab(w, h, d), m, x, y, z, rx, ry, rz);
}
/** Block pallet, y = shelf top; deck top at y + PH. */
export function pallet(pb: PieceBuilder, x: number, y: number, z: number, w: number, d: number): void {
  for (const k of [-1, 0, 1]) {
    const bz = z + k * (d / 2 - 0.05);
    box(pb, PALLET, w, 0.022, 0.1, x, y + 0.011, bz);
    box(pb, PALLET, 0.12, 0.022, d, x + k * (w / 2 - 0.06), y + 0.111, z);
    for (const j of [-1, 0, 1]) box(pb, PALLET, 0.12, 0.078, 0.1, x + j * (w / 2 - 0.06), y + 0.061, bz);
  }
  for (let i = 0; i < 5; i++) box(pb, PALLET, w, 0.018, 0.13, x, y + 0.131, z + (i / 4 - 0.5) * (d - 0.13));
}
/** Timber crate with framed, diagonally braced faces, lid cleats and a stencil plate; y = base. */
export function crate(pb: PieceBuilder, x: number, y: number, z: number, w: number, h: number, d: number): void {
  const t = 0.022, b = 0.07, hb = h - t, yc = y + hb / 2, iw = w - 2 * b, ih = hb - 2 * b, id = d - 2 * t - b;
  box(pb, TIMBER, w - 2 * t, hb - 0.004, d - 2 * t, x, yc, z);
  box(pb, PALLET, b, t, d, x, y + hb + t / 2, z);
  for (const s of [-1, 1]) {
    const fz = z + s * (d / 2 - t / 2), fx = x + s * (w / 2 - t / 2);
    for (const v of [y + b / 2, y + hb - b / 2]) { box(pb, PALLET, w, b, t, x, v, fz); box(pb, PALLET, t, b, d - 2 * t, fx, v, z); }
    box(pb, PALLET, b, ih, t, x - w / 2 + b / 2, yc, fz);
    box(pb, PALLET, b, ih, t, x + w / 2 - b / 2, yc, fz);
    box(pb, PALLET, Math.hypot(iw, ih), b, t, x, yc, fz, 0, 0, s * Math.atan2(ih, iw));
    box(pb, PALLET, t, b, Math.hypot(id, ih), fx, yc, z, s * Math.atan2(ih, id));
    box(pb, PALLET, b, t, d, x + s * (w / 2 - b / 2), y + hb + t / 2, z);
    box(pb, BONE, 0.16, 0.1, 0.004, x - s * iw * 0.25, yc + ih * 0.25, z + s * (d / 2 - t + 0.002));
  }
}
/** Steel drum with rolling hoops, top chime and bungs; y = base. */
function drum(pb: PieceBuilder, x: number, y: number, z: number, r: number, h: number, m: Mat, a: number): void {
  put(pb, cyl(r, h, 16), m, x, y + h / 2, z);
  for (const f of [0.34, 0.66]) put(pb, new THREE.TorusGeometry(r + 0.004, 0.011, 3, 16), m, x, y + h * f, z, Q);
  put(pb, new THREE.TorusGeometry(r - 0.006, 0.011, 3, 16), m, x, y + h + 0.004, z, Q);
  put(pb, cyl(0.028, 0.016, 8), STEEL, x + Math.cos(a) * r * 0.6, y + h + 0.006, z + Math.sin(a) * r * 0.6);
  put(pb, cyl(0.018, 0.016, 8), STEEL, x - Math.cos(a) * r * 0.6, y + h + 0.006, z - Math.sin(a) * r * 0.6);
}
/** 2x2 drum group on one pallet; n = 3 leaves one random spot empty. */
function drums(pb: PieceBuilder, x: number, y: number, z: number, w: number, d: number, h: number, n: number, r: Rnd): void {
  const rr = Math.min(0.235, w / 4 - 0.012, d / 4 - 0.012), hh = Math.min(0.86, h - 0.03), base = pick(r, [NAVY, AMBER, OLIVE]);
  const gap = Math.floor(r() * 4);
  for (let i = 0; i < 4; i++) {
    if (n < 4 && i === gap) continue;
    const m = r() < 0.2 ? pick(r, [NAVY, AMBER, OLIVE, BONE]) : base, j = (): number => (r() - 0.5) * 0.01;
    drum(pb, x + (i % 2 ? 1 : -1) * (rr + 0.012) + j(), y, z + (i < 2 ? -1 : 1) * (rr + 0.012) + j(), rr, hh, m, r() * 6.28);
  }
}
/** Flanged cable reel. Axle along x or z stands it on its flanges (chocked, loose tail); 'y' lays it flat. */
function reel(pb: PieceBuilder, x: number, y: number, z: number, R: number, wd: number, axis: Axis, r: Rnd, lim = 0): void {
  const rot: [number, number, number] = axis === 'x' ? [0, 0, Q] : axis === 'z' ? [Q, 0, 0] : [0, 0, 0];
  const yc = y + (axis === 'y' ? wd / 2 : R), ft = 0.035, hw = wd / 2 - ft + 0.003, rw = R * (0.6 + r() * 0.22);
  const cable = pick(r, [RUBBER, RUBBER, AMBER, NAVY]);
  const P = (g: Geo, m: Mat, a: number, b: number, c: number): void => { // local frame, axle along local y
    const w: [number, number, number] = axis === 'x' ? [-b, a, c] : axis === 'z' ? [a, -c, b] : [a, b, c];
    put(pb, g, m, x + w[0], yc + w[1], z + w[2], ...rot);
  };
  for (const s of [-1, 1]) {
    const o = (s * wd) / 2;
    P(cyl(R, ft, 20), TIMBER, 0, o - (s * ft) / 2, 0);
    P(cyl(R * 0.2, 0.012, 12), STEEL, 0, o + s * 0.006, 0);
    P(cyl(0.04, 0.014, 10), RUBBER, 0, o + s * 0.008, 0);
    for (let k = 0; k < 4; k++) P(cyl(0.013, 0.02, 6), STEEL, Math.cos(k * Q + 0.4) * R * 0.55, o, Math.sin(k * Q + 0.4) * R * 0.55);
  }
  const pts: THREE.Vector2[] = []; // wound rows: ridged lathe profile between the flanges
  for (let j = 0; j <= 16; j++) pts.push(new THREE.Vector2(rw + 0.013 * Math.abs(Math.sin(j * Q)), -hw + (hw * j) / 8));
  P(new THREE.LatheGeometry(pts, 24), cable, 0, 0, 0);
  if (axis === 'y') return;
  const ax = axis === 'x', sg = r() < 0.5 ? -1 : 1, a0 = (r() < 0.5 ? -1 : 1) * hw * 0.6, uc = Math.sqrt(R * R - (R - 0.07) ** 2) + 0.05;
  const W = (a: number, u: number, v: number): THREE.Vector3 =>
    ax ? new THREE.Vector3(x + a, v, z + sg * Math.min(u, lim)) : new THREE.Vector3(x + sg * Math.min(u, lim), v, z + a);
  const tail = [W(a0, rw * 0.8, yc + rw * 0.6), W(a0, R * 0.98, yc - R * 0.25), W(a0 * 0.8, R * 1.1, y + 0.016), W(a0 * 0.35, R * 0.9, y + 0.016)];
  put(pb, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tail), 20, 0.014, 5, false), cable, 0, 0, 0);
  for (const s of [-1, 1]) {
    if (ax) box(pb, TIMBER, wd + 0.06, 0.09, 0.12, x, y + 0.045, z + s * uc);
    else box(pb, TIMBER, 0.12, 0.09, wd + 0.06, x + s * uc, y + 0.045, z);
  }
}
/** Rugged transport case centred at (x, y, z), turned ry about y: lid seam, latches, end handles. */
function shell(pb: PieceBuilder, m: Mat, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
  const c = Math.cos(ry), s = Math.sin(ry);
  const L = (g: Geo, mm: Mat, a: number, b: number, e: number): void => put(pb, g, mm, x + a * c + e * s, y + b, z - a * s + e * c, 0, ry, 0);
  L(rounded(w, h, d, 0.022, 1), m, 0, 0, 0);
  L(slab(w + 0.008, 0.016, d + 0.008), m, 0, h * 0.18, 0);
  for (const u of [-1, 1]) {
    L(slab(0.014, 0.03, 0.15), RUBBER, u * (w / 2 + 0.007), h * 0.05, 0);
    for (const v of [-1, 1]) L(slab(0.05, 0.055, 0.012), STEEL, u * w * 0.3, h * 0.18, v * (d / 2 + 0.008));
  }
}
/** Ratchet strap over a stack from deck y to top, faces at z +- hz, buckle on the `side` face. */
function strap(pb: PieceBuilder, x: number, y: number, z: number, hz: number, top: number, side: number): void {
  const H = top - y + 0.03;
  box(pb, AMBER, 0.035, 0.004, 2 * hz + 0.004, x, top + 0.002, z);
  for (const s of [-1, 1]) box(pb, AMBER, 0.035, H, 0.004, x, top + 0.004 - H / 2, z + s * hz);
  box(pb, STEEL, 0.05, 0.09, 0.022, x, y + (top - y) * 0.45, z + side * (hz + 0.012));
}
/** Strapped stack of cases on one pallet; layers share depth so the straps run flush, widths step in. */
function caseStack(pb: PieceBuilder, x: number, y: number, z: number, w: number, d: number, h: number, layers: number, r: Rnd): void {
  const ld = d - 0.1;
  let top = y, lw = w - 0.08, lo = x - w, hi = x + w;
  for (let i = 0; i < layers; i++) {
    const ch = 0.2 + r() * 0.15, cw = lw * (0.78 + r() * 0.22), cx = x + (lw - cw) * (r() - 0.5), pair = r() < 0.55;
    if (top + ch > y + h - 0.01) break;
    for (const s of pair ? [-1, 1] : [0]) shell(pb, pick(r, [OLIVE, NAVY, OLIVE, BONE]), cw, ch, pair ? ld / 2 - 0.012 : ld, cx, top + ch / 2, z + (s * ld) / 4);
    top += ch; lw = cw; lo = Math.max(lo, cx - cw / 2); hi = Math.min(hi, cx + cw / 2);
  }
  if (top === y) return;
  const mid = (lo + hi) / 2, off = Math.min(0.12, (hi - lo) * 0.3), side = r() < 0.5 ? -1 : 1;
  for (const s of [-1, 1]) strap(pb, mid + s * off, y, z, ld / 2 + 0.008, top, side);
  if (top + 0.18 < y + h && r() < 0.5) shell(pb, pick(r, [NAVY, BONE, OLIVE]), 0.42, 0.16, 0.3, mid + (r() - 0.5) * 0.1, top + 0.088, z + (r() - 0.5) * 0.15, (r() - 0.5) * 0.6);
}
/** Taped carton columns, some short a box or two, with labels on the faces either side of the rack. */
function cartons(pb: PieceBuilder, x: number, y: number, z: number, w: number, d: number, h: number, r: Rnd): void {
  const cw = 0.4 + r() * 0.08, cd = 0.34 + r() * 0.06, ch = 0.24 + r() * 0.06, kraft = r() < 0.7;
  const nx = Math.floor(w / cw), nz = Math.floor(d / cd), ny = Math.max(1, Math.floor((h - 0.01) / ch));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const n = r() < 0.35 ? Math.max(1, ny - 1 - Math.floor(r() * 2)) : ny;
    for (let j = 0; j < n; j++) {
      const px = x + (i - (nx - 1) / 2) * cw + (r() - 0.5) * 0.012, pz = z + (k - (nz - 1) / 2) * cd + (r() - 0.5) * 0.012, py = y + ch * (j + 0.5);
      box(pb, kraft ? TIMBER : BONE, cw - 0.012, ch - 0.004, cd - 0.012, px, py, pz);
      if (j === n - 1) box(pb, kraft ? BONE : AMBER, cw - 0.008, 0.003, 0.05, px, py + ch / 2, pz);
      if ((k === 0 || k === nz - 1) && r() < 0.5) box(pb, kraft ? BONE : NAVY, 0.11, 0.07, 0.003, px + cw * 0.15, py + ch * 0.1, pz + (k === 0 ? -1 : 1) * (cd / 2 - 0.005));
    }
  }
}
/** Pyramid bundle of pipes along x (bottom row n, `rows` high) with two amber bands; y = bearer top. */
function bundle(pb: PieceBuilder, x: number, y: number, z0: number, L: number, pr: number, n: number, rows: number, r: Rnd): void {
  const yr = (i: number): number => y + pr + i * pr * Math.sqrt(3), zr = (i: number, j: number): number => z0 + pr * (1 + i + 2 * j);
  for (let i = 0; i < rows; i++) for (let j = 0; j < n - i; j++) {
    const len = L - r() * 0.14, px = x + (r() - 0.5) * 0.05;
    put(pb, cyl(pr, len, 10), STEEL, px, yr(i), zr(i, j), 0, 0, Q);
    for (const s of [-1, 1]) put(pb, new THREE.CircleGeometry(pr * 0.78, 10), RUBBER, px + s * (len / 2 + 0.001), yr(i), zr(i, j), 0, s * Q, 0);
  }
  const t = rows - 1, rho = pr + 0.008, s3 = 0.866, lo = yr(0), hi = yr(t), za = zr(0, 0), zb = zr(0, n - 1), zc = zr(t, n - 1 - t), ze = zr(t, 0);
  const o = (pz: number, py: number, nz: number, ny: number): THREE.Vector2 => new THREE.Vector2(pz + nz * rho, py + ny * rho);
  const loop = [o(za, lo, 0, -1), o(zb, lo, 0, -1), o(zb, lo, s3, -0.5), o(zb, lo, s3, 0.5), o(zc, hi, s3, 0.5), o(zc, hi, 0.5, s3), o(zc, hi, 0, 1),
    o(ze, hi, 0, 1), o(ze, hi, -0.5, s3), o(ze, hi, -s3, 0.5), o(za, lo, -s3, 0.5), o(za, lo, -s3, -0.5)]
    .filter((p, i, l) => p.distanceTo(l[(i + l.length - 1) % l.length] ?? p) > 1e-4);
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(loop.map((p) => new THREE.Vector3(x + s * L * 0.3, p.y, p.x)), true, 'centripetal');
    put(pb, new THREE.TubeGeometry(curve, 28, 0.006, 3, true), AMBER, 0, 0, 0);
  }
}
function pipes(pb: PieceBuilder, x: number, y: number, z: number, W: number, D: number, r: Rnd): void {
  const L = W - 0.12, pr = 0.045 + r() * 0.02, n = Math.floor((D - 0.2) / (2 * pr)), n1 = Math.ceil(n / 2), z0 = z - (n * pr + 0.04);
  for (const k of [-1, 0, 1]) box(pb, TIMBER, 0.09, 0.07, D - 0.12, x + k * (L / 2 - 0.15), y + 0.035, z);
  bundle(pb, x, y + 0.07, z0, L, pr, n1, Math.min(n1, 3), r);
  bundle(pb, x, y + 0.07, z0 + n1 * 2 * pr + 0.08, L, pr, n - n1, Math.min(n - n1, 2), r);
}
/** Blue tarp draped over an uneven load (tall end, mid block, bump): folded skirts, corner flaps, eyelets, bungees. */
function tarp(pb: PieceBuilder, x: number, y: number, z: number, w: number, d: number, h: number, r: Rnd): void {
  const A = w / 2 - 0.08, B = d / 2 - 0.07, top = h - 0.03, ph = r() * 6, end = r() < 0.5 ? -1 : 1;
  const blobs: [number, number, number, number, number][] = [
    [end * (A - 0.3), (r() - 0.5) * 0.2, 0.34, B * 0.85, top * (0.88 + r() * 0.12)],
    [-end * (A - 0.42), (r() - 0.5) * 0.3, 0.4, B * 0.6, top * (0.55 + r() * 0.2)],
    [(r() - 0.5) * 0.5, (r() - 0.5) * 0.4, 0.16, 0.2, top * (0.45 + r() * 0.3)],
  ];
  const sm = (v: number): number => { const t = Math.min(1, Math.max(0, v / 0.16 + 0.5)); return t * t * (3 - 2 * t); };
  const lift = (px: number, pz: number): number =>
    blobs.reduce((m, [bx, bz, sx, sz, bh]) => Math.max(m, bh * sm(sx - Math.abs(px - bx)) * sm(sz - Math.abs(pz - bz))), top * 0.3);
  const fold = (f: number, al: number): number => 0.02 * Math.sin(Math.PI * f * 0.9) + 0.018 * f * (0.65 * Math.sin(al * 12 + ph) + 0.35 * Math.sin(al * 27 + ph * 2));
  // (px, pz) on the top rectangle; q / s in 0..1 = how far down the x / z skirt (max of both at a corner).
  const pt = (px: number, q: number, pz: number, s: number): THREE.Vector3 => {
    const k = Math.max(q, s), flap = 0.025 * Math.min(q, s), hem = 0.025 + 0.015 * (1 + Math.sin(px * 5 + pz * 7 + ph));
    const t0 = lift(px, pz) + 0.006 * Math.sin(px * 13 + ph) * Math.sin(pz * 11) * (1 - k);
    return new THREE.Vector3(x + px + Math.sign(px) * (fold(q, pz) + flap), y + t0 + (hem - t0) * k, z + pz + Math.sign(pz) * (fold(s, px) + flap));
  };
  const axis = (half: number, n: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 6; i > 0; i--) out.push([-half, i / 6]);
    for (let i = 0; i <= n; i++) out.push([-half + (2 * half * i) / n, 0]);
    for (let i = 1; i <= 6; i++) out.push([half, i / 6]);
    return out;
  };
  const gx = axis(A, 24), gz = axis(B, 12), pos: number[] = [], uv: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry();
  gz.forEach(([pz, s], j) => gx.forEach(([px, q], i) => { pos.push(...pt(px, q, pz, s).toArray()); uv.push(i / (gx.length - 1), j / (gz.length - 1)); }));
  for (let j = 0; j < gz.length - 1; j++) for (let i = 0; i < gx.length - 1; i++) {
    const a = j * gx.length + i, b = a + gx.length;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx).computeVertexNormals();
  put(pb, g, TARP, 0, 0, 0);
  box(pb, RUBBER, 2 * A - 0.1, top * 0.3 - 0.03, 2 * B - 0.1, x, y + top * 0.15 - 0.015, z); // hides the void under the hem
  for (const sd of [-1, 1]) {
    [-0.8, -0.4, 0, 0.4, 0.8].forEach((f, i) => {
      const e = pt(f * A, 0, sd * B, 0.92);
      put(pb, new THREE.TorusGeometry(0.011, 0.0035, 4, 8), STEEL, e.x, e.y, e.z + sd * 0.004);
      if (i % 2) return;
      const v = e.clone().sub(new THREE.Vector3(e.x, y - 0.025, z + sd * (d / 2 - 0.004)));
      put(pb, cyl(0.004, v.length(), 4), RUBBER, e.x, e.y - v.y / 2, e.z - v.z / 2, Math.atan2(v.z, v.y));
    });
    for (const f of [-0.5, 0.5]) {
      const e = pt(sd * A, 0.92, f * B, 0);
      put(pb, new THREE.TorusGeometry(0.011, 0.0035, 4, 8), STEEL, e.x + sd * 0.004, e.y, e.z, 0, Q, 0);
    }
  }
}
/** One bay of one tier: y0 = shelf top, W x D = clear footprint, hMax = height allowance including pallets. */
function slot(pb: PieceBuilder, code: string, cx: number, y0: number, W: number, D: number, hMax: number, r: Rnd): void {
  if (code === '.') return;
  const pw = Math.min(1, (W - 0.06) / 2), pd = Math.min(1.2, D - 0.04), z = (r() - 0.5) * Math.min(0.04, D - pd);
  if (code === 'P') return pipes(pb, cx, y0, z, W, D, r);
  const xs = [cx - pw / 2 - 0.015, cx + pw / 2 + 0.015], near = r() < 0.5 ? 0 : 1;
  const one = xs[near] ?? cx, other = xs[1 - near] ?? cx, y = y0 + PH, h = hMax - PH;
  for (const px of 'ecd'.includes(code) ? [one] : xs) pallet(pb, px, y0, z, pw, pd);
  const upright = (px: number): void => {
    const ax: Axis = r() < 0.5 ? 'x' : 'z', across = ax === 'x' ? pd : pw, along = ax === 'x' ? pw : pd;
    const R = Math.min(0.46, h / 2 - 0.01, across / 2 - 0.03) * (0.86 + r() * 0.14);
    reel(pb, px, y, z, R, Math.min(0.5 + r() * 0.15, along - 0.12), ax, r, across / 2 - 0.025);
  };
  switch (code) {
    case 'T': tarp(pb, cx, y, z, 2 * pw + 0.03, pd, h, r); break;
    case 'R': upright(one); upright(other); break;
    case 'r': {
      const R2 = Math.min(pw, pd) / 2 - 0.05, wd = Math.min(0.32, h * 0.45);
      upright(one);
      reel(pb, other, y, z, R2, wd, 'y', r);
      put(pb, new THREE.TorusGeometry(R2 * 0.75, 0.03, 6, 20), RUBBER, other, y + wd + 0.03, z, Q); // loose coil
      break;
    }
    case 'C': caseStack(pb, one, y, z, pw, pd, h, 3, r); caseStack(pb, other, y, z, pw, pd, h, 2, r); break;
    case 'c': caseStack(pb, one, y, z, pw, pd, h, 2, r); break;
    case 'K': crate(pb, cx, y, z, 2 * pw - 0.07, h * (0.7 + r() * 0.25), pd - 0.12); break;
    case 'k': for (const px of r() < 0.75 ? xs : [one]) crate(pb, px, y, z + (r() - 0.5) * 0.1, pw - 0.1 - r() * 0.15, h * (0.5 + r() * 0.4), pd - 0.2 - r() * 0.3); break;
    case 'D': drums(pb, one, y, z, pw, pd, h, 4, r); drums(pb, other, y, z, pw, pd, h, 3, r); break;
    case 'd': drums(pb, one, y, z, pw, pd, h, 3, r); break;
    case 'B': for (const px of xs) cartons(pb, px, y, z, pw, pd, h, r); break;
  }
}
/** Stocks every bay of a rack with the composed loads for `variant` (0..5), leaving bottom bay `beamBay` untouched. */
export function stockRack(pb: PieceBuilder, length: number, depth: number, variant: number, beamBay: number): void {
  const bays = Math.max(2, Math.round(length / 2.3)), bayW = (length - 0.24) / bays;
  const v = ((Math.floor(variant) % LAYOUTS.length) + LAYOUTS.length) % LAYOUTS.length, rows = LAYOUTS[v] ?? [];
  TIERS.forEach((sy, ti) => {
    const row = rows[ti] ?? '';
    for (let bi = 0; bi < bays; bi++) {
      if (ti === 0 && bi === beamBay) continue; // original pallet and sheet slats stay in that bay
      const cx = -length / 2 + 0.12 + bayW * (bi + 0.5);
      slot(pb, row[bi % row.length] ?? '.', cx, sy + 0.07, bayW - 0.24, depth - 0.24, ti === 3 ? 0.88 : 1.1, rng(v * 7919 + ti * 131 + bi * 17 + 1));
    }
  });
}
