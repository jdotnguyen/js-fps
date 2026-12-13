import * as THREE from 'three';
import { at } from './geom.ts';
import type { PieceBuilder } from './types.ts';

const TAU = 2 * Math.PI;
type Panel = (u: number, v: number) => THREE.Vector3;

/** A cut of fabric between two seams. Its trim uses the very same surface, including its folds. */
function sheet(panel: Panel, rows: number, cols: number) {
  const mesh = new THREE.PlaneGeometry(1, 1, cols, rows);
  const pos = mesh.getAttribute('position');
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const p = panel(i / rows, j / cols);
      pos.setXYZ(i * (cols + 1) + j, p.x, p.y, p.z);
    }
  }
  mesh.computeVertexNormals();
  return mesh;
}

function cloth(color: number) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide });
  mat.userData.flat = true;
  return mat;
}

/** A blue service coat dropped across the cast arm. Local +Z faces the path.
 * Drape from the seat up over the narrow rail and down the far side. The forearm
 * folds back on the seat while the other cuff hangs loose outside the casting. */
export function drapeJacket(b: PieceBuilder, arm: number): void {
  const shell = cloth(0x225391);
  const cuff = cloth(0x183657);
  const seam = cloth(0x101e32);
  const tape = cloth(0xbbaf87);
  const lining = cloth(0x060e19);
  const snap = new THREE.MeshStandardMaterial({ color: 0xc58249, metalness: 0.6, roughness: 0.45 });
  snap.userData.flat = true;
  const curve = (...points: [number, number, number][]) =>
    new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(arm + x, y, z)));
  const back = curve(
    [-0.324, 0.467, -0.01], [-0.24, 0.483, -0.015], [-0.14, 0.574, -0.012],
    [-0.074, 0.704, 0], [-0.024, 0.748, 0.012], [0.035, 0.746, 0.021],
    [0.076, 0.708, 0.022], [0.098, 0.53, 0.013], [0.113, 0.398, 0.022],
  );
  const surface = (u: number, v: number, lift = 0) => {
    const p = back.getPointAt(u);
    const tangent = back.getTangentAt(u);
    const a = v * TAU + 0.66 * Math.sin(4.8 * u) + 0.8 * u * v;
    const fold = 0.012 * Math.cos(3 * a) + 0.004 * Math.sin(6 * a - 5 * u) + 0.003 * Math.cos(9 * a + 2 * u);
    const height = lift + fold * (0.62 + 0.4 * Math.abs(2 * u - 1));
    p.x -= height * tangent.y + 0.017 * Math.sin(v * 3.7) * (1 - u);
    p.y += height * tangent.x + 0.009 * Math.cos(3.1 * v + 3.4 * u);
    p.z += (v - 0.5) * (0.37 - 0.077 * Math.sin(Math.PI * u)) + 0.008 * Math.sin(11 * u + v * 5);
    p.y = Math.max(0.46 + lift, p.y);
    return p;
  };
  b.add(sheet(surface, 24, 26), shell);
  const band = (u: number, end: number, mat: THREE.Material, lift = 0.003) =>
    b.add(sheet((t, v) => surface(u + (end - u) * t, v, lift), 3, 26), mat);
  band(0, 0.026, cuff);
  band(0.125, 0.184, tape);
  band(0.84, 0.895, tape);
  band(0.973, 1, cuff);
  for (const edge of [0, 0.965]) {
    b.add(sheet((u, v) => surface(u, edge + 0.035 * v, 0.004), 24, 1), seam);
  }
  // Buttoned patch pocket, angled flap, brass popper and narrow edge stitching.
  b.add(sheet((u, v) => surface(0.217 + u * 0.141, 0.086 + v * 0.36, 0.006), 6, 12), cuff);
  const flap: Panel = (u, v) => surface(0.313 + u * 0.057 + Math.abs(v - 0.5) * 0.043 * (1 - u), 0.073 + v * 0.391, 0.014);
  b.add(sheet(flap, 4, 12), shell);
  b.add(sheet((u, v) => flap(0.013 + 0.051 * u, v), 1, 12), seam);
  const snapAt = flap(0.28, 0.5);
  b.add(new THREE.SphereGeometry(0.008, 8, 5), snap, at(snapAt.x, snapAt.y, snapAt.z));

  for (const inside of [true, false]) {
    const path = inside
      ? curve([0.019, 0.764, 0.093], [-0.087, 0.751, 0.087], [-0.164, 0.621, 0.101],
        [-0.244, 0.518, 0.12], [-0.376, 0.493, 0.155], [-0.483, 0.493, 0.206])
      : curve([0.015, 0.756, -0.065], [0.105, 0.69, -0.054], [0.119, 0.49, -0.031], [0.108, 0.306, 0.005]);
    // Flattened sleeves with small gathers at the elbow. Keep the opening dark inside the cuff.
    const sleeve = (u: number, v: number, lift = 0) => {
      const p = path.getPointAt(u);
      const axis = path.getTangentAt(u);
      const angle = TAU * v;
      const ripples = 0.003 * Math.sin(u * 59 + 2 * Math.cos(angle)) + 0.002 * Math.sin(5 * angle - 8 * u);
      const r = Math.cos(angle) * (0.032 + lift + ripples);
      p.x -= r * axis.y;
      p.y += r * axis.x;
      p.z += Math.sin(angle) * (0.084 - 0.027 * u + ripples + lift);
      return p;
    };
    b.add(sheet(sleeve, 24, 12), shell);
    for (const [start, end, mat] of [[0.39, 0.49, tape], [0.84, 1, cuff], [0.855, 0.87, seam]] as const) {
      b.add(sheet((u, v) => sleeve(start + (end - start) * u, v, mat === seam ? 0.008 : 0.004), 4, 12), mat);
    }
    const centre = path.getPointAt(0.976);
    b.add(sheet((u, v) => sleeve(1, v, 0.004).lerp(centre, u), 1, 12), lining);
  }
}
