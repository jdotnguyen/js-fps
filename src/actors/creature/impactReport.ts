import type { Aabb, ColliderQuery } from '../motor.ts';

/**
 * Hard-collision reports for a creature controller (openspec stalker-motion-and-kills D9, spec creature-motion "Hard
 * collisions are reported"). The controller pushes its body capsule out of the level's solids each frame; when a fast body
 * is pushed out far, that is a hit worth sparks and a sound. The scene decides what to play; this only reports.
 */

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface CreatureImpact {
  /** Where the body met the solid: on the solid's face. */
  point: Vec3Like;
  /** Out of the solid, along the push (horizontal, unit length). */
  normal: Vec3Like;
  /** The body's travel speed when it hit (m/s). */
  speed: number;
  /** The solid's surface kind, or `default` when the solid has none. */
  surface: string;
}

/** A body must be moving faster than this (m/s) and pushed out farther than this (m) for a report. */
export const IMPACT_MIN_SPEED = 2;
export const IMPACT_MIN_PUSH = 0.05;
/** Reports for the same solid are at least this far apart (s). */
export const IMPACT_GAP = 0.25;

const scratch: Aabb[] = [];

/** Turns push-outs into impact reports, at most one per solid every 0.25 s. */
export class ImpactReporter {
  private time = 0;
  private readonly last = new Map<number | string, number>();

  /** Advance the reporter's clock (call once per controller update). */
  advance(dt: number): void {
    this.time += Math.max(0, dt);
    if (this.last.size > 64) for (const [k, t] of this.last) if (this.time - t > IMPACT_GAP) this.last.delete(k);
  }

  /**
   * Check one push-out of a body capsule (`radius`, `height`, standing at `at` before the push) moved by (`dx`, `dz`) at
   * `speed`. Returns the impact to report, or null.
   */
  check(at: Vec3Like, dx: number, dz: number, speed: number, radius: number, height: number, colliders: ColliderQuery): CreatureImpact | null {
    const push = Math.hypot(dx, dz);
    if (push <= IMPACT_MIN_PUSH || speed <= IMPACT_MIN_SPEED) return null;
    const box = deepestBox(at, radius, height, colliders);
    if (!box) return null;
    const key = box.id ?? `${box.min.join(',')}|${box.max.join(',')}`;
    const prev = this.last.get(key);
    if (prev !== undefined && this.time - prev < IMPACT_GAP) return null;
    this.last.set(key, this.time);
    const nx = dx / push;
    const nz = dz / push;
    // After the push the capsule just touches the solid, so its contact lies one radius back along the normal.
    const y = Math.min(box.max[1], Math.max(box.min[1], at.y + height * 0.5));
    return {
      point: { x: at.x + dx - nx * radius, y, z: at.z + dz - nz * radius },
      normal: { x: nx, y: 0, z: nz },
      speed,
      surface: box.surface ?? 'default',
    };
  }
}

/** The solid the capsule at `at` sinks into deepest. */
function deepestBox(at: Vec3Like, r: number, height: number, colliders: ColliderQuery): Aabb | null {
  scratch.length = 0;
  colliders.query(at.x - r, at.z - r, at.x + r, at.z + r, scratch);
  let best: Aabb | null = null;
  let depth = 0;
  for (const b of scratch) {
    if (b.max[1] <= at.y + 0.05 || b.min[1] >= at.y + height) continue;
    const cx = Math.min(b.max[0], Math.max(b.min[0], at.x));
    const cz = Math.min(b.max[2], Math.max(b.min[2], at.z));
    const d = r - Math.hypot(at.x - cx, at.z - cz);
    if (d > depth) {
      depth = d;
      best = b;
    }
  }
  scratch.length = 0;
  return best;
}
