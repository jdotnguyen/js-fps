import * as THREE from 'three';
import { ENEMY_WALK_SPEED, Humanoid, type HumanoidContext, type HumanoidSpec } from '../actors/humanoid.ts';
import { DEFAULT_MOTOR, moveBody, type ColliderQuery, type MotorConfig, type MotorState } from '../actors/motor.ts';
import { SLAM } from '../actors/slam.ts';
import type { Rng } from '../core/rng.ts';
import type { EnemyVariant, EnemyVariantId } from './enemyData.ts';
import { HuntState, type HuntCue } from './hunt.ts';
import type { Navigator, P3 } from './nav.ts';
import { Memory, PERCEPTION, canSee, type SenseSource } from './perception.ts';

/**
 * One enemy (ADR-0007): a Humanoid body (ADR-0006) driven by a small state machine, moved through
 * the same collision motor as the player and the squad.
 *
 * dormant (idle / wander) -> alerted (groan) -> chase (path to the target, lurch bursts)
 *   -> windup (telegraph) -> strike (swipe, bite or grab) -> recover -> chase
 * plus search (go to the last known position), grab (holding the player), stagger, playDead,
 * waking (getting up), dead. Crawl, drag, blind and bite-only come from the body's damage
 * locomotion (ADR-0006/0019) and change speed, reach and which attacks are possible.
 * Heroes (ADR-0021) never lurch and attack with the slam through `Humanoid.tryAttack`.
 *
 * Perception runs every THINK seconds, staggered across enemies; steering runs every step but
 * allocates nothing (ADR-0015).
 */

export type EnemyState =
  | 'dormant'
  | 'alerted'
  | 'chase'
  | 'search'
  | 'windup'
  | 'recover'
  | 'grab'
  | 'latch'
  | 'stagger'
  | 'playDead'
  | 'waking'
  | 'dropping'
  | 'dead';

/** `latch`: a crawler or dragger holding a squadmate's leg (squad-hit-reactions D1, D6). */
export type AttackKind = 'swipe' | 'bite' | 'grab' | 'slam' | 'latch';

