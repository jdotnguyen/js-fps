import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../../../actors/castModelTestKit.ts';
import { modelledWorld, skinnedWorld } from '../../../actors/creature/creatureTestKit.ts';
import { twistAngle } from '../../../actors/creature/secondary.ts';
import { createStalkerRig, STALKER_DEF, STALKER_POSES } from '../../../actors/creature/stalker.ts';
import { Stalker } from '../../../render/fx/stalker.ts';

// openspec rig-stalker: Stalker 59-bone rig, neutral bind vertices, pose limits, 2-seg leg IK, roll & gut springs.

const MODEL = new URL('../../../../public/assets/models/infected/rusher.glb', import.meta.url);

async function loadRawStalker(): Promise<{ scene: THREE.Group; rig: ReturnType<typeof createStalkerRig>; mesh: THREE.SkinnedMesh }> {
  const scene = await loadWithoutTextures(MODEL);
  scene.scale.setScalar(0.01);
  scene.updateMatrixWorld(true);
  const rig = createStalkerRig(scene);
  let mesh: THREE.SkinnedMesh | null = null;
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) mesh = o;
  });
  assert.ok(mesh, 'skinned mesh present');
  return { scene, rig, mesh };
}

test('stalker rig maps all 59 skinned joints and neutral matches bind vertices within 1 mm', async () => {
  const { scene, rig, mesh } = await loadRawStalker();
  assert.equal(rig.joints.length, 59);
  assert.equal(mesh.skeleton.bones.length, 59);
  rig.setPose(null);
  rig.update(0);
  const skinned = skinnedWorld(mesh);
  const modelled = modelledWorld(mesh, scene);
  const maxGap = Math.max(...skinned.map((p, i) => p.distanceTo(modelled[i]!)));
  assert.ok(maxGap <= 0.001, `neutral vertex gap ${(maxGap * 1000).toFixed(3)} mm`);
  // Oversized right arm keeps its modelled asymmetry (>1.4x left arm reach).
  const len = (a: string, b: string) => rig.joint(a).bone.getWorldPosition(new THREE.Vector3()).distanceTo(rig.joint(b).bone.getWorldPosition(new THREE.Vector3()));
  const leftArm = len('_guideBn_UpperArm_L_19', '_guideBn_ForeArm_L_20') + len('_guideBn_ForeArm_L_20', 'Bone_SM_Hand_L_21');
  const rightArm = len('_guideBn_UpperArm_R_41', '_guideBn_ForeArm_R_42') + len('_guideBn_ForeArm_R_42', 'Bone_SM_Hand_R_43');
  assert.ok(rightArm > leftArm * 1.4, `rightArm ${rightArm.toFixed(2)} m vs leftArm ${leftArm.toFixed(2)} m`);
});

test('every authored Stalker pose stays inside every joint limit', async () => {
  const { rig } = await loadRawStalker();
  for (const name of Object.keys(STALKER_POSES.poses)) {
    rig.setPose(name);
    rig.update(0);
    const hits = rig.jointsAtLimit(1 + 1e-6).map((j) => j.name);
    assert.deepEqual(hits, [], `pose "${name}" clamped joints: ${hits.join(', ')}`);
  }
});

test('Stalker two-segment legs plant flat on level ground and follow a 15 degree slope without stretching', async () => {
  const scene = await loadWithoutTextures(MODEL);
  const stalker = new Stalker(scene);
  const rig = stalker.rig;
  rig.setPose('standing_prowl');
  rig.update(0);

  for (const side of ['leg.L', 'leg.R'] as const) {
    const leg = rig.limb(side);
    const restLens = leg.segmentLengths();
    assert.equal(restLens.length, 2, `${side} is 2-segment`);
    const cur = leg.contactPoint(new THREE.Vector3());
    const levelTarget = new THREE.Vector3(cur.x, 0, cur.z + 0.12);
    rig.setLimbTarget(side, levelTarget);
    rig.update(0);
    const hit = leg.contactPoint(new THREE.Vector3());
    assert.ok(hit.distanceTo(levelTarget) <= 0.01, `${side} level err ${(hit.distanceTo(levelTarget) * 100).toFixed(2)} cm`);
    const tilt = THREE.MathUtils.radToDeg(leg.soleUp(new THREE.Vector3()).angleTo(new THREE.Vector3(0, 1, 0)));
    assert.ok(tilt <= 5, `${side} level tilt ${tilt.toFixed(2)} deg`);
    const nowLens = leg.segmentLengths();
    restLens.forEach((l, i) => assert.ok(Math.abs(l - nowLens[i]!) <= 0.001, `${side} seg ${i} stretched`));

    const slope = new THREE.Vector3(0, Math.cos(THREE.MathUtils.degToRad(15)), Math.sin(THREE.MathUtils.degToRad(15))).normalize();
    rig.setLimbTarget(side, new THREE.Vector3(cur.x, 0.04, cur.z + 0.1), { groundNormal: slope });
    rig.update(0);
    const slopeErr = THREE.MathUtils.radToDeg(leg.soleUp(new THREE.Vector3()).angleTo(slope));
    assert.ok(slopeErr <= 5, `${side} slope err ${slopeErr.toFixed(2)} deg`);
    rig.setLimbTarget(side, null);
  }
});

