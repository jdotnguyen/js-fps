import * as THREE from 'three';
import type { HitResult } from './damage.ts';
import type { BodyHit } from './humanoid.ts';
import type { Aabb, ColliderQuery } from './motor.ts';
import { CEILING_MIN_HEIGHT, WALL_BOX_HEIGHT } from './bloodDecals.ts';

/**
 * Player hitscan (ADR-0005 "Firing and hits"): rays from the camera centre with spread, tested
 * against the level colliders and enemy hit capsules (ADR-0006). First hit wins; pellets resolve
 * independently. Damage rules follow the enemy-encounters spec. The viewmodel owns ammo and
 * animation and only emits `weapon:fired`; this turns that into hits and intensity-scaled blood
 * spray targets across walls, floors and ceilings (visceral-gore-overhaul D1, D3).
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

export const WEAPON_HITS: Record<'pistol' | 'shotgun' | 'rifle', WeaponHitSpec> = {
  pistol: { damage: 18, coreDamage: 18, pellets: 1, hip: 0.02, aim: 0.004, range: 60, falloff: null, staggerPellets: Infinity },
  shotgun: { damage: 9, coreDamage: 20, pellets: 8, hip: 0.075, aim: 0.055, range: 40, falloff: { from: 6, to: 12, min: 0.5 }, staggerPellets: 3 },
  // The SCAR (ep04-scar-rifle D5): one 5.56 round, a little more than a pistol's, never a stagger on its own.
  rifle: { damage: 20, coreDamage: 20, pellets: 1, hip: 0.03, aim: 0.006, range: 60, falloff: null, staggerPellets: Infinity },
};

/** What the shots hit: the enemy director implements this. */
export interface ShotTargets {
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): BodyHit | null;
  applyHit(hit: BodyHit, amount: number, dir: THREE.Vector3, by: string, coreDamage?: number, shotIntensity?: number): HitResult | null;
}

/** Baseline reach (m) and intensity-scaled bounds for blood spray (spec blood-decals, design D1, D3). */
export const SPRAY_REACH = 2;
export const SPRAY_REACH_MIN = 1.8;
export const SPRAY_REACH_MAX = 4.5;
export const LIMB_SPRAY_REACH = 4;
export const HEAD_BURST_SPRAY_REACH = 5;

/** A surface behind a body hit or around a sever/head-burst that blood sprays onto (spec blood-decals). */
export interface WallSpray {
  /** Where the blood ray meets the surface. */
  point: THREE.Vector3;
  /** Unit normal of the surface, out of it toward the wound. */
  normal: THREE.Vector3;
  /** The blood ray's travel direction. */
  dir: THREE.Vector3;
  /** Metres from the wound to the surface. */
  gap: number;
  /** The collider box the surface belongs to, or null when projected directly onto `floorY`. */
  box: Aabb | null;
  /** Normalized gore intensity (`0.15..1.5`) of the shot or sever that produced this target. */
  intensity: number;
}

export interface BodyShotSummary {
  /** Normalized gore intensity (`0.15..1.5`) aggregated across all pellets on this body. */
  intensity: number;
  /** Representative world impact point (average of pellet hits on this body). */
  point: THREE.Vector3;
  /** Representative shot travel direction (normalized average). */
  dir: THREE.Vector3;
  /** Closest pellet distance from the shooter (m). */
  minDistance: number;
  /** Most severe sever caused on this body by this shot (`'head'` preferred), if any. */
  severed: string | null;
  killed: boolean;
}

export interface ShotReport {
  /** Pellets that hit a body. */
  bodyHits: number;
  /** Bodies hit and how many pellets each took. */
  perBody: Map<BodyHit['humanoid'], number>;
  /** Aggregated gore intensity and impact locus per struck body (design D1). */
  bodySummaries: Map<BodyHit['humanoid'], BodyShotSummary>;
  /** First unobstructed pellet to hit the world. One surface response per discharge. */
  wall: THREE.Vector3 | null;
  face?: { normal: THREE.Vector3; material: import('./motor.ts').ImpactMaterial | null };
  /** The player's multi-surface blood spray targets, in priority order (empty for anyone else's shot). */
  sprays: WallSpray[];
}

export interface ShotIntensityInput {
  totalDamage: number;
  totalCore: number;
  pellets: number;
  minDistance: number;
  weakSpot?: boolean;
  killed?: boolean;
  severed?: string | null;
}

