import * as THREE from 'three';
import { at, rounded, type MergeBuilder } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
const local = (f: THREE.Matrix4, ...args: Parameters<typeof at>) => f.clone().multiply(at(...args));

/** The origin is the centre of the existing diffuser. +Y goes up into the ceiling.
 * The same cassette takes the level's 1200 mm lens, a short work light or a long inspection strip. */
export function lightTray(b: PieceBuilder, frame: THREE.Matrix4, width: number, depth: number,
  body: THREE.Material, edge: THREE.Material, gasket: THREE.Material, lens?: THREE.Material, drop = 0) {
  const place = (x: number, y: number, z: number) => local(frame, x, y, z);
  const w = width / 2, d = depth / 2;
  b.add(rounded(width + 0.126, 0.082, depth + 0.096, 0.019, 1), body, place(0, 0.058, 0));
  b.add(slab(width + 0.088, 0.02, depth + 0.066), gasket, place(0, 0.01, 0));
  // A low-mounted lamp needs a projecting lens so its light reads from across the room.
  if (lens) b.dynamic(b.add(rounded(width, 0.028 + drop, depth, 0.009, 1), lens, place(0, -drop / 2, 0)));
  for (const s of [-1, 1]) {
    b.add(slab(width + 0.084, 0.042, 0.025), body, place(0, 0.002, s * (d + 0.022)));
    b.add(slab(width + 0.08, 0.009, 0.024), edge, place(0, -0.021, s * (d + 0.019)));
    // Angled returns sit just inside the lens and catch its reflected light.
    b.add(slab(width, 0.038, 0.012), edge, local(frame, 0, -0.01, s * d, -s * 0.33));
    b.add(rounded(0.058, 0.066, depth + 0.082, 0.009, 1), body, place(s * (w + 0.023), 0.003, 0));
    for (const side of [-1, 1]) {
      const x = s * (w + 0.024), z = side * (d - 0.011);
      b.add(new THREE.CylinderGeometry(0.013, 0.011, 0.005, 8), edge, place(x, -0.032, z));
      b.add(slab(0.012, 0.002, 0.003), gasket, place(x, -0.035, z));
      b.add(slab(0.055, 0.044, 0.009), edge, place(s * w * 0.76, 0.012, side * (d + 0.048)));
    }
    for (let i = -1; i <= 1; i++) b.add(slab(0.028, 0.002, 0.006), gasket, place(s * (w + 0.024), -0.03, i * 0.016));
  }
  // A recessed egg-crate guard, open enough to keep the luminous face legible at grazing angles.
  const bays = Math.max(3, Math.round(width / 0.186));
  for (let i = 1; i < bays; i++) {
    const x = width * i / bays - w;
    b.add(slab(0.014, 0.035 + drop, depth + 0.024), body, place(x, -0.018 - drop / 2, 0));
    b.add(slab(0.018, 0.004, depth + 0.024), edge, place(x, -0.036 - drop, 0));
  }
  if (depth > 0.12) b.add(slab(width, 0.026, 0.012), body, place(0, -0.02, 0));
}

/** A suspended strip above interior glazing, with the cable routed inside one of the stays. */
export function inspectionStrip(b: PieceBuilder, frame: THREE.Matrix4, body: THREE.Material,
  trim: THREE.Material, dark: THREE.Material, lens: THREE.Material) {
  lightTray(b, frame, 1.4, 0.11, body, trim, dark, lens, 0.034);
  for (const s of [-1, 1]) {
    const x = s * 0.64;
    b.add(slab(0.039, 0.34, 0.049), body, local(frame, x, 0.26, 0));
    for (const y of [0.126, 0.424]) {
      b.add(rounded(0.081, 0.056, 0.071, 0.007, 1), body, local(frame, x, y, 0));
      b.add(slab(0.085, 0.009, 0.075), trim, local(frame, x, y - 0.017, 0));
      b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 8), trim, local(frame, x, y + 0.006, 0, PI / 2));
    }
    b.add(slab(1.43, 0.007, 0.005), trim, local(frame, 0, 0.065, s * 0.103));
  }
}

/** The shade is static. Its recessed lens shares a single switchable batch with the other lamps on the rail. */
export function railDownlight(b: PieceBuilder, bulbs: MergeBuilder, f: THREE.Matrix4,
  body: THREE.Material, trim: THREE.Material, lens: THREE.Material) {
  b.add(lathe([[0.119, 0.006], [0.123, 0.016], [0.119, 0.028], [0.081, 0.064],
    [0.074, 0.071], [0.074, 0.083], [0.056, 0.085], [0.056, 0.093], [0, 0.093]], 24), body, f);
  b.add(lathe([[0.096, 0.011], [0.105, -0.007], [0.122, -0.007], [0.125, 0], [0.124, 0.01],
    [0.119, 0.015]], 24), trim, f);
  b.add(new THREE.CylinderGeometry(0.077, 0.077, 0.006, 24), trim, local(f, 0, 0.074, 0));
  bulbs.add(new THREE.SphereGeometry(0.103, 24, 8, 0, PI * 2, PI / 2, PI / 2).scale(1, 0.18, 1), lens, f);
  for (const s of [-1, 1]) {
    b.add(slab(0.007, 0.008, 0.202), body, local(f, s * 0.042, -0.019, 0));
    for (const z of [-0.1, 0.1]) b.add(slab(0.007, 0.024, 0.008), body, local(f, s * 0.042, -0.01, z));
  }
}
