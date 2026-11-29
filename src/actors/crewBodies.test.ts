import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { prepareBodyModel, type PreparedBodyModel } from './bodyModel.ts';
import { JOINT_NAMES, JOINTS, type JointName } from './skeleton.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';

/**
 * Crowd variety bodies (ADR-0026, ADR-0029): three Renderpeople scans (office1-3, bones renamed by scripts/prep-crew-glb.py),
 * a security guard and an SCP scientist (Mixamo rigs). Each must map, stand straight facing -Z and keep its limbs.
 */

/** Node has no image decoding: drop textures from the GLB's JSON chunk before parsing. */
async function loadWithoutTextures(url: URL): Promise<THREE.Group> {
  const buf = readFileSync(url);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
    images?: unknown;
    textures?: unknown;
    samplers?: unknown;
    materials?: Array<{ pbrMetallicRoughness?: { baseColorTexture?: unknown }; normalTexture?: unknown; extensions?: unknown }>;
  };
  delete json.images;
  delete json.textures;
  delete json.samplers;
  for (const m of json.materials ?? []) {
    delete m.pbrMetallicRoughness?.baseColorTexture;
    delete m.normalTexture;
    delete m.extensions;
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
  return (await (await createGltfLoader()).parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')).scene;
}

function worldJoints(m: PreparedBodyModel): Record<JointName, THREE.Vector3> {
  const out = {} as Record<JointName, THREE.Vector3>;
  for (const j of JOINTS) out[j.name] = (j.parent ? out[j.parent]!.clone() : new THREE.Vector3()).add(new THREE.Vector3(...m.jointOffsets[j.name]));
  return out;
}

const TABLE = bodyModelsJson as Record<string, { url: string; credit?: { license?: string } }>;
const NEW = ['office1', 'office2', 'office3', 'guard1'];

for (const id of NEW) {
  test(`${id} model: rig maps, stands straight facing -Z, keeps every limb piece`, async () => {
    const entry = TABLE[id];
    assert.ok(entry, `${id} is in the body model table`);
    assert.equal(entry.credit?.license, 'CC-BY-4.0');
    const m = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/${entry.url}`, import.meta.url)));
    const w = worldJoints(m);
    for (const name of JOINT_NAMES) assert.ok(m.jointOffsets[name], name);
    assert.ok(w.head.y > 1.45 && w.head.y < 1.8, `head at ${w.head.y}`);
    assert.ok(w.pelvis.y > 0.85 && w.pelvis.y < 1.1, `pelvis at ${w.pelvis.y}`);
    for (const s of ['L', 'R'] as const) {
      const out = s === 'L' ? -1 : 1;
      assert.ok(w[`thigh_${s}`].x * out > 0.03, `thigh_${s} on its own side`);
      assert.ok(w[`upperArm_${s}`].x * out > 0.1, `upperArm_${s} on its own side`);
      for (const limb of ['foot', 'shin', 'thigh', 'foreArm', 'upperArm'] as const) assert.ok(m.parts.some((p) => p.joint === `${limb}_${s}`), `${limb}_${s} has pieces`);
    }
    assert.ok(m.parts.some((p) => p.joint === 'head'), 'head has pieces');
    assert.ok(m.triangles > 10_000 && m.triangles < 30_000, `${m.triangles} triangles, within the crowd budget`);
    for (const p of m.parts) {
      const s = new THREE.Box3().setFromBufferAttribute(p.geometry.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3());
      assert.ok(Math.max(s.x, s.y, s.z) < 0.7, `${p.joint}/${p.surface} is ${s.toArray().map((x) => x.toFixed(2)).join(' x ')} m`);
    }
  });
}

test('every model a level NPC names exists, and named characters keep their own bodies', () => {
  const level = readLevel('slice01') as { rooms: Array<{ npcs?: Array<{ id: string; model?: string }> }> };
  const NAMED = new Set(['mechanic', 'doctor', 'priya', 'heins', 'hale', 'ruiz', 'sung']);
  for (const r of level.rooms) {
    for (const n of r.npcs ?? []) {
      if (!n.model) continue;
      assert.ok(TABLE[n.model], `${n.id}: model "${n.model}" is in the body model table`);
      assert.ok(!NAMED.has(n.model), `${n.id} does not wear a named character's body (${n.model})`);
    }
  }
});

test('exactly one NPC in slice01 wears the guard1 body: the dock guard (dock-checkpoint)', async () => {
  const { castSpec } = await import('./castLooks.ts');
  const level = readLevel('slice01') as { rooms: Array<{ npcs?: Array<{ id: string; look: string; model?: string }> }> };
  const wearers: string[] = [];
  for (const r of level.rooms) for (const n of r.npcs ?? []) if ((n.model ?? castSpec(n.look, n.id).model) === 'guard1') wearers.push(n.id);
  assert.deepEqual(wearers, ['dock_guard']);
});

test('guard1 enables handRig with 30 finger bones and inward-aligned distal curl axes (fix-dock-guard-posture-and-wand D2)', async () => {
  const entry = TABLE.guard1 as { url: string; handRig?: boolean };
  assert.equal(entry.handRig, true, 'guard1 has handRig enabled');
  const m = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/${entry.url}`, import.meta.url)), { detailHands: true });
  const fingers = m.handBones.filter((b) => b.kind === 'finger');
  assert.equal(fingers.length, 30, 'guard1 builds 30 finger bones (15 per hand)');
  for (const side of ['L', 'R'] as const) {
    for (const fn of ['index', 'middle', 'ring', 'pinky'] as const) {
      const p1 = fingers.find((b) => b.side === side && b.finger === fn && b.phalanx === 1)!;
      const p3 = fingers.find((b) => b.side === side && b.finger === fn && b.phalanx === 3)!;
      const dot = p1.curlAxis[0] * p3.curlAxis[0] + p1.curlAxis[1] * p3.curlAxis[1] + p1.curlAxis[2] * p3.curlAxis[2];
      assert.ok(dot > 0.7, `${side} ${fn} phalanx 3 curlAxis aligns with phalanx 1 (dot=${dot.toFixed(2)})`);
    }
  }
});
