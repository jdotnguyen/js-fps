/**
 * Ground a floor take frame by frame (a bake-list clip with `"ground": "contacts"`, infected-floor-mocap D3): in every frame
 * the body part lowest to the floor touches it. The bake's own grounding puts the lowest foot of the whole take on the floor
 * once, which suits standing takes; a get-up or a crawl spends its time on the hips, knees, hands and back instead, and a
 * performer lying on a mat leaves the standing frames floating by the mat's height.
 */
import * as THREE from 'three';
import { THALASSA_JOINTS } from './bvhBake.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * How far each joint sits above the floor when that part of the body rests on it, m (the flesh between the joint and the
 * deck). The ankle's is the rest foot height and is filled in from the skeleton.
 */
export const CONTACT_RADIUS = {
  foot_L: null,
  foot_R: null,
  shin_L: 0.05,
  shin_R: 0.05,
  hand_L: 0.03,
  hand_R: 0.03,
  foreArm_L: 0.04,
  foreArm_R: 0.04,
  pelvis: 0.1,
  spine: 0.1,
  chest: 0.11,
  head: 0.1,
};

/** Frames either side the lift is averaged over, so the hips don't jitter as the contact changes. */
const SMOOTH = 2;

/** The lift (m) each frame needs for its lowest part to touch the floor, before smoothing. */
export function contactLift(clip) {
  const rig = {};
  for (const j of THALASSA_JOINTS) {
    const b = new THREE.Object3D();
    b.position.set(...j.offset);
    rig[j.name] = b;
    if (j.parent) rig[j.parent].add(b);
  }
  rig.root.updateMatrixWorld(true);
  const restFootY = rig.foot_L.getWorldPosition(new THREE.Vector3()).y;
  const radius = Object.fromEntries(Object.entries(CONTACT_RADIUS).map(([j, r]) => [j, r ?? restFootY]));
  const p = clip.pelvis;
  const at = new THREE.Vector3();
  const lift = [];
  for (let f = 0; f < clip.frames; f++) {
    for (const [name, track] of Object.entries(clip.joints)) if (rig[name]) rig[name].quaternion.fromArray(track, f * 4);
    rig.pelvis.position.set(p[f * 3], 0.98 + p[f * 3 + 1], p[f * 3 + 2]);
    rig.root.updateMatrixWorld(true);
    let low = Infinity;
    for (const [j, r] of Object.entries(radius)) low = Math.min(low, rig[j].getWorldPosition(at).y - r);
    lift.push(-low);
  }
  return lift;
}

/** The clip with its pelvis track moved up or down so its lowest part touches the floor in every frame (smoothed). */
export function groundOnContacts(clip) {
  const lift = contactLift(clip);
  const n = clip.frames;
  const at = (f) => lift[clip.loop ? ((f % n) + n) % n : Math.min(Math.max(f, 0), n - 1)];
  const smooth = (f) => {
    let s = 0;
    for (let k = -SMOOTH; k <= SMOOTH; k++) s += at(f + k);
    return s / (2 * SMOOTH + 1);
  };
  const pelvis = clip.pelvis.map((v, i) => (i % 3 === 1 ? r3(v + smooth((i - 1) / 3)) : v));
  return { ...clip, pelvis };
}

/** Wrist to fingertip, and ankle to toe tip and heel in the foot's own frame (the toes point -Z), on the shared skeleton, m. */
const HAND_TIP = 0.19;
const TOE_TIP = [0, -0.06, -0.17];
const HEEL = [0, -0.07, 0.05];
/** The highest a tip is kept off the deck: hands and toes rest on it, not in it. */
const TIP_CLEAR = 0.012;

/**
 * Keep the hands and feet of a floor take out of the deck (infected-floor-mocap D3). The source has no fingers and its hand
 * angles on the floor are rough, so a hand pushing up from the deck can point its fingers 20 cm into it, and a foot tucked
 * under a kneel can point its toes through it. A hand whose fingertip goes below the deck tips up about the wrist until it
 * rests on it (its heading along the floor kept); a foot whose toe or heel goes below tips about the ankle the same way.
 */
