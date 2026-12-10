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
import { Tear } from './chestOpening.ts';
import { graftBody } from './graftBody.ts';
import { BackTear, TEAR_AROUND } from './headSwap.ts';
import { Humanoid } from './humanoid.ts';
import { sharedMocapLibrary } from './mocap.ts';
import { PoseLibrary } from './poses.ts';
import { JOINT_INDEX, JOINTS, type JointName } from './skeleton.ts';

/** openspec ep04-priya-head tasks 2.1 to 2.3 and 5.2: the creature's head and hump on Priya's torn body, on the two shipped models. */

// Her own motion: node cannot load the pack the way the game does (see mocapPhysics.test.ts).
sharedMocapLibrary().addPack('priya', priyaPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().retainPack('priya');

const GRAFT = turnedBodies['priya_head']!;
const HEAD = GRAFT.head!;
const SHIRT = /shirt/i;
const CREATURE = /zombiearmor/;

interface Stages {
  priya: PreparedBodyModel;
  creature: PreparedBodyModel;
  arm: PreparedBodyModel;
  chest: PreparedBodyModel;
  head: PreparedBodyModel;
}

let made: Promise<Stages> | null = null;
const stages = (): Promise<Stages> => (made ??= (async () => {
  const [priya, creature] = [await loadMainCast('priya'), await necromorphModel()];
  const arm = graftBody(priya, creature, turnedBodies['priya_arm']!);
  const chest = graftBody(arm, creature, turnedBodies['priya_chest']!);
  return { priya, creature, arm, chest, head: graftBody(chest, creature, GRAFT) };
})());

/** A joint's rest place in body space. */
function rest(m: PreparedBodyModel, joint: JointName): THREE.Vector3 {
  const o = new THREE.Vector3();
  for (let j: JointName | null = joint; j; j = JOINTS[JOINT_INDEX[j]]!.parent) o.add(new THREE.Vector3(...m.jointOffsets[j]));
  return o;
}

/** A part's vertices in body space. */
function places(m: PreparedBodyModel, p: Pick<ModelPart, 'joint' | 'geometry'>): THREE.Vector3[] {
  const o = rest(m, p.joint);
  const a = p.geometry.getAttribute('position');
  return Array.from({ length: a.count }, (_, v) => new THREE.Vector3().fromBufferAttribute(a, v).add(o));
}

/** Everything a body is made of that a later stage could write to. */
const contents = (m: PreparedBodyModel): string =>
  JSON.stringify([Object.keys(m.surfaces), m.jointOffsets, m.stumpRadius, m.capsules, m.handBones.length, [...m.parts, ...(m.flesh ?? [])].map((p) => [p.geometry.getIndex()!.count, Object.entries(p.geometry.attributes).map(([n, a]) => [n, a.count, Array.from(a.array as Float32Array).reduce((s, x, i) => (s * 31 + x * 1e5 + i) % 1e9, 7)])])]);

test('every skin index of the third stage names one of its bones, and every vertex weighs one', async () => {
  const { head } = await stages();
  const bones = JOINTS.length + head.handBones.length + head.creatureBones.length;
  for (const p of [...head.parts, ...head.flesh!]) {
    const si = p.geometry.getAttribute('skinIndex');
    const sw = p.geometry.getAttribute('skinWeight');
    for (let v = 0; v < si.count; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        sum += sw.getComponent(v, k);
        if (sw.getComponent(v, k) > 0) assert.ok(si.getComponent(v, k) < bones, `bone slot ${si.getComponent(v, k)}`);
      }
      assert.ok(Math.abs(sum - 1) < 0.02, `a vertex weighs ${sum}`);
    }
  }
});

test('the hump follows her trunk, whatever her head does', async () => {
  const { head } = await stages();
  const trunk = new Set([JOINT_INDEX.spine, JOINT_INDEX.chest]);
  for (const p of head.parts.filter((q) => q.joint === 'chest' && CREATURE.test(q.surface))) {
    const at = places(head, p);
    const si = p.geometry.getAttribute('skinIndex');
    const sw = p.geometry.getAttribute('skinWeight');
    at.forEach((q, v) => {
      if (q.z < 0.08) return;
      for (let k = 0; k < 4; k++) if (sw.getComponent(v, k) > 0) assert.ok(trunk.has(si.getComponent(v, k)), `it follows ${JOINTS[si.getComponent(v, k)]?.name}`);
    });
  }
});

