import * as THREE from 'three';
import { paintedDecal, stencilDecal } from '../../../../render/decals.ts';
import { at } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam, numParam, strParam, type PieceBuilder } from '../../types.ts';

export function finish(color: number, metalness = 0.5, roughness = 0.35) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness });
  mat.userData.flat = true;
  return mat;
}

export const green = finish(0x40554a);
export const bronze = finish(0x98613b);
const oxide = finish(0x713824);
const chalk = '#e4caa1';

export function stamp(pb: PieceBuilder, text: string, width: number, x: number, y: number, z: number) {
  if (typeof document === 'undefined') return;
  const ratio = Math.max(3, text.length * 0.72);
  const mat = stencilDecal([{ text, size: 1.01, y: 0.86 }], 1024, Math.round(1024 / ratio), chalk, text);
  pb.add(new THREE.PlaneGeometry(width, width / ratio), mat, at(x, y, z, 0, Math.PI));
}

// Parallel supply, return and cable ladder. The lower channel bridges the
// pipes, leaving the centre of each lighting bay open for the shadow cone.
const trunk = piece('containment_services', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const y = numParam(p, 'height', 3.6) - 0.21;
  const span = numParam(p, 'length', 7.5);
  const end = span / 2;
  const n = Math.ceil(span / 2);
  const spacing = span / n;
  for (const [z, radius, mat] of [[-0.32, 0.052, oxide], [-0.07, 0.106, m.steelBrushed], [0.105, 0.031, bronze]] as const) {
    rod(-end, y, z, end, y, z, radius, mat);
    for (let i = 0; i < n; i++) {
      const x = spacing * (i + 0.5) - end;
      rod(x - 0.036, y, z, x + 0.036, y, z, radius + 0.017, m.steelDark);
      rod(x + 0.04, y, z, x + 0.059, y, z, radius + 0.011, m.steelBrushed);
    }
  }
  for (let i = 0; i < n; i++) {
    const x = spacing * (i + 0.5) - end;
    box(m.steel, 0.074, 0.04, 0.96, x, y - 0.145, 0.023);
    for (const z of [-0.42, 0.48]) {
      rod(x, y - 0.19, z, x, y + 0.21, z, 0.012);
      box(m.steelBrushed, 0.052, 0.021, 0.046, x, y - 0.176, z);
    }
  }
  for (const z of [0.193, 0.449]) box(m.steelDark, span, 0.087, 0.02, 0, y - 0.055, z);
  for (let x = 0.05 - end; x < end; x += 0.14) box(m.steel, 0.051, 0.02, 0.25, x, y - 0.087, 0.32);
  for (const z of [0.23, 0.29, 0.35]) rod(-end, y - 0.05, z, end, y - 0.05, z, 0.023, m.rubber);
});

// A shallow angle frame stands on each wall break. At a door the feet
// start outside the moving leaf, with the first brace above the lintel.
const rib = piece('containment_rib', (pb, m, p) => {
  const { box, bolt } = fittings(pb, m);
  const h = numParam(p, 'height', 3.6);
  const span = numParam(p, 'span', 3.5);
  for (const s of [-1, 1]) {
    const x = s * (span / 2 - 0.08);
    box(m.steelDark, 0.156, h, 0.16, x, h / 2, 0);
    box(green, 0.17, h, 0.126, x, h / 2, 0);
    box(m.steelBrushed, 0.015, h, 0.173, x - s * 0.062, h / 2, 0);
    for (const y of [0.16, 2.34, h - 0.34]) {
      box(green, 0.178, 0.18, 0.193, x, y, 0);
      for (const face of [-1, 1]) for (const dx of [-0.05, 0.05]) bolt(x + dx, y, face * 0.097);
    }
    box(green, 0.16, 0.89, 0.13, x - s * 0.31, h - 0.42, 0, -s * Math.PI / 4);
  }
  box(m.steelDark, span - 0.32, 0.16, 0.16, 0, h - 0.1, 0);
  box(green, span - 0.32, 0.05, 0.19, 0, h - 0.19, 0);
});

