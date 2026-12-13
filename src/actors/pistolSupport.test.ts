import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ctx } from '../ai/enemyTestKit.ts';
import { loadMainCast, makeLib } from './castModelTestKit.ts';
import { Humanoid } from './humanoid.ts';
import { WRAP_FINGER_HALF } from './heldGrip.ts';
import { sharedMocapLibrary } from './mocap.ts';
import { loadMocapPacks } from './mocapPacks.ts';
import { PistolSupport } from './pistolSupport.ts';
import { GILES } from './squadLooks.ts';

test('the extended index retains its skin thickness without tearing the web between fingers', async () => {
  const bodyModels = makeLib({ mechanic: await loadMainCast('mechanic') });
  const body = new Humanoid({ ...GILES, role: 'npc', pose: 'idle_pistol' }, { ...ctx(), bodyModels });
  try {
    for (let i = 0; i < 60; i++) body.update(1 / 60);
    body.group.updateMatrixWorld(true);
    const marker = body.pistol!.grip;
    const tip = new THREE.Box3();
    body.group.traverse(mesh => {
      if (!(mesh instanceof THREE.SkinnedMesh)) return;
      const geometry = mesh.geometry as THREE.BufferGeometry;
      const { position, skinIndex, skinWeight } = geometry.attributes;
      const rest: THREE.Vector3[] = [];
      const posed: THREE.Vector3[] = [];
      const finger = new Set<number>();
      for (let i = 0; i < position!.count; i++) {
        const point = new THREE.Vector3().fromBufferAttribute(position!, i);
        rest.push(point);
        const p = marker.worldToLocal(mesh.localToWorld(mesh.applyBoneTransform(i, point.clone())));
        posed.push(p);
        for (let k = 0; k < 4; k++) {
          const name = mesh.skeleton.bones[skinIndex!.getComponent(i, k)]!.name;
          const w = skinWeight!.getComponent(i, k);
          if (name.startsWith('finger_R_index_') && w > 0) finger.add(i);
          if (name === 'finger_R_index_3' && w >= 0.5) tip.expandByPoint(p);
        }
      }
      if (!finger.size) return;
      const ids = geometry.index;
      const vertex = (i: number) => ids ? ids.getX(i) : i;
      for (let i = 0; i < (ids?.count ?? rest.length); i++) {
        const a = vertex(i);
        const b = vertex(i % 3 === 2 ? i - 2 : i + 1);
        if (!finger.has(a) && !finger.has(b)) continue;
        const length = rest[a]!.distanceTo(rest[b]!);
        // Imported-body-models limits stretching on edges of at least 3 mm.
        if (length >= 0.003) assert.ok(posed[a]!.distanceTo(posed[b]!) <= 2.5 * length);
      }
    });
    assert.ok(tip.max.x - tip.min.x >= WRAP_FINGER_HALF, 'middle finger collapsed the index skin');
  } finally {
    body.dispose();
  }
});

test('walking and switching between authored and captured carry keep the same prop and left wrist contact', async () => {
  await loadMocapPacks(sharedMocapLibrary(), ['giles']);
  const bodyModels = makeLib({ mechanic: await loadMainCast('mechanic') });
  const body = new Humanoid({ ...GILES, role: 'npc', pose: 'idle_pistol' }, { ...ctx(), bodyModels });
  try {
    const tick = () => body.update(1 / 60);
    for (let i = 0; i < 60; i++) tick();
    const marker = body.pistol!.grip;
    const localWrist = () => marker.worldToLocal(body.jointWorld('hand_L'));
    const contact = localWrist();
    body.speed = 1.5;
    for (const pose of ['idle_pistol', 'aim_pistol', 'idle_pistol']) {
      body.setPose(pose, 0.35);
      for (let i = 0; i < 45; i++) {
        tick();
        assert.equal(body.pistol?.grip, marker);
        assert.ok(localWrist().distanceTo(contact) < 0.005, `lost contact during ${pose} at frame ${i}`);
      }
    }
  } finally {
    body.dispose();
  }
});

function rig() {
  const root = new THREE.Group();
  const upper = new THREE.Bone();
  const fore = new THREE.Bone();
  const hand = new THREE.Bone();
  const right = new THREE.Bone();
  const grip = new THREE.Group();
  root.add(upper, right);
  right.add(grip);
  upper.add(fore);
  fore.add(hand);
  fore.position.set(-0.1, -0.3, 0);
  hand.position.set(0.1, -0.3, 0);
  right.position.set(0.12, -0.3, -0.12);
  const palm = new THREE.Vector3(0, 1, 0);
  const support = new PistolSupport({ position: new THREE.Vector3(), palm, handle: palm, up: new THREE.Vector3(0, 0, -1) });
  const input = { upper, fore, hand, grip, dt: 1, profile: 'giles', pose: 'giles_idle_pistol', blocked: false, available: true };
  return { root, right, support, input };
}

test('lowered and raised carry share contact, reload releases it, other actions take priority', () => {
  const { support, input } = rig();
  const weight = support.update({ ...input, dt: 1 / 60 });
  assert.ok(weight > 0 && weight < 1);
  assert.equal(support.update({ ...input, pose: 'idle_pistol' }), 1);
  assert.equal(support.update({ ...input, pose: 'aim_pistol', dt: 1 / 60 }), 1);
  const fading = support.update({ ...input, pose: 'reload_pistol_lower', dt: 1 / 60 });
  assert.ok(fading > 0 && fading < 1);
  assert.equal(support.update({ ...input, pose: 'reload_pistol_lower' }), 0);
  for (const override of [{ profile: 'okafor' }, { grip: null }, { available: false }, { blocked: true }]) {
    assert.equal(support.update(input), 1);
    assert.equal(support.update({ ...input, ...override }), 0);
    assert.equal(support.update({ ...input, dt: 0 }), 0);
  }
  support.update(input);
  support.reset();
  assert.equal(support.update({ ...input, dt: 0 }), 0);
});

test('left hand follows the current frame, leaves the other arm alone and yields out of reach', () => {
  const { root, right, support, input } = rig();
  const { upper, fore, hand, grip } = input;
  const local = () => grip.worldToLocal(hand.getWorldPosition(new THREE.Vector3()));
  const rotations = () => [upper, fore, hand].map(b => b.quaternion.clone());
  assert.equal(support.update(input), 1);
  const offset = local();
  root.rotation.y = 1;
  right.position.x += 0.065;
  right.rotation.z = 0.25;
  const rightTransforms = () => [right, grip].map(b => [b.position.toArray(), b.quaternion.toArray()]);
  const before = rightTransforms();
  assert.equal(support.update(input), 1);
  assert.ok(local().distanceTo(offset) < 1e-5);
  assert.deepEqual(rightTransforms(), before);
  right.position.set(0, -0.55, 0);
  support.update(input);
  assert.ok(rotations().every(q => Number.isFinite(q.length())));
  right.position.z = -2;
  const untouched = rotations();
  assert.equal(support.update(input), 0);
  assert.deepEqual(rotations(), untouched);
});
