// Prepares the Sketchfab "Male Character in Suit" GLB (sthaarpit, CC-BY 4.0; https://sketchfab.com/3d-models/male-character-in-suit-14d3dd2000cf46cca34a4f5fc621ce74)
// as the body of Topside, the masked man of the post-credits scene (openspec post-credits-two-weeks-before, design D4).
//   node scripts/fix-topside-glb.mjs <male_character_in_suit.glb> [public/assets/models/squad/topside.glb]
// The source (kept outside the repository, like every body source) is the same avatar exporter as Hale's "A Man in suit"
// (scripts/fix-hale-glb.mjs): a rigged, unanimated T-pose (9 meshes, ~97.5k triangles, 12 textures at 1024 px or less, no jaw
// bone), with Mixamo-style bone names carrying numeric suffixes, finger chains and two forearm twist bones a side (ForeArm1/2),
// all weighted by the artist. Its weights are kept. What it does (12 MB -> ~2.5 MB):
//   - clears the Sketchfab/FBX wrapper nodes so the skeleton sits in Y-up metres facing +Z, drops _rootJoint, the end markers,
//     each finger's unweighted fourth bone and the eye bones (their weight folds into Head), and rebuilds inverseBindMatrices;
//   - builds in his oni mask (public/assets/cinematic/oni_mask.glb, from scripts/import-cinematic.ts), rigid on Head, and pushes
//     his face and hair back behind its inner surface; the face under it turns near-black, so its eye holes and mouth slit
//     show darkness (MASK below, task 2.4 of the change). Run the cinematic import first;
//   - drops what the mask hides for good: the eyes, the teeth and the eyelashes (no jaw bone is added: nobody sees him speak);
//   - decimates to about 38k triangles of body, spending them where the camera looks (the suit, the hands on the couch) and
//     keeping every source triangle of the hands and of the mask, and packs u16 indices, u8 joints, normalised u16 weights;
//   - drops TANGENT and TEXCOORD_1 and re-encodes the maps: the suit and the hands at their source 1024 px, the head, hair and
//     mask at 512 px, as JPEG except the mask's colour, a PNG that keeps the alpha cutting its eye holes.
// Needs ImageMagick (`magick`, or `convert`) and `meshoptimizer` from node_modules.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { MeshoptSimplifier } from 'meshoptimizer/meshopt_simplifier.module.js';

const [src, dst = 'public/assets/models/squad/topside.glb'] = process.argv.slice(2);
if (!src) throw new Error('usage: node scripts/fix-topside-glb.mjs <source.glb> [out.glb]');

// ------------------------------------------------------------------ read GLBs
const COMP = { 5121: [1, 'getUint8'], 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readGlb(file) {
  const d = fs.readFileSync(file);
  const jsonLen = d.readUInt32LE(12);
  const j = JSON.parse(d.subarray(20, 20 + jsonLen).toString('utf8'));
  const bin = d.subarray(20 + jsonLen + 8);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  const read = (ai) => {
    const a = j.accessors[ai];
    const bv = j.bufferViews[a.bufferView];
    const [size, fn] = COMP[a.componentType];
    const n = NCOMP[a.type];
    const stride = bv.byteStride ?? size * n;
    const base = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const scale = a.normalized ? (size === 1 ? 255 : 65535) : 1;
    const out = new (a.componentType === 5126 || a.normalized ? Float32Array : Uint32Array)(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = dv[fn](base + i * stride + k * size, true) / scale;
    return out;
  };
  const image = (i) => {
    const bv = j.bufferViews[j.images[i].bufferView];
    return { bytes: bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength), mime: j.images[i].mimeType };
  };
  return { j, read, image };
}
const { j, read, image } = readGlb(src);

// ------------------------------------------------------------------ matrix math (column-major)
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const localMat = (n) => {
  if (n.matrix) return n.matrix;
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
const invMat = (m) => {
  const a = [];
  for (let r = 0; r < 4; r++) a.push([m[r], m[4 + r], m[8 + r], m[12 + r], r === 0 ? 1 : 0, r === 1 ? 1 : 0, r === 2 ? 1 : 0, r === 3 ? 1 : 0]);
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const div = a[c][c];
    for (let k = 0; k < 8; k++) a[c][k] /= div;
    for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; }
  }
  const o = new Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
  return o;
};
const xform = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

