import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applySympatheticCoupling,
  chooseHandShape,
  extractTwistY,
  handPersonalityFor,
  tenodesisDelta,
} from './handPhysics.ts';
import { Humanoid } from './humanoid.ts';
import { GILES } from './squadLooks.ts';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';
import { loadMainCast, makeLib } from './castModelTestKit.ts';

test('pure biomechanical helpers: tenodesis, sympathetic coupling, and Y-twist extraction', () => {
  // Tenodesis: wrist extension (+) curls fingers (+), wrist flexion (-) opens fingers (-).
  assert.ok(tenodesisDelta(0.5) > 0.1, 'wrist extension curls fingers');
  assert.ok(tenodesisDelta(-0.5) < -0.08, 'wrist flexion relaxes fingers');
  assert.equal(tenodesisDelta(0, 0), 0);

  // Sympathetic coupling: curling only ring finger gently pulls middle & pinky, leaving thumb untouched.
  const raw = new Float32Array([0.1, 0.1, 0.1, 0.9, 0.1]);
  const out = new Float32Array(5);
  applySympatheticCoupling(raw, 1, out);
  assert.ok(Math.abs(out[0]! - 0.1) < 1e-6, 'thumb stays independent');
  assert.ok(out[2]! > 0.2, `middle sympathetically follows ring (${out[2]})`);
  assert.ok(out[4]! > 0.2, `pinky sympathetically follows ring (${out[4]})`);
  assert.ok(out[3]! < 0.9, 'ring gently moderates toward neighbors');

  // Swing-twist Y extraction recovers pure Y rotation even when combined with X/Z swing.
  const qPure = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.72);
  assert.ok(Math.abs(extractTwistY(qPure) - 0.72) < 1e-5);
  const qNeg = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.95);
  assert.ok(Math.abs(extractTwistY(qNeg) + 0.95) < 1e-5);

  // Seeded crew hands stay within sane ranges (named characters' hands live in their motion profiles).
  for (const seed of ['crew:a', 'crew:b', 'crew:c']) {
    const p = handPersonalityFor(seed);
    assert.ok(p.tension > 0 && p.tension < 1);
    assert.ok(p.stiffness > 0.7 && p.stiffness < 1.4);
  }
});

test('hand shape selector maps poses, speech emotes, IK, and infection to distinct shapes', () => {
  assert.equal(chooseHandShape('R', 'aim_pistol', null, 0, 'R', false, 0, false, true, false), 'grip');
  assert.equal(chooseHandShape('L', 'aim_pistol', null, 0, 'R', false, 0, false, true, false), 'cup');
  assert.equal(chooseHandShape('R', 'typing', null, 0, 'R', false, 0, false, true, false), 'typing');
  assert.equal(chooseHandShape('R', 'flex_hand', null, 0, 'R', false, 0, false, true, false), 'flex');
  assert.equal(chooseHandShape('R', 'idle', 'urgent', 0.9, 'R', false, 0, false, true, false), 'point');
  assert.equal(chooseHandShape('R', 'idle', 'question', 0.9, 'R', false, 0, false, true, false), 'open');
  assert.equal(chooseHandShape('L', 'idle', null, 0, 'R', true, 0, false, true, false), 'surface');
  assert.equal(chooseHandShape('R', 'shamble', null, 0, 'R', false, 0.8, true, true, false), 'claw');
  assert.equal(chooseHandShape('R', 'corpseSupine', null, 0, 'R', false, 0, false, false, false), 'slack');
});

test('severing a finger-rigged forearm: the piece carries the hand and fingers in their last pose; the stump has no finger geometry left', async () => {
  const mechanic = await loadMainCast('mechanic');
  const bodyModels = makeLib({ mechanic });
  const pieces: THREE.Object3D[] = [];
  const gore = { ...enemyCtx().gore, mode: 'full', addDebris: (o: THREE.Object3D) => pieces.push(o) } as unknown as ReturnType<typeof enemyCtx>['gore'];
  const g = new Humanoid({ ...GILES, role: 'enemy', infection: 2 }, { ...enemyCtx(), gore, bodyModels });
  g.update(1 / 60);
  const fingerBones = [...(g['extras'] as Map<string, THREE.Bone>).entries()].filter(([n]) => n.startsWith('finger_L_'));
  assert.ok(fingerBones.length >= 10, 'left hand has finger bones');
  const arm = g.bones.foreArm_L.localToWorld(new THREE.Vector3(0, -0.12, 0));
  const from = arm.clone().add(new THREE.Vector3(-2, 0, 0));
  const hit = g.raycast(from, arm.clone().sub(from).normalize());
  assert.ok(hit);
  for (let i = 0; i < 25 && pieces.length === 0; i++) g.applyHit(hit!, 40, new THREE.Vector3(1, 0, 0));
  assert.equal(pieces.length, 1, 'one severed piece');
  const piece = pieces[0]!;
  const box = new THREE.Box3().setFromObject(piece);
  // The piece reaches past the wrist: hand and fingers are in it (forearm 0.26 m + hand and fingers ~0.18 m).
  assert.ok(box.getSize(new THREE.Vector3()).length() > 0.3, `piece spans ${box.getSize(new THREE.Vector3()).length().toFixed(2)} m`);
  g.update(1 / 60);
  for (const [name, b] of fingerBones) {
    const sc = b.getWorldScale(new THREE.Vector3());
    assert.ok(sc.length() < 1e-3, `${name} collapsed with the severed hand on the body`);
  }
  g.dispose();
});

test('?detail=0 turns the detail pass off and back on', async () => {
  const { detailPass, readDetailFlag } = await import('./detailPass.ts');
  const mechanic = await loadMainCast('mechanic');
  const g = new Humanoid({ ...GILES, role: 'npc', pose: 'flex_hand' }, { ...enemyCtx(), bodyModels: makeLib({ mechanic }) });
  readDetailFlag('?detail=0');
  assert.equal(detailPass.enabled, false);
  for (let i = 0; i < 30; i++) g.update(1 / 60);
  const frozen = g.fingerCurl('R', 'middle');
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  assert.equal(g.fingerCurl('R', 'middle'), frozen, 'fingers not solved while off');
  readDetailFlag('?detail=1');
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  assert.notEqual(g.fingerCurl('R', 'middle'), frozen, 'solved again when on');
  g.dispose();
});
