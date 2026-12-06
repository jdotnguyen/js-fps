import * as THREE from 'three';
import type { HitResult } from './damage.ts';
import type { BodyHit } from './humanoid.ts';
import type { Aabb, ColliderQuery } from './motor.ts';
import { WALL_BOX_HEIGHT } from './bloodDecals.ts';

/**
 * Player hitscan (ADR-0005 "Firing and hits"): rays from the camera centre with spread, tested
 * against the level colliders and enemy hit capsules (ADR-0006). First hit wins; pellets resolve
 * independently. Damage rules follow the enemy-encounters spec. The viewmodel owns ammo and
 * animation and only emits `weapon:fired`; this turns that into hits.
 */

export interface WeaponHitSpec {
  damage: number;
  /** Damage per round or pellet to the shared head and chest kill pool. */
  coreDamage: number;
  pellets: number;
  /** Spread half-angle (radians) from the hip and fully aimed. */
  hip: number;
  aim: number;
  range: number;
  /** Damage falloff: full to `from`, down to `min` share at `to` metres. */
  falloff: { from: number; to: number; min: number } | null;
  /** Pellets on one body in one shot that knock it back (shotgun "high stagger power"). */
  staggerPellets: number;
}

export const WEAPON_HITS: Record<'pistol' | 'shotgun', WeaponHitSpec> = {
  pistol: { damage: 18, coreDamage: 18, pellets: 1, hip: 0.02, aim: 0.004, range: 60, falloff: null, staggerPellets: Infinity },
  shotgun: { damage: 9, coreDamage: 20, pellets: 8, hip: 0.075, aim: 0.055, range: 40, falloff: { from: 6, to: 12, min: 0.5 }, staggerPellets: 3 },
};

/** What the shots hit: the enemy director implements this. */
export interface ShotTargets {
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): BodyHit | null;
  applyHit(hit: BodyHit, amount: number, dir: THREE.Vector3, by: string, coreDamage?: number): HitResult | null;
}

/** How far behind a body the player shot a wall face still takes blood spray (m; spec blood-decals). */
export const SPRAY_REACH = 2;

/** A wall face behind a body hit that the hit's blood sprays onto (spec blood-decals, gore-wall-spray D5). */
export interface WallSpray {
  /** Where the pellet's line, continued past the body, meets the face. */
  point: THREE.Vector3;
  /** Unit normal of the face, toward the shooter (an axis: the colliders are axis-aligned boxes). */
  normal: THREE.Vector3;
  /** The pellet's direction. */
  dir: THREE.Vector3;
  /** Metres from the body hit to the face (at most `SPRAY_REACH`). */
  gap: number;
  /** The collider box the face belongs to. */
  box: Aabb;
}

export interface ShotReport {
  /** Pellets that hit a body. */
  bodyHits: number;
  /** Bodies hit and how many pellets each took. */
  perBody: Map<BodyHit['humanoid'], number>;
  /** Nearest world impact of the first pellet, if it hit a wall (for sparks and decals). */
  wall: THREE.Vector3 | null;
  /** The player's body hits with a wall face close behind, in pellet order (empty for anyone else's shot). */
  sprays: WallSpray[];
}

/** The first collider along a normalised ray within `max`: its box and distance, or null. */
export function rayWorldHit(world: ColliderQuery, o: THREE.Vector3, d: THREE.Vector3, max: number): { distance: number; box: Aabb } | null {
  const fast = (world as { raycast?: (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, m: number) => { distance: number; collider: Aabb } | null }).raycast;
  if (typeof fast === 'function') {
    const hit = fast.call(world, o.x, o.y, o.z, d.x, d.y, d.z, max);
    return hit ? { distance: hit.distance, box: hit.collider } : null;
  }
  const ex = o.x + d.x * max;
  const ez = o.z + d.z * max;
  const boxes = world.query(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez), []);
  let best: { distance: number; box: Aabb } | null = null;
  for (const b of boxes) {
    const t = rayAabb(o, d, b);
    if (t !== null && t <= max && (!best || t < best.distance)) best = { distance: t, box: b };
  }
  return best;
}

/** Distance along a normalised ray to the first collider, or Infinity. Uses `raycast` when the world has one. */
export function rayWorld(world: ColliderQuery, o: THREE.Vector3, d: THREE.Vector3, max: number): number {
  return rayWorldHit(world, o, d, max)?.distance ?? Infinity;
}

/**
 * The outward normal of the face of `box` a ray travelling along `dir` entered at `point` (gore-wall-spray D6): of the
 * faces that look back against the ray, the one whose plane is nearest the point.
 */