// ------------------------------------------------------------------ skeleton cleanup
// The source's two wrapper matrices (Sketchfab Z-up and the FBX node) cancel, so Hips sits in Y-up metres facing +Z; the mesh
// vertices are in that frame too (feet on y = 0). Checked below rather than assumed.
const srcSkin = j.skins[0];
const srcJoints = srcSkin.joints;
const cleanName = (nm) => nm.replace(/_\d+$/, '');
const DROP_BONE = /^(_rootJoint|.*_End|.*Hand(Thumb|Index|Middle|Ring|Pinky)4|(Left|Right)Eye)$/;

const srcParent = new Map();
j.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => srcParent.set(c, i)));
{
  const hips = srcJoints.find((ni) => cleanName(j.nodes[ni].name) === 'Hips');
  let m = localMat({});
  for (let p = srcParent.get(hips); p !== undefined; p = srcParent.get(p)) m = mul(localMat(j.nodes[p]), m);
  const off = m.reduce((s, v, i) => s + Math.abs(v - (i % 5 === 0 ? 1 : 0)), 0);
  if (off > 1e-4) throw new Error(`the wrappers above Hips are not the identity (${off.toFixed(5)}): this script expects the "Male Character in Suit" download`);
}
const keptSrcNodes = [];
const srcToOutNode = new Map();
for (const ni of srcJoints) {
  if (DROP_BONE.test(cleanName(j.nodes[ni].name))) continue;
  srcToOutNode.set(ni, keptSrcNodes.length);
  keptSrcNodes.push(ni);
}
const outNodes = keptSrcNodes.map((ni) => {
  const n = j.nodes[ni];
  const out = { name: cleanName(n.name) };
  if (n.translation) out.translation = n.translation;
  if (n.rotation) out.rotation = n.rotation;
  if (n.scale) out.scale = n.scale;
  if (n.matrix) out.matrix = n.matrix;
  const kids = (n.children ?? []).map((c) => srcToOutNode.get(c)).filter((c) => c !== undefined);
  if (kids.length) out.children = kids;
  return out;
});
const outNodeByName = new Map(outNodes.map((n, i) => [n.name, i]));
const hipsIdx = outNodeByName.get('Hips');
const headIdx = outNodeByName.get('Head');
if (hipsIdx === undefined || headIdx === undefined) throw new Error('missing Hips or Head bone');

const outParent = new Map();
outNodes.forEach((n, i) => (n.children ?? []).forEach((c) => outParent.set(c, i)));
const worldOf = (i) => {
  let m = localMat(outNodes[i]);
  for (let p = outParent.get(i); p !== undefined; p = outParent.get(p)) m = mul(localMat(outNodes[p]), m);
  return m;
};

// Source skin joint -> kept joint (a dropped bone folds into its nearest kept ancestor: the eyes into Head).
const jointRemap = new Int32Array(srcJoints.length);
srcJoints.forEach((ni, k) => {
  let cur = ni;
  while (cur !== undefined && !srcToOutNode.has(cur)) cur = srcParent.get(cur);
  jointRemap[k] = cur !== undefined ? srcToOutNode.get(cur) : hipsIdx;
});
const NB = outNodes.length;
const ibm = new Float32Array(NB * 16);
for (let i = 0; i < NB; i++) ibm.set(invMat(worldOf(i)), i * 16);