/**
 * Compute normalized gore intensity (`0.15..1.5`) for one shot's aggregated hits on a body (design D1).
 */
export function computeShotIntensity(s: ShotIntensityInput): number {
  const eff = s.totalDamage + s.totalCore * 0.5;
  const prox = THREE.MathUtils.clamp(1 - Math.max(0, s.minDistance - 2) / 10, 0.35, 1);
  let val = (eff / 90) * (0.55 + 0.45 * prox) + Math.min(0.25, Math.max(0, s.pellets - 1) * 0.035);
  if (s.weakSpot) val += 0.25;
  if (s.killed) val += 0.3;
  if (s.severed === 'head') val = Math.max(1.1, val + 0.35);
  else if (s.severed) val = Math.max(0.85, val + 0.2);
  return THREE.MathUtils.clamp(val, 0.15, 1.5);
}

/** Maximum blood spray reach (m) behind a gunshot hit of `intensity` (`1.8..4.5 m`, spec blood-decals). */
export function sprayReachForIntensity(intensity: number): number {
  const t = THREE.MathUtils.clamp((intensity - 0.15) / (1.35 - 0.15), 0, 1);
  return SPRAY_REACH_MIN + (SPRAY_REACH_MAX - SPRAY_REACH_MIN) * t;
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
    const bp = b as Aabb & { playerOnly?: boolean };
    if (bp.playerOnly) continue;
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
 * The outward normal of the face of `box` a ray travelling along `dir` entered at `point`: of the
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
    const face = dk > 0 ? box.min[k]! : box.max[k]!;
    const gap = Math.abs(p[k]! - face);
    if (gap < best) {
      best = gap;
      out.set(0, 0, 0).setComponent(k, dk > 0 ? -1 : 1);
    }
  }
  return out;
}

/** Whether a vertical wall face on `box` may take blood spray (at least 2 m tall, not a door or glass). */
export function sprayable(box: Aabb): boolean {
  const b = box as Aabb & { tag?: string; acoustic?: string; playerOnly?: boolean };
  return box.max[1] - box.min[1] >= WALL_BOX_HEIGHT && !(b.tag?.startsWith('door:') ?? false) && !b.acoustic && !b.playerOnly;
}

/**
 * Whether a surface with outward `normal` on `box` (or `null` for direct `floorY` hits) may receive runtime blood
 * decals (spec blood-decals, design D3): walls (>= 2 m tall), level floors, and level ceilings (>= 2.1 m above floor),
 * never doors, glass panes, player-only blockers, or low hollow obstacles (< 2 m railings/counters).
 */
export function sprayableSurface(box: Aabb | null, normal: THREE.Vector3, floorY?: number): boolean {
  if (normal.lengthSq() < 0.25) return false;
  if (!box) return normal.y > 0.5;
  const b = box as Aabb & { tag?: string; acoustic?: string; playerOnly?: boolean };
  if ((b.tag?.startsWith('door:') ?? false) || Boolean(b.acoustic) || Boolean(b.playerOnly)) return false;
  if (Math.abs(normal.y) < 0.5) return box.max[1] - box.min[1] >= WALL_BOX_HEIGHT;
  if (normal.y > 0.5) {
    if (floorY !== undefined) return Math.abs(box.max[1] - floorY) <= 0.25;
    return box.max[1] - box.min[1] <= 0.55 || box.min[1] < -0.01;
  }
  const baseFloor = floorY ?? 0;
  return box.min[1] >= baseFloor + CEILING_MIN_HEIGHT;
}

export type BloodSprayMode = 'shot' | 'limbSever' | 'headBurst';

export interface ProjectSprayOptions {
  origin: THREE.Vector3;
  /** Primary spray direction (normalized). */
  dir: THREE.Vector3;
  /** Normalized gore intensity (`0.15..1.5`). */
  intensity: number;
  mode: BloodSprayMode;
  world: ColliderQuery;
  /** Optional level floor height query when rooms rely on `floorY` rather than floor slab boxes. */
  floorY?: (x: number, z: number) => number;
  random?: () => number;
  /** If true, omit the exact `dir` centre ray (e.g. when `fireShot` already captured direct pellet continuations). */
  skipPrimary?: boolean;
}

const _pUp = new THREE.Vector3(0, 1, 0);
const _pSide = new THREE.Vector3();
const _pOrtho = new THREE.Vector3();
const _pRay = new THREE.Vector3();

