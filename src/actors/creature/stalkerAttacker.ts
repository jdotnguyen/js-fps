import * as THREE from 'three';
import type { KillAttacker, KillAttackerBody, KillMoveOptions } from '../../ai/killAttacker.ts';
import type { P3 } from '../../ai/nav.ts';
import type { KillJoint } from '../../data/types/creatures.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import type { MoveMark } from './hybridGait.ts';
import { STALKER_DEF } from './stalker.ts';

/** The joint and side names a kill uses, taken from the kill system's own contract (the creature modules stay off the humanoid skeleton). */
type JointName = Parameters<KillAttackerBody['jointWorld']>[0];
type Side = Parameters<KillAttackerBody['bladePoint']>[0];

/**
 * The Stalker as a `mauled` kill's attacker (stalker-motion-and-kills D5): the kill system's walking, hauling and dragging
 * become the gait's scripted moves (or its upright charge above `RUN_SPEED`), attacker poses and performances become rig
 * poses and sequences, grips and follows read the creature's kill joint map (D6), and looks drive the rig's look-at.
 *
 * Facing crosses two conventions: the kill system's (humanoid: 0 faces -Z) and the gait's (0 faces +Z), half a turn apart.
 * Built on a loaded `Stalker`, it becomes the model's `driver`, so it runs whenever the model updates (D8).
 */

/** Above this (m/s) a walk is the upright charge (D3); at or below it, a scripted move stepping like the prowl. */
export const RUN_SPEED = 2.2;
/** Seconds between re-paths while following (D5). */
const FOLLOW_REPATH = 0.5;
/** Turning speed (rad/s) on the spot and into a walk's first leg. */
const TURN_RATE = 3.2;
/**
 * Attacker poses it walks backwards in, facing the way it came (the back-pedal drag: it faces the body it hauls).
 * Every other pose walks facing where it goes.
 */
const BACKPEDAL_POSES = new Set(['drag_backpedal', 'haul_pull']);
/** Spine joints the kill's `charge` leans forward, and the share of `lunge_reach`'s bend each takes at full charge. */
const LEAN_JOINTS = ['Bone_SM_Spine1_14', 'Bone_SM_Spine2_15'];
const LEAN_SHARE = 0.5;
/** Seconds the lean takes to go all the way in or out: a new `charge` eases there, so the torso (and a claw holding her) never pops. */
const LEAN_EASE = 0.2;
/** Seconds a claw takes to come onto what it holds, and to go back to its pose when it lets go. */
const REACH_BLEND = 0.25;
/**
 * The lowest a reaching grip point goes above its floor (m): the claw presses onto her, never through the floor (she is
 * drawn to the claw, so a claw free to follow her down would take them both under it).
 */
const REACH_FLOOR = 0.14;
/**
 * The share of a straight arm (shoulder to grip point) within which the claw reaches onto where she is. A grip taken from
 * further out (a grab from 2 m) anchors at the claw's own grip point instead, and the grip draws her in to it.
 */
const REACH_SHARE = 0.85;
/**
 * The wrist sits off the grip point as the hand was turned when it took hold; once the pose turns the hand another way
 * (a grip taken in the lunge, held through the drag) the claw would land off the part. Each frame, once the claw is fully
 * on and the last solve put the wrist on its target (so what is left is the offset, not an arm too short to reach), this
 * share of the last solve's miss corrects the wrist target (in its own frame, up to REACH_FIX_MAX m).
 */
const REACH_FIX = 0.2;
const REACH_FIX_MAX = 0.4;
/** The wrist is on its target (m): within this, a miss of the grip point is the offset's to correct. */
const REACH_ON_TARGET = 0.03;
/**
 * Where a lunge onto a grip brings the gripping claw, in its own frame (x to its left, z ahead; the right claw, mirrored
 * for the left): a low grab at arm's length in front of it, so what it holds lies ahead of it, never under its body (m).
 */
