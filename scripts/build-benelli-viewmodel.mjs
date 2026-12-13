#!/usr/bin/env node
/**
 * Builds the retained first-person model from "FPS Benelli M4 Animations" by Cransh
 * (https://sketchfab.com/3d-models/fps-benelli-m4-animations-225a62190f6043ca975eaa2798ab7e2c), CC BY 4.0 (credited in
 * CREDITS.md):
 *
 *   node scripts/build-benelli-viewmodel.mjs <fps_benelli_m4_animations.glb> <HandWithGloves_AnimateRDY.fbx> [out.glb]
 *
 * Writes public/assets/models/weapons/benelli.glb by default. The sources are the Sketchfab glTF download and the author's
 * FBX that comes with it (source/HandWithGloves_AnimateRDY.fbx); keep your own copy outside the repo to rebuild. Its arms are the same sleeve and glove meshes as the pistol's (weapon-viewmodels, "Both
 * weapons share one pair of hands"), on a rig of the same 1142x scale, so the model drops into WEAPON_MODELS as it is.
 *
 * What it does:
 *   - rebuilds the gun and the loose shell from the FBX. As with the JUST models (scripts/fix-just-weapons-glb.mjs), the
 *     Sketchfab glTF's arms, skeleton and clips are fine but its gun meshes are not consistent with the skin: loaded as
 *     shipped the gun comes out about 4.7 times too big and away from the hands. The FBX has them skinned correctly, so each
 *     FBX part is skinned to the rest pose, carried into the glTF's bind space (the inverse of its joint-world times
 *     inverse-bind at the node default pose) and swapped in, one primitive per material, with the FBX's UVs and weights;
 *   - renames the gun bones the game reads: Main -> Base (the gun body: recoil and muzzle), Slider -> Bolt, Shell -> Shell;
 *   - renames the clips the game plays (glbWeapons.ts ClipName) and drops Walk and Run (movement stays procedural):
 *     Idle, Shoot (M4_Fire), ShootLast (M4_Fire_LastRoundCheck: the bolt locks back on the last shell), ReloadOne and
 *     ReloadOne2 (one shell into the tube, the gun rolled in and back out), ReloadFull (from empty, bolt locked back: a shell
 *     into the port, the bolt released, then the tube filled);
 *   - cuts a per-shell loop out of each of ReloadOne and ReloadOne2 (ReloadOneLoop, ReloadOne2Loop; see LOOPS), so a
 *     part-full reload rolls the gun in once, loads shell after shell, and rolls it back out once;
 *   - drops the empty helper nodes the Sketchfab export leaves beside the rig;
 *   - re-encodes the textures as WebP (the gun's at most 2048 px, the rest at most 1024 px) and meshopt-compresses the meshes.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import * as THREE from 'three';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import { MeshoptEncoder } from 'meshoptimizer/meshopt_encoder.module.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const BONES = { Main_054: 'Base', Slider_055: 'Bolt', Shell_058: 'Shell' };
const CLIPS = {
  'Rig|M4_Idle': 'Idle',
  'Rig|M4_Fire': 'Shoot',
  'Rig|M4_Fire_LastRoundCheck': 'ShootLast',
  'Rig|M4_ReloadOne_type1': 'ReloadOne',
  'Rig|M4_ReloadOne_type2': 'ReloadOne2',
  'Rig|M4_ReloadFull_type1': 'ReloadFull',
};
/**
 * The per-shell loops cut from ReloadOne and ReloadOne2 (benelli-viewmodel). In both clips the right hand takes a shell
 * off the side-saddle (`grab`, the shell already in the fingers), carries it to the port (there by `port`), pushes it
 * home (it seats at `seat`) and rests (`rest`) before going back to the grip while the gun rolls out. A loop is that
 * grab-to-rest stretch, then the empty hand going back to the saddle along its approach path the other way, the fingers
 * opening (`back` seconds of loop time), so the next pass grabs the next shell where the last was taken. Meanwhile the
 * gun, the left arm and the body hold the fully rolled pose (from `held` on, with its seat jolt) and ease back to it on
 * the way back. The whole loop plays `speed` times as fast as its clip. It hands over to and from the clip at `rest`,
 * where the two are the same pose, the hand still. The loop extras retain the timing for future use.
 */
