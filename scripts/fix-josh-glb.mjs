// Prepares the Sketchfab "Nathan Animated 003 - Walking 3D Man" GLB (Renderpeople, CC-BY 4.0;
// https://sketchfab.com/3d-models/nathan-animated-003-walking-3d-man-143a2b1ea5eb4385ae90a73657aca3bc) as the body of Josh Burrill,
// the TAG chemist of Episode 2 (openspec ep02-sub-descent-cinematic, design D8).
//   node scripts/fix-josh-glb.mjs <nathan_animated_003_-_walking_3d_man.glb> [rp_nathan_animated_003_dif.jpeg] [public/assets/models/squad/josh.glb]
// The sources (kept outside the repository, like every body source) are the Sketchfab GLB download and, from the original
// download's `textures/` folder, the 8192 px diffuse (19 MB). Without the second, the GLB's own 1024 px JPEG is used.
// The GLB is a Renderpeople scan rigged and animated by Renderpeople: one skinned mesh (~21.5k triangles, one material, a 1024 px
// colour JPEG, no normal map), Y-up centimetres facing +Z under Sketchfab/FBX wrapper nodes that cancel out, 89 joints named
// `rp_nathan_animated_003_walking_<bone>_<n>` (the same rig as the office3 crew body, Claudia Rigged 002): finger chains of three
// bones a side with end markers, forearm, upper arm, thigh and shin twist bones, and a face rig that is weighted by the artist: a
// jaw (the chin and lower lip), both mouth corners, both eyes, eyelids and brows. Its one clip (a walk) is dropped; the nodes hold
// a frame of it, so the bind pose is read from the inverse bind matrices instead (a T-pose). What it does (1.8 MB -> ~0.8 MB):
//   - sets the rest pose to the bind pose, in Y-up metres with the feet on y = 0, facing +Z (bones unscaled), and moves the
//     vertices into the same frame; keeps every joint and the artist's weights;
//   - renames the bones the rig mapper would not recognise, as scripts/prep-crew-glb.py does for the office bodies (`hip` -> `Hips`,
//     `spine_0N` -> `SpineN`, `upperleg_*` -> `thigh_*`), after dropping the `rp_nathan_animated_003_walking_` prefix. `jaw` maps to
//     the game's jaw joint, so his chin follows the speech acting like the other cast bodies' jaws;
//   - keeps every triangle (no decimation: his face fills the frame in the Sub Descent close-ups), drops nothing visible;
//   - re-encodes the diffuse as one 2048 px WebP (q90), from the 8192 px original when given: flipped to match the GLB's UVs
//     (Sketchfab flipped the copy it embedded), checked against that copy, and decoded at 4096 px by libjpeg's scaled decode so
//     ImageMagick never holds the full 8k image;
//   - packs the geometry like the other bodies (EXT_meshopt_compression, KHR_mesh_quantization).
// Needs ImageMagick (`magick`, with WebP) on the PATH and `meshoptimizer` from node_modules.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { MeshoptEncoder } from 'meshoptimizer/meshopt_encoder.module.js';
import { encodeWebp } from './lib/scan-body.mjs';

const args = process.argv.slice(2);
const src = args[0];
const diffuse = args.find((a, i) => i > 0 && /\.jpe?g$/i.test(a)) ?? null;
const dst = args.find((a, i) => i > 0 && /\.glb$/i.test(a)) ?? 'public/assets/models/squad/josh.glb';
if (!src) throw new Error('usage: node scripts/fix-josh-glb.mjs <source.glb> [diffuse.jpeg] [out.glb]');

const TEXTURE_SIZE = 2048;
const TEXTURE_QUALITY = 90;
const PREFIX = /^rp_nathan_animated_003_walking_/;

// ------------------------------------------------------------------ read
const d = fs.readFileSync(src);
const jsonLen = d.readUInt32LE(12);
const j = JSON.parse(d.subarray(20, 20 + jsonLen).toString('utf8'));
const bin = d.subarray(20 + jsonLen + 8);
const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
const COMP = { 5121: [1, 'getUint8', 255], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 0], 5126: [4, 'getFloat32', 0] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(ai) {
  const a = j.accessors[ai];
  const bv = j.bufferViews[a.bufferView];
  const [size, fn, norm] = COMP[a.componentType];
  const n = NCOMP[a.type];
  const stride = bv.byteStride ?? size * n;
  const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const out = new Float64Array(a.count * n);
  for (let i = 0; i < a.count; i++) {
    for (let k = 0; k < n; k++) {
      const v = dv[fn](base + i * stride + k * size, true);
      out[i * n + k] = a.normalized && norm ? v / norm : v;
    }
  }
  return out;
}
const imageBytes = (imageIndex) => {
  const bv = j.bufferViews[j.images[imageIndex].bufferView];
  return bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
};

