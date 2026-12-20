import * as THREE from 'three';
import type { Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import { roundedOutline, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';
import { venetianBlind } from './venetianBlind.ts';
import { alloy, brass, gasket } from './wallDisplay.ts';

const local = (f: THREE.Matrix4, ...args: Parameters<typeof at>) => f.clone().multiply(at(...args));

/** Fill the square corners behind a radiused opening, then step in to a rolled lip and rubber seal.
 * The origin is the centre of the clear opening on the face of the extrusion, facing +Z. */
export function glazingBead(b: PieceBuilder, f: THREE.Matrix4, w: number, h: number,
  radius: number, depth: number, finish: THREE.Material, edge: THREE.Material) {
  function ring(from: number, to: number, z: number, d: number, material: THREE.Material, bevel: number) {
    const shape = new THREE.Shape(), hole = new THREE.Path();
    roundedOutline(shape, w / 2 - from, h / 2 - from, from < 0 ? 0.012 : radius - from);
    roundedOutline(hole, w / 2 - to, h / 2 - to, radius - to);
    shape.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: d, curveSegments: 5, bevelEnabled: bevel > 0, bevelSegments: 1,
      bevelSize: bevel, bevelThickness: bevel,
    });
    b.add(g, material, local(f, 0, 0, z - d));
  }
  ring(-0.01, 0.018, 0, depth, finish, 0.004);
  ring(0.017, 0.03, -0.006, depth - 0.008, edge, 0.003);
  ring(0.029, 0.045, -0.016, depth - 0.016, gasket, 0);
}

export function frameBolt(b: PieceBuilder, f: THREE.Matrix4, metal: THREE.Material) {
  b.add(new THREE.CircleGeometry(0.0175, 12), gasket, f);
  b.add(new THREE.CylinderGeometry(0.011, 0.013, 0.007, 6), metal, local(f, 0, 0, 0.003, Math.PI / 2));
  b.add(new THREE.CircleGeometry(0.005, 6), gasket, local(f, 0, 0, 0.007));
}

/** Pressure windows retain the structural mullions, the pane and the exterior marker of the wall. */
export function pressureFrame(b: PieceBuilder, m: Materials, f: THREE.Matrix4,
  width: number, bottom: number, top: number, count: number, trim: THREE.Material) {
  const spacing = (width - 0.14) / (count - 1);
  const mid = (top + bottom) / 2, height = top - bottom;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * spacing;
    if (i < count - 1) {
      const centre = x + spacing / 2;
      glazingBead(b, local(f, centre, mid, 0.105), spacing - 0.14, height, 0.173, 0.142, trim, alloy);
      // A recessed drain channel and stainless wear strip along the sill.
      b.add(slab(spacing - 0.2, 0.006, 0.024), gasket, local(f, centre, bottom + 0.002, 0.128));
      for (let n = -2; n <= 2; n++) {
        b.add(new THREE.BoxGeometry(0.035, 0.005, 0.026), alloy, local(f, centre + n * 0.072, bottom + 0.006, 0.128));
      }
    }
    b.add(rounded(0.065, height - 0.045, 0.014, 0.006, 1), m.steelBrushed, local(f, x, mid, 0.143));
    for (const s of [-1, 1]) {
      b.add(slab(0.009, height - 0.055, 0.006), gasket, local(f, x + s * 0.043, mid, 0.14));
      for (const y of [0.073, height * 0.33]) frameBolt(b, local(f, x, mid + s * (height / 2 - y), 0.151), alloy);
    }
  }
  for (const y of [bottom - 0.064, top + 0.086]) {
    b.add(slab(width - 0.06, 0.021, 0.008), m.steelBrushed, local(f, 0, y, 0.211));
    b.add(slab(width - 0.06, 0.009, 0.009), gasket, local(f, 0, y - 0.016, 0.211));
    for (let i = 0; i < count; i++) {
      frameBolt(b, local(f, (i - (count - 1) / 2) * spacing, y, 0.216), alloy);
    }
  }
}

/** Both faces of a partition share the same pane. Optional short blinds sit behind it, clear
 * of the opening at eye height. The centre joint stays narrow on anti-glare partitions. */
export function partitionTrim(b: PieceBuilder, m: Materials, f: THREE.Matrix4,
  trim: THREE.Material, slim: boolean, blind: boolean) {
  const edge = blind ? brass : alloy;
  for (const side of [-1, 1]) {
    const face = local(f, 0, 0, -0.1 + side * 0.1, 0, side < 0 ? Math.PI : 0);
    glazingBead(b, local(face, 0, 1.445, 0.014), 3.8, 2.19, 0.194, 0.055, trim, edge);
    b.add(rounded(3.98, 0.045, 0.045, 0.008, 1), m.steelBrushed, local(face, 0, 0.324, 0.012));
    b.add(slab(3.97, 0.018, 0.014), gasket, local(face, 0, 0.287, 0.007));
    b.add(slab(3.97, 0.036, 0.014), trim, local(face, 0, 0.033, 0.007));
    for (const s of [-1, 1]) {
      b.add(slab(0.008, 0.24, 0.006), gasket, local(face, s * 0.982, 0.163, 0.002));
      const x = s * 1.95;
      b.add(rounded(0.063, 2.196, 0.021, 0.007, 1), m.steelBrushed, local(face, x, 1.445, 0.014));
      for (let j = -2; j <= 2; j++) frameBolt(b, local(face, x, 1.445 + j * 0.487, 0.026), edge);
      for (const y of [0.323, 2.592]) {
        for (const u of [0.38, 1.22, 1.79]) frameBolt(b, local(face, s * u, y, y < 1 ? 0.036 : 0.002), edge);
      }
    }
    if (slim) b.add(slab(0.01, 2.12, 0.004), m.steelBrushed, local(face, 0, 1.445, -0.083));
  }
  if (blind) venetianBlind(b, local(f, 0, 2.284, -0.16, 0, Math.PI), 3.704, 0.433, false);
}
