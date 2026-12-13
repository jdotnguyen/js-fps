import * as THREE from 'three';
import type { GripFrame } from './heldProps.ts';
import { solveTwoBone } from './ik.ts';

interface SupportInput {
  profile: string | undefined;
  pose: string;
  available: boolean;
  blocked: boolean;
  grip: THREE.Object3D | null;
  dt: number;
  upper: THREE.Object3D;
  fore: THREE.Object3D;
  hand: THREE.Object3D;
}

export const isCarryPose = (pose: string): boolean => pose === 'idle_pistol' || pose === 'giles_idle_pistol' || pose === 'aim_pistol';

/** A second point of contact for Giles. The right hand owns the prop throughout. */
export class PistolSupport {
  private weight = 0;
  private readonly wristOffset = new THREE.Vector3();
  private readonly orientation = new THREE.Quaternion();
  private readonly target = new THREE.Vector3();
  private readonly shoulder = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private readonly orientationScratch = new THREE.Quaternion();

  constructor(frame: GripFrame) {
    // The left hand's local basis in marker space. Map the palm normal to +Y and the index side to -Z.
    const across = frame.up.clone().negate();
    const fingers = frame.palm.clone().cross(across);
    this.orientation.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fingers, frame.palm, across)).invert();
    this.orientation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.33, 0.49, 0)));
    this.wristOffset.set(0.021, -0.069, -0.029).sub(frame.position.clone().applyQuaternion(this.orientation));
  }

  reset(): void {
    this.weight = 0;
  }

  update({ profile, pose, available, blocked, grip, dt, upper, fore, hand }: SupportInput): number {
    if (profile !== 'giles' || !available || blocked || !grip || !hand.parent) {
      this.reset();
      return 0;
    }
    this.weight = THREE.MathUtils.clamp(this.weight + (isCarryPose(pose) ? 5 : -8) * dt, 0, 1);
    if (!this.weight) return 0;

    // localToWorld refreshes the whole parent chain after the final right-arm correction.
    grip.localToWorld(this.target.copy(this.wristOffset));
    upper.getWorldPosition(this.shoulder);
    fore.getWorldPosition(this.elbow);
    hand.getWorldPosition(this.wrist);
    const reach = this.shoulder.distanceTo(this.elbow) + this.elbow.distanceTo(this.wrist);
    const distance = this.target.distanceTo(this.shoulder);
    const w = this.weight * (1 - THREE.MathUtils.smoothstep(distance, reach, reach * 1.12));
    if (!w || distance < 1e-5) return 0;

    // Preserve the animated elbow plane. A straight arm has no bend plane, so bias down and out.
    this.axis.subVectors(this.target, this.shoulder).normalize();
    this.elbow.sub(this.shoulder);
    this.elbow.addScaledVector(this.axis, -this.elbow.dot(this.axis));
    if (this.elbow.lengthSq() < 1e-4) {
      this.elbow.set(-0.5, -1, 0).applyQuaternion(grip.getWorldQuaternion(this.rotation));
    }
    this.elbow.add(this.shoulder);
    solveTwoBone(upper, fore, hand, this.target, this.elbow, w);
    // Share the palm-up rotation with the sleeve. Rolling about the actual child offset keeps the wrist planted.
    this.axis.copy(hand.position).normalize();
    fore.quaternion.multiply(this.rotation.setFromAxisAngle(this.axis, -1.25 * w));
    grip.getWorldQuaternion(this.rotation).multiply(this.orientation);
    hand.parent.getWorldQuaternion(this.orientationScratch).invert();
    hand.quaternion.slerp(this.rotation.premultiply(this.orientationScratch), w);
    hand.updateMatrixWorld(true);
    return w;
  }
}