const LOOPS = [
  { clip: 'ReloadOne', name: 'ReloadOneLoop', grab: 0.2, held: 0.4, port: 0.6, seat: 0.692, rest: 0.8, back: 0.28, speed: 1.15 },
  { clip: 'ReloadOne2', name: 'ReloadOne2Loop', grab: 0.23, held: 0.6, port: 0.7, seat: 0.9, rest: 0.95, back: 0.3, speed: 1.15 },
];
/** The loose shell, and the hand that carries it: the arm from its shoulder down to this bone is the loop's arm layer. */
const LOOP_SHELL = 'Shell';
/** The share of a loop's way back over which it leaves the clip's own motion on past the rest. */
const FOLLOW = 0.4;
/** The span of the clip, just before the grab, whose motion the loop arrives on. */
const TANGENT = 1 / 60;
const LOOP_HAND = 'hand_R_031';
/** Empty transform nodes beside the rig (the meshes' FBX parents); nothing is skinned to them. */
const JUNK_NODES = ['sleeve', 'hardknuckle', '12g_12gauge_0', 'benelli_m4_TTI_Benelli_M4_0'];
/** Materials whose textures keep up to 2048 px (the gun fills the view when aimed). */
const SHARP = ['TTI_Benelli_M4'];

/** FBX units to glTF bind units (the FBX `Main` bone at z = 1607.8, the glTF's at 16.08). */
const UNIT = 0.01;
/** FBX skinned meshes rebuilt into the glTF mesh of the same name prefix. */
const FBX_PARTS = { benelli_m4_TTI_Benelli_M4_0: 'benelli_m4_TTI_Benelli_M4_0', '12g_12gauge_0': '12g_12gauge_0' };
const stripName = (n) => n.replace(/_\d+$/, '');

globalThis.window ??= { innerWidth: 1920, innerHeight: 1080 };
globalThis.self ??= globalThis;
THREE.TextureLoader.prototype.load = () => new THREE.Texture();
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');

function loadFbx(path) {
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
 * Swap the FBX skinned mesh `o` into the glTF mesh `target`: every vertex in the rest pose, carried into the glTF's bind
 * space, one primitive per FBX material group (matched to the glTF primitive by material name).
 */
function rebuildPart(doc, o, targets, skinMat, jointIndexByName) {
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
  const boneNames = o.skeleton.bones.map((b) => stripName(b.name));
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
  const buffer = doc.getRoot().listBuffers()[0];
  const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buffer);
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const groups = g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : n, materialIndex: 0 }];
  const report = [];
  for (const prim of targets.flatMap((t) => t.listPrimitives())) {
    const name = prim.getMaterial()?.getName();
    const mine = groups.filter((gr) => mats[gr.materialIndex]?.name === name);
    if (!mine.length) throw new Error(`${o.name}: no FBX material group for glTF material ${name}`);
    // Weld: the FBX loader gives three vertices per triangle; keep one per distinct position, normal, UV and skin.
    const keyOf = (i) => [...P.subarray(i * 3, i * 3 + 3), ...N.subarray(i * 3, i * 3 + 3), ...U.subarray(i * 2, i * 2 + 2), ...J.subarray(i * 4, i * 4 + 4), ...W.subarray(i * 4, i * 4 + 4)].map((x) => Math.round(x * 1e5)).join(',');
    const remap = new Map();
    const order = [];
    const idx = [];
    for (const gr of mine) {
      for (let k = gr.start; k < gr.start + gr.count; k++) {
        const i = g.index ? g.index.getX(k) : k;
        const key = keyOf(i);
        let j = remap.get(key);
        if (j === undefined) {
          j = order.length;
          remap.set(key, j);
          order.push(i);
        }
        idx.push(j);
      }
    }
    const pick = (src, size, Ctor) => {
      const out = new Ctor(order.length * size);
      order.forEach((i, j) => out.set(src.subarray(i * size, i * size + size), j * size));
      return out;
    };
    for (const sem of prim.listSemantics()) prim.setAttribute(sem, null);
    prim.setAttribute('POSITION', acc(pick(P, 3, Float32Array), 'VEC3'));
    prim.setAttribute('NORMAL', acc(pick(N, 3, Float32Array), 'VEC3'));
    prim.setAttribute('TEXCOORD_0', acc(pick(U, 2, Float32Array), 'VEC2'));
    prim.setAttribute('JOINTS_0', acc(pick(J, 4, Uint16Array), 'VEC4'));
    prim.setAttribute('WEIGHTS_0', acc(pick(W, 4, Float32Array), 'VEC4'));
    prim.setIndices(acc(order.length > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), 'SCALAR'));
    report.push(`${name}: ${idx.length / 3} triangles, ${order.length} vertices`);
  }
  const size = new THREE.Box3().setFromArray(P).getSize(new THREE.Vector3());
  return `${o.name} -> ${targets.map((t) => t.getName()).join(' + ')}: ${n} vertices, ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} (${report.join(', ')})`;
}