// ------------------------------------------------------------------ matrices (column-major)
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const local = (n) => {
  if (n.matrix) return n.matrix.slice();
  const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1];
  const [sx, sy, sz] = n.scale ?? [1, 1, 1];
  const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
};
const inv = (m) => {
  const a = [];
  for (let r = 0; r < 4; r++) a.push([m[r], m[4 + r], m[8 + r], m[12 + r], r === 0 ? 1 : 0, r === 1 ? 1 : 0, r === 2 ? 1 : 0, r === 3 ? 1 : 0]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const dd = a[c][c];
    for (let k = 0; k < 8; k++) a[c][k] /= dd;
    for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; }
  }
  const o = new Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
  return o;
};
const parentOf = new Map();
j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => parentOf.set(c, i)));
const worldOf = (i) => { let m = local(j.nodes[i]); for (let p = parentOf.get(i); p !== undefined; p = parentOf.get(p)) m = mul(local(j.nodes[p]), m); return m; };

// ------------------------------------------------------------------ frame
const meshNodes = j.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.mesh !== undefined);
if (meshNodes.length !== 1 || meshNodes[0].n.skin !== 0 || j.skins.length !== 1) throw new Error('expected one skinned mesh node');
const prim = j.meshes[meshNodes[0].n.mesh].primitives;
if (prim.length !== 1 || (prim[0].mode ?? 4) !== 4) throw new Error('expected one triangle primitive');
const p0 = prim[0];
// Mesh space -> the wrapper's world (Y-up centimetres, facing +Z), then metres with the lowest vertex on y = 0.
const meshWorld = worldOf(meshNodes[0].i);
const P = read(p0.attributes.POSITION);
let minY = Infinity;
for (let v = 0; v < P.length / 3; v++) {
  const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  minY = Math.min(minY, meshWorld[1] * x + meshWorld[5] * y + meshWorld[9] * z + meshWorld[13]);
}
const CM = 0.01;
const toOut = mul([CM, 0, 0, 0, 0, CM, 0, 0, 0, 0, CM, 0, 0, -minY * CM, 0, 1], meshWorld);
/** A bone's bind pose in the output frame, its rotation kept unscaled (the centimetre scale goes into its translation only). */
const unscaled = (m) => {
  const o = m.slice();
  for (let c = 0; c < 3; c++) {
    const len = Math.hypot(o[c * 4], o[c * 4 + 1], o[c * 4 + 2]);
    for (let r = 0; r < 3; r++) o[c * 4 + r] /= len;
  }
  return o;
};

// ------------------------------------------------------------------ skeleton
const skin = j.skins[0];
const jointNodes = skin.joints;
const jointSet = new Set(jointNodes);
const srcIbm = read(skin.inverseBindMatrices);
const ibmOf = (k) => Array.from(srcIbm.subarray(k * 16, k * 16 + 16));
// The nodes hold a frame of the walk, so the bind pose comes from the inverse bind matrices alone (glTF: joint bind world =
// mesh world * IBM^-1).
const bindWorld = jointNodes.map((_, k) => unscaled(mul(toOut, inv(ibmOf(k)))));

const RENAMES = [
  [/^hip(_\d+)$/, 'Hips$1'],
  [/^spine_0(\d)(_\d+)$/, 'Spine$1$2'],
  [/^upperleg_twist_([lr])(_\d+)$/, 'thigh_twist_$1$2'],
  [/^upperleg_([lr])(_\d+)$/, 'thigh_$1$2'],
];
const rename = (name) => {
  const n = name.replace(PREFIX, '');
  for (const [re, to] of RENAMES) if (re.test(n)) return n.replace(re, to);
  return n;
};
const boneNames = jointNodes.map((i) => rename(j.nodes[i].name));
if (new Set(boneNames).size !== boneNames.length) throw new Error('duplicate bone names after renaming');
const outIndex = new Map(jointNodes.map((n, k) => [n, k]));
const roots = jointNodes.map((n, k) => (jointSet.has(parentOf.get(n)) ? -1 : k)).filter((k) => k >= 0);
if (roots.length !== 1) throw new Error(`expected one root joint, found ${roots.length}`);
const rootK = roots[0];
const parentK = jointNodes.map((n) => outIndex.get(parentOf.get(n)));
const outBones = jointNodes.map((n, k) => {
  const m = parentK[k] === undefined ? bindWorld[k] : mul(inv(bindWorld[parentK[k]]), bindWorld[k]);
  const children = (j.nodes[n].children ?? []).filter((c) => jointSet.has(c)).map((c) => outIndex.get(c));
  return { name: boneNames[k], matrix: m.map((x) => +x.toFixed(7)), ...(children.length ? { children } : {}) };
});
const ibm = new Float32Array(jointNodes.length * 16);
bindWorld.forEach((w, k) => ibm.set(inv(w), k * 16));

