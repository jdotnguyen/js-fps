import type * as THREE from 'three';
import type { PieceBuilder } from './types.ts';
import { brass, finish, gasket, nickel, SurfaceProfile } from './surfaceProfile.ts';

const bronze = finish(0x78502e, 0.5, 0.55);

/** Recessed toe, replaceable kick plates and a rolled return. Also runs under glazing. */
export function baseboard(pb: PieceBuilder, frame: THREE.Matrix4, length: number, height: number, depth: number, metal: THREE.Material, timber = false): void {
  const p = new SurfaceProfile();
  const lip = timber ? brass : nickel;
  const count = Math.max(1, Math.round(length / 2));
  const span = length / count;
  p.panel(0, height / 2, length, height, 0, [[0, 0.009, gasket]], gasket);
  const bottom = 0.026, top = height - 0.036;
  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * span - length / 2;
    const y = (bottom + top) / 2;
    p.panel(x, y, span - 0.005, top - bottom, 0.009, [
      [0.003, depth - 0.013, metal], [0.009, depth - 0.008, metal],
    ], metal);
    for (const s of [-1, 1]) p.fastener(x + s * (span / 2 - 0.045), y, depth - 0.007, 0.012, lip);
  }
  p.panel(0, height - 0.016, length, 0.032, 0.009, [
    [0, depth - 0.005, metal], [0.005, depth, lip], [0.01, depth, metal],
  ], lip);
  p.panel(0, 0.016, length, 0.012, 0.009, [[0.002, depth - 0.006, metal]], metal);
  p.build(pb, frame);
}

/** Compression seal, rolled painted edge and captive fixings inside the decal envelope. */
export function wallPlate(p: SurfaceProfile, x: number, y: number, w: number, h: number, depth: number, paint: THREE.Material): void {
  p.panel(x, y, w, h, 0, [
    [0, depth - 0.019, gasket], [0.01, depth - 0.019, gasket],
    [0.017, depth - 0.007, paint], [0.026, depth, paint],
    [0.041, depth, paint], [0.048, depth - 0.005, paint],
  ], paint);
  if (w < 0.25) return;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    p.fastener(x + sx * (w / 2 - 0.076), y + sy * (h / 2 - 0.076), depth - 0.004, 0.012);
  }
}

/** The bumper occupies the horizontal joint between the first two courses. */
export function chairRail(p: SurfaceProfile, length: number, y: number, depth: number, metal: THREE.Material, warm: boolean): void {
  p.panel(0, y, length, 0.056, 0, [
    [0, depth - 0.014, gasket], [0.006, depth - 0.014, gasket],
    [0.013, depth, metal], [0.022, depth, metal],
  ], warm ? brass : nickel);
}

export function timberWall(pb: PieceBuilder, frame: THREE.Matrix4, top: number, wood: THREE.Material, stain: THREE.Material): void {
  baseboard(pb, frame, 4, 0.14, 0.04, stain, true);
  const p = new SurfaceProfile();
  const rail = Math.min(0.91, top * 0.45);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    for (const [lo, hi] of [[0.14, rail - 0.03], [rail + 0.03, top - 0.03]] as const) {
      p.panel(x, (lo + hi) / 2, 0.973, hi - lo, 0, [
        [0.006, 0.024, stain], [0.012, 0.03, wood], [0.052, 0.03, wood],
        [0.058, 0.026, bronze], [0.063, 0.026, brass], [0.072, 0.014, stain],
        [0.084, 0.014, stain], [0.104, 0.023, wood],
      ], wood);
    }
  }
  chairRail(p, 4, rail, 0.03, stain, true);
  chairRail(p, 4, top, 0.05, stain, true);
  p.build(pb, frame);
}