// ------------------------------------------------------------------ the mask (task 2.4)
// The oni mask is part of this body: a mesh weighted wholly to Head, so it turns and tilts exactly with the face in every pose
// (a separate prop on the head joint would have to repeat bodyModel.ts's straightening of the spine to sit on the face). It is
// read from its converted asset (scripts/import-cinematic.ts: metres, front -Z, the pivot at the centre of its back plane),
// turned to face +Z like this body and placed at MASK.at: its alpha-cut eye holes (mask y -0.012, x +-0.035) over his eyes
// (y 1.683, x +-0.031), its chin on his (y 1.555), and 3 cm further back than his nose would allow, so its rim lies against
// his cheeks rather than standing off them (its hollow is deeper than his face). Every head and hair vertex under the mask
// that lies in front of its inner surface is pushed back to MASK.inset behind it, so nothing shows through or pokes out when
// the head turns.
const MASK = { file: 'public/assets/cinematic/oni_mask.glb', at: [0, 1.695, -0.03], inset: 0.005, cell: 0.002, reach: 0.006, shellFrom: 0.03, cover: 0.008 };
const mask = readGlb(MASK.file);
const maskParts = mask.j.meshes.flatMap((m) =>
  m.primitives.map((p) => {
    const mat = mask.j.materials[p.material];
    const pos = mask.read(p.attributes.POSITION);
    const nor = mask.read(p.attributes.NORMAL);
    // Turn 180 degrees about Y (front -Z -> +Z), then move onto the face.
    for (let v = 0; v < pos.length / 3; v++) {
      pos[v * 3] = -pos[v * 3] + MASK.at[0];
      pos[v * 3 + 1] += MASK.at[1];
      pos[v * 3 + 2] = -pos[v * 3 + 2] + MASK.at[2];
      nor[v * 3] = -nor[v * 3];
      nor[v * 3 + 2] = -nor[v * 3 + 2];
    }
    return { name: mat.name, mat, pos, nor, uv: mask.read(p.attributes.TEXCOORD_0), idx: mask.read(p.indices) };
  }),
);
// The inner surface as a height field over x/y: for each cell, the rearmost z of the mask's shell (the strap excluded).
const shell = maskParts.find((p) => p.name === 'Oni_Mask');
if (!shell) throw new Error(`${MASK.file}: no Oni_Mask primitive`);
let covered = null;
const inner = (() => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let v = 0; v < shell.pos.length / 3; v++) {
    x0 = Math.min(x0, shell.pos[v * 3]); x1 = Math.max(x1, shell.pos[v * 3]);
    y0 = Math.min(y0, shell.pos[v * 3 + 1]); y1 = Math.max(y1, shell.pos[v * 3 + 1]);
  }
  const C = MASK.cell, nx = Math.ceil((x1 - x0) / C) + 1, ny = Math.ceil((y1 - y0) / C) + 1;
  const z = new Float32Array(nx * ny).fill(Infinity);
  const P = (i) => [shell.pos[i * 3], shell.pos[i * 3 + 1], shell.pos[i * 3 + 2]];
  for (let t = 0; t < shell.idx.length; t += 3) {
    const [a, b, c] = [P(shell.idx[t]), P(shell.idx[t + 1]), P(shell.idx[t + 2])];
    // Only the face shell, which stands 5-17 cm in front of the back plane: the small strap lugs on its top edge reach back
    // to the plane itself, inside his quiff, where the hair should cover them rather than be cut away round them.
    if (Math.min(a[2], b[2], c[2]) - MASK.at[2] < MASK.shellFrom) continue;
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(den) < 1e-14) continue;
    const ix0 = Math.max(0, Math.floor((Math.min(a[0], b[0], c[0]) - x0) / C)), ix1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0], c[0]) - x0) / C));
    const iy0 = Math.max(0, Math.floor((Math.min(a[1], b[1], c[1]) - y0) / C)), iy1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], b[1], c[1]) - y0) / C));
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      const px = x0 + ix * C, py = y0 + iy * C;
      const w1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den;
      const w2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den;
      const w3 = 1 - w1 - w2;
      if (w1 < -1e-6 || w2 < -1e-6 || w3 < -1e-6) continue;
      z[iy * nx + ix] = Math.min(z[iy * nx + ix], w1 * a[2] + w2 * b[2] + w3 * c[2]);
    }
  }
  // The rearmost surface within MASK.reach of a point. On the hollow's steep side walls a millimetre across is a centimetre in
  // depth, and bodyModel.ts turns the head a degree or two as it stands the body up, so a vertex is kept behind every part of
  // the wall it could come to face.
  const r = Math.ceil(MASK.reach / C);
  const rc = Math.ceil(MASK.cover / C);
  // Whether a point lies at least MASK.cover inside the mask's outline.
  covered = (x, y) => {
    const ix = Math.round((x - x0) / C), iy = Math.round((y - y0) / C);
    for (let dy = -rc; dy <= rc; dy++) for (let dx = -rc; dx <= rc; dx++) {
      if (dx * dx + dy * dy > rc * rc) continue;
      const cx = ix + dx, cy = iy + dy;
      if (cx < 0 || cy < 0 || cx >= nx || cy >= ny || z[cy * nx + cx] === Infinity) return false;
    }
    return true;
  };
  return (x, y) => {
    const ix = Math.round((x - x0) / C), iy = Math.round((y - y0) / C);
    if (ix < -r || iy < -r || ix >= nx + r || iy >= ny + r) return Infinity;
    let m = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r || ix + dx < 0 || iy + dy < 0 || ix + dx >= nx || iy + dy >= ny) continue;
      m = Math.min(m, z[(iy + dy) * nx + ix + dx]);
    }
    return m;
  };
})();
function pullInBehindMask(m, label) {
  let moved = 0, most = 0;
  const big = [];
  for (let v = 0; v < m.pos.length / 3; v++) {
    const limit = inner(m.pos[v * 3], m.pos[v * 3 + 1]) - MASK.inset;
    if (m.pos[v * 3 + 2] <= limit) continue;
    most = Math.max(most, m.pos[v * 3 + 2] - limit);
    if (process.env.MASK_DEBUG && m.pos[v * 3 + 2] - limit > 0.02) big.push([m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2], limit].map((x) => x.toFixed(3)).join(' '));
    m.pos[v * 3 + 2] = limit;
    moved++;
  }
  console.log(`${label}: ${moved} vertices pushed back behind the mask (up to ${(most * 1000).toFixed(0)} mm)`);
  if (big.length) console.log(`  over 2 cm (x y z -> z): ${big.length}\n  ${big.filter((_, i) => i % Math.ceil(big.length / 40) === 0).join('\n  ')}`);
}

