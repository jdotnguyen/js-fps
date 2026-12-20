import * as THREE from 'three';
import { at, cylinderBetween, rounded, type MergeBuilder } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';
import type { Materials } from '../../render/materials.ts';

type Parts = Pick<MergeBuilder, 'add'>;
const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function finish(color: number, roughness: number, metalness: number) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

const alloy = finish(0xb8b6a7, 0.4, 0.55);
const lining = finish(0x1e2829, 0.78, 0.15);
const band = finish(0xd09a50, 0.55, 0.27);

/** A bay is 4 m square. The deck skin keeps continuous world UVs and the existing solid above it.
 * Narrow suspended tees group the quarter-metre acoustic pattern into removable panels.
 * The service version has broader, folded steel seams. */
export function ceilingBay(b: PieceBuilder, h: number, skin: THREE.Material, trim: THREE.Material,
  acoustic: boolean) {
  b.add(slab(4, 0.12, 4), skin, at(0, h + 0.06, 0));
  const edge = acoustic ? alloy : trim;
  for (const x of [-1.99, -1, 0, 1, 1.99]) {
    const w = Math.abs(x) > 1.9 ? 0.018 : 0.028;
    b.add(slab(w, 0.014, 4), trim, at(x, h - 0.007, 0));
    b.add(slab(w - 0.006, 0.005, 4), edge, at(x, h - 0.016, 0));
  }
  const step = acoustic ? 0.5 : 1;
  for (let z = -2 + step; z < 2; z += step) {
    if (Math.abs(z) === 1) continue;
    b.add(slab(4, 0.009, 0.021), trim, at(0, h - 0.0045, z));
    b.add(slab(4, 0.004, 0.013), edge, at(0, h - 0.011, z));
  }

  // Pressed channels. Bolt plates break the run at the splice without crossing the cell edge.
  for (const z of [-1, 1]) {
    b.add(rounded(4, 0.188, 0.2, 0.012, 1), trim, at(0, h - 0.094, z));
    b.add(slab(4, 0.012, 0.218), trim, at(0, h - 0.194, z));
    for (const s of [-1, 1]) {
      b.add(slab(4, 0.011, 0.009), edge, at(0, h - 0.18, z + s * 0.102));
      b.add(slab(4, 0.012, 0.01), trim, at(0, h - 0.028, z + s * 0.102));
      const x = s * 0.5;
      b.add(slab(0.154, 0.011, 0.22), trim, at(x, h - 0.205, z));
      for (const side of [-1, 1]) {
        b.add(slab(0.11, 0.171, 0.009), trim, at(x, h - 0.109, z + side * 0.108));
        b.add(new THREE.CylinderGeometry(0.016, 0.013, 0.009, 6), alloy, at(x, h - 0.214, z + side * 0.074));
      }
    }
  }
  // Two perforated returns over dark inserts in the office tile atlas. Keep the fixture lane clear.
  if (acoustic) for (const x of [-1.125, 0.875]) {
    const z = 0.125;
    b.add(slab(0.232, 0.008, 0.232), lining, at(x, h - 0.006, z));
    for (const sign of [-1, 1]) {
      b.add(slab(0.012, 0.012, 0.236), trim, at(x + sign * 0.112, h - 0.012, z));
      b.add(slab(0.212, 0.012, 0.012), trim, at(x, h - 0.012, z + sign * 0.112));
    }
    for (let i = -4; i <= 4; i++) b.add(slab(0.212, 0.005, 0.014), trim, at(x, h - 0.015, z + i * 0.023, 0.35));
  }
}

/** Split union centred on its seam. The local Y axis follows the pipe tangent, including on elbows.
 * Outer bolt circle fits inside the original 1.35-radius flange. */
