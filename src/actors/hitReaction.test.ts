import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { GoreSystem } from './gore.ts';
import { Humanoid, type HumanoidContext } from './humanoid.ts';
import { PoseLibrary } from './poses.ts';

const noop = (): void => undefined;
const stubCtx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => stubCtx, style: {} }) };

function makeEnemy(seed: string): { body: Humanoid; gore: GoreSystem } {
  const gore = new GoreSystem(new Rng(`${seed}-gore`));
  const ctx: HumanoidContext = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore };
  const body = new Humanoid({ seed, outfit: 'crew', role: 'enemy', infection: 1.5, pose: 'shamble' }, ctx);
  for (let i = 0; i < 20; i++) body.update(1 / 60);
  return { body, gore };
}

test('left vs right shoulder gunshots twist the chest in opposite directions and snap the struck side back', () => {
  const shotDir = new THREE.Vector3(0, 0, 1); // straight from front toward body (+Z)

  const left = makeEnemy('flinch-L');
  const right = makeEnemy('flinch-R');

  const baseEulerL = new THREE.Euler().setFromQuaternion(left.body.bones.chest.quaternion, 'YXZ');
  const baseEulerR = new THREE.Euler().setFromQuaternion(right.body.bones.chest.quaternion, 'YXZ');

  left.body.applyHit({ humanoid: left.body, joint: 'upperArm_L', region: 'upperArm_L', point: new THREE.Vector3(-0.2, 1.35, -0.05), distance: 3 }, 18, shotDir);
  right.body.applyHit({ humanoid: right.body, joint: 'upperArm_R', region: 'upperArm_R', point: new THREE.Vector3(0.2, 1.35, -0.05), distance: 3 }, 18, shotDir);

  for (let i = 0; i < 5; i++) {
    left.body.update(1 / 60);
    right.body.update(1 / 60);
  }

  const afterL = new THREE.Euler().setFromQuaternion(left.body.bones.chest.quaternion, 'YXZ');
  const afterR = new THREE.Euler().setFromQuaternion(right.body.bones.chest.quaternion, 'YXZ');

  const dYawL = afterL.y - baseEulerL.y;
  const dYawR = afterR.y - baseEulerR.y;
  assert.ok(dYawL > 0.15, `left shoulder shot twists chest +Y (left side back), got ${dYawL.toFixed(3)} rad`);
  assert.ok(dYawR < -0.15, `right shoulder shot twists chest -Y (right side back), got ${dYawR.toFixed(3)} rad`);
});

test('shooting the left vs right side of the chest twists directionally and spurts blood at the impact spot', () => {
  const shotDir = new THREE.Vector3(0, 0, 1);
  const left = makeEnemy('chest-L');
  const right = makeEnemy('chest-R');

  const baseL = new THREE.Euler().setFromQuaternion(left.body.bones.chest.quaternion, 'YXZ').y;
  const baseR = new THREE.Euler().setFromQuaternion(right.body.bones.chest.quaternion, 'YXZ').y;

  left.body.applyHit({ humanoid: left.body, joint: 'chest', region: 'torso', point: new THREE.Vector3(-0.14, 1.3, -0.05), distance: 3 }, 15, shotDir);
  right.body.applyHit({ humanoid: right.body, joint: 'chest', region: 'torso', point: new THREE.Vector3(0.14, 1.3, -0.05), distance: 3 }, 15, shotDir);

  for (let i = 0; i < 5; i++) {
    left.body.update(1 / 60);
    right.body.update(1 / 60);
  }

  const dYawL = new THREE.Euler().setFromQuaternion(left.body.bones.chest.quaternion, 'YXZ').y - baseL;
  const dYawR = new THREE.Euler().setFromQuaternion(right.body.bones.chest.quaternion, 'YXZ').y - baseR;
  assert.ok(dYawL > 0.12, `left-chest shot twists left back (+Y), got ${dYawL.toFixed(3)}`);
  assert.ok(dYawR < -0.12, `right-chest shot twists right back (-Y), got ${dYawR.toFixed(3)}`);

  const sizes = Array.from((left.gore.droplets.mesh.geometry.getAttribute('iSize') as THREE.InstancedBufferAttribute).array).filter((s) => s > 0);
  assert.ok(sizes.length >= 50, `expected vivid arterial blood burst (>= 50 drops), got ${sizes.length}`);
});

test('cosmetic hit with lockArms spurts blood and flinches head/neck without moving chest or world-space arms', () => {
  const shotDir = new THREE.Vector3(0, 0, 1);
  const { body, gore } = makeEnemy('pry-cosmetic');
  const headHpBefore = body.damage.hpOf('head');
  const armHpBefore = body.damage.hpOf('upperArm_L');

  // Hit its head and left arm with lockArms: true (as during the R10 door-pry ambush).
  body.applyCosmeticHit({ humanoid: body, joint: 'head', region: 'head', point: new THREE.Vector3(0, 1.65, -0.05), distance: 3 }, 18, shotDir, { lockArms: true });
  body.applyCosmeticHit({ humanoid: body, joint: 'upperArm_L', region: 'upperArm_L', point: new THREE.Vector3(-0.2, 1.35, -0.05), distance: 3 }, 18, shotDir, { lockArms: true });

  // Compare against an untouched clone stepped the same frames so mocap motion cancels out cleanly.
  const control = makeEnemy('pry-cosmetic');
  for (let i = 0; i < 5; i++) {
    body.update(1 / 60);
    control.body.update(1 / 60);
  }

  assert.equal(body.damage.hpOf('head'), headHpBefore, 'cosmetic hit deals zero head damage');
  assert.equal(body.damage.hpOf('upperArm_L'), armHpBefore, 'cosmetic hit deals zero arm damage');
  assert.equal(body.alive, true, 'remains alive');
  assert.ok(body.bones.head.quaternion.angleTo(control.body.bones.head.quaternion) > 0.35, 'head visibly flinches back');
  assert.ok(body.bones.neck.quaternion.angleTo(control.body.bones.neck.quaternion) > 0.2, 'neck visibly flinches');
  assert.ok(body.bones.chest.quaternion.angleTo(control.body.bones.chest.quaternion) < 1e-6, 'chest stays locked so arms cannot drift off door');
  assert.ok(body.bones.spine.quaternion.angleTo(control.body.bones.spine.quaternion) < 1e-6, 'spine stays locked');

  // World-space hand & forearm positions must remain byte-for-byte identical so door severing always catches both arms.
  body.group.updateMatrixWorld(true);
  control.body.group.updateMatrixWorld(true);
  for (const joint of ['foreArm_L', 'foreArm_R', 'hand_L', 'hand_R'] as const) {
    const a = body.bones[joint].getWorldPosition(new THREE.Vector3());
    const b = control.body.bones[joint].getWorldPosition(new THREE.Vector3());
    assert.ok(a.distanceTo(b) < 1e-6, `${joint} world position drifted by ${a.distanceTo(b)}`);
  }

  const drops = Array.from((gore.droplets.mesh.geometry.getAttribute('iSize') as THREE.InstancedBufferAttribute).array).filter((s) => s > 0);
  assert.ok(drops.length >= 50, `expected blood spurt on cosmetic hit, got ${drops.length}`);
});