test('a piece on a limb bone, and a kept surface she does not have, are refused by name', async () => {
  const { chest, creature } = await stages();
  // The creature's belly arms, as if one hung from its jaw.
  const arm = creature.parts.find((p) => p.joint === 'spine')!;
  const odd = { ...creature, parts: [...creature.parts, { ...arm, joint: 'jaw' as const }] };
  assert.throws(() => graftBody(chest, odd, GRAFT), /jaw piece follows a detail bone/);
  assert.throws(() => graftBody(chest, creature, { ...GRAFT, head: { ...HEAD, keep: [...HEAD.keep, 'Top_hat'] } }), /"Top_hat"/);
});

test('none of her face is left, and nothing is kept for it', async () => {
  const { head } = await stages();
  const taken = new Set<JointName>(['neck', 'head', 'jaw']);
  for (const p of head.parts) if (taken.has(p.joint)) assert.ok(HEAD.keep.includes(p.surface) || CREATURE.test(p.surface), `${p.surface} at ${p.joint}`);
  for (const key of Object.keys(head.surfaces)) {
    assert.doesNotMatch(key, /eye|lash|brow|teeth|tongue|cornea|tear/i);
    assert.ok(head.parts.some((p) => p.surface === key), `${key} is used`);
  }
});

test('the tear clears the chest opening, the torn sleeve, the front of the shirt and her right side', async () => {
  const { chest } = await stages();
  const tear = new BackTear(HEAD.tear);
  const opening = new Tear(turnedBodies['priya_chest']!.opening!);
  const shirt = chest.parts.filter((p) => SHIRT.test(p.surface));
  const trunk = shirt.filter((p) => p.joint !== 'upperArm_L' && p.joint !== 'upperArm_R').flatMap((p) => places(chest, p));
  const sleeve = shirt.filter((p) => p.joint === 'upperArm_L').flatMap((p) => places(chest, p));
  const seam = sleeve.filter((q) => trunk.some((t) => t.distanceToSquared(q) < 1e-8));
  assert.ok(seam.length > 10);
  // Nearer than this and the raised arm pulls the edge open.
  for (const p of seam) assert.ok(tear.at(p) < -0.012, `the seam at ${p.toArray().map((x) => x.toFixed(3)).join(', ')}: ${tear.at(p).toFixed(3)}`);
  for (const p of trunk) {
    if (opening.at(p) > -0.02) assert.ok(tear.at(p) < -0.02, 'the opening in her chest');
    if (p.z < -0.03) assert.ok(tear.at(p) < 0, `the front at ${p.toArray().map((x) => x.toFixed(3)).join(', ')}`);
    if (p.x > 0.05) assert.ok(tear.at(p) < 0, `her right side at ${p.toArray().map((x) => x.toFixed(3)).join(', ')}`);
  }
});

test('making the third stage writes to neither source, nor to the stages below', async () => {
  const { priya, creature, arm, chest } = await stages();
  const before = [priya, creature, arm, chest].map(contents);
  graftBody(chest, creature, GRAFT);
  assert.deepEqual([priya, creature, arm, chest].map(contents), before);
});

// ---------------------------------------------------------------- drawn

// The limits a blade arm can be posed to (docs/blade-creature.md), as the review page holds them.
const LIMITS = {
  test_reach_side: { joints: { shoulder_L: [0, 0, -10], upperArm_L: [0, 0, -130] } },
  test_reach_forward: { joints: { upperArm_L: [100, 0, 0] } },
};