function traceSprayRay(
  origin: THREE.Vector3,
  rDir: THREE.Vector3,
  reach: number,
  intensity: number,
  world: ColliderQuery,
  floorY?: (x: number, z: number) => number,
): WallSpray | null {
  const solid = rayWorldHit(world, origin, rDir, reach);
  // Check implicit floor intersection when floorY is supplied and the ray angles downward.
  if (floorY && rDir.y < -0.04) {
    const f0 = floorY(origin.x, origin.z);
    if (origin.y > f0 + 0.02) {
      const tFloor = (f0 - origin.y) / rDir.y;
      if (tFloor > 0.04 && tFloor <= reach && (!solid || tFloor < solid.distance - 0.02)) {
        const fx = origin.x + rDir.x * tFloor;
        const fz = origin.z + rDir.z * tFloor;
        const fy = floorY(fx, fz);
        if (Math.abs(fy - f0) <= 0.35) {
          return {
            point: new THREE.Vector3(fx, fy, fz),
            normal: new THREE.Vector3(0, 1, 0),
            dir: rDir.clone(),
            gap: tFloor,
            box: null,
            intensity,
          };
        }
      }
    }
  }
  if (!solid || solid.distance > reach) return null;
  const point = origin.clone().addScaledVector(rDir, solid.distance);
  const normal = entryNormal(solid.box, point, rDir);
  const fy = floorY ? floorY(point.x, point.z) : undefined;
  if (!sprayableSurface(solid.box, normal, fy)) return null;
  return { point, normal, dir: rDir.clone(), gap: Math.max(0, solid.distance), box: solid.box, intensity };
}

/**
 * Cast a multi-ray blood splatter cone or radial burst from `origin` onto surrounding walls, floors and ceilings
 * (spec blood-decals, design D3).
 */
