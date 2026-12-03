import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO, type Document, type Mesh, type Node } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import * as THREE from 'three';
import { CUES } from '../src/render/viewmodel/viewmodel.ts';

/**
 * Jay's first-person shotgun as `scripts/build-benelli-viewmodel.mjs` writes it (benelli-viewmodel): the clips and gun bones
 * the viewmodel code names, Walk and Run left out, the author's licence, a size budget, and that the gun sits in the hands
 * in the rest pose, and that the per-shell loops cut from ReloadOne and ReloadOne2 repeat and hand over without a jump. Loaded as the Sketchfab file ships it, the gun is about 4.7 times too big and away from the hands; the
 * script rebuilds it from the author's FBX. The test reads the committed asset, since the sources live outside the repo.
 */

const FILE = join(resolve(import.meta.dirname, '..'), 'public/assets/models/weapons/shotgun.glb');

const load = async (): Promise<Document> => {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(FILE);
};

/** The rest-pose bounds of a skinned mesh (node default pose): sum of weight * joint-world * inverse-bind, on each vertex. */
function restBounds(doc: Document, mesh: Mesh): THREE.Box3 {
  const skin = doc.getRoot().listSkins()[0]!;
  const joints = skin.listJoints();
  const ibm = skin.getInverseBindMatrices()!;
  const skinMat = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const sum = new THREE.Matrix4();
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION')!;
    const jnt = prim.getAttribute('JOINTS_0')!;
    const wgt = prim.getAttribute('WEIGHTS_0')!;
    for (let i = 0; i < pos.getCount(); i++) {
      sum.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
      const j = jnt.getElement(i, []);
      const w = wgt.getElement(i, []);
      for (let k = 0; k < 4; k++) for (let e = 0; e < 16; e++) sum.elements[e]! += skinMat[j[k]!]!.elements[e]! * w[k]!;
      box.expandByPoint(v.fromArray(pos.getElement(i, [])).applyMatrix4(sum));
    }
  }
  return box;
}

const meshWith = (doc: Document, material: string): Mesh[] =>
  doc.getRoot().listMeshes().filter((m) => m.listPrimitives().some((p) => p.getMaterial()?.getName() === material));
const boneAt = (doc: Document, name: string): THREE.Vector3 => {
  const n = doc.getRoot().listNodes().find((x) => x.getName() === name);
  assert.ok(n, `bone ${name}`);
  return new THREE.Vector3(...(n.getWorldTranslation() as [number, number, number]));
};