async function thirdStage(): Promise<Humanoid> {
  const { head } = await stages();
  const table = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');
  const bodyModels = { table, turned: turnedBodies, get: (id: string) => (id === 'priya_head' ? head : undefined), pick: () => null } as unknown as BodyModelLibrary;
  const poses = new PoseLibrary(loadPoseFile({ ...posesJson, poses: { ...posesJson.poses, ...LIMITS } }));
  const h = new Humanoid({ ...castSpec('priya', 'test-priya-head'), role: 'npc', pose: 'idle', model: 'priya_head' }, { ...enemyCtx(), poses, bodyModels });
  stepBody(h, 90, { near: true });
  return h;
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

const D2R = Math.PI / 180;
const wayFrom = (turn: number, up: number): THREE.Vector3 => new THREE.Vector3(-Math.sin(turn * D2R) * Math.cos(up * D2R), Math.sin(up * D2R), -Math.cos(turn * D2R) * Math.cos(up * D2R));

/** What she holds: her head looking as far as it goes toward a side, up or down, and her blade arm at a limit. */
const HELD: ReadonlyArray<readonly [string, THREE.Vector3 | null, string | null]> = [
  ['standing', null, null],
  ['looking left and up', wayFrom(85, 50), null],
  ['looking right and down', wayFrom(-85, -50), null],
  ['looking left and down', wayFrom(85, -50), 'test_reach_forward'],
  ['looking right and up', wayFrom(-85, 50), 'test_reach_side'],
];

async function held(look: THREE.Vector3 | null, pose: string | null): Promise<Humanoid> {
  const h = await thirdStage();
  h.lookTarget = look ? look.clone().multiplyScalar(6).add(new THREE.Vector3(0, 1.5, 0)) : null;
  h.bladeArm!.hold(pose);
  stepBody(h, 120, { near: true });
  return h;
}

for (const [name, look, pose] of HELD) {
  test(`looking at her collar, neck and back from all round, there is only cloth, hair and flesh (${name})`, async () => {
    const h = await held(look, pose);
    const { head } = await stages();
    const meshes = drawn(h);
    const names = new Map([...meshes].map(([n, m]) => [m, n]));
    const ray = new THREE.Raycaster();
    const wrong: string[] = [];
    let seen = 0;
    const check = (at: THREE.Vector3, out: THREE.Vector3, what: string, through: boolean): void => {
      ray.set(at.clone().addScaledVector(out, 1.5), out.clone().negate());
      const hit = ray.intersectObjects([...meshes.values()], false)[0];
      if (!hit) {
        if (through) wrong.push(`${what}: the room`);
        return;
      }
      // Cloth well short of the place aimed at is a fold of her raised sleeve on the way there.
      if (hit.distance < 1.5 - 0.08 && SHIRT.test(names.get(hit.object as THREE.Mesh)!)) return;
      seen++;
      const surface = names.get(hit.object as THREE.Mesh)!;
      if ((SHIRT.test(surface) || /skin|skirt/i.test(surface)) && hit.face!.normal.dot(out) < 0) wrong.push(`${what}: ${surface} from inside`);
    };
    // Through the middle of her neck, from everywhere.
    const [a, b] = [h.jointWorld('neck', new THREE.Vector3()), h.jointWorld('head', new THREE.Vector3())];
    for (const k of [0, 0.25, 0.5, 0.75, 1]) for (let turn = 0; turn < 360; turn += 15) for (const up of [-30, 0, 30, 60]) check(a.clone().lerp(b, k), wayFrom(turn, up), `neck ${k} from ${turn}/${up}`, true);
    // At points that move with her chest: inside the collar, and inside the torn line.
    const bone = h.group.getObjectByName('chest')!;
    const o = rest(head, 'chest');
    const onChest = (p: THREE.Vector3): THREE.Vector3 => bone.localToWorld(p.sub(o));
    for (let k = 0; k < 24; k++) {
      const t = k * 15;
      for (const r of [0.03, 0.05]) for (const up of [25, 50, 75]) for (const round of [-40, 0, 40]) check(onChest(new THREE.Vector3(-Math.sin(t * D2R) * r, 1.5, -0.012 - Math.cos(t * D2R) * r)), wayFrom(t + round, up), `collar ${t} from ${round}/${up}`, false);
    }
    const tear = new BackTear(HEAD.tear);
    for (let i = 0; i < TEAR_AROUND; i += 4) {
      for (const inside of [0.006, 0.015, 0.03]) {
        const way = tear.way((i / TEAR_AROUND) * Math.PI * 2, inside);
        const at = onChest(way.clone().multiplyScalar(0.1).add(new THREE.Vector3(-0.015, 1.43, 0)));
        for (const [x, y] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) {
          const out = way.clone().add(new THREE.Vector3(x, y, 0)).normalize();
          check(at, out, `tear ${i}/${inside} from ${x}/${y}`, true);
        }
      }
    }
    assert.ok(seen > 900, `only ${seen} lines of sight met her`);
    assert.deepEqual(wrong.slice(0, 12), [], `${wrong.length} of ${seen}`);
  });
}

test('neither neck nor torn cloth stretches into a sheet at any of those limits', async () => {
  const still = drawn(await held(null, null));
  const length = (g: THREE.BufferGeometry, i: number, k: number, a: THREE.Vector3, b: THREE.Vector3): number => {
    const index = g.getIndex()!;
    const pos = g.getAttribute('position');
    return a.fromBufferAttribute(pos, index.getX(i + k)).distanceTo(b.fromBufferAttribute(pos, index.getX(i + ((k + 1) % 3))));
  };
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const [name, look, pose] of HELD.slice(1)) {
    const h = await held(look, pose);
    const neck = h.jointWorld('neck', new THREE.Vector3());
    for (const [surface, mesh] of drawn(h)) {
      if (!SHIRT.test(surface) && !CREATURE.test(surface) && surface !== 'wet') continue;
      const before = still.get(surface)!.geometry;
      for (let i = 0; i < mesh.geometry.getIndex()!.count; i += 3) {
        for (let k = 0; k < 3; k++) {
          const l = length(mesh.geometry, i, k, a, b);
          if (a.distanceTo(neck) > 0.28) continue;
          // The creature's own long triangles and the cords of its throat are no sheet unless they grow by half.
          if (l > 0.04) assert.ok(l < 1.5 * length(before, i, k, new THREE.Vector3(), new THREE.Vector3()), `${name}: an edge of ${surface} is ${(l * 100).toFixed(1)} cm long`);
        }
      }
    }
  }
});