const LUNGE_GRIP = { x: -0.3, z: 0.95 };
/** The farthest a lunge onto a grip carries its root (m). A grip taken from further out draws her in to the claw instead. */
const LUNGE_MAX = 2.5;
/** How far (m) from its lunge grip the part may be when it lands and still be held where it is. */
const LUNGE_HOLD = 0.35;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

type Walk = { kind: 'move' | 'charge' | 'turn'; resolve: () => void; arriveYaw: number | null };

export class StalkerAttacker implements KillAttacker {
  readonly stalker: Stalker;
  readonly body: KillAttackerBody;
  private readonly joints: Partial<Record<JointName, KillJoint>>;
  private readonly pos = new THREE.Vector3();
  private floorY: number;
  private pose: string;
  private walk: Walk | null = null;
  private holdYaw: number | null = null;
  private look: (() => THREE.Vector3 | null) | null = null;
  private readonly lookAtPoint = new THREE.Vector3();
  private follow: { get: () => THREE.Vector3 | null; distance: number; t: number } | null = null;
  private perfDone: (() => void) | null = null;
  private lean = 0;
  /** The `charge` asked for: `lean` eases to it (LEAN_EASE). */
  private leanTo = 0;
  private rate = 1;
  /**
   * A gripping claw coming onto the part it holds (D5): which hand, the part's height, and how far its IK has taken over.
   * `anchor` is where it took hold and `wrist` the wrist's offset from the grip point then, both in its own frame (they
   * walk with it): she is drawn to the claw, so the claw keeps its place across and only comes down to her height.
   */
  private reaching: { hand: 'hand_L' | 'hand_R'; y: number | null; w: number; anchor: THREE.Vector3; wrist: THREE.Vector3; fix: THREE.Vector3; reanchor: boolean } | null = null;
  /**
   * A lunge onto a grip under way: the part it is going for (followed while she moves), and how far through the lunge it
   * is. The claw comes onto her as the body lands; until then the grip does not draw her (`gripReady`).
   */
  private lunging: { at: THREE.Vector3; t: number; dur: number } | null = null;
  /** A walk ordered while it lunged (a yank right after the grab): it sets off once the claw has hold of her. */
  private afterLunge: { at: P3; opts: KillMoveOptions; resolve: () => void } | null = null;
  private readonly baseStride: { prowl: number; charge: number };

  constructor(stalker: Stalker, joints: Partial<Record<JointName, KillJoint>> | undefined = STALKER_DEF.killJoints) {
    if (!joints) throw new Error('StalkerAttacker: the creature has no kill joint map (killJoints)');
    this.stalker = stalker;
    this.joints = joints;
    this.floorY = stalker.root.position.y;
    this.pose = STALKER_DEF.standPose ?? STALKER_DEF.heightPose;
    this.baseStride = { prowl: stalker.gait.params.prowlStride, charge: stalker.gait.params.chargeStride };
    stalker.driver = this;
    const self = this;
    const q = new THREE.Quaternion();
    const off = new THREE.Vector3();
    this.body = {
      get heading() {
        return wrap(self.gaitYaw() - Math.PI);
      },
      turnHeading: (h) => this.faceNow(h + Math.PI),
      jointWorld: (name, out = new THREE.Vector3()) => {
        const k = this.joints[name] ?? this.joints.chest!;
        const bone = this.stalker.rig.joint(k.joint).bone;
        bone.getWorldPosition(out);
        if (k.offset) out.add(off.set(...k.offset).applyQuaternion(bone.getWorldQuaternion(q)));
        return out;
      },
      setPose: (name, blend = 0.4) => {
        if (!this.stalker.rig.poseNames().includes(name)) return;
        this.pose = name;
        this.stalker.rig.setPose(name, blend);
        // A move under way (a lunge, a drag) settles in this pose, not the one held when it set off.
        this.stalker.gait.holdPose(name);
      },
      get charge() {
        return self.leanTo;
      },
      set charge(c: number) {
        self.setLean(c);
      },
      get gaitRate() {
        return self.rate;
      },
      set gaitRate(r: number) {
        self.rate = THREE.MathUtils.clamp(r, 0.4, 2.5);
        self.stalker.gait.params.prowlStride = self.baseStride.prowl / self.rate;
        self.stalker.gait.params.chargeStride = self.baseStride.charge / self.rate;
      },
      playPerformance: (name, opts = {}) => {
        if (!this.stalker.acts.names().includes(name)) return false;
        this.stalker.acts.play(name);
        this.perfDone = opts.onDone ?? null;
        return true;
      },
      stopPerformance: () => {
        this.stalker.acts.stop();
        this.perfDone = null;
      },
      beginKill: () => {
        this.stalker.busy = true;
        this.stalker.acts.stop();
        this.brake();
      },
      endKill: () => this.endKill(),
      get alive() {
        return true;
      },
      bladePoint: (side: Side, _fraction: number, out = new THREE.Vector3()) => this.body.jointWorld(side === 'L' ? 'hand_L' : 'hand_R', out),
    };
  }

