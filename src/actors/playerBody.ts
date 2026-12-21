import * as THREE from 'three';
import { Humanoid, type HumanoidContext } from './humanoid.ts';
import { detailMinaArms } from './minaHands.ts';
import type { CastLook } from './castLooks.ts';
import type { JointName } from './skeleton.ts';

/**
 * The player's own body under the first-person camera (first-person-body spec, openspec player-body-in-game D1, D2): a
 * named character's `Humanoid` placed at the player's feet, its legs turned toward the movement, turning in place when
 * the view gets far enough past it, anchored so its neck sits just behind the eye, with the head and neck (and, while
 * the viewmodel shows its own arms, the upper arms) collapsed. The game session and the body sandbox both drive it, so
 * the rules live here once.
 */

const DEG = Math.PI / 180;
const TINY = 1e-4;
/** Feet moved further than this (m) between two updates: a spawn, load or teleport, so the body is put there at once. */
const SNAP_DISTANCE = 1.5;
/** Ground speed (m/s) above which the body walks rather than stands. */
const MOVING_SPEED = 0.25;

export interface PlayerBodyTuning {
  /** How far behind the eye (m, horizontally along the view) the neck bone is kept. */
  neckBack: number;
  /** The most the legs turn away from the view toward the movement (rad). 0: the legs always face the view. */
  maxTwist: number;
  /** Moving more than this far from the view (rad), the body backpedals: the legs face the reversed direction. */
  backpedal: number;
  /** Standing still, the body turns in place once the view is this far past it (rad). */
  idleTwist: number;
  /** How fast it turns in place (rad/s). */
  idleTurnRate: number;
  /** The view may never be further than this past the body (rad); the body is dragged round. */
  maxLag: number;
}

export const PLAYER_BODY_TUNING: Readonly<PlayerBodyTuning> = {
  neckBack: 0.02,
  maxTwist: 70 * DEG,
  backpedal: 110 * DEG,
  idleTwist: 55 * DEG,
  idleTurnRate: 4,
  maxLag: 85 * DEG,
};

/** The eye nod (m, `Player.eyeNod`) that goes with a body under the camera (player-body-in-game D3). */
export const PLAYER_EYE_NOD = 0.16;

/** A turn in place stops once the body is this close to the view (rad). */
export const TURN_IN_PLACE_DONE = 3 * DEG;

/** What the body reads from the player each frame. */
export interface PlayerBodyView {
  /** The player's feet (world). */
  x: number;
  y: number;
  z: number;
  /** Horizontal velocity (m/s). */
  vx: number;
  vz: number;
  grounded: boolean;
  /** View yaw (rad; 0 looks down -Z). */
  yaw: number;
  /** The camera is the player's eye: head and neck collapse (false in the debug fly camera, which shows the whole body). */
  firstPerson: boolean;
  /** The current act or a visible viewmodel requires both first-person upper arms to collapse. */
  armsHidden: boolean;
  /** Use the cast chair pose for an explicit seated view. */
  seated?: boolean;
  /** Drawn at all (false while downed, dead or outside play). It keeps updating either way. */
  shown: boolean;
  /** The body sandbox's placement knobs (not used in the game): pushed back this far (m) before the anchor, default 0. */
  back?: number;
  /** The sandbox's neck anchor weight: 1 (default) moves the neck fully to `neckBack` behind the eye, 0 leaves it at the feet. */
  anchor?: number;
}

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The heading the legs face while moving at (`vx`, `vz`) with the view at `yaw`: toward the movement, at most `maxTwist`
 * from the view. Moving more than `backpedal` from the view, they face the reversed direction (the walk plays backwards).
 */
export function legFacing(yaw: number, vx: number, vz: number, t: Pick<PlayerBodyTuning, 'maxTwist' | 'backpedal'>): number {
  let rel = wrap(Math.atan2(-vx, -vz) - yaw);
  if (Math.abs(rel) > t.backpedal) rel = wrap(rel - Math.PI);
  return yaw + THREE.MathUtils.clamp(rel, -t.maxTwist, t.maxTwist);
}

/**
 * Standing still: the body stays put while the view turns, then turns in place to catch up once the view is more than
 * `idleTwist` past it, until it is within `TURN_IN_PLACE_DONE`. `lag` is the view's angle past the body (yaw − heading).
 * Returns the heading change for this step and whether the turn carries on.
 */
export function turnInPlace(lag: number, turning: boolean, dt: number, t: Pick<PlayerBodyTuning, 'idleTwist' | 'idleTurnRate'>): { step: number; turning: boolean } {
  lag = wrap(lag);
  if (Math.abs(lag) > t.idleTwist) turning = true;
  if (!turning) return { step: 0, turning };
  const step = Math.sign(lag) * Math.min(Math.abs(lag), t.idleTurnRate * dt);
  return { step, turning: Math.abs(lag - step) >= TURN_IN_PLACE_DONE };
}

/** The heading nearest `heading` that keeps the view at `yaw` no more than `maxLag` past the body. */
export function limitLag(yaw: number, heading: number, maxLag: number): number {
  const lag = wrap(yaw - heading);
  return Math.abs(lag) > maxLag ? yaw - Math.sign(lag) * maxLag : heading;
}