/** What a shot along `dir` strikes at each of `joint`'s drawn points of the creature that can be seen that way, and `pick` keeps. */
async function struck(joint: JointName, dir: THREE.Vector3, pick: (p: THREE.Vector3) => boolean): Promise<string[]> {
  const { head } = await stages();
  const h = await thirdStage();
  const meshes = [...drawn(h).values()];
  const bone = h.group.getObjectByName(joint)!;
  const o = rest(head, joint);
  const ray = new THREE.Raycaster();
  const out: string[] = [];
  for (const part of head.parts) {
    if (part.joint !== joint || !CREATURE.test(part.surface)) continue;
    const points = places(head, part).filter(pick);
    for (let i = 0; i < points.length; i += 5) {
      const at = bone.localToWorld(points[i]!.clone().sub(o));
      const from = at.clone().addScaledVector(dir, -2);
      ray.set(from, dir);
      const seen = ray.intersectObjects(meshes, false)[0];
      if (!seen || Math.abs(seen.distance - 2) > 0.004) continue;
      out.push(h.raycast(from, dir, 5)?.region ?? 'nothing');
    }
  }
  return out;
}

const [FRONT, BEHIND] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];

test('shots through the drawn skull and jaw from the front, and through her neck, hit her head', async () => {
  for (const joint of ['head', 'jaw'] as const) {
    const hits = await struck(joint, FRONT, () => true);
    assert.ok(hits.length > 4, `${hits.length} points of the ${joint} seen`);
    assert.deepEqual(hits.filter((r) => r !== 'head'), [], joint);
  }
  const h = await thirdStage();
  h.group.updateMatrixWorld(true);
  for (const k of [0.4, 0.6, 0.8]) {
    const neck = h.jointWorld('neck', new THREE.Vector3()).lerp(h.jointWorld('head', new THREE.Vector3()), k);
    for (const turn of [0, 45, 90, -45, -90]) {
      const out = wayFrom(turn, 0);
      assert.equal(h.raycast(neck.clone().addScaledVector(out, 2), out.clone().negate(), 5)?.region, 'head', `${k} of the way up from ${turn}`);
    }
  }
});

