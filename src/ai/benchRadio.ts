import * as THREE from 'three';
import { shapeSplay } from '../actors/handPhysics.ts';
import { solveHeldGrip, WRAP_FINGER_HALF, WRAP_MARGIN } from '../actors/heldGrip.ts';
import { gripFrameFor } from '../actors/heldProps.ts';
import type { Humanoid } from '../actors/humanoid.ts';
import { solveTwoBone } from '../actors/ik.ts';
import { RADIO } from '../world/kit/stationRadio.ts';
import { makeCarriedProp } from './carriedProps.ts';

// The hand reaches the belt first. The remaining travel fits inside the pause before Giles speaks.
const REACH = 0.46;
const RAISED = 1.55;
const belt = new THREE.Vector3(0.139, 0.665, 0.675);
const atBelt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 2.8, -0.96, 'YXZ'));
const atMouth = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 2.94, 0.55, 'YXZ'));

// Close the fingertips around the narrow rounded case, leaving the top clear of the index finger.
function radioGrip(body: Humanoid, radio: THREE.Object3D) {
  const frame = gripFrameFor(body.handBones);
  if (!frame) return null;
  radio.translateX(-0.005).translateY(0.008).translateZ(-0.004);
  const radius = RADIO.radius;
  return solveHeldGrip(body.handBones, { ...frame, position: radio.position }, shapeSplay('grip'), {
    rotation: () => radio.quaternion,
    turnHandle: false,
    minCurl: -0.25,
    clearance: (p) => Math.hypot(
      Math.max(0, Math.abs(p.x) - RADIO.w / 2 + radius),
      Math.max(0, Math.abs(p.y) - RADIO.h / 2 + radius),
      Math.max(0, Math.abs(p.z) - RADIO.d / 2 + radius),
    ) - radius - WRAP_FINGER_HALF - WRAP_MARGIN,
  });
}

/** One continuous draw, both hails and the reverse motion, layered over the seated performance. */
export class BenchRadio {
  lowering = false;
  private time = 0;
  private readonly body: Humanoid;
  private readonly radio: THREE.Object3D;
  private readonly inverseGrip: THREE.Quaternion;
  private readonly target = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly wrist = new THREE.Quaternion();
  private readonly rotation = new THREE.Quaternion();

  constructor(body: Humanoid) {
    this.body = body;
    this.radio = makeCarriedProp('station_radio', body.handBones)!;
    this.radio.userData['item'] = 'station_radio';
    body.setCarried(this.radio, 'R', radioGrip(body, this.radio));
    this.radio.visible = false;
    this.inverseGrip = this.radio.quaternion.clone().invert();
  }

  release(): void {
    if (this.body.carrying() === this.radio) this.body.setCarried(null);
  }

  /** Run after speech, finger curl and gaze so the handset follows the animated mouth. */
  update(dt: number): boolean {
    const { body, radio, target, elbow, offset, wrist, rotation } = this;
    if (body.poseName !== 'sit_giles_bench' || body.carrying() !== radio) return false;
    this.time = Math.min(RAISED, this.time + (this.lowering ? -dt : dt));
    if (this.time <= 0 && this.lowering) return false;
    const reach = THREE.MathUtils.smoothstep(this.time, 0, REACH);
    const lift = THREE.MathUtils.smoothstep(this.time, REACH, RAISED);
    radio.visible = this.time >= REACH;

    const { group, bones } = body;
    const { upperArm_R: upper, foreArm_R: fore, hand_R: hand } = bones;
    group.worldToLocal(bones.head.localToWorld(body.mouthInHead(target)));
    target.add(offset.set(0.046, -0.052, -0.083)).lerp(belt, 1 - lift);
    // Arc out around the jacket, with the antenna tipped away from his cheek.
    target.addScaledVector(offset.set(0.105, 0, -0.12), 4 * lift * (1 - lift));
    group.localToWorld(target);
    group.localToWorld(elbow.set(0.53 - 0.19 * lift, 0.78, 0.83 - 0.45 * lift));

    // The prop stays fixed in the solved finger grip. Invert that grip to find the wrist.
    group.getWorldQuaternion(wrist).multiply(rotation.slerpQuaternions(atBelt, atMouth, lift)).multiply(this.inverseGrip);
    target.sub(hand.getWorldScale(offset).multiply(radio.position).applyQuaternion(wrist));
    if (reach < 1) wrist.copy(hand.getWorldQuaternion(rotation).slerp(wrist, reach));
    solveTwoBone(upper, fore, hand, target, elbow, reach);
    hand.quaternion.copy(fore.getWorldQuaternion(rotation).invert().multiply(wrist));
    hand.updateMatrixWorld(true);
    return true;
  }
}
