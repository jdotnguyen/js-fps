import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { bodyGeometryFromModel, mapRig, normaliseBoneName, prepareBodyModel, type PreparedBodyModel } from './bodyModel.ts';
import { JOINT_INDEX, JOINT_NAMES, JOINTS, type JointName } from './skeleton.ts';
import { Humanoid } from './humanoid.ts';
import type { BodyModelLibrary } from './bodyModelLibrary.ts';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';

/** Node has no image decoding: drop textures from the GLB's JSON chunk before parsing. */
async function loadWithoutTextures(url: URL): Promise<THREE.Group> {
  const buf = readFileSync(url);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
    images?: unknown;
    textures?: unknown;
    samplers?: unknown;
    materials?: Array<{ pbrMetallicRoughness?: { baseColorTexture?: unknown; metallicRoughnessTexture?: unknown }; normalTexture?: unknown; occlusionTexture?: unknown; emissiveTexture?: unknown; extensions?: unknown }>;
  };
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    delete m.pbrMetallicRoughness?.baseColorTexture;
    delete m.pbrMetallicRoughness?.metallicRoughnessTexture;
    delete m.normalTexture;
    delete m.occlusionTexture;
    delete m.emissiveTexture;
    delete m.extensions; // KHR_materials_specular carries textures of its own
  }
  let text = Buffer.from(JSON.stringify(json));
  while (text.length % 4) text = Buffer.concat([text, Buffer.from(' ')]);
  const rest = buf.subarray(20 + jsonLen);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12);
  head.write('JSON', 16);
  const glb = Buffer.concat([head, text, rest]);
  const { createGltfLoader } = await import('../render/gltf.ts');
  const gltf = await (await createGltfLoader()).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  return gltf.scene;
}

const CROWD = new URL('../../public/assets/models/infected/necromorph_crowd.glb', import.meta.url);
let cached: PreparedBodyModel | null = null;
async function crowdModel(): Promise<PreparedBodyModel> {
  cached ??= prepareBodyModel(await loadWithoutTextures(CROWD));
  return cached;
}

function worldJoints(m: PreparedBodyModel): Record<JointName, THREE.Vector3> {
  const out = {} as Record<JointName, THREE.Vector3>;
  for (const j of JOINTS) {
    const parent = j.parent ? out[j.parent] : new THREE.Vector3();
    out[j.name] = (parent ?? new THREE.Vector3()).clone().add(new THREE.Vector3(...m.jointOffsets[j.name]));
  }
  return out;
}

test('bone names from common exporters normalise', () => {
  assert.equal(normaliseBoneName('mixamorig:LeftForeArm'), 'leftforearm');
  assert.equal(normaliseBoneName('L_Shoulder_32'), 'l_shoulder');
  assert.equal(normaliseBoneName('Spine3_4'), 'spine3');
});

test('crowd infected model: every game joint placed, standing straight in the rest pose, facing -Z', async () => {
  const m = await crowdModel();
  const w = worldJoints(m);
  for (const name of JOINT_NAMES) assert.ok(m.jointOffsets[name], name);
  // Upright, roughly human proportions at the reference height.
  assert.ok(w.pelvis.y > 0.85 && w.pelvis.y < 1.05, `pelvis at ${w.pelvis.y}`);
  assert.ok(w.head.y > 1.45 && w.head.y < 1.7, `head at ${w.head.y}`);
  assert.ok(Math.abs(w.pelvis.x) < 1e-6 && Math.abs(w.pelvis.z) < 1e-6);
  for (const s of ['L', 'R'] as const) {
    const out = s === 'L' ? -1 : 1;
    assert.ok(w[`thigh_${s}`].x * out > 0.03, `thigh_${s} on its own side`);
    assert.ok(w[`upperArm_${s}`].x * out > 0.1, `upperArm_${s} on its own side`);
    // Arms hang: elbow and wrist below the shoulder, not out in front.
    for (const [a, b] of [[`upperArm_${s}`, `foreArm_${s}`], [`foreArm_${s}`, `hand_${s}`], [`thigh_${s}`, `shin_${s}`], [`shin_${s}`, `foot_${s}`]] as const) {
      const d = w[b].clone().sub(w[a]).normalize();
      assert.ok(d.y < -0.98, `${a} -> ${b} points down (${d.toArray().map((x) => x.toFixed(2))})`);
    }
    assert.ok(w[`foot_${s}`].y > 0.04 && w[`foot_${s}`].y < 0.15, `ankle height ${w[`foot_${s}`].y}`);
  }
});

