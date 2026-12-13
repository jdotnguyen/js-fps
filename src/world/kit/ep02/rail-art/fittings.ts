import * as THREE from 'three';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { numParam, PieceBuilder, strParam, type PieceDef } from '../../types.ts';

export const half = Math.PI / 2;

export function enamel(color: number, metalness = 0.25, roughness = 0.37) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness });
  mat.userData.flat = true;
  return mat;
}

export function jewel(color: number) {
  const mat = fixtureMaterial(color, 0.76);
  mat.userData.glow = true;
  return mat;
}

export const bronze = enamel(0xc38751, 0.61, 0.29);
export const olive = enamel(0x4d5949);
export const ivory = enamel(0xe4d9be, 0);
export const safety = enamel(0xd69e32);
export const amber = jewel(0xffac44);

// Two-metre casts on a continuous damp-proof base. The rust and aggregate
// run in world coordinates across the seam, including on the short returns.
const wall: PieceDef = {
  id: 'wall_rail_cast', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { box, bolt } = fittings(pb, m);
    const h = numParam(p, 'height', 3.6);
    const base = m.concretePainted.clone();
    base.color.setHex(0x657252);
    box(m.steelDark, 4, h + 0.1, 0.19, 0, h / 2, -1.903);
    for (const s of [-1, 1]) {
      box(base, 1.994, 0.86, 0.066, s, 0.43, -1.783);
      box(m.concrete, 1.994, 1.54, 0.066, s, 1.63, -1.783);
      box(m.concretePainted, 1.994, h - 2.41, 0.066, s, (h + 2.41) / 2, -1.783);
      for (const x of [-0.83, 0.83]) for (const y of [0.08, 2.455]) bolt(s + x, y, -1.72);
    }
    box(m.steelBrushed, 4, 0.16, 0.034, 0, 0.08, -1.744);
    box(m.steelDark, 4, 0.1, 0.037, 0, 2.455, -1.744);
    box(m.steel, 4, 0.009, 0.052, 0, 2.41, -1.744);
    pb.solid(-2, 0, -2, 2, h, -1.75);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    return pb.build();
  },
};

// Back at z=0, writing faces local -Z. Give the enamelled letters a little
// reflected light so emergency illumination never erases the wayfinding.
export function print(width: number, height: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return olive;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * 740);
  canvas.height = Math.round(height * 740);
  const g = canvas.getContext('2d');
  if (!g) return olive;
  draw(g, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.79, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.065 });
  mat.userData.keepUvs = true;
  return mat;
}

const plaque = piece('rail_enamel_sign', (pb, m, p) => {
  const text = strParam(p, 'label', 'PERIMETER');
  const w = numParam(p, 'width', 1.2), h = numParam(p, 'height', 0.25);
  const { bolt } = fittings(pb, m);
  pb.add(rounded(w + 0.037, h + 0.037, 0.035, 0.016, 1), m.steelScratched, at(0, 0, -0.018));
  const face = print(w, h, (g, u, v) => {
    g.fillStyle = '#1d2924';
    g.fillRect(0, 0, u, v);
    g.textAlign = 'center';
    g.fillStyle = '#ffe5b9';
    g.font = 'bold ' + v * 0.77 + 'px Arial';
    g.fillText(text, u / 2, v * 0.78, u * 0.84);
  });
  pb.add(new THREE.PlaneGeometry(w, h), face, at(0, 0, -0.04, 0, Math.PI));
  for (const s of [-1, 1]) for (const t of [-1, 1]) bolt(s * (w / 2 - 0.03), t * (h / 2 - 0.03), -0.045);
});

// Suspended services parallel to the route. Keep the light axis free.
const services = piece('rail_overhead', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const span = numParam(p, 'length', 7.52);
  const side = numParam(p, 'side', 1);
  for (const [u, r, mat] of [[0.85, 0.039, bronze], [0.99, 0.056, m.steelDark], [1.24, 0.128, m.steelScratched], [1.5, 0.064, bronze]] as const) {
    const x = u * side;
    rod(x, 0, -span / 2, x, 0, span / 2, r, mat);
    for (let z = 0.48 - span / 2; z < span / 2; z += 1.56) {
      rod(x, 0, z - 0.042, x, 0, z + 0.042, r + 0.017, m.steel);
    }
  }
  for (let z = 0.48 - span / 2; z < span / 2; z += 1.56) {
    box(m.steelDark, 0.96, 0.05, 0.06, 1.18 * side, -0.149, z);
    for (const u of [0.73, 1.64]) rod(u * side, -0.17, z, u * side, 0.26, z, 0.014);
  }
  const centre = -0.76 * side;
  for (const s of [-1, 1]) {
    box(m.steelScratched, 0.035, 0.12, span, centre + s * 0.17, 0, 0);
    rod(centre + s * 0.057, 0, -span / 2, centre + s * 0.057, 0, span / 2, 0.048, s < 0 ? bronze : m.cable);
  }
  for (let z = 0.06 - span / 2; z < span / 2; z += 0.145) box(m.steel, 0.33, 0.022, 0.045, centre, -0.052, z);
  for (const x of [-1.2, -1.34]) rod(x * side, 0.06, -span / 2, x * side, 0.06, span / 2, 0.045, bronze);
});

export const fittingsPieces = [wall, services, plaque];
