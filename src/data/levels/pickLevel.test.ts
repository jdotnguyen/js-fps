import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelIdOf, pickLevel } from './pickLevel.ts';

test('pickLevel: a level id from a json file or a level folder module', () => {
  assert.equal(levelIdOf('../data/levels/kit_test.json'), 'kit_test');
  assert.equal(levelIdOf('../data/episodes/ep01/levels/slice01/slice01.level.ts'), 'slice01');
});

test('pickLevel: finds the one level, names the known ids when none, and both files when two define it', () => {
  const entries = [['kit_test', 'levels/kit_test.json', 1], ['slice01', 'episodes/ep01/levels/slice01', 2]] as const;
  assert.equal(pickLevel(entries, 'slice01'), 2);
  assert.throws(() => pickLevel(entries, 'nope'), { message: "No level 'nope'. Known: kit_test, slice01" });
  assert.throws(() => pickLevel([...entries, ['slice01', 'episodes/ep02/levels/slice01', 3]], 'slice01'), {
    message: "Level 'slice01' is defined twice: episodes/ep01/levels/slice01 and episodes/ep02/levels/slice01",
  });
});