export function pipeUnion(b: Parts, centre: THREE.Vector3, tangent: THREE.Vector3, r: number,
  trim: THREE.Material, metal: THREE.Material = alloy, dark: THREE.Material = lining) {
  const frame = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), tangent.clone().normalize()),
  ).setPosition(centre);
  const place = (x: number, y: number, z: number) => frame.clone().multiply(at(r * x, r * y, r * z));
  const segments = r >= 0.09 ? 20 : 14;
  b.add(new THREE.CylinderGeometry(r * 1.306, r * 1.306, r * 0.098, segments, 1, true), dark, frame);
  for (const s of [-1, 1]) {
    const half = frame.clone().multiply(at(0, 0, 0, s > 0 ? 0 : PI));
    const flange = lathe([[0.985, 0.04], [1.31, 0.04], [1.35, 0.068], [1.35, 0.159],
      [1.31, 0.194], [1.088, 0.194], [1.062, 0.32], [0.985, 0.35]], segments);
    b.add(flange.scale(r, r, r), trim, half);
    b.add(new THREE.CylinderGeometry(r * 1.023, r * 1.023, r * 0.048, segments, 1, true), metal, place(0, s * 0.398, 0));
  }
  const count = r >= 0.09 ? 8 : 6;
  for (let i = 0; i < count; i++) {
    const a = (i + 0.5) * 2 * PI / count;
    b.add(new THREE.CylinderGeometry(r * 0.094, r * 0.094, r * 0.54, 6), metal,
      place(1.184 * Math.sin(a), 0, 1.184 * Math.cos(a)));
  }
}

/** Riveted suspension shoe and twin collars. The fixing follows the ceiling rather than the pipe's roll. */
export function hanger(b: Parts, p: THREE.Vector3, top: number, r: number, trim: THREE.Material) {
  const start = p.y + r;
  if (top <= start + 0.02) return;
  b.add(cylinderBetween(V(p.x, top, p.z), V(p.x, start, p.z), 0.011, 8), trim);
  b.add(slab(0.112, 0.021, 0.086), trim, at(p.x, top - 0.011, p.z));
  for (const y of [start + 0.016, top - 0.027]) {
    b.add(new THREE.CylinderGeometry(0.023, 0.022, 0.018, 6), alloy, at(p.x, y, p.z));
  }
}

/** Enamel identification bands sit proud of the barrel, clear of the coupling. */
export function pipeBands(b: Parts, p: THREE.Vector3, tangent: THREE.Vector3, r: number, paint: THREE.Material = band) {
  const frame = new THREE.Matrix4().makeRotationFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), tangent.clone().normalize()),
  ).setPosition(p);
  for (const [shift, width] of [[0, 0.46], [0.47, 0.12]] as const) {
    b.add(new THREE.CylinderGeometry(r * 1.016, r * 1.016, r * width, 22, 1, true), paint,
      frame.clone().multiply(at(0, r * shift, 0)));
  }
}

/** Slim compression fitting used on the smaller surface conduits. */
export function conduitFerrule(b: Parts, f: THREE.Matrix4, radius: number, trim: THREE.Material, dark: THREE.Material) {
  b.add(new THREE.CylinderGeometry(radius * 1.16, radius * 1.16, radius * 2.7, 12), dark, f);
  for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(radius * 1.32, radius * 1.32, radius * 0.78, 8), trim,
    f.clone().multiply(at(0, radius * s * 0.8, 0)));
}

/** Handwheel with a square drive, packing gland and locknut. */
export function wheelFittings(b: PieceBuilder, m: Materials, x: number, y: number, z: number) {
  b.add(lathe([[0, -0.024], [0.034, -0.024], [0.041, -0.014], [0.041, 0.014],
    [0.033, 0.022], [0.025, 0.023]], 16), m.steel, at(x, y, z));
  b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 6), alloy, at(x, y - 0.03, z));
  b.add(slab(0.017, 0.009, 0.017), lining, at(x, y - 0.043, z));
  b.add(new THREE.CylinderGeometry(0.052, 0.032, 0.072, 12), m.steel, at(x, y + 0.152, z));
  b.add(new THREE.CylinderGeometry(0.051, 0.051, 0.019, 8), alloy, at(x, y + 0.118, z));
}
