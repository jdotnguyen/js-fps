import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';

const finishes = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
export function satinDeck(source: THREE.MeshStandardMaterial) {
  let finish = finishes.get(source);
  if (!finish) {
    finish = source.clone();
    finish.roughness *= 0.44;
    finish.normalScale.multiplyScalar(1.08);
    finish.color.multiplyScalar(1.96);
    finish.emissive.setHex(0x1b1713);
    finishes.set(source, finish);
  }
  return finish;
}

// Two independent lengths break the regular four-metre wall and deck cadence.
// Broad wiped patches live in roughness, fine grit in albedo and relief.
function grain(seed: number, span: number) {
  const rng = new Rng(seed);
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const fields = [8, 32, 128].map(n => {
    const value = Array.from({ length: n * n }, () => rng.next());
    const at = (x: number, y: number) => value[(y % n) * n + x % n]!;
    return (x: number, y: number) => {
      const ix = Math.floor(x * n / size);
      const iy = Math.floor(y * n / size);
      const dx = x * n / size - ix;
      const dy = y * n / size - iy;
      const a = at(ix, iy) * (1 - dx) + at(ix + 1, iy) * dx;
      const b = at(ix, iy + 1) * (1 - dx) + at(ix + 1, iy + 1) * dx;
      return a * (1 - dy) + b * dy;
    };
  });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = fields[0]!(x, y) * 0.36 + fields[1]!(x, y) * 0.24 + fields[2]!(x, y) * 0.17 + rng.next() * 0.23;
      const i = (y * size + x) * 4;
      const col = Math.min(255, 140 + 145 * v);
      data[i] = col;
      data[i + 1] = col;
      data[i + 2] = col;
      data[i + 3] = 255;
    }
  }
  for (let i = 0; i < 960; i++) {
    const x = rng.int(0, size - 1);
    const y = rng.int(0, size - 1);
    const drift = rng.range(-0.24, 0.24);
    const length = rng.int(1, 14);
    for (let j = 0; j < length; j++) {
      const k = 4 * ((y + j) % size * size + (x + size + Math.round(j * drift)) % size);
      data[k] = data[k + 1] = data[k + 2] = rng.int(128, 234);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / span, 1 / span);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

let grit: THREE.DataTexture | undefined;
let wipe: THREE.DataTexture | undefined;
export function rolledSteel(mat: THREE.MeshStandardMaterial) {
  grit ??= grain(451, 1.37);
  wipe ??= grain(52, 7.29);
  mat.map = mat.bumpMap = grit;
  mat.bumpScale = 0.004;
  mat.roughnessMap = wipe;
}
