import * as THREE from 'three';
import type { RollDef, SpringDef } from '../../data/types/creatures.ts';
import type { CreatureRig, RigJoint } from './rig.ts';

/**
 * Secondary rig layers for CreatureRig (openspec rig-stalker D3, D4):
 *  - RollRig: distributes a fraction of a driver joint's axial twist onto its roll bone, preventing limb pinching.
 *  - SpringChains: integrates a damped second-order spring per dangling joint from root linear/angular acceleration.
 */

const D2R = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _accel = new THREE.Vector3();
const _axisWorld = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _parentQ = new THREE.Quaternion();

/** Signed twist angle (radians, in [-PI, PI]) of quaternion `q` about unit `axis`. */
export function twistAngle(q: THREE.Quaternion, axis: THREE.Vector3): number {
  const proj = q.x * axis.x + q.y * axis.y + q.z * axis.z;
  let angle = 2 * Math.atan2(proj, q.w);
  if (angle > Math.PI) angle -= Math.PI * 2;
  if (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

interface CompiledRoll {
  joint: RigJoint;
  driver: RigJoint;
  axis: THREE.Vector3;
  share: number;
}

export class RollRig {
  private readonly rig: CreatureRig;
  private readonly items: CompiledRoll[];

  constructor(rig: CreatureRig, defs: readonly RollDef[]) {
    this.rig = rig;
    this.items = defs.map((d) => ({
      joint: rig.joint(d.joint),
      driver: rig.joint(d.driver),
      axis: new THREE.Vector3(...d.axis).normalize(),
      share: d.share,
    }));
  }

  apply(): void {
    for (const r of this.items) {
      const angle = twistAngle(this.rig.delta(r.driver, _q), r.axis) * r.share;
      if (Math.abs(angle) < 1e-7) continue;
      const cur = this.rig.delta(r.joint, _q);
      cur.multiply(_q2.setFromAxisAngle(r.axis, angle));
      this.rig.write(r.joint, cur);
    }
  }
}

interface CompiledSpring {
  joint: RigJoint;
  axis: THREE.Vector3;
  omega: number;
  damping: number;
  accelGain: number;
  maxRad: number;
  angle: number;
  vel: number;
}

export class SpringChains {
  private readonly rig: CreatureRig;
  private readonly items: CompiledSpring[];
  private primed = false;
  private readonly prevPos = new THREE.Vector3();
  private readonly prevVel = new THREE.Vector3();

  constructor(rig: CreatureRig, defs: readonly SpringDef[]) {
    this.rig = rig;
    this.items = defs.map((d) => ({
      joint: rig.joint(d.joint),
      axis: new THREE.Vector3(...d.axis).normalize(),
      omega: Math.PI * 2 * d.freq,
      damping: d.damping,
      accelGain: d.accelGain,
      maxRad: d.maxDeg * D2R,
      angle: 0,
      vel: 0,
    }));
  }

  /** Zero spring deflection and root motion history (use on spawn or teleport). */
  reset(): void {
    this.primed = false;
    this.prevVel.set(0, 0, 0);
    for (const s of this.items) {
      s.angle = 0;
      s.vel = 0;
    }
  }

  /** Read the current deflection angle (radians) of a spring joint (for tests and sandbox readout). */
  angleOf(jointName: string): number {
    return this.items.find((s) => s.joint.name === jointName)?.angle ?? 0;
  }

  update(dt: number): void {
    if (this.items.length === 0) return;
    this.rig.model.getWorldPosition(_v);
    if (!this.primed || dt <= 1e-6) {
      this.prevPos.copy(_v);
      if (!this.primed) {
        this.prevVel.set(0, 0, 0);
        this.primed = true;
      }
      this.applyAngles();
      return;
    }

    const safeDt = Math.min(dt, 0.1);
    _v2.subVectors(_v, this.prevPos).divideScalar(safeDt);
    _accel.subVectors(_v2, this.prevVel).divideScalar(safeDt);
    // Clamp extreme teleport-like spikes while preserving sharp brake/launch impulses.
    const aLen = _accel.length();
    if (aLen > 40) _accel.multiplyScalar(40 / aLen);
    this.prevPos.copy(_v);
    this.prevVel.copy(_v2);

    // Substep at <= 1/120 s for unconditional stability up to 20 Hz.
    const steps = Math.max(1, Math.ceil(safeDt * 120));
    const h = safeDt / steps;
    for (const s of this.items) {
      s.joint.bone.parent!.getWorldQuaternion(_parentQ);
      _axisWorld.copy(s.axis).applyQuaternion(s.joint.neutralQ).applyQuaternion(_parentQ).normalize();
      _tangent.crossVectors(UP, _axisWorld);
      if (_tangent.lengthSq() < 1e-4) _tangent.crossVectors(_v.set(0, 0, 1), _axisWorld);
      _tangent.normalize();
      const targetAngle = -_accel.dot(_tangent) * s.accelGain;
      for (let i = 0; i < steps; i++) {
        const angAcc = s.omega * s.omega * (targetAngle - s.angle) - 2 * s.damping * s.omega * s.vel;
        s.vel += angAcc * h;
        s.angle += s.vel * h;
        if (s.angle > s.maxRad) {
          s.angle = s.maxRad;
          if (s.vel > 0) s.vel = 0;
        } else if (s.angle < -s.maxRad) {
          s.angle = -s.maxRad;
          if (s.vel < 0) s.vel = 0;
        }
      }
    }
    this.applyAngles();
  }

  private applyAngles(): void {
    for (const s of this.items) {
      if (Math.abs(s.angle) < 1e-7) continue;
      const cur = this.rig.delta(s.joint, _q);
      cur.multiply(_q2.setFromAxisAngle(s.axis, s.angle));
      this.rig.write(s.joint, cur);
    }
  }
}