export function projectBloodSpray(opts: ProjectSprayOptions): WallSpray[] {
  const { origin, intensity, mode, world, floorY } = opts;
  const rand = opts.random ?? Math.random;
  const dir = opts.dir.clone();
  if (dir.lengthSq() < 1e-8) dir.set(0, 0, -1);
  else dir.normalize();

  const reach =
    mode === 'headBurst' ? HEAD_BURST_SPRAY_REACH
    : mode === 'limbSever' ? LIMB_SPRAY_REACH
    : sprayReachForIntensity(intensity);

  _pSide.crossVectors(dir, _pUp);
  if (_pSide.lengthSq() < 1e-6) _pSide.set(1, 0, 0);
  _pSide.normalize();
  _pOrtho.crossVectors(_pSide, dir).normalize();

  const rays: THREE.Vector3[] = [];
  if (!opts.skipPrimary) rays.push(dir.clone());

  if (mode === 'shot') {
    // Put downward floor-fan and upward ceiling rays ahead of secondary cone fill so caps never starve floor/ceiling coverage.
    if (intensity >= 0.4) {
      const horiz = new THREE.Vector3(dir.x, 0, dir.z);
      if (horiz.lengthSq() < 1e-4) horiz.set(0, 0, -1);
      horiz.normalize();
      rays.push(horiz.clone().multiplyScalar(0.84).addScaledVector(_pUp, -0.54).normalize());
      if (intensity >= 0.8) {
        rays.push(horiz.clone().multiplyScalar(0.68).addScaledVector(_pSide, (rand() - 0.5) * 0.35).addScaledVector(_pUp, -0.72).normalize());
        rays.push(horiz.clone().multiplyScalar(0.62).addScaledVector(_pUp, 0.78).normalize());
      }
    }
    const fanCount = Math.round(1 + Math.min(1.3, intensity) * 4);
    const halfAngle = 0.16 + 0.28 * Math.min(1.2, intensity);
    for (let i = 0; i < fanCount; i++) {
      const a = ((i + rand() * 0.65) / fanCount) * Math.PI * 2;
      const tilt = (0.45 + 0.55 * rand()) * halfAngle;
      _pRay.copy(dir)
        .addScaledVector(_pSide, Math.cos(a) * Math.sin(tilt))
        .addScaledVector(_pOrtho, Math.sin(a) * Math.sin(tilt))
        .normalize();
      rays.push(_pRay.clone());
    }
  } else if (mode === 'limbSever') {
    const horiz = new THREE.Vector3(dir.x, 0, dir.z);
    if (horiz.lengthSq() < 1e-4) horiz.set(1, 0, 0);
    horiz.normalize();
    rays.push(horiz.clone().multiplyScalar(0.75).addScaledVector(_pUp, -0.66).normalize());
    rays.push(horiz.clone().multiplyScalar(0.65).addScaledVector(_pUp, 0.76).normalize());
    rays.push(horiz.clone().multiplyScalar(0.45).addScaledVector(_pSide, 0.3).addScaledVector(_pUp, -0.84).normalize());
    const coneCount = 6;
    for (let i = 0; i < coneCount; i++) {
      const a = ((i + rand() * 0.5) / coneCount) * Math.PI * 2;
      const tilt = 0.28 + 0.5 * rand();
      _pRay.copy(dir)
        .addScaledVector(_pSide, Math.cos(a) * Math.sin(tilt))
        .addScaledVector(_pOrtho, Math.sin(a) * Math.sin(tilt))
        .normalize();
      rays.push(_pRay.clone());
    }
  } else {
    // headBurst: prioritize floor, ceiling, forward blast cone, and 360-degree corridor wall ring so every plane gets painted.
    rays.push(new THREE.Vector3(dir.x * 0.55, -0.82, dir.z * 0.55).normalize());
    rays.push(new THREE.Vector3(dir.x * 0.35, 0.92, dir.z * 0.35).normalize());
    rays.push(new THREE.Vector3(-dir.x * 0.25, -0.94, -dir.z * 0.25).normalize());
    rays.push(new THREE.Vector3(-dir.z * 0.28, 0.86, dir.x * 0.28).normalize());
    for (let i = 0; i < 4; i++) {
      const a = ((i + rand() * 0.5) / 4) * Math.PI * 2;
      const tilt = 0.25 + 0.42 * rand();
      _pRay.copy(dir)
        .addScaledVector(_pSide, Math.cos(a) * Math.sin(tilt))
        .addScaledVector(_pOrtho, Math.sin(a) * Math.sin(tilt))
        .normalize();
      rays.push(_pRay.clone());
    }
    const ringCount = 6;
    for (let i = 0; i < ringCount; i++) {
      const yaw = ((i + rand() * 0.45) / ringCount) * Math.PI * 2;
      const vy = -0.18 + rand() * 0.42;
      rays.push(new THREE.Vector3(Math.cos(yaw), vy, Math.sin(yaw)).normalize());
    }
  }

  const out: WallSpray[] = [];
  for (const r of rays) {
    const hit = traceSprayRay(origin, r, reach, intensity, world, floorY);
    if (hit) out.push(hit);
  }
  return out;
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
  floorY?: (x: number, z: number) => number,
): ShotReport {
  const report: ShotReport = { bodyHits: 0, perBody: new Map(), bodySummaries: new Map(), wall: null, sprays: [] };
  const impacts: Array<{ hit: BodyHit; dir: THREE.Vector3; solid: { distance: number; box: Aabb } | null }> = [];
  const player = by === 'player';
  const spread = spreadRad !== undefined ? Math.max(0, spreadRad) : spec.hip + (spec.aim - spec.hip) * Math.min(1, Math.max(0, aimBlend));
  side.crossVectors(view, up);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize();
  for (let p = 0; p < spec.pellets; p++) {
    ray.copy(view);
    if (spread > 0) {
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
      if (!report.wall && solid) {
        report.wall = origin.clone().addScaledVector(ray, wall);
        const { impact, surface } = solid.box;
        const material = impact ?? (surface === 'grate' || surface === 'metal' ? 'metal' : surface === 'concrete' ? 'concrete' : null);
        report.face = { material, normal: entryNormal(solid.box, report.wall, ray) };
      }
      continue;
    }
    impacts.push({ hit, dir: ray.clone(), solid });
  }

  interface Acc {
    totalDamage: number;
    totalCore: number;
    pellets: number;
    minDistance: number;
    weakSpot: boolean;
    killed: boolean;
    severed: string | null;
    sumPoint: THREE.Vector3;
    sumDir: THREE.Vector3;
    continuations: Array<{ hit: BodyHit; dir: THREE.Vector3; solid: { distance: number; box: Aabb } | null }>;
  }
  const perBodyAcc = new Map<BodyHit['humanoid'], Acc>();

  // Pre-aggregate per-body shot power across all struck pellets so applyHit and mid-shot severs scale by full shot intensity.
  const preBody = new Map<BodyHit['humanoid'], { totalDamage: number; totalCore: number; pellets: number; minDistance: number }>();
  for (const { hit } of impacts) {
    const f = spec.falloff;
    const share = f ? 1 - (1 - f.min) * Math.min(1, Math.max(0, (hit.distance - f.from) / (f.to - f.from))) : 1;
    let pre = preBody.get(hit.humanoid);
    if (!pre) {
      pre = { totalDamage: 0, totalCore: 0, pellets: 0, minDistance: Infinity };
      preBody.set(hit.humanoid, pre);
    }
    pre.totalDamage += spec.damage * share;
    pre.totalCore += spec.coreDamage * share;
    pre.pellets++;
    pre.minDistance = Math.min(pre.minDistance, hit.distance);
  }
  const preIntensity = new Map<BodyHit['humanoid'], number>();
  for (const [h, pre] of preBody) preIntensity.set(h, computeShotIntensity(pre));

  for (const entry of impacts) {
    const { hit, dir } = entry;
    const f = spec.falloff;
    const share = f ? 1 - (1 - f.min) * Math.min(1, Math.max(0, (hit.distance - f.from) / (f.to - f.from))) : 1;
    const dmg = spec.damage * share;
    const core = spec.coreDamage * share;
    const res = targets.applyHit(hit, dmg, dir, by, core, preIntensity.get(hit.humanoid));
    report.bodyHits++;
    report.perBody.set(hit.humanoid, (report.perBody.get(hit.humanoid) ?? 0) + 1);

    let acc = perBodyAcc.get(hit.humanoid);
    if (!acc) {
      acc = {
        totalDamage: 0,
        totalCore: 0,
        pellets: 0,
        minDistance: Infinity,
        weakSpot: false,
        killed: false,
        severed: null,
        sumPoint: new THREE.Vector3(),
        sumDir: new THREE.Vector3(),
        continuations: [],
      };
      perBodyAcc.set(hit.humanoid, acc);
    }
    acc.totalDamage += res ? res.applied : dmg;
    acc.totalCore += core;
    acc.pellets++;
    acc.minDistance = Math.min(acc.minDistance, hit.distance);
    if (res?.weakSpot) acc.weakSpot = true;
    if (res?.killed) acc.killed = true;
    if (res?.severed) {
      if (acc.severed !== 'head') acc.severed = res.severed;
    }
    acc.sumPoint.add(hit.point);
    acc.sumDir.add(dir);
    acc.continuations.push(entry);
  }

  for (const [humanoid, acc] of perBodyAcc) {
    const intensity = computeShotIntensity(acc);
    const avgPoint = acc.sumPoint.clone().multiplyScalar(1 / acc.pellets);
    const avgDir = acc.sumDir.lengthSq() > 1e-8 ? acc.sumDir.clone().normalize() : view.clone();
    report.bodySummaries.set(humanoid, {
      intensity,
      point: avgPoint,
      dir: avgDir,
      minDistance: acc.minDistance,
      severed: acc.severed,
      killed: acc.killed,
    });

    if (!player) continue;
    const reach = sprayReachForIntensity(intensity);
    // 1. Direct pellet continuations behind each struck point (walls, floors or ceilings within intensity-scaled reach).
    for (const { hit, dir, solid } of acc.continuations) {
      if (solid && solid.distance - hit.distance <= reach) {
        const point = origin.clone().addScaledVector(dir, solid.distance);
        const normal = entryNormal(solid.box, point, dir);
        const fy = floorY ? floorY(point.x, point.z) : undefined;
        if (sprayableSurface(solid.box, normal, fy)) {
          report.sprays.push({
            point,
            normal,
            dir: dir.clone(),
            gap: Math.max(0, solid.distance - hit.distance),
            box: solid.box,
            intensity,
          });
        }
      } else if (floorY && dir.y < -0.04) {
        const directFloor = traceSprayRay(hit.point, dir, reach, intensity, world, floorY);
        if (directFloor) report.sprays.push(directFloor);
      }
    }
    // 2. Exit cone / floor-splatter fan rays from the body's impact locus (skipPrimary since direct rays ran above).
    const fanOpts: ProjectSprayOptions = {
      origin: avgPoint,
      dir: avgDir,
      intensity,
      mode: 'shot',
      world,
      random,
      skipPrimary: true,
    };
    if (floorY) fanOpts.floorY = floorY;
    const fan = projectBloodSpray(fanOpts);
    report.sprays.push(...fan);
  }

  return report;
}