  /** Its root on the floor: the gait's bob and flight are left out, so a kill's marks stay on the floor. */
  get position(): THREE.Vector3 {
    const r = this.stalker.root.position;
    return this.pos.set(r.x, this.floorY, r.z);
  }

  get busy(): boolean {
    return this.walk !== null && this.walk.kind !== 'turn';
  }

  /** The pose a kill last asked for (tests, the sandbox). */
  get heldPose(): string {
    return this.pose;
  }

  place(at: P3, yaw?: number): void {
    this.cancelWalk();
    this.dropAfterLunge();
    this.floorY = at.y;
    const s = yaw === undefined ? this.gaitYaw() : yaw + Math.PI;
    this.stalker.gait.placeAt(new THREE.Vector3(at.x, at.y, at.z), s);
    this.stalker.rig.setPose(this.pose, 0);
  }

  moveTo(at: P3, opts: KillMoveOptions = {}): Promise<void> {
    if (opts.instant) {
      this.place(at, opts.yaw);
      return Promise.resolve();
    }
    // The claw takes hold before anything moves it on: a walk ordered mid-lunge waits for the landing.
    if (this.lunging) {
      this.dropAfterLunge();
      return new Promise<void>((resolve) => (this.afterLunge = { at, opts, resolve }));
    }
    this.cancelWalk();
    const speed = Math.max(0.2, opts.speed ?? 1);
    const start = this.position.clone();
    const pts = (opts.track ?? opts.curve ?? []).map((p) => new THREE.Vector3(p.x, this.floorY, p.z));
    const end = new THREE.Vector3(at.x, this.floorY, at.z);
    if (pts.length === 0 || pts[pts.length - 1]!.distanceTo(end) > 0.01) pts.push(end);
    const arriveYaw = opts.yaw ?? this.holdYaw;
    return new Promise<void>((resolve) => {
      if (start.distanceTo(end) < 0.03 && pts.length === 1) {
        // Already there: only the facing is left to take.
        this.walk = { kind: 'move', resolve, arriveYaw: null };
        if (arriveYaw !== null) this.turnMove(arriveYaw + Math.PI);
        else this.arrive();
        return;
      }
      if (speed > RUN_SPEED) {
        this.walk = { kind: 'charge', resolve, arriveYaw };
        // A kill's run is timed: it faces its way at once (stalker-weight-and-clearance D4).
        this.stalker.gait.charge([start, ...pts], speed, { snapFacing: true });
        return;
      }
      this.walk = { kind: 'move', resolve, arriveYaw: null };
      this.stalker.gait.move(this.walkMarks(start, pts, speed, arriveYaw), { endPose: this.pose, acts: null });
    });
  }

  stopMove(): void {
    this.dropAfterLunge();
    if (!this.walk) return;
    this.cancelWalk();
    this.brake();
  }

  turnTo(yaw: number | null): void {
    this.holdYaw = yaw;
    if (yaw === null || this.busy) return;
    this.cancelWalk();
    this.turnMove(yaw + Math.PI);
  }

