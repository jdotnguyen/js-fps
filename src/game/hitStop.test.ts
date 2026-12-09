import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HIT_STOP_GAP, HIT_STOP_SCALE, HIT_STOP_SECONDS, HitStop, type HitStopState } from './hitStop.ts';

// The head-burst hit-stop (visceral-gore-overhaul D13) as a state machine on a fake clock.

function make(over: Partial<HitStopState> = {}, scale = 1) {
  const clock = { scale };
  const state: HitStopState = { playing: true, paused: false, dead: false, reducedGore: false, ...over };
  const stop = new HitStop({ clock: () => clock, state: () => state });
  return { clock, state, stop };
}

/** Run real time forward in 1/60 s frames. */
function run(stop: HitStop, seconds: number): void {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) stop.tick(1 / 60);
}

test('a stop drops the scale for 40 ms of real time, then restores the scale it found', () => {
  const { clock, stop } = make();
  assert.ok(stop.trigger());
  assert.equal(clock.scale, HIT_STOP_SCALE);
  assert.ok(stop.active);
  run(stop, HIT_STOP_SECONDS - 0.02);
  assert.equal(clock.scale, HIT_STOP_SCALE, 'still held');
  run(stop, 0.1);
  assert.equal(clock.scale, 1, 'restored');
  assert.ok(!stop.active);
});

test('the stop ends on real time even though the game clock is nearly stopped', () => {
  const { clock, stop } = make();
  stop.trigger();
  // The game clock scale is 0.06, but ticks carry real frame time: three 60 Hz frames are 50 ms.
  for (let i = 0; i < 4; i++) stop.tick(1 / 60);
  assert.equal(clock.scale, 1);
});

test('at most one stop per 0.35 s', () => {
  const { clock, stop } = make();
  assert.ok(stop.trigger());
  run(stop, 0.1);
  assert.equal(clock.scale, 1);
  assert.ok(!stop.trigger(), 'a second head in the same blast');
  run(stop, HIT_STOP_GAP);
  assert.ok(stop.trigger(), 'allowed again after the gap');
});

test('none while paused, in a menu, dead, or in reduced gore', () => {
  for (const over of [{ paused: true }, { playing: false }, { dead: true }, { reducedGore: true }]) {
    const { clock, stop } = make(over);
    assert.ok(!stop.trigger(), JSON.stringify(over));
    assert.equal(clock.scale, 1);
    assert.ok(!stop.active);
  }
});

test('none under a scripted scale, and a scripted change during a stop is never overwritten', () => {
  const held = make({}, 0.5);
  assert.ok(!held.stop.trigger(), 'a sequence holds 0.5');
  assert.equal(held.clock.scale, 0.5);

  const { clock, stop } = make();
  stop.trigger();
  clock.scale = 0.3; // a sequence's timeScale lands mid-stop
  run(stop, 0.2);
  assert.equal(clock.scale, 0.3, 'the stop never forces its found scale over it');
  assert.ok(!stop.active);
});

test('cancel restores the scale at once and leaves a changed scale alone', () => {
  const a = make();
  a.stop.trigger();
  a.stop.cancel();
  assert.equal(a.clock.scale, 1);
  assert.ok(!a.stop.active);

  const b = make();
  b.stop.trigger();
  b.clock.scale = 0;
  b.stop.cancel();
  assert.equal(b.clock.scale, 0);
});

test('a stop does nothing without a clock', () => {
  const stop = new HitStop({ clock: () => null, state: () => ({ playing: true, paused: false, dead: false, reducedGore: false }) });
  assert.ok(!stop.trigger());
  stop.tick(1);
});