test('crowd infected model: all triangles kept, weights folded onto game joints, toes point -Z', async () => {
  const m = await crowdModel();
  let tris = 0;
  let toeZ = 0;
  for (const p of m.parts) {
    const g = p.geometry;
    tris += (g.getIndex()?.count ?? 0) / 3;
    const si = g.getAttribute('skinIndex');
    const sw = g.getAttribute('skinWeight');
    for (let v = 0; v < si.count; v++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        assert.ok(si.getComponent(v, k) < JOINTS.length);
        sum += sw.getComponent(v, k);
      }
      assert.ok(Math.abs(sum - 1) < 1e-4, `weights sum to ${sum}`);
    }
    if (p.joint === 'foot_L') {
      g.computeBoundingBox();
      toeZ = g.boundingBox!.min.z;
    }
  }
  assert.equal(tris, m.triangles);
  assert.ok(tris > 4000, `${tris} triangles`);
  assert.ok(toeZ < -0.1, `toes reach ${toeZ} in front of the ankle`);
  for (const j of ['head', 'chest', 'upperArm_L', 'foreArm_R', 'hand_L', 'thigh_R', 'shin_L', 'foot_R'] as const) {
    assert.ok(m.parts.some((p) => p.joint === j), `a piece for ${j}`);
  }
});

test('crowd infected model: a body from it has stumps for every severable joint and separate geometry', async () => {
  const m = await crowdModel();
  const a = bodyGeometryFromModel(m, 1.8, 7);
  const b = bodyGeometryFromModel(m, 1.8, 7);
  assert.equal(a.extraBones.filter((e) => e.kind === 'stump').length, 9);
  assert.notEqual(a.parts[0]!.geometry, b.parts[0]!.geometry);
  assert.ok(Math.abs(a.scale.y - 1.8 / 1.78) < 1e-9);
  for (const p of a.parts) {
    if (!p.surface) continue;
    for (const attr of ['aGlow', 'aRot', 'aSkin', 'color', 'normal', 'position', 'skinIndex', 'skinWeight', 'uv']) {
      assert.ok(p.geometry.getAttribute(attr), `${p.bone}/${p.surface}: ${attr}`);
    }
  }
  for (const [j, r] of Object.entries(m.stumpRadius)) assert.ok(r > 0.02 && r < 0.13, `${j} stump ${r}`);
  assert.equal(JOINT_INDEX.root, 0);
});

test('a humanoid built from the model: textured pieces, hit capsules on the body, an arm can be shot off', async () => {
  const m = await crowdModel();
  const library = { get: (id: string) => (id === 'necromorphCrowd' ? m : undefined) } as unknown as BodyModelLibrary;
  const h = new Humanoid({ seed: 'model-test', outfit: 'crew', role: 'enemy', infection: 2, model: 'necromorphCrowd', height: 1.78 }, { ...enemyCtx(), bodyModels: library });
  assert.equal(h.modelId, 'necromorphCrowd');
  const meshes = h.group.children.filter((c): c is THREE.SkinnedMesh => (c as THREE.SkinnedMesh).isSkinnedMesh);
  // One per model material, plus the wet layer (stump caps).
  assert.equal(meshes.length, Object.keys(m.surfaces).length + 1);
  for (const dt of Array(30).fill(1 / 30)) {
    h.move(new THREE.Vector3(0, 0, -1), dt);
    h.update(dt);
  }
  // Shoot the head from the front: the ray lands on the head capsule.
  const head = h.jointWorld('head');
  const from = head.clone().add(new THREE.Vector3(0, 0.08, -3).applyQuaternion(h.group.quaternion));
  const dir = head.clone().add(new THREE.Vector3(0, 0.08, 0)).sub(from).normalize();
  const hit = h.raycast(from, dir);
  assert.ok(hit, 'head hit');
  assert.equal(hit.region, 'head');
  // Take the left forearm off.
  const arm = h.bones.foreArm_L.localToWorld(new THREE.Vector3(0, -0.12, 0));
  const fromArm = arm.clone().add(new THREE.Vector3(-2, 0, 0).applyQuaternion(h.group.quaternion));
  const armHit = h.raycast(fromArm, arm.clone().sub(fromArm).normalize());
  assert.ok(armHit, 'arm hit');
  let severed = false;
  for (let i = 0; i < 20 && !severed; i++) severed = h.applyHit(armHit, 40, new THREE.Vector3(1, 0, 0)).severed !== null;
  assert.ok(severed, 'forearm severed');
  h.update(1 / 30);
  h.dispose();
});