  lookAt(get: (() => THREE.Vector3 | null) | null): void {
    this.look = get;
    if (!get) this.stalker.rig.setLookTarget(null);
  }

  /** The head snap (D4): the gait turns its look there in 0.12 s with a tremble, over whatever the body is doing. */
  snap(at: THREE.Vector3): void {
    this.look = null;
    this.stalker.gait.snap(at.clone());
  }

  /**
   * While a kill's grip holds her, bring the gripping claw's grip point onto the part it holds (null: back to the pose).
   * The point is anchored once, where it took hold; after a null (a release, a slam's hold, a grip moving to another part)
   * the next point anchors it again, blending on from the weight the claw has.
   */
  reach(hand: 'hand_L' | 'hand_R', at: THREE.Vector3 | null): void {
    const r = this.reaching;
    if (r && r.hand !== hand) this.dropReach();
    if (!at) {
      if (this.reaching) {
        this.reaching.y = null;
        this.reaching.reanchor = true;
      }
      return;
    }
    if (!this.reaching || this.reaching.reanchor) {
      const root = this.stalker.root;
      root.updateMatrixWorld(true);
      const grip = this.body.jointWorld(hand, new THREE.Vector3());
      const wrist = this.stalker.rig.joint(this.joints[hand]!.joint).bone.getWorldPosition(new THREE.Vector3());
      const toLocal = root.quaternion.clone().invert();
      // Onto her where the arm reaches her; otherwise where the claw is, with her drawn in to it.
      const limb = this.stalker.rig.limb(hand === 'hand_L' ? 'arm.L' : 'arm.R');
      const shoulder = limb.root.bone.getWorldPosition(new THREE.Vector3());
      const onto = at.clone().setY(Math.max(at.y, this.floorY + REACH_FLOOR));
      const within = onto.distanceTo(shoulder) <= REACH_SHARE * this.armReach(hand);
      // Out of the arm's reach: it lunges onto her, claw first (or, too far for a lunge, she is drawn in to the claw).
      const lunge = !within && this.lungeOnto(hand, at);
      this.reaching = {
        hand,
        y: null,
        w: this.reaching?.w ?? 0,
        anchor: root.worldToLocal(within || lunge ? at.clone() : grip.clone()),
        wrist: wrist.sub(grip).applyQuaternion(toLocal),
        fix: new THREE.Vector3(),
        reanchor: false,
      };
    }
    this.reaching.y = Math.max(at.y, this.floorY + REACH_FLOOR);
    if (this.lunging) this.lunging.at.copy(at);
  }

  gripReady(hand: 'hand_L' | 'hand_R'): boolean {
    return !this.lunging || this.reaching?.hand !== hand;
  }

  /**
   * Lunge so the gripping claw comes down on `at` at arm's length in front of it (LUNGE_GRIP): an explosive scripted move
   * that turns it square to her on the way, landing in its held pose. The grip wins over a walk still under way (the
   * approach that brought it into reach): it stops walking and lunges, and she stays where she is. False (nothing started)
   * when the lunge would carry it further than LUNGE_MAX.
   */
  private lungeOnto(hand: 'hand_L' | 'hand_R', at: THREE.Vector3): boolean {
    const start = this.position.clone();
    const hx = hand === 'hand_L' ? -LUNGE_GRIP.x : LUNGE_GRIP.x;
    const reach = Math.hypot(hx, LUNGE_GRIP.z);
    const bearing = Math.atan2(at.x - start.x, at.z - start.z);
    const end = new THREE.Vector3(at.x - Math.sin(bearing) * reach, start.y, at.z - Math.cos(bearing) * reach);
    const travel = Math.hypot(end.x - start.x, end.z - start.z);
    if (travel > LUNGE_MAX) return false;
    const yaw0 = this.gaitYaw();
    const yaw = yaw0 + wrap(bearing - Math.atan2(hx, LUNGE_GRIP.z) - yaw0);
    const dur = THREE.MathUtils.clamp(0.28 + 0.1 * travel, 0.3, 0.5);
    // Explosive off the mark, easing into the landing.
    const along = (k: number) => start.clone().lerp(end, 1 - (1 - k) ** 2);
    const marks: MoveMark[] = [
      { t: 0, pos: start, yaw: yaw0 },
      { t: dur * 0.5, pos: along(0.5), yaw: yaw0 + (yaw - yaw0) * 0.8 },
      { t: dur, pos: end, yaw },
      { t: dur + 0.15, pos: end.clone(), yaw },
    ];
    if (this.walk) this.cancelWalk();
    this.walk = { kind: 'move', resolve: () => {}, arriveYaw: null };
    this.stalker.gait.move(marks, { endPose: this.pose, acts: null });
    this.stalker.gait.onCue?.('lunge', at.clone());
    this.lunging = { at: at.clone(), t: 0, dur };
    return true;
  }

