import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';
import { NPC_ANIMS } from '../ai/npcActor.ts';
import { Humanoid } from './humanoid.ts';

/**
 * The cower family (openspec ep02-wing-pacing D7): an analyst crouched behind a desk, head down, forearms over it. Held on
 * the crew body, each pose keeps its feet and knees on the floor (none through it) and at least one hand on the head.
 */

const COWER = ['cowerDesk_0', 'cowerDesk_1'] as const;

test('the cower poses load from their own family file and are scripted gestures that hold', () => {
  const file = loadPoseFile(posesJson);
  for (const name of COWER) {
    assert.ok(file.poses[name], name);
    assert.equal(NPC_ANIMS[name]?.pose, name);
    assert.equal(NPC_ANIMS[name]?.hold, Infinity, `${name} holds until changed`);
  }
});

test('held, each cower pose crouches low with its feet and knees on the floor and its hands over the head', () => {
  for (const name of COWER) {
    const h = new Humanoid({ seed: 'crew:cower', outfit: 'lab', role: 'npc', pose: name }, enemyCtx());
    for (let i = 0; i < 60; i++) h.update(1 / 30);
    h.group.updateMatrixWorld(true);
    const at = (n: 'foot_L' | 'foot_R' | 'shin_L' | 'shin_R' | 'hand_L' | 'hand_R' | 'head' | 'pelvis'): THREE.Vector3 => h.bones[n].getWorldPosition(new THREE.Vector3());
    const head = at('head');
    // Crouched: the head well under standing chest height, the pelvis half way down.
    assert.ok(head.y < 1.0, `${name}: head at ${head.y.toFixed(2)} m`);
    assert.ok(at('pelvis').y < 0.6, `${name}: pelvis at ${at('pelvis').y.toFixed(2)} m`);
    for (const j of ['foot_L', 'foot_R', 'shin_L', 'shin_R'] as const) {
      const y = at(j).y;
      assert.ok(y > 0.0 && y < 0.6, `${name}: ${j} at ${y.toFixed(2)} m`);
    }
    // Ankles near the floor: both feet planted, or one knee down.
    assert.ok(Math.min(at('foot_L').y, at('foot_R').y) < 0.16, `${name}: a foot planted`);
    const near = Math.min(at('hand_L').distanceTo(head), at('hand_R').distanceTo(head));
    assert.ok(near < 0.3, `${name}: a hand ${near.toFixed(2)} m from the head`);
    h.dispose();
  }
});
