import assert from 'node:assert/strict';
import test from 'node:test';
import type { P3 } from '../../../ai/nav.ts';
import { HUNT, Hunter, cutShort, startPoint, type HuntVoice, type LoopPoint } from './hunter.ts';
import { StalkerMover } from './stalkerMover.ts';

// ep03-conservatory-blackout D5-D8: the Stalker's rules, on the mover's stand-in (no model) over open floor.

const P = (x: number, z: number): P3 => ({ x, y: 0, z });
const LOOP: LoopPoint[] = [
  { anchor: 'a', listen: 4, pos: P(0, 0) },
  { anchor: 'b', listen: 0, pos: P(10, 0) },
  { anchor: 'c', listen: 3, pos: P(10, 10) },
  { anchor: 'd', listen: 0, pos: P(0, 10) },
];
const DT = 1 / 30;

function rig(player: P3 | null = null) {
  const body = new StalkerMover(() => 0);
  const voices: HuntVoice[] = [];
  const hunter = new Hunter({ body, plan: (_from, to) => [{ ...to }], direct: () => true, voice: (v) => voices.push(v) });
  hunter.begin(LOOP, player);
  let t = 0;
  /** Run until `until`, or for `seconds`; true when the player was caught. */
  const run = (seconds: number, at: P3 | null = player, opts: { onPad?: boolean; until?: () => boolean } = {}): boolean => {
    const end = t + seconds;
    while (t < end - 1e-9) {
      t += DT;
      body.update(DT);
      if (hunter.update(DT, at, opts.onPad ?? false)) return true;
      if (opts.until?.()) return false;
    }
    return false;
  };
  return { body, hunter, voices, run, now: () => t };
}

test('it walks its loop in order and stands at each listening stop for its time', () => {
  const { hunter, body, run } = rig();
  assert.equal(hunter.mode, 'listen');
  run(3.8);
  assert.ok(Math.hypot(body.pos.x, body.pos.z) < 0.01, 'still listening');
  run(1);
  assert.equal(hunter.mode, 'patrol');
  run(60, null, { until: () => hunter.mode === 'listen' });
  assert.ok(Math.hypot(body.pos.x - 10, body.pos.z - 10) < 0.2, 'through b without stopping, to c');
});

test('one noise never makes it charge: it warns, looks, and goes back to the nearest point of its loop', () => {
  const { hunter, body, voices, run } = rig();
  run(1);
  hunter.hear(P(0, 8));
  assert.equal(hunter.mode, 'warn');
  hunter.hear(P(0, 8.3)); // the same stumble
  assert.equal(hunter.mode, 'warn', 'noises within the grace are one mistake');
  const seen = new Set<string>();
  run(60, null, { until: () => (seen.add(hunter.mode), hunter.mode === 'patrol') });
  assert.deepEqual([...seen], ['warn', 'approach', 'search', 'patrol']);
  assert.ok(!voices.includes('charge'));
  const reached = (): boolean => Math.hypot(body.pos.x, body.pos.z - 10) < 0.2;
  run(8, null, { until: reached });
  assert.ok(reached(), 'the nearest loop point, d');
});

test('a player who freezes after one noise is never touched, however near it was', () => {
  for (const spot of [P(0, 1), P(0, 2), P(0, 5), P(3, 7)]) {
    const { hunter, run } = rig();
    run(1);
    hunter.hear(spot);
    assert.equal(run(HUNT.warnSeconds - 0.1, spot), false, 'it does not catch while it warns');
    if (Math.hypot(spot.x, spot.z) < HUNT.catchRadius) continue;
    const caught = run(30, spot, { until: () => hunter.mode === 'patrol' });
    assert.equal(caught, false, `caught a still player at ${spot.x},${spot.z}`);
  }
});

test('a second noise makes it charge to it, and touching the player then kills', () => {
  const { hunter, run, voices } = rig();
  run(1);
  hunter.hear(P(0, 12));
  run(HUNT.warnGrace + 0.2, P(0, 12));
  hunter.hear(P(2, 12));
  assert.equal(hunter.mode, 'charge');
  assert.equal(run(6, P(2, 12)), true);
  assert.deepEqual(voices.slice(-2), ['charge', 'catch']);

  // Just after the warning counts too, while it looks for the first.
  const b = rig();
  b.run(1);
  b.hunter.hear(P(0, 12));
  b.run(HUNT.warnSeconds + 0.5);
  assert.equal(b.hunter.mode, 'approach');
  b.hunter.hear(P(0, 12));
  assert.equal(b.hunter.mode, 'charge');
});

