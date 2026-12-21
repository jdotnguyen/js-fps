import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CAST } from '../../../actors/castLooks.ts';
import { loadMainCast, makeLib } from '../../../actors/castModelTestKit.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { setHandedItem } from '../../../ai/carriedProps.ts';
import { ctx } from '../../../ai/enemyTestKit.ts';
import { WatchNotebook } from '../../../world/kit/watchNotebook.ts';
import { MINA_WRITE_POSE, NOTEBOOK_ITEM } from './relayClimaxWiring.ts';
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
  assert.ok(meshes.every((m, i) => m.geometry === original[i]), 'the grip uses the original skin');
  // A planted wrist can still leave the shaft floating between the fingers.
  // Measure the three pads in the pencil's frame, along its local Y axis.
  body.group.updateMatrixWorld(true);
  const pencil = desk.pencil.matrixWorld.clone().invert();
  const pad = new THREE.Vector3();
  const contacts = new Set<string>();
  for (const mesh of meshes) {
    const skin = mesh.geometry.getAttribute('skinIndex');
    for (let i = 0; i < skin.count; i++) {
      const name = mesh.skeleton.bones[skin.getX(i)]!.name;
      if (!/^finger_R_(thumb|index|middle)_3$/.test(name)) continue;
      mesh.getVertexPosition(i, pad).applyMatrix4(mesh.matrixWorld).applyMatrix4(pencil);
      if (pad.y < .018 || pad.y > .151) continue;
      const clearance = Math.hypot(pad.x,pad.z) - .005;
      assert.ok(clearance >= -.002, `${name} crosses the pencil`);
      if (clearance < .004) contacts.add(name);
    }
  }
  assert.equal(contacts.size, 3, 'thumb, index and middle fingers support the pencil');
  writer.reset();
  writer.reset();
  assert.ok(meshes.every((m, i) => m.geometry === original[i]));
  assert.ok(carried.visible && !desk.book.visible);
  setHandedItem(body, NOTEBOOK_ITEM, false);
  step();
  assert.equal(desk.book.visible, false, 'no phantom notebook on restore');
  body.dispose();
});