test('shotgun.glb: the clips and gun bones the viewmodel names, no movement clips, the author\'s licence', async () => {
  const doc = await load();
  const clips = doc.getRoot().listAnimations().map((a) => a.getName());
  assert.deepEqual([...clips].sort(), ['Idle', 'ReloadFull', 'ReloadOne', 'ReloadOne2', 'ReloadOne2Loop', 'ReloadOneLoop', 'Shoot', 'ShootLast']);
  const names = doc.getRoot().listNodes().map((n) => n.getName());
  for (const b of ['Base', 'Bolt', 'Shell', 'thumb_1_L_06']) assert.ok(names.includes(b), `bone ${b}`);
  assert.ok(!names.some((n) => /^(Main|Slider|Shell)_\d+$/.test(n)), 'gun bones are renamed');
  const extras = doc.getRoot().getExtras() as { license?: string; author?: string };
  assert.equal(extras.license, 'CC-BY-4.0');
  assert.ok(extras.author?.includes('Cransh'), 'credited to Cransh');
  assert.ok(doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_texture_webp'), 'WebP textures');
  const mb = statSync(FILE).size / 1e6;
  assert.ok(mb < 3.0, `${mb.toFixed(2)} MB`);
});

test('shotgun.glb: the arms are the pistol\'s sleeve and glove (one pair of hands)', async () => {
  const doc = await load();
  const mats = doc.getRoot().listMaterials().map((m) => m.getName());
  for (const m of ['sleeve_st6_generalist', 'glove_hardknuckle']) assert.ok(mats.includes(m), `material ${m}`);
});

test('shotgun.glb: the gun lies in the hands at rest, a little over a metre long', async () => {
  const doc = await load();
  const body = restBounds(doc, meshWith(doc, 'TTI_Benelli_M4')[0]!);
  const size = body.getSize(new THREE.Vector3());
  // A hand is 8 units (0.19 m): the M4 is about 1.12 m.
  assert.ok(size.z > 44 && size.z < 49, `body length ${size.z.toFixed(1)} units`);
  assert.ok(size.y < 12 && size.x < 4, `body height ${size.y.toFixed(1)}, width ${size.x.toFixed(1)}`);
  const base = boneAt(doc, 'Base');
  assert.ok(body.containsPoint(base), 'the Base bone is inside the gun');
  // Both hands are on it: the right at the grip behind the trigger, the left on the forend ahead of it.
  const gloves = restBounds(doc, meshWith(doc, 'glove_hardknuckle')[0]!);
  assert.ok(gloves.intersectsBox(body), 'the gloves touch the gun');
  for (const hand of ['hand_R_031', 'hand_L_05']) {
    const h = boneAt(doc, hand);
    const d = Math.max(body.min.y - h.y, h.y - body.max.y, 0) + Math.max(body.min.z - h.z, h.z - body.max.z, 0);
    assert.ok(d < 4, `${hand} is ${d.toFixed(1)} units from the gun`);
  }
});

/** Every node's world position under a clip at time t (nodes without a channel at their default transform). */
function posed(doc: Document, clip: string, t: number): Map<string, THREE.Vector3> {
  const anim = doc.getRoot().listAnimations().find((a) => a.getName() === clip);
  assert.ok(anim, clip);
  const local = new Map<Node, Record<string, number[]>>();
  for (const ch of anim.listChannels()) {
    const s = ch.getSampler()!;
    const inp = s.getInput()!.getArray()!;
    const out = s.getOutput()!;
    let i = 0;
    while (i < inp.length - 1 && inp[i + 1]! <= t) i++;
    const j = Math.min(i + 1, inp.length - 1);
    const a = out.getElement(i, [] as number[]);
    const b = out.getElement(j, [] as number[]);
    const f = j === i ? 0 : THREE.MathUtils.clamp((t - inp[i]!) / (inp[j]! - inp[i]!), 0, 1);
    const v = a.length === 4 ? new THREE.Quaternion().fromArray(a).slerp(new THREE.Quaternion().fromArray(b), f).toArray() : a.map((x, k) => x + (b[k]! - x) * f);
    local.set(ch.getTargetNode()!, { ...local.get(ch.getTargetNode()!), [ch.getTargetPath()!]: v });
  }
  const out = new Map<string, THREE.Vector3>();
  const walk = (node: Node, parent: THREE.Matrix4): void => {
    const l = local.get(node) ?? {};
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...((l.translation ?? node.getTranslation()) as [number, number, number])),
      new THREE.Quaternion(...((l.rotation ?? node.getRotation()) as [number, number, number, number])),
      new THREE.Vector3(...((l.scale ?? node.getScale()) as [number, number, number])),
    ).premultiply(parent);
    out.set(node.getName(), new THREE.Vector3().setFromMatrixPosition(m));
    for (const c of node.listChildren()) walk(c, m);
  };
  for (const n of doc.getRoot().listScenes()[0]!.listChildren()) walk(n, new THREE.Matrix4());
  return out;
}
const farthest = (a: Map<string, THREE.Vector3>, b: Map<string, THREE.Vector3>, skip: string[] = []): number =>
  Math.max(...[...a].filter(([n]) => !skip.includes(n)).map(([n, p]) => p.distanceTo(b.get(n)!)));

for (const clip of ['ReloadOne', 'ReloadOne2'] as const) {
  test(`shotgun.glb: ${clip}Loop repeats without a jump and is ${clip}'s own pose where the game hands over, at the times it uses`, async () => {
    const doc = await load();
    const loop = doc.getRoot().listAnimations().find((a) => a.getName() === `${clip}Loop`)!;
    const { loopOf, rest, enter, seat } = loop.getExtras() as { loopOf: string; rest: number; enter: number; seat: number };
    const cues = CUES.shotgun.loops[clip];
    assert.equal(loopOf, clip);
    assert.equal(rest, cues.at, 'viewmodel.ts CUES.shotgun.loops: the clip time of the hand-over');
    assert.ok(Math.abs(enter - cues.enter) < 1e-3, `and the loop time of it, ${enter.toFixed(3)}`);
    assert.ok(Math.abs(seat - 0.07 - cues.shell) < 2e-3, `and the shell cue, 0.07 s before it seats at ${seat.toFixed(3)}`);
    const len = Math.max(...loop.listSamplers().map((s) => s.getInput()!.getMax([])[0]!));
    assert.ok(len > 0.6 && len < 1.0, `one shell a pass, ${len.toFixed(2)} s`);
    // A unit is 2.4 cm: every bone within a millimetre or so.
    assert.ok(farthest(posed(doc, loop.getName(), len), posed(doc, loop.getName(), 0), ['Shell']) < 0.05, 'it ends where it starts');
    assert.ok(farthest(posed(doc, loop.getName(), enter), posed(doc, clip, rest)) < 0.1, 'the clip and the loop meet, shell and all');
    // Each pass the next shell is taken off the saddle: it appears there under the hand, from the tube where the last went.
    const start = posed(doc, loop.getName(), 0);
    assert.ok(start.get('Shell')!.distanceTo(start.get('hand_R_031')!) < 6, 'the new shell is in the hand');
  });
}
