import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../core/rng.ts';
import { stats } from './dsp.ts';
import { REVERB_PRESETS, REVERB_SPECS, renderReverbIr, resolveReverb } from './reverb.ts';

const SR = 22050;

for (const preset of REVERB_PRESETS) {
  test(`${preset}: finite, bounded, deterministic, decays`, () => {
    const [l, r] = renderReverbIr(SR, preset, new Rng('t'));
    for (const ch of [l, r]) {
      for (let i = 0; i < ch.length; i++) assert.ok(Number.isFinite(ch[i]), `NaN at ${i}`);
      assert.ok(stats(ch).peak <= 1.5, `peak ${stats(ch).peak}`);
      assert.ok(stats(ch).rms > 0.001, 'silent');
      const tail = ch.subarray(ch.length - Math.round(SR * 0.05));
      assert.ok(stats(tail).rms < 0.01, 'tail has not decayed');
    }
    assert.deepEqual(l, renderReverbIr(SR, preset, new Rng('t'))[0]);
  });
}

test('predelay delays the tail onset', () => {
  const [l] = renderReverbIr(SR, 'metal_hall', new Rng('t'));
  const pre = Math.round(REVERB_SPECS.metal_hall.shape.predelay * SR);
  for (let i = 0; i < pre; i++) assert.equal(l[i], 0);
});

test('resolveReverb falls back to the corridor for unknown or missing names', () => {
  assert.equal(resolveReverb(undefined), 'metal_corridor');
  assert.equal(resolveReverb('cathedral'), 'metal_corridor');
  assert.equal(resolveReverb('flooded'), 'flooded');
});
