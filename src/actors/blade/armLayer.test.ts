import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyModelsJson } from '../../data/bodyModelFiles.ts';
import priyaPack from '../../data/cast/priya/mocap.json' with { type: 'json' };
import { turnedBodies } from '../../data/turnedBodies.ts';
import { ctx as enemyCtx } from '../../ai/enemyTestKit.ts';
import { validateBodyModelTable, type BodyModelLibrary } from '../bodyModelLibrary.ts';
import { castSpec } from '../castLooks.ts';
import { loadMainCast } from '../castModelTestKit.ts';
import { graftBody } from '../graftBody.ts';
import { Humanoid } from '../humanoid.ts';
import { sharedMocapLibrary } from '../mocap.ts';
import type { JointName } from '../skeleton.ts';
import { necromorphModel, stepBody } from './bladeTestKit.ts';

/**
 * openspec ep04-priya-blade-arm tasks 3.1 and 3.3, ep04-priya-torn-chest tasks 4.1 and 4.2, and ep04-priya-head tasks 5.1 and
 * 5.3: the blade arm of each of Priya's stages stays out of the floor, is hit where it is drawn and comes off whole.
 */

// Her own walk: node cannot load the pack the way the game does (see mocapPhysics.test.ts).
sharedMocapLibrary().addPack('priya', priyaPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().retainPack('priya');

const TABLE = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');

const STAGES = ['priya_arm', 'priya_chest', 'priya_head'] as const;

async function turnedPriya(stage: (typeof STAGES)[number] = 'priya_arm'): Promise<Humanoid> {
  const creature = await necromorphModel();
  // Each is made from the one before it.
  let model = await loadMainCast('priya');
  for (const s of STAGES.slice(0, STAGES.indexOf(stage) + 1)) model = graftBody(model, creature, turnedBodies[s]!);
  const bodyModels = { table: TABLE, turned: turnedBodies, get: (id: string) => (id === stage ? model : undefined), pick: () => null } as unknown as BodyModelLibrary;
  return new Humanoid({ ...castSpec('priya', 'test-priya-arm'), role: 'npc', pose: 'idle', model: stage }, { ...enemyCtx(), bodyModels });
}

/** Shoot at a world point from 2 m in front of it, a little to her left (she faces -Z). */
function shootAt(h: Humanoid, at: THREE.Vector3): { hit: ReturnType<Humanoid['raycast']>; dir: THREE.Vector3 } {
  const from = at.clone().add(new THREE.Vector3(-0.9, 0.1, -1.8));
  const dir = at.clone().sub(from).normalize();
  return { hit: h.raycast(from, dir, 5), dir };
}

const between = (h: Humanoid, a: JointName, b: JointName, f: number): THREE.Vector3 => {
  h.group.updateMatrixWorld(true);
  return h.jointWorld(a, new THREE.Vector3()).lerp(h.jointWorld(b, new THREE.Vector3()), f);
};

for (const stage of STAGES) {
  for (const speed of [0, 0.8, 1.6]) {
    test(`${stage}: the blade's tip stays out of the floor at ${speed} m/s`, async () => {
      const h = await turnedPriya(stage);
      let low = Infinity;
      stepBody(h, 240, { speed, near: true, each: () => (low = Math.min(low, h.bladePoint('L', 1).y)) });
      assert.ok(low > -0.02, `the tip went ${(-low * 100).toFixed(1)} cm under the floor`);
    });
  }
}

test('a shot through the middle of the drawn forearm, or along the blade, hits her left arm', async () => {
  const h = await turnedPriya();
  stepBody(h, 60, { near: true });
  for (const pose of [null, 'priya_blade_windup', 'priya_blade_strike']) {
    h.bladeArm!.hold(pose);
    stepBody(h, 90, { near: true });
    for (const at of [between(h, 'foreArm_L', 'hand_L', 0.5), h.bladePoint('L', 0.5), h.bladePoint('L', 0.9)]) {
      const { hit } = shootAt(h, at);
      assert.match(hit?.region ?? 'miss', /^(upperArm|foreArm)_L$/, `${pose ?? 'stance'}: hit ${hit?.region ?? 'nothing'}`);
    }
  }
});

test('a slash is played once and gives her back to her stance', async () => {
  const h = await turnedPriya();
  stepBody(h, 60, { near: true });
  h.strike('L');
  let high = -Infinity;
  let frames = 0;
  while (h.bladeArm!.slashing && frames < 600) {
    stepBody(h, 1, { near: true });
    high = Math.max(high, h.bladePoint('L', 1).y);
    frames++;
  }
  assert.ok(frames < 600, 'the slash ends');
  assert.ok(high > h.jointWorld('head', new THREE.Vector3()).y, 'the blade goes up over her shoulder first');
  stepBody(h, 60, { near: true });
  assert.ok(h.bladePoint('L', 1).y < h.jointWorld('pelvis', new THREE.Vector3()).y, 'and hangs again after');
});

for (const stage of STAGES) test(`${stage}: shot enough in the upper arm, the whole arm comes off in one piece and she goes on without it`, async () => {
  const h = await turnedPriya(stage);
  stepBody(h, 60, { near: true });
  for (let i = 0; i < 60 && h.limbAttached('L', true); i++) {
    const { hit, dir } = shootAt(h, between(h, 'upperArm_L', 'foreArm_L', 0.6));
    assert.equal(hit?.region, 'upperArm_L', `shot ${i}`);
    h.applyHit(hit!, 12, dir);
  }
  assert.equal(h.limbAttached('L', true), false, 'the arm came off');
  assert.ok(h.group.getObjectByName('upperArm_L')!.scale.x < 0.01, 'from the shoulder');
  assert.ok(h.group.getObjectByName('stump_upperArm_L')!.scale.x > 0.99, 'with a cap on the wound');
  assert.ok(h.alive);
  stepBody(h, 60, { speed: 0.8, near: true });
  assert.ok(h.alive && Number.isFinite(h.bladePoint('L', 1).y));
});