test('procedural bodies are untouched when no model is asked for', () => {
  const h = new Humanoid({ seed: 'plain', outfit: 'crew', role: 'enemy' }, enemyCtx());
  assert.equal(h.modelId, null);
  h.dispose();
});

test('Sung: the right sleeve and coat move independently below the shoulder blend', async () => {
  const m = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/squad/sung.glb', import.meta.url)));
  const w = worldJoints(m);
  // Halfway down the upper arm is clear of the armpit even after straightening the scan.
  const below = (w.upperArm_R.y + w.foreArm_R.y) / 2;
  const arm = new Set<number>([JOINT_INDEX.upperArm_R, JOINT_INDEX.foreArm_R, JOINT_INDEX.hand_R]);
  let sleeve = 0, bridges = 0;
  for (const { joint, geometry } of m.parts) {
    const pos = geometry.getAttribute('position'), si = geometry.getAttribute('skinIndex'), sw = geometry.getAttribute('skinWeight');
    const index = geometry.getIndex()!;
    const weights = new Float32Array(pos.count);
    for (let v = 0; v < pos.count; v++) {
      for (let k = 0; k < 4; k++) if (arm.has(si.getComponent(v, k))) weights[v]! += sw.getComponent(v, k);
    }
    for (let t = 0; t < index.count; t += 3) {
      const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
      if (tri.some((v) => w[joint].y + pos.getY(v) >= below)) continue;
      if (tri.every((v) => weights[v]! > 0.999)) sleeve++;
      else if (tri.some((v) => weights[v]! > 0.001)) bridges++;
    }
  }
  assert.ok(sleeve > 0, 'the sleeve must carry right-arm weight');
  assert.equal(bridges, 0, `${bridges} triangles join right-arm and body skin below the shoulder`);
});

