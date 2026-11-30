// Topside's body (data/cast/topside/body.json, scripts/fix-topside-glb.mjs; openspec post-credits-two-weeks-before, tasks 2.3 and
// 2.4): a suited man with finger and twist bones and the oni mask built in, rigid on his head, the face pushed in behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { prepareBodyModel, type PreparedBodyModel } from './bodyModel.ts';
import { JOINT_INDEX, JOINTS, type JointName } from './skeleton.ts';
import { loadWithoutTextures } from './castModelTestKit.ts';
import topsidePoses from '../data/cast/topside/poses.json' with { type: 'json' };

const TOPSIDE = new URL('../../public/assets/models/squad/topside.glb', import.meta.url);
let cached: PreparedBodyModel | null = null;
async function topside(): Promise<PreparedBodyModel> {
  cached ??= prepareBodyModel(await loadWithoutTextures(TOPSIDE), { detailHands: true });
  return cached;
}

function worldJoints(m: PreparedBodyModel): Record<JointName, THREE.Vector3> {
  const out = {} as Record<JointName, THREE.Vector3>;
  for (const j of JOINTS) out[j.name] = (j.parent ? out[j.parent]! : new THREE.Vector3()).clone().add(new THREE.Vector3(...m.jointOffsets[j.name]));
  return out;
}

interface Vert {
  p: THREE.Vector3;
  joints: Array<[number, number]>;
}
/** Every vertex of the surfaces named, in the rest frame (facing -Z), with its skin weights. */
function verts(m: PreparedBodyModel, surfaces: readonly string[]): Vert[] {
  const at = worldJoints(m);
  const out: Vert[] = [];
  for (const part of m.parts) {
    if (!surfaces.includes(part.surface)) continue;
    const pos = part.geometry.getAttribute('position'), si = part.geometry.getAttribute('skinIndex'), sw = part.geometry.getAttribute('skinWeight');
    for (let i = 0; i < pos.count; i++) {
      const joints: Array<[number, number]> = [];
      for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0) joints.push([si.getComponent(i, k), sw.getComponent(i, k)]);
      out.push({ p: new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).add(at[part.joint]), joints });
    }
  }
  return out;
}

const MASK = ['OniMask'];
const UNDER_MASK = ['AvatarHead', 'FaceUnderMask', 'haircut'];

test('topside model: finger and twist bones on both hands carry skin weight', async () => {
  const m = await topside();
  const used = new Set<number>();
  for (const part of m.parts) {
    const si = part.geometry.getAttribute('skinIndex'), sw = part.geometry.getAttribute('skinWeight');
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.05) used.add(si.getComponent(i, k));
  }
  for (const s of ['L', 'R'] as const) {
    const bones = m.handBones.map((b, k) => ({ b, slot: JOINTS.length + k })).filter(({ b }) => b.side === s);
    const fingers = bones.filter(({ b }) => b.kind === 'finger');
    assert.ok(fingers.length >= 14, `${s}: ${fingers.length} finger bones`);
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      assert.ok(fingers.some(({ b, slot }) => b.kind === 'finger' && b.finger === finger && used.has(slot)), `${s} ${finger} carries weight`);
    }
    assert.ok(bones.some(({ b, slot }) => b.kind === 'twist' && used.has(slot)), `${s} forearm twist carries weight`);
  }
});

test('topside model: about 40k triangles of body, plus the mask whole', async () => {
  const m = await topside();
  let mask = 0;
  for (const part of m.parts) if (MASK.includes(part.surface)) mask += part.geometry.getIndex()!.count / 3;
  assert.equal(mask, 12316, 'every triangle of the converted mask (its strap is left off)');
  assert.ok(m.triangles - mask > 35000 && m.triangles - mask < 42000, `${m.triangles - mask} body triangles`);
});

test('topside model: the mask rides the head joint alone, over the face', async () => {
  const m = await topside();
  const mask = verts(m, MASK);
  assert.ok(mask.length > 7000);
  for (const v of mask) assert.deepEqual(v.joints, [[JOINT_INDEX.head, 1]]);
  // Over the face: centred, covering the dark face under it and standing out in front (-Z) of it. No eyes are left behind it.
  const box = new THREE.Box3().setFromPoints(mask.map((v) => v.p));
  const face = new THREE.Box3().setFromPoints(verts(m, ['FaceUnderMask']).map((v) => v.p));
  assert.ok(face.max.y - face.min.y > 0.12, `a face of ${face.max.y - face.min.y} m under the mask`);
  assert.ok(Math.abs((box.min.x + box.max.x) / 2) < 0.01, 'centred');
  assert.ok(box.min.x < face.min.x && box.max.x > face.max.x && box.min.y < face.min.y && box.max.y > face.max.y, 'covers the face');
  assert.ok(box.min.z < face.min.z - 0.02, 'in front of the face');
  assert.equal(m.parts.some((p) => /eye/i.test(p.surface)), false, 'no eyeballs');
});

/**
 * The mask's inner surface over the face, as a height field in the head's rest frame: the rearmost z (+Z is behind the face) of its
 * shell over each 2 mm cell. Shell triangles within 3 cm of the mask's back plane (the strap lugs, which sit in his hair) are left out.
 */