// ------------------------------------------------------------------ the mesh
const N = read(p0.attributes.NORMAL), UV = read(p0.attributes.TEXCOORD_0);
const JN = read(p0.attributes.JOINTS_0), W = read(p0.attributes.WEIGHTS_0);
const count = P.length / 3;
const indices = p0.indices !== undefined ? Uint32Array.from(read(p0.indices)) : Uint32Array.from({ length: count }, (_, i) => i);
const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
const T = toOut;
for (let v = 0; v < count; v++) {
  const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  for (let r = 0; r < 3; r++) pos[v * 3 + r] = T[r] * x + T[4 + r] * y + T[8 + r] * z + T[12 + r];
  const [nx, ny, nz] = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]];
  const a = T[0] * nx + T[4] * ny + T[8] * nz, b = T[1] * nx + T[5] * ny + T[9] * nz, c = T[2] * nx + T[6] * ny + T[10] * nz;
  const len = Math.hypot(a, b, c) || 1;
  nor[v * 3] = a / len; nor[v * 3 + 1] = b / len; nor[v * 3 + 2] = c / len;
}
const joints = new Uint8Array(count * 4), weights = new Uint16Array(count * 4);
for (let v = 0; v < count; v++) {
  const s = W[v * 4] + W[v * 4 + 1] + W[v * 4 + 2] + W[v * 4 + 3] || 1;
  let acc = 0, heavy = 0;
  for (let k = 0; k < 4; k++) {
    joints[v * 4 + k] = JN[v * 4 + k];
    weights[v * 4 + k] = Math.round((W[v * 4 + k] / s) * 65535);
    acc += weights[v * 4 + k];
    if (weights[v * 4 + k] > weights[v * 4 + heavy]) heavy = k;
  }
  weights[v * 4 + heavy] += 65535 - acc; // exact sum
}
const height = Math.max(...Array.from({ length: count }, (_, v) => pos[v * 3 + 1]));

// ------------------------------------------------------------------ texture and material
const srcMat = j.materials[p0.material];
const embedded = imageBytes(j.textures[srcMat.pbrMetallicRoughness.baseColorTexture.index].source);
let colour;
if (diffuse) {
  // The original download's diffuse is upside down against the GLB's UVs (Sketchfab flipped the copy it embedded), so it is
  // flipped, then checked against the embedded copy: the two must agree within 2% RMS at 64 px.
  colour = execFileSync('magick', ['-define', `jpeg:size=${TEXTURE_SIZE * 2}x${TEXTURE_SIZE * 2}`, diffuse, '-flip', '-resize', `${TEXTURE_SIZE}x${TEXTURE_SIZE}>`,
    '-quality', String(TEXTURE_QUALITY), '-strip', 'webp:-'], { maxBuffer: 1 << 28 });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fix-josh-'));
  try {
    fs.writeFileSync(path.join(tmp, 'a.webp'), colour);
    fs.writeFileSync(path.join(tmp, 'b.jpg'), embedded);
    const thumb = (f) => { const out = path.join(tmp, `${path.basename(f)}.png`); execFileSync('magick', [f, '-resize', '64x64!', out]); return out; };
    const r = spawnSync('magick', ['compare', '-metric', 'RMSE', thumb(path.join(tmp, 'a.webp')), thumb(path.join(tmp, 'b.jpg')), 'null:'], { encoding: 'utf8' });
    const rms = Number(/\(([\d.e-]+)\)/.exec(r.stderr)?.[1]);
    if (!(rms < 0.02)) throw new Error(`the diffuse does not match the GLB's embedded texture (RMS ${rms}): is it the right file?`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
} else {
  colour = encodeWebp(embedded, TEXTURE_SIZE, TEXTURE_QUALITY);
}
const material = {
  name: 'Josh',
  pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 },
  ...(srcMat.doubleSided ? { doubleSided: true } : {}),
};

// ------------------------------------------------------------------ pack (EXT_meshopt_compression + KHR_mesh_quantization + EXT_texture_webp)
await MeshoptEncoder.ready;
const chunks = [];
const views = [];
const accessors = [];
let packed = 0, raw = 0;
const pad4 = (n) => (n + 3) & ~3;
const addRaw = (bytes) => {
  const b = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength);
  chunks.push(b, Buffer.alloc(pad4(b.length) - b.length));
  views.push({ buffer: 0, byteOffset: packed, byteLength: b.length });
  packed += pad4(b.length);
  return views.length - 1;
};
const addCompressed = (typed, n, stride, mode, target) => {
  const srcBytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
  const enc = Buffer.from(MeshoptEncoder.encodeGltfBuffer(srcBytes, n, stride, mode));
  chunks.push(enc, Buffer.alloc(pad4(enc.length) - enc.length));
  views.push({
    buffer: 1, byteOffset: raw, byteLength: n * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target,
    extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: packed, byteLength: enc.length, byteStride: stride, mode, count: n } },
  });
  packed += pad4(enc.length);
  raw += pad4(n * stride);
  return views.length - 1;
};
const acc = (view, componentType, type, n, extra = {}) => { accessors.push({ bufferView: view, componentType, type, count: n, ...extra }); return accessors.length - 1; };

