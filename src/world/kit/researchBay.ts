import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, boxUv, cylinderBetween } from './geom.ts';
import { PieceBuilder, type PieceDef, type PieceParams } from './types.ts';

const half = Math.PI / 2;

export function fittings(pb: PieceBuilder, m: Materials) {
  function box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, angle = 0) {
    pb.add(boxUv(w, h, d), mat, at(x, y, z, 0, 0, angle));
  }
  function bolt(x: number, y: number, z: number) {
    pb.add(new THREE.CylinderGeometry(0.018, 0.021, 0.016, 6), m.steelBrushed, at(x, y, z, half));
  }
  function rod(x: number, y: number, z: number, u: number, v: number, w: number, r: number, mat = m.steel) {
    pb.add(cylinderBetween(new THREE.Vector3(x, y, z), new THREE.Vector3(u, v, w), r, 12), mat);
  }
  return { box, bolt, rod };
}

type Draw = (pb: PieceBuilder, m: Materials, p: PieceParams, rng: Rng) => void;
export function piece(id: string, draw: Draw): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(p, rng, m) {
    const pb = new PieceBuilder();
    draw(pb, m, p, rng);
    return pb.build();
  } };
}
