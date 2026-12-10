import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { posesJson } from '../data/poseFiles.ts';
import priyaPack from '../data/cast/priya/mocap.json' with { type: 'json' };
import { turnedBodies } from '../data/turnedBodies.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';
import { necromorphModel, stepBody } from './blade/bladeTestKit.ts';
import type { ModelPart, PreparedBodyModel } from './bodyModel.ts';
import { validateBodyModelTable, type BodyModelLibrary } from './bodyModelLibrary.ts';
import { castSpec } from './castLooks.ts';
import { loadMainCast } from './castModelTestKit.ts';
import { AROUND, Tear } from './chestOpening.ts';
import { graftBody } from './graftBody.ts';
import { Humanoid } from './humanoid.ts';
import { sharedMocapLibrary } from './mocap.ts';
import { PoseLibrary } from './poses.ts';
import { JOINT_INDEX, JOINTS, type JointName } from './skeleton.ts';

/** openspec ep04-priya-torn-chest tasks 2.1, 2.2 and 4.2: the opening in Priya's chest, on the two shipped models. */

// Her own motion: node cannot load the pack the way the game does (see mocapPhysics.test.ts).
sharedMocapLibrary().addPack('priya', priyaPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().retainPack('priya');

const OPENING = turnedBodies['priya_chest']!.opening!;
const SHIRT = /shirt/i;

async function stages(): Promise<{ priya: PreparedBodyModel; creature: PreparedBodyModel; arm: PreparedBodyModel; chest: PreparedBodyModel }> {
  const [priya, creature] = [await loadMainCast('priya'), await necromorphModel()];
  const arm = graftBody(priya, creature, turnedBodies['priya_arm']!);
  return { priya, creature, arm, chest: graftBody(arm, creature, turnedBodies['priya_chest']!) };
}

/** A part's vertices in body space. */
function places(m: PreparedBodyModel, p: Pick<ModelPart, 'joint' | 'geometry'>): THREE.Vector3[] {
  const o = new THREE.Vector3();
  for (let j: JointName | null = p.joint; j; j = JOINTS[JOINT_INDEX[j]]!.parent) o.add(new THREE.Vector3(...m.jointOffsets[j]));
  const a = p.geometry.getAttribute('position');
  return Array.from({ length: a.count }, (_, v) => new THREE.Vector3().fromBufferAttribute(a, v).add(o));
}

/** Everything a body is made of that a later stage could write to. */
const contents = (m: PreparedBodyModel): string =>
  JSON.stringify([Object.keys(m.surfaces), m.jointOffsets, m.stumpRadius, m.handBones.length, [...m.parts, ...(m.flesh ?? [])].map((p) => Object.entries(p.geometry.attributes).map(([n, a]) => [n, a.count, Array.from(a.array as Float32Array).reduce((s, x, i) => (s * 31 + x * 1e5 + i) % 1e9, 7)]))]);

test('every skin index of the second stage names one of its bones, and its ribs follow only the trunk', async () => {
  const { arm, chest } = await stages();
  const bones = JOINTS.length + chest.handBones.length + chest.creatureBones.length;
  const trunk = new Set([JOINT_INDEX.spine, JOINT_INDEX.chest]);
  const ribs = chest.parts.filter((p) => p.joint === 'chest' && /zombiearmor/.test(p.surface));
  assert.ok(ribs.length > 0, 'there are ribs');
  assert.ok(chest.flesh!.length > arm.flesh!.length, 'and flesh round them');
  for (const p of [...chest.parts, ...chest.flesh!]) {
    const si = p.geometry.getAttribute('skinIndex');
    const sw = p.geometry.getAttribute('skinWeight');
    for (let v = 0; v < si.count; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(v, k);
        sum += w;
        if (w <= 0) continue;
        assert.ok(si.getComponent(v, k) < bones, `bone slot ${si.getComponent(v, k)}`);
        if (ribs.includes(p as ModelPart)) assert.ok(trunk.has(si.getComponent(v, k)), `a rib follows ${JOINTS[si.getComponent(v, k)]?.name}`);
      }
      assert.ok(Math.abs(sum - 1) < 1e-3);
    }
  }
});