export function entryNormal(box: Aabb, point: THREE.Vector3, dir: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
  const p = [point.x, point.y, point.z];
  const d = [dir.x, dir.y, dir.z];
  let best = Infinity;
  out.set(0, 0, 0);
  for (let k = 0; k < 3; k++) {
    const dk = d[k]!;
    if (Math.abs(dk) < 1e-9) continue;
    // A ray going +k enters through the min face (normal -k); going -k, through the max face.
    const face = dk > 0 ? box.min[k]! : box.max[k]!;
    const gap = Math.abs(p[k]! - face);
    if (gap < best) {
      best = gap;
      out.set(0, 0, 0).setComponent(k, dk > 0 ? -1 : 1);
    }
  }
  return out;
}

/**
 * Whether blood may spray onto `box` (gore-wall-spray D7): only a wall-height solid (`WALL_BOX_HEIGHT`; a railing's or
 * a counter's collision box is not its visible shape, and spray on it would hang in the air), never a door (it opens)
 * and never a glass partition (glass has its own marks and clear view bands).
 */
export function sprayable(box: Aabb): boolean {
  const b = box as Aabb & { tag?: string; acoustic?: string };
  return box.max[1] - box.min[1] >= WALL_BOX_HEIGHT && !(b.tag?.startsWith('door:') ?? false) && !b.acoustic;
}

function rayAabb(o: THREE.Vector3, d: THREE.Vector3, b: Aabb): number | null {
  let t0 = 0;
  let t1 = Infinity;
  const os = [o.x, o.y, o.z];
  const ds = [d.x, d.y, d.z];
  for (let k = 0; k < 3; k++) {
    const ok = os[k]!;
    const dk = ds[k]!;
    if (Math.abs(dk) < 1e-12) {
      if (ok < b.min[k]! || ok > b.max[k]!) return null;
      continue;
    }
    let ta = (b.min[k]! - ok) / dk;
    let tb = (b.max[k]! - ok) / dk;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return null;
  }
  return t0;
}

const ray = new THREE.Vector3();
const axis = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3();
const q = new THREE.Quaternion();

/**
 * Fire one shot: `pellets` rays around `view` (normalised) from `origin`. When `spreadRad` is provided
 * it overrides the static `aimBlend` lerp so hitscan and dynamic reticle spread stay 1:1. `random`
 * gives 0..1 values (Math.random in game, seeded in tests).
 */
export function fireShot(
  spec: WeaponHitSpec,
  origin: THREE.Vector3,
  view: THREE.Vector3,
  aimBlend: number,
  world: ColliderQuery,
  targets: ShotTargets,
  random: () => number = Math.random,
  by = 'player',
  spreadRad?: number,
): ShotReport {
  const report: ShotReport = { bodyHits: 0, perBody: new Map(), wall: null, sprays: [] };
  // Trace the whole shell against the same body pose before a pellet can sever a part or kill it.
  const impacts: { hit: BodyHit; dir: THREE.Vector3 }[] = [];
  const player = by === 'player';
  const spread = spreadRad !== undefined ? Math.max(0, spreadRad) : spec.hip + (spec.aim - spec.hip) * Math.min(1, Math.max(0, aimBlend));
  side.crossVectors(view, up);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize();
  for (let p = 0; p < spec.pellets; p++) {
    ray.copy(view);
    if (spread > 0) {
      // Uniform over the cone's disc: a random tilt off the view around a random roll.
      const roll = random() * Math.PI * 2;
      const tilt = Math.sqrt(random()) * spread;
      axis.copy(side).applyAxisAngle(view, roll);
      q.setFromAxisAngle(axis, tilt);
      ray.applyQuaternion(q).normalize();
    }
    const solid = rayWorldHit(world, origin, ray, spec.range);
    const wall = solid ? solid.distance : Infinity;
    const limit = Math.min(wall, spec.range);
    const hit = targets.raycast(origin, ray, limit);
    if (!hit) {
      if (p === 0 && Number.isFinite(wall)) report.wall = origin.clone().addScaledVector(ray, wall);
      continue;
    }
    impacts.push({ hit, dir: ray.clone() });
    // The player's hit sprays the wall face close behind the body (spec blood-decals; only walls, design D6, D7).
    if (player && solid && wall - hit.distance <= SPRAY_REACH && sprayable(solid.box)) {
      const point = origin.clone().addScaledVector(ray, wall);
      const normal = entryNormal(solid.box, point, ray);
      if (Math.abs(normal.y) < 0.5 && normal.lengthSq() > 0) report.sprays.push({ point, normal, dir: ray.clone(), gap: Math.max(0, wall - hit.distance), box: solid.box });
    }
  }
  for (const { hit, dir } of impacts) {
    const f = spec.falloff;
    const share = f ? 1 - (1 - f.min) * Math.min(1, Math.max(0, (hit.distance - f.from) / (f.to - f.from))) : 1;
    targets.applyHit(hit, spec.damage * share, dir, by, spec.coreDamage * share);
    report.bodyHits++;
    report.perBody.set(hit.humanoid, (report.perBody.get(hit.humanoid) ?? 0) + 1);
  }
  return report;
}
