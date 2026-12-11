/**
 * An upright walk made into a crouched one (a bake-list clip with `crouch`, ep03-conservatory-blackout D9): the hips come
 * down, the trunk leans forward and each leg is solved again for the same ankle, so both feet keep the exact path, angle and
 * contacts the performer gave them and a planted foot slides no more than it did upright.
 */
import * as THREE from 'three';
import { THALASSA_JOINTS } from './bvhBake.mjs';

const r3 = (v) => Math.round(v * 1000) / 1000;
const PARENT = Object.fromEntries(THALASSA_JOINTS.map((j) => [j.name, j.parent]));
/** How much of the trunk's lean each joint has taken on, from the hips up. The head stays up, looking ahead. */
const LEAN = { pelvis: 0.45, spine: 0.75, chest: 1, neck: 0.5, shoulder_L: 1, shoulder_R: 1, upperArm_L: 0.4, upperArm_R: 0.4, foreArm_L: 0.4, foreArm_R: 0.4, hand_L: 0.4, hand_R: 0.4 };

/** A joint's world rotation with the bone down `dir` and its knee hinging toward `pole`. */
function legFrame(dir, pole) {
  const x = new THREE.Vector3().crossVectors(dir, pole).normalize();
  const y = dir.clone().negate();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}

/** `drop`: how far the hips come down (m). `lean`: how far the chest leans forward (degrees). `back`: how far the hips go back to balance it (m). */
export function crouchClip(clip, { drop, lean = 0, back = 0 }) {
  const rig = {};
  for (const j of THALASSA_JOINTS) {
    const b = new THREE.Object3D();
    b.position.set(...j.offset);
    rig[j.name] = b;
    if (j.parent) rig[j.parent].add(b);
  }
  const tracks = Object.keys(clip.joints).filter((n) => rig[n]);
  const order = THALASSA_JOINTS.map((j) => j.name).filter((n) => tracks.includes(n));
  const world = (n) => rig[n].getWorldPosition(new THREE.Vector3());
  const joints = Object.fromEntries(Object.entries(clip.joints).map(([n, t]) => [n, [...t]]));
  const pelvis = [...clip.pelvis];
  const right = new THREE.Vector3(1, 0, 0);
  for (let f = 0; f < clip.frames; f++) {
    for (const n of tracks) rig[n].quaternion.fromArray(clip.joints[n], f * 4).normalize();
    rig.pelvis.position.set(pelvis[f * 3], 0.98 + pelvis[f * 3 + 1], pelvis[f * 3 + 2]);
    rig.root.updateMatrixWorld(true);
    const q = Object.fromEntries(order.map((n) => [n, rig[n].getWorldQuaternion(new THREE.Quaternion())]));
    const ankle = { L: world('foot_L'), R: world('foot_R') };

    for (const [n, share] of Object.entries(LEAN)) if (q[n]) q[n].premultiply(new THREE.Quaternion().setFromAxisAngle(right, -THREE.MathUtils.degToRad(lean * share)));
    pelvis[f * 3 + 1] = r3(pelvis[f * 3 + 1] - drop);
    pelvis[f * 3 + 2] = r3(pelvis[f * 3 + 2] + back);
    const hips = new THREE.Vector3(pelvis[f * 3], 0.98 + pelvis[f * 3 + 1], pelvis[f * 3 + 2]);
    for (const s of ['L', 'R']) {
      const hip = rig[`thigh_${s}`].position.clone().applyQuaternion(q.pelvis).add(hips);
      const a = rig[`shin_${s}`].position.length();
      const b = rig[`foot_${s}`].position.length();
      const reach = ankle[s].clone().sub(hip);
      const d = Math.min(reach.length(), (a + b) * 0.999);
      reach.normalize();
      // The knee goes the way the foot points, so a turned-out foot keeps its knee over it.
      const pole = new THREE.Vector3(0, 0, -1).applyQuaternion(q[`foot_${s}`]).setY(0).normalize();
      const bend = pole.clone().addScaledVector(reach, -pole.dot(reach)).normalize();
      const along = (a * a - b * b + d * d) / (2 * d);
      const knee = hip.clone().addScaledVector(reach, along).addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
      q[`thigh_${s}`] = legFrame(knee.clone().sub(hip).normalize(), bend);
      q[`shin_${s}`] = legFrame(ankle[s].clone().sub(knee).normalize(), bend);
    }
    for (const n of order) {
      const up = q[PARENT[n]] ?? new THREE.Quaternion();
      const local = up.clone().invert().multiply(q[n]).normalize();
      if (f > 0 && local.dot(new THREE.Quaternion().fromArray(joints[n], (f - 1) * 4)) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      [local.x, local.y, local.z, local.w].forEach((v, i) => (joints[n][f * 4 + i] = r3(v)));
    }
  }
  return { ...clip, pelvis, joints };
}
