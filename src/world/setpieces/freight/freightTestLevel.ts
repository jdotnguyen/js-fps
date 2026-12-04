/**
 * Freight storage for tests (ep02-research-wing D4): the three freight rooms of `research_wing` as a level of their own, so a
 * test builds the hall without the rest of the station. `authored` turns them back to the frame the hall was authored
 * in, (x, z) -> (68 - x, 76 - z) with yaws and rotations turned 180 degrees: the turn that placed it in the station is
 * its own inverse. Tests of the hall's geometry use that frame; tests of the set piece, which works in station
 * coordinates, use the hall where it stands.
 */
import { assembleLevel, type LevelParts } from '../../../data/levels/assembleLevel.ts';
import { readLevelParts } from '../../../data/levels/readLevel.ts';

export const FREIGHT_ROOMS = ['freight_entry_hall', 'freight_hall', 'freight_exit_vestibule'] as const;

type V3 = [number, number, number];
type Json = Record<string, unknown>;

const turnX = (x: number): number => 68 - x;
const turnZ = (z: number): number => 76 - z;
const turnPoint = ([x, y, z]: V3): V3 => [turnX(x), y, turnZ(z)];
const turnDeg = (a: number): number => {
  const r = (((a + 180) % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
};
const cellX = (x: number): number => 17 - x;
const cellZ = (z: number): number => 19 - z;
const SIDE: Record<string, string> = { n: 's', s: 'n', e: 'w', w: 'e' };
const turnEdge = (e: string): string => {
  const [x, z, side] = e.split(',');
  return `${cellX(Number(x))},${cellZ(Number(z))},${SIDE[side!]}`;
};

function turnRoom(room: Json): Json {
  const r = structuredClone(room);
  const layout = r['layout'] as Json | undefined;
  if (layout) {
    layout['cells'] = (layout['cells'] as Array<[number, number]>).map(([x, z]) => [cellX(x), cellZ(z)]);
    if (layout['fixtures']) layout['fixtures'] = (layout['fixtures'] as Array<[number, number]>).map(([x, z]) => [cellX(x), cellZ(z)]);
    if (layout['open']) layout['open'] = (layout['open'] as string[]).map(turnEdge);
    if (layout['wallOverride']) {
      layout['wallOverride'] = Object.fromEntries(
        Object.entries(layout['wallOverride'] as Record<string, string>).map(([edge, kit]) => [turnEdge(edge), kit]),
      );
    }
  }
  const atmosphere = r['atmosphere'] as Json | undefined;
  if (atmosphere?.['capture']) atmosphere['capture'] = turnPoint(atmosphere['capture'] as V3);
  for (const p of (r['props'] as Json[] | undefined) ?? []) {
    p['pos'] = turnPoint(p['pos'] as V3);
    p['rot'] = turnDeg((p['rot'] as number | undefined) ?? 0);
  }
  for (const a of (r['anchors'] as Json[] | undefined) ?? []) {
    a['pos'] = turnPoint(a['pos'] as V3);
    if (a['yaw'] !== undefined) a['yaw'] = turnDeg(a['yaw'] as number);
  }
  for (const t of (r['triggers'] as Json[] | undefined) ?? []) {
    const [[x0, y0, z0], [x1, y1, z1]] = t['box'] as [V3, V3];
    t['box'] = [
      [turnX(x1), y0, turnZ(z1)],
      [turnX(x0), y1, turnZ(z0)],
    ];
  }
  return r;
}

/** The freight rooms as a level: where they stand in the station, or turned back to the frame they were authored in. */
export function freightLevel(frame: 'station' | 'authored') {
  const all = readLevelParts('research_wing');
  const keep = new Set<string>(FREIGHT_ROOMS);
  const turn = frame === 'authored';
  const level = all.level as Json;
  const checkpoints = (level['checkpoints'] as Json[]).filter((c) => keep.has(c['room'] as string)).map((c) => structuredClone(c));
  const doors = ((all.doors as Json)['doors'] as Json[]).filter((d) => (d['between'] as string[]).every((id) => keep.has(id))).map((d) => structuredClone(d));
  if (turn) {
    for (const c of checkpoints) {
      c['pos'] = turnPoint(c['pos'] as V3);
      c['yaw'] = turnDeg(c['yaw'] as number);
    }
    for (const d of doors) {
      const [x, deck, z] = d['cell'] as V3;
      d['cell'] = [cellX(x), deck, cellZ(z)];
      d['rot'] = (((d['rot'] as number) + 180) % 360);
    }
  }
  const start = checkpoints.find((c) => c['id'] === 'cp_freight_entry')!;
  const parts: LevelParts = {
    level: { id: 'research_wing', name: 'Freight Storage', seed: level['seed'], playerStart: { room: 'freight_entry_hall', pos: start['pos'], yaw: start['yaw'] }, rooms: [...FREIGHT_ROOMS], checkpoints },
    doors: { doors, vents: [] },
    rooms: Object.fromEntries(FREIGHT_ROOMS.map((id) => [id, turn ? turnRoom(all.rooms[id] as Json) : all.rooms[id]])),
  };
  return assembleLevel(parts);
}
