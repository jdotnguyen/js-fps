import * as THREE from 'three';
import type { PieceBuilder } from './types.ts';

// Rings run from the outside in. Depth is towards the viewer in wall space,
// upwards in floor space. Adjacent finishes meet at a mitre without overlays.
type Point = [number, number, number];
type Step = [inset: number, depth: number, material: THREE.Material];

export function finish(color: number, roughness: number, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

export const gasket = finish(0x181e20, 0.8);
export const nickel = finish(0xabaa99, 0.35, 0.65);
export const brass = finish(0xb28a55, 0.35, 0.72);

/** Batch the visible faces by finish before the kit applies world UVs and AO.
 * No back faces needed: every profile is set into a continuous substrate. */
export class SurfaceProfile {
  private readonly faces = new Map<THREE.Material, number[]>();

  private quad(mat: THREE.Material, a: Point, b: Point, c: Point, d: Point): void {
    let xyz = this.faces.get(mat);
    if (!xyz) this.faces.set(mat, xyz = []);
    xyz.push(...a, ...b, ...c, ...a, ...c, ...d);
  }

  panel(x: number, y: number, w: number, h: number, base: number, steps: Step[], face?: THREE.Material): void {
    const corners = (inset: number, z: number): Point[] => {
      const u = w / 2 - inset, v = h / 2 - inset;
      return [[x - u, y - v, z], [x + u, y - v, z], [x + u, y + v, z], [x - u, y + v, z]];
    };
    let outer = corners(0, base);
    for (const [inset, depth, material] of steps) {
      const inner = corners(inset, depth);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        this.quad(material, outer[i]!, outer[j]!, inner[j]!, inner[i]!);
      }
      outer = inner;
    }
    if (face) this.quad(face, outer[0]!, outer[1]!, outer[2]!, outer[3]!);
  }

  /** Recessed hex socket with a conical metal seat. */
  fastener(x: number, y: number, z: number, r: number, rim = nickel): void {
    const point = (i: number, radius: number, depth: number): Point =>
      [x + radius * Math.cos(i * Math.PI / 3), y + radius * Math.sin(i * Math.PI / 3), depth];
    for (let i = 0; i < 6; i++) {
      this.quad(rim, point(i, r, z), point(i + 1, r, z), point(i + 1, r * 0.43, z + 0.003), point(i, r * 0.43, z + 0.003));
    }
    for (const i of [0, 3]) {
      this.quad(gasket, point(i, r * 0.43, z + 0.003), point(i + 1, r * 0.43, z + 0.003),
        point(i + 2, r * 0.43, z + 0.003), point(i + 3, r * 0.43, z + 0.003));
    }
  }

  build(pb: PieceBuilder, frame: THREE.Matrix4): void {
    for (const [mat, xyz] of this.faces) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(xyz.length / 3 * 2), 2));
      geometry.computeVertexNormals();
      pb.add(geometry, mat, frame);
    }
  }
}
