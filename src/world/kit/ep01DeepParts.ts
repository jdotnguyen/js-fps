import * as THREE from 'three';
import { stencilDecal } from '../../render/decals.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, cylinderBetween } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, type PieceDef, type PieceParams } from './types.ts';

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const sides = [-1, 1] as const;
export const half = Math.PI / 2;

export function paint(color: number, roughness = 0.5, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

export const yellow = paint(0xf3ac24);
export const oxide = paint(0xa23927);
export const enamel = paint(0x387670, 0.35);
export const ink = paint(0x182126);
export const brass = paint(0xc38c48, 0.35, 0.5);
export const ivory = paint(0xf5ebcb);
export const pilot = fixtureMaterial(0xffcc83, 1.7);
pilot.userData.glow = true;

// All wall fittings face local -Z. Small parts are merged with the room at load.
export class Fitting extends PieceBuilder {
  bar(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) {
    this.add(slab(w, h, d), mat, at(x, y, z, 0, 0, tilt));
  }

  rod(mat: THREE.Material, r: number, a: THREE.Vector3, b: THREE.Vector3, n = 10) {
    this.add(cylinderBetween(a, b, r, n), mat);
  }

  disc(mat: THREE.Material, r: number, d: number, x: number, y: number, z: number, n = 24) {
    this.add(new THREE.CylinderGeometry(r, r, d, n), mat, at(x, y, z, half));
  }

  stencil(label: string, w: number, h: number, x: number, y: number, z: number, color = '#f7edce') {
    const mat = stencilDecal([{ text: label, y: 0.85, size: 0.98 }], Math.round(384 * w / h), 384, color, label);
    this.add(new THREE.PlaneGeometry(w, h), mat, at(x, y, z, 0, Math.PI));
  }

  dial(x: number, y: number, z: number, r: number, angle: number) {
    this.disc(ink, r, 0.105, x, y, z);
    this.disc(ivory, r * 0.9, 0.02, x, y, z - 0.05);
    this.add(new THREE.TorusGeometry(0.935 * r, 0.056 * r, 6, 24), brass, at(x, y, z - 0.057));
    for (let i = -10; i <= 10; i++) {
      const a = 0.24 * i;
      this.bar(i > 6 ? oxide : ink, 0.044 * r, (i % 2 ? 0.08 : 0.2) * r, 0.006,
        x - Math.sin(a) * 0.72 * r, y + Math.cos(a) * 0.72 * r, z - 0.063, a);
    }
    this.bar(ink, r * 0.068, r * 0.96, 0.01, x - Math.sin(angle) * r * 0.26, y + Math.cos(angle) * r * 0.26, z - 0.071, angle);
    this.disc(brass, 0.1 * r, 0.015, x, y, z - 0.08, 10);
  }
}

export function fitting(id: string, build: (b: Fitting, m: Materials, p: PieceParams) => void): PieceDef {
  return {
    id, family: 'prop', footprint: [0, 0],
    generate(p, _rng, m) {
      const b = new Fitting();
      build(b, m, p);
      return b.build();
    },
  };
}