// ------------------------------------------------------------------ mesh helpers
function readMesh(meshIdx) {
  const prim = j.meshes[meshIdx].primitives[0];
  const pos = read(prim.attributes.POSITION);
  const nor = read(prim.attributes.NORMAL);
  const uv = read(prim.attributes.TEXCOORD_0);
  const jts = read(prim.attributes.JOINTS_0);
  const wts = read(prim.attributes.WEIGHTS_0);
  const idx = read(prim.indices);
  const nV = pos.length / 3;
  const rJ = new Uint8Array(nV * 4);
  const rW = new Float32Array(nV * 4);
  for (let v = 0; v < nV; v++) {
    const acc = new Map();
    for (let k = 0; k < 4; k++) {
      const w = wts[v * 4 + k];
      if (w <= 0) continue;
      const nj = jointRemap[jts[v * 4 + k]];
      acc.set(nj, (acc.get(nj) ?? 0) + w);
    }
    const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, t) => s + t[1], 0) || 1;
    top.forEach(([b, w], k) => { rJ[v * 4 + k] = b; rW[v * 4 + k] = w / sum; });
    if (top.length === 0) { rJ[v * 4] = hipsIdx; rW[v * 4] = 1; }
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), jts: rJ, wts: rW, idx: Uint32Array.from(idx) };
}

function mergeMeshes(list) {
  let totalV = 0, totalI = 0;
  for (const m of list) { totalV += m.pos.length / 3; totalI += m.idx.length; }
  const out = { pos: new Float32Array(totalV * 3), nor: new Float32Array(totalV * 3), uv: new Float32Array(totalV * 2), jts: new Uint8Array(totalV * 4), wts: new Float32Array(totalV * 4), idx: new Uint32Array(totalI) };
  let vo = 0, io = 0;
  for (const m of list) {
    out.pos.set(m.pos, vo * 3);
    out.nor.set(m.nor, vo * 3);
    out.uv.set(m.uv, vo * 2);
    out.jts.set(m.jts, vo * 4);
    out.wts.set(m.wts, vo * 4);
    for (let i = 0; i < m.idx.length; i++) out.idx[io + i] = m.idx[i] + vo;
    vo += m.pos.length / 3;
    io += m.idx.length;
  }
  return out;
}

function compactAndSimplify(m, targetTris, maxErr = 0.05) {
  let idx = m.idx;
  if (targetTris && idx.length / 3 > targetTris) {
    const [simp] = MeshoptSimplifier.simplify(idx, m.pos, 3, targetTris * 3, maxErr);
    idx = simp;
  }
  const nV = m.pos.length / 3;
  const remap = new Int32Array(nV).fill(-1);
  const order = [];
  const newIdx = new Uint16Array(idx.length);
  for (let i = 0; i < idx.length; i++) {
    const v = idx[i];
    let id = remap[v];
    if (id < 0) { id = order.length; remap[v] = id; order.push(v); }
    newIdx[i] = id;
  }
  const cnt = order.length;
  if (cnt > 65535) throw new Error('too many vertices for u16 indices: ' + cnt);
  const pos = new Float32Array(cnt * 3);
  const nor = new Float32Array(cnt * 3);
  const uv = new Float32Array(cnt * 2);
  const jts = new Uint8Array(cnt * 4);
  const wts = new Uint16Array(cnt * 4);
  for (let i = 0; i < cnt; i++) {
    const v = order[i];
    pos.set(m.pos.subarray(v * 3, v * 3 + 3), i * 3);
    nor.set(m.nor.subarray(v * 3, v * 3 + 3), i * 3);
    uv.set(m.uv.subarray(v * 2, v * 2 + 2), i * 2);
    jts.set(m.jts.subarray(v * 4, v * 4 + 4), i * 4);
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += m.wts[v * 4 + k];
    sum ||= 1;
    const q = [0, 1, 2, 3].map((k) => Math.round((m.wts[v * 4 + k] / sum) * 65535));
    q[0] += 65535 - q.reduce((s, x) => s + x, 0);
    for (let k = 0; k < 4; k++) wts[i * 4 + k] = q[k];
  }
  return { pos, nor, uv, jts, wts, idx: newIdx, count: cnt, tris: newIdx.length / 3 };
}

