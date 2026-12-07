import type { P3 } from '../../../ai/nav.ts';

/**
 * Giles's `shadow` mode during the Conservatory stealth (ep03-conservatory-overhaul D10): crouched, he keeps 8-14 m from
 * the Stalker, picking his next spot from the room's authored `cover_NN` anchors. Each spot is scored by its distance to
 * the Stalker (inside the band first), a cover blocker on the line between them (a trunk) and the route there. He
 * re-plans when he (or the spot he is heading for) leaves the band, at most every `SHADOW.replanEvery` seconds. Pure, so
 * the rules are tested without a level; the encounter supplies the routes and the blockers.
 */

export const SHADOW = {
  /** The distance band to the Stalker he keeps (m). */
  band: [8, 14] as const,
  /** The middle of the band, which a spot is nudged toward (m). */
  ideal: 11,
  /** Seconds between plans at the most. */
  replanEvery: 1.5,
  /** His crouched pace (m/s): a brisk crouch, near the Stalker's 2.2 m/s patrol walk. */
  speed: 1.8,
  /** He is at his spot within this distance (m). */
  arrive: 1.0,
  /** Score weights (lower is better): off the band's middle, per metre of route, and a cover blocker's bonus. */
  weights: { ideal: 0.3, path: 0.08, cover: 2.5 },
} as const;

/** What the planner needs to know of the room. */
export interface ShadowEnv {
  /** Route length (m) from `a` to `b` for him, or null when there is none. */
  pathLength(a: P3, b: P3): number | null;
  /** A solid (a trunk) crosses the line between `a` and `b` at chest height: cover between them. */
  blocked(a: P3, b: P3): boolean;
}

export interface ShadowScore {
  /** Metres outside the band (0 inside it). */
  outside: number;
  /** The rest of the score, lower is better. */
  score: number;
}

const flat = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Metres outside the band at distance `d` (0 inside it). */
export function outsideBand(d: number): number {
  return Math.max(0, SHADOW.band[0] - d, d - SHADOW.band[1]);
}

/** Score one spot for him at `giles` with the Stalker at `stalker`; null when he has no route there. */
export function scoreShadowSpot(spot: P3, giles: P3, stalker: P3, env: ShadowEnv): ShadowScore | null {
  const len = flat(giles, spot) < 0.3 ? 0 : env.pathLength(giles, spot);
  if (len === null) return null;
  const d = flat(spot, stalker);
  const w = SHADOW.weights;
  const cover = env.blocked(spot, stalker) ? w.cover : 0;
  return { outside: outsideBand(d), score: Math.abs(d - SHADOW.ideal) * w.ideal + len * w.path - cover };
}

/**
 * The best spot's index, or -1 when none can be reached: inside the band whenever any reachable spot is, else the one
 * nearest the band; then by score.
 */
export function chooseShadowSpot(spots: readonly P3[], giles: P3, stalker: P3, env: ShadowEnv): number {
  let best = -1;
  let bestOutside = Infinity;
  let bestScore = Infinity;
  for (let i = 0; i < spots.length; i++) {
    const s = scoreShadowSpot(spots[i]!, giles, stalker, env);
    if (!s) continue;
    if (s.outside < bestOutside - 1e-6 || (Math.abs(s.outside - bestOutside) <= 1e-6 && s.score < bestScore)) {
      best = i;
      bestOutside = s.outside;
      bestScore = s.score;
    }
  }
  return best;
}

/** The planner's running state: the spot he is going to or holding, and when he last planned. */
export class ShadowPlanner {
  /** The spot he is heading for or holding (index into `spots`), -1 for none yet. */
  current = -1;
  private sinceLast = Infinity;
  /** How many plans have run (tests and logs). */
  plans = 0;

  readonly spots: readonly P3[];

  constructor(spots: readonly P3[]) {
    this.spots = spots;
  }

  /** Back to no spot, free to plan at once. */
  reset(): void {
    this.current = -1;
    this.sinceLast = Infinity;
  }

  /**
   * Does he need a new spot: none yet, his spot has left the band, he is at it and out of the band, or the Stalker has
   * come inside the band's near edge of him on the way? Farther out on the way there he keeps going: re-planning on his
   * own distance while he crosses the forest would turn him back and forth between spots.
   */
  needsPlan(giles: P3, stalker: P3): boolean {
    const spot = this.spots[this.current];
    if (!spot) return true;
    if (outsideBand(flat(spot, stalker)) > 0) return true;
    const d = flat(giles, stalker);
    if (d < SHADOW.band[0]) return true;
    return flat(giles, spot) <= SHADOW.arrive && outsideBand(d) > 0;
  }

  /**
   * Advance `dt` seconds. Returns the spot to move to when a plan picks a new one, else null (keep going, or hold).
   * A plan runs only when one is needed and at most every `SHADOW.replanEvery` seconds.
   */
  update(dt: number, giles: P3, stalker: P3, env: ShadowEnv): P3 | null {
    this.sinceLast += dt;
    if (this.sinceLast < SHADOW.replanEvery || !this.needsPlan(giles, stalker)) return null;
    this.sinceLast = 0;
    this.plans++;
    const next = chooseShadowSpot(this.spots, giles, stalker, env);
    if (next < 0 || next === this.current) return null;
    this.current = next;
    return this.spots[next]!;
  }
}
