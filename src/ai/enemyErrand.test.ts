import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { director, run, stubTarget } from './enemyTestKit.ts';

// ep04-priya-arm-fight D2, D3: an enemy on a set piece's errand, and turned Priya's arm-fight body.

test('an enemy on an errand walks the navmesh to its goal without striking, and hunts again once it ends', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -2 }, Math.PI, { alert: true });
  e.setErrand({ goal: new THREE.Vector3(7, 0, 7), speed: 1.4 });
  run(dir, 14, () => Math.hypot(e.position.x - 7, e.position.z - 7) < 0.5);
  assert.ok(Math.hypot(e.position.x - 7, e.position.z - 7) < 0.5, `reached the goal (at ${e.position.x.toFixed(1)}, ${e.position.z.toFixed(1)})`);
  assert.equal(p.hits.length, 0, 'no blow on the way, though the player stood beside it');
  e.setErrand(null);
  run(dir, 15, () => p.hits.length > 0);
  assert.ok(p.hits.length > 0, 'back to its own hunt');
});

test('an errand started mid wind-up ends the wind-up without the blow landing', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI, { alert: true });
  run(dir, 6, () => e.state === 'windup');
  assert.equal(e.state, 'windup');
  e.setErrand({ goal: new THREE.Vector3(-7, 0, -7), speed: 1.4 });
  run(dir, 3);
  assert.equal(p.hits.length, 0);
});

test('turned Priya strikes with her blade only, 35 a blow after a 0.58 s wind-up', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('priyaArm', { x: 0, y: 0, z: -3 }, Math.PI, { alert: true });
  let windup = 0;
  run(dir, 30, () => p.hits.length >= 4, () => {
    if (e.state === 'windup') windup += 1 / 60;
  });
  assert.ok(p.hits.length >= 4, `${p.hits.length} blows`);
  for (const h of p.hits) {
    assert.equal(h.kind, 'swipe', 'no bite or grab');
    assert.equal(h.amount, 35);
    assert.equal(h.side, 'L', 'the blade arm');
  }
  assert.ok(windup / p.hits.length > 0.55, `wind-up ${(windup / p.hits.length).toFixed(2)} s a blow`);
});

test('turned Priya is sturdy: 300 rifle rounds at her head and blade arm take nothing off and do not kill her', () => {
  const { dir, events } = director();
  const e = dir.spawn('priyaArm', { x: 0, y: 0, z: -3 }, Math.PI);
  e.setErrand({ goal: new THREE.Vector3(0, 0, -3), speed: 1.2, face: { x: 0, y: 0, z: 0 } }); // held in place to be shot
  const severed: unknown[] = [];
  let taken = 0;
  events.on('enemy:hit', (h) => {
    taken += h.amount;
    if (h.severed) severed.push(h.severed);
  });
  for (let i = 0; i < 300; i++) {
    const head = e.headPos(new THREE.Vector3());
    const at = i % 2 === 0 ? head : new THREE.Vector3(e.position.x - 0.25, 1.1, e.position.z);
    const from = new THREE.Vector3(at.x, at.y, at.z + 3);
    dir.playerShot('rifle', from, at.clone().sub(from).normalize(), 0);
    run(dir, 0.1);
  }
  assert.ok(taken >= 2000, `${taken.toFixed(0)} damage landed`);
  assert.deepEqual(severed, []);
  assert.ok(e.alive, 'still alive');
});
