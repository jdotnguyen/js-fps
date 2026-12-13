import assert from 'node:assert/strict';
import test from 'node:test';
import { BREAKERS, CALL_LINES, FIRST_CALLS, FRIEND_LIMIT_S, FriendFight, LAST_CALL, OPERATOR_CHANGES, OperatorWatch, pickWave, pistolOffered, SIGNALS_STEPS, SignalsProgress, waitingDoorShut, type CallLine, type SignalsStep } from './steps.ts';

const at = (step: SignalsStep): SignalsProgress => {
  const p = new SignalsProgress();
  p.restore(step);
  return p;
};

test('the wing runs through its steps in order and reaches every one', () => {
  const p = new SignalsProgress();
  const seen: SignalsStep[] = [p.step];
  const note = (ok: boolean): void => {
    assert.ok(ok);
    seen.push(p.step);
  };
  note(p.enterWing());
  for (const l of CALL_LINES) assert.ok(p.patch(l));
  note(p.lastCallOver());
  note(p.findPatient());
  note(p.startStitching());
  note(p.stitched());
  note(p.friendDead());
  note(p.startBreakers());
  assert.ok(p.throwBreaker('hall'));
  note(p.reachExit());
  assert.deepEqual(seen, [...SIGNALS_STEPS]);
});

test('an action out of its step is refused and changes nothing', () => {
  const actions: Array<[SignalsStep, (p: SignalsProgress) => boolean]> = [
    ['sealed', (p) => p.enterWing()],
    ['calls', (p) => p.patch(1)],
    ['knocking', (p) => p.findPatient()],
    ['patient', (p) => p.startStitching()],
    ['stitching', (p) => p.stitched()],
    ['friend', (p) => p.friendDead()],
    ['aftermath', (p) => p.startBreakers()],
    ['breakers', (p) => p.throwBreaker('hall')],
    ['breakers', (p) => p.reachExit()],
  ];
  for (const step of SIGNALS_STEPS) {
    for (const [own, act] of actions) {
      const p = at(step);
      if (step === own) continue;
      const before = [p.patched.size, p.thrown.size];
      assert.equal(act(p), false, `${own}'s action in ${step}`);
      assert.equal(p.step, step);
      assert.deepEqual([p.patched.size, p.thrown.size], before);
    }
  }
});

test('lines 01 to 06 go in any order, and 07 only after them', () => {
  for (const order of [FIRST_CALLS, [...FIRST_CALLS].reverse(), [4, 1, 6, 2, 5, 3] as CallLine[]]) {
    const p = at('calls');
    for (const l of order) {
      assert.equal(p.patch(LAST_CALL), false, '07 is dark');
      assert.ok(p.patch(l));
      assert.equal(p.patch(l), false, 'a patched line stays patched');
    }
    assert.equal(p.lastCallOver(), false, 'the last call has not played');
    assert.ok(p.patch(LAST_CALL));
    assert.ok(p.lastCallOver());
    assert.equal(p.step, 'knocking');
  }
});

test('one transfer, engaged once, and the office exit in the dark brings the power back once (ep03-rootworks-to-relay D5)', () => {
  assert.deepEqual([...BREAKERS], ['hall'], 'a single local transfer, no other switch');
  const p = at('breakers');
  assert.equal(p.reachExit(), false, 'the office exit before the transfer does nothing');
  assert.equal(p.step, 'breakers');
  assert.ok(p.throwBreaker('hall'));
  assert.equal(p.throwBreaker('hall'), false, 'repeated: no second outage');
  assert.equal(p.step, 'breakers', 'the transfer alone does not bring the power back');
  assert.ok(p.reachExit());
  assert.equal(p.step, 'powered');
  assert.equal(p.reachExit(), false, 'only once');
  assert.equal(p.step, 'powered');
});

test('the transfer does nothing before the aftermath or after the power is back', () => {
  for (const step of SIGNALS_STEPS.filter((s) => s !== 'breakers')) {
    const p = at(step);
    assert.equal(p.breakerOpen('hall'), false, step);
    assert.equal(p.throwBreaker('hall'), false, step);
    assert.equal(p.dark, false, step);
  }
});

