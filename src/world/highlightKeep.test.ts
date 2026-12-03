import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLevel } from './headlessSlice.ts';

// ep01-wayfinding-signs D2/D3: a placement an objective names keeps its geometry past the room merge, and dispose frees it.
test('a highlighted prop keeps its geometry through the room merge; unnamed props keep none; dispose releases it', () => {
  const { level } = loadLevel('slice01', { highlights: new Set(['prop:hydro_workstation', 'prop:r10_main', 'prop:hale_desk']) });
  const hydro = level.highlightSource('prop:hydro_workstation');
  assert.ok(hydro, 'hydro workstation kept');
  assert.equal(hydro.room, 'R12b');
  assert.ok(hydro.parts.length > 0, 'static parts kept');
  for (const part of hydro.parts) {
    assert.ok(part.geometry.getAttribute('position').count > 0, 'geometry still has its vertices after the merge');
    assert.ok(part.matrix.elements.some((e) => e !== 0));
  }
  assert.ok(level.highlightSource('prop:hale_desk'), 'desk kept');
  const valve = level.highlightSource('prop:r10_main')!;
  assert.ok(valve.parts.length + valve.live.length > 0, 'valve kept (static or live)');
  assert.equal(level.highlightSource('prop:r06_power_box'), null, 'not named, so not kept');
  level.dispose();
  assert.equal(level.highlightSource('prop:hydro_workstation'), null, 'released with the level');
});

test('a level built with no highlights keeps nothing', () => {
  const { level } = loadLevel('slice01');
  assert.equal(level.highlightSource('prop:hydro_workstation'), null);
  level.dispose();
});
