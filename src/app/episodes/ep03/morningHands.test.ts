import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Group, SkinnedMesh, Vector3 } from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import { PlayerBody } from '../../../actors/playerBody.ts';
import { CAST } from '../../../actors/castLooks.ts';
import { loadMainCast, makeLib } from '../../../actors/castModelTestKit.ts';
import { ctx } from '../../../ai/enemyTestKit.ts';
import { receptionGrip } from './minaFingers.ts';
import { handContacts } from './morningHands.ts';
import { MUG_IN_HAND } from '../../../actors/heldProps.ts';

test('a moving cup stays at the solved palm even outside arm span', () => {
  const hands = handContacts();
  const group = new Group();
  group.position.set(35, 0, 11);
  group.rotation.y = -1.5;
  for (const side of ['L', 'R'] as const) {
    const upper = new Bone(), lower = new Bone(), wrist = new Bone();
    group.add(upper);
    upper.position.set(0,1.4,0);
    upper.add(lower);
    lower.add(wrist);
    lower.position.y = wrist.position.y = -.26;
    const body = { group, bones: {
      [`upperArm_${side}`]: upper, [`foreArm_${side}`]: lower, [`hand_${side}`]: wrist,
    } } as unknown as Humanoid;
    for (const distance of [.32, 2]) {
      const target = new Vector3(35 + distance, 1.2, 11);
      const centre = hands.hold(body, side, target, side === 'R' ? 1.56 : -1.56);
      const palm = MUG_IN_HAND.position.clone();
      if (side === 'L') palm.x *= -1;
      assert.ok(wrist.localToWorld(palm).distanceTo(centre) < 1e-6);
      if (distance < 1) assert.ok(centre.distanceTo(target) < 1e-6);
      else assert.ok(centre.distanceTo(target) > 1);
      const vertical = new Vector3(0,1,0).applyQuaternion(hands.rotation);
      assert.ok(vertical.y > .99);
    }
  }
});

test('Mina’s first-person hands and sleeves stay closed and clear of the props through both grips', async () => {
  const model = await loadMainCast('assistant');
  const player = new PlayerBody(CAST.mina!, { ...ctx(), bodyModels: makeLib({ assistant: model }) });
  const body = player.humanoid;
  const meshes = body.group.children.filter((m): m is SkinnedMesh => m instanceof SkinnedMesh);
  const original = meshes.map(m => m.geometry);
  try {
    assert.ok(original.reduce((n,g) => n + g.index!.count / 3,0) > model.triangles, 'first-person detail is present');
    for (const g of original) {
      for (const targets of Object.values(g.morphAttributes)) {
        for (const target of targets ?? []) {
          assert.equal(target.count, g.getAttribute('position').count, 'morph deltas cover every vertex');
        }
      }
    }
    for (const item of ['cup', 'phone'] as const) {
      const side = item === 'cup' ? 'R' : 'L';
      const hand = body.bones[`hand_${side}`];
      const grip = receptionGrip(body, item);
      assert.ok(grip);
      body.update(1 / 60);
      const coat = meshes.find(m => m.geometry.hasAttribute('aSleeve'));
      const fold = coat?.morphTargetDictionary?.[`sleeve_${side}`];
      assert.ok(coat?.morphTargetInfluences && fold !== undefined);
      coat.morphTargetInfluences[fold] = 1;
      const index = hand.getObjectByName(`finger_${side}_index_2`)!;
      const rest = index.quaternion.clone();
      grip.close(0);
      assert.ok(index.quaternion.angleTo(rest) < 1e-5);
      grip.close(.5);
      const middle = index.quaternion.clone();
      grip.close(1);
      assert.ok(middle.angleTo(rest) > 1e-4 && middle.angleTo(index.quaternion) > 1e-4, 'the grip eases in');
      body.group.updateMatrixWorld(true);
      const wrist = hand.matrixWorld.clone().invert();
      const p = new Vector3();
      const contacts = new Set<string>();
      for (const mesh of meshes) {
        const skin = mesh.geometry.getAttribute('skinIndex');
        for (let i = 0; i < skin.count; i++) {
          const joint = mesh.skeleton.bones[skin.getX(i)]!.name;
          if (!joint.startsWith(`finger_${side}_`) && joint !== hand.name) continue;
          mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld).applyMatrix4(wrist)
            .sub(grip.position).applyQuaternion(grip.wrist);
          if (item === 'cup' && joint.endsWith('_thumb_3')) {
            assert.ok(Math.hypot(p.x,p.z) >= .038, 'thumb stays outside the opening');
          }
          // Tapered ceramic wall or the arch of deskHandset, in metres.
          const distance = item === 'cup'
            ? Math.max(Math.hypot(p.x,p.z) - .0415 - .0315 * p.y, Math.abs(p.y) - .047)
            : Math.min(
              Math.max(Math.abs(p.x) - .0185, Math.abs(p.y + .012 * (p.z / .073) ** 2) - .012, Math.abs(p.z) - .073),
              Math.max(Math.abs(p.x) - .0275, Math.abs(p.y + .02) - .0185, Math.abs(Math.abs(p.z) - .065) - .0285),
            );
          assert.ok(distance >= -.003, `${joint} penetrates ${item} by ${-distance}m`);
          if (joint !== hand.name && (item === 'cup' ? joint.endsWith('_3') && distance < .004 : distance < .01)) {
            contacts.add(joint.split('_')[2]!);
          }
        }
      }
      assert.equal(contacts.size, 5, `all five digits touch or support the ${item}`);
      assert.ok(meshes.every((m, i) => m.geometry === original[i]));
      for (const mesh of meshes) checkArmSeams(mesh, side);
    }
  } finally {
    player.dispose();
  }
});

