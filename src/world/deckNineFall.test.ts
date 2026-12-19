import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { Stalker } from '../render/fx/stalker.ts';
import { DeckNineFall, GRASP, IMPACT, RAIL_CONTACT, RAIL_RADIUS, SETTLED, SLIP, gripAt, railRotation } from './deckNineFall.ts';
import { fitStairwellBuild } from './setpieces/stairwellBuild.ts';
import { fitStairwellHair } from './setpieces/stairwellHair.ts';
import { fitStairwellSnarl } from './setpieces/stairwellSnarl.ts';
import { stairwellTowerCollision } from './stairwellTower.ts';

/** The lowest clearance above the first intact outer flight, including fitted meshes. */
function treadClearance(root: THREE.Object3D): number {
  const treads = stairwellTowerCollision().filter((b) => b.tag?.startsWith('stairwell:d4_fb_s'));
  const vertex = new THREE.Vector3();
  let clearance = Infinity;
  root.updateWorldMatrix(true, true);
  root.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    for (let i = 0; i < mesh.geometry.attributes.position!.count; i++) {
      mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
      const tread = treads.find(({ min, max }) =>
        vertex.x >= min[0] && vertex.x <= max[0] && vertex.z >= min[2] && vertex.z <= max[2]);
      if (tread) clearance = Math.min(clearance, vertex.y - tread.max[1]);
    }
  });
  return clearance;
}

function checkLanding(stalker: Stalker): void {
  const clearance = treadClearance(stalker.root);
  assert.ok(clearance >= -0.01 && clearance < 0.04, `body should rest on Flight 4B, gap ${clearance} m`);
}

const model = new URL('../../public/assets/models/infected/rusher.glb', import.meta.url);

/** Measure the skinned fingers, not just the IK wrist. Each digit has to
 * touch the tube and reach underneath it throughout the loaded swing. */
function gripCheck(body: THREE.SkinnedMesh) {
  const { skinIndex, skinWeight } = body.geometry.attributes;
  const digits = ['Index', 'Middle', 'Thumb'].map(name => {
    const vertices: number[] = [];
    for (let i = 0; i < skinIndex!.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (skinWeight!.getComponent(i, k) <= 0.5) continue;
        const bone = body.skeleton.bones[skinIndex!.getComponent(i, k)]!;
        if (bone.name.includes('Fing_' + name) && bone.name.includes('_R_')) vertices.push(i);
      }
    }
    return { name, vertices };
  });
  const p = new THREE.Vector3();
  const axis = RAIL_CONTACT.clone().normalize();
  const centre = new THREE.Vector3();
  const rail = new THREE.Quaternion();
  return (t: number, wrist: THREE.Vector3) => {
    gripAt(t, centre);
    railRotation(t, rail).invert();
    assert.ok(wrist.distanceTo(centre) < 0.13, 'hand separated from rail at ' + t);
    p.subVectors(wrist, centre).applyQuaternion(rail);
    p.addScaledVector(axis, -p.dot(axis));
    assert.ok(p.y > 0 && p.length() > RAIL_RADIUS, 'wrist passed through the tube at ' + t);
    if (t < GRASP + 0.16 || t >= SLIP - 0.12) return;
    for (const { name, vertices } of digits) {
      let nearest = Infinity, bottom = Infinity;
      for (const i of vertices) {
        body.getVertexPosition(i, p).applyMatrix4(body.matrixWorld).sub(centre).applyQuaternion(rail);
        p.addScaledVector(axis, -p.dot(axis));
        nearest = Math.min(nearest, p.length());
        bottom = Math.min(bottom, p.y);
      }
      assert.ok(Math.abs(nearest - RAIL_RADIUS) < 0.025, name + ' lost contact at ' + t);
      assert.ok(bottom < -RAIL_RADIUS, name + ' did not hook under the rail at ' + t);
    }
  };
}

test('fitting the stairwell body keeps the skin weights and does not fold bind-pose triangles', async () => {
  const stalker = new Stalker(await loadWithoutTextures(model));
  try {
    const body = stalker.root.getObjectByProperty('isSkinnedMesh', true);
    assert.ok(body instanceof THREE.SkinnedMesh);
    const { attributes, index } = body.geometry;
    assert.ok(index);
    const original = body.geometry.clone().attributes;
    fitStairwellBuild(stalker);
    for (const key of ['skinIndex', 'skinWeight']) {
      const source = original[key]!, fitted = attributes[key]!;
      for (let i = 0; i < source.count; i++) {
        for (let k = 0; k < source.itemSize; k++) {
          assert.equal(fitted.getComponent(i, k), source.getComponent(i, k));
        }
      }
    }

    const triangle = new THREE.Triangle();
    const before = new THREE.Vector3();
    const after = new THREE.Vector3();
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      triangle.setFromAttributeAndIndices(original.position!, a, b, c).getNormal(before);
      triangle.setFromAttributeAndIndices(attributes.position!, a, b, c).getNormal(after);
      assert.ok(before.lengthSq() === 0 || before.dot(after) > 0, 'folded triangle ' + i / 3);
    }
  } finally {
    stalker.dispose();
  }
});

test('restoring during the hang clears both arm targets and pose layers even if the release never played', async () => {
  const stalker = new Stalker(await loadWithoutTextures(model));
  const fall = new DeckNineFall();
  try {
    const at = new THREE.Vector3(4.8, 30.2, 1.1);
    const { rig } = stalker;
    fall.begin(stalker);
    fall.sample(GRASP + 0.4, 0.4, stalker, at);
    assert.ok(rig.limb('arm.R').hasTarget);
    assert.ok(rig.limb('arm.L').hasTarget);
    fall.restore(stalker, at);
    assert.equal(rig.limb('arm.R').hasTarget, false);
    assert.equal(rig.limb('arm.L').hasTarget, false);
    for (const joint of [...rig.chain('fingers.R'), ...rig.chain('arm.L'), ...rig.chain('fingers.L')]) {
      const landed = rig.poseRotation('dead_sprawl', joint.name);
      assert.ok(rig.delta(joint).normalize().angleTo(landed) < 1e-5, joint.name + ' retained a hang layer');
    }
  } finally {
    stalker.dispose();
  }
});