// Every rigged body model (data/cast/*/body.json, data/body-models.json): the rig maps onto the game joints, stands straight facing -Z with
// its shoes pointing forward, and keeps every limb piece. `unmapped` lists the bones that map to no joint and may only be helpers.
const RIGGED_BODIES: Array<{ name: string; url: string; unmapped: RegExp | null }> = [
  // August Giles' body (data/cast/giles/body.json): a model whose bones were renamed by scripts/fix-mechanic-glb.mjs.
  { name: 'mechanic', url: 'squad/mechanic.glb', unmapped: /^Helper_|^Root$|^GLTF_created/ },
  { name: 'doctor', url: 'squad/doctor.glb', unmapped: /^(_rootJoint|RL_BoneRoot|HipRoot|Waist|NeckUpper|FacialBone|MouthRoot|UpperJaw|Tongue|Teeth|(Left|Right)(Breast|Eye))/ },
  { name: 'priya', url: 'squad/priya.glb', unmapped: /^(_rootJoint|BoneRoot|HipRoot|Waist|NeckUpper|FacialBone|UpperJaw|Tongue|Teeth|(Left|Right)(Breast|Eye))/ },
  { name: 'sung', url: 'squad/sung.glb', unmapped: null },
  { name: 'nick', url: 'squad/nick.glb', unmapped: null },
  { name: 'nick_home', url: 'squad/nick_home.glb', unmapped: null },
  { name: 'bram', url: 'squad/bram.glb', unmapped: null },
  { name: 'ruiz', url: 'squad/ruiz.glb', unmapped: null },
  { name: 'heins', url: 'squad/heins.glb', unmapped: null },
  { name: 'hale', url: 'squad/hale.glb', unmapped: null },
];
for (const body of RIGGED_BODIES) {
  test(`${body.name} model: rig maps, stands straight facing -Z, shoes point forward, keeps every limb piece`, async () => {
    const m = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/assets/models/${body.url}`, import.meta.url)));
    const w = worldJoints(m);
    for (const name of JOINT_NAMES) assert.ok(m.jointOffsets[name], name);
    assert.ok(w.head.y > 1.45 && w.head.y < 1.75, `head at ${w.head.y}`);
    for (const s of ['L', 'R'] as const) {
      const out = s === 'L' ? -1 : 1;
      assert.ok(w[`thigh_${s}`].x * out > 0.03, `thigh_${s} on its own side`);
      assert.ok(w[`upperArm_${s}`].x * out > 0.1, `upperArm_${s} on its own side`);
      for (const [a, b] of [[`upperArm_${s}`, `foreArm_${s}`], [`foreArm_${s}`, `hand_${s}`], [`thigh_${s}`, `shin_${s}`], [`shin_${s}`, `foot_${s}`]] as const) {
        assert.ok(w[b].clone().sub(w[a]).normalize().y < -0.98, `${a} -> ${b} points down`);
      }
      // Shoes extend toward -Z from the ankle.
      const shoe = m.parts.filter((p) => p.joint === `foot_${s}`);
      assert.ok(shoe.length > 0, `foot_${s} has pieces`);
      let zSum = 0;
      let n = 0;
      for (const p of shoe) {
        const pos = p.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) { zSum += pos.getZ(i); n++; }
      }
      assert.ok(zSum / n < 0, `foot_${s} pieces centred ahead (-Z) of the ankle (${(zSum / n).toFixed(3)})`);
    }
    if (body.unmapped) assert.ok(m.unmapped.every((u) => body.unmapped!.test(u)), `only helpers and face bones unmapped: ${m.unmapped.join(',')}`);
    else assert.deepEqual(m.unmapped, []);
  });
}
// The hero's body (data/body-models.json "necromorph"): a 67-bone rig kept as supplied except that its animation clips were dropped.
test('necromorph model: rig maps, stands straight facing -Z, keeps every limb piece', async () => {
  const m = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/infected/necromorph_slasher.glb', import.meta.url)));
  const j = worldJoints(m);
  assert.ok(j.head.y > j.pelvis.y && j.pelvis.y > j.foot_L.y, 'head over pelvis over feet');
  assert.ok(j.foot_L.x < j.foot_R.x, 'left at -X');
  const parts = new Set(m.parts.map((p) => p.joint));
  for (const need of ['head', 'upperArm_L', 'upperArm_R', 'foreArm_L', 'foreArm_R', 'thigh_L', 'thigh_R', 'shin_L', 'shin_R'] as JointName[]) assert.ok(parts.has(need), `piece for ${need}`);
});

/** Bones from a GLB's node tree only (names and parents, no mesh decode): enough for mapRig. */
function rigBones(url: URL): THREE.Bone[] {
  const buf = readFileSync(url);
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as { nodes: Array<{ name?: string; children?: number[] }>; skins: Array<{ joints: number[] }> };
  const node = json.nodes.map((n, i) => Object.assign(new THREE.Bone(), { name: n.name ?? `node${i}` }));
  json.nodes.forEach((n, i) => n.children?.forEach((c) => node[i]!.add(node[c]!)));
  return json.skins[0]!.joints.map((i) => node[i]!);
}

test('the secondary-limb rule changes no rig except the necromorph', () => {
  const models = bodyModelsJson as Record<string, { url: string }>;
  for (const [id, { url }] of Object.entries(models)) {
    const bones = rigBones(new URL(`../../public/${url}`, import.meta.url));
    const now = mapRig(bones);
    const before = mapRig(bones, [], { secondaryLimbs: false });
    if (id === 'necromorph') assert.notDeepEqual(now.jointOf, before.jointOf, 'necromorph: the rule fires');
    else assert.deepEqual(now, before, `${id}: mapping unchanged`);
  }
});

// The admin assistant's body (data/body-models.json "assistant"): the "Lady in a trenchcoat" Mixamo rig, duplicate copy dropped and
// textures re-encoded by scripts/fix-trenchcoat-glb.mjs.
test('assistant model: rig maps, stands straight, keeps every limb piece', async () => {
  const m = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/crew/assistant.glb', import.meta.url)));
  const w = worldJoints(m);
  for (const name of JOINT_NAMES) assert.ok(m.jointOffsets[name], name);
  assert.ok(w.head.y > 1.45 && w.head.y < 1.8, `head at ${w.head.y}`);
  for (const s of ['L', 'R'] as const) {
    const out = s === 'L' ? -1 : 1;
    assert.ok(w[`thigh_${s}`].x * out > 0.03, `thigh_${s} on its own side`);
    assert.ok(w[`upperArm_${s}`].x * out > 0.1, `upperArm_${s} on its own side`);
    assert.ok(m.parts.some((p) => p.joint === `foot_${s}`), `foot_${s} has pieces`);
  }
  assert.ok(m.unmapped.every((n) => /rootJoint$/.test(n)), `unmapped ${m.unmapped.join(', ')}`); // only the exporter's wrapper bone
  // Nothing is blown up: hair, eyes and shoes were once 6x too big after a bad skin rewrite.
  for (const p of m.parts) {
    const s = new THREE.Box3().setFromBufferAttribute(p.geometry.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3());
    assert.ok(Math.max(s.x, s.y, s.z) < 0.7, `${p.joint}/${p.surface} is ${s.toArray().map((x) => x.toFixed(2)).join(' x ')} m`);
  }
});

// Crowd necromorph (data/body-models.json "necromorphCrowd"): a Mixamo-named 34-bone rig, animation dropped and textures re-encoded.
test('necromorphCrowd model: rig maps, stands straight facing -Z, keeps every limb piece', async () => {
  const m = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/infected/necromorph_crowd.glb', import.meta.url)));
  const j = worldJoints(m);
  assert.ok(j.head.y > j.pelvis.y && j.pelvis.y > j.foot_L.y, 'head over pelvis over feet');
  assert.ok(j.foot_L.x < j.foot_R.x, 'left at -X');
  const parts = new Set(m.parts.map((p) => p.joint));
  for (const need of ['head', 'upperArm_L', 'upperArm_R', 'foreArm_L', 'foreArm_R', 'thigh_L', 'thigh_R', 'shin_L', 'shin_R'] as JointName[]) assert.ok(parts.has(need), `piece for ${need}`);
  assert.ok(m.triangles > 4000, `${m.triangles} triangles`);
});

test('the crowd picks a model every time: no procedural shamblers or play-dead bodies are left', async () => {
  const { BodyModelLibrary } = await import('./bodyModelLibrary.ts');
  const { Rng } = await import('../core/rng.ts');
  const table = bodyModelsJson as ConstructorParameters<typeof BodyModelLibrary>[0];
  const lib = new BodyModelLibrary(table);
  const prepared = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/infected/necromorph_crowd.glb', import.meta.url)));
  const loaded = (lib as unknown as { loaded: Map<string, unknown> }).loaded;
  for (const id of Object.keys(table)) loaded.set(id, prepared);
  const rng = new Rng(7);
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) for (const v of ['shambler', 'playDead']) {
    const id = lib.pick(v, rng.fork(`s${i}${v}`));
    assert.ok(id, `${v} spawn ${i} got no model`);
    seen.add(id);
  }
  assert.ok(seen.has('necromorphCrowd') && seen.has('gameChar'));
  assert.ok(!seen.has('priya'), 'squad bodies never join the crowd');
});

// Crowd game character (data/body-models.json "gameChar"): Mixamo-named 41-bone rig, decimated by scripts/fix-gamechar-glb.mjs.
test('gameChar model: rig maps, stands straight facing -Z, keeps every limb piece, within the crowd budget', async () => {
  const m = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/infected/gamechar.glb', import.meta.url)));
  const j = worldJoints(m);
  assert.ok(j.head.y > j.pelvis.y && j.pelvis.y > j.foot_L.y, 'head over pelvis over feet');
  assert.ok(j.foot_L.x < j.foot_R.x, 'left at -X');
  const parts = new Set(m.parts.map((p) => p.joint));
  // The source zombie has lost most of its right arm (a stub of shoulder and upper arm), so only the left arm is required.
  for (const need of ['head', 'upperArm_L', 'foreArm_L', 'hand_L', 'thigh_L', 'thigh_R', 'shin_L', 'shin_R'] as JointName[]) assert.ok(parts.has(need), `piece for ${need}`);
  assert.ok(m.triangles < 25000, `${m.triangles} triangles`);
});

// Scientist / botanist models (multi-skin KHR_mesh_quantization): every sub-mesh (eyeballs, mouth, glasses, body) must stay properly scaled.
for (const file of ['botanist_1.glb', 'botanist_2.glb', 'botanist_3.glb'] as const) {
  test(`${file}: multi-skin quantized sub-meshes stay properly scaled and proportioned`, async () => {
    const m = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/assets/models/crew/${file}`, import.meta.url)));
    const w = worldJoints(m);
    assert.ok(w.head.y > 1.45 && w.head.y < 1.78, `${file} head at ${w.head.y}`);
    for (const p of m.parts) {
      const s = new THREE.Box3().setFromBufferAttribute(p.geometry.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3());
      const limit = p.joint === 'head' ? 0.35 : 0.75;
      assert.ok(Math.max(s.x, s.y, s.z) < limit, `${file} ${p.joint}/${p.surface} is ${s.toArray().map((x) => x.toFixed(2)).join(' x ')} m`);
    }
  });
}