test('the wing is dark from the transfer until the office exit, and a restore puts the lights back', () => {
  const p = at('breakers');
  assert.equal(p.dark, false);
  p.throwBreaker('hall');
  assert.equal(p.dark, true);
  p.restore('breakers');
  assert.equal(p.dark, false, 'dying in the dark: lit again, the transfer to engage again');
  assert.deepEqual(BREAKERS.filter((b) => p.breakerOpen(b)), ['hall']);
  p.throwBreaker('hall');
  p.reachExit();
  assert.equal(p.step, 'powered');
  assert.equal(p.dark, false);
  for (const step of SIGNALS_STEPS) assert.equal(at(step).dark, false, step);
});

test('a restore puts back what comes before its step and nothing after it', () => {
  assert.equal(at('calls').patched.size, 0);
  for (const step of ['knocking', 'patient', 'friend', 'breakers', 'powered'] as const) assert.equal(at(step).patched.size, 7, step);
  assert.equal(at('breakers').thrown.size, 0, 'the transfer to engage again');
  assert.equal(at('powered').thrown.size, 1);
});

test('the waiting room door is shut before the knock and during the breakers only', () => {
  assert.deepEqual(SIGNALS_STEPS.filter(waitingDoorShut), ['sealed', 'calls', 'breakers']);
  assert.deepEqual(SIGNALS_STEPS.filter(pistolOffered), ['knocking', 'patient', 'stitching', 'friend', 'aftermath', 'breakers']);
});

const run = (w: OperatorWatch, seconds: number, inView: boolean, patched: number): number[] => {
  const out: number[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    const c = w.update(1 / 60, inView, patched);
    if (c !== null) out.push(c);
  }
  return out;
};

test('the operator never changes in view, nor before being seen since the last change', () => {
  const w = new OperatorWatch();
  assert.deepEqual(run(w, 30, false, 7), [], 'never looked at: still as at the start');
  assert.deepEqual(run(w, 30, true, 7), [], 'watched: never moves');
  assert.deepEqual(run(w, 0.4, false, 7), [], 'a glance away is too short');
  run(w, 1, true, 7);
  assert.deepEqual(run(w, 10, false, 7), [1], 'one change, then it waits to be seen');
  run(w, 1, true, 7);
  assert.deepEqual(run(w, 10, false, 7), [2]);
});

test('the operator changes at most four times, and no faster than the lines are patched', () => {
  const w = new OperatorWatch();
  const look = (patched: number): number[] => {
    run(w, 1, true, patched);
    return run(w, 1, false, patched);
  };
  assert.deepEqual(look(0), []);
  assert.deepEqual(look(1), [1]);
  assert.deepEqual(look(2), []);
  assert.deepEqual(look(7), [2]);
  assert.deepEqual([...look(7), ...look(7), ...look(7), ...look(7)], [3, 4]);
  assert.equal(w.changes, OPERATOR_CHANGES);
});

test('Giles comes in on an empty pistol or after 20 s, once', () => {
  const fight = new FriendFight();
  const until = (rounds: number | null): number => {
    for (let t = 0; t < 60; t += 0.1) if (fight.update(0.1, rounds)) return t;
    return Infinity;
  };
  assert.ok(until(0) < 2, 'dry: at once');
  assert.equal(until(0), Infinity, 'only once');
  fight.reset();
  assert.ok(Math.abs(until(5) - FRIEND_LIMIT_S) < 0.3);
  fight.reset();
  assert.ok(Math.abs(until(null) - FRIEND_LIMIT_S) < 0.3, 'no pistol known: the clock still runs');
  fight.reset();
  assert.equal(fight.update(0.1, 12), false);
  assert.ok(fight.update(0.1, 12, true), 'badly hurt: he does not wait for the clock');
});

test('each wave takes the nearest staff out of sight first, and never runs short while any lie there', () => {
  const lying = [
    { id: 'near_seen', x: 4, z: 0, inView: true },
    { id: 'near_behind', x: -5, z: 0, inView: false },
    { id: 'underfoot', x: 1, z: 0, inView: false },
    { id: 'far_behind', x: -12, z: 0, inView: false },
  ];
  assert.deepEqual(pickWave(lying, { x: 0, z: 0 }, 2), ['near_behind', 'far_behind']);
  assert.deepEqual(pickWave(lying, { x: 0, z: 0 }, 3), ['near_behind', 'far_behind', 'near_seen']);
  assert.equal(pickWave(lying, { x: 0, z: 0 }, 9).length, 4);
});
