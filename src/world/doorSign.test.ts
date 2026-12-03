import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../data/levels/readLevel.ts';
import { doorSignProblem, resolveDoorSign } from '../data/doorSigns.ts';
import type { LevelData } from '../data/types/level.ts';
import { WALL_MOUNTED_PROPS } from './kit/types.ts';

const level = readLevel('slice01') as LevelData;
const R02 = level.rooms.find((r) => r.id === 'R02')!;

test('door_sign text comes from the far room: wing as the title, room name beneath when it differs', () => {
  assert.deepEqual(resolveDoorSign(level, 'R02', 'D_R02_R12a'), { title: 'Hydroponics', sub: 'Hydroponics Vestibule' });
  assert.deepEqual(resolveDoorSign(level, 'R02', 'D_R02_R03'), { title: 'Observation Gallery', sub: '' });
  assert.deepEqual(resolveDoorSign(level, 'R02', 'D_R01_R02'), { title: 'Docking Ring', sub: 'Docking Ring Walk' });
});

test('door_sign: an unknown door, or one that does not touch the room, is a problem and throws', () => {
  assert.match(doorSignProblem(level, 'R02', 'D_nope')!, /unknown door/);
  assert.match(doorSignProblem(level, 'R02', 'D_R03_R05')!, /does not touch/);
  assert.match(doorSignProblem(level, 'R02', undefined)!, /needs a "door"/);
  assert.throws(() => resolveDoorSign(level, 'R02', 'D_nope'), /unknown door/);
});

test('R02 has one door_sign per Commons door, all different, each on a door that touches it', () => {
  const doors = level.doors.filter((d) => d.between.includes('R02')).map((d) => d.id).sort();
  const signs = (R02.props ?? []).filter((p) => p.kit === 'door_sign');
  assert.deepEqual(signs.map((p) => p.params?.['door']).sort(), doors);
  const texts = signs.map((p) => JSON.stringify(resolveDoorSign(level, 'R02', p.params?.['door'])));
  assert.equal(new Set(texts).size, texts.length, 'no two signs read the same');
});

test('a wall-mounted door_sign is checked against wall structure (wallClearance.test.ts runs every level)', () => {
  assert.ok(WALL_MOUNTED_PROPS.includes('door_sign'));
});

test('a renamed room changes its sign with no other edit', () => {
  const renamed = structuredClone(level);
  renamed.rooms.find((r) => r.id === 'R12a')!.name = 'Greenhouse Lobby';
  assert.deepEqual(resolveDoorSign(renamed, 'R02', 'D_R02_R12a'), { title: 'Hydroponics', sub: 'Greenhouse Lobby' });
});
