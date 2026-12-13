import * as THREE from 'three';
import type { RigJoint } from '../../../actors/creature/rig.ts';
import type { Stalker } from '../../../render/fx/stalker.ts';
import { FREIGHT_BREATH } from '../../kit/freight.ts';

/**
 * The Stalker's breath on the booth glass (ep02-freight-sound-and-escape D2), on its rig. The scene sends the same clock to
 * the pane (`freight:breath`, whose condensation lives in the mezzanine piece) and to `applyFreightBreath`, so the chest, the
 * sniffs and the bloom on the glass keep together.
 *
 * The clock is seconds since the shutter reached the top, 0..`FREIGHT_BREATH.hold`:
 *   settle (0..0.3) -> slow inhale, chest and shoulders rise (..1.2) -> throat flutter (..2.0) -> two sniffs (2.12, 2.42),
 *   the head tilting to the glass -> long exhale, the chest falls below rest (2.7..3.7) -> recover to rest by `hold`.
 * -1 cancels: the bones go back to what the rig last wrote.
 */

declare module '../../../core/events.ts' {
  interface EventMap {
    /** Seconds since the cabin shutter reached the top, 0..`FREIGHT_BREATH.hold`, each tick of the stare; -1 cancels. */
    'freight:breath': { time: number };
    /** The hoist load is knocked on its slings; `strength` 0..1 (1 when omitted). */
    'freight:overhead_shift': { strength?: number };
  }
}

const D2R = Math.PI / 180;
const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const smooth = (x: number): number => {
  const k = clamp01(x);
  return k * k * (3 - 2 * k);
};
/** 0 before a, rising to 1 by b, holding to c, falling to 0 by d. */
const window4 = (t: number, a: number, b: number, c: number, d: number): number =>
  t <= a || t >= d ? 0 : t < b ? smooth((t - a) / (b - a)) : t <= c ? 1 : 1 - smooth((t - c) / (d - c));

/** The breath's channels at one time, each scaled by `weight`. */
export interface FreightBreathPose {
  /** How much of the performance applies (0 outside it). */
  weight: number;
  /** How much the torso follows the performance instead of the gait's idle breathing (0..1). */
  hold: number;
  /** Chest rise: 0 rest, 1 full inhale, negative below rest after the exhale. */
  chest: number;
  /** The shoulders, a beat behind the chest. */
  shoulders: number;
  /** While drawing breath in (0..1). */
  inhale: number;
  /** The throat flutter (0..1). */
  throat: number;
  /** The sniff pulses (0..1). */
  sniff: number;
  /** The head's tilt to the glass (0..1). */
  tilt: number;
  /** While breathing out (0..1). */
  exhale: number;
}

const B = FREIGHT_BREATH;
/** Where the exhale bottoms out, below rest. */
const EMPTY = -0.25;
/** A sniff's rise and decay (seconds). */
const SNIFF_ATTACK = 0.06;
const SNIFF_DECAY = 0.14;
/** The shoulders follow the chest this late (s); the chest is back at rest this long before the hold ends, so they are too. */
const SHOULDER_LAG = 0.1;
const REST = B.hold - SHOULDER_LAG;

function chestAt(t: number): number {
  if (t <= B.settle) return 0;
  if (t < B.inhaleEnd) return smooth((t - B.settle) / (B.inhaleEnd - B.settle));
  if (t <= B.sniffEnd) return 1;
  if (t < B.exhaleEnd) return 1 + (EMPTY - 1) * smooth((t - B.sniffEnd) / (B.exhaleEnd - B.sniffEnd));
  if (t < REST) return EMPTY * (1 - smooth((t - B.exhaleEnd) / (REST - B.exhaleEnd)));
  return 0;
}

function sniffAt(t: number): number {
  let v = 0;
  for (const s of B.sniffs) {
    const u = t - s;
    if (u < 0) continue;
    v = Math.max(v, u < SNIFF_ATTACK ? smooth(u / SNIFF_ATTACK) : Math.exp(-(u - SNIFF_ATTACK) / SNIFF_DECAY));
  }
  return v < 1e-3 ? 0 : v;
}