  private readonly reachLength = new Map<string, number>();

  /** Shoulder to grip point along a straight arm (m): the arm's bones, then the wrist to the grip point. */
  private armReach(hand: 'hand_L' | 'hand_R'): number {
    let len = this.reachLength.get(hand);
    if (len === undefined) {
      const limb = this.stalker.rig.limb(hand === 'hand_L' ? 'arm.L' : 'arm.R');
      const chain = [limb.root, ...limb.hinges, limb.end].map((j) => j.bone.getWorldPosition(new THREE.Vector3()));
      len = 0;
      for (let i = 1; i < chain.length; i++) len += chain[i]!.distanceTo(chain[i - 1]!);
      len += this.body.jointWorld(hand, new THREE.Vector3()).distanceTo(chain.at(-1)!);
      this.reachLength.set(hand, len);
    }
    return len;
  }

  followTarget(get: (() => THREE.Vector3 | null) | null, distance = 1.6): void {
    this.follow = get ? { get, distance, t: 0 } : null;
  }

  /** Runs at the start of the model's update (its `driver`). */
  update(dt: number): void {
    this.updateFollow(dt);
    if (this.lean !== this.leanTo) {
      const step = dt / LEAN_EASE;
      this.applyLean(Math.abs(this.leanTo - this.lean) <= step ? this.leanTo : this.lean + Math.sign(this.leanTo - this.lean) * step);
    }
    if (this.look) {
      const p = this.look();
      if (p) {
        this.stalker.rig.setLookWeight(1);
        this.stalker.rig.setLookTarget(this.lookAtPoint.copy(p));
      } else {
        this.stalker.rig.setLookTarget(null);
      }
    }
    if (this.perfDone && !this.stalker.acts.playing) {
      const done = this.perfDone;
      this.perfDone = null;
      done();
    }
    if (this.walk) this.updateWalk();
  }

