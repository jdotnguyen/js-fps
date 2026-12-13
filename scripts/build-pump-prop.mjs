#!/usr/bin/env node
/**
 * Bake JUST's Animated Shotgun (CC BY 4.0) for the rack and pickup, then use the regular prop importer.
 * Run node --experimental-strip-types scripts/build-pump-prop.mjs after rebuilding the viewmodel.
 */
import { mkdtempSync, rmdirSync, unlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import * as THREE from 'three';
import { pruneUnused, readGeom, writeGeom } from './props/convention.ts';
import { runImport } from './props/importer.ts';
import { findMagick } from './props/textures.ts';

const rootDir = resolve(import.meta.dirname, '..');
const entry = {
  id: 'pump_shotgun', source: 'posed.glb', height: 1, triBudget: 2500, texturePxPerM: 512,
  title: 'Animated Shotgun', author: 'JUST', licence: 'CC BY 4.0',
  url: 'https://sketchfab.com/3d-models/animated-shotgun-e048ba220f9e49c29a3e808cddc22a0a',
};

/** Set every node the clip animates to its value at the clip's last key. */
function poseLastFrame(doc, clip) {
  const anim = doc.getRoot().listAnimations().find((a) => a.getName().replace(/^.*\|/, '') === clip);
  if (!anim) throw new Error(`no ${clip} clip (have: ${doc.getRoot().listAnimations().map((a) => a.getName()).join(', ')})`);
  for (const ch of anim.listChannels()) {
    const node = ch.getTargetNode();
    const path = ch.getTargetPath();
    const s = ch.getSampler();
    if (!node || !s || path === 'weights') continue;
    const n = s.getInput().getCount();
    const v = s.getOutput().getElement(s.getInterpolation() === 'CUBICSPLINE' ? (n - 1) * 3 + 1 : n - 1, []);
    if (path === 'rotation') {
      const l = Math.hypot(...v);
      node.setRotation(v.map((x) => x / l));
    } else if (path === 'translation') node.setTranslation(v);
    else if (path === 'scale') node.setScale(v);
  }
}

/** The prop importer expects static geometry. Apply the current pose before it drops the skeleton. */
function bakePrimitive(p, node) {
  const skin = node.getSkin();
  const inverse = skin.getInverseBindMatrices();
  const joints = skin.listJoints().map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix())
    .multiply(new THREE.Matrix4().fromArray(inverse.getElement(i, []))));
  const g = readGeom(p, new THREE.Matrix4());
  const matrix = new THREE.Matrix4();
  const normal = new THREE.Matrix3();
  const v = new THREE.Vector3();
  for (let i = 0; i < g.pos.length / 3; i++) {
    const ids = p.getAttribute('JOINTS_0').getElement(i, []);
    const weights = p.getAttribute('WEIGHTS_0').getElement(i, []);
    matrix.elements.fill(0);
    for (let k = 0; k < weights.length; k++) {
      if (!weights[k]) continue;
      const src = joints[ids[k]].elements;
      for (let m = 0; m < 16; m++) matrix.elements[m] += weights[k] * src[m];
    }
    v.fromArray(g.pos, 3 * i).applyMatrix4(matrix).toArray(g.pos, 3 * i);
    v.fromArray(g.nor, 3 * i).applyMatrix3(normal.getNormalMatrix(matrix)).normalize().toArray(g.nor, 3 * i);
  }
  return g;
}

function mergeByMaterial(gs) {
  const by = new Map();
  for (const g of gs) by.set(g.material, [...(by.get(g.material) ?? []), g]);
  return [...by.values()].map((list) => {
    const nv = list.reduce((n, g) => n + g.pos.length / 3, 0);
    const ni = list.reduce((n, g) => n + g.idx.length, 0);
    const out = { pos: new Float32Array(nv * 3), nor: new Float32Array(nv * 3), uv: list.every((g) => g.uv) ? new Float32Array(nv * 2) : null, idx: new Uint32Array(ni), material: list[0].material };
    let v = 0;
    let i = 0;
    for (const g of list) {
      out.pos.set(g.pos, v * 3);
      out.nor.set(g.nor, v * 3);
      if (out.uv) out.uv.set(g.uv, v * 2);
      for (let k = 0; k < g.idx.length; k++) out.idx[i + k] = g.idx[k] + v;
      v += g.pos.length / 3;
      i += g.idx.length;
    }
    return out;
  });
}

const magick = findMagick();
if (magick.error) throw new Error(magick.error);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(join(rootDir, 'public/assets/models/weapons/shotgun.glb'));
const root = doc.getRoot();
poseLastFrame(doc, 'Take');
const baked = [];
for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh?.getName().startsWith('Remington870')) continue;
  for (const p of mesh.listPrimitives()) baked.push(bakePrimitive(p, node));
}
if (baked.length !== 2) throw new Error('Expected the two gun meshes in the JUST viewmodel');
for (const a of root.listAnimations()) {
  for (const x of [...a.listChannels(), ...a.listSamplers()]) x.dispose();
  a.dispose();
}
for (const x of [...root.listSkins(), ...root.listNodes(), ...root.listScenes(), ...root.listCameras()]) x.dispose();
for (const ext of root.listExtensionsUsed()) if (ext.extensionName !== 'EXT_texture_webp') ext.dispose();

// Project the Rest sight line (glbWeapons.ts) onto +Y, with the top facing +X like the rack slots.
const up = new THREE.Vector3(-2.552, 32.624, 32.42).sub(new THREE.Vector3(-2.36, 33.055, 8.445)).normalize();
const top = new THREE.Vector3(0, 1, 0).addScaledVector(up, -up.y).normalize();
const rack = new THREE.Matrix4().makeBasis(top, up, new THREE.Vector3().crossVectors(top, up)).transpose();
const mesh = doc.createMesh('body');
for (const g of mergeByMaterial(baked)) mesh.addPrimitive(writeGeom(doc, g));
root.setDefaultScene(doc.createScene(entry.id).addChild(doc.createNode('body').setMesh(mesh).setMatrix(rack.toArray())));
pruneUnused(doc);

const rawDir = mkdtempSync(join(tmpdir(), 'pump-prop-'));
const source = join(rawDir, entry.source);
try {
  await io.write(source, doc);
  const result = await runImport([entry], {
    rawDir, magick: magick.bin, outDir: join(rootDir, 'public/assets/models/props'),
    recordsPath: join(rootDir, 'src/data/imported-props.json'), manifestPath: join(rootDir, 'src/data/kit-manifest.json'),
  });
  if (result.failed.length) process.exitCode = 1;
} finally {
  if (existsSync(source)) unlinkSync(source);
  rmdirSync(rawDir);
}
