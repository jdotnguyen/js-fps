import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../core/rng.ts';
import { impulseResponse, stats } from './dsp.ts';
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

test('freight_hall is opt-in: it resolves by name, and large_hall still falls back to the corridor (ep02-freight-sound-and-escape D4)', () => {
  assert.equal(resolveReverb('freight_hall'), 'freight_hall');
  assert.equal(resolveReverb('large_hall'), 'metal_corridor');
  assert.equal(resolveReverb('Freight_Hall'), 'metal_corridor', 'names are exact');
});

test('freight_hall is longer and darker than the corridor, with a predelay before its tail', () => {
  const hall = REVERB_SPECS.freight_hall;
  const corridor = REVERB_SPECS.metal_corridor;
  assert.ok(hall.rt60 > corridor.rt60);
  assert.ok(hall.shape.cutoff < corridor.shape.cutoff && hall.shape.cutoff < REVERB_SPECS.metal_hall.shape.cutoff);
  const [l, r] = renderReverbIr(SR, 'freight_hall', new Rng('t'));
  const pre = Math.round(hall.shape.predelay * SR);
  assert.ok(pre > 0);
  // The resonance filter must not leak anything into the predelay.
  for (const ch of [l, r]) for (let i = 0; i < pre; i++) assert.equal(ch[i], 0, `sample ${i} before the tail`);
});

test('freight_hall costs no more convolution than the longest preset it joined (reverb budget)', () => {
  // The engine keeps every convolver it has built, and a room change runs two for the crossfade.
  const before = ['metal_corridor', 'metal_hall', 'small_office', 'flooded'] as const;
  const longest = Math.max(...before.map((p) => renderReverbIr(SR, p, new Rng('t'))[0].length));
  assert.ok(renderReverbIr(SR, 'freight_hall', new Rng('t'))[0].length <= longest);
});

test('the presets without a resonance are rendered exactly as the plain impulse response', () => {
  for (const preset of REVERB_PRESETS) {
    const spec = REVERB_SPECS[preset];
    if (spec.resonance) continue;
    const [l] = renderReverbIr(SR, preset, new Rng('t'));
    assert.deepEqual(l, impulseResponse(SR, spec.rt60, new Rng('t').fork(`reverb:${preset}`), spec.shape)[0], preset);
  }
});
