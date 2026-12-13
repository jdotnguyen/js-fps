import * as THREE from 'three';
import type { Rng } from '../../../../core/rng.ts';
import { trackAnisotropy } from '../../../../render/anisotropy.ts';
import { MergeBuilder } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { Lacquer } from './lacquer.ts';

export const half = Math.PI / 2;

export function paint(color: number, roughness = 0.49, metalness = 0.12) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

export function lamp(color: number, intensity: number) {
  const mat = new THREE.MeshStandardMaterial({ color: 0, emissive: color, emissiveIntensity: intensity });
  mat.userData.glow = true;
  return mat;
}

export const iron = paint(0x354644, 0.4, 0.4);
export const dark = paint(0x231f1a);
export const brass = paint(0xc28742, 0.28, 0.54);
export const copper = paint(0xa1532f, 0.34, 0.48);
export const nickel = paint(0xbaa990, 0.31, 0.51);
export const linen = paint(0xebd3aa, 0.79);
export const amber = lamp(0xff921f, 1.41);
export const parchment = lamp(0xffcb82, 0.84);

// Share the game's photo normal and roughness maps. Local finishes never recolour another room.
const variants = new WeakMap<THREE.MeshStandardMaterial, Map<number, THREE.MeshStandardMaterial>>();
export function coat(base: THREE.MeshStandardMaterial, color: number) {
  let cache = variants.get(base);
  if (!cache) variants.set(base, cache = new Map());
  let mat = cache.get(color);
  if (!mat) {
    mat = new Lacquer().copy(base);
    mat.color.setHex(color);
    mat.roughness *= 0.76;
    mat.metalness = 0.14;
    cache.set(color, mat);
  }
  return mat;
}

export function print(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.73 });
}

// Small groups of chips on folded lips, ears and drawer edges. The transform
// places a local +Z facing strip, so wear follows each actual metal edge.
export function wear(pb: PieceBuilder, rng: Rng, width: number, matrix: THREE.Matrix4, depth = 0.015) {
  const chips: number[] = [];
  for (let i = 0; i < width * 13; i++) {
    const u = rng.range(-width / 2 + 0.024, width / 2 - 0.024);
    const r = rng.range(0.004, 0.021);
    for (let j = 0; j < 6; j++) {
      const x = u + rng.range(-r, r);
      const y = rng.range(0, depth * 0.75);
      const w = rng.range(0.002, r);
      const h = rng.range(0.001, depth * 0.57);
      chips.push(x, y, 0, x + w, y + h * 0.2, 0, x + w * 0.35, y + h, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(chips, 3));
  // Chips share untextured metal with the drawer hardware. The merged
  // geometry still needs matching attributes for every triangle.
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(chips.length / 3 * 2), 2));
  geo.computeVertexNormals();
  pb.add(geo, rng.chance(0.6) ? brass : nickel, matrix);
}

// Flag-swapped pieces bypass the room merge. Batch those pieces separately
// while preserving their authored UVs and the identity of each lamp material.
export function batch(pb: PieceBuilder, name: string) {
  const merged = new MergeBuilder();
  for (const mesh of [...pb.object.children]) {
    if (!(mesh instanceof THREE.Mesh)) continue;
    mesh.updateMatrix();
    merged.add(mesh.geometry, mesh.material, mesh.matrix);
    mesh.removeFromParent();
  }
  pb.object.add(...merged.build(name).children.slice());
}
