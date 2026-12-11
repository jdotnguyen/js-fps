import type { P3 } from '../../../ai/nav.ts';
import type { StealthStep } from './steps.ts';

/**
 * Where Giles hides (ep03-conservatory-blackout D9): one place per step, at cover near the player's next machine, and one
 * to fall back to. He changes place only when the step changes or the Stalker comes within `HIDE_NEAR` of him. Pure, so
 * the rule is tested without a level.
 */

/** The Stalker this close (m) sends him to his other place. */
export const HIDE_NEAR = 6;
/** He settles at least this long (s) before the Stalker can send him on again, so he never dithers between the two. */
export const HIDE_SETTLE = 4;

export const HIDING_ANCHORS: Readonly<Record<StealthStep, readonly [place: string, fallback: string]>> = {
  lights: ['giles_hide_lights', 'giles_hide_lights_alt'],
  tank: ['giles_hide_tank', 'giles_hide_tank_alt'],
  breaker: ['giles_hide_breaker', 'giles_hide_breaker_alt'],
};

const flat = (a: Readonly<P3>, b: Readonly<P3>): number => Math.hypot(a.x - b.x, a.z - b.z);

export class Hiding {
  private step: StealthStep | null = null;
  private at: 0 | 1 = 0;
  private settled = 0;
  private readonly places: (step: StealthStep) => readonly [P3, P3] | null;

  constructor(places: (step: StealthStep) => readonly [P3, P3] | null) {
    this.places = places;
  }

  reset(): void {
    this.step = null;
    this.at = 0;
    this.settled = 0;
  }

  /** Where he should be now, or null outside the stealth. */
  get place(): P3 | null {
    return this.step ? (this.places(this.step)?.[this.at] ?? null) : null;
  }

  /** The place he has to walk to, when it has just changed; null while he stays put. */
  update(dt: number, step: StealthStep, giles: Readonly<P3>, stalker: Readonly<P3>): P3 | null {
    this.settled += dt;
    const places = this.places(step);
    if (!places) return null;
    if (step !== this.step) {
      this.step = step;
      this.settled = 0;
      // The step's own place, unless the Stalker is standing on it and his other one is clearer.
      this.at = flat(places[0], stalker) <= HIDE_NEAR && flat(places[1], stalker) > flat(places[0], stalker) ? 1 : 0;
      return places[this.at];
    }
    if (this.settled < HIDE_SETTLE || flat(giles, stalker) > HIDE_NEAR) return null;
    // Crowded: to the other place, if that takes him away from it.
    const other = (1 - this.at) as 0 | 1;
    if (flat(places[other], stalker) <= flat(places[this.at], stalker)) return null;
    this.at = other;
    this.settled = 0;
    return places[other];
  }
}
