// visor-hud: the panels lag behind the view and jolt on a hit, the same at any frame rate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VisorSpring, type MotionInput } from './visorSpring.ts';

const STEP = 1 / 60;

const input = (over: Partial<MotionInput> = {}): MotionInput => ({ yaw: 0, pitch: 0, bob: 0, scale: 1, reduced: false, ...over });

/** Step at `rate` a second for `seconds`, with the camera where `view` puts it at each moment. */
function run(s: VisorSpring, rate: number, seconds: number, view: (t: number) => Partial<MotionInput> = () => ({}), from = 0): void {
  for (let i = 1; i <= Math.round(seconds * rate); i++) s.step(input(view(from + i / rate)), 1 / rate);
}

function resting(): VisorSpring {
  const s = new VisorSpring();
  s.step(input(), STEP);
  return s;
}

test('Reduced motion keeps the panels at rest', () => {
  const s = resting();
  s.hit({ side: 'L', severity: 1 });
  for (let i = 1; i <= 20; i++) {
    s.step(input({ yaw: -i * 0.2, bob: 0.05, reduced: true }), STEP);
    assert.deepEqual([s.bio, s.ammo], [{ x: 0, y: 0 }, { x: 0, y: 0 }]);
  }
});

test('a frozen scene leaves them where they are', () => {
  const s = resting();
  run(s, 60, 0.1, (t) => ({ yaw: -3 * t }));
  const x = s.bio.x;
  s.step(input({ yaw: -0.3 }), 0);
  assert.equal(s.bio.x, x);
});

test('30 and 144 steps a second move the panels alike', () => {
  // A half-second turn, a hit as it starts, then still. The sample moments fall on a step at both rates.
  const view = (t: number): Partial<MotionInput> => ({ yaw: -2 * Math.min(t, 0.5), pitch: 0.8 * Math.min(t, 0.5) });
  const sample = (rate: number): number[] => {
    const s = resting();
    s.hit({ side: 'L', severity: 0.5 });
    const out: number[] = [];
    let from = 0;
    for (const until of [1 / 6, 0.5, 2 / 3]) {
      run(s, rate, until - from, view, from);
      from = until;
      out.push(s.bio.x, s.bio.y, s.ammo.x, s.ammo.y);
    }
    return out;
  };
  const slow = sample(30);
  const fast = sample(144);
  slow.forEach((v, i) => assert.ok(Math.abs(v - fast[i]!) < 0.05, `sample ${i}: ${v} against ${fast[i]}`));
});
