import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { at, boxUv, cylinderBetween, rounded } from '../../geom.ts';

// A single linear wear field for the oil enamel, zinc and wood stain. Vary the cut
// on every part, including sibling panels. No image repeat is tied to the cell grid.
function makeGrain() {
  const n = 512;
  const rng = new Rng('ep02 freight mill');
  const data = new Uint8ClampedArray(n * n * 4);
  const values = new Float32Array(n * n);
  for (let block = 64; block >= 1; block /= 2) {
    const count = n / block;
    const noise = Float32Array.from({ length: count * count }, () => rng.range(-1, 1));
    const read = (x: number, y: number) => noise[(x % count) + (y % count) * count]!;
    for (let y = 0; y < n; y++) {
      const j = Math.floor(y / block), v = (y % block) / block;
      for (let x = 0; x < n; x++) {
        const i = Math.floor(x / block), u = (x % block) / block;
        const lower = read(i, j) * (1 - u) + read(i + 1, j) * u;
        const upper = read(i, j + 1) * (1 - u) + read(i + 1, j + 1) * u;
        const k = x + y * n;
        values[k] = values[k]! + (lower * (1 - v) + upper * v) * (block === 1 ? 29 : 22);
      }
    }
  }
  for (let k = 0; k < values.length; k++) {
    const q = values[k]!;
    const p = q < -68 ? 89 + q * 0.5 : 200 + q;
    data[4 * k] = p;
    data[4 * k + 1] = p - (q < -68 ? 17 : 0);
    data[4 * k + 2] = p - (q < -68 ? 26 : 0);
    data[4 * k + 3] = 255;
  }
  // Short tool cuts and small groups of flaked paint in high contrast.
  for (let i = 0; i < 440; i++) {
    const x = rng.int(0, 511), y = rng.int(0, 511), a = rng.range(0, Math.PI);
    const length = rng.chance(0.12) ? rng.int(14, 55) : rng.int(2, 9);
    for (let j = 0; j < length; j++) {
      if (rng.chance(0.18)) continue;
      const k = 4 * (((x + Math.round(j * Math.cos(a))) & 511) + n * ((y + Math.round(j * Math.sin(a))) & 511));
      data[k] = 74; data[k + 1] = 54; data[k + 2] = 41;
      if (k + 7 < data.length) data[k + 4] = data[k + 5] = data[k + 6] = 249;
    }
  }
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

const grain = typeof window === 'undefined' ? null : makeGrain();
export function finish(color: number, roughness: number, metalness: number) {
  const material = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: grain, roughnessMap: grain });
  material.userData.keepUvs = true;
  return material;
}
export const iron = finish(0x474849, 0.57, 0.55);
export const brass = finish(0xb78247, 0.45, 0.61);
export const zinc = finish(0xb6b3a8, 0.48, 0.66);
export const rim = finish(0x232624, 0.64, 0.28);
export const gold = finish(0xec9f2b, 0.59, 0.2);
export const ivory = finish(0xdbccb1, 0.61, 0.08);
export const sage = finish(0x668780, 0.57, 0.24);
export const green = finish(0x394f4a, 0.56, 0.32);
export const timber = finish(0xa77a4c, 0.88, 0);
export const copper = finish(0xae5935, 0.49, 0.56);
export const Q = Math.PI / 2;
export const V = THREE.Vector3;

type Builder = { add(g: THREE.BufferGeometry, m: THREE.Material, matrix?: THREE.Matrix4): THREE.Mesh | void };

export function cut(w: number, h: number, d: number, x: number, y: number, z: number, tile = 2.25) {
  const g = boxUv(w, h, d, tile);
  const uv = g.getAttribute('uv');
  const u = Math.sin(43 * x + 27 * y + 13 * z + h);
  const v = Math.cos(7 * x + 13 * y + 23 * z + w);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + u, uv.getY(i) + v);
  return g;
}

export function forge(pb: Builder, frame?: THREE.Matrix4) {
  const place = (matrix: THREE.Matrix4) => frame ? matrix.premultiply(frame) : matrix;
  const slab = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    pb.add(cut(w, h, d, x, y, z), m, place(at(x, y, z, rx, ry, rz)));
  const panel = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, radius = 0.012, rx = 0) =>
    pb.add(rounded(w, h, d, radius, 1), m, place(at(x, y, z, rx)));
  const bar = (m: THREE.Material, r: number, x: number, y: number, z: number, x2: number, y2: number, z2: number, sides = 8) =>
    pb.add(cylinderBetween(new V(x, y, z), new V(x2, y2, z2), r, sides), m, frame);
  const plate = (m: THREE.Material, w: number, h: number, x: number, y: number, z: number, ry = 0, rx = 0) =>
    pb.add(new THREE.PlaneGeometry(w, h), m, place(at(x, y, z, rx, ry)));
  return { slab, panel, bar, plate };
}

export function graphic(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, glow = 0) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  draw(c.getContext('2d')!);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.53, alphaTest: 0.45,
    ...(glow ? { emissive: 0xffffff, emissiveIntensity: glow, emissiveMap: map } : {}) });
}

export function stamp(text: string, width: number, bg = '#283f39', ink = '#f1e6c8', glow = 0) {
  const w = Math.round(128 * width);
  return graphic(w, 128, ctx => {
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, 128);
      ctx.lineWidth = 2;
      ctx.strokeStyle = ink;
      ctx.strokeRect(4, 4, w - 8, 120);
    }
    ctx.font = 'bold 90px Arial';
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, 97, w - 25);
    const rng = new Rng(text);
    for (let i = 0; i < width * 25; i++) ctx.clearRect(rng.next() * w, rng.next() * 128, rng.range(1, 4), rng.range(1, 2));
  }, glow);
}

// Open wire guard with a rolled lip and a separate opal lens.
export function cageLamp(pb: Builder, matrix: THREE.Matrix4, lens: THREE.Material, radius = 0.105) {
  const { bar } = forge(pb, matrix);
  const r = radius;
  pb.add(new THREE.CylinderGeometry(r * 1.25, r * 1.37, 0.058, 16), iron, matrix.clone().multiply(at(0, r, 0)));
  const bulb = new THREE.SphereGeometry(r * 0.83, 12, 8);
  bulb.scale(1, 1.19, 1);
  const glass = pb.add(bulb, lens, matrix);
  if (glass) glass.userData.dynamic = true;
  for (const dy of [-0.85, -0.2, 0.54]) {
    pb.add(new THREE.TorusGeometry(r, 0.008, 4, 16), iron, matrix.clone().multiply(at(0, dy * r, 0, Q)));
  }
  for (let n = 0; n < 8; n++) {
    const a = n * Math.PI / 4;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    bar(iron, 0.009, x, r, z, x, -r * 0.86, z, 5);
    bar(iron, 0.009, x, -r * 0.86, z, 0, -r * 1.19, 0, 5);
  }
}
