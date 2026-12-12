import { test } from 'node:test';
import assert from 'node:assert/strict';
import kitTest from '../levels/kit_test.json' with { type: 'json' };
import { validate } from '../../core/validate.ts';
import { levelValidator, type KitIds, type LevelData } from './level.ts';

// openspec examine-objects task 5.4, spec "Examinables are placed in room data": an unknown object id or a duplicate
// examinable id fails loading, naming the room and the id.

const level = kitTest as unknown as LevelData;
const kits: KitIds = {
  structure: new Set(level.rooms.flatMap((r) => r.pieces.map((p) => p.kit))),
  prop: new Set(level.rooms.flatMap((r) => (r.props ?? []).map((p) => p.kit))),
};
const check = (raw: unknown): LevelData => validate(levelValidator(kits, { items: new Set(['card_l2', 'vent_driver', 'ops_release']) }), raw, 'kit_test');

/** kit_test with these examinables set on its first two rooms (the first room's, then the second's). */
function withExaminables(...lists: Array<Array<Record<string, unknown>>>): Record<string, any> {
  const c = structuredClone(kitTest) as Record<string, any>;
  lists.forEach((list, i) => {
    c['rooms'][i].examinables = list;
  });
  return c;
}

test('a room places an examinable by object id, with position, yaw, pitch, roll and a hide flag', () => {
  const lv = check(withExaminables([{ id: 'holder_1', object: 'id_holder', pos: [1, 0.8, 12], yaw: 30, pitch: -90, roll: 5, hideFlag: 'gone' }]));
  assert.deepEqual(lv.rooms[0]!.examinables?.[0], { id: 'holder_1', object: 'id_holder', pos: [1, 0.8, 12], yaw: 30, pitch: -90, roll: 5, hideFlag: 'gone' });
});

test('an unknown object id fails loading, naming the room, the examinable and the id', () => {
  assert.throws(() => check(withExaminables([{ id: 'thing', object: 'no_such_object', pos: [0, 1, 12] }])), (err: Error) => {
    assert.match(err.message, /room "R01"/);
    assert.match(err.message, /examinable "thing"/);
    assert.match(err.message, /unknown object "no_such_object"/);
    return true;
  });
});

test('an examinable id is unique across the level, not only within a room', () => {
  const a = { id: 'same', object: 'id_holder', pos: [0, 1, 12] };
  assert.throws(() => check(withExaminables([a], [{ ...a, object: 'padlock3', pos: [0, 1, 0] }])), /duplicate examinable id "same"/);
  assert.doesNotThrow(() => check(withExaminables([a], [{ ...a, id: 'other', pos: [0, 1, 0] }])));
});

test('the object ids can be given (a level validator for another set of objects)', () => {
  const raw = withExaminables([{ id: 'x', object: 'custom', pos: [0, 1, 12] }]);
  assert.doesNotThrow(() => validate(levelValidator(kits, { items: new Set(['card_l2', 'vent_driver', 'ops_release']), examineObjects: new Set(['custom']) }), raw, 'kit_test'));
  assert.throws(() => check(raw), /unknown object "custom"/);
});
