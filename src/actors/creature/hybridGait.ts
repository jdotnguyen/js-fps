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
 *   - `sweep`: stationary frantic dual-claw sweep over planted feet (`frantic_sweep` sequence);
 *   - `search`: short prowl legs around a noise point with a head-down probe at each stop (stalker-motion-and-kills D1);
 *   - `charge`: an upright bipedal sprint (3.5-5 m/s) on the bound's engine, arms pumping (stalker-motion-and-kills D3);
 *   - `move`: a scripted move, the root carried along timed 3D marks while a sequence plays and hands or feet hold contact
 *     points (D2). `lunge(point)` and `shoulderCharge(target)` are moves.
 * Standing is a living stand: breathing, head drift and slow listening turns as a rig motion layer (stalker-motion-and-kills
 * D1). `snap(point)` turns the head to a sound over any mode (D4).
 * Call `update(dt)` before `rig.update(dt)` each frame, and `postUpdate()` after it (blow reports read the posed body).
 */

export type HybridMode = 'standing' | 'prowl' | 'coil' | 'bound' | 'sweep' | 'settling' | 'search' | 'charge' | 'move';

/** Non-footfall audio/acting cues emitted by `HybridGait` (openspec stalker-audio D3, stalker-motion-and-kills). */
export type StalkerCue = 'coil' | 'bound' | 'sweep' | 'armSwing' | 'snap' | 'search' | 'charge' | 'lunge' | 'strike';

/**
 * A blow a move reports: a lunge's strike landing (the striking hand), a shoulder-charge's impact (the lead shoulder), or
 * a flail's first claw reaching its point (the right claw; stalker-weight-and-clearance D5).
 */
export type BlowKind = 'strike' | 'impact' | 'flail';

/** An arm a move swings: the claw that sweeps (D5). */
export type SwingArm = 'arm.L' | 'arm.R';

/** A hand or foot held at a world point during a move: a fixed point, or a followed one read every frame. */
export interface MoveContact {
  limb: LimbSide;
  at: THREE.Vector3 | (() => THREE.Vector3);
  /** Seconds the limb takes to reach the point from where it is (default 0.2). */
  blend?: number;
}

/** One timed mark of a scripted move (D2). */
export interface MoveMark {
  /** Seconds after the move starts. */
  t: number;
  /** Where the root is at `t` (the floor under the creature, as for `placeAt`). */
  pos: THREE.Vector3 | readonly [number, number, number];
  /** Facing at `t` (radians, 0 faces +Z); left out, the previous mark's facing. */
  yaw?: number;
  /** A sequence to start at `t`. */
  sequence?: string;
  /** The hands and feet held from `t` on, replacing the earlier set (an empty list releases them all); left out, unchanged. */
  contacts?: readonly MoveContact[];
  /** A blow to report at `t` (`onBlow`, and the `strike` cue for a strike). */
  report?: BlowKind;
  /** A claw sweeping through mid-arc at `t`: reported as an `armSwing` cue at the claw and to `onSwing` (D5). */
  swing?: SwingArm;
}

export interface MoveOptions {
  /** Plays the marks' sequences; defaults to the gait's `acts`. */
  acts?: SequencePlayer | null;
  /** Hold the last mark (root, pose and contacts) when the move ends instead of settling into a stand. */
  hold?: boolean;
  /** The pose it settles in when the move ends (a kill's held pose); left out, the stand pose. */
  endPose?: string;
}

export interface ShoulderChargeOptions {
  /** Approach speed (m/s). */
  speed?: number;
}

/** How a walk, bound or charge takes the facing of a new path (stalker-weight-and-clearance D4). */
export interface PathOptions {
  /**
   * Face along the path at once instead of swinging round to it at the gait's turn rate, slowed while it faces away.
   * Scripted runs whose timing is fixed (a kill's approach) use it.
   */
  snapFacing?: boolean;
  /**
   * Climb with the path (ep03-stairwell-overhaul D5, a stairwell chase): the root rides the path's own height instead of
   * the floor it started on, and each foot lands at its landing spot on `floorAt` (the real treads), or, given `true`,
   * on the path's height there.
   */
  followFloor?: boolean | FloorAt;
}

/** The floor height (m) under `x, z` nearest `nearY` (a step's tread), or null where there is none. */
export type FloorAt = (x: number, z: number, nearY: number) => number | null;

/** Options for `HybridGait.search`. */
export interface SearchOptions {
  /** Prowl speed of each search leg (m/s). */
  speed?: number;
  /** Whether the creature may walk straight from `from` to `to` (a navigation check); every leg is allowed when absent. */
  canReach?: (from: THREE.Vector3, to: THREE.Vector3) => boolean;
}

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
  /** Upright charge (D3): stride per full cycle (m), stance share, foot lift (m) and flight bob (m). */
  chargeStride: number;
  chargeDuty: number;
  chargeFootLift: number;
  chargeBob: number;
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
  chargeStride: 2.2,
  chargeDuty: 0.32,
  chargeFootLift: 0.3,
  chargeBob: 0.05,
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
/** Upright charge: a bipedal run on the bound's engine; with duty under 0.5 each step ends in a flight phase. */
const CHARGE_OFFSETS: Record<'leg.L' | 'leg.R', number> = { 'leg.L': 0, 'leg.R': 0.5 };

type GaitLimb = 'leg.L' | 'leg.R' | 'arm.R';

/** How a travelling mode steps (prowl, bound, charge, or a move's legs). */
interface LocoSpec {
  stride: number;
  duty: number;
  offsets: Partial<Record<GaitLimb, number>>;
  ease: number;
  turnRate: number;
  brake: number;
  bank: boolean;
  footLift: number;
  handLift: number;
}

/** A move faster than this (m/s, over its whole path) steps with the charge's stride. */
const MOVE_RUN_SPEED = 2.2;
/** Samples per second of a move's root path, for stepping. */
const MOVE_SAMPLE_HZ = 60;
/** A held hand lets go over this long (s). */
const CONTACT_RELEASE = 0.2;
/** Arm pump (D3): fade in and out (s). */
const PUMP_FADE = 0.15;
/** Lunge (D2): longest root travel (m) and the time the claw takes to close on the point (s). */
const LUNGE_MAX_TRAVEL = 2.5;
const LUNGE_CLOSE = 0.16;
/**
 * Shoulder-charge: time from the brace starting to the hit pose being reached (the `shoulder_charge` sequence: the brace's
 * blend and hold and the hit's blend, slowed for weight in stalker-weight-and-clearance D4).
 */
const SHOULDER_WINDUP = 0.68;
/**
 * `frantic_sweep`'s two blows (s from its start): mid-way through the forehand out of the wind-up and through the
 * backhand (D4's slower sequence).
 */
const SWEEP_SWINGS: readonly [number, number] = [0.55, 1.0];
/** The coil's blend into `crouched_coil` (s): a heavy body takes its time to sink (D4). */
const COIL_BLEND = 0.29;
/**
 * The flail (D5), in seconds from `rage_flail` starting: when the right claw's forehand reaches out (its contact on the
 * point begins), mid-way through it (the blow), when the claw lets go, and the backhand and second forehand mid-arcs; the
 * sequence's whole length; and the turn onto the point before it starts (s per radian, shortest and longest).
 */
const FLAIL_REACH = 0.4;
const FLAIL_BLOW = 0.54;
const FLAIL_RELEASE = 0.66;
const FLAIL_BACKHAND = 0.94;
const FLAIL_FOREHAND2 = 1.34;
const FLAIL_LENGTH = 2.34;
const FLAIL_TURN: readonly [number, number, number] = [1 / 3.5, 0.15, 0.9];
/** The furthest (m) it steps during that turn to bring the forehand's arc onto the point. */
const FLAIL_STEP = 0.6;
/** How far a claw's sweep runs across the body for each unit it runs forward. */
const SWING_ACROSS = 1.6;

interface HeldContact {
  contact: MoveContact;
  /** Where the limb was when the contact began. */
  from: THREE.Vector3;
  t: number;
  blend: number;
}

interface MovePoint {
  t: number;
  pos: THREE.Vector3;
  yaw: number;
  sequence?: string;
  contacts?: readonly MoveContact[];
  report?: BlowKind;
  swing?: SwingArm;
}

const D2R = Math.PI / 180;
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v2b = new THREE.Vector3();
const _qYaw = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY_Q = new THREE.Quaternion();

