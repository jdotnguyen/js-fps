import * as THREE from 'three';
import type { CompiledPose, PoseLibrary } from '../poses.ts';
import { JOINT_INDEX, type JointName } from '../skeleton.ts';
import { Spring1D } from '../springs.ts';

/**
 * A single blade arm on a body that otherwise moves as a person (openspec ep04-priya-blade-arm, design D5). It runs after the
 * animator, and again after the hand solvers: the left arm's four joints are its own, hung in a stance pose and lagging the
 * body's turns and steps, with a lean in the spine under the weight. A slash poses the whole upper body and gives it back, so
 * the legs keep walking through it.
 */

export interface BladeArmDef {
  /** The pose the arm hangs in; its spine, chest, neck, head and right upper arm entries are added to the body's own motion. */
  stance: string;
  /** The slash: a pose sequence for the whole upper body. */
  slash: string;
  /** The jaw of a body whose head is the creature's (openspec ep04-priya-head D7): how far it hangs, and how far it opens in a slash (degrees). */
  jaw?: { hang: number; gape: number };
}

/** What the body did this frame. */
export interface BladeArmInput {
  heading: number;
  /** Ground speed (m/s). */
  speed: number;
  /** A foot came down. */
  footfall: boolean;
  /** The arm is the blade's: the body is up and alive. Otherwise it goes limp with the rest. */
  up: boolean;
}

const ARM = ['shoulder_L', 'upperArm_L', 'foreArm_L', 'hand_L'] as const satisfies readonly JointName[];
/** The joints whose stance angles are added to the body's own motion: the lean, the head held up out of it, and the free arm held out to balance. */
const LEAN = ['spine', 'chest', 'neck', 'head', 'upperArm_R'] as const satisfies readonly JointName[];
/** What the slash takes over besides the arm. */
const UPPER = ['spine', 'chest', 'neck', 'head', 'shoulder_R', 'upperArm_R', 'foreArm_R', 'hand_R'] as const satisfies readonly JointName[];

const D2R = Math.PI / 180;
/** Seconds to take the arm from the body's own motion, and back. */
const EASE = 0.3;
/** Seconds from the slash's last pose back to the stance. */
const SETTLE = 0.5;
/** Degrees of swing per rad/s of turn and m/s of speed gained, and the most of either. */
const TURN_SWING = 6;
const TURN_LIFT = 3;
const SPEED_SWING = 14;
const MAX_SWING = 18;
const MAX_LIFT = 10;

/** How open the jaw is as each pose of a slash is reached (0 = hanging, 1 = wide): it is widest as the blade falls. */
const GAPE = [0.35, 1, 0.5] as const;

const smooth = (t: number): number => t * t * (3 - 2 * t);

export class BladeArmLayer {
  private readonly bones: Readonly<Record<JointName, THREE.Bone>>;
  private readonly poses: PoseLibrary;
  private readonly def: BladeArmDef;
  /** 0 = the body's own arm motion, 1 = the blade's. */
  private weight = 0;
  private heading: number | null = null;
  private speed = 0;
  private slashStep = -1;
  private slashTime = 0;
  /** How far the slash has the rest of the upper body. */
  private slashWeight = 0;
  private readonly from = ARM.map(() => new THREE.Quaternion());
  private readonly arm = ARM.map(() => new THREE.Quaternion());
  private readonly upperFrom = UPPER.map(() => new THREE.Quaternion());
  private readonly upper = UPPER.map(() => new THREE.Quaternion());
  private readonly out = ARM.map(() => new THREE.Quaternion());
  /** 0 = the jaw hangs, 1 = it gapes. */
  private gape = 0;
  private held: CompiledPose | null = null;
  // A long, heavy arm: slow to follow and slow to settle.
  private readonly swing = new Spring1D({ f: 1.15, z: 0.42 });
  private readonly lift = new Spring1D({ f: 1.3, z: 0.6 });
  private readonly sag = new Spring1D({ f: 2.1, z: 0.45 });
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();

