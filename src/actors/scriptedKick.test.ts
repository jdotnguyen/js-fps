import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { GoreSystem } from './gore.ts';
import { Humanoid, type HumanoidContext } from './humanoid.ts';
import { PoseLibrary } from './poses.ts';
import type { Animator } from './animator.ts';
import type { JointName } from './skeleton.ts';

// Kill choreography's jolts (`kick` events in kills.json) keep the response they were authored against: the livelier
// directional gunshot reactions (action-flow-and-r11-climax) ride a spring of their own and never change a staged scene.

const noop = (): void => undefined;
const stubCtx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => stubCtx, style: {} }) };

function victim(seed: string): { body: Humanoid; animator: Animator } {
  const ctx: HumanoidContext = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore: new GoreSystem(new Rng(`${seed}-gore`)) };
  const body = new Humanoid({ seed, outfit: 'crew', role: 'npc', pose: 'idle' }, ctx);
  for (let i = 0; i < 20; i++) body.update(1 / 60);
  return { body, animator: (body as unknown as { animator: Animator }).animator };
}

/**
 * The scripted jolt as kill beats were tuned against it (before the gunshot rework): 14 rad/s per radian of strength on
 * the struck joint, 0.45 of it on each of two parents, on a spring of stiffness 140 and damping 13, held within 1 rad.
 */
function reference(chain: readonly JointName[], strength: number, frames: number, dt: number): Map<JointName, number[]> {
  const out = new Map<JointName, number[]>();
  chain.forEach((joint, depth) => {
    let a = 0;
    let v = strength * 14 * 0.45 ** depth;
    const series: number[] = [];
    const h = Math.min(dt, 1 / 30);
    for (let f = 0; f < frames; f++) {
      v += (-140 * a - 13 * v) * h;
      a = THREE.MathUtils.clamp(a + v * h, -1, 1);
      series.push(a);
    }
    out.set(joint, series);
  });
  return out;
}

test('a kill kick moves the body exactly as kill beats were authored against: struck joint and two parents, the old spring', () => {
  const { body, animator } = victim('kill-kick');
  // A kill beat's "kick chest back 0.5" (body space: back is +Z).
  body.killKick('chest', new THREE.Vector3(0, 0, 1), 0.5);
  const chain: JointName[] = ['chest', 'spine', 'pelvis'];
  const want = reference(chain, 0.5, 40, 1 / 60);
  for (let f = 0; f < 40; f++) {
    body.update(1 / 60);
    for (const j of chain) {
      const got = animator.reactionOffset(j).scripted[0];
      const w = want.get(j)![f]!;
      assert.ok(Math.abs(got - w) < 1e-5, `${j} at frame ${f}: ${got.toFixed(5)} rad, authored ${w.toFixed(5)}`);
    }
  }
  // Nothing else moves: no arms thrown out, no head whiplash, no twist.
  for (const j of ['head', 'neck', 'upperArm_L', 'upperArm_R', 'shoulder_L', 'shoulder_R'] as const) {
    assert.deepEqual(animator.reactionOffset(j).scripted.map((v) => Math.round(v * 1e6)), [0, 0, 0], `${j} untouched`);
  }
  for (const j of chain) assert.deepEqual(animator.reactionOffset(j).hit, [0, 0, 0], `the gunshot spring is untouched at ${j}`);
});

test('a kill kick never swings a joint past 1 rad, even Voss\'s burst (strength 2.5)', () => {
  const { body, animator } = victim('burst-kick');
  body.killKick('chest', new THREE.Vector3(0, 0, 1), 2.5);
  let most = 0;
  for (let f = 0; f < 60; f++) {
    body.update(1 / 60);
    for (const j of ['chest', 'spine', 'pelvis'] as const) most = Math.max(most, ...animator.reactionOffset(j).scripted.map(Math.abs));
  }
  assert.ok(most <= 1 + 1e-9, `at most ${most.toFixed(3)} rad`);
});

test('a gunshot still uses the livelier reaction, on its own spring', () => {
  const { body, animator } = victim('gunshot');
  body.applyHit({ humanoid: body, joint: 'chest', region: 'torso', point: new THREE.Vector3(0, 1.3, -0.05), distance: 3 }, 15, new THREE.Vector3(0, 0, 1));
  for (let i = 0; i < 4; i++) body.update(1 / 60);
  const chest = animator.reactionOffset('chest');
  assert.ok(Math.hypot(...chest.hit) > 0.02, `the chest recoils on the gunshot spring (${Math.hypot(...chest.hit).toFixed(3)} rad)`);
  assert.ok(Math.hypot(...animator.reactionOffset('upperArm_L').hit) > 0.01, 'and the arms are jerked, as the gunshot rework intends');
  assert.deepEqual(chest.scripted, [0, 0, 0], 'the scripted spring is not involved');
});
