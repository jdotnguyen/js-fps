/**
 * The pick tolerance (openspec examine-objects, task 5.4 follow-up): the part under the exact screen centre is the target
 * when it can act; otherwise the nearest part that can act within a small screen-space distance is, so a small off-centre
 * stud or a dial seen at a slant does not need the dot dead on it. Pure: the ray casts sit behind `cast`, so the rule runs
 * headless in tests and occlusion is whatever the casts say (a part on the far side of the object is never reached).
 */

/** How far from the centre a part still counts, as a fraction of the screen's height. */
export const PICK_TOLERANCE = 0.03;
/** Rings of rays out to the tolerance, nearest first, and rays per ring. */
export const PICK_RINGS = 3;
export const PICK_STEPS = 12;

export interface PickOptions {
  /** The part a ray through normalised device coordinates (-1..1, y up) hits first, or null. */
  cast(x: number, y: number): string | null;
  /** Whether a part can act now. */
  actable(part: string): boolean;
  /** Screen width over height. */
  aspect: number;
  tolerance?: number;
}

/** The ray offsets in NDC, nearest ring first (the centre excluded). */
export function pickOffsets(aspect: number, tolerance = PICK_TOLERANCE): Array<{ x: number; y: number; distance: number }> {
  const out: Array<{ x: number; y: number; distance: number }> = [];
  for (let ring = 1; ring <= PICK_RINGS; ring++) {
    const fraction = (tolerance * ring) / PICK_RINGS;
    for (let k = 0; k < PICK_STEPS; k++) {
      const a = (k / PICK_STEPS) * Math.PI * 2;
      // A screen height is 2 in NDC; the width is that times the aspect, so x is squeezed by it.
      out.push({ x: (Math.cos(a) * fraction * 2) / aspect, y: Math.sin(a) * fraction * 2, distance: fraction });
    }
  }
  return out;
}

/** The part to target: the centre's own if it can act, else the nearest actable within the tolerance, else what the centre hit. */
export function pickWithTolerance(o: PickOptions): string | null {
  const centre = o.cast(0, 0);
  if (centre !== null && o.actable(centre)) return centre;
  for (const at of pickOffsets(o.aspect, o.tolerance)) {
    const part = o.cast(at.x, at.y);
    if (part !== null && o.actable(part)) return part;
  }
  return centre;
}
