import type { ObjectiveDef } from '../data/types/objectives.ts';

/** The `highlight` an objective glows now: `targetWhenHeld`'s once its item is carried (ep01-wayfinding-signs D1). */
export function highlightRefOf(o: ObjectiveDef, holds: (item: string) => boolean): string | undefined {
  if (o.targetWhenHeld && holds(o.targetWhenHeld.item)) return o.targetWhenHeld.highlight;
  return o.highlight;
}

/** Every object an objective glows now: its `highlight` and `highlights`, or `targetWhenHeld`'s once its item is carried. */
export function highlightRefsOf(o: ObjectiveDef, holds: (item: string) => boolean): string[] {
  if (o.targetWhenHeld && holds(o.targetWhenHeld.item)) return o.targetWhenHeld.highlight ? [o.targetWhenHeld.highlight] : [];
  return [...(o.highlight ? [o.highlight] : []), ...(o.highlights ?? [])];
}

export interface ActiveHighlight {
  ref: string;
  required: boolean;
}

/**
 * The highlights that glow this frame: each object an active objective names, only while Jay is in the room of the
 * object. A completed objective is no longer in `active`, so it drops out in the same frame; `roomOf` answers null for an
 * object that no longer glows (a document already read).
 */
export function activeHighlights(
  active: readonly ObjectiveDef[],
  holds: (item: string) => boolean,
  playerRoom: string | null,
  roomOf: (ref: string) => string | null,
): ActiveHighlight[] {
  const out: ActiveHighlight[] = [];
  if (!playerRoom) return out;
  for (const o of active) {
    for (const ref of highlightRefsOf(o, holds)) {
      if (roomOf(ref) === playerRoom && !out.some((h) => h.ref === ref)) out.push({ ref, required: o.required });
    }
  }
  return out;
}