// ------------------------------------------------------------------ build & decimate meshes
await MeshoptSimplifier.ready;
const byMat = (name) => {
  const i = j.meshes.findIndex((m) => j.materials[m.primitives[0].material].name === name);
  if (i < 0) throw new Error(`no ${name} mesh`);
  return i;
};
const headM = readMesh(byMat('AvatarHead'));
// The face well inside the mask's outline becomes its own near-black surface: the eye holes and the mouth slit are cut in the
// mask's colour map, and through them he shows darkness, not skin. The eyeballs go: he has no face to see.
const under = new Uint8Array(headM.pos.length / 3);
for (let v = 0; v < under.length; v++) under[v] = covered(headM.pos[v * 3], headM.pos[v * 3 + 1]) ? 1 : 0;
pullInBehindMask(headM, 'AvatarHead');
const faceTris = [], skinTris = [];
for (let t = 0; t < headM.idx.length; t += 3) {
  const [a, b, c] = [headM.idx[t], headM.idx[t + 1], headM.idx[t + 2]];
  (under[a] && under[b] && under[c] ? faceTris : skinTris).push(a, b, c);
}
const skinM = { ...headM, idx: Uint32Array.from(skinTris) };
const faceM = { ...headM, idx: Uint32Array.from(faceTris) };
console.log(`AvatarHead: ${faceTris.length / 3} triangles under the mask go dark, ${skinTris.length / 3} stay skin`);
const hairM = readMesh(byMat('haircut'));
pullInBehindMask(hairM, 'haircut');
// The mask's parts, rigid on Head.
const maskMesh = (part) => {
  const nV = part.pos.length / 3;
  const jts = new Uint8Array(nV * 4);
  const wts = new Float32Array(nV * 4);
  for (let v = 0; v < nV; v++) { jts[v * 4] = headIdx; wts[v * 4] = 1; }
  return { pos: part.pos, nor: part.nor, uv: part.uv, jts, wts, idx: Uint32Array.from(part.idx) };
};

const builtMeshes = [
  // The hands: every source triangle (they rest on the armrest and the couch back in every shot).
  { name: 'AvatarBody', matKey: 'body', data: compactAndSimplify(readMesh(byMat('AvatarBody')), 0) },
  { name: 'AvatarHead', matKey: 'head', data: compactAndSimplify(skinM, 4200) },
  { name: 'FaceUnderMask', matKey: 'faceUnder', data: compactAndSimplify(faceM, 1200) },
  { name: 'Haircut', matKey: 'haircut', data: compactAndSimplify(hairM, 6000, 0.08) },
  { name: 'Outfit', matKey: 'outfit', data: compactAndSimplify(readMesh(byMat('outfit')), 23000) },
  // The mask keeps every triangle of its converted asset: shot C is a close-up on it. Its strap is left off: set this close to
  // the face, the strap's ends come out through the back of his hair, and a mask whose sides vanish into the hair reads as tied.
  { name: 'OniMask', matKey: 'mask', data: compactAndSimplify(maskMesh(shell), 0) },
];
let totalTris = 0, totalVerts = 0;
for (const bm of builtMeshes) {
  totalTris += bm.data.tris;
  totalVerts += bm.data.count;
  console.log(`  ${bm.name.padEnd(16)} ${String(bm.data.count).padStart(5)} verts, ${String(bm.data.tris).padStart(5)} tris`);
}
console.log(`total geometry: ${totalVerts} verts, ${totalTris} tris`);