const [remap, unique] = MeshoptEncoder.reorderMesh(indices, true, false);
const Pq = new Float32Array(unique * 3), Nq = new Int8Array(unique * 4), Uq = new Uint16Array(unique * 2);
const Jq = new Uint8Array(unique * 4), Wq = new Uint16Array(unique * 4);
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let v = 0; v < count; v++) {
  const r = remap[v];
  if (r === 0xffffffff) continue;
  for (let k = 0; k < 3; k++) {
    Pq[r * 3 + k] = pos[v * 3 + k];
    min[k] = Math.min(min[k], pos[v * 3 + k]); max[k] = Math.max(max[k], pos[v * 3 + k]);
    Nq[r * 4 + k] = Math.round(Math.max(-1, Math.min(1, nor[v * 3 + k])) * 127);
  }
  for (let k = 0; k < 2; k++) Uq[r * 2 + k] = Math.round(Math.max(0, Math.min(1, UV[v * 2 + k])) * 65535);
  for (let k = 0; k < 4; k++) { Jq[r * 4 + k] = joints[v * 4 + k]; Wq[r * 4 + k] = weights[v * 4 + k]; }
}
const index = unique > 65535 ? indices : Uint16Array.from(indices);
const primitive = {
  attributes: {
    POSITION: acc(addCompressed(Pq, unique, 12, 'ATTRIBUTES', 34962), 5126, 'VEC3', unique, { min, max }),
    NORMAL: acc(addCompressed(Nq, unique, 4, 'ATTRIBUTES', 34962), 5120, 'VEC3', unique, { normalized: true }),
    TEXCOORD_0: acc(addCompressed(Uq, unique, 4, 'ATTRIBUTES', 34962), 5123, 'VEC2', unique, { normalized: true }),
    JOINTS_0: acc(addCompressed(Jq, unique, 4, 'ATTRIBUTES', 34962), 5121, 'VEC4', unique),
    WEIGHTS_0: acc(addCompressed(Wq, unique, 8, 'ATTRIBUTES', 34962), 5123, 'VEC4', unique, { normalized: true }),
  },
  indices: acc(addCompressed(index, index.length, index.BYTES_PER_ELEMENT, 'TRIANGLES', 34963), index.BYTES_PER_ELEMENT === 2 ? 5123 : 5125, 'SCALAR', index.length),
  material: 0,
};
const ibmAcc = acc(addRaw(ibm), 5126, 'MAT4', jointNodes.length);
const imageView = addRaw(colour);

const meshNode = outBones.length;
const json = {
  asset: {
    version: '2.0',
    generator: 'scripts/fix-josh-glb.mjs',
    extras: { ...j.asset.extras, note: 'Repacked by scripts/fix-josh-glb.mjs' },
  },
  extensionsUsed: ['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization'],
  extensionsRequired: ['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [rootK, meshNode] }],
  nodes: [...outBones, { name: 'Josh', mesh: 0, skin: 0 }],
  meshes: [{ name: 'Josh', primitives: [primitive] }],
  skins: [{ joints: outBones.map((_, k) => k), inverseBindMatrices: ibmAcc, skeleton: rootK }],
  materials: [material],
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
  textures: [{ sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } }],
  images: [{ bufferView: imageView, mimeType: 'image/webp' }],
  accessors,
  bufferViews: views,
  buffers: [{ byteLength: packed }, { byteLength: raw, extensions: { EXT_meshopt_compression: { fallback: true } } }],
};
let js = Buffer.from(JSON.stringify(json));
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(chunks);
const glb = Buffer.alloc(12 + 8 + js.length + 8 + body.length);
glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(js.length, 12); glb.writeUInt32LE(0x4e4f534a, 16); js.copy(glb, 20);
glb.writeUInt32LE(body.length, 20 + js.length); glb.writeUInt32LE(0x004e4942, 24 + js.length); body.copy(glb, 28 + js.length);
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, glb);
console.log('wrote', dst, `${(glb.length / 1024 / 1024).toFixed(2)} MB (${(d.length / 1024 / 1024).toFixed(1)} MB source), ` +
  `${index.length / 3} triangles, ${unique} vertices, ${outBones.length} bones, ${height.toFixed(3)} m tall, ` +
  `texture ${(colour.length / 1024).toFixed(0)} KB WebP from ${diffuse ? path.basename(diffuse) : 'the GLB'}`);
