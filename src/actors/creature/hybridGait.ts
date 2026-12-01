import * as THREE from 'three';
import type { LimbKind } from './gait.ts';
import type { LimbSide } from './limbIk.ts';
import type { CreatureRig } from './rig.ts';
import type { SequencePlayer } from './sequences.ts';

/**
 * Hybrid predator locomotion for `CreatureRig` (openspec rig-stalker D5, spec `creature-motion`).
 * Supports four predator states on one root:
 *   - `prowl`: slow bipedal stalk (hands free, feet planted on distance-driven phase);
 *   - `coil`: hard brake on hearing a sound, torso drops low, head locks on sound target, right hand slams onto floor;
 *   - `bound`: fast asymmetric tripod/quadruped surge (3.5-4.5 m/s) planting hind legs + oversized right hand with a real
 *     airborne flight phase, curvature banking, and touchdown reporting;
 *   - `sweep`: stationary frantic dual-claw sweep over planted feet (`frantic_sweep` sequence).
 * Call `update(dt)` before `rig.update(dt)` each frame.
 */

export type HybridMode = 'standing' | 'prowl' | 'coil' | 'bound' | 'sweep' | 'settling';

/** Non-footfall audio/acting cues emitted by `HybridGait` (openspec stalker-audio D3). */
export type StalkerCue = 'coil' | 'bound' | 'sweep' | 'armSwing';

export interface HybridGaitParams {
  prowlStride: number;
  prowlDuty: number;
  prowlLift: number;
  prowlBob: number;
  prowlRollDeg: number;
  boundStride: number;
  boundDuty: number;
  boundFootLift: number;
  boundHandLift: number;
  boundBob: number;
  boundMaxBankDeg: number;
  /** Local offset (root frame) where `arm.R` braces on the floor during `coil`. */
  coilHandLocal: [number, number, number];
  /** Local offset (root frame) where `arm.R` plants at mid-stance during `bound`. */
  boundHandLocal: [number, number, number];
  settleThreshold: number;
}

export const DEFAULT_HYBRID_GAIT: HybridGaitParams = {
  prowlStride: 1.15,
  prowlDuty: 0.62,
  prowlLift: 0.18,
  prowlBob: 0.034,
  prowlRollDeg: 3.5,
  boundStride: 1.7,
  boundDuty: 0.34,
  boundFootLift: 0.34,
  boundHandLift: 0.36,
  boundBob: 0.05,
  boundMaxBankDeg: 18,
  coilHandLocal: [-0.34, 0.015, 0.51],
  boundHandLocal: [-0.30, 0.015, 0.61],
  settleThreshold: 0.16,
};

interface LimbState {
  side: LimbSide;
  kind: LimbKind;
  home: THREE.Vector3;
  planted: THREE.Vector3;
  swinging: boolean;
  liftFrom: THREE.Vector3;
  landAt: THREE.Vector3;
  swingT: number;
  inStance: boolean;
  active: boolean;
}

const PROWL_OFFSETS: Record<'leg.L' | 'leg.R', number> = { 'leg.L': 0, 'leg.R': 0.5 };
/** Asymmetric rotary gallop offsets: with duty 0.34, [0.52..0.56) and [0.90..1.0) are pure airborne flight phases. */
const BOUND_OFFSETS: Record<'leg.L' | 'leg.R' | 'arm.R', number> = { 'leg.L': 0.0, 'leg.R': 0.18, 'arm.R': 0.56 };