/** Living stand (D1): fade in once standing, fade out over 0.2 s when another mode starts. */
const ALIVE_FADE_IN = 0.4;
const ALIVE_FADE_OUT = 0.2;
const BREATH_PERIOD = 3.4;
/** Breathing pitch on each upper spine joint and the counter-pitch on the neck (degrees, about the bones' Z axis). */
const BREATH_SPINE_DEG = 2;
const BREATH_NECK_DEG = -1.2;
/** Slow head drift (degrees of yaw and pitch). */
const DRIFT_DEG = 3;
/** Listening turn toward `listen_cock_l/r`: blend in, hold, blend out (s); a new one starts every 3-6 s. */
const LISTEN_IN = 0.7;
const LISTEN_HOLD = 1.0;
const LISTEN_OUT = 0.7;
const LISTEN_EVERY: [number, number] = [3, 6];
/** Head snap (D4): look blend time, tremble burst amplitude (degrees) and decay time (s). */
const SNAP_BLEND = 0.12;
const SNAP_TREMBLE_DEG = 2.5;
const SNAP_TREMBLE_DECAY = 0.18;
/** Search probe at each stop: head down to the left, to the right, then back up. */
const PROBE_STEPS: ReadonlyArray<{ pose: string | null; blend: number; hold: number }> = [
  { pose: 'sniff_low_l', blend: 0.35, hold: 0.3 },
  { pose: 'sniff_low_r', blend: 0.4, hold: 0.3 },
  { pose: null, blend: 0.35, hold: 0 },
];
/**
 * Headroom crouch (stalker-weight-and-clearance D3). Low headroom is clear height over the floor under its tallest upright
 * bone plus `CROUCH_MARGIN` (the skin reaches about 0.3 m above that bone). Probes run every `CROUCH_PROBE_STEP` m along
 * the path from `CROUCH_BEHIND` m behind the root. It crouches (`CROUCH_POSE`, over `CROUCH_BLEND` s, at no more than
 * `CROUCH_SPEED`) with low headroom within `CROUCH_AT` m ahead, and rises once none is left there or behind. Farther out
 * its speed is capped at `CROUCH_SPEED` plus `CROUCH_SLOW` m/s per metre beyond `CROUCH_AT`, so it brakes into the crouch
 * instead of crawling up to it.
 */
const CROUCH_POSE = 'crouched_coil';
const CROUCH_MARGIN = 0.35;
const CROUCH_BLEND = 0.35;
const CROUCH_SPEED = 0.9;
const CROUCH_PROBE_STEP = 0.25;
const CROUCH_BEHIND = 0.8;
const CROUCH_AT = 1.7;
const CROUCH_SLOW = 2.0;
/** A crouched search probe sniffs this far to each side (rad) at a floor point this far ahead (m). */
const CROUCH_SNIFF_YAW = 1.0;
const CROUCH_SNIFF_REACH = 1.0;
/**
 * Heavy turns (D4): travelling turn rates (rad/s), the shortest look-ahead the body aims along the path (m; it grows to
 * speed ÷ turn rate), the least share of its speed it keeps while facing away from its way, and how far (m) a foot is
 * from the turning axis, so a turn on the spot still steps.
 */
const TURN_PROWL = 2.2;
const TURN_CHARGE = 3.5;
const TURN_BOUND = 4.5;
const AIM_MIN = 0.15;
const MISALIGNED_SPEED = 0.12;
const PIVOT_STEP = 0.35;
/** A full limp through the hurt right leg's stance: how far the body drops (m), tips forward and rolls onto it (rad). */
const LIMP_DROP = 0.09;
const LIMP_PITCH = 0.1;
const LIMP_ROLL = 0.13;
/** Search legs: shortest and longest leg (m) inside the circle. */
const SEARCH_LEG: [number, number] = [0.7, 2.2];