  constructor(bones: Readonly<Record<JointName, THREE.Bone>>, poses: PoseLibrary, def: BladeArmDef) {
    this.bones = bones;
    this.poses = poses;
    this.def = def;
    const stance = poses.get(def.stance);
    ARM.forEach((j, i) => this.arm[i]!.copy(stance.joints[JOINT_INDEX[j]]!));
  }

  /** Swing the blade. Does nothing while a slash is already under way. */
  slash(): void {
    if (this.slashing) return;
    this.slashStep = 0;
    this.slashTime = 0;
    this.mark();
  }

  get slashing(): boolean {
    return this.slashStep >= 0;
  }

  /** Hold one pose with the whole upper body (review pages), or let go with null. */
  hold(name: string | null): void {
    this.held = name === null ? null : this.poses.get(name);
    this.slashStep = -1;
  }

  private mark(): void {
    ARM.forEach((_, i) => this.from[i]!.copy(this.arm[i]!));
    UPPER.forEach((_, i) => this.upperFrom[i]!.copy(this.upper[i]!));
  }

  /** Pose the arm over what the animator just wrote. */
  apply(dt: number, body: BladeArmInput): void {
    this.weight = THREE.MathUtils.clamp(this.weight + (body.up ? dt : -dt) / EASE, 0, 1);
    if (!body.up) this.slashStep = -1;
    if (this.weight <= 0 || dt <= 0) {
      this.heading = body.heading;
      this.speed = body.speed;
      if (this.weight <= 0) return;
    }
    const step = Math.max(dt, 1e-4);
    const turned = this.heading === null ? 0 : Math.atan2(Math.sin(body.heading - this.heading), Math.cos(body.heading - this.heading));
    const rate = Math.abs(turned) > 1 ? 0 : turned / step; // placed, not turned
    const gain = this.heading === null ? 0 : (body.speed - this.speed) / step;
    this.heading = body.heading;
    this.speed = body.speed;

    this.poseArm(dt);

    // Turning left carries the shoulder back and leaves the blade in front; either way round, it swings out from the body.
    const clamp = THREE.MathUtils.clamp;
    const swing = this.swing.step(clamp(rate * TURN_SWING - clamp(gain, -3, 3) * (SPEED_SWING / 3), -MAX_SWING, MAX_SWING), dt);
    const lift = this.lift.step(Math.min(MAX_LIFT, Math.abs(rate) * TURN_LIFT), dt);
    if (body.footfall) {
      const jolt = Math.min(1, 0.35 + body.speed * 0.45);
      this.sag.impulse(26 * jolt);
      this.swing.impulse(34 * jolt);
    }
    const sag = this.sag.step(0, dt);
    const free = 1 - this.slashWeight;
    const w = smooth(this.weight);
    this.lean(w * free, sag);
    if (this.slashWeight > 0) UPPER.forEach((j, i) => this.bones[j].quaternion.slerp(this.upper[i]!, this.slashWeight * w));

    ARM.forEach((j, i) => {
      const q = this.out[i]!.copy(this.arm[i]!);
      if (j === 'shoulder_L') q.premultiply(this.turn(0, 0, sag * 0.5 * free));
      else if (j === 'upperArm_L') q.premultiply(this.turn(swing * free, 0, -lift * free));
      else if (j === 'foreArm_L') q.multiply(this.turn((Math.abs(swing) * 0.25 - sag) * free, 0, 0));
      q.slerpQuaternions(this.bones[j].quaternion, q.clone(), w);
    });
    this.keep();
    const jaw = this.def.jaw;
    if (!jaw) return;
    // Quick to open, slower to fall shut. Over the body's own: her voice still moves it. Negative X opens it.
    const want = this.slashStep < 0 ? 0 : (GAPE[this.slashStep] ?? 0);
    this.gape += (want - this.gape) * (1 - Math.exp(-dt * (want > this.gape ? 16 : 7)));
    this.bones.jaw.quaternion.multiply(this.turn(-THREE.MathUtils.lerp(jaw.hang, jaw.gape, this.gape) * w, 0, 0));
  }

