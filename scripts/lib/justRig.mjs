/**
 * Shared steps for JUST's first-person rigs rebuilt from the author's FBX (scripts/build-scar-viewmodel.mjs; the same method as
 * scripts/fix-just-weapons-glb.mjs, which keeps its own copy): load the FBX in Node, rebuild a glTF mesh from an FBX skinned
 * part in the glTF's bind space, drop and prune leftovers, re-encode textures as WebP.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import { MeshoptEncoder } from 'meshoptimizer/meshopt_encoder.module.js';
import * as THREE from 'three';

/** FBX units (the camera bone at y = 3400) to glTF units (the camera bone at y = 34). */
export const UNIT = 0.01;

export const stripName = (n) => n.replace(/_\d+$/, '');
/** A bone or joint name as both files can match it: without the exporter's _NNN suffix or any dot. */
export const jointKey = (n) => stripName(n).replace(/\./g, '');

globalThis.window ??= { innerWidth: 1920, innerHeight: 1080 };
globalThis.self ??= globalThis;
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

export function loadFbx(path) {
  const buf = readFileSync(path);
  const warn = console.warn;
  console.warn = () => {};
  try {
    const fbx = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    fbx.updateMatrixWorld(true);
    return fbx;
  } finally {
    console.warn = warn;
  }
}

/**
 * Replace glTF mesh `target` with FBX skinned mesh `o` skinned to the rest pose and carried into the glTF's bind space
 * (the inverse of its joint-world times inverse-bind at the rest pose), with the FBX's UVs and weights (joints by name).
 */
export function rebuildPart(doc, o, target, skinMat, jointIndexByName) {
  const root = doc.getRoot();
  o.skeleton.update();
  const g = o.geometry;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = g.attributes.uv;
  const si = g.attributes.skinIndex;
  const sw = g.attributes.skinWeight;
  const n = pos.count;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const U = new Float32Array(n * 2);
  const J = new Uint16Array(n * 4);
  const W = new Float32Array(n * 4);
  // The FBX loader drops the dots from bone names (hand_L.L -> hand_LL): `jointIndexByName` is keyed the same way (jointKey).
  const boneNames = o.skeleton.bones.map((b) => jointKey(b.name));
  const bm = o.skeleton.boneMatrices;
  const sum = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const S = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    sum.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    let weight = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (!w) continue;
      const gi = jointIndexByName.get(boneNames[si.getComponent(i, k)]);
      if (gi === undefined) throw new Error(`${o.name}: FBX bone ${boneNames[si.getComponent(i, k)]} is not a glTF joint`);
      tmp.fromArray(bm, si.getComponent(i, k) * 16);
      for (let e = 0; e < 16; e++) {
        sum.elements[e] += tmp.elements[e] * w;
        S.elements[e] += skinMat[gi].elements[e] * w;
      }
      J[i * 4 + k] = gi;
      W[i * 4 + k] = w;
      weight += w;
    }
    for (let k = 0; k < 4; k++) W[i * 4 + k] /= weight || 1;
    // FBX local -> world at rest, then into the glTF's bind space.
    M.copy(o.matrixWorld).multiply(o.bindMatrixInverse).multiply(sum).multiply(o.bindMatrix);
    v.fromBufferAttribute(pos, i).applyMatrix4(M).multiplyScalar(UNIT);
    nm.getNormalMatrix(M);
    nv.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
    const Sinv = S.clone().invert();
    v.applyMatrix4(Sinv);
    nv.transformDirection(Sinv).normalize();
    P.set([v.x, v.y, v.z], i * 3);
    N.set([nv.x, nv.y, nv.z], i * 3);
    U.set([uv.getX(i), uv.getY(i)], i * 2);
  }
  const index = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
  const w = weld({ P, N, U, J, W }, index);
  const buffer = root.listBuffers()[0];
  const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer);
  const prim = target.listPrimitives()[0];
  for (const sem of prim.listSemantics()) prim.setAttribute(sem, null);
  prim.setAttribute('POSITION', acc(w.P, 'VEC3'));
  prim.setAttribute('NORMAL', acc(w.N, 'VEC3'));
  prim.setAttribute('TEXCOORD_0', acc(w.U, 'VEC2'));
  prim.setAttribute('JOINTS_0', acc(w.J, 'VEC4'));
  prim.setAttribute('WEIGHTS_0', acc(w.W, 'VEC4'));
  prim.setIndices(acc(w.index, 'SCALAR'));
  const size = new THREE.Box3().setFromArray(w.P).getSize(new THREE.Vector3());
  return `${o.name} -> ${target.getName()}: ${n} vertices welded to ${w.P.length / 3}, ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`;
}

/** Merge vertices that are the same in every attribute (the FBX loader writes three per triangle). */
function weld(a, index) {
  const n = a.P.length / 3;
  const key = (i) => [
    ...Array.from(a.P.subarray(i * 3, i * 3 + 3), (x) => x.toFixed(5)),
    ...Array.from(a.N.subarray(i * 3, i * 3 + 3), (x) => x.toFixed(4)),
    ...Array.from(a.U.subarray(i * 2, i * 2 + 2), (x) => x.toFixed(5)),
    ...a.J.subarray(i * 4, i * 4 + 4),
    ...Array.from(a.W.subarray(i * 4, i * 4 + 4), (x) => x.toFixed(4)),
  ].join(',');
  const seen = new Map();
  const remap = new Uint32Array(n);
  const keep = [];
  for (let i = 0; i < n; i++) {
    const k = key(i);
    let at = seen.get(k);
    if (at === undefined) {
      at = keep.length;
      seen.set(k, at);
      keep.push(i);
    }
    remap[i] = at;
  }
  const pick = (src, size, Ctor) => {
    const out = new Ctor(keep.length * size);
    keep.forEach((i, j) => out.set(src.subarray(i * size, i * size + size), j * size));
    return out;
  };
  return {
    P: pick(a.P, 3, Float32Array), N: pick(a.N, 3, Float32Array), U: pick(a.U, 2, Float32Array),
    J: pick(a.J, 4, Uint16Array), W: pick(a.W, 4, Float32Array), index: index.map((i) => remap[i]),
  };
}

export function dropNode(node) {
  for (const c of node.listChildren()) dropNode(c);
  node.dispose();
}

export function prune(doc) {
  const root = doc.getRoot();
  const orphan = (p) => p.listParents().every((x) => x.propertyType === 'Root');
  for (let changed = true; changed; ) {
    changed = false;
    for (const list of [root.listMeshes(), root.listMaterials(), root.listTextures(), root.listAccessors()]) {
      for (const p of list) {
        if (orphan(p)) {
          // A mesh's primitives keep their material and accessors alive, so they go with it.
          if (p.propertyType === 'Mesh') p.listPrimitives().forEach((prim) => prim.dispose());
          p.dispose();
          changed = true;
        }
      }
    }
  }
}

export function toWebp(doc) {
  const tmp = mkdtempSync(join(tmpdir(), 'just-rig-'));
  try {
    doc.getRoot().listTextures().forEach((tex, i) => {
      if (tex.getMimeType() === 'image/webp') return;
      const src = join(tmp, `${i}.png`);
      const dst = join(tmp, `${i}.webp`);
      writeFileSync(src, tex.getImage());
      const r = spawnSync('magick', [src, '-quality', '88', '-define', 'webp:method=6', dst], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`magick failed: ${r.stderr}`);
      tex.setImage(readFileSync(dst)).setMimeType('image/webp');
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export async function gltfIo() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}