const HEAD: readonly JointName[] = ['neck', 'head'];
const ARMS: readonly JointName[] = ['upperArm_L', 'upperArm_R'];

export class PlayerBody {
  readonly humanoid: Humanoid;
  /** Shared by reference: the sandbox's sliders write it. */
  readonly tuning: PlayerBodyTuning;
  /** Turning in place to catch up with the view. */
  turningInPlace = false;
  /** The view's angle past the body after the last update (rad). */
  lag = 0;
  /** How far the neck bone was ahead of the eye (m, along the view) before the anchor moved it, last update. */
  neckAhead = 0;

  private seated = false;
  private readonly moveDir = new THREE.Vector3();
  private readonly fwd = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly lastFeet = new THREE.Vector3(Infinity, 0, 0);

  constructor(look: CastLook, ctx: HumanoidContext, tuning: PlayerBodyTuning = { ...PLAYER_BODY_TUNING }) {
    this.tuning = tuning;
    this.humanoid = new Humanoid({ ...look, role: 'npc', pose: 'idle' }, ctx);
    if (look.profile === 'mina' && look.model === 'assistant') detailMinaArms(this.humanoid);
    // D2: no shadow from any light, so the chest flashlight is never blocked and no headless shadow falls on the walls.
    this.humanoid.setCastsShadow(false);
    this.humanoid.group.name = 'playerBody';
  }

  get group(): THREE.Group {
    return this.humanoid.group;
  }

  /**
   * Steer, animate and place the body for this frame (D2: update, then the neck anchor, then the hidden bones). A frozen
   * scene (`dt` 0, D9) leaves it as it is, only following `shown`, unless it has yet to be put at the feet (the first frame,
   * or a load or spawn while frozen): then it is placed there.
   */
  update(dt: number, v: PlayerBodyView): void {
    const h = this.humanoid;
    const t = this.tuning;
    this.fwd.set(-Math.sin(v.yaw), 0, -Math.cos(v.yaw));
    const snap = this.lastFeet.distanceTo(this.tmp.set(v.x, v.y, v.z)) > SNAP_DISTANCE;
    const poseChange = this.seated !== !!v.seated;
    if (poseChange) {
      this.seated = !!v.seated;
      h.setPose(this.seated ? 'sit_idle' : 'idle', 0);
    }
    if (dt <= 0 && !snap && !poseChange) {
      h.group.visible = v.shown;
      return;
    }
    if (snap) {
      h.group.position.set(v.x, v.y, v.z);
      h.setHeading(v.yaw);
      this.turningInPlace = false;
    }
    this.lastFeet.set(v.x, v.y, v.z);
    dt = Math.max(0, dt);

    const speed = Math.hypot(v.vx, v.vz);
    if (speed > MOVING_SPEED && v.grounded) {
      const face = legFacing(v.yaw, v.vx, v.vz, t);
      h.steer(this.moveDir.set(v.vx, 0, v.vz), dt, { maxSpeed: speed, face, turnRate: 12, accel: 14 });
      this.turningInPlace = false;
    } else {
      h.steer(null, dt);
      const turn = turnInPlace(v.yaw - h.group.rotation.y, this.turningInPlace, dt, t);
      this.turningInPlace = turn.turning;
      if (turn.step !== 0) h.turnHeading(h.group.rotation.y + turn.step);
    }
    const limited = limitLag(v.yaw, h.group.rotation.y, t.maxLag);
    if (limited !== h.group.rotation.y) h.turnHeading(limited);
    this.lag = wrap(v.yaw - h.group.rotation.y);

    h.group.position.set(v.x, v.y, v.z).addScaledVector(this.fwd, -(v.back ?? 0));
    // No camera position: the humanoid's distance switch would turn its shadows back on (D2).
    h.update(dt);
    // Neck anchor: shift the whole body so the neck bone sits `neckBack` behind the eye, whatever the clip does with the
    // torso. A jog's forward lean otherwise carries the shoulders under or past the eye, and you look down at the back.
    h.group.updateMatrixWorld(true);
    const neck = h.jointWorld('neck', this.tmp);
    const anchor = v.anchor ?? 1;
    h.group.position.x += (v.x - this.fwd.x * t.neckBack - neck.x) * anchor;
    h.group.position.z += (v.z - this.fwd.z * t.neckBack - neck.z) * anchor;
    this.neckAhead = (neck.x - v.x) * this.fwd.x + (neck.z - v.z) * this.fwd.z;

    for (const j of HEAD) h.bones[j].scale.setScalar(v.firstPerson ? TINY : 1);
    for (const j of ARMS) h.bones[j].scale.setScalar(v.firstPerson && v.armsHidden ? TINY : 1);
    // Held items made since the last frame cast no shadow either.
    h.group.traverse(noShadow);
    h.group.visible = v.shown;
  }

  dispose(): void {
    this.humanoid.group.removeFromParent();
    this.humanoid.dispose();
  }
}

function noShadow(o: THREE.Object3D): void {
  o.castShadow = false;
}