const lintel = piece('containment_lintel', (pb, m, p) => {
  const { box, bolt } = fittings(pb, m);
  const text = strParam(p, 'label', 'B-47');
  const wide = boolParam(p, 'wide', false);
  const y = wide ? 4.03 : 2.932;
  const w = wide ? 7.92 : 2.64;
  const h = wide ? 2.6 : 0.58;
  // Carry the head back to the solid wall behind the rounded panes.
  // On the smaller door plates the reveal ends at the existing jamb.
  const depth = wide ? 0.44 : 0.18;
  box(m.steel, w - 0.045, h - 0.048, depth, 0, y, depth / 2);
  box(m.steelDark, w, h, 0.107, 0, y, 0);
  for (const s of [-1, 1]) {
    box(green, w, 0.089, 0.132, 0, y + s * (h / 2 - 0.04), 0);
    box(m.steelBrushed, w, 0.012, 0.14, 0, y + s * (h / 2 - 0.079), 0);
    for (let i = -3; i <= 3; i++) bolt(i * (w / 2 - 0.05) / 3, y + s * (h / 2 - 0.04), -0.068);
    if (wide) {
      for (const x of [1.99, 3.91]) {
        box(m.rubber, 0.011, h - 0.19, 0.013, s * x, y, -0.05);
        for (const dy of [-1.06, 0, 1.06]) bolt(s * (x - 0.05), y + dy, -0.058);
      }
    }
  }
  stamp(pb, text, wide ? 3.78 : text.length > 4 ? 2.4 : 1.17, 0, y, -0.061);
});

// A polished circuit of overlapping scratches at different radii. Cut
// gaps in the marks so that the arc reads as wear, even in the torch.
const circuit = piece('containment_circuit', (pb, m, p, rng) => {
  const size = numParam(p, 'size', 7);
  const width = numParam(p, 'width', size);
  const { box } = fittings(pb, m);
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.41);
    const z = size / 2 - (s > 0 ? 0.93 : 0.3);
    box(m.rubber, 0.49, 0.004, 0.42, x, 0.002, z);
    box(m.steelScratched, 0.474, 0.005, 0.406, x, 0.005, z);
    for (const dx of [-0.205, 0.205]) for (const dz of [-0.17, 0.17]) {
      pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.005, 6), m.steelDark, at(x + dx, 0.009, z + dz));
    }
  }
  if (typeof document === 'undefined') return;
  const scuffs = paintedDecal((ctx, w) => {
    ctx.translate(w / 2, w / 2);
    for (let i = 0; i < 580; i++) {
      const a = rng.range(0, Math.PI * 2);
      const radius = w * rng.range(0.32, 0.397);
      ctx.strokeStyle = i % 3 ? '#d1c4b3' : '#0c1114';
      ctx.lineWidth = rng.range(0.4, i < 50 ? 14 : 2.35);
      ctx.globalAlpha = rng.range(0.025, i < 50 ? 0.052 : 0.19);
      ctx.beginPath();
      ctx.ellipse(rng.range(-10, 10), 0, radius, radius * 0.97, 0, a, a + rng.range(0.03, 0.68));
      ctx.stroke();
    }
  }, 1536, 1536, 'circuit-' + size, false);
  scuffs.roughness = 0.25;
  pb.add(new THREE.PlaneGeometry(width, size), scuffs, at(0, 0.004, 0, -Math.PI / 2));
});

const drain = piece('containment_drain', (pb, m, p) => {
  const { box } = fittings(pb, m);
  const length = numParam(p, 'length', 3.25);
  box(m.rubber, 0.22, 0.004, length, 0, 0.002, 0);
  for (const x of [-0.113, 0.113]) box(m.steelBrushed, 0.019, 0.008, length, x, 0.004, 0);
  for (let z = 0.023 - length / 2; z < length / 2; z += 0.048) box(m.steel, 0.21, 0.006, 0.021, 0, 0.005, z);
});

export const structure = [trunk, rib, lintel, circuit, drain];
