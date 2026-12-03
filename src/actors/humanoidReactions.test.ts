/**
 * A squadmate's hit reactions and wounded carriage on the body (squad-hit-reactions D5, D7, D9): `playReaction` plays on game
 * time and hands the body back to the pose asked for, the collapse ends downed, the stomp strikes at `stompContactAt`, and the
 * carriage limps or guards without ever fighting the concealed injury.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Humanoid, sequenceLength, stompContactAt } from './humanoid.ts';
import { GILES, OKAFOR } from './squadLooks.ts';
import { ctx } from '../ai/enemyTestKit.ts';
import type { JointName } from './skeleton.ts';

const DT = 1 / 60;
const run = (h: Humanoid, seconds: number): void => {
  for (let t = 0; t < seconds - 1e-9; t += DT) h.update(DT);
};
const mate = (look = GILES): Humanoid => {
  const h = new Humanoid({ ...look, role: 'npc', pose: 'idle' }, ctx());
  run(h, 0.5);
  return h;
};
/** Where a joint is in the body's own frame (it faces -Z; +x is its right). */
const local = (h: Humanoid, j: JointName): THREE.Vector3 => {
  h.group.updateMatrixWorld(true);
  return h.group.worldToLocal(h.jointWorld(j)).divideScalar(h.group.scale.y || 1);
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

test('collapse: down to squad_downed in about 0.9 s, held there', () => {
  const h = mate(OKAFOR);
  let done = false;
  const length = h.playReaction('collapse', () => (done = true));
  assert.ok(length >= 0.6 && length <= 1.2, `0.6-1.2 s (${length})`);
  assert.equal(h.idlePose, 'squad_downed', 'the squad sees it downed at once');
  assert.ok(h.poseIs('squad_downed'));
  const headBefore = local(h, 'head').y;
  run(h, length * 0.5);
  assert.ok(local(h, 'head').y < headBefore - 0.3, 'going down');
  run(h, length * 0.5 + 0.1);
  assert.ok(done, 'done');
  assert.equal(h.poseName, 'squad_downed');
  run(h, 1);
  assert.equal(h.poseName, 'squad_downed', 'held');
  assert.ok(local(h, 'head').y < 0.6, `lying (head at ${local(h, 'head').y.toFixed(2)} m)`);
  h.setPose('squad_getUp_0', 0.5);
  assert.equal(h.poseName, 'squad_getUp_0', 'a revive gets up as before');
});

// A latched crawler's head is at about shin height in front of the feet (D13): the stomp drives the foot down onto it.
test('stomp: the right foot is raised, then strikes down in front at shin height at stompContactAt', () => {
  for (const look of [GILES, OKAFOR]) {
    const h = mate(look);
    const at = h.stompContactAt;
    const length = h.playReaction('stomp');
    assert.ok(at > 0.2 && at < length, `contact ${at} s inside the ${length} s stomp`);
    let chamber = -Infinity;
    for (let t = 0; t < at - 0.12; t += DT) {
      h.update(DT);
      chamber = Math.max(chamber, local(h, 'foot_R').y);
    }
    run(h, 0.12);
    const strike = local(h, 'foot_R');
    assert.ok(chamber > 0.35, `foot chambered high (${chamber.toFixed(2)} m)`);
    assert.ok(strike.y < chamber - 0.1 && strike.y > 0.1 && strike.y < 0.35, `foot driven down to shin height at contact (${strike.y.toFixed(2)} m)`);
    assert.ok(-strike.z > 0.35, `in front of the body (${(-strike.z).toFixed(2)} m)`);
    run(h, length - at + 0.4);
    assert.equal(h.reacting, null);
    assert.equal(h.poseName, 'idle', 'back to standing');
  }
});

test('shove: about 0.35 s from the grapple, then back to the grapple until asked otherwise', () => {
  const h = mate(GILES);
  h.setPose('squad_grapple', 0.2);
  run(h, 0.3);
  const length = h.playReaction('shove');
  assert.ok(Math.abs(length - 0.35) < 0.06, `${length}`);
  let reach = 0;
  for (let t = 0; t < length; t += DT) {
    h.update(DT);
    reach = Math.max(reach, -local(h, 'hand_R').z);
  }
  assert.ok(reach > 0.5, `the arms push out in front (${reach.toFixed(2)} m)`);
  run(h, 0.1);
  assert.equal(h.poseName, 'squad_grapple');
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

test('guard carriage: holds the wounded side, but never the arm the concealed injury favours', () => {
  const h = mate(GILES);
  h.setCarriage('guardL');
  assert.equal(h.carriage, 'guardL');
  run(h, 0.6);
  assert.ok(h.guardWeight > 0.99, `guard on (${h.guardWeight})`);
  h.setInjury(0.4, 'L');
  run(h, 0.6);
  assert.equal(h.guardWeight, 0, 'off while the injury favours the left arm');
  h.setCarriage('guardR');
  run(h, 0.6);
  assert.ok(h.guardWeight > 0.99, 'the right side still guards');
  h.playReaction('stomp');
  run(h, 0.4);
  assert.equal(h.guardWeight, 0, 'not over a reaction');
  run(h, 1);
  h.setCarriage(null);
  run(h, 0.6);
  assert.equal(h.guardWeight, 0);
});

test('limp carriage: the walk becomes the limp on that leg, mirrored for the other', () => {
  const walk = (carriage: 'limpL' | 'limpR' | null): number[] => {
    const h = mate(OKAFOR);
    h.setCarriage(carriage);
    const dir = new THREE.Vector3(0, 0, -1);
    const out: number[] = [];
    for (let i = 0; i < 150; i++) {
      h.move(dir, DT);
      h.update(DT);
      if (i >= 90) out.push(local(h, 'foot_L').y, local(h, 'foot_R').y, local(h, 'hand_L').z);
    }
    return out;
  };
  const differs = (a: number[], b: number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));
  const plain = walk(null);
  const right = walk('limpR');
  const left = walk('limpL');
  assert.ok(differs(plain, right) > 0.05, 'the right limp is not the walk');
  assert.ok(differs(right, left) > 0.05, 'the left limp is not the right one');
});
