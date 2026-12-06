/**
 * A squadmate's hit reactions and wounded carriage on the body (squad-hit-reactions D5, D7, D9): `playReaction` plays on game
 * time and hands the body back to the pose asked for, the collapse ends downed, the stomp strikes at `stompContactAt`, and the
 * carriage limps or guards.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Humanoid, sequenceLength, stompContactAt } from './humanoid.ts';
import { GILES, OKAFOR } from './squadLooks.ts';
import { ctx } from '../ai/enemyTestKit.ts';

const DT = 1 / 60;
const run = (h: Humanoid, seconds: number): void => {
  for (let t = 0; t < seconds - 1e-9; t += DT) h.update(DT);
};
const mate = (look = GILES): Humanoid => {
  const h = new Humanoid({ ...look, role: 'npc', pose: 'idle' }, ctx());
  run(h, 0.5);
  return h;
};
test('stumble: the captured trip plays once on game time, then the body takes the pose asked for while it played', () => {
  for (const look of [GILES, OKAFOR]) {
    const h = mate(look);
    let done = 0;
    const length = h.playReaction('stumble', () => done++);
    assert.ok(length > 0.35 && length < 0.7, `about half a second (${length})`);
    assert.equal(h.reacting, 'stumble');
    run(h, 0.2);
    h.setPose('alarm_watch', 0.2);
    assert.equal(h.poseName, 'clip:stumble', 'a pose asked for mid-stumble waits');
    run(h, length - 0.3);
    assert.equal(done, 0, 'not done early');
    run(h, 0.2);
    assert.equal(done, 1, 'onDone once at the end');
    assert.equal(h.reacting, null);
    assert.equal(h.poseName, 'alarm_watch', 'then blends to the pose asked for');
    run(h, 1);
    assert.equal(done, 1);
  }
});

test('sequence helpers: lengths and the stomp contact come from the pose data', () => {
  const steps = [
    { pose: 'squad_stomp_0', blend: 0.2, hold: 0.1 },
    { pose: 'squad_stomp_1', blend: 0.1, hold: 0.3 },
  ];
  assert.ok(Math.abs(sequenceLength(steps) - 0.7) < 1e-9);
  assert.ok(Math.abs(stompContactAt(steps) - 0.4) < 1e-9);
});

test('another reaction or stopReaction cuts one short without its onDone', () => {
  const h = mate(GILES);
  let done = 0;
  h.playReaction('stomp', () => done++);
  run(h, 0.1);
  h.playReaction('stumble');
  run(h, 1.5);
  h.playReaction('shove', () => done++);
  h.stopReaction();
  run(h, 1);
  assert.equal(done, 0);
  assert.equal(h.reacting, null);
  assert.equal(h.poseName, 'idle');
});
