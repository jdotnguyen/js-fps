import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { lathe, plate } from './shapes.ts';
import type { PieceBuilder } from './types.ts';
import { patina } from './wornFinish.ts';

function finish(color: number, roughness: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

const walnut = finish(0x57301e, 0.48);
const brass = finish(0xc49959, 0.29, 0.68);
const enamel = finish(0x273536, 0.4, 0.47);
const glide = finish(0x19191a, 0.81);

type Veneer = 'honey' | 'walnut' | 'worn';
const tops = new Map<Veneer, THREE.MeshStandardMaterial>();

/** Lengthwise grain, with the fibres bending around the heart of the cut. */
export function veneer(kind: Veneer) {
  const existing = tops.get(kind);
  if (existing) return existing;
  const width = 768, height = 384;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const rng = new Rng('lounge-veneer');
  const fibres = Float32Array.from({ length: height * 3 }, () => rng.next() - 0.5);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / height;
      const wave = 0.008 * Math.sin(u * 9 + v * 6) + 0.003 * Math.sin(u * 23 + v * 8);
      const ring = Math.hypot((u - 0.38) * 0.52, v - 0.62 + wave);
      const cut = (v + wave) * 0.73 + ring * 0.27 + Math.sin(v * 71 + u * 8) * 0.0015;
      const line = Math.sin(cut * 173 + 1.3 * Math.sin(cut * 37));
      const fibre = fibres[Math.floor((cut + 0.1) * height * 2)]!;
      const grain = 11 * line + 17 * Math.sin(cut * 39) + 31 * fibre + 15 * (rng.next() - 0.5);
      // An incomplete water mark, left in the varnish on the older tables.
      const radius = Math.hypot((u - 0.386) * 1.1, (v - 0.208) * 0.55);
      const stain = kind === 'worn' ? Math.max(0, 1 - Math.abs(radius - 0.036) / 0.004) * (18 + 31 * rng.next()) : 0;
      const i = 4 * (y * width + x);
      pixels[i] = 176 + grain - stain;
      pixels[i + 1] = 108 + grain * 0.88 - stain;
      pixels[i + 2] = 61 + grain * 0.65 - stain;
      pixels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(new Uint8Array(pixels.buffer), width, height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const base = finish(kind === 'honey' ? 0xfff3cf : 0xd6cabf, 0.41);
  base.map = map;
  base.name = 'coffee-table-' + kind;
  const material = kind === 'worn' ? patina(base, 'wood') : base;
  tops.set(kind, material);
  return material;
}

/** The top stays at 44 cm for mugs, readable pages and the gallery book. */
export function coffeeTop(pb: Pick<MergeBuilder, 'add'>, w: number, d: number, kind: Veneer, radius = 0.061) {
  const top = plate(w - 0.016, d - 0.016, 0.031, radius - 0.008, 0.008);
  // Grain follows the tabletop through a room rotation. Wrap the edge in matching veneer.
  const p = top.getAttribute('position'), uv = top.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, 0.5 + p.getX(i) / w, 0.5 + (p.getY(i) + p.getZ(i) * 0.25) / (d + 0.008));
  }
  pb.add(top, veneer(kind), at(0, 0.4245, 0, -Math.PI / 2));
  pb.add(plate(w - 0.006, d - 0.006, 0.006, radius - 0.003, 0.001), brass, at(0, 0.408, 0, -Math.PI / 2));
  pb.add(plate(w - 0.022, d - 0.022, 0.022, radius - 0.011, 0.005), walnut, at(0, 0.395, 0, -Math.PI / 2));
}

/** Tapered legs, socket collars and an open magazine shelf supported on end rails. */
export function coffeeTable(pb: PieceBuilder, w: number, d: number, kind: Veneer) {
  // The lobby swaps the intact and burnt tables. Flagged props skip the room batch.
  const parts = new MergeBuilder();
  coffeeTop(parts, w, d, kind);
  const x = w / 2 - 0.081, z = d / 2 - 0.08;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = at(sx * x, 0, sz * z);
      parts.add(lathe([[0.016, 0.015], [0.024, 0.29], [0.028, 0.344], [0.028, 0.38]], 14), enamel, leg);
      parts.add(lathe([[0.016, 0.008], [0.019, 0.013], [0.019, 0.048], [0.016, 0.05]], 14), brass, leg);
      parts.add(lathe([[0.028, 0.344], [0.032, 0.347], [0.032, 0.379], [0.041, 0.382], [0.041, 0.389]], 14), brass, leg);
      parts.add(new THREE.CylinderGeometry(0.016, 0.017, 0.014, 12), glide, at(sx * x, 0.007, sz * z));
    }
    parts.add(rounded(w - 0.172, 0.043, 0.025, 0.006, 1), walnut, at(0, 0.365, sx * z));
    parts.add(rounded(0.026, 0.043, d - 0.16, 0.006, 1), walnut, at(sx * x, 0.365, 0));
    parts.add(rounded(0.034, 0.024, d - 0.15, 0.006, 1), enamel, at(sx * x, 0.126, 0));
  }
  const pitch = (d - 0.22) / 6;
  for (let i = 0; i < 6; i++) {
    const center = (i - 2.5) * pitch;
    parts.add(rounded(w - 0.144, 0.017, pitch - 0.011, 0.005, 1), walnut, at(0, 0.146, center));
    for (const sx of [-1, 1]) {
      parts.add(new THREE.CylinderGeometry(0.004, 0.004, 0.003, 8), brass, at(sx * x, 0.154, center));
    }
  }
  pb.object.add(...parts.build('coffee-table').children.slice());
  pb.solid(-w / 2, 0, -d / 2, w / 2, 0.44, d / 2, 'metal');
}
