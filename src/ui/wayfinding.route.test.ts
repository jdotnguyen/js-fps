import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { MapDoor } from './mapModel.ts';
import { buildMapModel } from './mapModel.ts';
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

// ep02-freight-followups D2: the hall's gate is an open layout edge, not a door, and the route still goes through it.
test('from freight_hall the marker for an objective in the vestibule is the gate opening, not the entry door', () => {
  const level = readLevel('research_wing') as LevelData;
  const model = buildMapModel(level);
  const gate = model.passages.find((p) => p.rooms.includes('freight_hall') && p.rooms.includes('freight_exit_vestibule'));
  assert.ok(gate, 'the hall and the vestibule share an open passage');
  assert.equal(model.passages.some((p) => p.rooms.includes('freight_hall') && !p.rooms.includes('freight_exit_vestibule')), false, 'no other open passage leaves the hall');
  const adj = buildRoomAdjacency(model.doors, model.passages);
  const m = resolveWorldMarker('obj_freight_escape', true, 'freight_hall', { x: 60, y: 0, z: 64 }, ['freight_exit_vestibule'], { x: 71, y: 0, z: 64 }, adj);
  assert.equal(m?.doorId, gate.id);
  assert.notEqual(m?.doorId, 'D_freight_entry');
  assert.ok(Math.abs(m!.pos.x - gate.center[0]) < 1e-6 && Math.abs(m!.pos.z - gate.center[1]) < 1e-6, 'the marker sits on the middle of the shared edge');
  // Without the passages the hall's only way out is the entry door (the playtest bug).
  const old = resolveWorldMarker('obj_freight_escape', true, 'freight_hall', { x: 60, y: 0, z: 64 }, ['freight_exit_vestibule'], { x: 71, y: 0, z: 64 }, buildRoomAdjacency(model.doors));
  assert.equal(old?.doorId, 'D_freight_entry');
});

test('a window (a wall kit on the shared edge) is not an open passage', () => {
  const level = readLevel('research_wing') as LevelData;
  const model = buildMapModel(level);
  for (const p of model.passages) {
    const [a, b] = p.rooms.map((id) => level.rooms.find((r) => r.id === id)!);
    for (const r of [a!, b!]) for (const k of Object.keys(r.layout?.wallOverride ?? {})) {
      assert.ok(!(r.layout?.open ?? []).includes(k), `${r.id} ${k} is both a wall kit and an open edge`);
    }
  }
});