// ------------------------------------------------------------------ re-encode textures as JPEGs
const magick = ['magick', 'convert'].find((bin) => { try { execFileSync(bin, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } });
if (!magick) throw new Error('ImageMagick (`magick` or `convert`) not found');
const imageOf = (glb, info) => {
  const t = glb.j.textures[info.index];
  return glb.image(t.source ?? t.extensions?.EXT_texture_webp?.source);
};
const srcMat = (name) => j.materials.find((m) => m.name === name);
const colourOf = (name) => imageOf({ j, image }, srcMat(name).pbrMetallicRoughness.baseColorTexture);
const normalOf = (name) => imageOf({ j, image }, srcMat(name).normalTexture);
const maskMat = (name) => maskParts.find((p) => p.name === name).mat;
const texSpecs = [
  { key: 'body_c', img: colourOf('AvatarBody'), size: 1024, q: 85 },
  { key: 'body_n', img: normalOf('AvatarBody'), size: 1024, q: 88 },
  { key: 'head_c', img: colourOf('AvatarHead'), size: 512, q: 85 },
  { key: 'head_n', img: normalOf('AvatarHead'), size: 512, q: 88 },
  { key: 'hair_c', img: colourOf('haircut'), size: 512, q: 85 },
  { key: 'hair_n', img: normalOf('haircut'), size: 512, q: 88 },
  { key: 'outfit_c', img: colourOf('outfit'), size: 1024, q: 88 },
  { key: 'outfit_n', img: normalOf('outfit'), size: 1024, q: 90 },
  // The mask's colour keeps its alpha: its eye holes are cut by it.
  { key: 'mask_c', img: imageOf(mask, maskMat('Oni_Mask').pbrMetallicRoughness.baseColorTexture), size: 512, alpha: true },
  { key: 'mask_n', img: imageOf(mask, maskMat('Oni_Mask').normalTexture), size: 512, q: 90 },
];
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'topside-'));
const texBytes = new Map();
let totalTexBytes = 0;
try {
  for (const t of texSpecs) {
    const inp = path.join(tmp, `${t.key}_in.${EXT[t.img.mime]}`);
    t.mime = t.alpha ? 'image/png' : 'image/jpeg';
    const out = path.join(tmp, `${t.key}.${t.alpha ? 'png' : 'jpg'}`);
    fs.writeFileSync(inp, t.img.bytes);
    const resize = ['-filter', 'Lanczos', '-resize', `${t.size}x${t.size}>`];
    if (t.alpha) execFileSync(magick, [inp, ...resize, '-strip', '-define', 'png:compression-level=9', out]);
    else execFileSync(magick, [inp, '-alpha', 'off', ...resize, '-quality', String(t.q), '-sampling-factor', '4:2:0', '-strip', out]);
    const b = fs.readFileSync(out);
    texBytes.set(t.key, b);
    totalTexBytes += b.length;
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`textures: ${texSpecs.length}, ${(totalTexBytes / 1024).toFixed(0)} KB total`);

// ------------------------------------------------------------------ pack GLB
const chunks = [];
const views = [];
const accessors = [];
let binLength = 0;
const push = (buf, extra = {}) => {
  const pad = (4 - (buf.length % 4)) % 4;
  chunks.push(Buffer.concat([buf, Buffer.alloc(pad)]));
  views.push({ buffer: 0, byteOffset: binLength, byteLength: buf.length, ...extra });
  binLength += buf.length + pad;
  return views.length - 1;
};
const acc = (view, componentType, type, n, extra = {}) => {
  accessors.push({ bufferView: view, componentType, type, count: n, ...extra });
  return accessors.length - 1;
};
const mm = (a, n) => {
  const min = new Array(n).fill(Infinity), max = new Array(n).fill(-Infinity);
  for (let i = 0; i < a.length; i++) { const k = i % n; if (a[i] < min[k]) min[k] = a[i]; if (a[i] > max[k]) max[k] = a[i]; }
  return { min, max };
};

const texIdx = new Map();
const images = [];
const textures = [];
for (const t of texSpecs) {
  const v = push(texBytes.get(t.key));
  texIdx.set(t.key, textures.length);
  images.push({ bufferView: v, mimeType: t.mime });
  textures.push({ sampler: 0, source: images.length - 1 });
}
const matList = [
  ['body', { name: 'AvatarBody', pbrMetallicRoughness: { baseColorTexture: { index: texIdx.get('body_c') }, metallicFactor: 0, roughnessFactor: 0.72 }, normalTexture: { index: texIdx.get('body_n') } }],
  ['head', { name: 'AvatarHead', pbrMetallicRoughness: { baseColorTexture: { index: texIdx.get('head_c') }, metallicFactor: 0, roughnessFactor: 0.72 }, normalTexture: { index: texIdx.get('head_n') } }],
  ['faceUnder', { name: 'FaceUnderMask', pbrMetallicRoughness: { baseColorFactor: [0.012, 0.01, 0.01, 1], metallicFactor: 0, roughnessFactor: 1 } }],
  ['haircut', { name: 'haircut', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: texIdx.get('hair_c') }, metallicFactor: 0, roughnessFactor: 0.81 }, normalTexture: { index: texIdx.get('hair_n') } }],
  // The suit is black wool: dull, with a little sheen.
  ['outfit', { name: 'outfit', doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: texIdx.get('outfit_c') }, metallicFactor: 0, roughnessFactor: 0.68 }, normalTexture: { index: texIdx.get('outfit_n') } }],
  // Red lacquer, its eye holes cut out (bodyModel.ts alpha-tests cut-out surfaces; the body shader never blends). 0.45 is the
  // glossiest a body surface may be.
  ['mask', { name: 'OniMask', alphaMode: 'MASK', alphaCutoff: 0.5, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: texIdx.get('mask_c') }, metallicFactor: 0, roughnessFactor: 0.45 }, normalTexture: { index: texIdx.get('mask_n') } }],
];
const matIndex = new Map(matList.map(([k], i) => [k, i]));
const materials = matList.map(([, m]) => m);

