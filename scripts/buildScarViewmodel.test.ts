import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NodeIO, type Document, type Mesh } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import * as THREE from 'three';

/**
 * The first-person rifle as `scripts/build-scar-viewmodel.mjs` writes it (ep04-scar-rifle D1): the clips and gun bones the
 * viewmodel names, no rig leftovers, the author's licence, a size budget, and every part on its bones at rest. The Sketchfab
 * download fails the last check: its glove and sleeve are about 1000 times too large. Reads the committed asset.
 */

const FILE = join(resolve(import.meta.dirname, '..'), 'public/assets/models/weapons/rifle.glb');

const load = async (): Promise<Document> => {
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(FILE);
};

/** Rest-pose world bounds of a skinned mesh: sum of weight * joint-world * inverse-bind, applied to each vertex. */
function restBounds(doc: Document, mesh: Mesh): THREE.Box3 {
  const skin = doc.getRoot().listSkins()[0]!;
  const joints = skin.listJoints();
  const ibm = skin.getInverseBindMatrices()!;
  const skinMat = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
  const prim = mesh.listPrimitives()[0]!;
  const pos = prim.getAttribute('POSITION')!;
  const jnt = prim.getAttribute('JOINTS_0')!;
  const wgt = prim.getAttribute('WEIGHTS_0')!;
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const sum = new THREE.Matrix4();
  for (let i = 0; i < pos.getCount(); i++) {
    sum.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    const j = jnt.getElement(i, []);
    const w = wgt.getElement(i, []);
    for (let k = 0; k < 4; k++) for (let e = 0; e < 16; e++) sum.elements[e]! += skinMat[j[k]!]!.elements[e]! * w[k]!;
    box.expandByPoint(v.fromArray(pos.getElement(i, [])).applyMatrix4(sum));
  }
  return box;
}

const meshNamed = (doc: Document, name: string): Mesh => {
  const m = doc.getRoot().listMeshes().find((x) => x.getName() === name);
  assert.ok(m, `mesh ${name}`);
  return m;
};