test('every part of her shirt that can be seen is in reach of a shot', async () => {
  const meshes = [...drawn(await thirdStage())];
  const h = await thirdStage();
  h.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  let [seen, missed] = [0, 0];
  for (const turn of [0, 45, 90, 135, 180, 225, 270, 315]) {
    const out = wayFrom(turn, 10);
    for (const [surface, mesh] of meshes) {
      if (!SHIRT.test(surface)) continue;
      const a = mesh.geometry.getAttribute('position');
      for (let v = 0; v < a.count; v += 23) {
        const at = new THREE.Vector3().fromBufferAttribute(a, v);
        ray.set(at.clone().addScaledVector(out, 2), out.clone().negate());
        const first = ray.intersectObjects(meshes.map(([, m]) => m), false)[0];
        if (!first || Math.abs(first.distance - 2) > 0.004) continue;
        seen++;
        if (!h.raycast(ray.ray.origin, ray.ray.direction, 5)) missed++;
      }
    }
  }
  assert.ok(seen > 200, `${seen} points seen`);
  assert.ok(missed < 0.02 * seen, `${missed} of ${seen} points are in no hit shape`);
});

test('shots through the hump hit her torso, from behind and where it shows from the front', async () => {
  const hump = (p: THREE.Vector3): boolean => p.z > 0.06 && p.y > 1.4;
  for (const [from, dir, least] of [['behind', BEHIND, 100], ['the front', FRONT, 10]] as const) {
    const hits = await struck('chest', dir, hump);
    assert.ok(hits.length > least, `${hits.length} points seen from ${from}`);
    // Where it runs into her neck the two shapes overlap, and its sharpest corners stand a little outside its own.
    assert.ok(hits.filter((r) => r === 'torso').length > 0.95 * hits.length, `from ${from}: ${hits.filter((r) => r !== 'torso')}`);
  }
});

test('shot off, her head takes skull, jaw and hair with it, and leaves a stump and the hump as it was', async () => {
  const h = await thirdStage();
  const bone = h.group.getObjectByName('chest')!;
  /** Where the creature's and the hair's points are, from her chest. */
  const points = (): Map<string, THREE.Vector3[]> => new Map([...drawn(h)].map(([n, m]) => {
    const a = m.geometry.getAttribute('position');
    return [n, Array.from({ length: a.count }, (_, v) => bone.worldToLocal(new THREE.Vector3().fromBufferAttribute(a, v)))];
  }));
  const before = points();
  for (let i = 0; i < 60 && h.group.getObjectByName('head')!.scale.x > 0.5; i++) {
    const at = h.jointWorld('head', new THREE.Vector3());
    const hit = h.raycast(at.clone().addScaledVector(FRONT, -2), FRONT, 5);
    assert.equal(hit?.region, 'head', `shot ${i}`);
    h.applyHit(hit!, 12, FRONT);
  }
  h.group.updateMatrixWorld(true);
  assert.ok(h.group.getObjectByName('head')!.scale.x < 0.01, 'the head came off');
  assert.ok(h.group.getObjectByName('stump_head')!.scale.x > 0.99, 'with a cap on the neck');
  const cut = bone.worldToLocal(h.jointWorld('head', new THREE.Vector3()));
  let [hair, hump] = [0, 0];
  for (const [surface, now] of points()) {
    const was = before.get(surface);
    if (/hair|scalp/i.test(surface)) {
      hair += now.length;
      const left = now.filter((p) => p.distanceTo(cut) > 0.01);
      assert.equal(left.length, 0, `${left.length} of ${now.length} points of ${surface} are left`);
    } else if (was && CREATURE.test(surface)) {
      was.forEach((p, v) => {
        if (p.z < 0.1 || p.y < 0.14) return;
        hump++;
        assert.ok(p.distanceTo(now[v]!) < 0.002, `a point of the hump moved ${(p.distanceTo(now[v]!) * 100).toFixed(1)} cm`);
      });
    }
  }
  assert.ok(hair > 1000 && hump > 500, `${hair} points of hair and ${hump} of the hump`);
  for (const [joint, mesh] of [['skull', 'head'], ['jaw', 'jaw']] as const) assert.ok(h.jointWorld(mesh, new THREE.Vector3()).distanceTo(h.jointWorld('head', new THREE.Vector3())) < 0.01, `the ${joint} went too`);
});