export function keepTipsOnFloor(clip) {
  const rig = {};
  for (const j of THALASSA_JOINTS) {
    const b = new THREE.Object3D();
    b.position.set(...j.offset);
    rig[j.name] = b;
    if (j.parent) rig[j.parent].add(b);
  }
  const joints = Object.fromEntries(Object.entries(clip.joints).map(([n, t]) => [n, t.slice()]));
  const p = clip.pelvis;
  const wrist = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const want = new THREE.Vector3();
  const parentQ = new THREE.Quaternion();
  const worldQ = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const write = (name, f, q) => {
    q.normalize();
    joints[name][f * 4] = q.x;
    joints[name][f * 4 + 1] = q.y;
    joints[name][f * 4 + 2] = q.z;
    joints[name][f * 4 + 3] = q.w;
  };
  const pose = (f) => {
    for (const [name, track] of Object.entries(joints)) if (rig[name]) rig[name].quaternion.fromArray(track, f * 4);
    rig.pelvis.position.set(p[f * 3], 0.98 + p[f * 3 + 1], p[f * 3 + 2]);
    rig.root.updateMatrixWorld(true);
  };
  for (let f = 0; f < clip.frames; f++) {
    pose(f);
    for (const s of ['L', 'R']) {
      // Hands: the hand bone points down its -Y.
      const hand = rig[`hand_${s}`];
      hand.getWorldPosition(wrist);
      hand.getWorldQuaternion(worldQ);
      dir.set(0, -1, 0).applyQuaternion(worldQ);
      if (wrist.y + HAND_TIP * dir.y < TIP_CLEAR) {
        const flat = Math.hypot(dir.x, dir.z) > 1e-3 ? want.set(dir.x, 0, dir.z).normalize() : want.set(0, 0, -1);
        const y = THREE.MathUtils.clamp((TIP_CLEAR - wrist.y) / HAND_TIP, -1, 1);
        flat.multiplyScalar(Math.sqrt(1 - y * y)).setY(y);
        turn.setFromUnitVectors(dir, flat);
        worldQ.premultiply(turn);
        hand.parent.getWorldQuaternion(parentQ);
        write(`hand_${s}`, f, parentQ.invert().multiply(worldQ));
      }
      // Feet: the lowest of toe tip and heel rests on the deck, the foot pitching about its own X.
      const foot = rig[`foot_${s}`];
      for (let iter = 0; iter < 2; iter++) {
        pose(f);
        foot.updateMatrixWorld(true);
        const toe = foot.localToWorld(tip.set(...TOE_TIP)).y;
        const heel = foot.localToWorld(want.set(...HEEL)).y;
        if (Math.min(toe, heel) >= TIP_CLEAR - 0.002) break;
        foot.getWorldPosition(wrist);
        // Pitch the low end up about the ankle's X: a positive turn lifts the toe (it lies at -Z), a negative one the heel.
        const low = toe < heel ? TOE_TIP : HEEL;
        const r = Math.hypot(low[1], low[2]);
        const need = Math.asin(THREE.MathUtils.clamp((TIP_CLEAR - wrist.y) / r, -1, 1)) - Math.asin(THREE.MathUtils.clamp((Math.min(toe, heel) - wrist.y) / r, -1, 1));
        const sign = low === TOE_TIP ? 1 : -1;
        const q = new THREE.Quaternion().fromArray(joints[`foot_${s}`], f * 4).multiply(turn.setFromAxisAngle(new THREE.Vector3(1, 0, 0), sign * need));
        write(`foot_${s}`, f, q);
      }
      pose(f);
    }
  }
  // Hemisphere continuity, rounded like the bake.
  for (const track of Object.values(joints)) {
    for (let f = 0; f < clip.frames; f++) {
      if (f > 0) {
        const d = track[f * 4] * track[f * 4 - 4] + track[f * 4 + 1] * track[f * 4 - 3] + track[f * 4 + 2] * track[f * 4 - 2] + track[f * 4 + 3] * track[f * 4 - 1];
        if (d < 0) for (let k = 0; k < 4; k++) track[f * 4 + k] = -track[f * 4 + k];
      }
      for (let k = 0; k < 4; k++) track[f * 4 + k] = Math.round(track[f * 4 + k] * 1000) / 1000;
    }
  }
  return { ...clip, joints };
}

/**
 * Smooth the hand and foot tracks of a floor take over a few frames either side (infected-floor-mocap D3): the source's hand
 * markers jitter, and keeping the tips out of the deck switches on and off frame by frame, which would read as the wrists
 * flicking. Loops wrap; one-shot clips hold their ends.
 */
export function smoothEnds(clip, radius = 2, joints = ['hand_L', 'hand_R', 'foot_L', 'foot_R']) {
  const out = { ...clip, joints: { ...clip.joints } };
  const n = clip.frames;
  const idx = (f) => (clip.loop ? ((f % n) + n) % n : Math.min(Math.max(f, 0), n - 1));
  for (const j of joints) {
    const src = clip.joints[j];
    if (!src) continue;
    const dst = src.slice();
    const q = new THREE.Quaternion();
    for (let f = 0; f < n; f++) {
      const ref = new THREE.Quaternion().fromArray(src, f * 4);
      const acc = [0, 0, 0, 0];
      let wsum = 0;
      for (let k = -radius; k <= radius; k++) {
        const w = radius + 1 - Math.abs(k);
        q.fromArray(src, idx(f + k) * 4);
        const sign = q.dot(ref) < 0 ? -1 : 1;
        acc[0] += sign * w * q.x;
        acc[1] += sign * w * q.y;
        acc[2] += sign * w * q.z;
        acc[3] += sign * w * q.w;
        wsum += w;
      }
      q.set(acc[0] / wsum, acc[1] / wsum, acc[2] / wsum, acc[3] / wsum).normalize();
      if (f > 0 && q.x * dst[f * 4 - 4] + q.y * dst[f * 4 - 3] + q.z * dst[f * 4 - 2] + q.w * dst[f * 4 - 1] < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      dst[f * 4] = Math.round(q.x * 1000) / 1000;
      dst[f * 4 + 1] = Math.round(q.y * 1000) / 1000;
      dst[f * 4 + 2] = Math.round(q.z * 1000) / 1000;
      dst[f * 4 + 3] = Math.round(q.w * 1000) / 1000;
    }
    out.joints[j] = dst;
  }
  return out;
}