  /** After the gait, before the rig solves (the model's `late`): the reaching claw's arm IK, over the gait's own. */
  late(dt: number): void {
    const r = this.reaching;
    if (!r) return;
    const side = r.hand === 'hand_L' ? 'arm.L' : 'arm.R';
    const root = this.stalker.root;
    const l = this.lunging;
    if (l) {
      l.t += dt;
      // Landed: from here the claw holds on the part where it closed, in its own frame (she has not moved). If she shifted
      // out of its reach while it lunged (her pose turning from one beat's to the next), it holds at its lunge grip, arm's
      // length in front of it, and draws her the rest of the way.
      if (l.t >= l.dur) {
        root.updateMatrixWorld(true);
        const on = root.worldToLocal(l.at.clone());
        const lx = r.hand === 'hand_L' ? -LUNGE_GRIP.x : LUNGE_GRIP.x;
        if (Math.hypot(on.x - lx, on.z - LUNGE_GRIP.z) <= LUNGE_HOLD) r.anchor.set(on.x, 0, on.z);
        else r.anchor.set(lx, 0, LUNGE_GRIP.z);
        this.lunging = null;
        const next = this.afterLunge;
        this.afterLunge = null;
        if (next) void this.moveTo(next.at, next.opts).then(next.resolve);
      }
    }
    // Lunging, the claw closes on her over the lunge, arriving as the body lands.
    const blend = this.lunging ? Math.max(0.12, this.lunging.dur * 0.8) : REACH_BLEND;
    r.w = r.y !== null ? Math.min(1, r.w + dt / blend) : Math.max(0, r.w - dt / REACH_BLEND);
    if (r.y !== null) {
      // The IK places the wrist: where the grip point lands on the part, with the wrist where it was from the grip, less
      // what the last solve missed by (the bones still hold it).
      root.updateMatrixWorld(true);
      const grip = this.lunging ? this.lunging.at.clone() : root.localToWorld(r.anchor.clone());
      grip.y = r.y;
      // Lunging, it corrects over the lunge's second half too, so the claw closes on the part, not past it.
      const settled = this.lunging ? this.lunging.t >= this.lunging.dur * 0.5 : r.w >= 1;
      if (settled && this.stalker.rig.limb(side).lastError <= REACH_ON_TARGET) {
        const miss = grip.clone().sub(this.body.jointWorld(r.hand, new THREE.Vector3()));
        r.fix.addScaledVector(miss.applyQuaternion(root.quaternion.clone().invert()), REACH_FIX).clampLength(0, REACH_FIX_MAX);
      }
      const wrist = r.wrist.clone().add(r.fix).applyQuaternion(root.quaternion);
      this.stalker.rig.setLimbTarget(side, grip.add(wrist));
    }
    this.stalker.rig.setLimbWeight(side, r.w);
    if (r.w <= 0) this.dropReach();
  }

  private dropReach(): void {
    const r = this.reaching;
    if (!r) return;
    const side = r.hand === 'hand_L' ? 'arm.L' : 'arm.R';
    this.stalker.rig.setLimbWeight(side, 0);
    this.stalker.rig.setLimbTarget(side, null);
    this.reaching = null;
    this.lunging = null;
  }

  // ------------------------------------------------------------------ walking

