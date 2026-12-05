/**
 * A door's leaves rattled in their frame (level-kit "A scene can rattle a door", openspec ep02-breach-hide-polish D3):
 * something leaning on the lab's glass door from the spine. The leaves shake a few millimetres across their plane, at
 * an uneven 9-15 Hz, rising fast and dying away over the rattle's seconds. Pure, so it can be tested.
 */

/** Peak sideways shake of the leaves (m). */
export const RATTLE_AMPLITUDE = 0.007;
/** Seconds of a rattle when the event gives none. */
export const RATTLE_SECONDS = 1.2;

/** The leaves' offset across their plane (m) `t` seconds into a rattle of `s` seconds; 0 outside it. */
export function rattleOffset(t: number, s = RATTLE_SECONDS): number {
  if (t <= 0 || t >= s) return 0;
  const rise = Math.min(1, t / 0.06);
  const fall = 1 - t / s;
  const shake = 0.6 * Math.sin(t * 2 * Math.PI * 13) + 0.3 * Math.sin(t * 2 * Math.PI * 9.3 + 1.1) + 0.1 * Math.sin(t * 2 * Math.PI * 21.7 + 2.3);
  return RATTLE_AMPLITUDE * rise * fall * fall * shake;
}
