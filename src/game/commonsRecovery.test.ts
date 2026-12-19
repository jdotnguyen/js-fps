import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxColliders } from '../actors/motor.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { COMMONS_RECOVERY_ANCHOR, recoverOldCommonsEye } from './commonsRecovery.ts';

const EYE = 1.7;
const CELL = 4;
type Room = { id: string; layout?: { cells?: [number, number][] }; anchors?: { id: string; pos: [number, number, number]; yaw?: number }[] };
const rooms = (readLevel('slice01') as { rooms: Room[] }).rooms;
const r02 = rooms.find((r) => r.id === 'R02')!;
const cells = new Set((r02.layout?.cells ?? []).map(([i, j]) => `${i},${j}`));
const cellOf = (x: number, z: number): string => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
const cpIntro = r02.anchors?.find((a) => a.id === COMMONS_RECOVERY_ANCHOR);

/** The level as the recovery sees it: R02 in its current cells, the cp_intro anchor, and optional solids. */
function query(solids: BoxColliders | null = null) {
  return {
    roomAt: (x: number, _y: number, z: number) => (cells.has(cellOf(x, z)) ? 'R02' : null),
    solids,
    anchor: (id: string) => (id === COMMONS_RECOVERY_ANCHOR && cpIntro ? { pos: { x: cpIntro.pos[0], y: cpIntro.pos[1], z: cpIntro.pos[2] }, yaw: 1 } : null),
    eyeHeight: EYE,
  };
}
const save = (x: number, z: number, y = EYE, level = 'slice01') => ({ level, player: { position: [x, y, z], yaw: 2, pitch: 0.1 } });

test('the recovery lands at a cp_intro anchor that is still a Commons cell', () => {
  assert.ok(cpIntro, 'R02 keeps its cp_intro anchor');
  assert.ok(cells.has(cellOf(cpIntro.pos[0], cpIntro.pos[2])), 'cp_intro stands in a kept R02 cell');
});

test('an old save in a removed Commons corner lands at cp_intro', () => {
  assert.ok(!cells.has(cellOf(16, 23.8)), 'cell (4,6) is no longer R02');
  const r = recoverOldCommonsEye(save(16, 23.8), query());
  assert.deepEqual(r, { position: [cpIntro!.pos[0], cpIntro!.pos[1] + EYE, cpIntro!.pos[2]], yaw: 1, pitch: 0 });
  assert.deepEqual(recoverOldCommonsEye(save(15, 11), query()), r, 'northwest of the first cell centre');
  assert.deepEqual(recoverOldCommonsEye(save(19, 11.5), query()), r, 'removed north wall bay');
});

test('valid positions are kept exactly', () => {
  assert.equal(recoverOldCommonsEye(save(24, 16), query()), null, 'kept aisle in R02');
  assert.equal(recoverOldCommonsEye(save(25.6, 13.4), query()), null, 'the original kitchen spot');
  assert.equal(recoverOldCommonsEye(save(cpIntro!.pos[0], cpIntro!.pos[2]), query()), null, 'the cp_intro spot itself');
  assert.equal(recoverOldCommonsEye(save(16, 23.8, 1.7, 'slice02'), query()), null, 'another level');
  assert.equal(recoverOldCommonsEye(save(60, 40), query()), null, 'outside the old Commons');
  assert.equal(recoverOldCommonsEye(save(35, 20), query()), null, 'east neighbour');
  assert.equal(recoverOldCommonsEye(save(24, 27), query()), null, 'south neighbour');
  assert.equal(recoverOldCommonsEye(save(16, 23.8, 1.7 + 6), query()), null, 'another floor above the Commons');
  assert.equal(recoverOldCommonsEye(save(16, 23.8, 1.7 - 6), query()), null, 'another floor below the Commons');
});

test('a save standing inside a new Commons solid lands at cp_intro, one beside it is kept for the motor to settle', () => {
  const hatch = new BoxColliders([{ min: [28.1, 0, 13], max: [28.6, 1.1, 15] }]);
  assert.ok(cells.has(cellOf(28.3, 13.7)));
  assert.notEqual(recoverOldCommonsEye(save(28.3, 13.7), query(hatch)), null, 'inside the counter');
  assert.equal(recoverOldCommonsEye(save(28.05, 13.7), query(hatch)), null, 'beside it');
  const beam = new BoxColliders([{ min: [20, 3.6, 12], max: [30, 4, 20] }]);
  assert.equal(recoverOldCommonsEye(save(24, 16), query(beam)), null, 'an overhead beam is not a body overlap');
});

test('recovery never changes the source save or invents a landing when the anchor is absent', () => {
  const s = save(16, 23.8);
  const before = JSON.stringify(s);
  assert.equal(recoverOldCommonsEye(s, { roomAt: () => null, eyeHeight: EYE }), null);
  assert.ok(recoverOldCommonsEye(s, query()));
  assert.equal(JSON.stringify(s), before, 'the save is not changed');
});