test('the opening clears both stab wounds, the collar, the neckline and the armpit seam', async () => {
  const { arm } = await stages();
  const tear = new Tear(OPENING);
  for (const s of turnedBodies['priya_arm']!.wounds!.stabs) {
    for (let i = 0; i < 24; i++) {
      // The slit is 2.7 cm long either way: the hole with the frayed cloth round it.
      const a = (i / 24) * Math.PI * 2;
      const p = new THREE.Vector3(s.x + Math.sin(a) * 0.03, s.y + Math.cos(a) * 0.035, -0.13);
      assert.ok(tear.at(p) < 0, `the wound at ${s.x}, ${s.y}`);
    }
  }
  const shirt = (joint: (j: JointName) => boolean): THREE.Vector3[] => arm.parts.filter((p) => SHIRT.test(p.surface) && joint(p.joint)).flatMap((p) => places(arm, p));
  for (const p of shirt((j) => j === 'neck')) assert.ok(tear.at(p) < -0.02, 'the collar');
  const trunk = shirt((j) => j !== 'upperArm_L');
  const seam = shirt((j) => j === 'upperArm_L').filter((q) => trunk.some((t) => t.distanceToSquared(q) < 1e-8));
  assert.ok(seam.length > 10);
  // Nearer than this and the raised arm pulls the edge open.
  for (const p of seam) assert.ok(tear.at(p) < -0.012, `the seam at ${p.toArray().map((x) => x.toFixed(3)).join(', ')}`);
  // The edge of the left lapel, down to where the shirt buttons.
  const front = trunk.filter((q) => q.x < 0 && q.z < -0.03);
  for (let y = 1.35; y < 1.46; y += 0.01) {
    const band = front.filter((q) => Math.abs(q.y - y) < 0.006);
    if (band.length) assert.ok(tear.at(band.reduce((a, b) => (b.x > a.x ? b : a))) < 0, `the neckline at ${y.toFixed(2)}`);
  }
});

test('making the second stage writes to neither source, nor to the first', async () => {
  const { priya, creature, arm } = await stages();
  const before = [priya, creature, arm].map(contents);
  graftBody(arm, creature, turnedBodies['priya_chest']!);
  assert.deepEqual([priya, creature, arm].map(contents), before);
});

// The limits a blade arm can be posed to (docs/blade-creature.md), as the review page holds them.
const LIMITS = {
  test_reach_side: { joints: { shoulder_L: [0, 0, -10], upperArm_L: [0, 0, -130] } },
  test_reach_forward: { joints: { upperArm_L: [100, 0, 0] } },
};

async function secondStage(): Promise<{ h: Humanoid; arm: PreparedBodyModel; chest: PreparedBodyModel }> {
  const { arm, chest } = await stages();
  const table = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');
  const bodyModels = { table, turned: turnedBodies, get: (id: string) => (id === 'priya_chest' ? chest : undefined), pick: () => null } as unknown as BodyModelLibrary;
  const poses = new PoseLibrary(loadPoseFile({ ...posesJson, poses: { ...posesJson.poses, ...LIMITS } }));
  const h = new Humanoid({ ...castSpec('priya', 'test-priya-chest'), role: 'npc', pose: 'idle', model: 'priya_chest' }, { ...enemyCtx(), poses, bodyModels });
  stepBody(h, 60, { near: true });
  return { h, arm, chest };
}

/** The body's drawn meshes as they stand now: each surface's triangles in the world. */
function drawn(h: Humanoid): Map<string, THREE.Mesh> {
  const out = new Map<string, THREE.Mesh>();
  h.group.updateMatrixWorld(true);
  h.group.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const n = mesh.geometry.getAttribute('position').count;
    const pos = new Float32Array(n * 3);
    const p = new THREE.Vector3();
    for (let v = 0; v < n; v++) mesh.getVertexPosition(v, p).applyMatrix4(mesh.matrixWorld).toArray(pos, v * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(mesh.geometry.getIndex());
    out.set(mesh.name.split(':').at(-1)!, new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  });
  return out;
}

/** The torn edge all round, in the world: the flesh sheet's ring just inside the line. It is the first flesh the second stage adds. */
function mouth(meshes: Map<string, THREE.Mesh>, arm: PreparedBodyModel, chest: PreparedBodyModel): THREE.Vector3[] {
  const count = (p: { geometry: THREE.BufferGeometry }): number => p.geometry.getAttribute('position').count;
  const first = arm.flesh!.reduce((n, p) => n + count(p), 0);
  const rows = (count(chest.flesh![arm.flesh!.length]!) - 1) / AROUND;
  const pos = meshes.get('wet')!.geometry.getAttribute('position');
  return Array.from({ length: AROUND }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, first + i * rows + 4));
}