test('August Giles mechanic model is never reused on generic crew/maintenance/engineer NPCs', async () => {
  const { castSpec, CREW_LOOKS } = await import('./castLooks.ts');
  for (const look of CREW_LOOKS) {
    for (const id of ['crew_1', 'crew_2', 'crew_3', 'maint_1', 'eng_1', 'eng_2']) {
      assert.notEqual(castSpec(look, id).model, 'mechanic', `${look}/${id} should not reuse Giles' mechanic model`);
    }
  }
});

// Note: `public/assets/models/infected/rusher.glb` moved to the standalone Stalker CreatureRig (openspec rig-stalker D6);
// its rig coverage lives in `src/data/creatures/stalker/stalker.test.ts` and `src/actors/creature/isolation.test.ts`.
test('exporter prefixes normalise without changing any shipped humanoid model\'s bone names', () => {
  assert.equal(normaliseBoneName('Bone_SM_Pelvis_1'), 'pelvis');
  assert.equal(normaliseBoneName('Bone_SM_Spine2_15'), 'spine2');
  assert.equal(normaliseBoneName('_guideBn_UpperArm_L_19'), 'upperarm_l');
  assert.equal(normaliseBoneName('Bone_SM_ForeArm_R_54'), 'forearm_r');
  assert.equal(normaliseBoneName('null_Spine_13'), 'null_spine');
  const before = (name: string): string => name.replace(/^mixamorig\d*[:_]?/i, '').replace(/_\d+$/, '').replace(/^bip\d*[\s_]/i, '').toLowerCase();
  const models = bodyModelsJson as Record<string, { url: string }>;
  let checked = 0;
  for (const [id, { url }] of Object.entries(models)) {
    for (const b of rigBones(new URL(`../../public/${url}`, import.meta.url))) {
      assert.equal(normaliseBoneName(b.name), before(b.name), `${id}: ${b.name}`);
      checked++;
    }
  }
  assert.ok(checked > 500, `${checked} bones checked`);
});