// At a UV seam the two copies of an edge must still coincide after skinning.
// Count by deformed positions, since the vertex indices intentionally differ.
function checkArmSeams(mesh: SkinnedMesh, side: 'L' | 'R') {
  const index = mesh.geometry.index!;
  const skin = mesh.geometry.getAttribute('skinIndex'), weights = mesh.geometry.getAttribute('skinWeight');
  const sleeve = mesh.geometry.getAttribute('aSleeve');
  const p = new Vector3();
  const points = new Map<string, number>();
  const ids = new Int32Array(skin.count);
  for (let i = 0; i < skin.count; i++) {
    const name = mesh.skeleton.bones[skin.getX(i)]!.name;
    // A triangle spanning two islands would paint a stripe of hardware
    // across fabric, or stitches on skin, after subdivision.
    if (sleeve?.getW(i)) {
      assert.ok(Number.isInteger(sleeve.getW(i)), 'one sleeve material per subdivided vertex');
      assert.match(name, /^(hand|foreArm|upperArm)_[LR]$/);
    }
    // The original bare wrist ends in an open ring inside the coat.
    // Check the sleeve shell there, along with the exposed hand and fingers.
    const covered = name === `foreArm_${side}` && sleeve?.getW(i) > 0;
    if (name !== `hand_${side}` && !covered && !name.startsWith(`finger_${side}_`)) continue;
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-5);
    mesh.getVertexPosition(i,p).multiplyScalar(1e5).round();
    const key = `${p.x}/${p.y}/${p.z}`;
    if (!points.has(key)) points.set(key, points.size + 1);
    ids[i] = points.get(key)!;
  }
  const edges = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = ids[index.getX(i+j)]!, b = ids[index.getX(i+(j+1)%3)]!;
      if (!a || !b) continue;
      const edge = Math.min(a,b) * ids.length + Math.max(a,b);
      edges.set(edge,(edges.get(edge) ?? 0) + 1);
    }
  }
  assert.ok(![...edges.values()].includes(1), `no exposed edges on forearm or hand ${side}`);
}
