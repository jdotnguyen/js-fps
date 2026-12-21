import test from 'node:test';
import assert from 'node:assert/strict';
import { trial, trace } from './roadTrial.ts';

test('trial hints teach failing dials and a successful run commits the paper only once', () => {
  const flags: Record<string, number | string | boolean> = {};
  const bench = trial(flags);
  assert.equal(bench.file(), false);
  bench.set(0, 7);
  bench.assist();
  assert.equal(bench.read()[0], 7);
  assert.equal(bench.run(), 'trialMiss');
  const restored = trial(flags);
  assert.deepEqual(restored.read(), bench.read());
  assert.equal(restored.run(), 'trialRebound');
  assert.equal(restored.run(), 'trialHint');
  restored.assist();
  assert.equal(restored.file(), false);
  assert.equal(restored.run(), 'trialWin');
  for (const t of [0, .25, .5, .9]) assert.equal(trace(t), trace(t, restored.read()));
  assert.equal(restored.file(), true);
  assert.equal(trial(flags).file(), false);
  assert.equal(flags.road_trial_done, true);
  assert.equal('batch47' in flags, false);
});

test('manual adjustment also works from a fresh visit', () => {
  const bench = trial({});
  [6, 4, 8].forEach((v, i) => bench.set(i, v));
  assert.equal(bench.run(), 'trialWin');
});