test('the hanging Stalker tracks the player, holds the moving rail within one hand width and falls under gravity', async () => {
  const stalker = new Stalker(await loadWithoutTextures(model));
  const fall = new DeckNineFall();
  try {
    fitStairwellBuild(stalker);
    const at = new THREE.Vector3(4.8, 30.2, 1.1);
    stalker.gait.placeAt(at, Math.PI);
    stalker.gait.charge([at, new THREE.Vector3(4.8, 32, -3.2)], 3.8, { followFloor: true, snapFacing: true });
    let steps = 0;
    stalker.onFootfall = () => { steps++; };
    fall.begin(stalker);
    const wrist = new THREE.Vector3();
    const eye = new THREE.Vector3();
    const look = stalker.rig.lookAt;
    const { face, update: snarl } = fitStairwellSnarl(look.head.bone);
    const updateHair = fitStairwellHair(face, new THREE.Vector2());
    const hair = face.getObjectByName('stairwell_stalker_hair');
    assert.ok(hair instanceof THREE.Mesh);
    const body = stalker.root.getObjectByProperty('isSkinnedMesh', true);
    assert.ok(body instanceof THREE.SkinnedMesh);
    const checkGrip = gripCheck(body);
    const shoulder = stalker.rig.limb('arm.R').root;
    const previousShoulder = new THREE.Quaternion();
    const bounds = new THREE.Box3();
    const facing = new THREE.Vector3();
    const muzzle = new THREE.Vector3();
    const towardPlayer = new THREE.Vector3();
    const palate = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const ray = new THREE.Raycaster();
    let previous = Infinity;
    for (let frame = 1; frame <= Math.ceil(SETTLED * 60); frame++) {
      const t = frame / 60;
      // Cross the landing and crouch while the Stalker is hanging.
      const cross = THREE.MathUtils.smoothstep(t, GRASP, SLIP);
      eye.set(5.4 - 1.9 * cross, 33.7 - 0.6 * cross, -3.65);
      fall.sample(t, 1 / 60, stalker, at, eye);
      snarl(t);
      updateHair(1 / 60, t);
      // Test the moving cards every frame from just in front of the teeth.
      // Stop at the palate so we cannot hit hair behind the skull.
      hair.updateWorldMatrix(true, false);
      face.getVertexPosition(0, palate).applyMatrix4(face.matrixWorld);
      face.getWorldDirection(outward);
      ray.ray.origin.copy(palate).addScaledVector(outward, 0.2);
      ray.ray.direction.copy(outward).negate();
      ray.far = 0.2;
      assert.equal(ray.intersectObject(hair, false).length, 0, 'hair crossed the throat at ' + t);
      if (t >= IMPACT) assert.ok(treadClearance(hair) >= -0.01, 'hair passed through Flight 4B at ' + t);
      if (frame % 30 === 0) {
        // The snarl starts at the centre of the palate. Looking straight
        // into the mouth, the original chin must stay behind that surface.
        stalker.root.updateMatrixWorld(true);
        body.computeBoundingSphere();
        ray.far = Infinity;
        const [skin] = ray.intersectObject(body, false);
        assert.ok(skin && skin.distance > 0.2, 'skin broke through the snarl or separated at ' + t);
      }
      if (t >= GRASP && t < SLIP) {
        stalker.rig.limb('arm.R').contactPoint(wrist);
        checkGrip(t, wrist);
        if (t >= GRASP + 0.3) {
          look.head.bone.getWorldPosition(towardPlayer);
          towardPlayer.subVectors(eye, towardPlayer);
          look.forward(look.head, facing);
          assert.ok(face.getWorldDirection(muzzle).angleTo(facing) < 1e-5, 'face drifted off the tracking axis');
          assert.ok(facing.angleTo(towardPlayer) < THREE.MathUtils.degToRad(5), 'lost the player at ' + t);
        }
      }
      if (t > SLIP && t < IMPACT) {
        assert.ok(at.y < previous);
        previous = at.y;
        if (frame % 5 === 0) {
          bounds.setFromObject(stalker.root, true);
          assert.ok(bounds.max.x < 5.93 && bounds.min.z > -3.2 && bounds.max.z < 1.6,
            'tumble crossed the shaft wall or landing at ' + t);
        }
        if (t > SLIP + 0.3) {
          assert.ok(previousShoulder.angleTo(shoulder.bone.quaternion) < Math.PI / 4, 'shoulder flipped at ' + t);
        }
      }
      previousShoulder.copy(shoulder.bone.quaternion);
    }
    assert.ok(steps > 0, 'feet still step on the approach to the rail');
    checkLanding(stalker);
    fall.release(stalker);
    assert.equal(look.hasTarget, false, 'a reset releases the look target');
    assert.equal(stalker.rig.limb('arm.R').weight, 0, 'a reset cannot drag the arm back to the rail');
    stalker.gait.placeAt(new THREE.Vector3(), 0);
    snarl(SLIP);
    assert.ok(face.morphTargetInfluences![0]! > 0);
    fall.restore(stalker, at);
    snarl(-1);
    updateHair(0, SETTLED);
    assert.equal(face.morphTargetInfluences?.[0], 0, 'restore clears the expression');
    checkLanding(stalker);
  } finally {
    stalker.dispose();
  }
});
