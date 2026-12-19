import assert from 'node:assert/strict';
import test from 'node:test';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { setCommonsLunch } from './commonsLunch.ts';

test('lunch only controls existing Commons fixtures, preserves station power and restores their initial patterns', () => {
  const commons = (readLevel('slice01') as LevelData).rooms.find(room => room.id === 'R02')!;
  const initial = new Map(commons.lights?.map(light => [light.id, light.pattern]));
  const patterns = new Map(initial);
  for (const lunch of [true, false]) {
    setCommonsLunch({
      setLight(id, pattern, _tint, power) {
        assert.ok(initial.has(id), `unbound Commons light ${id}`);
        assert.equal(power, undefined, `auxiliary power override on ${id}`);
        patterns.set(id, pattern);
        return true;
      },
    }, lunch);
    if (lunch) assert.notDeepEqual(patterns, initial);
  }
  assert.deepEqual(patterns, initial);
});