function innerSurface(mask: Vert[], tris: number[]): (x: number, y: number) => number {
  const C = 0.002;
  const box = new THREE.Box3().setFromPoints(mask.map((v) => v.p));
  const back = box.max.z;
  const nx = Math.ceil((box.max.x - box.min.x) / C) + 1, ny = Math.ceil((box.max.y - box.min.y) / C) + 1;
  const z = new Float32Array(nx * ny).fill(-Infinity);
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [mask[tris[t]!]!.p, mask[tris[t + 1]!]!.p, mask[tris[t + 2]!]!.p];
    if (back - Math.max(a.z, b.z, c.z) < 0.03) continue;
    const den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (Math.abs(den) < 1e-14) continue;
    const ix0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - box.min.x) / C)), ix1 = Math.min(nx - 1, Math.ceil((Math.max(a.x, b.x, c.x) - box.min.x) / C));
    const iy0 = Math.max(0, Math.floor((Math.min(a.y, b.y, c.y) - box.min.y) / C)), iy1 = Math.min(ny - 1, Math.ceil((Math.max(a.y, b.y, c.y) - box.min.y) / C));
    for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
      const px = box.min.x + ix * C, py = box.min.y + iy * C;
      const w1 = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / den;
      const w2 = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / den;
      if (w1 < -1e-6 || w2 < -1e-6 || 1 - w1 - w2 < -1e-6) continue;
      z[iy * nx + ix] = Math.max(z[iy * nx + ix]!, w1 * a.z + w2 * b.z + (1 - w1 - w2) * c.z);
    }
  }
  // A vertex shows only if it is in front of the inner surface everywhere within 2 mm of it: on the hollow's steep side walls a
  // millimetre across is a centimetre in depth.
  const r = 1;
  return (x, y) => {
    const ix = Math.round((x - box.min.x) / C), iy = Math.round((y - box.min.y) / C);
    let m = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const cx = ix + dx, cy = iy + dy;
      m = cx < 0 || cy < 0 || cx >= nx || cy >= ny ? -Infinity : Math.min(m, z[cy * nx + cx]!);
      if (m === -Infinity) return m;
    }
    return m;
  };
}

/** The mask's vertices and triangles, welded across its parts. */
function maskMesh(m: PreparedBodyModel): { v: Vert[]; tris: number[] } {
  const at = worldJoints(m);
  const v: Vert[] = [];
  const tris: number[] = [];
  for (const part of m.parts) {
    if (part.surface !== 'OniMask') continue;
    const pos = part.geometry.getAttribute('position');
    const base = v.length;
    for (let i = 0; i < pos.count; i++) v.push({ p: new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).add(at[part.joint]), joints: [] });
    for (const i of Array.from(part.geometry.getIndex()!.array)) tris.push(base + i);
  }
  return { v, tris };
}

test('topside model: no part of the face, eyes or hair shows in front of the mask as the head turns 30 degrees and tilts 10', async () => {
  assert.deepEqual(await maskProblems([-10, 0, 10]), []);
});

// The lean to the coffee table (openspec post-credits-topside-call task 5.3) tilts his head back by its pose, and his look
// turns and tilts it from there.
test('topside model: nothing shows in front of the mask in the lean, as his look turns and tilts the head', async () => {
  const lean = topsidePoses.poses.sitLeanTable.joints.head[0]!;
  assert.deepEqual(await maskProblems([lean - 10, lean, lean + 10]), []);
});

/** What shows in front of the mask with the head alone turned 30 degrees either way and tilted by each of `pitches`. */
async function maskProblems(pitches: readonly number[]): Promise<string[]> {
  const m = await topside();
  const w = worldJoints(m);
  const { v: mask, tris } = maskMesh(m);
  const inner = innerSurface(mask, tris);
  const under = verts(m, UNDER_MASK);
  const head = JOINT_INDEX.head;
  // Turned and tilted about the head joint alone: skin the neck shares with the head is pulled apart the most this way.
  const poses: Array<[string, THREE.Quaternion]> = [['rest', new THREE.Quaternion()]];
  for (const yaw of [-30, 0, 30]) for (const pitch of pitches) {
    poses.push([`turn ${yaw}, tilt ${pitch}`, new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(yaw), 0, 'YXZ'))]);
  }
  const problems: string[] = [];
  for (const [label, q] of poses) {
    const toHead = new THREE.Matrix4().makeTranslation(w.head.x, w.head.y, w.head.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-w.head.x, -w.head.y, -w.head.z));
    const fromHead = toHead.clone().invert();
    let worst = 0;
    let count = 0;
    for (const v of under) {
      // Linear blend skinning with only the head turned, then back into the head's (and the mask's) frame.
      const posed = new THREE.Vector3();
      for (const [j, wt] of v.joints) posed.addScaledVector(j === head ? v.p.clone().applyMatrix4(toHead) : v.p, wt);
      posed.applyMatrix4(fromHead);
      const z = inner(posed.x, posed.y);
      if (z === -Infinity) continue;
      const ahead = z - posed.z; // > 0: in front of the mask's inner surface
      if (ahead > 0.001) {
        count++;
        worst = Math.max(worst, ahead);
      }
    }
    if (count) problems.push(`${label}: ${count} vertices up to ${(worst * 1000).toFixed(1)} mm in front`);
  }
  return problems;
}