test('Stalker right forearm roll shares twist and gut springs react cleanly to sudden stops', async () => {
  const scene = await loadWithoutTextures(MODEL);
  const stalker = new Stalker(scene);
  const rig = stalker.rig;
  assert.equal(STALKER_DEF.face, undefined);
  assert.equal(rig.lookAt.eyes.length, 0);

  // Forearm roll shares wrist/hand twist about local +X, and upper-arm roll shares shoulder twist.
  rig.setPose(null);
  rig.setAdjustment('Bone_SM_Hand_R_43', new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(40)));
  rig.update(0);
  const foreRollDeg = THREE.MathUtils.radToDeg(twistAngle(rig.delta(rig.joint('Bone_SM_ForeArmRoll_R_55')), new THREE.Vector3(1, 0, 0)));
  assert.ok(Math.abs(foreRollDeg - -20) < 2, `ForeArmRoll_R twist ${foreRollDeg.toFixed(2)} deg`);
  rig.setAdjustment('Bone_SM_Hand_R_43', null);
  rig.setAdjustment('_guideBn_UpperArm_R_41', new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(40)));
  rig.update(0);
  const rollDeg = THREE.MathUtils.radToDeg(twistAngle(rig.delta(rig.joint('Bone_SM_UpperArmRoll_R_57')), new THREE.Vector3(1, 0, 0)));
  assert.ok(Math.abs(rollDeg - -18) < 2, `UpperArmRoll_R twist ${rollDeg.toFixed(2)} deg`);
  rig.setAdjustment('_guideBn_UpperArm_R_41', null);

  // Gut springs deflect during acceleration and settle after stop.
  rig.setPose('standing_prowl');
  rig.resetSprings();
  rig.update(0);
  const dt = 1 / 60;
  let z = 0;
  let vz = 0;
  let peak = 0;
  for (let i = 0; i < 24; i++) {
    vz = Math.min(4.0, vz + 14 * dt);
    z += vz * dt;
    stalker.root.position.set(0, 0, z);
    stalker.root.updateMatrixWorld(true);
    rig.update(dt);
    peak = Math.max(peak, Math.abs(THREE.MathUtils.radToDeg(rig.springAngle('Bone_SM_Guts2_62'))));
  }
  assert.ok(peak > 3, `gut spring peak ${peak.toFixed(2)} deg`);
  for (let i = 0; i < 90; i++) {
    stalker.root.updateMatrixWorld(true);
    rig.update(dt);
  }
  const settled = Math.abs(THREE.MathUtils.radToDeg(rig.springAngle('Bone_SM_Guts2_62')));
  assert.ok(settled <= 2, `gut spring settled ${settled.toFixed(2)} deg`);
});

test('the hunt sequences move like a heavy body: the sweep takes 1.2 s or more with each claw arc 0.25 s or more, and none trembles hard', () => {
  // openspec stalker-weight-and-clearance task 3.4 (D4): frantic_sweep, freeze_coil and shoulder_charge about ×1.6, tremble halved.
  const seqs = STALKER_POSES.sequences!;
  const sweep = seqs['frantic_sweep']!;
  const slashEnd = sweep.findIndex((s) => s.pose === 'sweep_l') + 1;
  const slashing = sweep.slice(0, slashEnd).reduce((t, s) => t + s.blend + s.hold, 0);
  assert.ok(slashing >= 1.2, `the wind-up and both slashes take ${slashing.toFixed(2)} s`);
  for (const s of sweep.filter((s) => s.pose === 'sweep_r' || s.pose === 'sweep_l')) {
    assert.ok(s.blend >= 0.25, `the ${s.pose} arc takes ${s.blend} s`);
  }
  for (const name of ['frantic_sweep', 'freeze_coil', 'shoulder_charge']) {
    for (const s of seqs[name]!) assert.ok((s.tremble ?? 0) <= 1.75, `${name} ${s.pose} trembles at ${s.tremble}`);
  }
  const span = (name: string) => seqs[name]!.reduce((t, s) => t + s.blend + s.hold, 0);
  assert.ok(span('freeze_coil') >= 1.6, `freeze_coil takes ${span('freeze_coil').toFixed(2)} s`);
  assert.ok(span('shoulder_charge') >= 1.1, `shoulder_charge takes ${span('shoulder_charge').toFixed(2)} s`);
});
