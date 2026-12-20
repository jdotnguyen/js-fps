import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAST } from '../../../actors/castLooks.ts';
import { loadMainCast, makeLib } from '../../../actors/castModelTestKit.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { setHandedItem } from '../../../ai/carriedProps.ts';
import { ctx } from '../../../ai/enemyTestKit.ts';
import { WatchNotebook } from '../../../world/kit/watchNotebook.ts';
import { MINA_WRITE_POSE, NOTEBOOK_ITEM } from '../../relayClimaxWiring.ts';
import { watchWriter } from './relayWriting.ts';

test('one notebook through handoff, writing and reset, without changing the shared cast skin', async () => {
  const bodyModels = makeLib({ assistant: await loadMainCast('assistant') });
  const body = new Humanoid({ ...CAST.mina!, role: 'npc', pose: MINA_WRITE_POSE }, { ...ctx(), bodyModels });
  const meshes = body.group.children.filter((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh);
  const original = meshes.map(m => m.geometry);
  const desk = new WatchNotebook();
  desk.rotation.y = Math.PI / 2;
  desk.position.set(3, 0.876, 1);
  body.setHeading(desk.rotation.y);
  const writer = watchWriter(desk, () => body);
  const step = () => {
    body.update(1 / 30);
    writer.update(1 / 30);
  };
  setHandedItem(body, NOTEBOOK_ITEM, true);
  const carried = body.carrying('L')!;
  step();
  assert.ok(carried.visible && !desk.book.visible, 'no reach across the room');
  body.group.position.copy(desk.localToWorld(new THREE.Vector3(0, -0.876, 0.48)));
  const tip = new THREE.Vector3(), wrist = new THREE.Vector3();
  let offset: THREE.Vector3 | undefined;
  for (let i = 0; i < 70; i++) {
    step();
    assert.notEqual(carried.visible, desk.book.visible);
    if (!desk.book.visible || i < 30) continue;
    desk.pencil.getWorldPosition(tip);
    body.bones.hand_R.getWorldPosition(wrist).sub(tip);
    offset ??= wrist.clone();
    assert.ok(wrist.distanceTo(offset) < 0.002, 'wrist holds the pencil through the seated idle');
  }
  assert.ok(offset && desk.book.visible);
  const privateSkin = meshes.find((m, i) => m.geometry !== original[i]);
  assert.ok(privateSkin);
  let disposed = 0;
  privateSkin.geometry.addEventListener('dispose', () => disposed++);
  writer.reset();
  writer.reset();
  assert.equal(disposed, 1);
  assert.ok(meshes.every((m, i) => m.geometry === original[i]));
  assert.ok(carried.visible && !desk.book.visible);
  setHandedItem(body, NOTEBOOK_ITEM, false);
  step();
  assert.equal(desk.book.visible, false, 'no phantom notebook on restore');
  body.dispose();
});
