import { test } from 'node:test';
import assert from 'node:assert/strict';
import { snap, step, type PauseLook } from './pauseLook.ts';

interface Opts {
  reducedMotion?: boolean;
  reducedFlashing?: boolean;
}

/** Step in 10 ms frames for `ms`, returning every state. */
function run(from: PauseLook, target: number, ms: number, opts: Opts = {}): PauseLook[] {
  const out: PauseLook[] = [];
  let s = from;
  for (let t = 0; t < ms; t += 10) {
    s = step(s, { target, dt: 0.01, reducedMotion: !!opts.reducedMotion, reducedFlashing: !!opts.reducedFlashing });
    out.push(s);
  }
  return out;
}
const last = (s: PauseLook[]): PauseLook => s[s.length - 1]!;
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is not ${b}`);

test('rises with an ease-out over 250 ms and stays there', () => {
  const up = run(snap(0), 1, 400);
  const amounts = up.map((s) => s.amount);
  for (let i = 1; i < amounts.length; i++) assert.ok(amounts[i]! >= amounts[i - 1]!, 'never goes back');
  assert.ok(amounts[11]! > 0.6, 'ease-out: well past half way at 120 ms');
  assert.ok(amounts[22]! < 1, 'still arriving at 230 ms');
  close(amounts[25]!, 1, 'arrived by 260 ms');
  close(last(up).amount, 1, 'holds');
});

test('the fringe is one pulse, peaking around 60 ms and gone by 200 ms', () => {
  const up = run(snap(0), 1, 600);
  const fringe = up.map((s) => s.fringe);
  const peak = fringe.indexOf(Math.max(...fringe));
  assert.equal((peak + 1) * 10, 60);
  assert.ok(fringe[peak]! > 0.9);
  assert.ok(fringe.slice(0, 19).every((f) => f > 0), 'on until just before 200 ms');
  for (const f of fringe.slice(20)) close(f, 0, 'gone');
});

test('falls linearly to 0 over 150 ms with no fringe', () => {
  const down = run(snap(1), 0, 300);
  close(down[0]!.amount, 1 - 0.01 / 0.15, 'first frame');
  close(down[6]!.amount, 1 - 0.07 / 0.15, 'linear');
  assert.ok(down[13]!.amount > 0);
  close(down[15]!.amount, 0, 'gone by 160 ms');
  close(last(down).amount, 0, 'holds');
  assert.ok(down.every((s) => s.fringe === 0));
});

test('stays at rest while nothing is paused', () => {
  for (const reducedMotion of [false, true]) {
    const idle = run(snap(0), 0, 200, { reducedMotion });
    assert.ok(idle.every((s) => s.amount === 0 && s.fringe === 0));
  }
});

test('a reversal mid-rise falls from where it is, and a second rise starts from there', () => {
  const part = last(run(snap(0), 1, 50));
  assert.ok(part.amount > 0 && part.amount < 1 && part.fringe > 0);
  const down = run(part, 0, 50);
  assert.ok(down[0]!.amount < part.amount && down[0]!.fringe === 0);
  const mid = last(down);
  assert.ok(mid.amount > 0);
  const again = run(mid, 1, 300);
  assert.ok(again[0]!.amount > mid.amount && again[0]!.amount < mid.amount + 0.2, 'no jump');
  assert.ok(again[2]!.fringe > 0, 'a new pulse');
  close(last(again).amount, 1, 'arrives');
});

test('reduced motion: a plain 150 ms fade both ways, with no fringe', () => {
  const up = run(snap(0), 1, 300, { reducedMotion: true });
  close(up[6]!.amount, 0.07 / 0.15, 'linear');
  assert.ok(up[13]!.amount < 1);
  close(up[15]!.amount, 1, 'up by 160 ms');
  const down = run(last(up), 0, 300, { reducedMotion: true });
  close(down[6]!.amount, 1 - 0.07 / 0.15, 'linear down');
  close(down[15]!.amount, 0, 'down by 160 ms');
  assert.ok([...up, ...down].every((s) => s.fringe === 0));
});

test('reduced flashing: the same rise with no fringe', () => {
  const plain = run(snap(0), 1, 300);
  const calm = run(snap(0), 1, 300, { reducedFlashing: true });
  assert.deepEqual(calm.map((s) => s.amount), plain.map((s) => s.amount));
  assert.ok(calm.every((s) => s.fringe === 0));
});

test('snap jumps to the end state, and stepping from it neither moves nor pulses', () => {
  for (const target of [0, 1]) {
    const s = snap(target);
    assert.equal(s.amount, target);
    assert.equal(s.fringe, 0);
    assert.ok(run(s, target, 100).every((n) => n.amount === target && n.fringe === 0));
  }
});
