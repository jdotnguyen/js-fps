import type { LevelData } from './types/level.ts';

/** What a `highlight` reference (`prop:<id>` or `pickup:<id>`) names in a level (ep01-wayfinding-signs D1). */
export interface HighlightHit {
  kind: 'prop' | 'pickup';
  room: string;
}

/**
 * Every piece in `level` a highlight ref names. A prop matches on its top-level `id`, or on `params.id` (the
 * kits that already take one, such as `wall_terminal`). A healthy ref has exactly one hit.
 */
export function highlightHits(level: Pick<LevelData, 'rooms' | 'pickups'>, ref: string): HighlightHit[] {
  const [kind, id] = ref.split(':') as ['prop' | 'pickup', string];
  if (kind === 'pickup') return (level.pickups ?? []).filter((p) => p.id === id).map((p) => ({ kind, room: p.room }));
  return level.rooms.flatMap((r) =>
    (r.props ?? []).filter((p) => (p.id ?? p.params?.['id']) === id).map(() => ({ kind, room: r.id })),
  );
}

/** The room an `anchor:<id>`, `room:<id>` or `door:<id>` target sits in (a door: its first room), or null. */
export function targetRoom(level: Pick<LevelData, 'rooms' | 'doors'>, ref: string): string | null {
  const [kind, id] = ref.split(':') as [string, string];
  if (kind === 'room') return id;
  if (kind === 'door') return level.doors.find((d) => d.id === id)?.between[0] ?? null;
  if (kind === 'anchor') return level.rooms.find((r) => (r.anchors ?? []).some((a) => a.id === id))?.id ?? null;
  return null;
}

/** The part of an objective table `highlightPropRefs` reads. */
export type HighlightRefTable = Record<string, { highlight?: string | undefined; highlights?: readonly string[] | undefined; targetWhenHeld?: { highlight?: string | undefined } | undefined }>;

/** The `prop:<id>` refs the objective tables name (also from `targetWhenHeld`): the placements a level keeps geometry for. */
export function highlightPropRefs(tables: Iterable<HighlightRefTable>): Set<string> {
  const out = new Set<string>();
  for (const table of tables) {
    for (const o of Object.values(table)) {
      for (const ref of [o.highlight, ...(o.highlights ?? []), o.targetWhenHeld?.highlight]) if (ref?.startsWith('prop:')) out.add(ref);
    }
  }
  return out;
}