  /**
   * A walk as timed marks: it turns into the first leg over its first half metre, keeps a steady speed through the
   * corners (facing each leg, or away from it in a back-pedal pose), and turns to `arriveYaw` (kill convention) on the spot.
   */
  private walkMarks(start: THREE.Vector3, pts: THREE.Vector3[], speed: number, arriveYaw: number | null): MoveMark[] {
    const back = BACKPEDAL_POSES.has(this.pose);
    const legYaw = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z) + (back ? Math.PI : 0);
    let yaw = this.gaitYaw();
    const marks: MoveMark[] = [{ t: 0, pos: start.clone(), yaw }];
    let t = 0;
    let from = start;
    pts.forEach((p, i) => {
      const len = from.distanceTo(p);
      if (len < 1e-3) return;
      const want = legYaw(from, p);
      const turn = Math.abs(wrap(want - yaw));
      if (i === 0 && turn > 0.2 && len > 0.4) {
        // Turn into the first leg as it sets off.
        const d = Math.min(0.5, len * 0.4);
        const mid = from.clone().lerp(p, d / len);
        t += d / speed + turn / (TURN_RATE * 2);
        marks.push({ t, pos: mid, yaw: want });
        t += (len - d) / speed;
      } else {
        t += len / speed + (i === 0 ? turn / TURN_RATE : 0);
      }
      yaw = want;
      marks.push({ t, pos: p.clone(), yaw });
      from = p;
    });
    if (arriveYaw !== null) {
      const s = arriveYaw + Math.PI;
      const turn = Math.abs(wrap(s - yaw));
      if (turn > 0.05) marks.push({ t: t + Math.max(0.15, turn / TURN_RATE), pos: from.clone(), yaw: s });
    }
    return marks;
  }

  /** Turn on the spot to a gait yaw, ending in the held pose. */
  private turnMove(s: number): void {
    const here = this.position.clone();
    const yaw = this.gaitYaw();
    const turn = Math.abs(wrap(s - yaw));
    if (!this.walk) this.walk = { kind: 'turn', resolve: () => {}, arriveYaw: null };
    else this.walk.kind = this.walk.kind === 'charge' ? 'move' : this.walk.kind;
    this.walk.arriveYaw = null;
    this.stalker.gait.move([{ t: 0, pos: here, yaw }, { t: Math.max(0.15, turn / TURN_RATE), pos: here.clone(), yaw: s }], { endPose: this.pose, acts: null });
  }

  /** Face a gait yaw at once (a kill route's steering): a move that has nowhere to go settles the feet under it. */
  private faceNow(s: number): void {
    this.stalker.gait.move([{ t: 0, pos: this.position.clone(), yaw: s }], { endPose: this.pose, acts: null });
  }

  /** Stop where it is and settle into the living stand, holding its pose. */
  private brake(): void {
    const g = this.stalker.gait;
    if (g.mode === 'standing' || g.mode === 'settling') return;
    this.stalker.gait.move([{ t: 0, pos: this.position.clone(), yaw: this.gaitYaw() }], { endPose: this.pose, acts: null });
  }

  private updateWalk(): void {
    const w = this.walk!;
    const mode = this.stalker.gait.mode;
    const travelling = mode === 'move' || mode === 'charge' || mode === 'bound' || mode === 'prowl';
    if (travelling) return;
    if (w.kind === 'charge') {
      // The charge settles in its stand pose: take the held pose back, and the facing it was asked to arrive in.
      this.stalker.rig.setPose(this.pose, 0.3);
      if (w.arriveYaw !== null) {
        this.turnMove(w.arriveYaw + Math.PI);
        return;
      }
    }
    this.arrive();
  }

  private arrive(): void {
    const w = this.walk;
    this.walk = null;
    w?.resolve();
  }

  /** A new order replaces the walk under way: its promise resolves (as a stopped humanoid walk's does). */
  private cancelWalk(): void {
    const w = this.walk;
    this.walk = null;
    w?.resolve();
  }

  private updateFollow(dt: number): void {
    const f = this.follow;
    if (!f) return;
    f.t -= dt;
    if (f.t > 0) return;
    f.t = FOLLOW_REPATH;
    const p = f.get();
    if (!p) return;
    const here = this.position;
    const d = Math.hypot(p.x - here.x, p.z - here.z);
    if (d <= f.distance + 0.3) return;
    const k = (d - f.distance) / d;
    const to = { x: here.x + (p.x - here.x) * k, y: this.floorY, z: here.z + (p.z - here.z) * k };
    void this.moveTo(to, { speed: 1.2 });
  }

  private setLean(c: number): void {
    this.leanTo = THREE.MathUtils.clamp(c, 0, 1);
  }

  private applyLean(c: number): void {
    this.lean = c;
    const rig = this.stalker.rig;
    for (const j of LEAN_JOINTS) {
      if (this.lean <= 0) rig.setAdjustment(j, null);
      else rig.setAdjustment(j, new THREE.Quaternion().slerp(rig.poseRotation('lunge_reach', j), this.lean * LEAN_SHARE));
    }
  }

  private dropAfterLunge(): void {
    const w = this.afterLunge;
    this.afterLunge = null;
    w?.resolve();
  }

  private endKill(): void {
    this.cancelWalk();
    this.dropAfterLunge();
    this.follow = null;
    this.look = null;
    this.holdYaw = null;
    this.perfDone = null;
    this.dropReach();
    this.stalker.acts.stop();
    this.stalker.rig.setLookTarget(null);
    this.setLean(0);
    this.body.gaitRate = 1;
    this.pose = STALKER_DEF.standPose ?? STALKER_DEF.heightPose;
    this.stalker.rig.setPose(this.pose, 0.4);
    this.brake();
    this.stalker.busy = false;
  }

  /** The gait's facing (0 faces +Z), read off the root. */
  private gaitYaw(): number {
    return this.stalker.root.rotation.y;
  }
}
