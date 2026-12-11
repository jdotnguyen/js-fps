import assert from 'node:assert/strict';
import test from 'node:test';
import { STEALTH_STEPS, StealthSteps, type DomeMachine } from './steps.ts';

// ep03-conservatory-blackout D1, spec conservatory "The stealth gives the player one task at a time".

const REQUIRED: readonly DomeMachine[] = ['console', 'tank', 'breaker'];

test('the steps run lights, tank, breaker, with one required machine working at a time', () => {
  const s = new StealthSteps();
  assert.deepEqual(REQUIRED.filter((m) => s.works(m)), [], 'nothing works before the stealth');
  s.begin('lights');
  assert.deepEqual(REQUIRED.filter((m) => s.works(m)), ['console']);
  assert.equal(s.dark, false);
  assert.equal(s.cutLights(), true);
  assert.equal(s.step, 'tank');
  assert.equal(s.dark, true);
  assert.deepEqual(REQUIRED.filter((m) => s.works(m)), ['tank'], 'the console no longer responds');
  assert.equal(s.reachTank(), true);
  assert.equal(s.reachTank(), false, 'reached once');
  assert.equal(s.openValve(), true);
  assert.equal(s.step, 'breaker');
  assert.deepEqual(REQUIRED.filter((m) => s.works(m)), ['breaker']);
  assert.equal(s.throwBreaker(true), 'blast');
  assert.equal(s.dark, false, 'the sneaking is over with the blast');
  assert.deepEqual(REQUIRED.filter((m) => s.works(m)), []);
});

test('an action out of order changes nothing', () => {
  for (const step of STEALTH_STEPS) {
    const s = new StealthSteps();
    s.begin(step);
    if (step !== 'lights') assert.equal(s.cutLights(), false, `cut in ${step}`);
    if (step !== 'tank') assert.equal(s.openValve(), false, `valve in ${step}`);
    if (step !== 'breaker') assert.equal(s.throwBreaker(true), null, `breaker in ${step}`);
    if (step === 'lights') assert.equal(s.reachTank(), false, 'walking up to the tank early counts for nothing');
    assert.equal(s.step, step);
  }
});

test('a breaker thrown before the Stalker is at the tank trips, and can be thrown again', () => {
  const s = new StealthSteps();
  s.begin('breaker');
  assert.equal(s.throwBreaker(false), 'tripped');
  assert.equal(s.throwBreaker(false), 'tripped');
  assert.equal(s.step, 'breaker');
  assert.equal(s.thrown, false);
  assert.equal(s.throwBreaker(true), 'blast');
  assert.equal(s.throwBreaker(true), null, 'only once for good');
});

test('the optional machines work in the dark, once each until a restart, and no step waits for them', () => {
  const s = new StealthSteps();
  s.begin('lights');
  assert.equal(s.useOptional('electrical_box'), false, 'not while the dome is lit');
  s.cutLights();
  assert.equal(s.useOptional('electrical_box'), true);
  assert.equal(s.useOptional('electrical_box'), false);
  assert.equal(s.useOptional('irrigation_valve'), true);
  s.begin('tank', true);
  assert.equal(s.tankReached, true, 'a restart at the tank is already there, its valve shut');
  assert.equal(s.works('tank'), true);
  assert.equal(s.useOptional('electrical_box'), true, 'a restart resets them');
});
