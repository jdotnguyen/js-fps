#!/usr/bin/env node
/**
 * Builds the first-person rifle viewmodel (ep04-scar-rifle D1): "SCAR" by JUST (https://sketchfab.com/teenjust500), CC BY 4.0
 * (credited in CREDITS.md), https://sketchfab.com/3d-models/scar-afd0c02ccc1847e2a787917dad5ba260.
 *
 *   node scripts/build-scar-viewmodel.mjs <scar.glb> <SCAR.fbx> [outDir]
 *
 * Writes outDir/rifle.glb (default public/assets/models/weapons). The sources live outside the repo (the Sketchfab glTF and the
 * author's FBX); keep your own copy to rebuild.
 *
 * The download has the same fault as JUST's pistol (scripts/fix-just-weapons-glb.mjs): the skeleton and clips are fine, but
 * the glove and sleeve come out about 1000 times too large. The FBX has every part skinned correctly, so each of the five
 * parts (gun body, magazine, trigger, glove, sleeve) is skinned to the rest pose from the FBX and converted into the glTF's
 * bind space (the same method as the pistol's gun). Then the rig's leftovers (crosshair, sun, camera, bone-shape widgets)
 * and the Walk, Run and Idle clips go, the gun bones are named Base / Mag / Trigger, the textures become WebP (1024 px, as
 * downloaded) and the meshes are meshopt-compressed. The game shares the pistol's glove and sleeve textures with it.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { dropNode, gltfIo, loadFbx, prune, rebuildPart, jointKey, toWebp, UNIT } from './lib/justRig.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** FBX skinned mesh -> the glTF mesh it replaces. */
const PARTS = {
  Circle001_low: 'Circle.001_low_Material_0',
  Circle001_low001: 'Circle.001_low.001_Material_0',
  Circle001_low002: 'Circle.001_low.002_Material_0',
  hardknuckle: 'hardknuckle_glove_hardknuckle_0',
  sleeve: 'sleeve_sleeve_st6_generalist_0',
};
const BONES = { Base_060: 'Base', Trigger_061: 'Trigger', Mag_062: 'Mag' };
/** Rig leftovers: the crosshair plane, the sun, the camera on the eye bone, bone-shape widgets and empty name nodes. */
const JUNK_NODES = ['crosshair', 'Sun', 'Camera', 'shape_pose', 'hardknuckle', 'sleeve', 'Circle.001_low', 'Circle.001_low.001', 'Circle.001_low.002'];
/** Walk and Run are unused; Idle is one frame (0 s, which a looping action cannot play) and the same pose as Take's end. */
const DROP_CLIPS = ['Walk', 'Run', 'Idle'];

async function build(glbPath, fbxPath, outDir) {
  const io = await gltfIo();
  const doc = await io.read(glbPath);
  const root = doc.getRoot();
  const report = [];

  for (const node of root.listNodes()) if (BONES[node.getName()]) node.setName(BONES[node.getName()]);
  // Unlike the pistol's, this download's top node is scaled by 0.0523, which puts the skeleton 19 times smaller than the parts
  // rebuilt at UNIT: every bone's turn then swings its part far off its bone (the sleeve stretched across the view, the gun out to
  // the side). Unscaled, the camera bone is at y = 34 like the pistol's and the gloves are the same size.
  for (const top of root.listScenes()[0].listChildren()) top.setScale([1, 1, 1]);
  const camera = root.listNodes().find((n) => jointKey(n.getName()) === 'camera');
  const eyeY = camera ? camera.getWorldTranslation()[1] : NaN;
  if (Math.abs(eyeY - 3400 * UNIT) > 0.1) throw new Error(`camera bone at y = ${eyeY}, expected ${3400 * UNIT}`);
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const jointIndexByName = new Map(joints.map((j, i) => [jointKey(j.getName()), i]));
  const ibm = skin.getInverseBindMatrices();
  const skinMat = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));

  const fbx = loadFbx(fbxPath);
  const done = new Set();
  fbx.traverse((o) => {
    if (!o.isSkinnedMesh || !PARTS[o.name]) return;
    const target = root.listMeshes().find((m) => m.getName() === PARTS[o.name]);
    if (!target) throw new Error(`no glTF mesh ${PARTS[o.name]}`);
    report.push(rebuildPart(doc, o, target, skinMat, jointIndexByName));
    done.add(o.name);
  });
  for (const name of Object.keys(PARTS)) if (!done.has(name)) throw new Error(`FBX part ${name} not found`);

  for (const anim of root.listAnimations()) if (DROP_CLIPS.includes(anim.getName().replace(/^.*\|/, ''))) anim.dispose();
  for (const node of root.listNodes()) if (JUNK_NODES.includes(node.getName())) dropNode(node);
  // The second UV set and the tangents were for the downloads' baked maps; nothing reads them.
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('TEXCOORD_1', null).setAttribute('TANGENT', null);
  prune(doc);
  toWebp(doc);
  if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_texture_webp')) doc.createExtension(EXTTextureWebP).setRequired(true);
  const meshopt = root.listExtensionsUsed().find((e) => e.extensionName === 'EXT_meshopt_compression') ?? doc.createExtension(EXTMeshoptCompression);
  meshopt.setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  root.setExtras({ ...(root.getExtras() ?? {}), license: 'CC-BY-4.0', author: 'JUST (https://sketchfab.com/teenjust500)', rebuilt: 'scripts/build-scar-viewmodel.mjs' });

  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, 'rifle.glb');
  await io.write(out, doc);
  console.log(`rifle: ${out}\n  ${report.join('\n  ')}`);
}

const [glb, fbx, outDir = join(ROOT, 'public/assets/models/weapons')] = process.argv.slice(2);
if (!glb || !fbx || !existsSync(glb) || !existsSync(fbx)) {
  console.error('usage: node scripts/build-scar-viewmodel.mjs <scar.glb> <SCAR.fbx> [outDir]');
  process.exit(1);
}
await build(glb, fbx, outDir);
