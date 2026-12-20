import * as THREE from 'three';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

export function displayFinish(color: number, roughness = 0.49, metalness = 0.25) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
}

export const alloy = displayFinish(0xc4c9bf, 0.39, 0.65);
export const brass = displayFinish(0xd3ac6d, 0.38, 0.62);
export const gasket = displayFinish(0x182628, 0.67, 0.07);
const prints = new Map<string, THREE.MeshStandardMaterial>();

/** Static opaque inserts participate in the room's depth pass and keep their own UVs. */
export function displayPrint(key: string, width: number, height: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, roughness = 0.69) {
  const cached = prints.get(key);
  if (cached) return cached;
  const m = new THREE.MeshStandardMaterial({ roughness });
  m.name = key;
  m.userData.keepUvs = true;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx, width, height);
      m.map = trackAnisotropy(new THREE.CanvasTexture(canvas));
      m.map.colorSpace = THREE.SRGBColorSpace;
    }
  }
  prints.set(key, m);
  return m;
}

/** A bezel outside the clear aperture. Z locates the insert, not the wall behind it. */
export function displayFrame(b: PieceBuilder, w: number, h: number, y: number, z: number,
  rim: number, finish: THREE.Material = alloy, edge: THREE.Material = gasket) {
  const rail = rim - 0.004;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 + rim / 2);
    const cy = y + side * (h / 2 + rim / 2);
    b.add(slab(w + 0.002, 0.004, 0.007), edge, at(0, y + side * (h / 2 + 0.002), z - 0.001));
    b.add(slab(0.004, h, 0.007), edge, at(side * (w / 2 + 0.002), y, z - 0.001));
    b.add(rounded(w + rim * 2, rail, 0.018, 0.004, 1), finish, at(0, cy + side * 0.002, z - 0.001));
    b.add(rounded(rail, h + 0.008, 0.018, 0.004, 1), finish, at(x + side * 0.002, y, z - 0.001));
    for (const s of [-1, 1]) {
      const sx = s * (w / 2 + rim * 0.53);
      b.add(new THREE.CylinderGeometry(rim * 0.238, rim * 0.265, 0.003, 10), edge, at(sx, cy, z - 0.011, Math.PI / 2));
      b.add(slab(rim * 0.31, 0.0015, 0.001), finish, at(sx, cy, z - 0.013, 0, 0, s * side * 0.56));
    }
  }
}

export function insert(b: PieceBuilder, w: number, h: number, y: number, z: number, mat: THREE.Material) {
  b.add(new THREE.PlaneGeometry(w, h), mat, at(0, y, z, 0, Math.PI));
}

/** Fit by reducing the font size, preserving the shapes of handwritten and printed letters. */
export function fitText(c: CanvasRenderingContext2D, text: string, width: number, max: number, font: string) {
  c.font = font.replace('$', String(max));
  const measured = c.measureText?.(text)?.width ?? 0;
  if (measured > width) c.font = font.replace('$', String(Math.floor(max * width / measured)));
}
