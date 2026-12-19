import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { CreatureRagdoll } from '../../physics/creatureRagdoll.ts';
import { createRapierEngine } from '../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../physics/world.ts';
import { Stalker } from '../../render/fx/stalker.ts';
import { CollisionWorld } from '../../world/collision.ts';
// Keep the recorded fall fixture independent of the playable encounter.
const TANK_BLAST = { burnSpeed: 4.2, lie: { pose: 'dead_sprawl' } };
import { StalkerMover } from '../../world/setpieces/conservatory/stalkerMover.ts';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import { STALKER_RAGDOLL, stalkerFall } from './stalkerRagdoll.ts';

// ep03-conservatory-blackout D18: the burning Stalker's ragdoll, headless on a flat floor at y 0.
// STALKER_RAGDOLL_RECORD=1 also writes the pose it comes to rest in as `TANK_BLAST.lie.pose` into the Stalker's poses
// and prints the root's turn and offset for `TANK_BLAST.lie`: the body a restore or physics-off lays down.

const DT = 1 / 60;
const YAW = 2.2;
const POSES = new URL('../../data/creatures/stalker/poses.json', import.meta.url);

function floor(): CollisionWorld {
  const c = new CollisionWorld();
  c.add({ min: [-30, -0.2, -30], max: [30, 0, 30] }, 'floor', 'concrete');
  return c;
}

async function stalker(): Promise<Stalker> {
  const s = new Stalker(await loadWithoutTextures(new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url)));
  new THREE.Scene().add(s.root);
  return s;
}

/** It runs `run` m at the burn's speed, then goes down as the encounter has it go down. */
function runAndFall(world: PhysicsWorld, s: Stalker, run: number): CreatureRagdoll {
  const mover = new StalkerMover(() => 0);
  mover.bind(s);
  const fwd = { x: Math.sin(YAW), z: Math.cos(YAW) };
  mover.place({ x: -fwd.x * run, y: 0, z: -fwd.z * run }, YAW);
  mover.limp = 1;
  mover.charge([{ x: 0, y: 0, z: 0 }], TANK_BLAST.burnSpeed);
  for (let i = 0; i < 60 * 8 && !mover.done; i++) mover.update(DT);
  mover.letGo();
  s.rig.setPose(null, 0);
  s.rig.clearLayers();
  s.rig.clearAdjustments();
  return new CreatureRagdoll(world, s.rig, s.root, STALKER_RAGDOLL, stalkerFall(mover.yaw));
}

function lowestVertex(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let lo = Infinity;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    for (let k = 0; k < m.geometry.attributes['position']!.count; k += 2) {
      m.getVertexPosition(k, v);
      lo = Math.min(lo, v.applyMatrix4(m.matrixWorld).y);
    }
  });
  return lo;
}

test('the Stalker goes down out of its run, comes to rest on the floor, and frees every body (D18)', async () => {
  const world = await PhysicsWorld.create(createRapierEngine, floor());
  const s = await stalker();
  const before = world.engine.liveCounts();
  const rag = runAndFall(world, s, 9);
  assert.equal(world.engine.liveCounts().bodies, before.bodies + STALKER_RAGDOLL.parts.length);
  let t = 0;
  while (!rag.settled) {
    world.step(DT);
    assert.ok(rag.sync(DT));
    t += DT;
  }
  assert.ok(t <= STALKER_RAGDOLL.maxSeconds + DT, `settles within ${STALKER_RAGDOLL.maxSeconds} s`);
  // Only claw tips and toes may dip into the floor, and not by much; its hips lie low.
  assert.ok(lowestVertex(s.root) > -0.3, `lowest point ${lowestVertex(s.root).toFixed(2)} m`);
  const hips = s.rig.joint('Bone_SM_Pelvis_1').bone.getWorldPosition(new THREE.Vector3());
  assert.ok(hips.y > 0 && hips.y < 0.7, `hips at ${hips.y.toFixed(2)} m`);

  if (process.env['STALKER_RAGDOLL_RECORD']) record(s, rag);

  rag.dispose();
  rag.dispose();
  assert.deepEqual(world.engine.liveCounts(), before);
  world.destroy();
});

test('a reset physics world takes the ragdoll\'s bodies: it stops syncing, and disposing of it is safe', async () => {
  const world = await PhysicsWorld.create(createRapierEngine, floor());
  const s = await stalker();
  const rag = runAndFall(world, s, 4);
  world.step(DT);
  assert.ok(rag.sync(DT));
  await world.reset();
  assert.equal(rag.alive, false);
  assert.equal(rag.settled, true);
  assert.equal(rag.sync(DT), false);
  rag.dispose();
  assert.equal(world.engine.liveCounts().bodies, 0);
  world.destroy();
});

test('the body a restore lays down is a pose the Stalker has (D18)', () => {
  const file = JSON.parse(readFileSync(POSES, 'utf8')) as { poses: Record<string, unknown> };
  assert.ok(file.poses[TANK_BLAST.lie.pose], TANK_BLAST.lie.pose);
});

/** Write its resting pose into the pose file and print where its root lies, against the way it ran. */
function record(s: Stalker, rag: CreatureRagdoll): void {
  const joints: Record<string, number[]> = {};
  const e = new THREE.Euler();
  for (const part of STALKER_RAGDOLL.parts.slice(1)) {
    e.setFromQuaternion(s.rig.delta(s.rig.joint(part.joint)), 'XYZ');
    joints[part.joint] = [e.x, e.y, e.z].map((a) => Math.round(THREE.MathUtils.radToDeg(a) * 10) / 10);
  }
  // Only its own block changes, in the file's own layout.
  const text = readFileSync(POSES, 'utf8');
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const name = TANK_BLAST.lie.pose;
  const rows = Object.entries(joints).map(([j, a]) => `        "${j}": [${a.join(', ')}]`);
  const block = [`    "${name}": {`, '      "joints": {', rows.join(`,${nl}`), '      }', '    }'].join(nl);
  const own = new RegExp(` {4}"${name}": \\{\\s*"joints": \\{[^}]*\\}\\s*\\}`);
  const end = `${nl}  },${nl}  "sequences"`;
  assert.ok(own.test(text) || text.includes(end), 'the pose file has the layout the recorder knows');
  writeFileSync(POSES, own.test(text) ? text.replace(own, () => block) : text.replace(end, () => `,${nl}${block}${end}`));
  const facing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
  const turn = new THREE.Euler().setFromQuaternion(facing.clone().invert().multiply(s.root.quaternion), 'YXZ');
  const off = s.root.position.clone().applyQuaternion(facing.clone().invert());
  const r = (n: number): number => Math.round(n * 1000) / 1000;
  console.log('lie', JSON.stringify({ yaw: r(turn.y), pitch: r(turn.x), roll: r(turn.z), side: r(off.x), ahead: r(off.z), lift: r(s.root.position.y) }));
  void rag;
}
