/**
 * The "seen" test (openspec ep02-freight-followups D9): whether the player can see a body at a place, so a creature is
 * never shown, hidden or moved instantly in his view. Pure: `Level.playerView()` builds the view from the last frame's
 * camera, the level's live lights and the flashlight; tests build one by hand.
 */
import * as THREE from 'three';
import type { Aabb, ColliderQuery } from '../actors/motor.ts';
import { segmentHit, type P3 } from '../ai/nav.ts';

/** A live light: where it is, how far it reaches (m) and how bright it is now; a spot also has its aim and cone. */
export interface ViewLight {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly range: number;
  readonly intensity: number;
  /** A spot's unit aim and the cosine of its half-angle (the flashlight). */
  readonly dir?: { readonly x: number; readonly y: number; readonly z: number };
  readonly cosOuter?: number;
}

export interface PlayerView {
  /** The player's eye. */
  readonly eye: P3;
  /** The camera's frustum, from the last rendered frame. */
  readonly frustum: THREE.Frustum;
  readonly lights: readonly ViewLight[];
  /** True when solid level geometry stands between two points (see-through partitions do not). */
  blocked(a: P3, b: P3): boolean;
}

/** Inside this distance (m) the player makes a body out in any light, by its shape against the dark. */
export const SEEN_NEAR = 3.5;
/**
 * The least light (an inverse-square falloff of the light's intensity, windowed to its range) that shows a body. A
 * 15-intensity hall light reaches it about 11 m out, the flashlight about 20 m down its beam.
 */
export const LIT_MIN = 0.04;

/** How lit a point is: the sum over the lights that reach it (no shadows: a light behind a rack still counts). */
export function lightAt(lights: readonly ViewLight[], p: P3): number {
  let sum = 0;
  for (const l of lights) {
    if (l.intensity <= 0 || l.range <= 0) continue;
    const dx = p.x - l.x;
    const dy = p.y - l.y;
    const dz = p.z - l.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2);
    if (d >= l.range) continue;
    if (l.dir && l.cosOuter !== undefined && d > 1e-6) {
      const cos = (dx * l.dir.x + dy * l.dir.y + dz * l.dir.z) / d;
      if (cos < l.cosOuter) continue;
    }
    const w = 1 - (d / l.range) ** 4;
    sum += (l.intensity / Math.max(1, d2)) * w * w;
  }
  return sum;
}

/** The points of a body tested for a line of sight: its centre, head, feet and both sides across the view. */
function bodyPoints(eye: P3, c: P3, r: number): P3[] {
  const dx = c.x - eye.x;
  const dz = c.z - eye.z;
  const len = Math.hypot(dx, dz) || 1;
  const sx = (-dz / len) * r * 0.7;
  const sz = (dx / len) * r * 0.7;
  return [
    c,
    { x: c.x, y: c.y + r * 0.7, z: c.z },
    { x: c.x, y: c.y - r * 0.7, z: c.z },
    { x: c.x + sx, y: c.y, z: c.z + sz },
    { x: c.x - sx, y: c.y, z: c.z - sz },
  ];
}

const sphere = new THREE.Sphere();

/**
 * Is a body (a sphere about `centre`, `radius` m) seen by the player? All three must hold: it is on his screen, a line
 * from his eye reaches some part of it, and that part is lit by a light or his flashlight (or close enough to make out
 * unlit). No view (before the first frame): nothing is seen, so a load places freely.
 */
export function isSeenByPlayer(view: PlayerView | null, centre: P3, radius = 0): boolean {
  if (!view) return false;
  sphere.center.set(centre.x, centre.y, centre.z);
  sphere.radius = radius;
  if (!view.frustum.intersectsSphere(sphere)) return false;
  const near = Math.hypot(centre.x - view.eye.x, centre.y - view.eye.y, centre.z - view.eye.z) - radius <= SEEN_NEAR;
  for (const p of bodyPoints(view.eye, centre, radius)) {
    if (view.blocked(view.eye, p)) continue;
    if (near || lightAt(view.lights, p) >= LIT_MIN) return true;
  }
  return false;
}

/** A see-through partition (glass, a grille) carries an acoustic marker; it never blocks the view. */
const seeThrough = (b: Aabb): boolean => (b as { acoustic?: string }).acoustic !== undefined;

/** `PlayerView.blocked` over a collision world. */
export function sightBlocked(world: ColliderQuery, a: P3, b: P3): boolean {
  return segmentHit(world, a.x, a.y, a.z, b.x, b.y, b.z, seeThrough) !== null;
}
