import * as THREE from 'three';

const up = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Vector3();
const bend = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const ankle = new THREE.Vector3();
const knee = new THREE.Vector3();

/** Three rigid segments, solved backwards from the fan of toes. The ankle
 * sets the last segment's inclination. The knee lies on the intersection
 * of two spheres centred on the hip and ankle, towards the bend pole. */
export class ShepherdLeg {
  readonly hip: THREE.Object3D;
  readonly fan: THREE.Object3D;
  readonly goal = new THREE.Vector3();
  readonly pole = new THREE.Vector3();
  readonly wrist = new THREE.Vector3();
  readonly pin = new THREE.Vector3();
  planted = false;
  curl = 0;
  spread = 0;
  private readonly upper: THREE.Object3D;
  private readonly lower: THREE.Object3D;
  private readonly end: THREE.Object3D;
  private readonly a: number;
  private readonly b: number;
  private readonly c: number;

  constructor(hip: THREE.Object3D) {
    this.hip = hip;
    this.upper = hip.getObjectByName('segment0')!;
    this.lower = hip.getObjectByName('segment1')!;
    this.end = hip.getObjectByName('segment2')!;
    this.fan = hip.getObjectByName('fan')!;
    this.a = this.lower.position.length();
    this.b = this.end.position.distanceTo(this.lower.position);
    this.c = this.fan.position.distanceTo(this.end.position);
    this.goal.copy(this.fan.position);
  }

  kneePosition(out: THREE.Vector3): THREE.Vector3 {
    return this.lower.getWorldPosition(out);
  }

  solve(k: number): void {
    ankle.copy(this.goal).addScaledVector(this.wrist.normalize(), -this.c);
    const d = THREE.MathUtils.clamp(ankle.length(), Math.abs(this.a - this.b) + 0.001, this.a + this.b - 0.001);
    axis.copy(ankle).normalize();
    ankle.copy(axis).multiplyScalar(d);
    const along = (this.a ** 2 - this.b ** 2 + d ** 2) / (2 * d);
    bend.copy(this.pole).addScaledVector(axis, -axis.dot(this.pole)).normalize();
    knee.copy(axis).multiplyScalar(along).addScaledVector(bend, Math.sqrt(Math.max(0, this.a ** 2 - along ** 2)));

    // Interpolate rotations, then rebuild the chain so no joint pulls apart.
    aim(this.lower, ankle.sub(knee), k);
    aim(this.upper, knee, k);
    aim(this.end, this.wrist, k);
    next(this.upper, this.a, this.lower);
    next(this.lower, this.b, this.end);
    next(this.end, this.c, this.fan);
    this.fan.rotation.y += (this.spread - this.fan.rotation.y) * k;
    this.fan.rotation.x += (this.curl - this.fan.rotation.x) * k;
  }
}

function aim(part: THREE.Object3D, direction: THREE.Vector3, k: number): void {
  part.quaternion.slerp(rotation.setFromUnitVectors(up, direction.normalize()), k);
}

function next(part: THREE.Object3D, length: number, child: THREE.Object3D): void {
  child.position.copy(up).applyQuaternion(part.quaternion).multiplyScalar(length).add(part.position);
}
