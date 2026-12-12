/**
 * Targeting magnetism (openspec examine-objects D4): the part under the exact screen centre is the target when it can act;
 * otherwise the actable part that shows the camera a surface (the first thing a ray toward it meets, struck on a face
 * turned to the eye) and lies nearest the centre on screen, within `PICK_REACH` of the screen's height, is. The object
 * turns about its own centre, so an off-centre part (the ID holder's back stud) would otherwise need a steep turn to come
 * under the dot. Objects have few parts, so the nearest one is never in doubt.
 *
 * Pure: the ray casts and the sample points on the parts sit behind `cast` and `points`, so the rule runs headless in
 * tests and occlusion is whatever the casts say (a part on the far side of the object is never reached).
 */

/** How far from the centre a part still counts, as a fraction of the screen's height. */
export const PICK_REACH = 0.15;

/** What a ray through normalised device coordinates (-1..1, y up) meets first. */
export interface PickHit {
  part: string;
  /** The surface struck faces the eye. */
  facing: boolean;
}

/** A point on a part, projected to normalised device coordinates. */
export interface PickPoint {
  part: string;
  x: number;
  y: number;
}

export interface PickOptions {
  /** The part a ray through normalised device coordinates hits first, or null. */
  cast(x: number, y: number): PickHit | null;
  /** Sample points on the parts (several per part; only actable ones are tried). */
  points: Iterable<PickPoint>;
  /** Whether a part can act now. */
  actable(part: string): boolean;
  /** Screen width over height. */
  aspect: number;
  reach?: number;
}

/** Distance from the screen centre in screen heights (a screen height is 2 in NDC, its width that times the aspect). */
export function screenDistance(x: number, y: number, aspect: number): number {
  return Math.hypot((x * aspect) / 2, y / 2);
}

/** The part to target: the centre's own if it can act, else the nearest actable one in view within the reach, else what the centre hit. */
export function pickNearest(o: PickOptions): string | null {
  const centre = o.cast(0, 0);
  if (centre !== null && o.actable(centre.part)) return centre.part;
  let best: string | null = null;
  let bestDistance = o.reach ?? PICK_REACH;
  for (const p of o.points) {
    if (!o.actable(p.part)) continue;
    const d = screenDistance(p.x, p.y, o.aspect);
    if (d > bestDistance || (best !== null && d === bestDistance)) continue;
    const hit = o.cast(p.x, p.y);
    if (hit === null || hit.part !== p.part || !hit.facing) continue;
    best = p.part;
    bestDistance = d;
  }
  return best ?? centre?.part ?? null;
}