/** The breath at `time` (the `freight:breath` clock). Pure; all channels are 0 outside 0..hold+release. */
export function freightBreathPose(time: number): FreightBreathPose {
  const weight = time < 0 || !Number.isFinite(time) ? 0 : time <= B.hold ? 1 : 1 - smooth((time - B.hold) / B.release);
  if (weight <= 0) return { weight: 0, hold: 0, chest: 0, shoulders: 0, inhale: 0, throat: 0, sniff: 0, tilt: 0, exhale: 0 };
  const t = Math.min(time, B.hold);
  return {
    weight,
    hold: weight * window4(t, 0, B.settle, B.exhaleEnd, B.hold),
    chest: weight * chestAt(t),
    shoulders: weight * chestAt(t - SHOULDER_LAG),
    inhale: weight * window4(t, B.settle, B.settle + 0.25, B.inhaleEnd, B.inhaleEnd + 0.2),
    throat: weight * window4(t, B.inhaleEnd, B.inhaleEnd + 0.15, B.throatEnd - 0.1, B.throatEnd),
    sniff: weight * sniffAt(t),
    tilt: weight * window4(t, B.throatEnd, B.throatEnd + 0.3, 2.65, 2.95),
    exhale: weight * window4(t, B.sniffEnd, B.sniffEnd + 0.2, B.exhaleEnd - 0.2, B.exhaleEnd),
  };
}

/** Degrees per unit of each channel; the bones' long axis is local X (Z bends the spine forward, X rolls). */
export const BREATH_RIG = {
  spine1Z: -1.2,
  spine2Z: -2.6,
  neckZ: 1.8,
  throatRollX: 0.4,
  headSniffZ: -3.5,
  headInhaleZ: -1.5,
  headExhaleZ: 2.5,
  headTiltX: 7,
  headTiltY: 2.5,
  clavicleY: 3.5,
  /** Uniform chest swell per unit of chest rise, and shrink per unit below rest. */
  chestSwell: 0.028,
  chestEmpty: 0.04,
  throatSwell: 0.018,
  /** The head's lateral flare per unit of sniff and of inhale, and its shortening per sniff. */
  headFlare: 0.022,
  headInhaleFlare: 0.01,
  headShorten: 0.006,
} as const;

interface Saved {
  baseQ: THREE.Quaternion;
  baseS: THREE.Vector3;
  outQ: THREE.Quaternion;
  outS: THREE.Vector3;
}

interface BreathState {
  spine1: RigJoint | null;
  spine2: RigJoint | null;
  neck: RigJoint | null;
  head: RigJoint | null;
  clavL: RigJoint | null;
  clavR: RigJoint | null;
  bones: Set<THREE.Object3D>;
  saved: Map<THREE.Object3D, Saved>;
}

const states = new WeakMap<Stalker, BreathState>();
const _q = new THREE.Quaternion();
const _qp = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

function resolve(stalker: Stalker): BreathState {
  const rig = stalker.rig;
  const spine = rig.chain('spine');
  const neck = rig.chain('neck');
  return {
    spine1: spine[1] ?? null,
    spine2: spine[2] ?? null,
    neck: neck[neck.length - 1] ?? null,
    head: rig.chain('head')[0] ?? null,
    clavL: rig.chain('arm.L')[0] ?? null,
    clavR: rig.chain('arm.R')[0] ?? null,
    bones: new Set(rig.joints.map((j) => j.bone)),
    saved: new Map(),
  };
}

/** The bone as the rig left it: what it holds now, unless that is still our own last write (no rig update since). */
function base(state: BreathState, bone: THREE.Object3D): Saved {
  let s = state.saved.get(bone);
  if (!s) {
    s = { baseQ: bone.quaternion.clone(), baseS: bone.scale.clone(), outQ: new THREE.Quaternion(), outS: new THREE.Vector3() };
    s.outQ.set(Number.NaN, 0, 0, 0);
    state.saved.set(bone, s);
    return s;
  }
  if (!(bone.quaternion.equals(s.outQ) && bone.scale.equals(s.outS))) {
    s.baseQ.copy(bone.quaternion);
    s.baseS.copy(bone.scale);
  }
  return s;
}

function restore(state: BreathState): void {
  for (const [bone, s] of state.saved) {
    if (bone.quaternion.equals(s.outQ) && bone.scale.equals(s.outS)) {
      bone.quaternion.copy(s.baseQ);
      bone.scale.copy(s.baseS);
    }
  }
}

/**
 * Pose the Stalker's chest, throat, shoulders and head for the breath at `time` (the `freight:breath` clock). Call it each
 * frame after the Stalker's `update` (which rewrites every joint), or more than once a frame: it starts again from what the
 * rig wrote. -1 (or any time outside the breath) puts the bones back and forgets the Stalker.
 *
 * The spine follows the performance instead of the gait's idle breathing while the base pose is settled and nothing else
 * adjusts it; otherwise the breath is added on top. Scaled bones keep their children (limbs, head) at their own size.
 */