for (const pose of [null, 'test_reach_side', 'test_reach_forward']) {
  test(`looking into the opening, there is only rib and flesh (${pose ?? 'standing'})`, async () => {
    const { h, arm, chest } = await secondStage();
    h.bladeArm!.hold(pose);
    stepBody(h, 90, { near: true });
    const meshes = drawn(h);
    const edge = mouth(meshes, arm, chest);
    const names = new Map([...meshes].map(([name, m]) => [m, name]));
    const ray = new THREE.Raycaster();
    let seen = 0;
    const wrong: string[] = [];
    // From in front, from her left and from between (she faces -Z), level and a little from above and below.
    for (const turn of [0, 45, 90]) {
      for (const up of [-20, 0, 20]) {
        const a = THREE.MathUtils.degToRad(turn);
        const u = THREE.MathUtils.degToRad(up);
        const out = new THREE.Vector3(-Math.sin(a) * Math.cos(u), Math.sin(u), -Math.cos(a) * Math.cos(u));
        for (let i = 0; i < AROUND / 2; i += 4) {
          for (const k of [0.1, 0.3, 0.5, 0.7, 0.9]) {
            const at = edge[i]!.clone().lerp(edge[i + AROUND / 2]!, k);
            // Start in the mouth: the arm and its sleeve may hang in front of it.
            ray.set(at, out.clone().negate());
            const hit = ray.intersectObjects([...meshes.values()], false)[0];
            // The opening bites into her outline, so a line may pass her by. One that got in through a gap would meet the inside of
            // her shirt on its way out.
            if (!hit) continue;
            const what = names.get(hit.object as THREE.Mesh)!;
            // Cloth seen from outside, past the mouth's edge, is not a look into it.
            if (SHIRT.test(what) && hit.face!.normal.dot(out) > 0) continue;
            seen++;
            if (what !== 'wet' && !/zombiearmor/.test(what)) wrong.push(`${turn}/${up} degrees, strip ${i}, ${k}: ${what}`);
          }
        }
      }
    }
    assert.ok(seen > 300, `only ${seen} lines of sight got in`);
    assert.deepEqual(wrong, []);
  });
}

test('no cloth under her arm stretches into a sheet at the arm\'s limits', async () => {
  const { h } = await secondStage();
  const tear = new Tear(OPENING);
  const longest = (): number => {
    const shirt = [...drawn(h)].find(([name]) => SHIRT.test(name))![1].geometry;
    const pos = shirt.getAttribute('position');
    const index = shirt.getIndex()!;
    const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
    let most = 0;
    for (const i of near) {
      for (let k = 0; k < 3; k++) most = Math.max(most, a.fromBufferAttribute(pos, index.getX(i + k)).distanceTo(b.fromBufferAttribute(pos, index.getX(i + ((k + 1) % 3)))));
    }
    return most;
  };
  // The torn edge's triangles, by their places at rest.
  let bind: THREE.BufferGeometry | null = null;
  h.group.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && SHIRT.test(o.name)) bind = (o as THREE.SkinnedMesh).geometry;
  });
  const rest = bind! as THREE.BufferGeometry;
  const size = 1.78 / (castSpec('priya', 'test-priya-chest').height ?? 1.78);
  const q = new THREE.Vector3();
  const near: number[] = [];
  for (let i = 0; i < rest.getIndex()!.count; i += 3) {
    if (tear.at(q.fromBufferAttribute(rest.getAttribute('position'), rest.getIndex()!.getX(i)).multiplyScalar(size)) > -0.012 && q.x > -0.15) near.push(i);
  }
  assert.ok(near.length > 100);
  for (const pose of Object.keys(LIMITS)) {
    h.bladeArm!.hold(pose);
    stepBody(h, 90, { near: true });
    const most = longest();
    assert.ok(most < 0.04, `${pose}: an edge is ${(most * 100).toFixed(1)} cm long`);
  }
});

test('a shot into the opening hits her torso', async () => {
  const { h, arm, chest } = await secondStage();
  const edge = mouth(drawn(h), arm, chest);
  const middle = edge.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(edge.length);
  const out = new THREE.Vector3(-0.35, 0, -1).normalize();
  const hit = h.raycast(middle.clone().addScaledVector(out, 2), out.clone().negate(), 5);
  assert.equal(hit?.region, 'torso');
});