/** Something enemies hunt: the player or a squadmate (ADR-0011). */
export interface EnemyTarget {
  readonly id: string;
  readonly kind: 'player' | 'squad';
  /** Feet position (live). */
  feet(out: THREE.Vector3): THREE.Vector3;
  alive(): boolean;
  /** Threat weight (ADR-0007/0011): player 1.0, teammate 0.6, working teammate 0.9. */
  weight(): number;
  /** Raw enemy damage (difficulty scaling is the target's business, e.g. Vitals). */
  /** `side` is the attacker's arm that struck: set for swipes and grab ticks. */
  hurt(amount: number, from: THREE.Vector3, kind: AttackKind, side?: 'L' | 'R'): void;
  /** Push away along the normalised flat direction (dx, dz) at `speed` m/s (hero slam). */
  knock?(dx: number, dz: number, speed: number): void;
  /** Flashlight on, or otherwise easy to see. */
  lit?(): boolean;
  /** Is world point `p` inside this target's flashlight beam ("shining at enemies alerts them")? */
  inBeam?(p: THREE.Vector3): boolean;
  /** Flat view direction (play-deads wake when the player turns away). */
  view?(out: THREE.Vector3): THREE.Vector3;
  /** Grab support (the player, squadmates): start a grab from `source` by enemy `by`; false if not possible now. */
  grab?(source: THREE.Vector3, by?: string): boolean;
  isGrabbed?(): boolean;
  releaseGrab?(): void;
  /**
   * Leg-latch support (squadmates only, squad-hit-reactions D6, D13): a crawler (`crawl`) or dragger (`drag`) enemy `by`
   * takes hold of the leg nearest `from`; false if not possible now. Jay's target has none, so crawlers only bite him.
   */
  latch?(by: string, from: THREE.Vector3, mode: 'crawl' | 'drag'): boolean;
  isLatched?(): boolean;
  /** The latch ended (stomp, shots, death, the mate going down): `reason` as for grabs. */
  releaseLatch?(reason: 'escaped' | 'shot' | 'died' | 'cleared'): void;
  /** Where the held leg's ankle (crawl) or shin (drag) is now, world space, or null if he has no such leg to hold. */
  latchPoint?(out: THREE.Vector3): THREE.Vector3 | null;
  /** Before a latch: his ankle nearer `from` (world), the one a latcher goes for (D13); null if none. */
  latchAim?(from: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 | null;
  /** A dragger's pull: drop to one knee for a moment (D6). */
  pullDown?(): void;
}

/** What an enemy needs from its director. */
export interface EnemyHost {
  readonly nav: Navigator;
  readonly colliders: ColliderQuery;
  readonly rng: Rng;
  readonly targets: readonly EnemyTarget[];
  /** Bumped whenever a door opens or closes: paths are recomputed. */
  readonly navEpoch: number;
  /** Lurch interval multiplier from difficulty (ADR-0008 `enemyLurchInterval`). */
  readonly lurchScale: number;
  /** The enemy currently holding the player, if any (one at a time). */
  grabber: Enemy | null;
  /**
   * The enemy holding (grabbing or latched onto) a target, by target id (squad-hit-reactions D4): one per target. The
   * player's is `grabber`.
   */
  holderOf(targetId: string): Enemy | null;
  setHolder(targetId: string, e: Enemy | null): void;
  /** Is any squadmate grabbed now? Only one is held at a time (D4). */
  squadGrabbed(): boolean;
  /** A crawler or dragger took hold of a squadmate's leg, and let go (D6). */
  onLatch?(e: Enemy): void;
  onLatchEnd?(e: Enemy, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void;
  blocked(a: P3, b: P3): boolean;
  onAlert(e: Enemy, source: SenseSource): void;
  onAttack(e: Enemy, target: EnemyTarget, kind: AttackKind, amount: number): void;
  onGrab(e: Enemy): void;
  onGrabEnd(e: Enemy, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void;
  onDied(e: Enemy): void;
  onSlam(e: Enemy, at: THREE.Vector3): void;
  /** A dropping enemy hit the floor after falling `height` m (enemy-encounters: a heard and felt landing). */
  onLand?(e: Enemy, height: number): void;
  /** A hunter started a burst or coiled to lunge (blade-creature-aggression D8: its shrieks). */
  onHunt?(e: Enemy, cue: HuntCue): void;
}

export interface EnemyInit {
  id: string;
  variant: EnemyVariantId;
  tuning: EnemyVariant;
  group: string | null;
  /** Feet position and facing. */
  pos: P3;
  yaw: number;
  spec: HumanoidSpec;
  /**
   * Spawn style: lie as a corpse until disturbed, come out of a vent / ceiling (prone, then up), or drop from the
   * spawn point to the floor at `dropTo` (world y) and get up from the landing; or lie in `pose` and get up at once.
   */
  start?: 'stand' | 'playDead' | 'emerge' | 'drop' | 'rise';
  dropTo?: number;
  pose?: string;
  /** With `start: 'rise'`: the pose sequence it gets up with (default: the captured rise for how it lies). */
  rise?: string;
}

/** Fall acceleration for a dropping enemy (m/s²). */
const DROP_GRAVITY = 9.81;

/** Perception interval (s). */
export const THINK = 0.2;
/** Repath interval (ADR-0007: 0.5 s, or when a door changes). */
export const REPATH = 0.5;
const MOTOR: MotorConfig = { ...DEFAULT_MOTOR, radius: 0.3 };
const WAYPOINT_REACHED = 0.5;
/** Seconds one with an opening charge takes to rouse. */
const CHARGE_ROUSE_S = 0.1;
/** Stand off this close to the target instead of walking into it. */
const STAND_OFF = 0.75;
/** How long an enemy may make no progress before it gives up its path and sidesteps (DoD: < 2 s stuck). */
const STUCK_TIME = 1.0;
/**
 * Crawlers and draggers bite low and close. A floor body lies forward of its origin (the fall tips it over its feet, so its
 * head is about 1.5 m ahead of it): its reach and stand-off count from its head end, not its origin (squad-hit-reactions D13).
 */
const CRAWL_REACH = 0.75;
/** A crawler or dragger stops closing once its head end is this near the target's feet (D13). */
export const CRAWL_STANDOFF = 0.5;
/** A floor body's pelvis keeps at least this far from its target's feet, whatever happens (D13; the latch-contact test). */
export const CRAWL_ROOT_MIN = 0.85;
/** The separation circle of a floor body sits this far back from its head end (its radius is the body's footprint). */
const CRAWL_SEP_BACK = 0.16;
/** Squadmates are grabbed at this share of the variant's grab chance on Jay (D4). */
export const SQUAD_GRAB_SHARE = 0.5;
/** The leg latch (D6, D13): the low reach (s), grip (s), pull-in (s), bite and claw ticks (s), dragger pull (s). */
export const LATCH = { reach: 0.45, grip: 0.15, pullIn: 0.3, biteEvery: 0.6, clawEvery: 0.5, pullAt: 1.2, release: 0.25 } as const;
/**
 * Most a target's feet may be above or below the enemy's for an attack to start or land: Jay on a 1 m crate is
 * in reach, anyone through a floor or ceiling (every gap in the slice is 3.2 m or more) is not.
 */
export const REACH_DY = 1.2;
/** Damage taken while holding the player that makes the grabber let go (a teammate shooting it off). */
export const GRAB_BREAK_DAMAGE = 30;
const GRAB_TICK = 0.25;
/** The latch hand sits this far out from the bone toward the latcher (m): on the skin, not in it (D13). */
const LATCH_CONTACT = 0.07;
/** A latcher's head keeps this far from the held mate's feet (flat, m): clear of his shins and the held foot (D13). */
const LATCH_HEAD_CLEAR = 0.34;
/** Where a latcher's head end heads for: this far short of the ankle it means to hold (m, D13). */
const LATCH_APPROACH = 0.32;
/** How far ahead of the hunter its lunge strikes, and lands short of its target (m, blade-creature-aggression D4). */
const LUNGE_REACH = 0.6;
/** The weave leans the route toward a point this far ahead and this far out (amplitude over lookahead), probed this far. */
const WEAVE_LOOKAHEAD = 2;
const WEAVE_PROBE = 1.2;
/** How fast the hunter twists toward its target while falling and kneeling (rad/s). */
const LANDING_TURN = 4;
/** Limp (ADR-0019, 0.4 at the threshold up to 1) at which lurch bursts stop. */
export const LIMP_NO_LURCH = 0.7;

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpEye: P3 = { x: 0, y: 0, z: 0 };
const tmpAim: P3 = { x: 0, y: 0, z: 0 };

export class Enemy {
  readonly id: string;
  readonly variant: EnemyVariantId;
  readonly tuning: EnemyVariant;
  readonly group: string | null;
  readonly body: Humanoid;
  readonly motor: MotorState;
  readonly memory = new Memory();
  state: EnemyState = 'dormant';
  /** Seconds in the current state. */
  stateT = 0;
  target: EnemyTarget | null = null;
  /** Planned feet position after steering, before separation and collision (the director fills it). */
  readonly planned = new THREE.Vector3();
  /** Seconds since death (corpse fade order). */
  deadFor = 0;
  /** Damage taken while grabbing (shot off at GRAB_BREAK_DAMAGE). */
  grabDamage = 0;
  /** Free-form debug text: why the last decision was made. */
  note = '';
  /**
   * A set piece's errand (ep04-priya-arm-fight D3): follow the navmesh to `goal` at `speed` m/s, then turn to `face`,
   * without chasing or striking. A stagger still plays. Set it with `setErrand`.
   */
  errand: { goal: THREE.Vector3; speed: number; face?: P3 } | null = null;
  /**
   * Held still by a set piece (`EnemyDirector.holdGroup`; ep03-left-outside D8, the risen standing in the dark): no idle
   * groan, and nobody's target, until it is let go.
   */
  still = false;
  /** The R06 hunter's hunt (blade-creature-aggression), or null for every other variant. */
  readonly hunt: HuntState | null;

  private readonly home = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly opts: { maxSpeed?: number; turnRate?: number; accel?: number } = {};
  private readonly desired = new THREE.Vector3();
  private readonly goal = new THREE.Vector3();
  private readonly targetFeet = new THREE.Vector3();
  private readonly lastPos = new THREE.Vector3();
  private readonly pathGoal = new THREE.Vector3(Infinity, 0, 0);
  private path: P3[] | null = null;
  private pathIndex = 0;
  private pathEpoch = -1;
  private repathT = 0;
  private thinkT: number;
  private lurchT: number;
  private lurchLeft = 0;
  private attackCd = 0;
  private stuckT = 0;
  private sidestepT = 0;
  private sidestepSign = 1;
  private wanderT: number;
  private wandering = false;
  private stateDur = 0;
  private grabTick = 0;
  private strikeSide: 'L' | 'R' = 'R';
  /**
   * A floor body's head end from its origin (flat, world; zero standing): its reach, stand-off and separation count from
   * there (squad-hit-reactions D13).
   */
  readonly headOff = new THREE.Vector3();
  /** This windup ends in a leg latch, not a bite (D6). */
  private latchWindup = false;
  private latchTick = 0;
  private latchPulled = false;
  /** Damage taken while latched (shot off at GRAB_BREAK_DAMAGE, as a grab). */
  private latchDamage = 0;
  private readonly latchAt = new THREE.Vector3();
  /**
   * An opening charge (enemy-encounters, a spawn point's `charge`): pursuit at this speed (m/s) on a running gait, with no
   * lurch pauses, until the first attack, a stagger, a lost leg or a lost target ends it for good. 0: none (every other enemy).
   */
  private openingCharge = 0;
  /** Floor a dropping enemy lands on, and the height it fell from. */
  private dropTo = 0;
  private dropFrom = 0;

  constructor(init: EnemyInit, ctx: HumanoidContext, rng: Rng, thinkOffset: number) {
    this.id = init.id;
    this.variant = init.variant;
    this.tuning = init.tuning;
    this.group = init.group;
    this.body = new Humanoid(init.spec, ctx);
    this.motor = { x: init.pos.x, y: init.pos.y, z: init.pos.z, vy: 0, grounded: true };
    this.body.group.position.set(init.pos.x, init.pos.y, init.pos.z);
    this.body.setHeading(init.yaw);
    this.body.group.updateMatrixWorld(true);
    this.home.set(init.pos.x, init.pos.y, init.pos.z);
    this.lastPos.copy(this.home);
    this.planned.copy(this.home);
    this.thinkT = thinkOffset;
    this.lurchT = rng.range(init.tuning.lurch[2], init.tuning.lurch[3]);
    this.wanderT = rng.range(1, 5);
    // The hunter (design D1, D5): its own random stream and its motion style. Nothing here runs for other variants.
    const hunt = init.tuning.hunt;
    this.hunt = hunt ? new HuntState(hunt, rng.fork('hunt')) : null;
    if (hunt) this.body.setHuntStyle(hunt.style);
    const start = init.start ?? 'stand';
    if (start === 'playDead') {
      this.body.playDead(rng.pick(['corpseProne', 'corpseSupine', 'corpseSide']));
      this.setState('playDead');
    } else if (start === 'emerge') {
      this.body.playDead('corpseProne');
      this.body.getUp();
      this.setState('waking');
    } else if (start === 'rise') {
      this.body.playDead(init.pose ?? 'corpseProne');
      this.body.getUp(init.rise);
      this.setState('waking');
    } else if (start === 'drop') {
      // Out of the vent belly first: falls flat, hits the deck, then gets up from the landing. The hunter falls with its legs
      // drawn up instead, to land on its knees (blade-creature-aggression design D6).
      this.body.playDead(hunt?.landing?.fall ?? 'corpseProne');
      this.dropFrom = init.pos.y;
      this.dropTo = Math.min(init.dropTo ?? init.pos.y, init.pos.y);
      this.motor.grounded = false;
      this.setState('dropping');
    }
  }

  // ---------------------------------------------------------------- queries (squad agent API)

  get position(): THREE.Vector3 {
    return this.body.group.position;
  }

  get alive(): boolean {
    return this.state !== 'dead';
  }

  /** Holding the player (teammates should shoot its arms: ADR-0007/0011). */
  get grabbing(): boolean {
    return this.state === 'grab';
  }

  get hero(): boolean {
    return this.body.spec.hero === true;
  }

  /** Holding a squadmate's leg (squad-hit-reactions D6). */
  get latching(): boolean {
    return this.state === 'latch';
  }

  /** The id of the target this enemy grabs or holds by the leg, or null. */
  get holding(): string | null {
    return this.state === 'grab' || this.state === 'latch' ? (this.target?.id ?? null) : null;
  }

  /** Seconds into the latch (0 when not latched): reach is over, then grip, pull-in, bite (D13). */
  get latchT(): number {
    return this.state === 'latch' ? this.stateT : 0;
  }

  /** Moves under its own steering (separation pushes it); play-deads and corpses are immovable. */
  get mobile(): boolean {
    const s = this.body.state;
    return this.state !== 'dead' && this.state !== 'playDead' && this.state !== 'dropping' && (s === 'alive' || s === 'falling' || s === 'gettingUp');
  }

  /** Awake and hunting (counts as "in combat"). */
  get engaged(): boolean {
    return this.state === 'chase' || this.state === 'windup' || this.state === 'recover' || this.state === 'grab' || this.state === 'latch' || this.state === 'alerted' || this.state === 'stagger';
  }

  // ---------------------------------------------------------------- control

  /** Send this enemy on an errand, or end it (null). An errand ends a wind-up before its blow lands, and wakes a dormant enemy (so doors open for it). */
  setErrand(errand: { goal: THREE.Vector3; speed: number; face?: P3 } | null): void {
    this.errand = errand;
    if (errand && (this.state === 'windup' || this.state === 'recover' || this.state === 'alerted' || this.state === 'dormant')) {
      this.body.windupSide = null;
      this.setState('chase');
    }
  }

  setState(s: EnemyState, duration = 0): void {
    // The opening charge lasts through the groan and the chase only: an attack, stagger, grab or lost target ends it.
    if (s !== 'alerted' && s !== 'chase') this.openingCharge = 0;
    this.state = s;
    this.stateT = 0;
    this.stateDur = duration;
  }

  /** Give this enemy an opening charge at `speed` m/s (see `openingCharge`); the hunter and heroes keep their own approach. */
  chargeOnSpawn(speed: number): void {
    if (this.hunt || this.variant === 'hero') return;
    this.openingCharge = Math.max(0, speed);
  }

  /** Still on its opening charge (tests, debug). */
  get charging(): boolean {
    return this.openingCharge > 0;
  }

  /** Hear or be told about something at `p` (noise, an ally's alert, a script). */
  sense(p: P3, source: SenseSource, targetId: string | null, host: EnemyHost): void {
    if (this.state === 'dead') return;
    if (this.state === 'playDead') {
      // Only gunfire close by or being shot wakes a play-dead; distant noise does not.
      if (source !== 'touch') return;
      this.wake();
      return;
    }
    this.memory.sense(p, source, targetId);
    if (targetId) this.target = host.targets.find((t) => t.id === targetId) ?? this.target;
    if (this.state === 'dormant' || this.state === 'search') this.alert(host, source);
  }

  /**
   * Stagger (shove, shotgun blast, lost limb): stop, no attack, then back to the chase. A hunter is not staggered again by
   * hits for its stagger cooldown (design D7); `force` (a broken or escaped grab) staggers it anyway.
   */
  stagger(seconds: number, host: EnemyHost, force = false): void {
    if (this.state === 'dead' || this.state === 'playDead' || this.state === 'waking' || this.state === 'dropping') return;
    const H = this.hunt;
    if (H) {
      if (!force && H.staggerCd > 0) return;
      H.staggered();
      this.endLunge();
    }
    this.body.stagger(seconds);
    if (this.state === 'grab') this.endGrab(host, 'shot');
    if (this.state === 'latch') this.endLatch(host, 'shot');
    this.setState('stagger', seconds);
    this.body.charge = 0;
  }

  /** Get up from playing dead (player close, turned away, shot, or scripted). */
  wake(): void {
    if (this.state !== 'playDead') return;
    if (this.body.state === 'playingDead') {
      if (this.body.locomotion.mode === 'walk') this.body.getUp();
      else this.body.state = 'alive';
    }
    this.setState('waking');
  }

  /** Took damage from a weapon (the director calls this after Humanoid.applyHit). */
  onDamaged(amount: number, from: P3 | null, by: string | null, host: EnemyHost): void {
    if (this.state === 'dead') return;
    if (this.state === 'windup' && this.body.damage.deathGate && !this.body.limbAttached(this.strikeSide, true)) {
      this.body.windupSide = null;
      this.stagger(this.tuning.stagger, host, true);
      return;
    }
    if (this.state === 'grab') {
      this.grabDamage += amount;
      const loc = this.body.locomotion;
      if (this.grabDamage >= GRAB_BREAK_DAMAGE || !loc.canGrabL || !loc.canGrabR) this.stagger(this.tuning.stagger, host, true);
    } else if (this.state === 'latch') {
      // Jay (or anyone) shooting it off the leg (squad-hit-reactions "Jay can free a held squadmate").
      this.latchDamage += amount;
      if (this.latchDamage >= GRAB_BREAK_DAMAGE || !this.body.limbAttached(this.strikeSide, true)) this.stagger(this.tuning.stagger, host, true);
    } else if (this.hunt && amount > 0 && this.state !== 'playDead') {
      // The hunter flinches through light hits; hits adding up to a heavy one stagger it (design D7).
      if (this.hunt.hit(amount)) this.stagger(this.tuning.stagger, host);
    }
    if (this.state === 'playDead') this.wake();
    if (from && (this.state === 'dormant' || this.state === 'search')) this.sense(from, 'sound', by, host);
  }

  // ---------------------------------------------------------------- per step

  /**
   * Decide and steer. Fills `planned` with where the body wants to be after this step; the director
   * then separates bodies and calls `commit`.
   */
  step(dt: number, host: EnemyHost): void {
    const body = this.body;
    this.stateT += dt;
    this.memory.update(dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.hunt?.tick(dt);
    // A lunge belongs to the chase: anything else (a stagger, a grab, death) ends it.
    if (this.hunt && this.state !== 'chase' && (this.hunt.phase === 'coil' || this.hunt.phase === 'leap')) this.endLunge();
    if (this.state !== 'dead' && !body.alive) this.die(host);
    if (this.state === 'dead') {
      this.deadFor += dt;
      this.planned.copy(body.group.position);
      body.steer(null, dt);
      return;
    }
    if (this.state === 'dropping') {
      this.fall(dt, host);
      this.faceTargetWhileLanding(dt);
      this.planned.copy(body.group.position);
      body.steer(null, dt);
      return;
    }
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT += THINK;
      this.think(host);
    }
    const loc = body.locomotion;
    let desired: THREE.Vector3 | null = null;
    let maxSpeed: number | undefined;
    let turnRate: number | undefined;
    let accel: number | undefined;
    body.lookTarget = null;
    body.speedScale = 1;
    body.run = false;
    if (this.state !== 'windup' && this.state !== 'chase') body.charge = 0;

    const t = this.target;
    const haveTarget = t !== null && t.alive();
    if (haveTarget) t.feet(this.targetFeet);
    const toX = this.targetFeet.x - this.motor.x;
    const toZ = this.targetFeet.z - this.motor.z;
    const dist = haveTarget ? Math.hypot(toX, toZ) : Infinity;
    // A floor body reaches, stops and is held off from its head end (D13).
    this.updateHeadOff(loc.mode !== 'walk');
    const reachDist = loc.mode !== 'walk' && haveTarget ? Math.hypot(toX - this.headOff.x, toZ - this.headOff.z) : dist;
    if (this.state !== 'windup' && this.state !== 'latch') body.latchReach = null;

    const errand = this.errand && this.state !== 'stagger' && this.state !== 'playDead' && this.state !== 'waking' ? this.errand : null;
    if (errand) {
      this.goal.copy(errand.goal);
      if (Math.hypot(errand.goal.x - this.motor.x, errand.goal.z - this.motor.z) > 0.35) {
        desired = this.follow(dt, host);
        body.speedScale = errand.speed / ENEMY_WALK_SPEED;
        body.run = errand.speed > 2;
      } else if (errand.face) {
        desired = this.desired.set(errand.face.x - this.motor.x, 0, errand.face.z - this.motor.z);
        maxSpeed = 0;
        turnRate = 3;
      }
    } else switch (this.state) {
      case 'playDead':
        break;
      case 'waking':
        this.faceTargetWhileLanding(dt);
        if (body.state === 'alive') {
          // Comes up hunting, with a fast first lurch (ADR-0007). The hunter breaks straight into a burst (design D6).
          this.lurchT = 0;
          if (this.hunt) this.hunt.burstNow = true;
          this.alert(host, 'touch', this.hunt ? 0 : 0.15);
        }
        break;
      case 'dormant':
        desired = this.wander(dt, host);
        maxSpeed = 0.45;
        break;
      case 'alerted':
        // Groan and turn toward the disturbance.
        if (haveTarget || this.memory.fresh) {
          this.desired.set(this.memory.last.x - this.motor.x, 0, this.memory.last.z - this.motor.z);
          desired = this.desired;
          maxSpeed = 0;
          turnRate = 2.5;
        }
        if (this.stateT >= this.stateDur) this.setState('chase');
        break;
      case 'search':
        this.goal.set(this.memory.last.x, this.memory.last.y, this.memory.last.z);
        if (Math.hypot(this.goal.x - this.motor.x, this.goal.z - this.motor.z) < 1.0) {
          // Arrived: stand and listen, then give up.
          if (this.stateT > 4 || this.memory.forgotten) {
            this.memory.clear();
            this.target = null;
            this.home.copy(this.position);
            this.setState('dormant');
          }
        } else {
          desired = this.follow(dt, host);
          maxSpeed = 0.8;
        }
        if (this.memory.forgotten) this.setState('dormant');
        break;
      case 'chase': {
        const recent = this.memory.age < 1.0 && haveTarget && this.memory.targetId === t!.id;
        if (!recent && !this.memory.fresh) {
          this.setState('search');
          break;
        }
        if (recent) this.goal.copy(this.targetFeet);
        else this.goal.set(this.memory.last.x, this.memory.last.y, this.memory.last.z);
        if (recent) {
          body.lookTarget = this.look.copy(this.targetFeet).setY(this.targetFeet.y + 1.5);
        }
        if (this.hero) {
          desired = this.heroChase(dt, host, dist, recent);
          break;
        }
        if (this.hunt && loc.mode === 'walk') {
          // The hunter's own approach and lunge (design D3, D4); crawling or dragging, it chases like any body.
          const h = this.huntChase(dt, host, dist, recent, toX, toZ);
          if (this.state !== 'chase') break;
          desired = h.desired;
          maxSpeed = h.maxSpeed;
          turnRate = h.turnRate;
          accel = h.accel;
          break;
        }
        // Pursuit at the variant's own walk speed (m/s): a rusher hunts at twice a shambler's (add-rusher-monster).
        body.speedScale = this.tuning.walk / ENEMY_WALK_SPEED;
        // Lurch bursts at the variant's lurch speed (m/s) for its lurch seconds, every min-max s (scaled by difficulty), walking bodies only.
        this.lurchT -= dt;
        if (this.lurchT <= 0) {
          this.lurchT = host.rng.range(this.tuning.lurch[2], this.tuning.lurch[3]) * host.lurchScale;
          // A badly limping leg (ADR-0019) cannot take a lurch; a light limp lurches shorter.
          if (loc.mode === 'walk' && loc.limp < LIMP_NO_LURCH && dist > 1.6 && dist < 12) this.lurchLeft = this.tuning.lurch[1] * (1 - loc.limp * 0.5);
        }
        this.lurchLeft -= dt;
        if (this.lurchLeft > 0) body.speedScale = this.tuning.lurch[0] / ENEMY_WALK_SPEED;
        body.charge = recent && !loc.blind && dist < 2.6 ? 1 : 0;
        if (this.openingCharge > 0) {
          if (loc.mode !== 'walk' || loc.blind || loc.limp >= LIMP_NO_LURCH) this.openingCharge = 0;
          else {
            // Sustained: the run's own speed, never a lurch's pause, on the running gait (the stride follows the speed).
            body.speedScale = this.openingCharge / ENEMY_WALK_SPEED;
            body.run = true;
            this.lurchLeft = 0;
          }
        }
        const reach = this.reach();
        // A crawler or dragger going for a leg it can hold (D6, D13) closes on a point short of his nearer ankle, its reaching
        // shoulder within an arm of it and its head clear of his feet; then it reaches (a short windup, arm out low).
        const approach = recent && dist < 2.5 && this.sameLevel() ? this.latchApproach(host) : null;
        if (approach) {
          if (approach.ready && this.attackCd <= 0 && !body.staggered && body.state === 'alive') {
            this.latchWindup = true;
            this.setState('windup', LATCH.reach);
            break;
          }
          desired = this.desired.copy(approach.go);
          maxSpeed = approach.go.lengthSq() > 1e-6 ? undefined : 0;
          turnRate = 3;
          break;
        }
        if (recent && reachDist <= reach && this.sameLevel() && this.canStartAttack(toX, toZ)) {
          const preferred = this.tuning.attack.side;
          this.strikeSide = !loc.canGrabL ? 'R' : !loc.canGrabR ? 'L' : preferred ?? (host.rng.chance(0.5) ? 'L' : 'R');
          this.latchWindup = false;
          this.setState('windup', this.tuning.attack.windup);
          break;
        }
        if (recent && reachDist < (loc.mode === 'walk' ? STAND_OFF : CRAWL_STANDOFF)) {
          // Close: face it, don't walk into it.
          this.desired.set(toX, 0, toZ);
          desired = this.desired;
          maxSpeed = 0;
          turnRate = 3;
        } else {
          desired = this.follow(dt, host);
        }
        break;
      }
      case 'windup': {
        // Telegraph: arms up, jaw wide, tracking the target slowly (ADR-0007: 0.8 s).
        body.charge = 1;
        body.windupSide = this.latchWindup ? null : this.strikeSide;
        body.grabbing = false;
        if (body.staggered) {
          body.windupSide = null;
          body.latchReach = null;
          this.setState('stagger', 0.35);
          break;
        }
        if (this.latchWindup) {
          // Reach: the arm goes out low toward the ankle over the windup (D13), its hand short of the leg until the grip.
          const at = haveTarget ? (t!.latchPoint?.(this.latchAt) ?? null) : null;
          if (at) {
            this.contactPoint(at);
            const u = Math.min(1, this.stateT / Math.max(0.01, this.stateDur));
            body.latchReach = { side: this.strikeSide, at: this.latchAt, w: 0.85 * u * u * (3 - 2 * u) };
            body.lookTarget = this.look.copy(this.latchAt);
          } else body.latchReach = null;
        }
        if (haveTarget) {
          this.desired.set(toX, 0, toZ);
          desired = this.desired;
          maxSpeed = 0;
          turnRate = 1.6;
          body.lookTarget = this.look.copy(this.targetFeet).setY(this.targetFeet.y + 1.5);
        }
        // The hunter stops hard out of a burst into its windup (design D3).
        if (this.hunt) accel = 14;
        if (this.stateT >= this.stateDur) this.strike(host, reachDist, toX, toZ);
        break;
      }
      case 'latch':
        desired = this.stepLatch(dt, host, toX, toZ);
        maxSpeed = this.state === 'latch' ? this.latchCreep : 0;
        turnRate = 1.2;
        break;
      case 'recover':
        body.windupSide = null;
        body.grabbing = false;
        if (this.stateT >= this.stateDur) this.setState('chase');
        break;
      case 'grab': {
        const tgt = this.target;
        if (!tgt || !tgt.alive() || !(tgt.isGrabbed?.() ?? false)) {
          body.grabbing = false;
          this.endGrab(host, 'escaped');
          this.stagger(1.0, host, true);
          break;
        }
        this.desired.set(toX, 0, toZ);
        desired = this.desired;
        maxSpeed = 0;
        turnRate = 3;
        body.charge = 1;
        body.windupSide = null;
        body.grabbing = true;
        body.lookTarget = this.look.copy(this.targetFeet).setY(this.targetFeet.y + 1.5);
        this.grabTick += dt;
        if (this.grabTick >= GRAB_TICK) {
          this.grabTick -= GRAB_TICK;
          const amount = this.tuning.attack.grabDps * GRAB_TICK * loc.grabMul;
          if (amount > 0) {
            tgt.hurt(amount, this.headPos(tmpB), 'grab', this.strikeSide);
            host.onAttack(this, tgt, 'grab', amount);
          }
        }
        break;
      }
      case 'stagger':
        if (this.stateT >= this.stateDur && !body.staggered) this.setState(this.memory.fresh ? 'chase' : 'search');
        break;
    }

    // Planned move: steering (which may pivot a crawler round its hands) plus this step's velocity.
    const opts = this.opts;
    if (maxSpeed !== undefined) opts.maxSpeed = maxSpeed;
    else delete opts.maxSpeed;
    if (turnRate !== undefined) opts.turnRate = turnRate;
    else delete opts.turnRate;
    if (accel !== undefined) opts.accel = accel;
    else delete opts.accel;
    const vel = body.steer(desired, dt, opts);
    this.planned.copy(body.group.position).addScaledVector(vel, dt);
    this.trackStuck(dt, desired !== null && (maxSpeed === undefined || maxSpeed > 0));
  }

  /** Apply the separated planned position through the collision motor, then animate. */
  commit(dt: number, x: number, z: number, cameraPos: THREE.Vector3 | null, host: EnemyHost): void {
    const body = this.body;
    if (this.mobile) {
      moveBody(this.motor, x - this.motor.x, z - this.motor.z, dt, MOTOR, host.colliders);
      body.group.position.set(this.motor.x, this.motor.y, this.motor.z);
    } else {
      // Bodies that do not walk still settle onto the floor.
      body.group.position.set(this.motor.x, this.motor.y, this.motor.z);
    }
    body.update(dt, cameraPos);
    const impact = body.consumeSlamImpact();
    if (impact) host.onSlam(this, impact);
  }

  /** Push the body (shove, slam) through the motor. */
  push(dx: number, dz: number, host: EnemyHost): void {
    if (!this.mobile) return;
    const x0 = this.motor.x;
    const z0 = this.motor.z;
    moveBody(this.motor, dx, dz, 1 / 60, MOTOR, host.colliders);
    this.body.group.position.set(this.motor.x, this.motor.y, this.motor.z);
    this.body.nudgeImpulse(this.motor.x - x0, this.motor.z - z0, 1 / 60);
  }

  /**
   * Count it dead without a kill (the director removing an enemy that can't reach anyone): lets go of any grab
   * and reports `onDied` like any death, so its spawn group can clear. The caller removes the body.
   */
  cull(host: EnemyHost): void {
    if (this.state === 'dead') return;
    this.die(host);
  }

  /** Remove from the scene and free GPU resources. */
  dispose(): void {
    this.body.group.removeFromParent();
    this.body.dispose();
  }

  // ---------------------------------------------------------------- internals

  /** One step of a drop: fall under gravity, and on reaching the floor land and start getting up. */
  private fall(dt: number, host: EnemyHost): void {
    const m = this.motor;
    m.vy -= DROP_GRAVITY * dt;
    m.y += m.vy * dt;
    if (m.y > this.dropTo) return;
    m.y = this.dropTo;
    m.vy = 0;
    m.grounded = true;
    this.body.group.position.y = m.y;
    // The hunter lands on its knees and rises into a run (design D6); everyone else unfolds as before.
    const land = this.hunt?.cfg.landing?.sequence;
    if (land !== undefined) this.body.getUp(land);
    else this.body.getUp();
    this.setState('waking');
    host.onLand?.(this, this.dropFrom - this.dropTo);
  }

  private think(host: EnemyHost): void {
    const body = this.body;
    if (this.state === 'dead' || this.state === 'waking' || this.state === 'dropping') return;
    const eye = this.eyePos(tmpEye);
    if (this.state === 'playDead') {
      // Wake when a target comes within reach, or walks past close by and looks away (ADR-0007).
      for (const t of host.targets) {
        if (!t.alive()) continue;
        t.feet(tmpA);
        const d = Math.hypot(tmpA.x - this.motor.x, tmpA.z - this.motor.z);
        const wakeR = this.tuning.wakeRadius ?? 3;
        let wake = d <= wakeR;
        if (!wake && t.view && d <= (this.tuning.wakeBehind ?? 0)) {
          const v = t.view(tmpB);
          // Looking away: the enemy is behind the target's view.
          wake = (this.motor.x - tmpA.x) * v.x + (this.motor.z - tmpA.z) * v.z < -0.2 * d;
        }
        if (wake) {
          this.memory.sense(tmpA, 'touch', t.id);
          this.target = t;
          this.wake();
          return;
        }
      }
      return;
    }
    const blind = body.locomotion.blind;
    let best: EnemyTarget | null = null;
    let bestScore = -Infinity;
    let how: SenseSource = 'sight';
    for (const t of host.targets) {
      if (!t.alive()) continue;
      t.feet(tmpA);
      tmpAim.x = tmpA.x;
      tmpAim.y = tmpA.y + 1.3;
      tmpAim.z = tmpA.z;
      const d = Math.hypot(tmpA.x - eye.x, tmpA.z - eye.z);
      let seen = false;
      let src: SenseSource = 'sight';
      if (blind) {
        seen = d <= PERCEPTION.touch;
        src = 'touch';
      } else {
        const beam = t.inBeam ? t.inBeam(this.chest(tmpB)) : false;
        seen = canSee({ eye, heading: body.heading, target: tmpAim, lit: t.lit?.() ?? false, inBeam: beam, blocked: (a, b) => host.blocked(a, b) });
      }
      if (!seen) continue;
      const score = t.weight() / Math.max(1, d);
      if (score > bestScore) {
        bestScore = score;
        best = t;
        how = src;
      }
    }
    if (best) {
      best.feet(tmpA);
      this.memory.sense(tmpA, how, best.id);
      this.target = best;
      if (this.state === 'dormant' || this.state === 'search') this.alert(host, how);
    }
  }

  private alert(host: EnemyHost, source: SenseSource, delay?: number): void {
    const [lo, hi] = this.tuning.alertDelay;
    // One on an opening charge bursts straight out: no stop to groan (the Kerrigan ambush lands on its music).
    this.setState('alerted', delay ?? (this.openingCharge > 0 ? CHARGE_ROUSE_S : host.rng.range(lo, hi)));
    this.path = null;
    host.onAlert(this, source);
  }

  private reach(): number {
    const loc = this.body.locomotion;
    if (loc.mode !== 'walk') return CRAWL_REACH;
    return this.tuning.attack.range;
  }

  private canStartAttack(toX: number, toZ: number): boolean {
    const body = this.body;
    if (this.attackCd > 0 || body.staggered || body.state !== 'alive') return false;
    let diff = Math.atan2(-toX, -toZ) - body.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    return Math.abs(diff) < 0.7;
  }

  /** End of the windup: swipe, bite, or grab the player (35% with both arms, ADR-0007). */
  /** The target's feet (as last read this step) are within REACH_DY of this body's feet. */
  private sameLevel(): boolean {
    return Math.abs(this.targetFeet.y - this.motor.y) <= REACH_DY;
  }

  private strike(host: EnemyHost, dist: number, toX: number, toZ: number): void {
    const body = this.body;
    const loc = body.locomotion;
    const t = this.target;
    this.attackCd = this.tuning.attack.cooldown;
    let diff = Math.atan2(-toX, -toZ) - body.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const connects = t !== null && t.alive() && dist <= this.reach() * 1.2 && this.sameLevel() && Math.abs(diff) < 1.0;
    const latch = this.latchWindup;
    this.latchWindup = false;
    if (latch) {
      if (connects && this.canLatch(host) && t!.latch!(this.id, this.body.jointWorld(`upperArm_${this.strikeSide}`, tmpB), loc.mode === 'drag' ? 'drag' : 'crawl')) {
        this.setState('latch');
        this.latchTick = 0;
        this.latchPulled = false;
        this.latchDamage = 0;
        this.latchCreep = 0;
        host.setHolder(t!.id, this);
        host.onLatch?.(this);
        return;
      }
      // Missed the leg: the arm comes back (the release eases it), nothing lands.
      this.body.latchReach = null;
      this.setState('recover', this.tuning.attack.recover);
      return;
    }
    // One grabber per target, one squadmate held at a time, the hunter never grabs a squadmate; a squadmate is grabbed at
    // SQUAD_GRAB_SHARE of the chance on Jay (squad-hit-reactions D4).
    const squadT = t?.kind === 'squad';
    const canGrab =
      loc.mode === 'walk' &&
      loc.canGrabL &&
      loc.canGrabR &&
      !loc.biteOnly &&
      t !== null &&
      t.grab !== undefined &&
      host.holderOf(t.id) === null &&
      !(t.isGrabbed?.() ?? false) &&
      !(squadT && (host.squadGrabbed() || this.hunt !== null));
    const chance = this.tuning.attack.grabChance * (squadT ? SQUAD_GRAB_SHARE : 1);
    if (connects && canGrab && host.rng.chance(chance) && t!.grab!(this.headPos(tmpB), this.id)) {
      this.setState('grab');
      this.grabDamage = 0;
      this.grabTick = 0;
      host.setHolder(t!.id, this);
      host.onGrab(this);
      return;
    }
    const bite = loc.biteOnly || loc.mode !== 'walk';
    if (!bite) body.strike(this.strikeSide);
    if (connects) {
      const amount = bite ? this.tuning.attack.biteDamage : this.tuning.attack.damage;
      t!.hurt(amount, this.headPos(tmpB), bite ? 'bite' : 'swipe', bite ? undefined : this.strikeSide);
      host.onAttack(this, t!, bite ? 'bite' : 'swipe', amount);
    }
    this.setState('recover', this.tuning.attack.recover);
  }

  /**
   * Let go of whatever it holds because the held one broke free (a squadmate's shove or stomp, squad-hit-reactions D5, D7):
   * the grab or latch ends as 'escaped'. The caller staggers it.
   */
  letGo(host: EnemyHost): void {
    if (this.state === 'grab') this.endGrab(host, 'escaped');
    else if (this.state === 'latch') this.endLatch(host, 'escaped');
  }

  /** Can this body take hold of its target's leg now (D6)? A floor body with an arm, a target that supports it, nobody else holding it. */
  private canLatch(host: EnemyHost): boolean {
    const loc = this.body.locomotion;
    const t = this.target;
    if (loc.mode === 'walk' || loc.biteOnly || !(loc.canGrabL || loc.canGrabR) || this.hunt) return false;
    if (!t || t.latch === undefined || !t.alive() || host.holderOf(t.id) !== null || (t.isLatched?.() ?? false) || (t.isGrabbed?.() ?? false)) return false;
    return this.body.limbAttached(this.strikeSide, true);
  }

  private readonly approachTmp = { go: new THREE.Vector3(), ankle: new THREE.Vector3(), head: new THREE.Vector3(), sh: new THREE.Vector3(), el: new THREE.Vector3(), wr: new THREE.Vector3() };

  /**
   * The approach to a leg (D13): which arm reaches (the one whose shoulder is nearer his nearer ankle), where the head end
   * should go (short of the ankle by LATCH_APPROACH, flat), and whether it is there. Null when this body cannot latch its
   * target now (a standing body, no arm, Jay, someone already holding him).
   */
  private latchApproach(host: EnemyHost): { go: THREE.Vector3; ready: boolean } | null {
    const loc = this.body.locomotion;
    const t = this.target;
    if (loc.mode === 'walk' || loc.biteOnly || !(loc.canGrabL || loc.canGrabR) || this.hunt || this.attackCd > 0) return null;
    if (!t || t.latch === undefined || t.latchAim === undefined || host.holderOf(t.id) !== null || (t.isGrabbed?.() ?? false)) return null;
    const c = this.approachTmp;
    const body = this.body;
    body.jointWorld('head', c.head);
    if (!t.latchAim(c.head, c.ankle)) return null;
    // The reaching arm: the attached one nearer the ankle.
    let side: 'L' | 'R' = loc.canGrabR ? 'R' : 'L';
    if (loc.canGrabL && loc.canGrabR) {
      const dl = body.jointWorld('upperArm_L', c.sh).distanceTo(c.ankle);
      side = body.jointWorld('upperArm_R', c.sh).distanceTo(c.ankle) <= dl ? 'R' : 'L';
    }
    this.strikeSide = side;
    body.jointWorld(`upperArm_${side}`, c.sh);
    body.jointWorld(`foreArm_${side}`, c.el);
    body.jointWorld(`hand_${side}`, c.wr);
    const arm = c.sh.distanceTo(c.el) + c.el.distanceTo(c.wr);
    // Short of the ankle, on this body's side of it.
    const out = c.go.set(c.head.x - c.ankle.x, 0, c.head.z - c.ankle.z);
    if (out.lengthSq() < 1e-6) out.set(this.motor.x - c.ankle.x, 0, this.motor.z - c.ankle.z);
    out.normalize();
    const gx = c.ankle.x + out.x * LATCH_APPROACH - c.head.x;
    const gz = c.ankle.z + out.z * LATCH_APPROACH - c.head.z;
    const inReach = c.sh.distanceTo(c.ankle) <= arm * 0.95;
    const headD = Math.hypot(c.head.x - this.targetFeet.x, c.head.z - this.targetFeet.z);
    const ready = inReach || Math.hypot(gx, gz) < 0.1 || headD <= LATCH_HEAD_CLEAR;
    // Never closer: once its head is at the clearance it stops and reaches from there.
    if (headD <= LATCH_HEAD_CLEAR + 0.02) return { go: c.go.set(0, 0, 0), ready };
    return { go: c.go.set(gx, 0, gz).normalize(), ready };
  }

  /** Root creep toward the held leg in the pull-in (m/s), never past CRAWL_ROOT_MIN (D13). */
  private latchCreep = 0;

  /**
   * One step of the leg latch (D6, D13): grip, pull-in (haul toward the leg, the root no nearer than CRAWL_ROOT_MIN), then bite
   * (crawler) or claw and pull down (dragger). The hand stays solved onto the ankle or shin throughout. Returns the facing.
   */
  private stepLatch(dt: number, host: EnemyHost, toX: number, toZ: number): THREE.Vector3 | null {
    const tgt = this.target;
    const body = this.body;
    if (!tgt || !tgt.alive() || !(tgt.isLatched?.() ?? false) || body.staggered) {
      // He kicked free or went down: let go and recoil.
      this.endLatch(host, 'escaped');
      this.stagger(0.6, host, true);
      return null;
    }
    body.charge = 0.6;
    body.windupSide = null;
    const at = tgt.latchPoint?.(this.latchAt) ?? null;
    if (at) {
      this.contactPoint(at);
      body.latchReach = { side: this.strikeSide, at: this.latchAt, w: 1 };
      // Look at the calf, a little above the hand: the bite reads as a dip toward it.
      body.lookTarget = this.look.copy(this.latchAt).setY(this.latchAt.y + 0.12);
    }
    const t = this.stateT;
    const pullInEnd = LATCH.grip + LATCH.pullIn;
    // Pull-in: haul the shoulder in until the arm holds the leg comfortably bent, while the pelvis has room (never inside
    // CRAWL_ROOT_MIN) and the head is clear of his legs (D13). The haul goes toward the held point, not his middle.
    this.latchCreep = 0;
    const creepTo = at ? this.creepTarget(at) : null;
    if (t >= LATCH.grip && creepTo) {
      this.latchCreep = t < pullInEnd ? 0.45 : 0.25;
      return this.desired.copy(creepTo);
    }
    if (t >= pullInEnd) {
      const drag = body.locomotion.mode === 'drag';
      const every = drag ? LATCH.clawEvery : LATCH.biteEvery;
      this.latchTick -= dt;
      if (this.latchTick <= 0) {
        this.latchTick += every;
        const amount = drag ? this.tuning.attack.grabDps * 0.5 * every : this.tuning.attack.biteDamage;
        // A crawler bites (no arm named), a dragger claws with its holding hand.
        tgt.hurt(amount, this.headPos(tmpB), 'latch', drag ? this.strikeSide : undefined);
        host.onAttack(this, tgt, 'latch', amount);
      }
      if (drag && !this.latchPulled && t >= LATCH.pullAt) {
        this.latchPulled = true;
        tgt.pullDown?.();
      }
    }
    // Holding: it keeps the heading it gripped with. Turning to face his middle would swing the holding shoulder off the
    // leg and drag the hand along his shin (D13).
    void toX;
    void toZ;
    return null;
  }

  private readonly creepTmp = { sh: new THREE.Vector3(), el: new THREE.Vector3(), hd: new THREE.Vector3(), wr: new THREE.Vector3() };

  /**
   * Which way to haul in toward the held point (flat), or null when close enough: the shoulder is within 85% of the arm's
   * length of it, or the pelvis is at CRAWL_ROOT_MIN, or the head is at LATCH_HEAD_CLEAR from his feet (D13).
   */
  private creepTarget(at: THREE.Vector3): THREE.Vector3 | null {
    const c = this.creepTmp;
    const s = this.strikeSide;
    const body = this.body;
    body.jointWorld(`upperArm_${s}`, c.sh);
    body.jointWorld(`foreArm_${s}`, c.el);
    body.jointWorld(`hand_${s}`, c.wr);
    const arm = c.sh.distanceTo(c.el) + c.el.distanceTo(c.wr);
    if (c.sh.distanceTo(at) <= arm * 0.85) return null;
    if (this.pelvisDistance() <= CRAWL_ROOT_MIN + 0.04) return null;
    body.jointWorld('head', c.hd);
    if (Math.hypot(c.hd.x - this.targetFeet.x, c.hd.z - this.targetFeet.z) <= LATCH_HEAD_CLEAR) return null;
    const out = tmpB.set(at.x - c.sh.x, 0, at.z - c.sh.z);
    return out.lengthSq() > 1e-6 ? out.normalize() : null;
  }

  /** The held point moved out from the bone toward this body by the contact offset, so the hand sits on the skin (D13). */
  private contactPoint(at: THREE.Vector3): void {
    const dx = this.motor.x + this.headOff.x - at.x;
    const dz = this.motor.z + this.headOff.z - at.z;
    const d = Math.hypot(dx, dz);
    if (d > 1e-3) {
      at.x += (dx / d) * LATCH_CONTACT;
      at.z += (dz / d) * LATCH_CONTACT;
    }
  }

  /** Flat distance from this body's pelvis to its target's feet (the latch-contact rule, D13). */
  pelvisDistance(): number {
    const p = this.body.jointWorld('pelvis', tmpA);
    return Math.hypot(p.x - this.targetFeet.x, p.z - this.targetFeet.z);
  }

  /** Let go of the leg (stomp, shots, death, the mate going down): the hand opens and eases back (D13). */
  private endLatch(host: EnemyHost, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void {
    this.body.latchReach = null;
    this.latchCreep = 0;
    const held = this.target;
    if (held && host.holderOf(held.id) === this) host.setHolder(held.id, null);
    if (held?.isLatched?.()) held.releaseLatch?.(reason);
    if (this.state === 'latch') this.setState('recover', LATCH.release);
    host.onLatchEnd?.(this, reason);
  }

  /** Where a floor body's head end is from its origin, live (D13). */
  private updateHeadOff(floor: boolean): void {
    if (!floor || this.body.state !== 'alive') {
      this.headOff.set(0, 0, 0);
      return;
    }
    const head = this.body.jointWorld('head', tmpA);
    this.headOff.set(head.x - this.motor.x, 0, head.z - this.motor.z);
    const len = this.headOff.length();
    if (len > 2.2) this.headOff.multiplyScalar(2.2 / len);
  }

  /** Where this body's separation circle sits from its origin: its head end, a little back, for a floor body (D13). */
  sepOffset(out: THREE.Vector3): THREE.Vector3 {
    const len = this.headOff.length();
    if (len < 1e-3) return out.set(0, 0, 0);
    return out.copy(this.headOff).multiplyScalar(Math.max(0, len - CRAWL_SEP_BACK) / len);
  }

  private endGrab(host: EnemyHost, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void {
    this.body.grabbing = false;
    const held = this.target?.id;
    if (held !== undefined && host.holderOf(held) === this) host.setHolder(held, null);
    if (host.grabber === this) host.grabber = null;
    if (this.target?.isGrabbed?.()) this.target.releaseGrab?.();
    if (this.state === 'grab') this.setState('recover', 0.3);
    host.onGrabEnd(this, reason);
  }

  /**
   * The hunter's chase (blade-creature-aggression design D3, D4): stalk with a weave, freeze, burst, a hard stop into the
   * windup, or a coiled lunge that commits to its heading and strikes once where it lands.
   */
  private huntChase(dt: number, host: EnemyHost, dist: number, recent: boolean, toX: number, toZ: number): { desired: THREE.Vector3 | null; maxSpeed?: number; turnRate?: number; accel?: number } {
    const H = this.hunt!;
    const cfg = H.cfg;
    const body = this.body;
    const loc = body.locomotion;
    body.charge = recent && !loc.blind && dist < 2.6 ? 1 : cfg.style.bladeRaise;
    if (H.phase === 'coil') {
      // The warning: crouched, blades drawn back, facing where it will leap. The heading was fixed when it began.
      body.charge = 1;
      if (H.phaseT >= cfg.lunge.coil) {
        H.setPhase('leap');
        body.setPose('blade_attack_overhead', 0.12);
      }
      return { desired: this.desired.copy(H.leapDir), maxSpeed: 0, turnRate: 8 };
    }
    if (H.phase === 'leap') {
      body.charge = 1;
      if (H.phaseT >= cfg.lunge.flight) {
        this.landLunge(host);
        return { desired: null, maxSpeed: 0, accel: 14 };
      }
      return { desired: this.desired.copy(H.leapDir), maxSpeed: H.leapSpeed, turnRate: 0.01, accel: 30 };
    }
    if (H.phase === 'freeze') {
      // Dead still, facing its target, twitching; then it bursts.
      if (H.phaseT >= H.phaseDur) this.startBurst(host, false);
      else return { desired: recent ? this.desired.set(toX, 0, toZ) : null, maxSpeed: 0, turnRate: 6, accel: 14 };
    }
    const sameLevel = this.sameLevel();
    // In reach: a hard stop into the windup (the existing attack, its windup at least 0.45 s).
    if (recent && dist <= this.reach() && sameLevel && this.canStartAttack(toX, toZ)) {
      this.setState('windup', this.tuning.attack.windup);
      this.strikeSide = this.tuning.attack.side ?? (loc.canGrabR ? (loc.canGrabL && host.rng.chance(0.5) ? 'L' : 'R') : 'L');
      H.setPhase('stalk');
      return { desired: null };
    }
    // In the lunge band with the lunge ready: sometimes coil.
    const l = cfg.lunge;
    H.lungeRollT -= dt;
    if (recent && sameLevel && !loc.blind && H.lungeCd <= 0 && dist >= l.minDist && dist <= l.maxDist && H.lungeRollT <= 0 && this.canStartAttack(toX, toZ)) {
      H.lungeRollT = 0.3;
      if (H.rng.chance(l.chance)) {
        this.startCoil(host, dist, toX, toZ);
        return { desired: this.desired.copy(H.leapDir), maxSpeed: 0, turnRate: 8, accel: 14 };
      }
    }
    // The burst rhythm.
    const b = cfg.burst;
    if (H.phase === 'burst' && H.phaseT >= H.phaseDur) {
      H.setPhase('stalk');
      H.burstT = H.nextBurst(host.lurchScale);
    }
    if (H.phase === 'stalk') {
      H.burstT -= dt;
      if (recent && (H.burstNow || (H.burstT <= 0 && dist >= b.minDist && dist <= b.maxDist))) {
        if (!H.burstNow && H.rng.chance(cfg.freeze.chance)) {
          H.setPhase('freeze', H.rng.range(cfg.freeze.seconds[0], cfg.freeze.seconds[1]));
          return { desired: this.desired.set(toX, 0, toZ), maxSpeed: 0, turnRate: 6, accel: 14 };
        }
        this.startBurst(host, H.burstNow);
      }
    }
    const bursting = H.phase === 'burst';
    // A hitch on a footfall while stalking: a stall and a jolt through the trunk (feet stay pinned, BladeMotion). A burst
    // is a clean sprint.
    if (!bursting && body.footfall && H.hitchT <= 0 && H.rng.chance(cfg.hitch.chance)) {
      H.hitchT = H.rng.range(cfg.hitch.seconds[0], cfg.hitch.seconds[1]);
      body.huntHitch();
    }
    const speed = (bursting ? H.burstSpeed : this.tuning.walk) * H.speedMul * (1 - loc.limp * 0.4);
    body.speedScale = speed / ENEMY_WALK_SPEED;
    if (recent && dist < STAND_OFF) return { desired: this.desired.set(toX, 0, toZ), maxSpeed: 0, turnRate: 4 };
    let dir = this.follow(dt, host);
    if (dir && !bursting && dist > cfg.weave.minDist) dir = this.weave(dir, dt, host);
    return { desired: dir, turnRate: bursting ? 5 : 3.2, accel: bursting ? 10 : 5 };
  }

  /** Begin a burst: its speed and length, and a shriek. `fast`: the opening burst out of the landing, at full speed. */
  private startBurst(host: EnemyHost, fast: boolean): void {
    const H = this.hunt!;
    const b = H.cfg.burst;
    H.burstNow = false;
    H.burstSpeed = fast ? b.speed[1] : H.rng.range(b.speed[0], b.speed[1]);
    H.setPhase('burst', H.rng.range(b.seconds[0], b.seconds[1]));
    this.note = `burst ${H.burstSpeed.toFixed(1)}`;
    host.onHunt?.(this, 'burst');
  }

  /** Coil to lunge: the heading and the distance are fixed now, so a sidestep during the coil beats it (design D4). */
  private startCoil(host: EnemyHost, dist: number, toX: number, toZ: number): void {
    const H = this.hunt!;
    const l = H.cfg.lunge;
    H.leapDir.set(toX, 0, toZ).normalize();
    // Land a blade's reach short of where the target stood.
    H.leapDist = THREE.MathUtils.clamp(dist - LUNGE_REACH, 0.6, l.maxDist);
    H.leapSpeed = H.leapDist / l.flight;
    H.lungeCd = H.rng.range(l.cooldown[0], l.cooldown[1]) * host.lurchScale;
    H.restPose = this.body.idlePose;
    H.setPhase('coil');
    this.body.setPose('blade_lunge_coil', 0.12);
    this.note = `coil ${H.leapDist.toFixed(1)} m`;
    host.onHunt?.(this, 'lunge');
  }

  /** The lunge lands: one overhead blow at the landing point, then the recover (design D4). */
  private landLunge(host: EnemyHost): void {
    const H = this.hunt!;
    const t = this.target;
    const sx = this.motor.x + H.leapDir.x * LUNGE_REACH;
    const sz = this.motor.z + H.leapDir.z * LUNGE_REACH;
    this.endLunge();
    this.body.strike('R', 1);
    this.body.strike('L', 0.7);
    this.attackCd = this.tuning.attack.cooldown;
    if (t && t.alive()) {
      t.feet(this.targetFeet);
      const near = Math.hypot(this.targetFeet.x - sx, this.targetFeet.z - sz) <= H.cfg.lunge.hitRadius;
      if (near && this.sameLevel()) {
        const amount = H.cfg.lunge.damage;
        t.hurt(amount, this.headPos(tmpB), 'swipe', 'R');
        host.onAttack(this, t, 'swipe', amount);
      }
    }
    this.setState('recover', this.tuning.attack.recover);
  }

  /**
   * The hunter twists toward its target as it falls and kneels (design D6), so it rises already facing it and breaks
   * straight into a run. No effect for any other variant.
   */
  private faceTargetWhileLanding(dt: number): void {
    const t = this.target;
    if (!this.hunt || !t || !t.alive()) return;
    t.feet(tmpA);
    const want = Math.atan2(-(tmpA.x - this.motor.x), -(tmpA.z - this.motor.z));
    const body = this.body;
    const diff = Math.atan2(Math.sin(want - body.heading), Math.cos(want - body.heading));
    const turn = LANDING_TURN * dt;
    body.turnHeading(body.heading + THREE.MathUtils.clamp(diff, -turn, turn));
  }

  /** End a coil or leap: back to the stalk and the pose the body stood in. */
  private endLunge(): void {
    const H = this.hunt;
    if (!H || (H.phase !== 'coil' && H.phase !== 'leap')) return;
    H.setPhase('stalk');
    this.body.setPose(H.restPose ?? this.body.spec.pose ?? 'shamble', 0.2);
    H.restPose = null;
  }

  /**
   * Weave in (design D3): lean the route's direction to one side, swapping sides every so often. The offset point must be
   * walkable in a straight line; otherwise the other side, otherwise the plain route.
   */
  private weave(dir: THREE.Vector3, dt: number, host: EnemyHost): THREE.Vector3 {
    const H = this.hunt!;
    const w = H.cfg.weave;
    H.weaveT -= dt;
    if (H.weaveT <= 0) {
      H.weaveT = H.rng.range(w.period[0], w.period[1]);
      H.weaveSide = -H.weaveSide;
    }
    const k = w.amplitude / WEAVE_LOOKAHEAD;
    const me = this.motor;
    for (const side of [H.weaveSide, -H.weaveSide]) {
      // Right of the way forward (x right, -z forward): (-dz, dx).
      tmpA.set(dir.x - dir.z * side * k, 0, dir.z + dir.x * side * k).normalize();
      tmpEye.x = me.x + tmpA.x * WEAVE_PROBE;
      tmpEye.y = me.y;
      tmpEye.z = me.z + tmpA.z * WEAVE_PROBE;
      if (host.nav.direct(me, tmpEye, MOTOR.radius)) {
        if (side !== H.weaveSide) H.weaveSide = side;
        return dir.copy(tmpA);
      }
    }
    return dir;
  }

  /** Hero chase: walk in to slam range, slam, and keep tracking while winding up (ADR-0021). */
  private heroChase(dt: number, host: EnemyHost, dist: number, recent: boolean): THREE.Vector3 | null {
    const body = this.body;
    const slam = body.slam;
    if (slam?.busy) {
      this.note = `slam ${slam.phase}`;
      this.desired.set(this.targetFeet.x - this.motor.x, 0, this.targetFeet.z - this.motor.z);
      return this.desired;
    }
    if (recent && dist <= SLAM.range) {
      body.tryAttack(this.targetFeet);
      if (dist < SLAM.range * 0.75) {
        this.desired.set(this.targetFeet.x - this.motor.x, 0, this.targetFeet.z - this.motor.z);
        return this.desired;
      }
    }
    return this.follow(dt, host);
  }

  /** Direction along the current path toward `goal`, repathing every REPATH s or on door changes. */
  private follow(dt: number, host: EnemyHost): THREE.Vector3 | null {
    const me = this.motor;
    if (this.sidestepT > 0) {
      // Unsticking: a short step to one side of the way we wanted to go.
      this.sidestepT -= dt;
      const h = this.body.heading + this.sidestepSign * Math.PI * 0.5;
      return this.desired.set(-Math.sin(h), 0, -Math.cos(h));
    }
    this.repathT -= dt;
    const moved = Math.hypot(this.pathGoal.x - this.goal.x, this.pathGoal.z - this.goal.z);
    // No path (a closed door): try again every REPATH s, not every step.
    if ((!this.path && this.repathT <= 0) || this.pathEpoch !== host.navEpoch || (this.repathT <= 0 && moved > 0.4)) {
      this.repathT = REPATH;
      this.pathEpoch = host.navEpoch;
      this.pathGoal.copy(this.goal);
      this.path = host.nav.findPath(me, this.goal, { radius: 0.25 });
      this.pathIndex = 0;
      this.note = this.path ? `path ${this.path.length}` : 'no path';
    }
    const path = this.path;
    if (!path) return null;
    let wp = path[this.pathIndex];
    while (wp && this.pathIndex < path.length - 1 && Math.hypot(wp.x - me.x, wp.z - me.z) < WAYPOINT_REACHED) wp = path[++this.pathIndex];
    if (!wp) return null;
    const dx = wp.x - me.x;
    const dz = wp.z - me.z;
    if (dx * dx + dz * dz < 0.01) return null;
    return this.desired.set(dx, 0, dz).normalize();
  }

  /** Idle wandering around the spawn point (ADR-0007 dormant). */
  private wander(dt: number, host: EnemyHost): THREE.Vector3 | null {
    const r = this.tuning.wanderRadius;
    if (r <= 0) return null;
    this.wanderT -= dt;
    if (this.wanderT <= 0) {
      this.wanderT = host.rng.range(4, 9);
      this.wandering = false;
      const a = host.rng.range(0, Math.PI * 2);
      const d = host.rng.range(r * 0.3, r);
      this.goal.set(this.home.x + Math.sin(a) * d, this.home.y, this.home.z + Math.cos(a) * d);
      if (host.rng.chance(0.6) && host.nav.direct(this.motor, this.goal, 0.3)) this.wandering = true;
    }
    if (!this.wandering) return null;
    const dx = this.goal.x - this.motor.x;
    const dz = this.goal.z - this.motor.z;
    if (dx * dx + dz * dz < 0.25) {
      this.wandering = false;
      return null;
    }
    return this.desired.set(dx, 0, dz).normalize();
  }

  private trackStuck(dt: number, wantsToMove: boolean): void {
    const p = this.position;
    if (wantsToMove && this.mobile && this.body.speed > 0.05 && this.sidestepT <= 0) {
      const moved = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z);
      this.stuckT = moved < this.body.speed * dt * 0.15 ? this.stuckT + dt : Math.max(0, this.stuckT - dt * 0.5);
      if (this.stuckT > STUCK_TIME) {
        this.stuckT = 0;
        this.path = null;
        this.sidestepT = 0.6;
        this.sidestepSign = -this.sidestepSign;
      }
    } else if (!wantsToMove) {
      this.stuckT = 0;
    }
    this.lastPos.copy(p);
  }

  private die(host: EnemyHost): void {
    if (this.state === 'grab' || host.grabber === this) this.endGrab(host, 'died');
    if (this.state === 'latch') this.endLatch(host, 'died');
    if (this.hunt) this.hunt.setPhase('stalk');
    this.setState('dead');
    this.body.charge = 0;
    this.body.windupSide = null;
    this.body.grabbing = false;
    this.body.lookTarget = null;
    host.onDied(this);
  }

  private eyePos(out: P3): P3 {
    out.x = this.motor.x;
    out.y = this.motor.y + (this.body.locomotion.mode === 'walk' ? PERCEPTION.eyeHeight * (this.hero ? 1.15 : 1) : 0.5);
    out.z = this.motor.z;
    return out;
  }

  private chest(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.motor.x, this.motor.y + 1.2, this.motor.z);
  }

  headPos(out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.motor.x, this.motor.y + (this.body.locomotion.mode === 'walk' ? 1.6 : 0.5), this.motor.z);
  }
}