export function applyFreightBreath(stalker: Stalker, time: number): void {
  const pose = freightBreathPose(time);
  let state = states.get(stalker);
  if (pose.weight <= 0) {
    if (!state) return;
    restore(state);
    states.delete(stalker);
    stalker.rig.model.updateMatrixWorld(true);
    return;
  }
  if (!state) {
    state = resolve(stalker);
    states.set(stalker, state);
  }
  const rig = stalker.rig;
  const R = BREATH_RIG;
  const t = Math.max(0, time);
  const flutter = Math.sin(t * Math.PI * 2 * 31);
  const throatBuzz = 0.6 + 0.4 * Math.abs(Math.sin(t * Math.PI * 2 * 38));

  const rotations = new Map<RigJoint, THREE.Euler>();
  const scales = new Map<THREE.Object3D, THREE.Vector3>();
  const deg = (x: number, y: number, z: number): THREE.Euler => new THREE.Euler(x * D2R, y * D2R, z * D2R, 'XYZ');
  if (state.spine1) rotations.set(state.spine1, deg(0, 0, R.spine1Z * pose.chest));
  if (state.spine2) {
    rotations.set(state.spine2, deg(0, 0, R.spine2Z * pose.chest));
    const swell = 1 + (pose.chest >= 0 ? R.chestSwell : R.chestEmpty) * pose.chest + 0.003 * pose.throat * flutter;
    scales.set(state.spine2.bone, new THREE.Vector3(swell, swell, swell));
  }
  if (state.neck) {
    rotations.set(state.neck, deg(R.throatRollX * pose.throat * flutter, 0, R.neckZ * pose.chest));
    const swell = 1 + R.throatSwell * pose.throat * throatBuzz;
    scales.set(state.neck.bone, new THREE.Vector3(swell, swell, swell));
  }
  if (state.head) {
    rotations.set(state.head, deg(
      R.headTiltX * pose.tilt,
      R.headTiltY * pose.tilt,
      R.headSniffZ * pose.sniff + R.headInhaleZ * pose.inhale + R.headExhaleZ * pose.exhale,
    ));
    const flare = 1 + R.headFlare * pose.sniff + R.headInhaleFlare * pose.inhale;
    scales.set(state.head.bone, new THREE.Vector3(1 - R.headShorten * pose.sniff, flare, flare));
  }
  if (state.clavL) rotations.set(state.clavL, deg(0, R.clavicleY * pose.shoulders, 0));
  if (state.clavR) rotations.set(state.clavR, deg(0, -R.clavicleY * pose.shoulders, 0));

  // A uniformly scaled bone's joint children are scaled back so the arms and head keep their size; the head's flare is
  // left to what it carries (jaw, eyes).
  const uniform = new Map<THREE.Object3D, number>();
  for (const joint of [state.spine2, state.neck]) {
    const s = joint ? scales.get(joint.bone) : undefined;
    if (joint && s) uniform.set(joint.bone, s.x);
  }
  const touched = new Set<THREE.Object3D>([...[...rotations.keys()].map((j) => j.bone), ...scales.keys()]);
  for (const parent of uniform.keys()) for (const child of parent.children) if (state.bones.has(child)) touched.add(child);

  // Read every base first: a child's base must not see its parent's new write.
  const saved = new Map<THREE.Object3D, Saved>();
  for (const bone of touched) saved.set(bone, base(state, bone));

  const settled = rig.basePose.progress >= 1 ? rig.basePose.name : null;
  const torso = new Set([state.spine1, state.spine2]);
  for (const bone of touched) {
    const s = saved.get(bone)!;
    const q = _q.copy(s.baseQ);
    const joint = [...rotations.keys()].find((j) => j.bone === bone);
    if (joint) {
      if (torso.has(joint) && settled && pose.hold > 0 && !rig.getAdjustment(joint.name)) {
        // The performance takes the torso from the gait's idle breath: neutral -> base pose, eased in and out.
        _qp.copy(joint.neutralQ).multiply(rig.poseRotation(settled, joint.name));
        q.slerp(_qp, pose.hold);
      }
      q.multiply(_qp.setFromEuler(_e.copy(rotations.get(joint)!)));
    }
    const own = scales.get(bone);
    _s.copy(s.baseS);
    if (own) _s.multiply(own);
    const inherited = bone.parent ? uniform.get(bone.parent) : undefined;
    if (inherited) _s.divideScalar(inherited);
    bone.quaternion.copy(q);
    bone.scale.copy(_s);
    s.outQ.copy(bone.quaternion);
    s.outS.copy(bone.scale);
  }
  rig.model.updateMatrixWorld(true);
}
