import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdsStill, lapPath, PacingRoute, RoarClock, ROAR_QUIET_GAP } from './pacers.ts';

// spec scenery-creatures (openspec ep02-vault-checkpoint D5, D6): laps and pauses, and when a pacer roars.

const fixed = (v: number) => () => v;

test('a lap closes the route back to its start; two points make a there-and-back', () => {
  assert.deepEqual(lapPath(['a', 'b', 'c', 'd']), ['a', 'b', 'c', 'd', 'a']);
  assert.deepEqual(lapPath(['a', 'b']), ['a', 'b', 'a']);
});

test('a route of one point holds the creature still there; two or more make it walk', () => {
  assert.equal(holdsStill(['rest']), true);
  assert.deepEqual(lapPath(['rest']), ['rest']);
  assert.equal(holdsStill(['a', 'b']), false);
});

test('the first lap starts after half a pause, the next after the body stands and a full pause', () => {
  const r = new PacingRoute([2, 4], fixed(0.5)); // pause 3 s, first wait 1.5 s
  assert.equal(r.update(1.0, true), false);
  assert.equal(r.update(0.6, true), true, 'first lap after 1.5 s');
  // Walking: nothing new while the body walks, however long.
  for (let i = 0; i < 100; i++) assert.equal(r.update(0.5, false), false);
  // It stands: a full 3 s pause, then the next lap.
  assert.equal(r.update(0.1, true), false);
  assert.equal(r.update(2.8, true), false);
  assert.equal(r.update(0.2, true), true);
  r.reset();
  assert.equal(r.update(1.4, true), false, 'a reset waits half a pause again');
  assert.equal(r.update(0.2, true), true);
});

test('a roar falls due within its interval only while shown and near', () => {
  const c = new RoarClock([20, 40], 15, fixed(0)); // every 20 s
  const near = { shown: true, distance: 10, speaking: false };
  assert.equal(c.update(19, near), false);
  // Away from it, or hidden, the clock holds.
  assert.equal(c.update(30, { ...near, distance: 30 }), false);
  assert.equal(c.update(30, { ...near, shown: false }), false);
  assert.equal(c.update(1.5, near), true, 'roars once 20 s near have passed');
  assert.equal(c.update(1, near), false, 'and starts a new interval');
});

test('never over dialogue, nor within the quiet gap after a line', () => {
  const c = new RoarClock([5, 5], 15, fixed(0));
  const ctx = { shown: true, distance: 5, speaking: true };
  assert.equal(c.update(6, ctx), false, 'due, but someone is speaking');
  assert.equal(c.update(ROAR_QUIET_GAP - 0.5, { ...ctx, speaking: false }), false, 'still inside the gap');
  assert.equal(c.update(0.6, { ...ctx, speaking: false }), true, 'once the gap has passed');
});

// openspec ep02-wing-breach D6: a hide asked for while the player watches waits until he looks away.
test('a pacer told to hide while watched stays until it is out of view, then goes for good', async () => {
  const { pacerDrawn } = await import('./pacers.ts');
  assert.equal(pacerDrawn({ shown: true, roomDrawn: true, wasDrawn: false, inView: true }), true);
  assert.equal(pacerDrawn({ shown: true, roomDrawn: false, wasDrawn: true, inView: true }), false, 'never drawn with its room hidden');
  assert.equal(pacerDrawn({ shown: false, roomDrawn: true, wasDrawn: true, inView: true }), true, 'watched: stays');
  assert.equal(pacerDrawn({ shown: false, roomDrawn: true, wasDrawn: true, inView: false }), false, 'looked away: gone');
  assert.equal(pacerDrawn({ shown: false, roomDrawn: true, wasDrawn: false, inView: true }), false, 'once gone, it does not come back into view');
});
