import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { MapDoor } from './mapModel.ts';
import { buildRoomAdjacency, resolveWorldMarker } from './wayfinding.ts';

// ep01-wayfinding-signs D8: after the drop the marker for the lab-wing objectives leads R03 -> R05 -> R06 -> R07.
test('the marker leads from R03 through R05 and R06 to R07', () => {
  const level = readLevel('slice01') as LevelData;
  const doors: MapDoor[] = level.doors.map((d, i) => ({
    id: d.id,
    rooms: [d.between[0], d.between[1]],
    deck: 0,
    gap: { a: [i, 0], b: [i, 0] },
    center: [i, 0],
    gate: null,
    state: 'closed',
  }));
  const adj = buildRoomAdjacency(doors);
  const from = (room: string): string | undefined =>
    resolveWorldMarker('obj_survive_lab', true, room, { x: 0, y: 0, z: 0 }, ['R07'], { x: 0, y: 0, z: 0 }, adj)?.doorId;
  assert.equal(from('R03'), 'D_R03_R05');
  assert.equal(from('R05'), 'D_R05_R06');
  assert.equal(from('R06'), 'D_R06_R07');
});