  /** Put the arm back as `apply` left it, after the solvers for human hands. */
  keep(): void {
    if (this.weight <= 0) return;
    ARM.forEach((j, i) => this.bones[j].quaternion.copy(this.out[i]!));
  }

  /** The arm's pose this frame: the stance, the held pose, or the slash at its time. */
  private poseArm(dt: number): void {
    if (this.held) {
      const k = 1 - Math.exp(-dt * 8);
      ARM.forEach((j, i) => this.arm[i]!.slerp(this.held!.joints[JOINT_INDEX[j]]!, k));
      UPPER.forEach((j, i) => this.upper[i]!.slerp(this.held!.joints[JOINT_INDEX[j]]!, k));
      this.slashWeight += (1 - this.slashWeight) * k;
      return;
    }
    const stance = this.poses.get(this.def.stance);
    if (this.slashStep < 0) {
      const k = 1 - Math.exp(-dt * 8);
      ARM.forEach((j, i) => this.arm[i]!.slerp(stance.joints[JOINT_INDEX[j]]!, k));
      this.slashWeight = this.slashWeight < 1e-3 ? 0 : this.slashWeight * (1 - k);
      return;
    }
    const steps = this.poses.sequence(this.def.slash);
    this.slashTime += dt;
    let at = steps[this.slashStep];
    while (at && this.slashTime > at.blend + at.hold) {
      this.slashTime -= at.blend + at.hold;
      this.arm.forEach((q, i) => q.copy(this.poses.get(at!.pose).joints[JOINT_INDEX[ARM[i]!]]!));
      this.upper.forEach((q, i) => q.copy(this.poses.get(at!.pose).joints[JOINT_INDEX[UPPER[i]!]]!));
      this.mark();
      at = steps[++this.slashStep];
    }
    const last = at === undefined;
    const to = last ? stance : this.poses.get(at!.pose);
    const t = Math.min(1, this.slashTime / (last ? SETTLE : at!.blend));
    // The strike falls: it starts as the wind-up's hold lets go and is at its fastest as it lands.
    const k = this.slashStep === 1 ? t * t * (2 - t) : smooth(t);
    ARM.forEach((j, i) => this.arm[i]!.slerpQuaternions(this.from[i]!, to.joints[JOINT_INDEX[j]]!, k));
    if (last) this.slashWeight = 1 - k;
    else {
      // The first pose comes in whole, from wherever the body is.
      if (this.slashStep === 0) UPPER.forEach((j, i) => this.upper[i]!.copy(to.joints[JOINT_INDEX[j]]!));
      else UPPER.forEach((j, i) => this.upper[i]!.slerpQuaternions(this.upperFrom[i]!, to.joints[JOINT_INDEX[j]]!, k));
      this.slashWeight = this.slashStep === 0 ? Math.max(this.slashWeight, k) : 1;
    }
    if (last && t >= 1) {
      this.slashStep = -1;
      this.slashWeight = 0;
    }
  }

  private lean(w: number, sag: number): void {
    const stance = this.poses.get(this.def.stance);
    for (const j of LEAN) {
      this.q.identity().slerp(stance.joints[JOINT_INDEX[j]]!, w);
      // The free arm swings about its own shoulder: it is moved out first, then swung.
      if (j === 'upperArm_R') this.bones[j].quaternion.premultiply(this.q);
      else this.bones[j].quaternion.multiply(this.q);
    }
    this.bones.spine.quaternion.multiply(this.turn(0, 0, sag * 0.12 * w));
  }

  private turn(x: number, y: number, z: number): THREE.Quaternion {
    return this.q.setFromEuler(this.e.set(x * D2R, y * D2R, z * D2R));
  }
}
