import type { Surface } from '../../../actors/player.ts';
import type { P3 } from '../../../ai/nav.ts';

/**
 * How far the Conservatory's blind Stalker hears the player's footsteps (ep03-conservatory-overhaul D6): a radius by the
 * floor surface and the gait, cut down while the mist sprinklers run. Pure, so the encounter and anything else that
 * needs the rule (Giles's whispers, a hint) share one table.
 */

export type HearingGait = 'crouch' | 'walk' | 'sprint';

/**
 * Hearing radius (m) by surface and gait, before the mist. The numbers are tuned in the browser; only their order is
 * the rule (conservatory spec: the walkway is louder than soil, and crouch < walk < sprint on each surface).
 */
export const HEARING_RADII: Readonly<Record<Surface, Readonly<Record<HearingGait, number>>>> = {
  grate: { crouch: 3, walk: 9, sprint: 16 },
  metal: { crouch: 3, walk: 9, sprint: 16 },
  concrete: { crouch: 1, walk: 4, sprint: 9 },
  rubber: { crouch: 0.5, walk: 3, sprint: 7.5 },
  soil: { crouch: 0, walk: 2.5, sprint: 7 },
  water: { crouch: 2, walk: 6, sprint: 12 },
};

/** While the mist runs it masks walking and crouching; a sprint is still heard this close (m). */
export const MIST_SPRINT_RADIUS = 2;

/** The gait of a `player:footstep`: a landing counts as a sprint, the loudest step. */
export function footstepGait(step: { sprint: boolean; crouch?: boolean; landing?: boolean }): HearingGait {
  if (step.landing || step.sprint) return 'sprint';
  return step.crouch ? 'crouch' : 'walk';
}

/** Hearing radius (m) for a step on `surface` at `gait`; 0 means it is never heard. */
export function hearingRadius(surface: Surface, gait: HearingGait, inMist: boolean): number {
  if (inMist) return gait === 'sprint' ? Math.min(MIST_SPRINT_RADIUS, HEARING_RADII[surface].sprint) : 0;
  return HEARING_RADII[surface][gait];
}

/** Does a listener at `listener` hear this step? Straight-line distance, at most the radius (a radius of 0 never hears). */
export function hearsFootstep(
  step: { surface: Surface; x: number; y: number; z: number; sprint: boolean; crouch?: boolean; landing?: boolean },
  listener: Readonly<P3>,
  inMist: boolean,
): boolean {
  const r = hearingRadius(step.surface, footstepGait(step), inMist);
  if (r <= 0) return false;
  return Math.hypot(step.x - listener.x, step.y - listener.y, step.z - listener.z) <= r;
}