test('rifle.glb: the clips and gun bones the viewmodel names, no rig leftovers, the author\'s licence, under 4 MB', async () => {
  const doc = await load();
  const clips = doc.getRoot().listAnimations().map((a) => a.getName().replace(/^.*\|/, ''));
  assert.deepEqual([...clips].sort(), ['Hide', 'Reload', 'Shoot', 'Take']);
  const names = doc.getRoot().listNodes().map((n) => n.getName());
  for (const b of ['Base', 'Mag', 'Trigger', 'camera_01']) assert.ok(names.includes(b), `bone ${b}`);
  assert.ok(!names.some((n) => /^(Base|Mag|Trigger)_\d+$/.test(n)), 'gun bones are renamed');
  for (const junk of ['crosshair', 'Sun', 'Camera', 'shape_pose']) assert.ok(!names.includes(junk), `${junk} is gone`);
  assert.deepEqual(doc.getRoot().listMaterials().map((m) => m.getName()).sort(), ['Material', 'glove_hardknuckle', 'sleeve_st6_generalist']);
  const extras = doc.getRoot().getExtras() as { license?: string; author?: string };
  assert.equal(extras.license, 'CC-BY-4.0');
  assert.ok(extras.author?.includes('JUST'), 'credited to JUST');
  assert.ok(doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_texture_webp'), 'WebP textures');
  const mb = statSync(FILE).size / 1e6;
  assert.ok(mb < 4, `${mb.toFixed(2)} MB`);
});

test('rifle: every part sits on its bones at rest, a rifle and two hands the size of the pistol\'s', async () => {
  const doc = await load();
  const body = restBounds(doc, meshNamed(doc, 'Circle.001_low_Material_0'));
  const mag = restBounds(doc, meshNamed(doc, 'Circle.001_low.001_Material_0'));
  const trigger = restBounds(doc, meshNamed(doc, 'Circle.001_low.002_Material_0'));
  const glove = restBounds(doc, meshNamed(doc, 'hardknuckle_glove_hardknuckle_0'));
  const sleeve = restBounds(doc, meshNamed(doc, 'sleeve_sleeve_st6_generalist_0'));
  const centre = (b: THREE.Box3): THREE.Vector3 => b.getCenter(new THREE.Vector3());
  const size = (b: THREE.Box3): THREE.Vector3 => b.getSize(new THREE.Vector3());
  // Units are 0.024 m: the rifle is about 0.58 m from muzzle to the back of the receiver (the stock is out of view), and each part is near its own bone.
  assert.ok(size(body).z > 20 && size(body).z < 30, `body length ${size(body).z.toFixed(2)}`);
  // The bones' heads are not at the parts (the Mag bone sits at the gun's origin), so the parts are checked against the body.
  assert.ok(body.clone().expandByScalar(0.5).containsPoint(centre(trigger)), `trigger at ${centre(trigger).toArray().map((x) => x.toFixed(1))} inside the body`);
  assert.ok(body.distanceToPoint(centre(mag)) < 2 && size(mag).y > 4 && size(mag).y < 9, `magazine at ${centre(mag).toArray().map((x) => x.toFixed(1))}, ${size(mag).y.toFixed(1)} tall, under the body`);
  assert.ok(centre(mag).y < centre(body).y, 'the magazine hangs below the body');
  // The gloves span the two hands on the gun (grip and handguard), each hand 8 units: tens of units, not thousands.
  for (const [name, b] of [['glove', glove], ['sleeve', sleeve]] as const) {
    const s = size(b);
    assert.ok(Math.max(s.x, s.y, s.z) < 30, `${name} ${s.x.toFixed(1)} x ${s.y.toFixed(1)} x ${s.z.toFixed(1)}`);
    assert.ok(b.intersectsBox(body.clone().expandByScalar(3)), `${name} reaches the rifle`);
  }
});

/** Set every node a clip keys to its value at the clip's last frame (the game holds Take's last frame as its rest pose). */
function holdLastFrame(doc: Document, clip: string): void {
  const anim = doc.getRoot().listAnimations().find((a) => a.getName().replace(/^.*\|/, '') === clip);
  assert.ok(anim, `clip ${clip}`);
  for (const ch of anim.listChannels()) {
    const out = ch.getSampler()!.getOutput()!;
    const v = out.getElement(out.getCount() - 1, new Array<number>(out.getElementSize()).fill(0));
    const node = ch.getTargetNode()!;
    const path = ch.getTargetPath();
    if (path === 'translation') node.setTranslation(v as [number, number, number]);
    else if (path === 'rotation') node.setRotation(v as [number, number, number, number]);
    else if (path === 'scale') node.setScale(v as [number, number, number]);
  }
}

// Regression: the download's top node scales the skeleton 19 times smaller than the parts; posed by a clip, each part then swung
// far off its bone (the sleeve stretched across the view, the gun out to the side), though the unposed check above still passed.
test('rifle: posed by its clips, the skeleton is the pistol\'s size and the gloves stay on the hands', async () => {
  const doc = await load();
  holdLastFrame(doc, 'Take');
  const node = (name: string) => {
    const n = doc.getRoot().listNodes().find((x) => x.getName().replace(/_\d+$/, '') === name);
    assert.ok(n, `bone ${name}`);
    return new THREE.Vector3(...n.getWorldTranslation());
  };
  assert.ok(Math.abs(node('camera').y - 34) < 0.1, `camera bone at y = ${node('camera').y.toFixed(2)}, the pistol's is at 34`);
  const glove = restBounds(doc, meshNamed(doc, 'hardknuckle_glove_hardknuckle_0'));
  for (const hand of ['hand_L.L', 'hand_L.R']) {
    const at = node(hand);
    assert.ok(glove.distanceToPoint(at) < 1, `${hand} at ${at.toArray().map((x) => x.toFixed(1))} is in a glove`);
  }
  const body = restBounds(doc, meshNamed(doc, 'Circle.001_low_Material_0'));
  assert.ok(body.distanceToPoint(node('Base')) < 3, 'the gun is on its bone');
});
