import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { at, rounded } from '../../geom.ts';
import { slab } from '../../shapes.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { StationMetal } from './patina.ts';

function lens(color: number, intensity: number) {
  const mat = new THREE.MeshStandardMaterial({ emissive: color, emissiveIntensity: intensity, color: 0 });
  mat.userData.glow = true;
  return mat;
}

// The terminal is on reserve power during Jay's return. The pilot lights and the
// phosphor letters remain legible without taking over any scripted light slots.
export function finishes() {
  const finish = (color: number, bounce: number, roughness = 0.46, metalness = 0.31) =>
    new StationMetal({ color, emissive: color, emissiveIntensity: bounce, roughness, metalness });
  const enamel = finish(0x205c59, 0.46);
  const ivory = finish(0xddd3bb, 0.31);
  const brass = finish(0xc18e57, 0.52, 0.32, 0.63);
  const yellow = finish(0xf5a53d, 0.49);
  const iron = finish(0x596471, 0.41, 0.49, 0.56);
  const bronze = finish(0x6a503c, 0.56, 0.36, 0.52);
  const hide = finish(0x98572e, 0.58, 0.58, 0.06);
  const amber = lens(0xffbb72, 0.72);
  const tube = lens(0xffebc6, 0.92);
  const skylight = lens(0x99d1ed, 0.16);
  return { enamel, ivory, brass, yellow, amber, tube, iron, bronze, hide, skylight };
}

// Keep the same material identities across pieces for the room merge.
const byPalette = new WeakMap<Materials, ReturnType<typeof finishes>>();

export function fittings(pb: PieceBuilder, m: Materials) {
  let palette = byPalette.get(m);
  if (!palette) {
    palette = finishes();
    byPalette.set(m, palette);
  }
  const { brass, amber, bronze } = palette;
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) =>
    pb.add(r ? rounded(w, h, d, r, 1) : slab(w, h, d), mat, at(x, y, z));
  function cage(x: number, y: number, z: number, yaw = 0) {
    const frame = at(x, y, z, 0, yaw);
    const fit = (g: THREE.BufferGeometry, mat: THREE.Material, dx: number, dy: number, dz: number) =>
      pb.add(g, mat, frame.clone().multiply(at(dx, dy, dz)));
    fit(rounded(0.24, 0.48, 0.1, 0.038, 1), bronze, 0, 0, 0);
    fit(rounded(0.165, 0.32, 0.165, 0.074, 2), amber, 0, 0, -0.137);
    for (const dy of [-0.18, 0.18]) fit(new THREE.CylinderGeometry(0.116, 0.112, 0.063, 12), brass, 0, dy, -0.137);
    for (const dy of [-0.12, 0, 0.12]) fit(new THREE.CylinderGeometry(0.113, 0.113, 0.012, 12, 1, true), bronze, 0, dy, -0.137);
    for (const dx of [-0.08, -0.033, 0.033, 0.08]) fit(slab(0.011, 0.354, 0.011), bronze, dx, 0, -0.137 - Math.sqrt(0.012 - dx * dx));
  }
  return { box, cage, ...palette };
}

export function prop(id: string, build: (pb: PieceBuilder, m: Materials) => void): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    build(pb, m);
    return pb.build();
  } };
}

// A sign face only. Its metal surround, fittings, lamps and brackets are solid geometry.
export function face(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.49, emissive: 0xffedd8, emissiveIntensity: 0.64 });
  if (typeof document === 'undefined') return mat;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(2048, Math.ceil(w * 512));
  canvas.height = Math.round(canvas.width * h / w);
  draw(canvas.getContext('2d')!, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  mat.map = mat.emissiveMap = map;
  return mat;
}

export function sign(id: string, label: string, w: number, h: number): PieceDef {
  return prop(id, (pb, m) => {
    const { box, brass, tube } = fittings(pb, m);
    box(m.steelDark, 0, 0, -0.045, w + 0.14, h + 0.14, 0.11, 0.045);
    box(brass, 0, 0, -0.098, w + 0.065, h + 0.065, 0.035, 0.015);
    const mat = face(w, h, (c, width, height) => {
      c.fillStyle = '#133332';
      c.fillRect(0, 0, width, height);
      c.fillStyle = '#d8b889';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold ' + Math.round(height * 0.79) + 'px Arial';
      c.fillText(label, width / 2, height * 0.535, width * 0.89);
      // Scuffs collect along the bottom edge where the enamel meets the channel.
      for (let i = 1; i < width; i++) {
        c.fillStyle = i % 3 ? '#26160848' : '#eeca8728';
        c.fillRect(i, height * (1 - Math.pow(Math.sin(i * 45), 48)), 1 + i % 4, 1 + i % 6);
      }
    });
    pb.add(new THREE.PlaneGeometry(w, h), mat, at(0, 0, -0.121, 0, Math.PI));
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) pb.add(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 6), brass,
        at(s * (w / 2 - 0.05), t * (h / 2 - 0.05), -0.128, Math.PI / 2));
      box(m.steelDark, s * w * 0.22, h / 2 + 0.09, -0.14, 0.06, 0.07, 0.3);
    }
    box(brass, 0, h / 2 + 0.11, -0.27, w * 0.6, 0.065, 0.18, 0.018);
    box(tube, 0, h / 2 + 0.063, -0.27, w * 0.55, 0.04, 0.1, 0.018);
  });
}

// Wall face at z = 0. Keep the rail inside the wall-side capsule margin.
export const panelling = prop('ep02_station_wainscot', (pb, m) => {
  const { box, enamel, yellow, brass } = fittings(pb, m);
  box(enamel, 0, 0.73, -0.067, 3.94, 1.25, 0.054);
  box(m.steelBrushed, 0, 0.113, -0.085, 3.96, 0.215, 0.06);
  box(yellow, 0, 1.35, -0.093, 3.94, 0.062, 0.025);
  pb.add(new THREE.CylinderGeometry(0.031, 0.031, 3.86, 10), brass, at(0, 0.915, -0.193, 0, 0, Math.PI / 2));
  for (const x of [-1.86, 0, 1.86]) {
    box(m.steelDark, x, 0.915, -0.145, 0.067, 0.085, 0.13);
    box(brass, x, 0.75, -0.096, 0.016, 1.03, 0.018);
  }
});
