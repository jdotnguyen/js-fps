import * as THREE from 'three';
import { planTip, type PropPose, type TipPlan } from '../ai/killTip.ts';

/**
 * A scene throwing, tipping or rolling a named prop (physical-interaction "A scene can throw, tip or roll a named prop";
 * openspec ep02-breach-hide-polish D4). With physical interaction on, the prop becomes a dynamic body with an impulse
 * away from `from`; with it off, it plays a scripted tumble to its authored resting pose (the prop's `after` pose). A
 * skipped scene or a load puts it at that pose at once, silently.
 */

export type PropTumble = 'tip' | 'roll';

interface V3 {
  x: number;
  y: number;
  z: number;
}

/**
 * The throw's tuning. `maxSpeed` (m/s) clamps every throw so a cart never flies through a wall or the length of the
 * spine (design D4 risk). A `tip` goes a little up and spins over the way it is thrown; a `roll` stays low and only turns.
 */
export const THROW = {
  maxSpeed: 12,
  tipUp: 0.22,
  rollUp: 0.04,
  /** rad/s about the horizontal axis across the throw, so a tipped prop goes over the way it is thrown. */
  tipSpin: 3.2,
  /** rad/s about the vertical: a thrown cart slews round a little. */
  yawSpin: 0.9,
  /** Scripted tumble lengths (s) with physics off. */
  tipSeconds: 1.1,
  rollSeconds: 1.6,
  /** Share of the prop's height above its centre that a tip's impulse is applied at. */
  tipAbove: 0.4,
  /** How far out (m) toward the fall the scripted tip rolls over its bottom edge. */
  tipEdge: 0.3,
} as const;

/** The player, for the overlap refusal: a column `PLAYER_RADIUS` m round, from the floor to the eye. */
export const PLAYER_RADIUS = 0.4;
const PLAYER_EYE = 1.7;

export interface ThrowImpulse {
  /** Linear impulse (N·s). */
  impulse: V3;
  /** Angular velocity (rad/s) it starts with. */
  spin: V3;
  /** Where the impulse is applied: above the centre for a tip, so the prop goes over its bottom edge. */
  at: V3;
}

/**
 * The impulse and spin that throw a prop of `mass` kg whose centre is `center` away from `from`, at `strength` m/s
 * (clamped to `THROW.maxSpeed`). A prop thrown from straight above its centre goes along +x.
 */
export function throwImpulse(center: V3, from: V3, mass: number, strength: number, tumble: PropTumble, height = 1): ThrowImpulse {
  const dir = new THREE.Vector3(center.x - from.x, 0, center.z - from.z);
  if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
  dir.normalize();
  const up = tumble === 'tip' ? THROW.tipUp : THROW.rollUp;
  const speed = THREE.MathUtils.clamp(strength, 0, THROW.maxSpeed);
  const j = dir.clone().multiplyScalar(Math.sqrt(1 - up * up)).setY(up).multiplyScalar(mass * speed);
  // About up x dir, the top goes over toward `dir`; the slew turns it the way it is thrown across.
  const over = new THREE.Vector3(0, 1, 0).cross(dir).multiplyScalar(tumble === 'tip' ? THROW.tipSpin * Math.min(1, speed / 2.5) : 0);
  const slew = (dir.x >= 0 ? 1 : -1) * THROW.yawSpin * Math.min(1, speed / 2.5);
  const lift = tumble === 'tip' ? THROW.tipAbove * height : 0;
  return { impulse: { x: j.x, y: j.y, z: j.z }, spin: { x: over.x, y: slew, z: over.z }, at: { x: center.x, y: center.y + lift, z: center.z } };
}

/** Whether the player standing with the eye at `eye` overlaps a prop's world bounds (D4: a scene never throws it then). */
export function overlapsPlayer(bounds: THREE.Box3, eye: V3): boolean {
  if (bounds.isEmpty()) return false;
  const feet = eye.y - PLAYER_EYE;
  if (eye.y < bounds.min.y || feet > bounds.max.y) return false;
  const dx = Math.max(bounds.min.x - eye.x, 0, eye.x - bounds.max.x);
  const dz = Math.max(bounds.min.z - eye.z, 0, eye.z - bounds.max.z);
  return dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS;
}

/** The scripted tumble with physics off: from where it stands to its resting pose, tipping over an edge or rolling. */
export function throwTrack(from: PropPose, rest: PropPose, tumble: PropTumble): TipPlan {
  return planTip(from, rest, tumble === 'tip' ? THROW.tipEdge : 0);
}

/** How long the scripted tumble takes, when the step gives no `s`. */
export function throwSeconds(tumble: PropTumble): number {
  return tumble === 'tip' ? THROW.tipSeconds : THROW.rollSeconds;
}
