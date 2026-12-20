import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { castSpec } from '../actors/castLooks.ts';
import { loadMainCast, makeLib } from '../actors/castModelTestKit.ts';
import { Humanoid } from '../actors/humanoid.ts';
import { ctx } from './enemyTestKit.ts';
import { NpcActor } from './npcActor.ts';

test('Giles finishes turning before taking the seat and stands before his motor leaves it', async () => {
  const body = new Humanoid({ ...castSpec('giles', 'giles'), role: 'npc', pose: 'idle' }, {
    ...ctx(), bodyModels: makeLib({ mechanic: await loadMainCast('mechanic') }),
  });
  const actor = new NpcActor('giles', body);
  actor.ambient = false;
  const camera = new THREE.Vector3(2, 1.6, -2);
  const env = { camera, playerFeet: camera, playerHead: camera, colliders: null, nav: null };
  const step = () => actor.update(1 / 30, env);
  const at = new THREE.Vector3(0, 0, 0);
  const exit = new THREE.Vector3(0, 0, -3);
  try {
    actor.place(at, 2.1);
    actor.settleAt(at, 0, 'sit_giles_bench');
    step();
    assert.ok(body.heading > 1 && body.poseName === 'idle', 'no snap to the seat facing');
    for (let i = 0; i < 150; i++) {
      step();
      if (body.poseName.startsWith('sit_')) assert.ok(Math.abs(body.heading) < 0.05);
    }
    assert.equal(body.poseName, 'sit_giles_bench');
    actor.benchRadio('draw');
    for (let i = 0; i < 60; i++) step();
    actor.leaveBench(exit);
    actor.benchRadio('stow');
    let stood = false;
    for (let i = 0; i < 240; i++) {
      step();
      if (body.carrying()) assert.equal(body.poseName, 'sit_giles_bench');
      if (body.poseIs('idle') && body.poseBlend === 1 && !actor.moving) stood = true;
      if (actor.position.distanceTo(at) > 0.01) assert.ok(stood, 'no travel while seated or rising');
    }
    assert.ok(actor.position.distanceTo(exit) < 0.4);
    assert.equal(actor.moving, false);
    actor.settleAt(at, 0, 'sit_giles_bench', 0.01);
    step();
    actor.leaveBench(exit);
    step();
    actor.resetPose();
    actor.place(camera, 1);
    for (let i = 0; i < 90; i++) step();
    assert.ok(actor.position.equals(camera), 'a gallery transfer cancels the queued walk');
  } finally {
    body.dispose();
  }
});

test('the seated radio follows speech in world space and releases on stow or a gallery transfer', async () => {
  const body = new Humanoid({ ...castSpec('giles', 'giles'), role: 'npc', pose: 'sit_giles_bench' }, {
    ...ctx(), bodyModels: makeLib({ mechanic: await loadMainCast('mechanic') }),
  });
  const actor = new NpcActor('giles', body);
  const camera = new THREE.Vector3(3, 32, -38);
  const env = { camera, playerFeet: camera, playerHead: camera, colliders: null, nav: null };
  const step = () => actor.update(1 / 30, env);
  actor.place({ x: 1, y: 31, z: -37 }, -1.1);
  actor.lookAt(() => camera);
  try {
    actor.benchRadio('draw');
    const radio = body.carrying()!;
    assert.equal(radio.visible, false);
    for (let i = 0; i < 60; i++) step();
    assert.equal(radio.parent, body.bones.hand_R);
    body.speak('Jay? Heins? Come on... anybody.', 'dread', 3);
    for (let i = 0; i < 90; i++) {
      step();
      const mouth = body.bones.head.localToWorld(body.mouthInHead(new THREE.Vector3()));
      const distance = radio.getWorldPosition(new THREE.Vector3()).distanceTo(mouth);
      assert.ok(radio.visible && distance > 0.07 && distance < 0.18, 'clear of the face and within speaking distance');
    }
    actor.benchRadio('stow');
    step();
    assert.equal(radio.visible, true, 'lower the handset before removing it');
    for (let i = 0; i < 60; i++) step();
    assert.equal(radio.parent, null);
    assert.equal(body.carrying(), null);
    assert.equal(body.lookTarget, camera);

    actor.benchRadio('draw');
    for (let i = 0; i < 30; i++) step();
    assert.ok(body.carrying()?.visible);
    actor.resetPose();
    assert.equal(body.carrying(), null);
    actor.benchRadio('draw');
    assert.equal(body.carrying(), null, 'late dialogue cannot put the handset back after leaving the bench');
  } finally {
    body.dispose();
  }
});
