import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { validateCreatureDef, validateCreaturePoses, type CreatureDef, type CreaturePoseFile } from '../../data/types/creatures.ts';
import { CreatureRig } from './rig.ts';
import { SequencePlayer } from './sequences.ts';
import { twistAngle } from './secondary.ts';

// openspec rig-stalker D1-D4: generalized CreatureRig (optional face/eyes, 2-segment legs, roll bones, damped springs).

function makeBone(name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Bone {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

function buildBlindTwoSegFixture(): { root: THREE.Group; model: THREE.Group; rig: CreatureRig; def: CreatureDef; poses: CreaturePoseFile } {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const pelvis = makeBone('pelvis', model, 0, 1.0, 0);
  const spine = makeBone('spine', pelvis, 0, 0.25, 0);
  const neck = makeBone('neck', spine, 0, 0.35, 0);
  makeBone('head', neck, 0, 0.15, 0);

  // Arms (4 joints each) + forearm roll on R
  const shL = makeBone('shL', spine, -0.2, 0.25, 0);
  const uaL = makeBone('uaL', shL, -0.1, 0, 0);
  const faL = makeBone('faL', uaL, 0, -0.3, 0);
  makeBone('haL', faL, 0, -0.25, 0);

  const shR = makeBone('shR', spine, 0.2, 0.25, 0);
  const uaR = makeBone('uaR', shR, 0.1, 0, 0);
  const faR = makeBone('faR', uaR, 0, -0.3, 0);
  makeBone('haR', faR, 0, -0.45, 0);
  makeBone('faRollR', faR, 0, -0.2, 0);

  // 2-segment legs (3 joints each: thigh, calf, ankle; plus child toe bone)
  for (const s of ['L', 'R'] as const) {
    const sx = s === 'L' ? -0.14 : 0.14;
    const th = makeBone(`th${s}`, pelvis, sx, 0, 0);
    const cf = makeBone(`cf${s}`, th, 0, -0.5, 0);
    const ak = makeBone(`ak${s}`, cf, 0, -0.5, 0);
    makeBone(`toe${s}`, ak, 0, 0, 0.15);
  }

  // Hanging gut spring bone
  makeBone('gut1', spine, 0, -0.1, 0.12);

  const ball = { kind: 'ball', twist: [-80, 80], cone: [80, 80] };
  const kneeHinge = { kind: 'hinge', axis: [1, 0, 0], range: [-5, 140], play: 3 };
  const elbowHinge = { kind: 'hinge', axis: [1, 0, 0], range: [-140, 10], play: 3 };
  const chains = {
    spine: ['pelvis', 'spine'],
    neck: ['neck'],
    head: ['head'],
    'arm.L': ['shL', 'uaL', 'faL', 'haL'],
    'arm.R': ['shR', 'uaR', 'faR', 'haR'],
    'leg.L': ['thL', 'cfL', 'akL'],
    'leg.R': ['thR', 'cfR', 'akR'],
    roll: ['faRollR'],
    guts: ['gut1'],
  };
  const limits: Record<string, unknown> = {};
  for (const js of Object.values(chains)) {
    for (const j of js) {
      if (j === 'cfL' || j === 'cfR') limits[j] = kneeHinge;
      else if (j === 'faL' || j === 'faR') limits[j] = elbowHinge;
      else if (j === 'gut1') limits[j] = { kind: 'ball', twist: [-40, 40], cone: [45, 45] };
      else limits[j] = ball;
    }
  }
  const def = validateCreatureDef(
    {
      model: 'assets/models/test.glb',
      height: 1.8,
      heightPose: 'stand',
      forward: [0, 0, 1],
      aimMarker: 'head',
      chains,
      limits,
      ik: {
        'arm.L': { pole: [0, 0, -1] },
        'arm.R': { pole: [0, 0, -1] },
        'leg.L': { pole: [0, 0, 1] },
        'leg.R': { pole: [0, 0, 1] },
      },
      lookNeckShare: 0.4,
      rolls: [{ joint: 'faRollR', driver: 'uaR', axis: [0, 1, 0], share: 0.5 }],
      springs: [{ joint: 'gut1', axis: [1, 0, 0], freq: 2.4, damping: 0.42, accelGain: 0.04, maxDeg: 35 }],
    },
    'test/creature.json',
  );
  const poses = validateCreaturePoses(
    {
      poses: {
        stand: { joints: {} },
        crouch: { joints: { spine: [20, 0, 0] } },
      },
      sequences: {
        shiver: [{ pose: 'crouch', blend: 0.1, hold: 0.4, tremble: 5, hands: 0 }],
      },
    },
    'test/poses.json',
  );
  root.updateMatrixWorld(true);
  const rig = new CreatureRig(model, def, poses, 'test');
  return { root, model, rig, def, poses };
}

test('two-segment leg plants on level ground and 15 degree slope without stretching', () => {
  const { rig } = buildBlindTwoSegFixture();
  const leg = rig.limb('leg.L');
  const restLens = leg.segmentLengths();
  assert.equal(restLens.length, 2, 'two-segment leg has 2 segments');

  // Level ground plant slightly forward and bent.
  const target = new THREE.Vector3(-0.14, 0, 0.22);
  rig.setLimbTarget('leg.L', target);
  rig.update(0);
  const hit = leg.contactPoint(new THREE.Vector3());
  assert.ok(hit.distanceTo(target) <= 0.01, `level error ${(hit.distanceTo(target) * 100).toFixed(2)} cm`);
  const soleAngle = THREE.MathUtils.radToDeg(leg.soleUp(new THREE.Vector3()).angleTo(new THREE.Vector3(0, 1, 0)));
  assert.ok(soleAngle <= 5, `sole tilt ${soleAngle.toFixed(2)} deg`);
  const nowLens = leg.segmentLengths();
  restLens.forEach((l, i) => assert.ok(Math.abs(l - nowLens[i]!) <= 0.001, `segment ${i} length unchanged`));

  // 15 degree slope.
  const slope = new THREE.Vector3(0, Math.cos(THREE.MathUtils.degToRad(15)), Math.sin(THREE.MathUtils.degToRad(15))).normalize();
  rig.setLimbTarget('leg.L', new THREE.Vector3(-0.14, 0.05, 0.2), { groundNormal: slope });
  rig.update(0);
  const slopeErr = THREE.MathUtils.radToDeg(leg.soleUp(new THREE.Vector3()).angleTo(slope));
  assert.ok(slopeErr <= 5, `slope error ${slopeErr.toFixed(2)} deg`);
});

test('a head-local aim axis applies only to its own target', () => {
  const { rig } = buildBlindTwoSegFixture();
  const look = rig.lookAt;
  const forward = () => look.forward(look.head, new THREE.Vector3());
  const neutral = forward();
  const target = new THREE.Vector3(0, 2, 4);
  const axis = new THREE.Vector3(0, 1, 0);
  const expected = axis.clone().applyQuaternion(look.head.bone.getWorldQuaternion(new THREE.Quaternion()));
  rig.setLookTarget(target, axis);
  axis.set(0, 0, 0);
  assert.ok(forward().distanceTo(expected) < 1e-6);
  rig.setLookTarget(target);
  assert.ok(forward().distanceTo(neutral) < 1e-6);
  rig.setLookTarget(target, axis.set(1, 0, 0));
  rig.setLookTarget(null);
  assert.ok(forward().distanceTo(neutral) < 1e-6);
});

test('blind jawless rig turns neck and head toward target, ignores face calls, and plays tremble sequence', () => {
  const { rig, poses } = buildBlindTwoSegFixture();
  assert.equal(rig.lookAt.eyes.length, 0);

  // Face calls are safe no-ops.
  rig.setFace({ jaw: 1, tongueExtend: 1, tongueCurl: 1 });
  rig.update(0);

  // Target 25 degrees to the side.
  const headPos = rig.joint('head').bone.getWorldPosition(new THREE.Vector3());
  const rad = THREE.MathUtils.degToRad(25);
  rig.setLookTarget(headPos.clone().add(new THREE.Vector3(Math.sin(rad) * 4, 0, Math.cos(rad) * 4)));
  rig.update(0);
  const errDeg = THREE.MathUtils.radToDeg(rig.lookAt.error(rig.joint('head')));
  assert.ok(errDeg <= 2, `head look error ${errDeg.toFixed(2)} deg`);

  // Sequence with tremble shakes neck & head cleanly without jaw.
  rig.setLookTarget(null);
  const player = new SequencePlayer(rig, poses, 7);
  player.play('shiver');
  player.update(0.15);
  rig.update(0.15);
  const q1 = rig.joint('head').bone.quaternion.clone();
  player.update(0.05);
  rig.update(0.05);
  const q2 = rig.joint('head').bone.quaternion.clone();
  assert.ok(q1.angleTo(q2) > 0.005, 'head trembles during sequence hold');
  player.update(0.4);
  assert.equal(player.finished, true);
});

test('roll bone distributes configured share of driver axial twist inside limits', () => {
  const { rig } = buildBlindTwoSegFixture();
  const twistDeg = 40;
  rig.setAdjustment('uaR', new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(twistDeg)));
  rig.update(0);
  const rollRad = twistAngle(rig.delta(rig.joint('faRollR')), new THREE.Vector3(0, 1, 0));
  const rollDeg = THREE.MathUtils.radToDeg(rollRad);
  assert.ok(Math.abs(rollDeg - twistDeg * 0.5) < 1.5, `expected ~20 deg roll, got ${rollDeg.toFixed(2)} deg`);
});

test('secondary spring chain deflects under acceleration, overshoots on hard stop, and settles within 1.5 s', () => {
  const { root, rig } = buildBlindTwoSegFixture();
  const dt = 1 / 60;
  rig.update(0);
  assert.equal(rig.springAngle('gut1'), 0);

  // Accelerate along +Z for 0.35 s, then cruise briefly.
  let z = 0;
  let vz = 0;
  let maxAccelAngle = 0;
  for (let i = 0; i < 21; i++) {
    vz = Math.min(4.0, vz + 14 * dt);
    z += vz * dt;
    root.position.set(0, 0, z);
    root.updateMatrixWorld(true);
    rig.update(dt);
    if (Math.abs(rig.springAngle('gut1')) > Math.abs(maxAccelAngle)) maxAccelAngle = rig.springAngle('gut1');
  }
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(maxAccelAngle)) > 3, `expected deflection > 3 deg during accel, got ${THREE.MathUtils.radToDeg(maxAccelAngle).toFixed(2)}`);

  // Hard stop at z; measure overshoot in opposite direction, then settle over 1.5 s.
  let oppositePeak = 0;
  for (let i = 0; i < 90; i++) {
    root.updateMatrixWorld(true);
    rig.update(dt);
    const a = rig.springAngle('gut1');
    if (Math.sign(a) === -Math.sign(maxAccelAngle) && Math.abs(a) > Math.abs(oppositePeak)) oppositePeak = a;
  }
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(oppositePeak)) > 2, `expected opposite overshoot on hard stop, got ${THREE.MathUtils.radToDeg(oppositePeak).toFixed(2)} deg`);
  const settledDeg = Math.abs(THREE.MathUtils.radToDeg(rig.springAngle('gut1')));
  assert.ok(settledDeg <= 2, `expected settled <= 2 deg after 1.5 s, got ${settledDeg.toFixed(2)} deg`);
  assert.deepEqual(rig.jointsAtLimit(1 + 1e-6).filter((j) => j.name === 'gut1'), []);
});
