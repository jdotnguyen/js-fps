import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, boxUv, cylinderBetween, rounded } from './geom.ts';
import { numParam, PieceBuilder, type PieceDef, type PieceParams, type Vec3 } from './types.ts';

export function paint(color: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness: metalness ? 0.35 : 0.65 });
  mat.userData['flat'] = true;
  return mat;
}

export function lens(color: number, intensity: number) {
  const mat = fixtureMaterial(color, intensity);
  mat.userData['glow'] = true;
  return mat;
}

export const slate = paint(0x253339);
export const enamel = paint(0xe0dfc9);
export const teal = paint(0x409987);
export const orange = paint(0xe86a26);
export const brass = paint(0xdbab59, 0.55);
export const warm = lens(0xffcb82, 1.95);
export const ice = lens(0xd2f7ff, 1.85);

function workshop(pb: PieceBuilder, m: Materials) {
  function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, roll = 0) {
    pb.add(boxUv(w, h, d), mat, at(x, y, z, 0, 0, roll));
  }
  function bar(mat: THREE.Material, r: number, a: Vec3, b: Vec3, n = 10) {
    pb.add(cylinderBetween(new THREE.Vector3(...a), new THREE.Vector3(...b), r, n), mat);
  }
  function disc(mat: THREE.Material, r: number, depth: number, x: number, y: number, z: number, n = 24) {
    pb.add(new THREE.CylinderGeometry(r, r, depth, n), mat, at(x, y, z, Math.PI / 2));
  }
  function dial(x: number, y: number, z: number, r: number, angle: number) {
    disc(m.steelBrushed, r, 0.072, x, y, z);
    disc(slate, r * 0.9, 0.014, x, y, z - 0.041);
    disc(enamel, r * 0.79, 0.009, x, y, z - 0.051);
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.43;
      box(i < -3 ? orange : slate, r * 0.034, r * 0.14, 0.005, x - Math.sin(a) * r * 0.65,
        y + Math.cos(a) * r * 0.65, z - 0.058, a);
    }
    box(slate, r * 0.07, r * 0.72, 0.008, x - Math.sin(angle) * r * 0.26, y + Math.cos(angle) * r * 0.26, z - 0.065, angle);
    disc(orange, r * 0.115, 0.015, x, y, z - 0.067, 10);
  }
  function hood(w: number, y: number, finish: THREE.Material, light: THREE.Material, depth = 0.72) {
    pb.add(rounded(w, 0.24, depth, 0.047, 1), finish, at(0, y, -depth / 2));
    box(slate, w - 0.08, 0.038, depth - 0.08, 0, y - 0.125, -depth / 2);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.12);
      box(m.steelBrushed, 0.06, 0.43, 0.09, x, y - 0.23, -0.04);
      bar(m.steelBrushed, 0.024, [x, y - 0.4, -0.05], [x, y - 0.11, -depth * 0.66]);
      bar(light, 0.028, [0.16 - w / 2, y - 0.155, -depth / 2 + s * 0.081],
        [w / 2 - 0.16, y - 0.155, -depth / 2 + s * 0.081]);
      for (let i = 0; i < 5; i++) box(slate, w * 0.18, 0.012, 0.014, s * w * 0.34,
        y + (i - 2) * 0.028, -depth);
    }
    box(light, w * 0.34, 0.033, 0.012, 0, y, -depth);
  }
  return { pb, m, box, bar, disc, dial, hood };
}

type Dressing = (tools: ReturnType<typeof workshop>, p: PieceParams, rng: Rng) => void;
export function detail(id: string, draw: Dressing): PieceDef {
  return {
    id, family: 'prop', footprint: [0, 0],
    generate(p, rng, m) {
      const pb = new PieceBuilder();
      draw(workshop(pb, m), p, rng);
      return pb.build();
    },
  };
}

export const washHood = detail('rounds_wash_hood', ({ hood, box, dial, m }, p) => {
  const wet = p['wet'] === true;
  const w = numParam(p, 'width', 3.1);
  hood(w, 2.54, wet ? orange : teal, wet ? warm : ice);
  box(m.steelBrushed, w - 0.16, 0.27, 0.36, 0, 2.773, -0.21);
  for (const x of [-0.27, 0, 0.27]) dial(x, 2.78, -0.426, 0.105, 0.5 + x * 4);
});
