import type { Vector3 } from 'three';

/** Velocity change per unit mass. Rigid bodies get gravity from the engine,
 * free particles integrate it below. A ratio of one is neutral when submerged. */
export function applyWaterForces(
  v: Vector3, current: Vector3, depth: number, dt: number, radius: number, buoyancy: number, drag: number,
): void {
  const wet = Math.max(0, Math.min(1, (depth + radius) / (2 * radius)));
  v.lerp(current, -Math.expm1(-drag * wet * dt));
  v.y += buoyancy * wet * 9.81 * dt;
}

/** One fixed step for small loose objects carried by a current. Velocity relative
 * to the water decays exponentially. Displaced volume ramps across the object
 * diameter, so buoyant pieces settle with part of their mass above the surface. */
export function stepWaterMotion(
  p: Vector3, v: Vector3, current: Vector3, level: number, dt: number,
  radius: number, buoyancy: number, drag: number,
): void {
  applyWaterForces(v, current, level - p.y, dt, radius, buoyancy, drag);
  v.y -= 9.81 * dt;
  p.addScaledVector(v, dt);
}
