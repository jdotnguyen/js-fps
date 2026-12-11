import assert from 'node:assert/strict';
import test from 'node:test';
import { HIDE_NEAR, HIDE_SETTLE, Hiding } from './hiding.ts';
import type { StealthStep } from './steps.ts';

// ep03-conservatory-blackout D9, spec conservatory "Giles splits off and shadows the Stalker during stealth".

const P = (x: number, z: number) => ({ x, y: 0, z });
const PLACES: Record<StealthStep, readonly [ReturnType<typeof P>, ReturnType<typeof P>]> = {
  lights: [P(0, 0), P(0, 12)],
  tank: [P(30, 0), P(30, 12)],
  breaker: [P(60, 0), P(60, 12)],
};
const make = () => new Hiding((s) => PLACES[s]);

test('he goes to the step\'s place and stays there while the Stalker keeps its distance', () => {
  const h = make();
  assert.deepEqual(h.update(0.1, 'lights', P(5, 5), P(20, 20)), PLACES.lights[0]);
  for (let t = 0; t < 120; t++) {
    // It walks a circle just outside his reach.
    const a = t / 10;
    assert.equal(h.update(0.5, 'lights', P(0, 0), P(Math.cos(a) * (HIDE_NEAR + 0.1), Math.sin(a) * (HIDE_NEAR + 0.1))), null);
  }
  assert.deepEqual(h.update(0.1, 'tank', P(0, 0), P(0, -20)), PLACES.tank[0], 'a new step, a new place');
  assert.equal(h.update(0.1, 'tank', P(10, 0), P(0, -20)), null, 'told once');
});

test('the Stalker coming close sends him to his fallback, and only if that is farther from it', () => {
  const h = make();
  h.update(0.1, 'lights', P(0, 0), P(0, -30));
  assert.equal(h.update(0.1, 'lights', P(0, 0), P(0, -3)), null, 'not before he has settled');
  assert.equal(h.update(HIDE_SETTLE, 'lights', P(0, 0), P(0, 5)), PLACES.lights[1]);
  assert.equal(h.update(HIDE_SETTLE, 'lights', P(0, 12), P(0, 11)), PLACES.lights[0], 'and back, followed there');
  assert.equal(h.update(HIDE_SETTLE, 'lights', P(0, 4), P(0, 8)), null, 'never toward it');
});

test('a step whose place the Stalker stands on starts at the fallback', () => {
  const h = make();
  assert.deepEqual(h.update(0.1, 'tank', P(0, 0), P(31, 0)), PLACES.tank[1]);
});