const D2R = Math.PI / 180;
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _qYaw = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export class HybridGait {
  readonly params: HybridGaitParams;
  /** Called once per limb landing at its world touchdown point. */
  onTouchdown: ((side: LimbSide, point: THREE.Vector3, kind: LimbKind) => void) | null = null;
  /** Called on mode/action cues (`coil`, `bound`, `sweep`, and `armSwing` during `frantic_sweep`). */
  onCue: ((cue: StalkerCue, point: THREE.Vector3) => void) | null = null;

  private readonly rig: CreatureRig;
  private readonly root: THREE.Object3D;
  private readonly standPose: string | null;
  private readonly limbs: Record<'leg.L' | 'leg.R' | 'arm.R', LimbState>;

  private _mode: HybridMode = 'standing';
  private _speed = 0;
  private targetSpeed = 0;
  private _bankAngle = 0;
  private _inFlight = false;

  private path: THREE.Vector3[] = [];
  private lengths: number[] = [];
  private total = 0;
  private s = 0;
  private phase = 0;
  private yaw = 0;
  private ground = 0;
  private armRWeight = 0;
  private coilHandLanded = false;
  private coilT = 0;
  private settleQueue: LimbState[] = [];
  private sweepActs: SequencePlayer | null = null;
  private sweepT = 0;
  private sweepSwingsFired = 0;

  /**
   * Build on a creature already posed in its standing pose (`standPose`, e.g. `standing_prowl`), with no limb targets set,
   * so standing foot homes are measured cleanly on the floor.
   */
  constructor(rig: CreatureRig, root: THREE.Object3D, params: Partial<HybridGaitParams> = {}) {
    this.rig = rig;
    this.root = root;
    this.root.rotation.order = 'YXZ';
    this.params = { ...DEFAULT_HYBRID_GAIT, ...params };
    this.standPose = rig.def.standPose ?? rig.def.heightPose ?? null;
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    this.ground = root.position.y;
    this.yaw = root.rotation.y;

    const makeFoot = (side: 'leg.L' | 'leg.R'): LimbState => {
      const world = rig.limb(side).contactPoint(new THREE.Vector3());
      const home = world.clone().applyMatrix4(inv);
      home.y = 0;
      return {
        side,
        kind: 'foot',
        home,
        planted: world.clone().setY(this.ground),
        swinging: false,
        liftFrom: world.clone(),
        landAt: world.clone(),
        swingT: 1,
        inStance: true,
        active: true,
      };
    };

    const handHome = new THREE.Vector3(...this.params.boundHandLocal);
    const handWorld = handHome.clone().applyMatrix4(root.matrixWorld);
    this.limbs = {
      'leg.L': makeFoot('leg.L'),
      'leg.R': makeFoot('leg.R'),
      'arm.R': {
        side: 'arm.R',
        kind: 'hand',
        home: handHome,
        planted: handWorld.clone(),
        swinging: false,
        liftFrom: handWorld.clone(),
        landAt: handWorld.clone(),
        swingT: 1,
        inStance: false,
        active: false,
      },
    };

    // Start grounded with hands free.
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbWeight('arm.R', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.rig.setLimbTarget('arm.R', null);
    this.plantFeetAtHomes();
  }

  get mode(): HybridMode {
    return this._mode;
  }

  get active(): boolean {
    return this._mode !== 'standing';
  }

  get speed(): number {
    return this._speed;
  }

  get inFlight(): boolean {
    return this._inFlight;
  }

  get bankAngle(): number {
    return this._bankAngle;
  }

  /** True while `side` is currently planted in stance (not swinging). */
  isPlanted(side: LimbSide): boolean {
    if (side === 'arm.L') return false;
    const l = this.limbs[side];
    return l.active && l.inStance && !l.swinging;
  }

  /** Place the creature on the floor at `point` facing `yaw` (radians, 0 faces +Z) in standing prowl. */
  placeAt(point: THREE.Vector3, yaw: number): void {
    this.ground = point.y;
    this.yaw = yaw;
    this._speed = 0;
    this.targetSpeed = 0;
    this._bankAngle = 0;
    this._inFlight = false;
    this._mode = 'standing';
    this.sweepActs = null;
    this.settleQueue = [];
    this.armRWeight = 0;
    this.root.position.set(point.x, point.y, point.z);
    this.root.rotation.set(0, yaw, 0, 'YXZ');
    this.root.updateMatrixWorld(true);
    this.rig.setPose(this.standPose, 0);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbWeight('arm.R', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.rig.setLimbTarget('arm.R', null);
    this.plantFeetAtHomes();
    this.rig.resetSprings();
  }

  /** Walk a polyline path in a slow, hunched bipedal prowl (hands free). */
  prowl(points: readonly THREE.Vector3[], speed = 0.9): void {
    if (!this.loadPath(points)) return;
    this._mode = 'prowl';
    this.phase = this.params.prowlDuty * 0.5;
    this.targetSpeed = Math.max(0.2, speed);
    this.sweepActs = null;
    this.settleQueue = [];
    this._inFlight = false;
    this.limbs['leg.L'].active = true;
    this.limbs['leg.R'].active = true;
    this.limbs['arm.R'].active = false;
    this.limbs['arm.R'].swinging = false;
    this.limbs['arm.R'].inStance = false;
    this.rig.setPose(this.standPose, 0.25);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.rig.setLimbTarget('arm.R', null);
    this.syncStanceFlags(this.params.prowlDuty, PROWL_OFFSETS);
  }

  /** Hard brake from any motion into a low crouched coil, bracing the oversized right hand on the floor. */
  coil(soundTarget: THREE.Vector3 | null = null): void {
    this._mode = 'coil';
    this.targetSpeed = 0;
    this.sweepActs = null;
    this.settleQueue = [];
    this._inFlight = false;
    this.coilT = 0;
    this.coilHandLanded = false;
    this.rig.setPose('crouched_coil', 0.18);
    this.rig.setLookWeight(1);
    if (soundTarget) this.rig.setLookTarget(soundTarget);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    // Lock feet on the floor where they currently sit (finish any tiny swing quickly in update).
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      if (!l.swinging) {
        l.planted.y = this.ground;
        this.rig.setLimbTarget(side, l.planted);
      }
    }
    this.onCue?.('coil', this.cuePosition());
  }

  /** Launch an explosive asymmetric tripod/quadruped bound along a polyline path (3.5-4.5 m/s). */
  bound(points: readonly THREE.Vector3[], speed = 4.0): void {
    if (!this.loadPath(points)) return;
    this._mode = 'bound';
    this.phase = 0.92;
    this.targetSpeed = Math.max(2.0, speed);
    this.sweepActs = null;
    this.settleQueue = [];
    this.rig.setPose('bound_reach', 0.16);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.limbs['leg.L'].active = true;
    this.limbs['leg.R'].active = true;
    this.limbs['arm.R'].active = true;
    this.limbs['arm.R'].home.set(...this.params.boundHandLocal);
    // Seed arm.R world point at its current hand position if it wasn't already braced on the floor.
    if (this.armRWeight < 0.5) {
      const handNow = this.rig.limb('arm.R').contactPoint(new THREE.Vector3());
      this.limbs['arm.R'].planted.copy(handNow);
      this.limbs['arm.R'].liftFrom.copy(handNow);
      this.limbs['arm.R'].landAt.copy(this.homeWorldAt(this.limbs['arm.R'], this.s + this.params.boundStride * 0.4));
    }
    this.syncStanceFlags(this.params.boundDuty, BOUND_OFFSETS);
    this.onCue?.('bound', this.cuePosition());
  }

  /** Rear up over planted feet and play the frantic dual-claw sweep sequence. */
  sweep(acts: SequencePlayer): void {
    this._mode = 'sweep';
    this._speed = 0;
    this.targetSpeed = 0;
    this._bankAngle = 0;
    this._inFlight = false;
    this.settleQueue = [];
    this.armRWeight = 0;
    this.sweepActs = acts;
    this.sweepT = 0;
    this.sweepSwingsFired = 0;
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbWeight('arm.R', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.rig.setLimbTarget('arm.R', null);
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      l.swinging = false;
      l.planted.y = this.ground;
      this.rig.setLimbTarget(side, l.planted);
    }
    this.root.position.y = this.ground;
    this.root.rotation.set(0, this.yaw, 0, 'YXZ');
    acts.play('frantic_sweep');
    this.onCue?.('sweep', this.cuePosition());
  }

  /** Stop gait and release all limb IK targets (for manual sandbox posing/dragging). */
  stop(): void {
    this._mode = 'standing';
    this._speed = 0;
    this.targetSpeed = 0;
    this._bankAngle = 0;
    this._inFlight = false;
    this.sweepActs = null;
    this.settleQueue = [];
    this.armRWeight = 0;
    this.root.position.y = this.ground;
    this.root.rotation.set(0, this.yaw, 0, 'YXZ');
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbWeight('arm.R', 0);
    for (const side of ['arm.L', 'arm.R', 'leg.L', 'leg.R'] as const) this.rig.setLimbTarget(side, null);
  }

  update(dt: number): void {
    const h = Math.max(0, dt);
    if (this._mode === 'standing') return;

    if (this._mode === 'sweep') {
      this.sweepT += h;
      // Fire armSwing cues at the two peak dual-claw slashes of `frantic_sweep` (0.16 s and 0.56 s).
      if (this.sweepSwingsFired === 0 && this.sweepT >= 0.16) {
        this.sweepSwingsFired = 1;
        this.onCue?.('armSwing', this.cuePosition());
      } else if (this.sweepSwingsFired === 1 && this.sweepT >= 0.56) {
        this.sweepSwingsFired = 2;
        this.onCue?.('armSwing', this.cuePosition());
      }
      this.root.position.y = this.ground;
      this.root.rotation.set(0, this.yaw, 0, 'YXZ');
      for (const side of ['leg.L', 'leg.R'] as const) this.rig.setLimbTarget(side, this.limbs[side].planted);
      if (this.sweepActs && this.sweepActs.finished) {
        this.sweepActs = null;
        this._mode = 'standing';
      }
      return;
    }

    if (this._mode === 'coil') {
      this.updateCoil(h);
      return;
    }

    if (this._mode === 'settling') {
      this.updateSettling(h);
      return;
    }

    this.updateLocomotion(h);
  }

  private updateCoil(dt: number): void {
    this.coilT += dt;
    // Hard brake: speed drops to 0 within 0.15 s.
    const prevSpeed = this._speed;
    this._speed = Math.max(0, this._speed - 36 * dt);
    if (prevSpeed > 1e-4 && dt > 0) {
      const ds = Math.min(this.total - this.s, ((prevSpeed + this._speed) * 0.5) * dt);
      if (this.total > 0 && ds > 0) {
        this.s += ds;
        const pos = this.samplePos(this.s, _v);
        this.root.position.x = pos.x;
        this.root.position.z = pos.z;
      }
    }
    this._bankAngle *= Math.exp(-12 * dt);
    this.root.position.y = this.ground;
    this.root.rotation.set(0, this.yaw, this._bankAngle, 'YXZ');
    this.root.updateMatrixWorld(true);

    // Finish any foot swing in flight quickly so both feet lock flat on the floor.
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      if (l.swinging) {
        l.swingT = Math.min(1, l.swingT + dt * 6);
        const cur = this.swingPoint(l, l.swingT, this.params.prowlLift);
        if (l.swingT >= 1) {
          l.swinging = false;
          l.planted.copy(l.landAt).setY(this.ground);
          this.rig.setLimbTarget(side, l.planted);
          this.onTouchdown?.(side, l.planted.clone(), 'foot');
        } else {
          this.rig.setLimbTarget(side, cur);
        }
      } else {
        this.rig.setLimbTarget(side, l.planted);
      }
    }

    // Plant the oversized right hand on the floor ahead of the right shoulder.
    const handWorld = _v2.set(...this.params.coilHandLocal);
    _qYaw.setFromAxisAngle(UP, this.yaw);
    handWorld.applyQuaternion(_qYaw).add(this.root.position);
    handWorld.y = this.ground + this.params.coilHandLocal[1];
    this.limbs['arm.R'].planted.copy(handWorld);
    this.armRWeight = Math.min(1, this.armRWeight + dt / 0.16);
    this.rig.setLimbWeight('arm.R', this.armRWeight);
    this.rig.setLimbTarget('arm.R', this.limbs['arm.R'].planted);
    if (!this.coilHandLanded && this.armRWeight >= 0.9) {
      this.coilHandLanded = true;
      this.onTouchdown?.('arm.R', this.limbs['arm.R'].planted.clone(), 'hand');
    }
  }

  private updateLocomotion(dt: number): void {
    const isBound = this._mode === 'bound';
    const stride = isBound ? this.params.boundStride : this.params.prowlStride;
    const duty = isBound ? this.params.boundDuty : this.params.prowlDuty;
    const ease = isBound ? 0.18 : 0.35;
    const turnRate = isBound ? 10 : 6;

    const remaining = Math.max(0, this.total - this.s);
    const brakeDist = isBound ? 0.45 : 0.25;
    const want = remaining < brakeDist ? Math.max(0.4, this.targetSpeed * (remaining / brakeDist)) : this.targetSpeed;
    const step = dt > 0 ? Math.min(1, dt / ease) : 1;
    this._speed += (want - this._speed) * step;

    const ds = Math.min(remaining, this._speed * dt);
    this.s += ds;
    this.phase = (this.phase + ds / stride) % 1;

    const pos = this.samplePos(this.s, _v);
    const tangent = this.sampleTangent(this.s, _v2);
    const wantYaw = Math.atan2(tangent.x, tangent.z);
    const dYaw = wrapAngle(wantYaw - this.yaw);
    const maxTurn = turnRate * dt;
    const appliedYaw = dt > 0 ? THREE.MathUtils.clamp(dYaw, -maxTurn, maxTurn) : dYaw;
    this.yaw = wrapAngle(this.yaw + appliedYaw);

    // Inward corner banking during fast bounds.
    const yawRate = dt > 1e-5 ? appliedYaw / dt : 0;
    const maxBank = this.params.boundMaxBankDeg * D2R;
    const wantBank = isBound ? THREE.MathUtils.clamp(-yawRate * 0.16, -maxBank, maxBank) : 0;
    this._bankAngle += (wantBank - this._bankAngle) * (dt > 0 ? Math.min(1, dt * 10) : 1);

    // Body bob and subtle stride roll/pitch (prowl drops slightly to bend the knees into a predatory crouch).
    const bob = isBound
      ? Math.max(0, Math.sin((this.phase - 0.76) * Math.PI * 2)) * this.params.boundBob
      : -0.11 + Math.abs(Math.sin(this.phase * Math.PI * 2)) * this.params.prowlBob;
    const strideRoll = isBound ? 0 : Math.sin(this.phase * Math.PI * 2) * this.params.prowlRollDeg * D2R;
    const boundPitch = isBound ? Math.sin(this.phase * Math.PI * 2) * 0.08 : 0;

    this.root.position.set(pos.x, this.ground + bob, pos.z);
    this.root.rotation.set(boundPitch, this.yaw, this._bankAngle + strideRoll, 'YXZ');
    this.root.updateMatrixWorld(true);

    if (isBound) {
      this.armRWeight = Math.min(1, this.armRWeight + dt / 0.12);
      this.rig.setLimbWeight('arm.R', this.armRWeight);
    } else {
      this.armRWeight = Math.max(0, this.armRWeight - dt / 0.2);
      this.rig.setLimbWeight('arm.R', this.armRWeight);
      if (this.armRWeight <= 0) this.rig.setLimbTarget('arm.R', null);
    }

    const activeList: Array<['leg.L' | 'leg.R' | 'arm.R', number]> = isBound
      ? [
          ['leg.L', BOUND_OFFSETS['leg.L']],
          ['leg.R', BOUND_OFFSETS['leg.R']],
          ['arm.R', BOUND_OFFSETS['arm.R']],
        ]
      : [
          ['leg.L', PROWL_OFFSETS['leg.L']],
          ['leg.R', PROWL_OFFSETS['leg.R']],
        ];

    let anyPlanted = false;
    for (const [side, offset] of activeList) {
      const l = this.limbs[side];
      const localP = (this.phase - offset + 1) % 1;
      const shouldStance = localP < duty;
      const lift = l.kind === 'hand' ? this.params.boundHandLift : isBound ? this.params.boundFootLift : this.params.prowlLift;

      if (shouldStance) {
        if (!l.inStance) {
          l.inStance = true;
          l.swinging = false;
          l.planted.copy(l.landAt);
          l.planted.y = this.ground + (l.kind === 'hand' ? this.params.boundHandLocal[1] : 0);
          this.onTouchdown?.(side, l.planted.clone(), l.kind);
        }
        this.rig.setLimbTarget(side, l.planted);
        anyPlanted = true;
      } else {
        if (l.inStance || !l.swinging) {
          l.inStance = false;
          l.swinging = true;
          l.liftFrom.copy(l.planted);
          const ahead = Math.min(Math.max(0, this.total - this.s), stride * (1 - duty * 0.5));
          l.landAt.copy(this.homeWorldAt(l, this.s + ahead));
        }
        const u = THREE.MathUtils.clamp((localP - duty) / (1 - duty), 0, 1);
        l.swingT = u;
        this.rig.setLimbTarget(side, this.swingPoint(l, u, lift));
      }
    }

    this._inFlight = isBound && !anyPlanted;

    if (this.s >= this.total - 1e-4) {
      this._mode = 'settling';
      this._speed = 0;
      this._inFlight = false;
      this.rig.setPose(this.standPose, 0.25);
      this.settleQueue = [];
    }
  }

  private updateSettling(dt: number): void {
    this._bankAngle *= Math.exp(-10 * dt);
    this.armRWeight = Math.max(0, this.armRWeight - dt / 0.2);
    this.rig.setLimbWeight('arm.R', this.armRWeight);
    if (this.armRWeight <= 0) this.rig.setLimbTarget('arm.R', null);
    this.root.position.y += (this.ground - this.root.position.y) * Math.min(1, dt * 10);
    this.root.rotation.set(0, this.yaw, this._bankAngle, 'YXZ');
    this.root.updateMatrixWorld(true);

    // 1. Finish any foot swings still in flight.
    let inFlight = false;
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      if (!l.swinging) {
        this.rig.setLimbTarget(side, l.planted);
        continue;
      }
      inFlight = true;
      l.swingT = Math.min(1, l.swingT + dt * 4.5);
      if (l.swingT >= 1) {
        l.swinging = false;
        l.inStance = true;
        l.planted.copy(l.landAt).setY(this.ground);
        this.rig.setLimbTarget(side, l.planted);
        this.onTouchdown?.(side, l.planted.clone(), 'foot');
      } else {
        this.rig.setLimbTarget(side, this.swingPoint(l, l.swingT, this.params.prowlLift));
      }
    }
    if (inFlight) return;

    // 2. Take one settling step for any foot left far from its standing home.
    if (this.settleQueue.length === 0) {
      for (const side of ['leg.L', 'leg.R'] as const) {
        const l = this.limbs[side];
        const home = this.homeWorldNow(l);
        if (l.planted.distanceTo(home) > this.params.settleThreshold) {
          l.liftFrom.copy(l.planted);
          l.landAt.copy(home);
          l.swingT = 0;
          l.swinging = true;
          this.settleQueue.push(l);
          break;
        }
      }
    }
    if (this.settleQueue.length > 0) {
      const l = this.settleQueue[0]!;
      l.swingT = Math.min(1, l.swingT + dt * 4.5);
      if (l.swingT >= 1) {
        l.swinging = false;
        l.planted.copy(l.landAt).setY(this.ground);
        this.rig.setLimbTarget(l.side, l.planted);
        this.onTouchdown?.(l.side, l.planted.clone(), 'foot');
        this.settleQueue.shift();
      } else {
        this.rig.setLimbTarget(l.side, this.swingPoint(l, l.swingT, this.params.prowlLift * 0.75));
      }
      return;
    }

    if (this.armRWeight <= 0.01 && Math.abs(this._bankAngle) < 0.005) {
      this.root.position.y = this.ground;
      this.root.rotation.set(0, this.yaw, 0, 'YXZ');
      this._bankAngle = 0;
      this.armRWeight = 0;
      this.rig.setLimbWeight('arm.R', 0);
      this.rig.setLimbTarget('arm.R', null);
      this._mode = 'standing';
    }
  }

  private cuePosition(): THREE.Vector3 {
    return this.rig.aimPoint(new THREE.Vector3());
  }

  private plantFeetAtHomes(): void {
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      const home = this.homeWorldNow(l);
      l.planted.copy(home);
      l.liftFrom.copy(home);
      l.landAt.copy(home);
      l.swinging = false;
      l.inStance = true;
      this.rig.setLimbTarget(side, l.planted);
    }
  }

  private homeWorldNow(l: LimbState): THREE.Vector3 {
    _qYaw.setFromAxisAngle(UP, this.yaw);
    const out = l.home.clone().applyQuaternion(_qYaw).add(this.root.position);
    out.y = this.ground + (l.kind === 'hand' ? l.home.y : 0);
    return out;
  }

  private homeWorldAt(l: LimbState, distAlongPath: number): THREE.Vector3 {
    const p = this.samplePos(distAlongPath, new THREE.Vector3());
    const t = this.sampleTangent(distAlongPath, new THREE.Vector3());
    const y = Math.atan2(t.x, t.z);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, y);
    const out = l.home.clone().applyQuaternion(q).add(p);
    out.y = this.ground + (l.kind === 'hand' ? l.home.y : 0);
    return out;
  }

  private swingPoint(l: LimbState, u: number, lift: number): THREE.Vector3 {
    const out = new THREE.Vector3().lerpVectors(l.liftFrom, l.landAt, u);
    out.y += Math.sin(Math.PI * u) * lift;
    return out;
  }

  private syncStanceFlags(duty: number, offsets: Partial<Record<'leg.L' | 'leg.R' | 'arm.R', number>>): void {
    const stride = this._mode === 'bound' ? this.params.boundStride : this.params.prowlStride;
    for (const [side, offset] of Object.entries(offsets) as Array<['leg.L' | 'leg.R' | 'arm.R', number]>) {
      const l = this.limbs[side];
      const localP = (this.phase - offset + 1) % 1;
      l.inStance = localP < duty;
      l.swinging = !l.inStance;
      if (l.swinging) {
        l.liftFrom.copy(l.planted);
        const remSwing = 1 - localP;
        const ahead = Math.min(Math.max(0, this.total - this.s), stride * (remSwing + duty * 0.5));
        l.landAt.copy(this.homeWorldAt(l, this.s + ahead));
      }
    }
  }

  private loadPath(points: readonly THREE.Vector3[]): boolean {
    if (points.length < 2) return false;
    this.path = points.map((p) => p.clone());
    this.lengths = [0];
    let acc = 0;
    for (let i = 1; i < this.path.length; i++) {
      acc += this.path[i]!.distanceTo(this.path[i - 1]!);
      this.lengths.push(acc);
    }
    this.total = acc;
    if (this.total < 1e-4) return false;
    this.s = 0;
    this.ground = this.path[0]!.y;
    const t = this.sampleTangent(0, _v2);
    this.yaw = Math.atan2(t.x, t.z);
    this.root.position.set(this.path[0]!.x, this.ground, this.path[0]!.z);
    this.root.rotation.set(0, this.yaw, 0, 'YXZ');
    this.root.updateMatrixWorld(true);
    return true;
  }

  private samplePos(dist: number, out: THREE.Vector3): THREE.Vector3 {
    const d = THREE.MathUtils.clamp(dist, 0, this.total);
    for (let i = 1; i < this.lengths.length; i++) {
      if (d <= this.lengths[i]! || i === this.lengths.length - 1) {
        const a = this.lengths[i - 1]!;
        const b = this.lengths[i]!;
        const t = b > a ? (d - a) / (b - a) : 0;
        return out.lerpVectors(this.path[i - 1]!, this.path[i]!, t);
      }
    }
    return out.copy(this.path[0]!);
  }

  private sampleTangent(dist: number, out: THREE.Vector3): THREE.Vector3 {
    const eps = 0.05;
    const a = this.samplePos(Math.max(0, dist - eps), new THREE.Vector3());
    const b = this.samplePos(Math.min(this.total, dist + eps), new THREE.Vector3());
    out.subVectors(b, a);
    out.y = 0;
    if (out.lengthSq() < 1e-8) out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    else out.normalize();
    return out;
  }
}
