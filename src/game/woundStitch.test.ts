import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLEED, KNOT, STITCH_COUNT, STITCH_CUES, WoundStitch, stitchMarks, type Point, type StitchEvent } from './woundStitch.ts';

/** Plays the scene like a person: moves, presses, lets go. `pace` is the seconds idled between two actions. */
class Hand {
  readonly s = new WoundStitch();
  readonly events: StitchEvent[] = [];
  at: Point = { x: 0, y: 0 };
  readonly dt: number;

  constructor(dt = 1 / 60) {
    this.dt = dt;
  }

  step(held: boolean, pressed = false): void {
    this.events.push(...this.s.update(this.dt, { ...this.at, held, pressed }));
  }

  idle(seconds: number): void {
    for (let t = 0; t < seconds; t += this.dt) this.step(false);
  }

  wipe(): void {
    for (let row = 0; row < 7 && this.s.step === 'wipe'; row++) {
      for (let k = 0; k <= 20 && this.s.step === 'wipe'; k++) {
        this.at = { x: (row % 2 ? 1 : -1) * (1 - k / 10), y: -0.36 + row * 0.12 };
        this.step(true, k === 0);
      }
      this.step(false);
    }
  }

  holdUntil(done: () => boolean, limit = 10): void {
    this.step(true, true);
    for (let t = 0; t < limit && !done(); t += this.dt) this.step(true);
    this.step(false);
  }

  pinch(): void {
    this.at = BLEED;
    this.holdUntil(() => this.s.step !== 'pinch');
  }

  place(): void {
    const marks = stitchMarks(this.s.stitches);
    this.at = marks.in;
    this.step(true, true);
    this.step(false);
    this.at = marks.out;
    this.step(true, true);
    this.step(false);
  }

  waitBreath(out: boolean): void {
    // The start of the wanted half, so a whole pull fits in it.
    while (this.s.breathingOut === out) this.step(false);
    while (this.s.breathingOut !== out) this.step(false);
  }

  stitch(): void {
    const before = this.s.stitches;
    this.place();
    this.waitBreath(true);
    this.holdUntil(() => this.s.stitches > before);
  }

  cues(): string[] {
    return this.events.flatMap((e) => (e.kind === 'cue' ? [e.cue] : []));
  }

  finish(pace = 0): void {
    this.idle(pace);
    this.wipe();
    this.idle(pace);
    this.pinch();
    for (let i = 0; i < STITCH_COUNT; i++) {
      this.idle(pace);
      this.stitch();
    }
    this.at = KNOT;
    this.idle(pace + 0.1);
    this.holdUntil(() => this.s.step === 'done');
  }
}

test('the whole scene can be played, at any speed and step rate, and every cue comes once and in order', () => {
  for (const [pace, dt] of [[0, 1 / 60], [12, 1 / 60], [1, 1 / 20]] as const) {
    const h = new Hand(dt);
    h.finish(pace);
    assert.equal(h.s.step, 'done');
    assert.deepEqual(h.cues(), [...STITCH_CUES]);
  }
});

test('the last cue is the end of the fourth stitch', () => {
  const h = new Hand();
  h.wipe();
  h.pinch();
  for (let i = 0; i < 3; i++) h.stitch();
  assert.equal(h.cues().at(-1), 'stitch4');
  h.stitch();
  assert.equal(h.s.stitches, 4);
  assert.equal(h.cues().at(-1), 'stitch5');
});

test('nothing is done before its step: no stitch before the pinch, no pinch before the wiping, no knot before the stitches', () => {
  const h = new Hand();
  h.at = BLEED;
  h.step(true, true);
  h.step(false);
  assert.equal(h.s.step, 'wipe');
  h.wipe();
  h.place();
  assert.equal(h.s.step, 'pinch');
  assert.equal(h.s.stitches, 0);
  assert.deepEqual(h.s.target, BLEED);
  h.pinch();
  h.at = KNOT;
  h.holdUntil(() => false, 3);
  assert.equal(h.s.step, 'stitch');
  assert.equal(h.s.stitches, 0);
});

test('the needle goes in at its own mark and comes out at the other', () => {
  const h = new Hand();
  h.wipe();
  h.pinch();
  h.at = stitchMarks(0).out;
  h.step(true, true);
  h.step(false);
  assert.equal(h.s.phase, 'in');
  h.at = stitchMarks(3).in;
  h.step(true, true);
  assert.equal(h.s.phase, 'in');
});

test('pulling as she breathes in makes her flinch: that stitch is placed again, the earlier ones stay, no cue repeats', () => {
  const h = new Hand();
  h.wipe();
  h.pinch();
  h.stitch();
  h.stitch();
  const cues = h.cues();
  h.place();
  h.waitBreath(false);
  h.holdUntil(() => h.s.flinch > 0, 1);
  assert.ok(h.events.some((e) => e.kind === 'flinch' && e.stitch === 2));
  assert.equal(h.s.stitches, 2);
  assert.equal(h.s.phase, 'in');
  assert.deepEqual(h.cues(), cues);
  h.idle(1);
  h.stitch();
  assert.equal(h.s.stitches, 3);
  assert.deepEqual(h.cues(), [...cues, 'stitch4']);
});

test('holding the needle down from the far mark never pulls by accident', () => {
  const h = new Hand();
  h.wipe();
  h.pinch();
  const marks = stitchMarks(0);
  h.at = marks.in;
  h.step(true, true);
  h.at = marks.out;
  for (let t = 0; t < 10; t += h.dt) h.step(true);
  assert.equal(h.s.phase, 'pull');
  assert.ok(!h.events.some((e) => e.kind === 'flinch' || e.kind === 'pulled'));
});

test('left alone for two minutes, nothing is lost and the same step waits', () => {
  const h = new Hand();
  h.wipe();
  h.pinch();
  h.stitch();
  h.place();
  const events = h.events.length;
  h.idle(120);
  assert.equal(h.s.step, 'stitch');
  assert.equal(h.s.stitches, 1);
  assert.equal(h.s.phase, 'pull');
  assert.equal(h.events.length, events);
});

test('skipping ends as finishing does, and fires no late cue', () => {
  const h = new Hand();
  h.step(false);
  h.s.skip();
  assert.equal(h.s.step, 'done');
  assert.equal(h.s.stitches, STITCH_COUNT);
  assert.deepEqual(h.s.update(1, { x: 0, y: 0, held: true, pressed: true }), []);
});
