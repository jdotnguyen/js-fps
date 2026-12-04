/**
 * Scenery creatures (spec scenery-creatures, openspec ep02-vault-checkpoint D5, D6): the pure rules of pacing a route
 * and of when a pacer roars. The bodies and the session glue are in `render/fx/pacerBodies.ts` and `app/pacers.ts`.
 */

export type Rand = () => number;

/** Seconds a pacer stands after each lap when its data gives no `pause`. */
export const DEFAULT_PAUSE: readonly [number, number] = [2, 5];
/** Walking speed (m/s) when its data gives no `speed`. */
export const DEFAULT_SPEED = 0.5;
/** No roar until nobody has spoken for this long (s). */
export const ROAR_QUIET_GAP = 3;

const between = ([lo = 0, hi = lo]: readonly number[], rand: Rand): number => lo + (hi - lo) * rand();

/**
 * When a pacer starts its next lap. It begins standing at the route's first point; the first lap starts after a short
 * random part of a pause (so two pacers loaded together do not step in time). After a lap, once the body is standing
 * again, it waits a random pause and starts the next. `update` returns true on the frame a lap should start.
 */
export class PacingRoute {
  private readonly pause: readonly number[];
  private readonly rand: Rand;
  private wait: number;
  private walking = false;

  constructor(pause: readonly number[] = DEFAULT_PAUSE, rand: Rand = Math.random) {
    this.pause = pause;
    this.rand = rand;
    this.wait = between(pause, rand) * 0.5;
  }

  /** `standing`: the body has finished its last lap and stands still. */
  update(dt: number, standing: boolean): boolean {
    if (this.walking) {
      if (!standing) return false;
      this.walking = false;
      this.wait = between(this.pause, this.rand);
    }
    this.wait -= dt;
    if (this.wait > 0) return false;
    this.walking = true;
    return true;
  }

  /** Back to standing at the start, as on load (a level reset). */
  reset(): void {
    this.walking = false;
    this.wait = between(this.pause, this.rand) * 0.5;
  }
}

/** The lap a body walks: the route closed back to its first point (two points make a there-and-back). */
export function lapPath<T>(route: readonly T[]): T[] {
  return route.length < 2 ? [...route] : [...route, route[0]!];
}

/** A pacer whose route is one point holds still there, breathing, and never walks (a creature sitting in the dark). */
export function holdsStill(route: readonly unknown[]): boolean {
  return route.length < 2;
}

export interface RoarContext {
  /** The pacer is shown (not hidden by an event or its flag). */
  shown: boolean;
  /** Distance (m) from the player to the pacer. */
  distance: number;
  /** A line of dialogue is being spoken. */
  speaking: boolean;
}

/**
 * When a pacer roars (D6): a clock counts down a random interval in `every` while the pacer is shown and the player is
 * within `near`; when it runs out the roar waits until nobody has spoken for `ROAR_QUIET_GAP` seconds. Away from the
 * pacer the clock holds where it is. `update` returns true on the frame to roar, and starts the next interval.
 */
export class RoarClock {
  private readonly every: readonly number[];
  private readonly near: number;
  private readonly rand: Rand;
  private left: number;
  private quiet = ROAR_QUIET_GAP;

  constructor(every: readonly number[], near: number, rand: Rand = Math.random) {
    this.every = every;
    this.near = near;
    this.rand = rand;
    this.left = between(every, rand);
  }

  update(dt: number, ctx: RoarContext): boolean {
    this.quiet = ctx.speaking ? 0 : this.quiet + dt;
    if (!ctx.shown || ctx.distance > this.near) return false;
    this.left -= dt;
    if (this.left > 0 || this.quiet < ROAR_QUIET_GAP) return false;
    this.left = between(this.every, this.rand);
    return true;
  }

  reset(): void {
    this.left = between(this.every, this.rand);
    this.quiet = ROAR_QUIET_GAP;
  }
}

/**
 * Is a pacer drawn this frame (scenery-creatures "Scenery creatures can be hidden", openspec ep02-wing-breach D6): only
 * while its room is drawn; when shown, yes; when told to hide while it was drawn and the player can still see it, it
 * stays until he cannot.
 */
export function pacerDrawn(s: { shown: boolean; roomDrawn: boolean; wasDrawn: boolean; inView: boolean }): boolean {
  if (!s.roomDrawn) return false;
  if (s.shown) return true;
  return s.wasDrawn && s.inView;
}