const meshes = [];
const sceneNodes = [hipsIdx];
for (const bm of builtMeshes) {
  const m = bm.data;
  const attrs = {
    POSITION: acc(push(Buffer.from(m.pos.buffer), { target: 34962 }), 5126, 'VEC3', m.count, mm(m.pos, 3)),
    NORMAL: acc(push(Buffer.from(m.nor.buffer), { target: 34962 }), 5126, 'VEC3', m.count),
    TEXCOORD_0: acc(push(Buffer.from(m.uv.buffer), { target: 34962 }), 5126, 'VEC2', m.count),
    JOINTS_0: acc(push(Buffer.from(m.jts.buffer), { target: 34962 }), 5121, 'VEC4', m.count),
    WEIGHTS_0: acc(push(Buffer.from(m.wts.buffer), { target: 34962 }), 5123, 'VEC4', m.count, { normalized: true }),
  };
  const idxAcc = acc(push(Buffer.from(m.idx.buffer), { target: 34963 }), 5123, 'SCALAR', m.idx.length);
  meshes.push({ name: bm.name, primitives: [{ attributes: attrs, indices: idxAcc, material: matIndex.get(bm.matKey) }] });
  outNodes.push({ name: bm.name, mesh: meshes.length - 1, skin: 0 });
  sceneNodes.push(outNodes.length - 1);
}
const ibmAcc = acc(push(Buffer.from(ibm.buffer)), 5126, 'MAT4', NB);
const glbJson = {
  asset: { version: '2.0', generator: 'scripts/fix-topside-glb.mjs', extras: j.asset.extras },
  scene: 0,
  scenes: [{ nodes: sceneNodes }],
  nodes: outNodes,
  meshes,
  skins: [{ joints: [...Array(NB).keys()], inverseBindMatrices: ibmAcc, skeleton: hipsIdx }],
  materials,
  textures,
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
  images,
  accessors,
  bufferViews: views,
  buffers: [{ byteLength: binLength }],
};
let js = Buffer.from(JSON.stringify(glbJson));
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(chunks);
const glb = Buffer.alloc(12 + 8 + js.length + 8 + body.length);
glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(js.length, 12); glb.writeUInt32LE(0x4e4f534a, 16); js.copy(glb, 20);
glb.writeUInt32LE(body.length, 20 + js.length); glb.writeUInt32LE(0x004e4942, 24 + js.length); body.copy(glb, 28 + js.length);
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, glb);
const head = xform(worldOf(headIdx), [0, 0, 0]);
console.log('wrote', dst, `${(glb.length / 1024).toFixed(0)} KB, ${totalTris} triangles, ${NB} bones; Head joint at ${head.map((v) => v.toFixed(3)).join(', ')}`);
