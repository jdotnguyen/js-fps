import assert from 'node:assert/strict';
import test from 'node:test';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { setCommonsLunch } from './commonsLunch.ts';

test('both morning visits resolve the lunch fixtures and the same breakfast service, independently gated', () => {
  const visits = ['slice01', 'mina_morning'].map(id =>
    (readLevel(id) as LevelData).rooms.find(room => room.id === 'R02')!);
  const keys = visits.map(room => {
    setCommonsLunch({
      setLight(id) {
        assert.ok(room.lights?.some(l => l.id === id), id);
        return true;
      },
    }, true);
    return room.props!.filter(p => p.kit === 'commons_breakfast_plate').map(p => p.visualKey);
  });
  assert.ok(keys[0]!.length && keys[0]!.every(Boolean));
  assert.deepEqual(keys[0], keys[1]);
  const gates = visits.map(room => room.props!.find(p => p.kit === 'commons_two_places')!.shownWhen);
  assert.ok(gates.every(Boolean));
  assert.notEqual(gates[0], gates[1]);
});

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
