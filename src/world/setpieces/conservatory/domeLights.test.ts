import assert from 'node:assert/strict';
import test from 'node:test';
import { flashingState } from '../../../render/flashing.ts';
import type { SetPieceLevel } from '../types.ts';
import { DOME_LIGHTS, DomeLights, FIRE_LIGHT, GROW_LIGHTS, SPOT_LIGHTS } from './domeLights.ts';

// ep03-conservatory-blackout D2: the blackout only switches the room's own named lights, and honours reduced flashing.

function rig() {
  const lights = new Map<string, { pattern: string; power: number }>([...GROW_LIGHTS.map((id) => [id, { pattern: 'steady', power: 1 }] as const), ...[...SPOT_LIGHTS, FIRE_LIGHT].map((id) => [id, { pattern: 'off', power: 1 }] as const)]);
  const patterns = new Set<string>();
  let ambient: string | null = null;
  const level = {
    setLight: (id: string, pattern: string, _tint?: string, power = 1) => {
      assert.ok(lights.has(id), id);
      lights.set(id, { pattern, power });
      patterns.add(pattern);
      return true;
    },
    setAmbient: (_room: string, preset: string | null) => ((ambient = preset), true),
    setRoomFog: () => true,
  } as unknown as SetPieceLevel;
  const dome = new DomeLights(level, 'R', () => {});
  const run = (s: number): void => {
    for (let t = 0; t < s; t += 1 / 60) dome.update(1 / 60);
  };
  const on = (ids: readonly string[]): number => ids.filter((id) => lights.get(id)!.pattern !== 'off' && lights.get(id)!.power > 0).length;
  return { dome, run, on, patterns, ambient: () => ambient, fire: () => (lights.get(FIRE_LIGHT)!.pattern === 'fire' ? lights.get(FIRE_LIGHT)!.power : 0) };
}

test('the grow lights die one by one, a second of dark follows, then the spots come on; after the blast the dome stays dark but for them and the fire', () => {
  const { dome, run, on, ambient, fire } = rig();
  dome.cut();
  run(DOME_LIGHTS.out / 2);
  assert.ok(on(GROW_LIGHTS) > 1 && on(GROW_LIGHTS) < GROW_LIGHTS.length, 'part way round');
  run(DOME_LIGHTS.out / 2 + 0.3);
  assert.equal(on(GROW_LIGHTS) + on(SPOT_LIGHTS), 0, 'dark');
  assert.equal(ambient(), 'conservatory_dark');
  run(DOME_LIGHTS.gap + DOME_LIGHTS.flicker + 0.2);
  assert.equal(on(SPOT_LIGHTS), 2);
  assert.equal(fire(), 0);
  dome.blast();
  const burst = fire();
  run(DOME_LIGHTS.fireSettle + 1);
  assert.ok(fire() > 0 && fire() < burst, 'the fire burns on, lower than the burst');
  assert.equal(on(GROW_LIGHTS), 0);
  assert.equal(on(SPOT_LIGHTS), 2);
  assert.equal(ambient(), 'conservatory_dark');
  dome.snap(false);
  assert.equal(on(GROW_LIGHTS), GROW_LIGHTS.length, 'a restart from before the cut is lit again');
  assert.equal(on(SPOT_LIGHTS) + fire(), 0);
  assert.equal(ambient(), null);
});

test('with reduced flashing nothing flickers and the fire eases up; a snap mid-ease wins', () => {
  flashingState.reduced = true;
  try {
    const { dome, run, on, patterns, fire } = rig();
    dome.cut();
    run(6);
    assert.equal(on(SPOT_LIGHTS), 2);
    assert.equal(on(GROW_LIGHTS), 0);
    assert.deepEqual([...patterns].sort(), ['off', 'steady']);
    dome.blast();
    run(0.05);
    assert.ok(fire() < DOME_LIGHTS.fire / 2, 'not at once');
    run(1);
    dome.snap(false);
    run(6);
    assert.equal(on(GROW_LIGHTS), GROW_LIGHTS.length);
    assert.equal(on(SPOT_LIGHTS) + fire(), 0);
  } finally {
    flashingState.reduced = false;
  }
});
