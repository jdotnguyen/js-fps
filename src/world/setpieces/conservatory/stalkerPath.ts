import { floorHeight, type ColliderQuery, type MotorConfig } from '../../../actors/motor.ts';
import { NAVMESH } from '../../../ai/navmesh.ts';
import type { Navigator, P3 } from '../../../ai/nav.ts';

/**
 * How the Conservatory's Stalker finds its way round the dome (ep03-conservatory-overhaul D11): patrol, alert and the
 * tank lure follow `navGraph().findPath`, as the freight hunter's do, and every leg of a route is checked clear for its
 * body before it sets out. No route means it waits where it stands; it never walks straight through a tree.
 */

export const STALKER_NAV = {
  /**
   * Body radius a route is planned for (m). The level's navmesh is already shrunk by its agent radius (`NAVMESH.radius`),
   * which is the Stalker's legs and hunched trunk; the fallback nav graph takes it as the edge clearance.
   */
  radius: NAVMESH.radius,
  /**
   * Clearance (m) each leg of a route must keep from every solid, at shin and chest height. Below `radius`: the navmesh
   * pulls its corners tight round a trunk, but its walkable area already keeps the body's centre `radius` off it.
   */
  clearance: 0.3,
  /** A final leg off the walkable mesh this short (a noise beside a trunk) is dropped rather than refusing the route (m). */
  dropLastLeg: 1.6,
  /** Seconds between re-plans toward a goal that keeps moving (a footstep trail). */
  replan: 0.5,
  /** A goal this far from the one planned for is a new goal (m). */
  retarget: 0.75,
  /** Seconds it waits at a patrol point it has no route to before trying the next. */
  patrolWait: 2.0,
} as const;

/** The Stalker's feet follow the floor under it (ramps, the walkway) with this small a probe. */
const FLOOR_CFG: MotorConfig = { radius: 0.2, height: 1.85, stepHeight: 0.45, snapDown: 0.5, gravity: 18, jumpSpeed: 0, jumpReach: 0 };

const flat = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Total floor distance along `route` from `from` (m). */
export function routeLength(from: P3, route: readonly P3[]): number {
  let d = 0;
  let prev = from;
  for (const p of route) {
    d += flat(prev, p);
    prev = p;
  }
  return d;
}

/**
 * The waypoints (ending at `to`, or at the walkable spot nearest it) the Stalker walks from `from`: the nav route, every
 * leg clear for its body (`STALKER_NAV.clearance`). Null when there is none, so the caller waits (D11 fallback).
 */
export function planStalkerRoute(nav: Navigator, from: P3, to: P3): P3[] | null {
  const steps = nav.findPath(from, to, { radius: STALKER_NAV.radius });
  if (!steps || steps.length === 0) return null;
  const route = steps.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  let prev: P3 = from;
  for (let i = 0; i < route.length; i++) {
    const next = route[i]!;
    if (flat(prev, next) < 1e-3) continue;
    if (!nav.direct(prev, next, STALKER_NAV.clearance)) {
      // A last short step off the mesh (the navmesh adds one toward a goal beside a trunk): stop at the mesh instead.
      if (i === route.length - 1 && i > 0 && flat(prev, next) <= STALKER_NAV.dropLastLeg) return route.slice(0, i);
      return null;
    }
    prev = next;
  }
  return route;
}

/**
 * A route through `points` in order from `from`: each leg straight when it is clear for the body, else round by the nav
 * route; cut short at the first leg that has neither (the walk-past and its lure, D9 with D11). `keep` marks a leg that
 * is walked as authored whatever the check says (the lift lobby's own route, out through its doors).
 */
export function routeThrough(nav: Navigator, from: P3, points: readonly P3[], keep?: (a: P3, b: P3) => boolean): P3[] {
  const out: P3[] = [];
  let prev = from;
  for (const p of points) {
    if (keep?.(prev, p) || nav.direct(prev, p, STALKER_NAV.clearance)) {
      out.push(p);
      prev = p;
      continue;
    }
    const legs = planStalkerRoute(nav, prev, p);
    if (!legs || legs.length === 0) break;
    out.push(...legs);
    prev = legs[legs.length - 1]!;
  }
  return out;
}

/**
 * The floor height under (x, z) the body can stand on: the highest top no more than a step above `near` (so a ramp, the
 * walkway, the forest floor), or null when the colliders have none there.
 */
export function stalkerFloor(colliders: ColliderQuery, x: number, z: number, near: number): number | null {
  const top = floorHeight(x, z, near + FLOOR_CFG.stepHeight, FLOOR_CFG, colliders);
  return Number.isFinite(top) && top > near - 1.6 ? top : null;
}