function prune(doc) {
  const root = doc.getRoot();
  const orphan = (p) => p.listParents().every((x) => x.propertyType === 'Root');
  for (let changed = true; changed; ) {
    changed = false;
    for (const list of [root.listMeshes(), root.listMaterials(), root.listTextures(), root.listAccessors()]) {
      for (const p of list) {
        if (!orphan(p)) continue;
        if (p.propertyType === 'Mesh') p.listPrimitives().forEach((prim) => prim.dispose());
        p.dispose();
        changed = true;
      }
    }
  }
}

function toWebp(doc) {
  const root = doc.getRoot();
  const sharp = new Set();
  for (const m of root.listMaterials()) {
    if (!SHARP.includes(m.getName())) continue;
    for (const t of [m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture(), m.getOcclusionTexture()]) if (t) sharp.add(t);
  }
  const tmp = mkdtempSync(join(tmpdir(), 'benelli-'));
  const report = [];
  try {
    root.listTextures().forEach((tex, i) => {
      const max = sharp.has(tex) ? 2048 : 1024;
      const src = join(tmp, `${i}.png`);
      const dst = join(tmp, `${i}.webp`);
      writeFileSync(src, tex.getImage());
      const r = spawnSync('magick', [src, '-resize', `${max}x${max}>`, '-quality', '88', '-define', 'webp:method=6', dst], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`magick failed: ${r.stderr}`);
      const before = tex.getImage().byteLength;
      tex.setImage(readFileSync(dst)).setMimeType('image/webp');
      report.push(`${tex.getName() || i}: ${(before / 1024).toFixed(0)} KB -> ${(tex.getImage().byteLength / 1024).toFixed(0)} KB (max ${max} px)`);
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return report;
}

/** A LINEAR channel's value at time t (rotations slerped). */
function sampleChannel(ch, t) {
  const s = ch.getSampler();
  const inp = s.getInput().getArray();
  const out = s.getOutput();
  let i = 0;
  while (i < inp.length - 1 && inp[i + 1] <= t) i++;
  const j = Math.min(i + 1, inp.length - 1);
  const a = out.getElement(i, []);
  const b = out.getElement(j, []);
  const f = j === i ? 0 : THREE.MathUtils.clamp((t - inp[i]) / (inp[j] - inp[i]), 0, 1);
  if (a.length === 4) return new THREE.Quaternion(...a).slerp(new THREE.Quaternion(...b), f).toArray();
  return a.map((x, k) => x + (b[k] - x) * f);
}

/**
 * Adds a loop clip cut from `clip` (see LOOPS). Its channels fall in three layers: the right arm from the shoulder to the
 * hand, that hand's fingers, and the rest (the hold: gun, left arm, body). Sampled at 60 fps, the loop is
 *   - grab -> rest, as authored for the arm and fingers, the hold kept at its pose at `held` until then;
 *   - the way back: the arm retraces grab <- port, bent from the rest pose onto that path as it goes, the fingers ease to
 *     their pose at grab and the hold to its pose at held; arm and fingers reach the grab moving as the clip moves them
 *     there (`arrive`); each layer starts out on the clip's own motion
 *     past the rest (FOLLOW), so the hand-over at the rest keeps its momentum.
 * The shell is carried, not keyed: in the hand (its authored place in the fingers) until `held`, as authored from there,
 * and from `rest` on where it was then relative to the gun (in the tube), until the next pass puts it back in the hand.
 */
function makeLoop(doc, { clip, name, grab, held, port, seat, rest, back, speed }) {
  const root = doc.getRoot();
  const src = root.listAnimations().find((a) => a.getName() === clip);
  if (!src) throw new Error(`no clip ${clip} to loop`);
  const buffer = root.listBuffers()[0];
  const nodes = root.listNodes();
  const parent = new Map();
  for (const n of nodes) for (const c of n.listChildren()) parent.set(c, n);
  const named = (n) => {
    const node = nodes.find((x) => x.getName() === n);
    if (!node) throw new Error(`no node ${n}`);
    return node;
  };
  const shell = named(LOOP_SHELL);
  const hand = named(LOOP_HAND);
  const base = named('Base');
  const top = parent.get(shell);
  if (parent.get(base) !== top) throw new Error('Base and Shell do not share a parent joint');
  // The hand's chain below the shell's parent joint, and the arm: the part of it below the body (the shoulder down).
  const chain = [];
  for (let n = hand; n && n !== top; n = parent.get(n)) chain.unshift(n);
  if (parent.get(chain[0]) !== top) throw new Error(`${LOOP_HAND} does not hang from ${LOOP_SHELL}'s parent joint`);
  const shoulder = chain.findIndex((n) => /^shoulder_R/.test(n.getName()));
  if (shoulder < 0) throw new Error('no right shoulder above the hand');
  const arm = new Set(chain.slice(shoulder));
  const fingers = new Set();
  const below = (n) => n.listChildren().forEach((c) => (fingers.add(c), below(c)));
  below(hand);

  const channels = src.listChannels();
  const byNode = new Map();
  for (const ch of channels) byNode.set(ch.getTargetNode(), { ...byNode.get(ch.getTargetNode()), [ch.getTargetPath()]: ch });
  const smooth = (u) => {
    const x = THREE.MathUtils.clamp(u, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const mix = (va, vb, f) =>
    va.length === 4 ? new THREE.Quaternion(...va).slerp(new THREE.Quaternion(...vb), f).toArray() : va.map((x, i) => x + (vb[i] - x) * f);
  /** `v` moved by k of the way from pose `from` to pose `to` (an offset, so the motion of v is kept). */
  const shift = (v, from, to, k) => {
    if (v.length !== 4) return v.map((x, i) => x + k * (to[i] - from[i]));
    const delta = new THREE.Quaternion(...to).multiply(new THREE.Quaternion(...from).invert());
    return new THREE.Quaternion().slerp(delta, k).multiply(new THREE.Quaternion(...v)).normalize().toArray();
  };
  const at = (ch, t) => sampleChannel(ch, t);
  /**
   * `v`, a value on the way back that comes to rest on the grab pose at u = 1, given the clip's motion through the grab:
   * offset by (u - 1) u^4 times that motion, nothing at either end and small between (8% of it at most), so the arm and
   * fingers reach the grab moving as the clip moves them there and go on into the clip's lift without a jolt.
   */
  const arrive = (ch, v, u) => {
    const k = (u - 1) * u ** 4 * ((back * speed) / TANGENT);
    return shift(v, at(ch, grab - TANGENT), at(ch, grab), k);
  };

  const out = (rest - grab) / speed; // loop time of the rest: where the way back starts
  const total = out + back;
  /** A channel's value at loop time tau. */
  const value = (ch, tau) => {
    const node = ch.getTargetNode();
    if (tau <= out) {
      const t = grab + tau * speed;
      return arm.has(node) || fingers.has(node) ? at(ch, t) : at(ch, Math.max(t, held));
    }
    const u = (tau - out) / back;
    // Each layer leaves the rest still moving as the clip does (its motion on past `rest`, for the first FOLLOW of the
    // way back), so nothing stops dead where the clip hands over.
    const on = at(ch, rest + Math.min(tau - out, FOLLOW * back) * speed);
    if (arm.has(node)) return arrive(ch, mix(on, shift(at(ch, port - (port - grab) * smooth(u)), at(ch, port), at(ch, rest), 1 - smooth(u)), smooth(u / FOLLOW)), u);
    if (fingers.has(node)) return arrive(ch, mix(on, at(ch, grab), smooth(u)), u);
    return mix(on, at(ch, held), smooth(u));
  };
  /** Local matrices of the posed nodes at loop time tau (or authored, at clip time t), and world ones below `top`. */
  const poser = (get) => {
    const cache = new Map();
    const local = (n) => {
      const c = byNode.get(n) ?? {};
      return new THREE.Matrix4().compose(
        new THREE.Vector3(...(c.translation ? get(c.translation) : n.getTranslation())),
        new THREE.Quaternion(...(c.rotation ? get(c.rotation) : n.getRotation())),
        new THREE.Vector3(...(c.scale ? get(c.scale) : n.getScale())),
      );
    };
    return (n) => {
      if (!cache.has(n)) {
        const p = parent.get(n);
        cache.set(n, p === top ? local(n) : local(n).premultiply(poser(get)(p)));
      }
      return cache.get(n);
    };
  };
  const shellAt = (t) => poser((ch) => at(ch, t))(shell);

  const times = [];
  for (let i = 0; i * (1 / 60) < total - 1e-6; i++) times.push(i / 60);
  times.push(total);
  const shellTrs = times.map((tau) => {
    const loopPose = poser((ch) => value(ch, tau));
    let m;
    if (tau <= out && grab + tau * speed < held) {
      // In the fingers: where the authored shell is relative to the authored hand.
      const t = grab + tau * speed;
      const authored = poser((ch) => at(ch, t));
      m = loopPose(hand).clone().multiply(authored(hand).clone().invert()).multiply(shellAt(t));
    } else if (tau <= out) m = shellAt(grab + tau * speed);
    else {
      // In the tube: where it was at rest, relative to the gun.
      const authored = poser((ch) => at(ch, rest));
      m = loopPose(base).clone().multiply(authored(base).clone().invert()).multiply(shellAt(rest));
    }
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    m.decompose(p, q, sc);
    return { translation: p.toArray(), rotation: q.toArray(), scale: sc.toArray() };
  });

  const loop = doc.createAnimation(name);
  const input = doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(new Float32Array(times));
  for (const ch of channels) {
    const node = ch.getTargetNode();
    const path = ch.getTargetPath();
    const values = times.map((tau, i) => (node === shell ? shellTrs[i][path] : value(ch, tau)));
    // Keep each rotation in the hemisphere of the one before, so nothing spins the long way round between keys.
    if (path === 'rotation') for (let i = 1; i < values.length; i++) if (values[i].reduce((sum, x, j) => sum + x * values[i - 1][j], 0) < 0) values[i] = values[i].map((x) => -x);
    const output = doc.createAccessor().setType(path === 'rotation' ? 'VEC4' : 'VEC3').setBuffer(buffer).setArray(new Float32Array(values.flat()));
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    loop.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  }
  const seatAt = (seat - grab) / speed;
  loop.setExtras({ loopOf: clip, rest, enter: out, seat: seatAt, speed });
  return `${name}: ${clip} ${grab}-${rest} s at ${speed}x, back to the saddle in ${back} s: ${total.toFixed(3)} s, enters at ${out.toFixed(3)}, seats at ${seatAt.toFixed(3)}`;
}

async function main() {
  const [src, fbxPath, outArg] = process.argv.slice(2);
  if (!src || !fbxPath) {
    console.error('usage: node scripts/build-benelli-viewmodel.mjs <fps_benelli_m4_animations.glb> <HandWithGloves_AnimateRDY.fbx> [out.glb]');
    process.exit(1);
  }
  const out = outArg ?? join(ROOT, 'public/assets/models/weapons/benelli.glb');
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(src);
  const root = doc.getRoot();

  // Rebuild the gun from the FBX first, while the joints still carry the names the FBX bones match.
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const jointIndexByName = new Map(joints.map((j, i) => [stripName(j.getName()), i]));
  const ibm = skin.getInverseBindMatrices();
  const skinMat = joints.map((j, i) => new THREE.Matrix4().fromArray(j.getWorldMatrix()).multiply(new THREE.Matrix4().fromArray(ibm.getElement(i, []))));
  const rebuilt = [];
  loadFbx(fbxPath).traverse((o) => {
    const meshName = o.isSkinnedMesh ? FBX_PARTS[o.name] : undefined;
    if (!meshName) return;
    const targets = root.listMeshes().filter((m) => m.getName().startsWith(meshName));
    if (!targets.length) throw new Error(`no glTF mesh for FBX part ${o.name}`);
    rebuilt.push(rebuildPart(doc, o, targets, skinMat, jointIndexByName));
  });
  if (rebuilt.length !== Object.keys(FBX_PARTS).length) throw new Error(`rebuilt ${rebuilt.length} of ${Object.keys(FBX_PARTS).length} FBX parts`);

  for (const node of root.listNodes()) {
    const to = BONES[node.getName()];
    if (to) node.setName(to);
  }
  const missing = Object.values(BONES).filter((n) => !root.listNodes().some((x) => x.getName() === n));
  if (missing.length) throw new Error(`bones not found: ${missing.join(', ')}`);

  for (const anim of root.listAnimations()) {
    const to = CLIPS[anim.getName()];
    if (to) {
      anim.setName(to);
      continue;
    }
    for (const ch of anim.listChannels()) ch.dispose();
    for (const s of anim.listSamplers()) s.dispose();
    anim.dispose();
  }
  const lost = Object.values(CLIPS).filter((n) => !root.listAnimations().some((a) => a.getName() === n));
  if (lost.length) throw new Error(`clips not found: ${lost.join(', ')}`);
  const loops = LOOPS.map((l) => makeLoop(doc, l));
  const clips = root.listAnimations().map((a) => a.getName());

  for (const node of root.listNodes()) {
    if (JUNK_NODES.includes(node.getName()) && !node.getMesh() && !node.listChildren().length) node.dispose();
  }
  prune(doc);
  const tex = toWebp(doc);
  if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_texture_webp')) doc.createExtension(EXTTextureWebP).setRequired(true);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  root.setExtras({
    ...(root.getExtras() ?? {}),
    license: 'CC-BY-4.0',
    author: 'Cransh (https://sketchfab.com/ccransh)',
    title: 'FPS Benelli M4 Animations',
    source: 'https://sketchfab.com/3d-models/fps-benelli-m4-animations-225a62190f6043ca975eaa2798ab7e2c',
    rebuilt: 'scripts/build-benelli-viewmodel.mjs',
  });

  mkdirSync(dirname(out), { recursive: true });
  await io.write(out, doc);
  const tris = root.listMeshes().map((m) => `${m.getName()}: ${m.listPrimitives().reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0)}`);
  console.log(`${rebuilt.join('\n')}\nshotgun: ${out} (${(readFileSync(out).byteLength / 1024 / 1024).toFixed(2)} MB)\n  clips: ${clips.join(', ')}\n  ${loops.join('\n  ')}\n  ${tris.join('\n  ')}\n  ${tex.join('\n  ')}`);
}

await main();
