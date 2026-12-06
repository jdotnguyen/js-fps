import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DebrisBurst, MAX_DEBRIS } from './debrisBurst.ts';

// research-wing "The lobby fire bursts out of the doorway" (openspec ep02-audit-audio-vo D4).

const seeded = (): (() => number) => {
  let s = 7;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
};

test('debris thrown out of a doorway comes to rest on the floor ahead of it, and is gone once its life is over', () => {
  const fx = new DebrisBurst(() => 0, seeded());
  fx.burst({ x: 81.7, y: 1.3, z: 52 }, { x: 1, y: 0.3, z: 0.45 }, 90, 7.5);
  assert.equal(fx.alive, 90);
  for (let k = 0; k < 90; k++) {
    const r = fx.restOf(k);
    assert.equal(r.y, 0, 'on the floor');
    assert.ok(r.x > 81.7, 'out of the doorway, into the spine');
  }
  fx.update(20, 720, 70);
  assert.equal(fx.alive, 0, 'every piece has faded');
  fx.dispose();
});

test('a burst bigger than the pool reuses it instead of growing', () => {
  const fx = new DebrisBurst(() => 0, seeded());
  fx.burst({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, MAX_DEBRIS * 3);
  assert.equal(fx.alive, MAX_DEBRIS);
  fx.dispose();
});
