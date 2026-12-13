import type { Surface } from '../../../actors/player.ts';
import type { Navigator, P3 } from '../../../ai/nav.ts';

/**
 * How far the Conservatory's blind Stalker hears the player's footsteps (ep03-conservatory-overhaul D6): a radius by the
 * floor surface and the gait, scaled by the difficulty and by a louder noise covering him (ep03-conservatory-blackout
 * D6-D7). Pure, so the encounter and anything else that needs the rule share one table.
 */

export type HearingGait = 'crouch' | 'walk' | 'sprint';

/**
 * Hearing radius (m) by surface and gait on Standard. The numbers are tuned in the browser; only their order is the rule
 * (conservatory spec: the walkway is louder than soil, and crouch < walk < sprint on each surface), and that no gait on
 * the forest floor is silent.
 */
export const HEARING_RADII: Readonly<Record<Surface, Readonly<Record<HearingGait, number>>>> = {
  grate: { crouch: 3, walk: 9, sprint: 16 },
  metal: { crouch: 3, walk: 9, sprint: 16 },
  concrete: { crouch: 1.9, walk: 6.5, sprint: 13 },
  rubber: { crouch: 0.5, walk: 3, sprint: 7.5 },
  // Crouched on soil is quiet, never silent: heard only right beside it, a little past its reach.
  soil: { crouch: 1.6, walk: 2.5, sprint: 7 },
  water: { crouch: 2, walk: 6, sprint: 12 },
};

/** The gait of a `player:footstep`: a landing counts as a sprint, the loudest step. */
export function footstepGait(step: { sprint: boolean; crouch?: boolean; landing?: boolean }): HearingGait {
  if (step.landing || step.sprint) return 'sprint';
  return step.crouch ? 'crouch' : 'walk';
}

/** Hearing radius (m) for a step on `surface` at `gait`, times `scale`; 0 means it is never heard. */
export function hearingRadius(surface: Surface, gait: HearingGait, scale = 1): number {
  return HEARING_RADII[surface][gait] * Math.max(0, scale);
}

/**
 * Measure around planting beds and the filter bank only for a sound that
 * could carry that far. A path ending at a wall on this side of the source
 * is not an acoustic opening. The low pipe is an opening for sound even
 * though the tall creature cannot enter it.
 */
export function carriesTo(source: P3, listener: P3, radius: number, nav?: Pick<Navigator, 'direct' | 'findPath'> | null): boolean {
  const distance = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  if (radius <= 0 || Math.abs(source.y - listener.y) > 2.25 || distance(source, listener) > radius) return false;
  if (!nav || nav.direct(listener, source, 0.04)) return true;
  const path = nav.findPath(listener, source, { radius: 0.04 });
  if (!path?.length) return false;
  let prev = listener;
  for (const p of path) {
    radius -= distance(prev, p);
    if (radius < 0) return false;
    prev = p;
  }
  const last = distance(prev, source);
  return last <= radius && (last < 0.1 || nav.direct(prev, source, 0.04));
}

/** Does a listener at `listener` hear this step? At most the radius (a radius of 0 never hears). */
export function hearsFootstep(
  step: { surface: Surface; x: number; y: number; z: number; sprint: boolean; crouch?: boolean; landing?: boolean },
  listener: Readonly<P3>,
  scale = 1,
  nav?: Pick<Navigator, 'direct' | 'findPath'> | null,
): boolean {
  const r = hearingRadius(step.surface, footstepGait(step), scale);
  return carriesTo(step, listener, r, nav);
}