test('the open valve holds it off for 8 s from anywhere on its loop, and it stays at the tank', () => {
  for (const from of [P(0, 0), P(10, 10)]) {
    const tank = P(from.x, from.z + 10);
    const { hunter, run, now, body } = rig();
    body.place(from, 0);
    const opened = now();
    hunter.lureToTank(tank, P(tank.x, tank.z + 1));
    run(40, null, { until: () => hunter.atTank });
    assert.ok(hunter.atTank);
    assert.ok(now() - opened >= HUNT.lureSeconds - 0.1, `${(now() - opened).toFixed(2)} s`);
    run(120);
    assert.ok(hunter.atTank, 'until the breaker is thrown');
  }
});

test('drawn to the tank it ignores noise, and is dangerous only on the tank\'s own pad', () => {
  const { hunter, run, body } = rig();
  hunter.lureToTank(P(0, 20), P(0, 21));
  hunter.hear(P(1, 1));
  assert.equal(hunter.mode, 'lured');
  assert.equal(hunter.hearing, 0);
  assert.equal(run(40, null, { until: () => hunter.atTank }), false);
  const beside = { x: body.pos.x + 1, y: 0, z: body.pos.z };
  hunter.hear(beside);
  assert.equal(hunter.mode, 'attack');
  assert.equal(run(2, beside, { onPad: false }), false, 'off the pad');
  assert.equal(run(2, beside, { onPad: true }), true, 'on it');
});

test('the electrical box draws it and shocks it: slower for the rest of the section, and fresh after a restart', () => {
  const { hunter, run, body } = rig();
  hunter.drawToBox(P(0, 15), P(0, 16));
  run(30, null, { until: () => hunter.mode === 'shocked' });
  assert.ok(Math.hypot(body.pos.x, body.pos.z - 15) <= HUNT.boxReach + 0.1, 'at the box');
  assert.equal(run(1, { x: body.pos.x, y: 0, z: body.pos.z }), false, 'harmless while it is shocked');
  run(10, null, { until: () => hunter.mode === 'patrol' });
  const pace = (h: Hunter, b: StalkerMover, go: (s: number) => boolean): number => {
    const from = { ...b.pos };
    void h;
    go(1);
    return Math.hypot(b.pos.x - from.x, b.pos.z - from.z);
  };
  assert.ok(Math.abs(pace(hunter, body, (s) => run(s)) - HUNT.patrolSpeed * HUNT.shockedPace) < 0.05);
  hunter.begin(LOOP, null);
  assert.equal(hunter.shocked, false);
  run(4.1);
  assert.ok(Math.abs(pace(hunter, body, (s) => run(s)) - HUNT.patrolSpeed) < 0.05);
});

test('the burst valve holds it for 20 s and halves its hearing for that time', () => {
  const { hunter, run, body } = rig();
  hunter.drawToValve(P(6, 4));
  assert.equal(hunter.hearing, HUNT.valveHearing);
  run(HUNT.valveSeconds - 0.5);
  assert.equal(hunter.mode, 'valve');
  assert.ok(Math.hypot(body.pos.x - 6, body.pos.z - 4) < HUNT.searchRadius + 0.1);
  run(1);
  assert.equal(hunter.mode, 'patrol');
  assert.equal(hunter.hearing, 1);
});

test('the box and the burst valve give whoever set them off time to get clear, however near it is', () => {
  for (const draw of ['drawToBox', 'drawToValve'] as const) {
    const { hunter, run, now, body } = rig();
    body.place(P(0, 0), 0);
    const at = P(0, 8);
    const from = now();
    hunter[draw](at, P(0, 9));
    run(20, null, { until: () => Math.hypot(body.pos.x - at.x, body.pos.z - at.z) <= HUNT.boxReach });
    const took = now() - from;
    // It sets off in time to be there at `drawSeconds`; the last step before the place is within its reach of it.
    assert.ok(took >= HUNT.drawSeconds - HUNT.boxReach / HUNT.chargeSpeed - 0.1 && took < HUNT.drawSeconds + 2, `${draw}: ${took.toFixed(2)} s`);
  }
});

test('a restart puts it at a listening stop at least 12 m from the player', () => {
  const far: LoopPoint[] = [...LOOP, { anchor: 'e', listen: 3, pos: P(30, 0) }, { anchor: 'f', listen: 0, pos: P(40, 0) }];
  assert.equal(far[startPoint(far, P(0, 0))]!.anchor, 'e', 'a place to listen over a farther one it only passes');
  assert.equal(LOOP[startPoint(LOOP, null)]!.anchor, 'a');
});

test('cutShort ends a way the given distance before its end', () => {
  const out = cutShort(P(0, 0), [P(10, 0), P(10, 5)], 7);
  assert.deepEqual(out, [P(8, 0)]);
  assert.deepEqual(cutShort(P(0, 0), [P(2, 0)], 5), [P(0, 0)]);
});