const smooth = (x: number): number => {
  const k = THREE.MathUtils.clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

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
  /** Called once per blow a move reports, at the striking hand or the lead shoulder, after the rig is posed. */
  onBlow: ((kind: BlowKind, point: THREE.Vector3) => void) | null = null;
  /** Called mid-arc on each claw swing of a move, with the claw's world position and the swing's direction (D5). */
  onSwing: ((arm: SwingArm, claw: THREE.Vector3, dir: THREE.Vector3) => void) | null = null;
  /**
   * A hurt right leg, 0 (sound) to 1 (ep03-conservatory-blackout D7): the body drops and tips onto it each time it carries
   * the weight of a walk or a charge. Its speed is the caller's to cut.
   */
  limp = 0;
  /** Plays the sequences a move's marks name (the creature's `SequencePlayer`). */
  acts: SequencePlayer | null = null;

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

  // Living stand layer (D1).
  private readonly aliveSpine: string[];
  private readonly aliveNeck: string | null;
  private readonly aliveHead: string | null;
  /** Per joint, the rotation from the stand pose to `listen_cock_l` / `listen_cock_r` (absent when the rig lacks them). */
  private readonly listenDelta = new Map<string, [THREE.Quaternion, THREE.Quaternion]>();
  private aliveW = 0;
  private aliveT = 0;
  private listenT = -1;
  private listenSide = 0;
  private listenNext = 0;
  private rngState = 7;
  private layered = false;

  // Head snap (D4).
  private snapT = Infinity;
  private readonly snapFrom = new THREE.Vector3();
  private readonly snapTo = new THREE.Vector3();
  private readonly snapLook = new THREE.Vector3();
  private burstT = Infinity;

  // Search (D1, "A predator searches around a noise").
  private searchPhase: 'settle' | 'probe' | 'leg' = 'settle';
  private readonly searchCenter = new THREE.Vector3();
  private searchRadius = 2.5;
  private searchLeft = 0;
  private searchSpeed = 0.7;
  private searchReach: SearchOptions['canReach'] = undefined;
  private probeT = 0;
  private probeStep = -1;
  private _probes = 0;

  // Arm pump while charging (D3): per arm joint, the rotation from `charge_run` to `charge_pump_l` / `charge_pump_r`.
  private readonly pumpDelta = new Map<string, [THREE.Quaternion, THREE.Quaternion]>();
  private pumpW = 0;
  private pumpLayered = false;

  // Scripted move (D2).
  private moveMarks: MovePoint[] = [];
  private moveCurve: THREE.CatmullRomCurve3 | null = null;
  private moveT = 0;
  private moveFired = 0;
  private moveEnd = 0;
  private moveHold = false;
  private moveEndPose: string | null = null;
  private moveActs: SequencePlayer | null = null;
  private moveSpec: LocoSpec | null = null;
  private pathYaw: number[] | null = null;
  private pathY: number[] | null = null;
  /** The current path climbs with its points' heights (`PathOptions.followFloor`). */
  private followHeight = false;
  private floorAt: FloorAt | null = null;
  private readonly held = new Map<LimbSide, HeldContact>();
  /** Weight of each hand's IK while a move holds or releases it. */
  private readonly handW: Record<'arm.L' | 'arm.R', number> = { 'arm.L': 0, 'arm.R': 0 };
  private readonly pendingBlows: BlowKind[] = [];
  private readonly pendingSwings: SwingArm[] = [];
  private readonly leftClawJoint: string | null;
  /** Root-local points measured once from the poses: the striking hand in `strike_r`, the lead shoulder in `shoulder_hit`. */
  private readonly strikeHand = new THREE.Vector3(-0.35, 1.05, 1.1);
  private readonly leadShoulder = new THREE.Vector3(0.31, 1.7, 0.44);
  /** Where the right claw sweeps through in `sweep_r` (root-local), for the flail's aim (D5). */
  private readonly flailClaw = new THREE.Vector3(-0.3, 1.4, 0.8);
  private readonly strikeJoint: string | null;
  private readonly shoulderJoint: string | null;

  /**
   * Clear height (m) above the floor at a point, Infinity where nothing is overhead (D3). With it set, a walk, bound or
   * charge crouches under anything lower than its upright body; scripted moves, the coil and the sweep ignore it.
   */
  headroom: ((x: number, z: number) => number) | null = null;
  /** Some hunters have a two-footed low-ceiling walk separate from their attack coil. */
  clearancePose = CROUCH_POSE;
  private crouched = false;
  /** The current path turns at the gait's rate and slows while facing away (D4); a `snapFacing` path does neither. */
  private heavyTurn = true;
  /** The tallest bone (m above the root) in any upright travelling pose. */
  private readonly uprightTop: number;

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

    // Living stand joints: the spine above the pelvis (which carries the legs), the last neck joint and the head.
    this.aliveSpine = rig.chain('spine').slice(1).map((j) => j.name);
    const neck = rig.chain('neck');
    this.aliveNeck = neck.length ? neck[neck.length - 1]!.name : null;
    this.aliveHead = rig.chain('head')[0]?.name ?? null;
    const poses = new Set(rig.poseNames());
    if (poses.has('listen_cock_l') && poses.has('listen_cock_r')) {
      for (const name of [...this.aliveSpine, ...(this.aliveNeck ? [this.aliveNeck] : []), ...(this.aliveHead ? [this.aliveHead] : [])]) {
        const stand = this.standPose ? rig.poseRotation(this.standPose, name) : new THREE.Quaternion();
        const inv = stand.invert();
        this.listenDelta.set(name, [
          inv.clone().multiply(rig.poseRotation('listen_cock_l', name)),
          inv.clone().multiply(rig.poseRotation('listen_cock_r', name)),
        ]);
      }
    }
    this.listenNext = this.nextListenDelay();

    // Arm pump: the arms' rotation from the charge pose to each pump pose, applied as a layer over `charge_run`.
    if (poses.has('charge_run') && poses.has('charge_pump_l') && poses.has('charge_pump_r')) {
      for (const side of ['arm.L', 'arm.R'] as const) {
        for (const j of rig.chain(side).slice(0, 3)) {
          const inv = rig.poseRotation('charge_run', j.name).invert();
          this.pumpDelta.set(j.name, [
            inv.clone().multiply(rig.poseRotation('charge_pump_l', j.name)),
            inv.clone().multiply(rig.poseRotation('charge_pump_r', j.name)),
          ]);
        }
      }
    }

    // Where the strike lands and the shoulder hits, measured from the poses so a retuned pose keeps its aim.
    const armR = rig.chain('arm.R');
    const armL = rig.chain('arm.L');
    this.strikeJoint = armR[armR.length - 1]?.name ?? null;
    this.shoulderJoint = armL[1]?.name ?? null;
    this.leftClawJoint = armL[armL.length - 1]?.name ?? null;
    this.measure('strike_r', this.strikeJoint, this.strikeHand);
    this.measure('shoulder_hit', this.shoulderJoint, this.leadShoulder);
    this.measure('sweep_r', this.strikeJoint, this.flailClaw);
    let top = 0;
    for (const pose of [this.standPose, 'charge_run', 'bound_reach']) {
      if (pose && poses.has(pose)) top = Math.max(top, this.measureTop(pose));
    }
    this.uprightTop = top;
    if (poses.has('strike_r') || poses.has('shoulder_hit') || poses.has('sweep_r') || top > 0) {
      this.rig.setPose(this.standPose, 0);
      this.rig.update(0);
      this.rig.resetSprings();
    }
  }

  /** A joint's root-local position in a pose (left unchanged when the rig lacks the pose). */
  private measure(pose: string, joint: string | null, out: THREE.Vector3): void {
    if (!joint || !this.rig.poseNames().includes(pose)) return;
    this.rig.setPose(pose, 0);
    this.rig.update(0);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    this.rig.joint(joint).bone.getWorldPosition(out).applyMatrix4(inv);
  }

  /** The highest bone of the whole skeleton above the root (m) in a pose. */
  private measureTop(pose: string): number {
    this.rig.setPose(pose, 0);
    this.rig.update(0);
    let top = 0;
    this.root.traverse((o) => {
      if ((o as THREE.Bone).isBone) top = Math.max(top, o.getWorldPosition(_v).y - this.root.position.y);
    });
    return top;
  }

  /** True while it travels crouched under low headroom (D3). */
  get crouching(): boolean {
    return this.crouched;
  }

  /** True once a move started with `hold` has reached its last mark. */
  get moveFinished(): boolean {
    return this._mode === 'move' && this.moveT >= this.moveEnd;
  }

  /** Seconds since the current move started. */
  get moveTime(): number {
    return this.moveT;
  }

  /** Stops with a head-down probe made since the current search started. */
  get searchProbes(): number {
    return this._probes;
  }

  /** Weight of the living stand layer (0..1): 1 while standing, fading out over 0.2 s when another mode starts. */
  get aliveWeight(): number {
    return this.aliveW;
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

  /** How far along its current path it has come (m). */
  get pathDistance(): number {
    return this.s;
  }

  /**
   * Change the speed of the walk, bound or charge in progress (m/s, 2-7) without starting its path over: a chase that
   * keeps pace with its prey. The stride eases to it as to any new speed.
   */
  setPathSpeed(speed: number): void {
    if (this._mode !== 'prowl' && this._mode !== 'bound' && this._mode !== 'charge') return;
    this.targetSpeed = THREE.MathUtils.clamp(speed, 2, 7);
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
    this.clearMove();
    this.ground = point.y;
    this.yaw = yaw;
    this._speed = 0;
    this.targetSpeed = 0;
    this._bankAngle = 0;
    this._inFlight = false;
    this._mode = 'standing';
    this.crouched = false;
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
    this.snapT = Infinity;
    this.burstT = Infinity;
  }

  /**
   * Search around `point` (D1): probe where it stands, then prowl short legs to stops inside `radius` of the point, lowering
   * the head to probe left and right at each. After `seconds` it finishes the leg or probe under way and stands.
   */
  search(point: THREE.Vector3, radius = 2.5, seconds = 6, options: SearchOptions = {}): void {
    this.clearMove();
    this._mode = 'search';
    this.searchPhase = 'settle';
    this.searchCenter.set(point.x, this.ground, point.z);
    this.searchRadius = Math.max(0.5, radius);
    this.searchLeft = Math.max(0, seconds);
    this.searchSpeed = Math.max(0.2, options.speed ?? 0.7);
    this.searchReach = options.canReach;
    this.targetSpeed = 0;
    this.sweepActs = null;
    this.settleQueue = [];
    this._inFlight = false;
    this._probes = 0;
    this.probeStep = -1;
    this.rig.setPose(this.restPose(), 0.25);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.onCue?.('search', this.cuePosition());
  }

  /**
   * Snap the head toward a world point (D4): the look target turns there over 0.12 s at full look weight, with a short
   * tremble burst. The gait mode is unchanged, so it plays over a stand, a prowl or a freeze; the look holds until changed.
   */
  snap(point: THREE.Vector3): void {
    const head = this.aliveHead ? this.rig.joint(this.aliveHead) : null;
    if (head) {
      const at = head.bone.getWorldPosition(_v);
      const reach = Math.max(0.5, at.distanceTo(point));
      this.snapFrom.copy(this.rig.lookAt.forward(head, _v2)).multiplyScalar(reach).add(at);
    } else {
      this.snapFrom.copy(point);
    }
    this.snapTo.copy(point);
    this.snapT = 0;
    this.burstT = 0;
    this.rig.setLookWeight(1);
    this.rig.setLookTarget(this.snapFrom);
    this.onCue?.('snap', this.cuePosition());
  }

  /** Walk a polyline path in a slow, hunched bipedal prowl (hands free). */
  prowl(points: readonly THREE.Vector3[], speed = 0.9, options: PathOptions = {}): void {
    if (!this.loadPath(points, options)) return;
    this.clearMove();
    this._mode = 'prowl';
    this.startProwl(speed);
  }

  /** Set up a prowl on the path just loaded (`prowl`, or one search leg). */
  private startProwl(speed: number): void {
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
    this.rig.setPose(this.restPose(), 0.25);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.rig.setLimbTarget('arm.R', null);
    this.syncStanceFlags(this.params.prowlDuty, PROWL_OFFSETS);
  }

  /** The pose it stands and walks in: the crouch while crouched. */
  private restPose(): string | null {
    return this.crouched ? this.clearancePose : this.standPose;
  }

  /** The upright pose of the travelling mode it is in. */
  private travelPose(): string | null {
    if (this._mode === 'bound') return 'bound_reach';
    if (this._mode === 'charge' && this.rig.poseNames().includes('charge_run')) return 'charge_run';
    return this.standPose;
  }

  /** Orient in the regular prowl stance, retaining the clearance of the path we stopped on. */
  listenAt(target: THREE.Vector3): void {
    const low = this.crouched;
    this.stop();
    this.crouched = low;
    this.rig.setPose(this.restPose(), 0.2);
    this.snap(target);
  }

  /** Hard brake from any motion into a low crouched coil, bracing the oversized right hand on the floor. */
  coil(soundTarget: THREE.Vector3 | null = null): void {
    this.clearMove();
    this._mode = 'coil';
    this.crouched = false;
    this.targetSpeed = 0;
    this.sweepActs = null;
    this.settleQueue = [];
    this._inFlight = false;
    this.coilT = 0;
    this.coilHandLanded = false;
    this.rig.setPose('crouched_coil', COIL_BLEND);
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
  bound(points: readonly THREE.Vector3[], speed = 4.0, options: PathOptions = {}): void {
    if (!this.loadPath(points, options)) return;
    this.clearMove();
    this._mode = 'bound';
    this.phase = 0.92;
    this.targetSpeed = Math.max(2.0, speed);
    this.sweepActs = null;
    this.settleQueue = [];
    if (!this.crouched) this.rig.setPose('bound_reach', 0.16);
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

  /**
   * Charge upright along a polyline path (D3): a bipedal sprint at 3.5-5 m/s with the bound's flight phase and banking, the
   * torso high in `charge_run` and the arms pumping, free of the floor.
   */
  charge(points: readonly THREE.Vector3[], speed = 4.5, options: PathOptions = {}): void {
    if (!this.loadPath(points, options)) return;
    this.clearMove();
    this._mode = 'charge';
    this.phase = 0;
    this.targetSpeed = THREE.MathUtils.clamp(speed, 3.5, 5);
    this.sweepActs = null;
    this.settleQueue = [];
    if (!this.crouched) this.rig.setPose(this.travelPose(), 0.2);
    this.rig.setLimbWeight('arm.L', 0);
    this.rig.setLimbTarget('arm.L', null);
    this.limbs['leg.L'].active = true;
    this.limbs['leg.R'].active = true;
    this.limbs['arm.R'].active = false;
    this.limbs['arm.R'].swinging = false;
    this.limbs['arm.R'].inStance = false;
    this.syncStanceFlags(this.params.chargeDuty, CHARGE_OFFSETS);
    this.onCue?.('charge', this.cuePosition());
  }

  /**
   * Follow a scripted move (D2): the root travels a Catmull-Rom path through timed marks, reaching each at its time and
   * facing as it says, while the marks' sequences play and their contacts hold hands or feet. The feet step on the move's
   * distance as a prowl does, except while feet are held. A first mark after t = 0 is reached from where the root stands.
   * When the last mark passes it settles into a stand, or with `hold` stays there until the next order.
   */
  move(marks: readonly MoveMark[], options: MoveOptions = {}): void {
    if (marks.length === 0) return;
    const acts = options.acts === undefined ? this.acts : options.acts;
    for (const m of marks) {
      if (!m.sequence) continue;
      if (!acts) throw new Error(`move: mark at ${m.t} s plays "${m.sequence}" but the gait has no sequence player`);
      if (!acts.names().includes(m.sequence)) throw new Error(`move: unknown sequence "${m.sequence}"`);
    }
    const pts: MovePoint[] = [];
    let yaw = this.yaw;
    let lastT = 0;
    if (marks[0]!.t > 0) pts.push({ t: 0, pos: this.root.position.clone(), yaw });
    for (const m of marks) {
      const t = Math.max(lastT, m.t);
      lastT = t;
      yaw = m.yaw ?? yaw;
      const pos = m.pos instanceof THREE.Vector3 ? m.pos.clone() : new THREE.Vector3(m.pos[0], m.pos[1], m.pos[2]);
      pts.push({ t, pos, yaw, ...(m.sequence ? { sequence: m.sequence } : {}), ...(m.contacts ? { contacts: m.contacts } : {}), ...(m.report ? { report: m.report } : {}), ...(m.swing ? { swing: m.swing } : {}) });
    }
    // A hand held or planted by the last order lets go over the release time rather than at once.
    const handL = this.handW['arm.L'];
    const handR = Math.max(this.handW['arm.R'], this.armRWeight);
    this.clearMove();
    this.handW['arm.L'] = handL;
    this.handW['arm.R'] = handR;
    this.moveMarks = pts;
    this.moveCurve = pts.length > 1 ? new THREE.CatmullRomCurve3(pts.map((p) => p.pos), false, 'centripetal') : null;
    this.moveT = 0;
    this.moveFired = 0;
    this.moveEnd = pts[pts.length - 1]!.t;
    this.moveHold = options.hold ?? false;
    this.moveEndPose = options.endPose ?? null;
    this.moveActs = acts ?? null;
    this._mode = 'move';
    this.crouched = false;
    this._inFlight = false;
    this._bankAngle = 0;
    this.sweepActs = null;
    this.settleQueue = [];
    this.armRWeight = 0;
    this.limbs['arm.R'].active = false;
    this.limbs['arm.R'].swinging = false;
    this.limbs['arm.R'].inStance = false;
    this.buildMovePath();
    this.placeOnMove(0);
    this.fireMarks();
  }

  /** The pose a running move settles in when it ends (a kill that changes its held pose while the creature is moving). */
  holdPose(name: string): void {
    if (this._mode === 'move') this.moveEndPose = name;
  }

  /**
   * Lunge at a point (D2): from a stand or a charge, cover up to 2.5 m in at most 0.5 s playing `strike`, the claw closing
   * on the point by IK, and report the blow (`onBlow('strike')` and the `strike` cue) as it lands. Then it stands.
   * Returns the seconds from the start to the blow.
   */
  lunge(point: THREE.Vector3, options: MoveOptions = {}): number {
    const start = this.root.position.clone();
    const h = this.strikeHand;
    const reach = Math.hypot(h.x, h.z);
    const bearing = Math.atan2(point.x - start.x, point.z - start.z);
    const yaw = bearing - Math.atan2(h.x, h.z);
    const end = new THREE.Vector3(point.x - Math.sin(bearing) * reach, start.y, point.z - Math.cos(bearing) * reach);
    let travel = Math.hypot(end.x - start.x, end.z - start.z);
    if (travel > LUNGE_MAX_TRAVEL) {
      end.lerpVectors(start, end, LUNGE_MAX_TRAVEL / travel).setY(start.y);
      travel = LUNGE_MAX_TRAVEL;
    }
    const blow = THREE.MathUtils.clamp(0.22 + 0.1 * travel, 0.25, 0.45);
    // Explosive start, easing into the blow.
    const at = (t: number) => new THREE.Vector3().lerpVectors(start, end, 1 - (1 - Math.min(1, t / blow)) ** 2);
    const target = point.clone();
    const close = Math.max(0.02, blow - LUNGE_CLOSE);
    const marks: MoveMark[] = [
      { t: 0, pos: start, yaw: this.yaw, sequence: 'strike' },
      { t: close, pos: at(close), yaw, contacts: [{ limb: 'arm.R', at: target, blend: blow - close }] },
      { t: blow, pos: end, yaw, report: 'strike' },
      { t: blow + 0.12, pos: end, yaw, contacts: [] },
      { t: blow + 0.4, pos: end, yaw },
    ];
    this.move(marks, options);
    this.onCue?.('lunge', this.cuePosition());
    return blow;
  }

  /**
   * Shoulder-charge into an object (D2): run at `target` (a point on its face), brace, and drive the lead (left) shoulder
   * onto it at the impact time, reporting the impact (`onBlow('impact')`); then rebound a step and stand. Returns the seconds
   * from the start to the impact.
   */
  shoulderCharge(target: THREE.Vector3, options: ShoulderChargeOptions & MoveOptions = {}): number {
    const start = this.root.position.clone();
    const sh = this.leadShoulder;
    const reach = Math.hypot(sh.x, sh.z);
    const bearing = Math.atan2(target.x - start.x, target.z - start.z);
    const yaw = bearing - Math.atan2(sh.x, sh.z);
    const end = new THREE.Vector3(target.x - Math.sin(bearing) * reach, start.y, target.z - Math.cos(bearing) * reach);
    const travel = Math.hypot(end.x - start.x, end.z - start.z);
    const impact = Math.max(SHOULDER_WINDUP, travel / Math.max(1, options.speed ?? 4));
    const at = (t: number) => new THREE.Vector3().lerpVectors(start, end, t / impact);
    const brace = impact - SHOULDER_WINDUP;
    const back = new THREE.Vector3(Math.sin(bearing), 0, Math.cos(bearing)).multiplyScalar(-0.3).add(end);
    const marks: MoveMark[] = brace > 0.05
      ? [
          { t: 0, pos: start, yaw: this.yaw },
          { t: brace, pos: at(brace), yaw, sequence: 'shoulder_charge' },
        ]
      : [{ t: 0, pos: start, yaw: this.yaw, sequence: 'shoulder_charge' }];
    marks.push({ t: impact, pos: end, yaw, report: 'impact' }, { t: impact + 0.35, pos: back, yaw });
    this.move(marks, options);
    return impact;
  }

  /**
   * Flail at a point (D5): swing round onto it at the gait's heavy turn rate, taking at most `FLAIL_STEP` m to bring the
   * right claw's arc onto it, then with its feet planted rear up and sweep the right claw, the left, then the right again
   * wide across it (`rage_flail`). The first forehand reaches the point and reports a `flail` blow there; every swing
   * reports `armSwing` and `onSwing`. Returns the seconds to the blow.
   */
  flail(point: THREE.Vector3, options: MoveOptions = {}): number {
    const start = this.root.position.clone();
    const c = this.flailClaw;
    const reach = Math.hypot(c.x, c.z);
    const bearing = Math.atan2(point.x - start.x, point.z - start.z);
    const yaw = bearing - Math.atan2(c.x, c.z);
    const end = new THREE.Vector3(point.x - Math.sin(bearing) * reach, start.y, point.z - Math.cos(bearing) * reach);
    const travel = Math.hypot(end.x - start.x, end.z - start.z);
    if (travel > FLAIL_STEP) end.lerpVectors(start, end, FLAIL_STEP / travel).setY(start.y);
    const turn = THREE.MathUtils.clamp(Math.abs(wrapAngle(yaw - this.yaw)) * FLAIL_TURN[0], FLAIL_TURN[1], FLAIL_TURN[2]);
    const target = point.clone();
    const marks: MoveMark[] = [
      { t: 0, pos: start, yaw: this.yaw },
      { t: turn, pos: end, yaw, sequence: 'rage_flail' },
      { t: turn + FLAIL_REACH, pos: end, yaw, contacts: [{ limb: 'arm.R', at: target, blend: FLAIL_BLOW - FLAIL_REACH }] },
      { t: turn + FLAIL_BLOW, pos: end, yaw, report: 'flail', swing: 'arm.R' },
      { t: turn + FLAIL_RELEASE, pos: end, yaw, contacts: [] },
      { t: turn + FLAIL_BACKHAND, pos: end, yaw, swing: 'arm.L' },
      { t: turn + FLAIL_FOREHAND2, pos: end, yaw, swing: 'arm.R' },
      { t: turn + FLAIL_LENGTH, pos: end, yaw },
    ];
    this.move(marks, options);
    return turn + FLAIL_BLOW;
  }

  /** Rear up over planted feet and play the frantic dual-claw sweep sequence. */
  sweep(acts: SequencePlayer): void {
    this.clearMove();
    this._mode = 'sweep';
    this.crouched = false;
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

  /** Shift the Stalker root and all active IK foot/hand world targets after horizontal collision push-out. */
  nudgeWorld(dx: number, dz: number, clampPoint?: (p: THREE.Vector3) => void): void {
    if (dx !== 0 || dz !== 0) {
      this.root.position.x += dx;
      this.root.position.z += dz;
      for (const side of ['leg.L', 'leg.R', 'arm.R'] as const) {
        const l = this.limbs[side];
        l.planted.x += dx;
        l.planted.z += dz;
        l.liftFrom.x += dx;
        l.liftFrom.z += dz;
      }
      this.root.updateMatrixWorld(true);
    }
    if (clampPoint) {
      for (const side of ['leg.L', 'leg.R', 'arm.R'] as const) {
        const l = this.limbs[side];
        clampPoint(l.planted);
        clampPoint(l.liftFrom);
      }
    }
  }

  /** Stop gait and release all limb IK targets (for manual sandbox posing/dragging). */
  stop(): void {
    this.clearMove();
    this._mode = 'standing';
    this.crouched = false;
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
    // Manual posing: no living stand until the gait is updated again.
    this.aliveW = 0;
    this.listenT = -1;
    this.snapT = Infinity;
    this.burstT = Infinity;
    this.clearLayers();
  }

  update(dt: number): void {
    const h = Math.max(0, dt);
    // Blows left from a frame whose caller skipped `postUpdate`.
    this.postUpdate();
    this.updateMode(h);
    this.updateLayers(h);
    this.updatePump(h);
  }

  /** Report the blows a move reached this frame; call after `rig.update`, so they carry the posed hand or shoulder. */
  postUpdate(): void {
    // Blows first: a flail's blow brings its object down, and the same swing then meets what fell from it.
    while (this.pendingBlows.length) {
      const kind = this.pendingBlows.shift()!;
      const joint = kind === 'impact' ? this.shoulderJoint : this.strikeJoint;
      const at = joint ? this.rig.joint(joint).bone.getWorldPosition(new THREE.Vector3()) : this.cuePosition();
      this.onBlow?.(kind, at.clone());
      if (kind === 'strike') this.onCue?.('strike', at);
    }
    while (this.pendingSwings.length) {
      const arm = this.pendingSwings.shift()!;
      const joint = arm === 'arm.R' ? this.strikeJoint : this.leftClawJoint;
      const at = joint ? this.rig.joint(joint).bone.getWorldPosition(new THREE.Vector3()) : this.cuePosition();
      // The right claw sweeps across to the body's left (+x in its frame), the left to its right, both reaching forward.
      const dir = new THREE.Vector3(arm === 'arm.R' ? SWING_ACROSS : -SWING_ACROSS, 0, 1).normalize().applyAxisAngle(UP, this.yaw);
      this.onCue?.('armSwing', at.clone());
      this.onSwing?.(arm, at, dir);
    }
  }

  private updateMode(h: number): void {
    if (this._mode === 'standing') return;

    if (this._mode === 'move') {
      this.updateMove(h);
      return;
    }

    if (this._mode === 'search') {
      this.searchLeft -= h;
      if (this.searchPhase === 'leg') this.updateLocomotion(h);
      else if (this.searchPhase === 'settle') this.updateSettling(h);
      else this.updateProbe(h);
      return;
    }

    if (this._mode === 'sweep') {
      this.sweepT += h;
      // Fire armSwing cues mid-slash of `frantic_sweep`'s two blows: the claw's forehand out of the wind-up and the backhand.
      if (this.sweepSwingsFired === 0 && this.sweepT >= SWEEP_SWINGS[0]) {
        this.sweepSwingsFired = 1;
        this.onCue?.('armSwing', this.cuePosition());
      } else if (this.sweepSwingsFired === 1 && this.sweepT >= SWEEP_SWINGS[1]) {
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

  /** How the current travelling mode steps. */
  private locoSpec(): LocoSpec {
    const p = this.params;
    if (this._mode === 'move' && this.moveSpec) return this.moveSpec;
    if (this._mode === 'bound') {
      return { stride: p.boundStride, duty: p.boundDuty, offsets: BOUND_OFFSETS, ease: 0.18, turnRate: TURN_BOUND, brake: 0.45, bank: true, footLift: p.boundFootLift, handLift: p.boundHandLift };
    }
    if (this._mode === 'charge') {
      return { stride: p.chargeStride, duty: p.chargeDuty, offsets: CHARGE_OFFSETS, ease: 0.22, turnRate: TURN_CHARGE, brake: 0.6, bank: true, footLift: p.chargeFootLift, handLift: 0 };
    }
    return this.prowlSpec();
  }

  private prowlSpec(): LocoSpec {
    const p = this.params;
    return { stride: p.prowlStride, duty: p.prowlDuty, offsets: PROWL_OFFSETS, ease: 0.35, turnRate: TURN_PROWL, brake: 0.25, bank: false, footLift: p.prowlLift, handLift: 0 };
  }

  /** Charge body height: it sinks a little through each stance and rises only in the flight that follows. */
  private chargeBob(phase: number, duty: number): number {
    const p = phase % 0.5;
    const b = this.params.chargeBob;
    return p < duty ? -0.6 * b * Math.sin((Math.PI * p) / duty) : b * Math.sin((Math.PI * (p - duty)) / (0.5 - duty));
  }

  /**
   * Decide whether it travels crouched (D3), blending into or out of the crouch when that changes, and return the speed
   * the headroom ahead allows (Infinity when nothing low is in reach).
   */
  private updateCrouch(): number {
    if (!this.headroom || this.uprightTop <= 0 || !this.rig.poseNames().includes(this.clearancePose)) return Infinity;
    const need = this.uprightTop + CROUCH_MARGIN;
    const reach = CROUCH_AT + Math.max(0, this.targetSpeed - CROUCH_SPEED) / CROUCH_SLOW;
    let low = Infinity;
    for (let d = -CROUCH_BEHIND; d <= reach + 1e-6; d += CROUCH_PROBE_STEP) {
      const p = this.sampleBeyond(this.s + d, _v);
      if (this.headroom(p.x, p.z) < need) {
        low = Math.max(0, d);
        break;
      }
    }
    const want = low <= CROUCH_AT;
    if (want !== this.crouched) {
      this.crouched = want;
      this.rig.setPose(want ? this.clearancePose : this.travelPose(), CROUCH_BLEND);
    }
    return want ? CROUCH_SPEED : CROUCH_SPEED + (low - CROUCH_AT) * CROUCH_SLOW;
  }

  private updateLocomotion(dt: number): void {
    const cap = this.updateCrouch();
    const crouch = this.crouched;
    const isBound = this._mode === 'bound' && !crouch;
    const isCharge = this._mode === 'charge' && !crouch;
    const spec = crouch ? this.prowlSpec() : this.locoSpec();
    const { stride, duty, ease, turnRate } = spec;

    // Turn first (D4): aim along the path a turning radius ahead (speed ÷ turn rate), so the body comes round before a
    // corner instead of after it, at no more than the turn rate.
    const aim = this.sampleBeyond(this.s + Math.max(AIM_MIN, this._speed / turnRate), _v);
    const here = this.samplePos(this.s, _v2);
    let wantYaw: number;
    if (Math.hypot(aim.x - here.x, aim.z - here.z) > 0.05) wantYaw = Math.atan2(aim.x - here.x, aim.z - here.z);
    else {
      const tangent = this.sampleTangent(this.s, _v2);
      wantYaw = Math.atan2(tangent.x, tangent.z);
    }
    const dYaw = wrapAngle(wantYaw - this.yaw);
    const maxTurn = turnRate * dt;
    const appliedYaw = dt > 0 ? THREE.MathUtils.clamp(dYaw, -maxTurn, maxTurn) : dYaw;
    this.yaw = wrapAngle(this.yaw + appliedYaw);
    // Facing away from its way it barely moves on: it swings round, then goes.
    const away = wrapAngle(dYaw - appliedYaw);
    const facing = this.heavyTurn ? Math.max(MISALIGNED_SPEED, smooth(THREE.MathUtils.clamp((Math.cos(away) + 0.2) / 1.2, 0, 1))) : 1;

    const remaining = Math.max(0, this.total - this.s);
    const brakeDist = spec.brake;
    const cruise = Math.min(this.targetSpeed, cap) * facing;
    const want = remaining < brakeDist ? Math.max(0.4 * facing, cruise * (remaining / brakeDist)) : cruise;
    const step = dt > 0 ? Math.min(1, dt / ease) : 1;
    this._speed += (want - this._speed) * step;

    const ds = Math.min(remaining, this._speed * dt);
    this.s += ds;
    // The feet keep stepping through a turn on the spot.
    this.phase = (this.phase + (ds + Math.abs(appliedYaw) * PIVOT_STEP) / stride) % 1;

    const pos = this.samplePos(this.s, _v);

    // Inward corner banking during fast bounds.
    const yawRate = dt > 1e-5 ? appliedYaw / dt : 0;
    const maxBank = this.params.boundMaxBankDeg * D2R;
    const wantBank = spec.bank ? THREE.MathUtils.clamp(-yawRate * 0.16, -maxBank, maxBank) : 0;
    this._bankAngle += (wantBank - this._bankAngle) * (dt > 0 ? Math.min(1, dt * 10) : 1);

    // Body bob and subtle stride roll/pitch (prowl drops slightly to bend the knees into a predatory crouch; the charge
    // rises in each flight and stays high).
    const bob = isBound
      ? Math.max(0, Math.sin((this.phase - 0.76) * Math.PI * 2)) * this.params.boundBob
      : isCharge
        ? this.chargeBob(this.phase, duty)
        : -0.11 + Math.abs(Math.sin(this.phase * Math.PI * 2)) * this.params.prowlBob;
    const strideRoll = isBound ? 0 : Math.sin(this.phase * Math.PI * 2) * (isCharge ? 1.5 : this.params.prowlRollDeg) * D2R;
    // Limping: down and over through the hurt leg's stance, up again off it.
    const lameP = this.limp > 0 && !isBound ? (this.phase - spec.offsets['leg.R']! + 1) % 1 : 1;
    const lame = lameP < duty ? this.limp * Math.sin((Math.PI * lameP) / duty) : 0;
    const boundPitch = isBound ? Math.sin(this.phase * Math.PI * 2) * 0.08 : isCharge ? Math.sin(this.phase * Math.PI * 4) * 0.03 : 0;

    if (this.followHeight) this.ground = pos.y;
    this.root.position.set(pos.x, this.ground + bob - lame * LIMP_DROP, pos.z);
    this.root.rotation.set(boundPitch + lame * LIMP_PITCH, this.yaw, this._bankAngle + strideRoll + lame * LIMP_ROLL, 'YXZ');
    this.root.updateMatrixWorld(true);

    if (isBound) {
      this.armRWeight = Math.min(1, this.armRWeight + dt / 0.12);
      this.rig.setLimbWeight('arm.R', this.armRWeight);
    } else {
      this.armRWeight = Math.max(0, this.armRWeight - dt / 0.2);
      this.rig.setLimbWeight('arm.R', this.armRWeight);
      if (this.armRWeight <= 0) this.rig.setLimbTarget('arm.R', null);
    }

    const activeList = Object.entries(spec.offsets) as Array<[GaitLimb, number]>;

    let anyPlanted = false;
    for (const [side, offset] of activeList) {
      const l = this.limbs[side];
      const localP = (this.phase - offset + 1) % 1;
      const shouldStance = localP < duty;
      const lift = l.kind === 'hand' ? spec.handLift : spec.footLift;

      if (shouldStance) {
        if (!l.inStance) {
          l.inStance = true;
          l.swinging = false;
          l.planted.copy(l.landAt);
          // Climbing, it lands where it reached for (on the tread); on the flat, on the floor it runs on.
          if (!this.followHeight) l.planted.y = this.ground + (l.kind === 'hand' ? this.params.boundHandLocal[1] : 0);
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

    this._inFlight = (isBound || isCharge) && !anyPlanted;

    if (this.s >= this.total - 1e-4) {
      if (this._mode === 'search') this.searchPhase = 'settle';
      else this._mode = 'settling';
      this._speed = 0;
      this._inFlight = false;
      this.rig.setPose(this.restPose(), 0.25);
      this.settleQueue = [];
    }
  }

  /** Root position on the move's curve at time `t`, reaching each mark at its time. */
  private movePosAt(t: number, out: THREE.Vector3): THREE.Vector3 {
    const m = this.moveMarks;
    if (t <= m[0]!.t || !this.moveCurve) return out.copy(m[0]!.pos);
    if (t >= m[m.length - 1]!.t) return out.copy(m[m.length - 1]!.pos);
    let i = 0;
    while (i < m.length - 2 && t >= m[i + 1]!.t) i++;
    const a = m[i]!;
    const b = m[i + 1]!;
    if (a.pos.distanceToSquared(b.pos) < 1e-8) return out.copy(a.pos);
    const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
    return this.moveCurve.getPoint((i + u) / (m.length - 1), out);
  }

  /** Facing at time `t`: each mark's yaw, turning the short way between marks. */
  private moveYawAt(t: number): number {
    const m = this.moveMarks;
    if (t <= m[0]!.t) return m[0]!.yaw;
    if (t >= m[m.length - 1]!.t) return m[m.length - 1]!.yaw;
    let i = 0;
    while (i < m.length - 2 && t >= m[i + 1]!.t) i++;
    const a = m[i]!;
    const b = m[i + 1]!;
    const u = b.t > a.t ? smooth((t - a.t) / (b.t - a.t)) : 1;
    return wrapAngle(a.yaw + wrapAngle(b.yaw - a.yaw) * u);
  }

  /** Sample the move's root path by time into the stepping path (positions, floor heights and facings by distance). */
  private buildMovePath(): void {
    const n = Math.max(2, Math.ceil(this.moveEnd * MOVE_SAMPLE_HZ) + 1);
    this.path = [];
    this.lengths = [];
    this.pathYaw = [];
    this.pathY = [];
    this.followHeight = false;
    this.floorAt = null;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const t = (this.moveEnd * i) / (n - 1);
      const p = this.movePosAt(t, new THREE.Vector3());
      if (i > 0) acc += Math.hypot(p.x - this.path[i - 1]!.x, p.z - this.path[i - 1]!.z);
      this.path.push(p);
      this.lengths.push(acc);
      this.pathYaw.push(this.moveYawAt(t));
      this.pathY.push(p.y);
    }
    this.total = acc;
    this.s = 0;
    const speed = this.moveEnd > 0 ? acc / this.moveEnd : 0;
    const p = this.params;
    this.moveSpec = speed > MOVE_RUN_SPEED
      ? { stride: p.chargeStride, duty: p.chargeDuty, offsets: CHARGE_OFFSETS, ease: 0, turnRate: 0, brake: 0, bank: false, footLift: p.chargeFootLift, handLift: 0 }
      : { stride: p.prowlStride, duty: p.prowlDuty, offsets: PROWL_OFFSETS, ease: 0, turnRate: 0, brake: 0, bank: false, footLift: p.prowlLift, handLift: 0 };
    // Keep the feet where they stand; the first steps leave from there.
    this.phase = this.moveSpec.duty * 0.5;
    for (const side of ['leg.L', 'leg.R'] as const) {
      const l = this.limbs[side];
      l.active = true;
      if (l.swinging) l.planted.copy(l.landAt);
    }
    this.syncStanceFlags(this.moveSpec.duty, this.moveSpec.offsets);
  }

  /** Put the root on the move at time `t` (position, floor height and facing). */
  private placeOnMove(t: number): void {
    const pos = this.movePosAt(t, _v);
    this.yaw = this.moveYawAt(t);
    this.ground = pos.y;
    this.root.position.copy(pos);
    this.root.rotation.set(0, this.yaw, 0, 'YXZ');
    this.root.updateMatrixWorld(true);
  }

  /** Act on every mark the move clock has reached: start its sequence, swap its contacts, queue its blow. */
  private fireMarks(): void {
    while (this.moveFired < this.moveMarks.length && this.moveMarks[this.moveFired]!.t <= this.moveT + 1e-9) {
      const m = this.moveMarks[this.moveFired++]!;
      if (m.sequence) this.moveActs?.play(m.sequence);
      if (m.contacts) this.setContacts(m.contacts);
      if (m.report) this.pendingBlows.push(m.report);
      if (m.swing) this.pendingSwings.push(m.swing);
    }
  }

  /** Replace the held contacts: each new or moved one blends from where its limb is now; dropped hands let go. */
  private setContacts(contacts: readonly MoveContact[]): void {
    const next = new Map<LimbSide, HeldContact>();
    for (const c of contacts) {
      const prev = this.held.get(c.limb);
      if (prev && prev.contact.at === c.at) {
        next.set(c.limb, prev);
        continue;
      }
      const from = prev ? this.contactTarget(prev, new THREE.Vector3()) : this.rig.limb(c.limb).contactPoint(new THREE.Vector3());
      next.set(c.limb, { contact: c, from, t: 0, blend: Math.max(0, c.blend ?? 0.2) });
    }
    // Feet that are let go plant where they were held, and step on from there.
    for (const [side, h] of this.held) {
      if (next.has(side) || (side !== 'leg.L' && side !== 'leg.R')) continue;
      const l = this.limbs[side];
      this.contactTarget(h, l.planted);
      l.swinging = false;
      l.inStance = true;
    }
    const hadFeet = this.footHeld();
    this.held.clear();
    for (const [k, v] of next) this.held.set(k, v);
    if (hadFeet && !this.footHeld() && this.moveSpec) this.syncStanceFlags(this.moveSpec.duty, this.moveSpec.offsets);
  }

  private footHeld(): boolean {
    return this.held.has('leg.L') || this.held.has('leg.R');
  }

  /** Where a held limb aims now: blending from where it was toward its point, arcing a little on the way. */
  private contactTarget(h: HeldContact, out: THREE.Vector3): THREE.Vector3 {
    const at = typeof h.contact.at === 'function' ? h.contact.at() : h.contact.at;
    const k = h.blend > 0 ? Math.min(1, h.t / h.blend) : 1;
    if (k >= 1) return out.copy(at);
    out.lerpVectors(h.from, at, smooth(k));
    const lift = h.contact.limb.startsWith('leg') ? 0.12 : 0.05;
    out.y += Math.sin(Math.PI * k) * lift * Math.min(1, h.from.distanceTo(at) / 0.3);
    return out;
  }

  private updateMove(dt: number): void {
    const prevT = this.moveT;
    this.moveT = Math.min(this.moveEnd, this.moveT + dt);
    this.fireMarks();
    for (const h of this.held.values()) h.t += dt;

    const prev = _v2.copy(this.root.position);
    this.placeOnMove(this.moveT);
    const ds = Math.hypot(this.root.position.x - prev.x, this.root.position.z - prev.z);
    this._speed = this.moveT > prevT ? ds / (this.moveT - prevT) : 0;
    this.s = this.sampleDistance(this.moveT);

    // Hands: held ones on their points at full weight, the rest letting go.
    for (const side of ['arm.L', 'arm.R'] as const) {
      const h = this.held.get(side);
      if (h) {
        this.handW[side] = 1;
        this.rig.setLimbTarget(side, this.contactTarget(h, new THREE.Vector3()));
      } else if (this.handW[side] > 0) {
        this.handW[side] = Math.max(0, this.handW[side] - dt / CONTACT_RELEASE);
        if (this.handW[side] <= 0) this.rig.setLimbTarget(side, null);
      }
      this.rig.setLimbWeight(side, this.handW[side]);
    }

    // Feet: held ones on their points with stepping suspended; otherwise step on the move's distance. Standing still, a
    // foot caught mid-step finishes it instead of hanging in the air (stalker-weight-and-clearance D5: the flail's step).
    if (this.footHeld() || ds < 1e-5) {
      for (const side of ['leg.L', 'leg.R'] as const) {
        const h = this.held.get(side);
        const l = this.limbs[side];
        if (h) {
          l.inStance = false;
          l.swinging = false;
          this.rig.setLimbTarget(side, this.contactTarget(h, new THREE.Vector3()));
        } else if (l.swinging) {
          l.swingT = Math.min(1, l.swingT + dt * 4.5);
          if (l.swingT >= 1) this.landFoot(l);
          else this.rig.setLimbTarget(side, this.swingPoint(l, l.swingT, this.params.prowlLift));
        } else {
          this.rig.setLimbTarget(side, l.planted);
        }
      }
    } else {
      this.stepMoveFeet(ds);
    }

    if (this.moveT >= this.moveEnd && !this.moveHold) this.finishMove();
  }

  private landFoot(l: LimbState): void {
    l.swinging = false;
    l.inStance = true;
    l.planted.copy(l.landAt);
    this.rig.setLimbTarget(l.side, l.planted);
    this.onTouchdown?.(l.side, l.planted.clone(), 'foot');
  }

  /** A move's stepping: the prowl's distance-driven phase, landing at the path's future root pose. */
  private stepMoveFeet(ds: number): void {
    const spec = this.moveSpec!;
    this.phase = (this.phase + ds / spec.stride) % 1;
    for (const [side, offset] of Object.entries(spec.offsets) as Array<['leg.L' | 'leg.R', number]>) {
      const l = this.limbs[side];
      const localP = (this.phase - offset + 1) % 1;
      if (localP < spec.duty) {
        if (!l.inStance) {
          if (l.swinging) this.landFoot(l);
          else {
            l.inStance = true;
            this.rig.setLimbTarget(side, l.planted);
          }
        } else {
          this.rig.setLimbTarget(side, l.planted);
        }
      } else {
        if (l.inStance || !l.swinging) {
          l.inStance = false;
          l.swinging = true;
          l.liftFrom.copy(l.planted);
          const ahead = Math.min(Math.max(0, this.total - this.s), spec.stride * (1 - spec.duty * 0.5));
          l.landAt.copy(this.homeWorldAt(l, this.s + ahead));
        }
        l.swingT = THREE.MathUtils.clamp((localP - spec.duty) / (1 - spec.duty), 0, 1);
        this.rig.setLimbTarget(side, this.swingPoint(l, l.swingT, spec.footLift));
      }
    }
  }

  /** Distance along the move's path at time `t`. */
  private sampleDistance(t: number): number {
    const n = this.lengths.length;
    if (n < 2 || this.moveEnd <= 0) return this.total;
    const x = THREE.MathUtils.clamp((t / this.moveEnd) * (n - 1), 0, n - 1);
    const i = Math.min(n - 2, Math.floor(x));
    return this.lengths[i]! + (this.lengths[i + 1]! - this.lengths[i]!) * (x - i);
  }

  /** The last mark has passed: let go of everything and settle into a stand where it ended. */
  private finishMove(): void {
    const feet = [...this.held.entries()].filter(([side]) => side === 'leg.L' || side === 'leg.R');
    for (const [side, h] of feet) {
      const l = this.limbs[side as 'leg.L' | 'leg.R'];
      this.contactTarget(h, l.planted);
      l.swinging = false;
      l.inStance = true;
    }
    this.held.clear();
    this.armRWeight = this.handW['arm.R'];
    this.handW['arm.R'] = 0;
    this._mode = 'settling';
    this._speed = 0;
    this.rig.setPose(this.moveEndPose ?? this.standPose, 0.3);
    this.moveEndPose = null;
    this.settleQueue = [];
    this.moveSpec = null;
    this.pathYaw = null;
    this.pathY = null;
  }

  /** Drop a move's state when another order starts; held hands let go through the next mode's own arm handling. */
  private clearMove(): void {
    if (this.handW['arm.L'] > 0 || this.held.has('arm.L')) {
      this.rig.setLimbWeight('arm.L', 0);
      this.rig.setLimbTarget('arm.L', null);
    }
    if (this.held.has('arm.R') || this.handW['arm.R'] > 0) this.armRWeight = Math.max(this.armRWeight, this.handW['arm.R']);
    this.handW['arm.L'] = 0;
    this.handW['arm.R'] = 0;
    this.held.clear();
    this.moveMarks = [];
    this.moveCurve = null;
    this.moveSpec = null;
    this.moveActs = null;
    this.moveHold = false;
    this.moveEndPose = null;
    this.pathYaw = null;
    this.pathY = null;
  }

  private updateSettling(dt: number): void {
    this._bankAngle *= Math.exp(-10 * dt);
    if (this.handW['arm.L'] > 0) {
      this.handW['arm.L'] = Math.max(0, this.handW['arm.L'] - dt / CONTACT_RELEASE);
      this.rig.setLimbWeight('arm.L', this.handW['arm.L']);
      if (this.handW['arm.L'] <= 0) this.rig.setLimbTarget('arm.L', null);
    }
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
      if (this._mode === 'search') this.beginProbe();
      else this._mode = 'standing';
    }
  }

  /** Search: start the head-down probe at a stop, or stand when the search time is over. */
  private beginProbe(): void {
    if (this.searchLeft <= 0) {
      this.endSearch();
      return;
    }
    this.searchPhase = 'probe';
    this.probeT = 0;
    this.probeStep = -1;
    this._probes++;
  }

  private endSearch(): void {
    this._mode = 'standing';
    this.searchReach = undefined;
    if (this.rig.basePose.name !== this.restPose()) this.rig.setPose(this.restPose(), 0.35);
  }

  /** Search: play the probe steps over planted feet, then walk a leg to the next stop. */
  private updateProbe(dt: number): void {
    for (const side of ['leg.L', 'leg.R'] as const) this.rig.setLimbTarget(side, this.limbs[side].planted);
    this.probeT += dt;
    let start = 0;
    let step = -1;
    for (let i = 0; i < PROBE_STEPS.length; i++) {
      const s = PROBE_STEPS[i]!;
      if (this.probeT < start + s.blend + s.hold) {
        step = i;
        break;
      }
      start += s.blend + s.hold;
    }
    if (step !== this.probeStep && step >= 0) {
      this.probeStep = step;
      const s = PROBE_STEPS[step]!;
      if (this.crouched) {
        // Under a low deck the sniff poses would lift an arm into it: it stays crouched and sniffs with its head (D3).
        if (this.rig.basePose.name !== this.clearancePose) this.rig.setPose(this.clearancePose, s.blend);
        const side = s.pose === null ? 0 : s.pose.endsWith('_l') ? 1 : -1;
        if (side === 0) {
          this.rig.setLookTarget(null);
        } else {
          const a = this.yaw + side * CROUCH_SNIFF_YAW;
          this.rig.setLookTarget(_v.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(CROUCH_SNIFF_REACH).add(this.root.position).setY(this.ground + 0.1));
        }
      } else {
        this.rig.setPose(s.pose ?? this.restPose(), s.blend);
      }
    }
    if (step >= 0) return;
    if (this.searchLeft <= 0) {
      this.endSearch();
      return;
    }
    const next = this.nextSearchStop();
    if (!next) {
      // Nowhere reachable: probe again where it stands.
      this.beginProbe();
      return;
    }
    const yaw = this.yaw;
    if (!this.loadPath([this.root.position.clone().setY(this.ground), next])) {
      this.beginProbe();
      return;
    }
    // Turn into the leg at the prowl's turn rate instead of snapping round.
    this.yaw = yaw;
    this.root.rotation.set(0, yaw, 0, 'YXZ');
    this.root.updateMatrixWorld(true);
    this.searchPhase = 'leg';
    this.startProwl(this.searchSpeed);
  }

  /** A stop inside the search circle, a short leg from here, that `canReach` allows; null when none is found. */
  private nextSearchStop(): THREE.Vector3 | null {
    const here = this.root.position;
    const c = this.searchCenter;
    const r = this.searchRadius;
    const inside = Math.hypot(here.x - c.x, here.z - c.z) <= r;
    for (let i = 0; i < 12; i++) {
      const ang = this.rand() * Math.PI * 2;
      const dist = r * (0.25 + 0.6 * this.rand());
      const p = new THREE.Vector3(c.x + Math.sin(ang) * dist, this.ground, c.z + Math.cos(ang) * dist);
      const leg = Math.hypot(p.x - here.x, p.z - here.z);
      if (leg < SEARCH_LEG[0] || (inside && leg > SEARCH_LEG[1])) continue;
      if (this.searchReach && !this.searchReach(here.clone().setY(this.ground), p)) continue;
      return p;
    }
    return null;
  }

  /** The living stand, the head snap and its tremble, written as rig motion layers. */
  private updateLayers(dt: number): void {
    const searchStop = this._mode === 'search' && this.searchPhase !== 'leg';
    const wantAlive = this._mode === 'standing' || searchStop;
    this.aliveW = wantAlive ? Math.min(1, this.aliveW + dt / ALIVE_FADE_IN) : Math.max(0, this.aliveW - dt / ALIVE_FADE_OUT);
    this.aliveT += dt;

    // Listening turns only while standing; one under way fades out with the layer.
    let listenW = 0;
    if (this.aliveW <= 0) {
      this.listenT = -1;
      this.listenNext = this.nextListenDelay();
    } else if (this._mode === 'standing' || this.listenT >= 0) {
      if (this.listenT < 0) {
        this.listenNext -= dt;
        if (this.listenNext <= 0 && this._mode === 'standing') {
          this.listenT = 0;
          this.listenSide = this.rand() < 0.5 ? 0 : 1;
          this.listenNext = this.nextListenDelay();
        }
      } else {
        this.listenT += dt;
        this.listenNext -= dt;
        const t = this.listenT;
        listenW = t < LISTEN_IN ? smooth(t / LISTEN_IN) : t < LISTEN_IN + LISTEN_HOLD ? 1 : 1 - smooth((t - LISTEN_IN - LISTEN_HOLD) / LISTEN_OUT);
        if (t >= LISTEN_IN + LISTEN_HOLD + LISTEN_OUT) {
          this.listenT = -1;
          listenW = 0;
          this.listenNext = Math.max(0.5, this.listenNext);
        }
      }
    }

    // Snap: carry the look target from where the head faced to the sound point.
    if (this.snapT < SNAP_BLEND) {
      this.snapT = Math.min(SNAP_BLEND, this.snapT + dt);
      this.snapLook.lerpVectors(this.snapFrom, this.snapTo, smooth(this.snapT / SNAP_BLEND));
      this.rig.setLookTarget(this.snapLook);
    }
    let burst = 0;
    if (this.burstT < 4 * SNAP_TREMBLE_DECAY) {
      this.burstT += dt;
      burst = SNAP_TREMBLE_DEG * D2R * Math.exp(-this.burstT / SNAP_TREMBLE_DECAY);
    } else {
      this.burstT = Infinity;
    }

    if (this.aliveW <= 0 && burst <= 0) {
      if (this.layered) this.clearLayers();
      return;
    }
    this.layered = true;
    const w = smooth(this.aliveW);
    const breath = Math.sin((this.aliveT / BREATH_PERIOD) * Math.PI * 2) * w;
    const t = this.aliveT;
    const write = (name: string | null, rx: number, ry: number, rz: number, trembleSeed: number) => {
      if (!name) return;
      const q = _qa.setFromEuler(_e.set(rx, ry, rz, 'XYZ'));
      const listen = this.listenDelta.get(name);
      if (listen && listenW > 0) q.multiply(_qb.copy(IDENTITY_Q).slerp(listen[this.listenSide]!, listenW * w));
      if (burst > 0 && trembleSeed > 0) {
        const s = trembleSeed;
        q.multiply(_qb.setFromEuler(_e.set(
          Math.sin(t * 57.2 + s) * burst,
          Math.sin(t * 86.1 + s * 2.3) * burst,
          Math.sin(t * 108.7 + s * 3.7) * burst,
          'XYZ',
        )));
      }
      this.rig.setLayer(name, q);
    };
    this.aliveSpine.forEach((name, i) => write(name, 0, 0, -breath * BREATH_SPINE_DEG * D2R, i === this.aliveSpine.length - 1 ? 1.3 : 0));
    write(this.aliveNeck, 0, 0, -breath * BREATH_NECK_DEG * D2R, 2.1);
    const drift = DRIFT_DEG * D2R * w;
    write(
      this.aliveHead,
      0,
      drift * (0.6 * Math.sin(t * 0.83 + 0.4) + 0.4 * Math.sin(t * 1.91 + 1.7)),
      drift * (0.6 * Math.sin(t * 0.61 + 2.2) + 0.4 * Math.sin(t * 1.37 + 0.9)),
      3.4,
    );
  }

  private clearLayers(): void {
    for (const name of [...this.aliveSpine, this.aliveNeck, this.aliveHead]) if (name) this.rig.setLayer(name, null);
    this.layered = false;
    this.clearPump();
  }

  /** The charge's arm pump (D3): the arms swing toward `charge_pump_r` as the left foot reaches to land, then `_l`. */
  private updatePump(dt: number): void {
    if (this.pumpDelta.size === 0) return;
    const want = this._mode === 'charge' && !this.crouched;
    this.pumpW = want ? Math.min(1, this.pumpW + dt / PUMP_FADE) : Math.max(0, this.pumpW - dt / PUMP_FADE);
    if (this.pumpW <= 0) {
      if (this.pumpLayered) this.clearPump();
      return;
    }
    const a = Math.cos(this.phase * Math.PI * 2);
    const side = a >= 0 ? 1 : 0;
    const k = Math.abs(a) * smooth(this.pumpW);
    for (const [name, d] of this.pumpDelta) this.rig.setLayer(name, _qb.copy(IDENTITY_Q).slerp(d[side]!, k));
    this.pumpLayered = true;
  }

  private clearPump(): void {
    for (const name of this.pumpDelta.keys()) this.rig.setLayer(name, null);
    this.pumpLayered = false;
    this.pumpW = 0;
  }

  /** Seconds until the next listening turn starts (3-6 s). */
  private nextListenDelay(): number {
    return LISTEN_EVERY[0] + (LISTEN_EVERY[1] - LISTEN_EVERY[0]) * this.rand();
  }

  /** Deterministic 0..1 random numbers, so a replay moves the same way. */
  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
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
    let y: number;
    if (this.pathYaw) {
      y = this.sampleYaw(distAlongPath);
    } else {
      const t = this.sampleTangent(distAlongPath, new THREE.Vector3());
      y = Math.atan2(t.x, t.z);
    }
    const q = new THREE.Quaternion().setFromAxisAngle(UP, y);
    const out = l.home.clone().applyQuaternion(q).add(p);
    // A move's floor follows its marks' heights, a climbing path its own (on the real treads when it knows them); other
    // modes walk on the floor they started on.
    const floor = this.followHeight ? (this.floorAt?.(out.x, out.z, p.y) ?? p.y) : this.pathY ? p.y : this.ground;
    out.y = floor + (l.kind === 'hand' ? l.home.y : 0);
    return out;
  }

  /** A move's facing at a distance along its path. */
  private sampleYaw(dist: number): number {
    const yaws = this.pathYaw!;
    const d = THREE.MathUtils.clamp(dist, 0, this.total);
    for (let i = 1; i < this.lengths.length; i++) {
      if (d <= this.lengths[i]! || i === this.lengths.length - 1) {
        const a = this.lengths[i - 1]!;
        const b = this.lengths[i]!;
        const t = b > a ? (d - a) / (b - a) : 0;
        return wrapAngle(yaws[i - 1]! + wrapAngle(yaws[i]! - yaws[i - 1]!) * t);
      }
    }
    return yaws[0]!;
  }

  private swingPoint(l: LimbState, u: number, lift: number): THREE.Vector3 {
    const out = new THREE.Vector3().lerpVectors(l.liftFrom, l.landAt, u);
    out.y += Math.sin(Math.PI * u) * lift;
    return out;
  }

  private syncStanceFlags(duty: number, offsets: Partial<Record<'leg.L' | 'leg.R' | 'arm.R', number>>): void {
    const stride = this.locoSpec().stride;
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

  private loadPath(points: readonly THREE.Vector3[], options: PathOptions = {}): boolean {
    if (points.length < 2) return false;
    this.pathYaw = null;
    this.pathY = null;
    this.followHeight = Boolean(options.followFloor);
    this.floorAt = typeof options.followFloor === 'function' ? options.followFloor : null;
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
    // A heavy body keeps the facing it has and swings round onto the path as it goes (D4).
    this.heavyTurn = !options.snapFacing;
    if (!this.heavyTurn) {
      const t = this.sampleTangent(0, _v2);
      this.yaw = Math.atan2(t.x, t.z);
    }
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

  /** A point on the path, or on its first or last leg carried on past its end (probes ahead of a stop). */
  private sampleBeyond(dist: number, out: THREE.Vector3): THREE.Vector3 {
    if (dist >= 0 && dist <= this.total) return this.samplePos(dist, out);
    const end = dist > this.total;
    const t = this.sampleTangent(end ? this.total : 0, _v2b);
    this.samplePos(end ? this.total : 0, out);
    return out.addScaledVector(t, end ? dist - this.total : dist);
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
