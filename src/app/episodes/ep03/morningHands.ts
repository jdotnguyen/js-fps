import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import { solveTwoBone } from '../../../actors/ik.ts';
import { MUG_IN_HAND, mugRotation } from '../../../actors/heldProps.ts';

type Side = 'L' | 'R';
const up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(1, 0, 0);
const grip = mugRotation(MUG_IN_HAND.up, MUG_IN_HAND.handle).invert();
const leftGrip = mugRotation(MUG_IN_HAND.up, new THREE.Vector3(1, 0, 0)).invert();
type Contact = { position: THREE.Vector3; wrist: THREE.Quaternion };

// The analyst's rigid thumb projects farther than the generic palm. Fit
// each cup between that thumb and the fingers without tipping the coffee.
const analyst: Record<Side, Contact> = {
  R: { position: new THREE.Vector3(-.077,-.0745,.003),
    wrist: new THREE.Quaternion().setFromEuler(new THREE.Euler(.324,0,.306)).multiply(grip) },
  L: { position: new THREE.Vector3(.077,-.0745,.003),
    wrist: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.324,0,.306)).multiply(leftGrip) },
};

// Solve from the palm contact, then read the actual grip back for loose props.
// An out-of-reach target must never stretch the forearm or detach the object.
export function handContacts() {
  const wrist = new THREE.Vector3(), pole = new THREE.Vector3(), offset = new THREE.Vector3();
  const orientation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const shoulder = new THREE.Vector3(), direction = new THREE.Vector3();
  // Reach across the desk from the waist before extending the elbow. The
  // player animator supplies a fresh spine pose each frame. Leave the eye,
  // pelvis and feet where they are.
  function lean(body: Humanoid, target: THREE.Vector3, weight: number) {
    const { spine, upperArm_R } = body.bones;
    if (!spine.parent) return;
    spine.getWorldPosition(wrist);
    upperArm_R.getWorldPosition(shoulder).sub(wrist);
    direction.subVectors(target,wrist);
    const amount = THREE.MathUtils.smoothstep(direction.distanceTo(shoulder),.52,1.05);
    spine.parent.getWorldQuaternion(inverse).invert();
    shoulder.normalize().applyQuaternion(inverse);
    direction.normalize().applyQuaternion(inverse);
    rotation.setFromUnitVectors(shoulder,direction);
    orientation.identity().rotateTowards(rotation,1.28 * weight * amount);
    spine.quaternion.premultiply(orientation);
    spine.updateMatrixWorld(true);
  }
  function reach(body: Humanoid, side: Side, target: THREE.Vector3, weight: number) {
    const upper = body.bones[`upperArm_${side}`], fore = body.bones[`foreArm_${side}`];
    const hand = body.bones[`hand_${side}`];
    const sign = side === 'R' ? 1 : -1;
    pole.set(.34 * sign, -.58, .2).applyQuaternion(body.group.quaternion).add(upper.getWorldPosition(wrist));
    wrist.copy(offset).applyQuaternion(orientation).negate().add(target);
    solveTwoBone(upper, fore, hand, wrist, pole, weight);
    fore.getWorldQuaternion(inverse).invert();
    hand.quaternion.slerp(orientation.premultiply(inverse), weight);
    hand.updateMatrixWorld(true);
    return hand.localToWorld(offset);
  }
  function carry(body: Humanoid, side: Side, target: THREE.Vector3, pose: Contact | null, weight: number) {
    orientation.copy(rotation).multiply(pose?.wrist ?? (side === 'R' ? grip : leftGrip));
    offset.copy(pose?.position ?? MUG_IN_HAND.position);
    if (!pose && side === 'L') offset.x *= -1;
    return reach(body, side, target, weight);
  }
  function hold(body: Humanoid, side: Side, target: THREE.Vector3, angle: number, tilt = 0, weight = 1) {
    rotation.setFromAxisAngle(up, angle);
    if (tilt) rotation.multiply(inverse.setFromAxisAngle(across, tilt));
    return carry(body, side, target, body.modelId === 'botanist2' ? analyst[side] : null, weight);
  }
  // -Y along the fingers, -Z toward the thumb.
  function touch(body: Humanoid, side: Side, target: THREE.Vector3, angles: THREE.Euler, weight: number) {
    orientation.setFromEuler(angles);
    offset.set(side === 'R' ? -.022 : .022, -.103, 0);
    return reach(body, side, target, weight);
  }
  return { touch, hold, carry, lean, rotation };
}
