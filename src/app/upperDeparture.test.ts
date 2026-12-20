import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireUpperDeparture } from './upperDeparture.ts';

function setup(flags: Flags = {}) {
  const events = new EventBus();
  const state = { room: 'UR15a', streamed: false, blocked: true, walks: 0, pose: 'idle' };
  const slides: string[] = [];
  const leaf: boolean[] = [];
  const cabin = new THREE.Vector3(1, 0.48, 0);
  const reader = new THREE.Vector3(3, 0, -4);
  const marks = new Map([
    ['ud_departure_katie', cabin], ['ud_departure_platform', new THREE.Vector3(-2, 0, 0)],
    ['ud_departure_crossing', new THREE.Vector3(-2, 0, -4)], ['ud_departure_reader', reader],
  ]);
  events.on('transit:train_door', e => leaf.push(e.open));
  const actor = {
    moving: false, position: cabin.clone(),
    body: { handTargets: { R: null as THREE.Vector3 | null }, handTargetNormals: { R: null }, handTargetWeights: { R: 1 } },
    moveTo() { state.walks++; this.moving = true; },
    stopMove() { this.moving = false; },
    resetPose(pose = 'idle') { state.pose = pose; },
    turnTo() {},
  };
  const o = {
    events, game: { flags }, player: { alive: true, body: { x: 2 } },
    npcs: { actor: () => state.streamed ? actor : null },
    sound() {},
    level: {
      currentRoomId: () => state.room,
      setDoor: (_id: string, value: string) => slides.push(value),
      anchor: (id: string) => ({ pos: marks.get(id), yaw: 0 }),
      panelDevice: () => ({ pos: { x: 3, y: 1.5, z: -4.6 }, normal: { x: 0, y: 0, z: 1 } }),
      collision: { query: () => state.blocked ? [{ min: [0, 0, -1], max: [0.1, 2, 1] }] : [] },
    },
  };
  const departure = wireUpperDeparture(o as unknown as UpperSession);
  return {
    ...departure, state, slides, leaf, actor, flags,
    arrive() {
      actor.stopMove();
      actor.position.copy(reader);
      departure.update(0.05);
    },
  };
}

test('the coach opens without waiting for streaming, but the walk waits for the physical gap and actor', () => {
  const run = setup();
  assert.deepEqual(run.leaf, [false]);
  assert.equal(run.update(5), false);
  assert.deepEqual(run.leaf, [false, true]);
  assert.equal(run.state.walks, 0);
  run.state.streamed = true;
  run.update(5);
  assert.equal(run.state.walks, 0);
  run.state.blocked = false;
  run.update(1);
  assert.equal(run.state.walks, 1);
  run.dispose();
  assert.equal(run.actor.moving, false);
  run.update(10);
  assert.equal(run.state.walks, 1);
});

test('an interrupted walk cannot unlock the slide, and the crossing commits only when Jay enters Access', () => {
  const run = setup();
  run.state.blocked = false;
  run.state.streamed = true;
  run.update(5);
  run.actor.stopMove();
  run.update(5);
  assert.equal(run.state.walks, 2);
  assert.deepEqual(run.slides, ['locked']);
  run.arrive();
  assert.ok(run.actor.body.handTargets.R);
  assert.equal(run.update(5), false);
  assert.equal(run.actor.body.handTargets.R, null);
  assert.deepEqual(run.slides, ['locked', 'open']);
  assert.equal(run.update(30), false);
  assert.equal(run.flags.ud_departed, undefined);
  run.state.room = 'U01';
  assert.equal(run.update(0.1), true);
  assert.equal(run.flags.ud_departed, true);
  run.state.room = 'UR15a';
  assert.equal(run.update(1), true);
  assert.deepEqual(run.slides, ['locked', 'open']);
  run.dispose();
  const restored = setup(run.flags);
  assert.equal(restored.update(1), true);
  assert.deepEqual(restored.leaf, []);
  assert.deepEqual(restored.slides, []);
  restored.dispose();
});

test('a restart during authorization releases the hand and cannot leave a pending door command', () => {
  const run = setup();
  run.state.blocked = false;
  run.state.streamed = true;
  run.update(5);
  run.arrive();
  assert.ok(run.actor.body.handTargets.R);
  run.dispose();
  run.dispose();
  assert.equal(run.actor.body.handTargets.R, null);
  assert.equal(run.actor.body.handTargetNormals.R, null);
  assert.equal(run.actor.body.handTargetWeights.R, 1);
  assert.equal(run.update(10), false);
  assert.deepEqual(run.slides, ['locked']);
  const restart = setup(run.flags);
  restart.state.streamed = true;
  restart.state.blocked = false;
  restart.update(5);
  assert.deepEqual(restart.leaf, [false, true]);
  assert.equal(restart.state.walks, 1);
  restart.dispose();
});
