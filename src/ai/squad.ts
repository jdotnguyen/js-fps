import * as THREE from 'three';
import { DEFAULT_MOTOR, floorHeight, moveBody, type Aabb, type MotorConfig, type MotorState } from '../actors/motor.ts';
import { Humanoid, type HumanoidContext, type HumanoidSpec } from '../actors/humanoid.ts';
import { GILES, OKAFOR } from '../actors/squadLooks.ts';
import { tellsFor } from '../actors/castTells.ts';
import { InjuryExposure, injuryWeight, inView } from '../actors/injury.ts';
import { REACH_DY } from './enemy.ts';
import { inPlayerView } from './perception.ts';
import { GIVE_WAY, GiveWay, type WayEnv } from './giveWay.ts';
import type { Navigator, P3 } from './nav.ts';
import {
  COMBAT,
  KillShare,
  REVIVE,
  REVIVE_TASK,
  ReviveJob,
  SquadTask,
  TASK_ARRIVE,
  TASK_ARRIVE_CLOSE,
  TASK_DEVICE_REACH,
  TASK_GIVE_UP,
  TASK_JAY_BLOCK,
  TASK_JAY_STALL,
  TASK_THREAT,
  aimFor,
  enemyWeight,
  ladderStage,
  pickTarget,
  playerDownIsGameOver,
  type SquadEnemy,
  type SquadEnemySource,
  type SquadId,
  type TaskDevice,
  type TaskEvents,
} from './squadBrain.ts';
import { Rng } from '../core/rng.ts';
import { landBlow, type Blow, type LandedBlow } from './squadBlows.ts';
import { PISTOL_RELOAD } from '../game/pistolTiming.ts';
import type { PoseLibrary } from '../actors/poses.ts';

export type { SquadId, SquadEnemy, SquadEnemySource } from './squadBrain.ts';

/** A plain world point or direction in an event payload. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Events the squad raises, for barks, hints and the HUD (ADR-0012) to hook. */
export interface SquadEvents {
  /** Giles starts a reload (squad-gun-discipline D3): from autonomous fire, a scripted volley or a top-up after a fight. */
  'squad:reloading': { id: SquadId };
  /**
   * A sound moment of that reload, on game time (a pause holds it), at the PISTOL_RELOAD cue times: `at` is his right
   * hand, where the magazine and slide sounds play from (squad-gun-discipline D5).
   */
  'squad:reloadCue': { id: SquadId; cue: 'magOut' | 'magIn' | 'slide'; at: Vec3 };
  'squad:downed': { id: SquadId };
  'squad:up': { id: SquadId; revived: boolean };
  /** Okafor finished a revive (`target` is 'player' or 'engineer'). */
  'squad:revived': { id: SquadId; target: 'player' | 'engineer' };
  /** Revive ring on Jay's screen; progress 0..1, `paused` while Okafor is being hit. */
  'squad:reviveProgress': { target: 'player' | 'engineer'; progress: number; paused: boolean };
  'squad:taskStarted': { id: SquadId; task: string; panel: string | null; progress: number };
  'squad:taskProgress': { id: SquadId; task: string; panel: string | null; progress: number };
  /** An enemy reached the worker: he stops, calls for help and defends. */
  'squad:taskPaused': { id: SquadId; task: string; panel: string | null; progress: number };
  'squad:taskResumed': { id: SquadId; task: string; panel: string | null; progress: number };
  'squad:taskDone': { id: SquadId; task: string; panel: string | null; progress: number };
  /** The medic is down: no safety net (medic icon flashes, Giles barks). */
  'squad:noSafetyNet': { downed: boolean };
  /** Jay went down while the medic was down (ADR-0011): game over. */
  'squad:gameOver': { reason: 'medicDown' };
  'squad:shoved': { id: SquadId; enemy: string };
  /**
   * An enemy blow landed on a mate (squad-hit-reactions D1, D10): `kind` swipe, bite, grab or latch, `amount` after difficulty
   * scaling, `severity` 0..1 (amount over 20, capped), `at` the hit point on his body (D2), where the impact sound plays.
   */
  'squad:hurt': { id: SquadId; kind: 'swipe' | 'bite' | 'grab' | 'latch' | 'slam'; amount: number; severity: number; at: Vec3 };
  /** An infected grabbed a mate (D4, D5): he calls for help. `at` is between the two bodies. */
  'squad:grabbed': { id: SquadId; enemy: string; at: Vec3 };
  /** A crawler or dragger latched a mate's leg (D6, D13): he calls out, and the latch scrabble plays at `at` (his held ankle). */
  'squad:latched': { id: SquadId; enemy: string; at: Vec3 };
  /** The mate stomped a latched infected off (D7): stomp-on-flesh sound at `at` (the struck point). */
  'squad:stomped': { id: SquadId; enemy: string; at: Vec3 };
  /** The shove that broke a grab landed (D5): shove impact sound at `at`. Raised with `squad:shoved`. */
  'squad:shoveHit': { id: SquadId; enemy: string; at: Vec3 };
  /**
   * One squad shot (squad-sidearms D4): `muzzle` (the hit origin), `ejectPort`, the gun's `right` and the bore's `forward` (world), read from the mate's
   * held pistol; `fromPistol` false when the body had no pistol showing, and the points fall back to 1.4 m above the mate.
   * `impact`: where a missed shot struck the level past its target (squad-gun-discipline D5), when it struck anything.
   */
  'squad:fired': { id: SquadId; enemy: string; hit: boolean; killed: boolean; muzzle: Vec3; ejectPort: Vec3; right: Vec3; forward: Vec3; fromPistol: boolean; boost?: number; gain?: number; positional?: boolean; impact?: Vec3 };
  'squad:infectionStage': { stage: number };
  /** A tell played (cough, rub_forearm, flex_hand), for audio and barks. */
  'squad:tell': { id: SquadId; tell: string };
}

declare module '../core/events.ts' {
  interface EventMap extends SquadEvents {}
}

/** Difficulty numbers the squad reads (ADR-0008). */
export interface SquadDifficulty {
  squadDamage: number;
  squadAccuracy: number;
  /** Scales enemy damage to the mates (squad-hit-reactions D11); 1 when absent. */
  squadDamageTaken?: number;
  medicDownedTime: number;
}

/**
 * Squad AI, follow layer (ADR-0011 steps 1-2). Giles and Okafor are humanoid bodies moved
 * through the same collision motor as the player. Each picks a target every 0.25 s:
 * - a formation slot beside/behind Jay when it is reachable in plain view,
 * - otherwise a point on Jay's breadcrumb trail (corridors, doorways),
 * - sidestepping out of Jay's aim cone (15 degrees) when they drift into it.
 * They path with the shared navgraph, keep apart from Jay and each other (everyone is solid to Jay: a
 * mate standing in his way steps aside, or out of a doorway, within half a second),
 * and catch up by teleporting when far away and out of sight. Combat, tasks and revives
 * (ADR-0011 steps 3+) layer on top of this later.
 */

/** What the squad reads from the player each step. */
export interface SquadPlayer {
  body: MotorState;
  yaw: number;
  velocity: { x: number; y: number };
  /** Unit XZ direction Jay is trying to move (zero when not moving); mates standing in his way give way. */
  wish?: { x: number; z: number };
  /** 0..1, how far into aim-down-sights Jay is. */
  aimBlend: number;
  viewDirection(out?: THREE.Vector3): THREE.Vector3;
  eyePosition(out?: THREE.Vector3): THREE.Vector3;
  /** Downed and waiting for the medic (ADR-0004); absent = never downed. */
  readonly downed?: boolean;
  /** The medic's revive finished. */
  revive?(): void;
}

export type Behaviour = 'follow' | 'combat' | 'task' | 'revive' | 'downed';

interface Role {
  id: SquadId;
  spec: Omit<HumanoidSpec, 'role'>;
  /** Slot in Jay's frame: metres to the right, metres behind. */
  slot: [right: number, back: number];
  /** Fallback distance back along the trail. */
  trail: number;
}

const ROLES: Role[] = [
  { id: 'engineer', spec: { ...GILES, transformable: true }, slot: [1.4, 1.8], trail: 2.6 },
  // The medic's slot is always behind the player (ADR-0011).
  { id: 'medic', spec: OKAFOR, slot: [-1.0, 3.2], trail: 4.2 },
];

export const SQUAD_TUNING = {
  think: 0.25,
  repath: 0.5,
  arrive: 0.7,
  /** Half-angle of Jay's aim cone that squadmates keep out of. */
  aimCone: THREE.MathUtils.degToRad(15),
  aimConeRange: 18,
  teleportDistance: 25,
  /** Keep-apart radii. */
  personalPlayer: 1.1,
  personalMate: 0.9,
  /** Within this of Jay they stop and stay put (10 ft)... */
  stopDistance: 3.0,
  /** ...until he is this far away again. */
  resumeDistance: 4.5,
  /** Only clear the line of fire when Jay is actually aiming (aim held this long). */
  aimHold: 0.35,
  walk: 1.3,
  /** Brisk walk once they fall well behind, a jog only when far behind. */
  brisk: 2.4,
  jog: 3.4,
  trailStep: 0.4,
  trailLength: 80,
} as const;

const MOTOR: MotorConfig = { ...DEFAULT_MOTOR, radius: 0.3 };

/** Quiet idle poses for the squad (no head yaw: the look-at layer already turns their heads). */
const SQUAD_FIDGETS: readonly string[] = ['idle_weight', 'idle_shift', 'look_down', 'head_tilt'];

/** Any pose that holds the pistol (heldProps PISTOL_POSE). */
const PISTOL_POSE_NAME = /(^|_)pistol(_|$)/;
/** The reload's motion has handed back to the aim or rest pose before the reload's last moment. */
const RELOAD_DONE = '<reload done>';
/** The reload's sound moments, in order (PISTOL_RELOAD). */
const RELOAD_CUES = ['magOut', 'magIn', 'slide'] as const;
const reloadTmp = new THREE.Vector3();

/**
 * Okafor's pose gate (squad-gun-discipline D1): the aim becomes a braced, watching stance and the low-ready an empty-handed
 * idle; nothing he is asked to do puts a pistol in his hand.
 */
export function unarmedPose(name: string): string {
  if (!PISTOL_POSE_NAME.test(name)) return name;
  return /(^|_)aim(_|$)/.test(name) ? 'alarm_watch' : 'idle';
}

/** Okafor's chest lamp housing (shared): a small bright lens his light shines from. */
const CHEST_LAMP_GEO = new THREE.BoxGeometry(0.05, 0.035, 0.03);
const CHEST_LAMP_MAT = new THREE.MeshBasicMaterial({ color: 0xe8f2ff });

/** `squadRegroup`: squadmates within this distance of Jay are never moved (squad-tasks spec). */
export const REGROUP_DISTANCE = 12;

/**
 * How a squadmate reacts to being hit, grabbed and latched (squad-hit-reactions D3, D5, D7, D9).
 */
export const HIT_REACTION = {
  /** No shot and a settling aim for this long after a blow (s). */
  hitHold: 0.5,
  /** The step away from a blow: how far (m) over how long (s). */
  step: 0.3,
  stepTime: 0.25,
  /** A grab: shove the grabber off after this long (s), give or take `shoveJitter`. */
  shove: 1.0,
  shoveJitter: 0.2,
  /** A latch: the stomp (or Giles's shots) lands between these times after the latch (s). */
  stomp: [0.8, 1.3] as const,
  /** The stomp: damage, stagger (s) and push (m) on the latcher. */
  stompDamage: 15,
  stompStagger: 0.8,
  stompPush: 0.6,
  /** Point-blank rounds after a shove or instead of a stomp, and the time between them (s). */
  pointBlankRounds: 2,
  pointBlankGap: 0.2,
  /** Giles fires down at a latcher instead of stomping this share of the time, when loaded. */
  shootDownShare: 0.5,
  /** A dragger's pull holds him on one knee this long (s). */
  kneel: 0.8,
} as const;

/** The wounded carriage (D9): a limp after a leg wound, a guarded arm after any other. */
export type SquadCarriage = 'limpL' | 'limpR' | 'guardL' | 'guardR';

export class SquadMate {
  readonly id: SquadId;
  readonly body: Humanoid;
  readonly motor: MotorState;
  /** Debug: why the current target was chosen. */
  mode: 'slot' | 'trail' | 'aimDodge' | 'idle' | 'task' | 'revive' | 'backoff' = 'idle';
  /** What the selector chose (ADR-0011): follow, combat, task, revive, downed. */
  behaviour: Behaviour = 'follow';
  /** A sequence drives this body (NPC actions): the AI yields completely. */
  scripted = false;
  /** Held in place on a moving train (transit ride): no follow, give-way, catch-up or regroup; only Jay's body can shove them. */
  rideLocked = false;
  /** Pre-allocated weapon-mounted dynamic flashlight (zero scene light count change). */
  flashlightOn = false;
  /**
   * The light and its target hang from `Squad.group`, never from the body: the body is hidden when far away, and a
   * hidden light drops out of the scene's light count, which recompiles every lit material (render-lighting "The set
   * of real lights stays constant during play").
   */
  readonly weaponLight: THREE.SpotLight;
  readonly weaponLightTarget: THREE.Object3D;
  private scriptedBurst: { target: THREE.Vector3; remaining: number; interval: number; t: number; boost: number; gain: number; positional: boolean } | null = null;
  private scriptedAimGet: (() => P3 | null) | null = null;
  hp: number = REVIVE.maxHp;
  /** Seconds left lying down. */
  downedT = 0;
  /** Current panel job (Giles's bypass, Okafor's biometric lock). */
  task: SquadTask | null = null;
  /** Walking to a task's spot: the task watched, the closest he has got and how long since he got closer. */
  private approach: { task: SquadTask | null; best: number; stall: number } = { task: null, best: Infinity, stall: 0 };
  /** Smooth turn-in toward the panel/device heading on arrival or resume (no single-frame snap). */
  private taskTurn: { yaw: number; t: number } | null = null;
  /** Seconds actively working with hand IK engaged on the current device. */
  private taskWorkT = 0;
  private readonly taskLook = new THREE.Vector3();
  private readonly taskHandL = new THREE.Vector3();
  private readonly taskHandR = new THREE.Vector3();
  private readonly taskNormal = new THREE.Vector3();
  private readonly taskRight = new THREE.Vector3();
  /** Okafor's revive in progress. */
  revive: ReviveJob | null = null;
  /** Combat target id. */
  targetId: string | null = null;
  /** Carries the pistol (Giles); Okafor fights unarmed (squad-gun-discipline D1). */
  readonly armed: boolean;
  /** Rounds in the magazine. One magazine and one fire clock, shared by autonomous and scripted fire (D3). */
  ammo: number = COMBAT.magazine;
  private fireT = 0;
  private reloadT = 0;
  /** Reload sound cues already sent for the running reload. */
  private reloadCues = 0;
  /** The reload key pose showing (null: none). */
  private reloadPose: string | null = null;
  /** Seconds with no fight on while the magazine is low (the end-of-fight top-up). */
  private lowT = 0;
  /** Okafor's chest lamp housing: the body of the lamp his light shines from (no light of its own). */
  readonly chestLamp: THREE.Mesh | null = null;
  private gestureT = 30;
  private gestureLeft = 0;
  private hitT = 0;
  /** The enemy grabbing him (D4, D5), the grapple's clock, when he shoves, and whether its first blow has marked him. */
  heldBy: string | null = null;
  private grapple: { t: number; shoveAt: number; marked: boolean } | null = null;
  /** The crawler or dragger holding his leg (D6, D7, D13): its mode, the held leg, the clock and when the stomp lands. */
  latchedBy: string | null = null;
  private legHold: { mode: 'crawl' | 'drag'; leg: 'L' | 'R'; u: number; t: number; stompAt: number; shoot: boolean; started: boolean; done: boolean; kneelT: number } | null = null;
  /** The half step away from a blow (D3): velocity (m/s) and time left. */
  private readonly blowStep = new THREE.Vector3();
  private blowStepT = 0;
  /** Point-blank rounds still to fire at a staggered grabber or latcher (D5, D7). */
  private pointBlank: { enemy: string; left: number; t: number; release: boolean } | null = null;
  /** Where his last wound was (D9): it picks the carriage at half health or less. */
  lastWound: LandedBlow['part'] | null = null;
  /** The wounded carriage showing (D9), or null. */
  carriage: SquadCarriage | null = null;
  /** Own stream for the grab and latch timings, so they never shift the combat rolls on `rng`. */
  private readonly hitRng: Rng;
  private readonly rng: Rng;
  /** Own stream for idle fidgets, so they never shift the combat rolls on `rng`. */
  private readonly idleRng: Rng;
  private ambientT = 5;
  readonly target = new THREE.Vector3();
  private readonly role: Role;
  private readonly poses: PoseLibrary;
  private path: P3[] | null = null;
  private pathIndex = 0;
  private pathTarget = new THREE.Vector3(Infinity, 0, 0);
  private thinkT = 0;
  private repathT = 0;
  private stuckT = 0;
  private readonly lastPos = new THREE.Vector3();
  /** The velocity the last step moved him with (a keep-apart sidestep carries it on). */
  private readonly stepVel = new THREE.Vector3();
  /** The target's aim point this mate looks and points the pistol at. */
  private readonly aimPoint = new THREE.Vector3();
  /** Side committed to while dodging out of the aim cone (0 = not dodging). */
  private dodgeSide = 0;
  /** Walking after Jay (true) or standing where they are (false). */
  private following = false;
  /** Giving way to Jay: stepping to `way.spot`, then holding there until he has moved on. */
  private readonly way = new GiveWay();
  private wayPhase: 'out' | 'hold' | null = null;
  private wayT = 0;

  constructor(role: Role, ctx: HumanoidContext) {
    this.role = role;
    this.id = role.id;
    this.poses = ctx.poses;
    this.body = new Humanoid({ ...role.spec, role: 'npc' }, ctx);
    this.motor = { x: 0, y: 0, z: 0, vy: 0, grounded: true };
    // Stagger the two so they don't think on the same frame.
    this.thinkT = role.id === 'medic' ? SQUAD_TUNING.think / 2 : 0;
    this.rng = new Rng(`squad:${role.id}`);
    this.idleRng = new Rng(`squad-idle:${role.id}`);
    this.hitRng = new Rng(`squad-hit:${role.id}`);
    this.ambientT = this.idleRng.range(3, 8);
    // Pre-allocated weapon-mounted spotlight (off by default, fixed light budget).
    this.weaponLight = new THREE.SpotLight(0xdcecff, 0, 24, Math.PI / 6.2, 0.55, 1.4);
    this.weaponLight.name = `squad_weapon_light_${role.id}`;
    this.weaponLight.castShadow = false;
    this.weaponLightTarget = new THREE.Object3D();
    this.weaponLightTarget.name = `squad_weapon_light_target_${role.id}`;
    this.weaponLight.target = this.weaponLightTarget;
    this.armed = COMBAT.armed[role.id];
    if (!this.armed) {
      // Every pose request, from any path, goes through this gate: no pistol pose, ever (D1).
      this.body.poseGate = unarmedPose;
      // His light is a lamp worn on the chest (D7): the same pre-allocated light, shining from this housing.
      const lamp = new THREE.Mesh(CHEST_LAMP_GEO, CHEST_LAMP_MAT);
      lamp.name = `squad_chest_lamp_${role.id}`;
      lamp.visible = false;
      this.chestLamp = lamp;
    }
  }

  /** Mid-reload: no shot until it ends (the magazine fills when it does). */
  get reloading(): boolean {
    return this.reloadT > 0;
  }

  /** Seconds left of the running reload (0: none). */
  get reloadLeft(): number {
    return this.reloadT;
  }

  /** Start a reload now (an empty magazine, or the end-of-fight top-up): motion, sounds and the callout follow from here. */
  startReload(squad: Squad): void {
    if (!this.armed || this.reloadT > 0) return;
    this.reloadT = COMBAT.reload;
    this.reloadCues = 0;
    this.lowT = 0;
    squad.emit('squad:reloading', { id: this.id });
    this.updateReloadMotion(squad);
  }

  /** A load, checkpoint restore or restart: a full magazine, nothing running (D3). */
  refill(): void {
    const wasPose = this.reloadPose;
    this.ammo = COMBAT.magazine;
    this.reloadT = 0;
    this.reloadCues = 0;
    this.reloadPose = null;
    this.fireT = 0;
    this.lowT = 0;
    this.scriptedBurst = null;
    if (wasPose && this.body.idlePose === wasPose) this.body.setPose('idle', 0.2);
  }

  /**
   * The fire clock, the reload and the top-up, once a frame before the combat step and scripted fire (D3), so a reload runs on
   * while a scene holds him or he is busy, and both kinds of fire wait on the same clock.
   */
  upkeepArms(dt: number, squad: Squad): void {
    if (!this.armed) return;
    this.fireT = Math.max(0, this.fireT - dt);
    if (this.reloadT > 0) {
      this.reloadT = Math.max(0, this.reloadT - dt);
      const into = COMBAT.reload - this.reloadT;
      const cues = RELOAD_CUES;
      while (this.reloadCues < cues.length && into >= PISTOL_RELOAD[cues[this.reloadCues]!] - 1e-9) {
        const cue = cues[this.reloadCues++]!;
        if (!this.downed) squad.emit('squad:reloadCue', { id: this.id, cue, at: xyz(this.body.jointWorld('hand_R', reloadTmp)) });
      }
      if (this.reloadT <= 0) this.ammo = COMBAT.magazine;
      this.updateReloadMotion(squad);
      return;
    }
    // A fight is over (nothing to shoot for a while) and the magazine is low: top it up (D3).
    const fighting = this.behaviour === 'combat' || this.scriptedBurst !== null;
    if (this.ammo < COMBAT.magazine && this.ammo <= COMBAT.topUpAt && !fighting && !this.downed) {
      this.lowT += dt;
      if (this.lowT >= COMBAT.topUpAfter) this.startReload(squad);
    } else this.lowT = 0;
  }

  /**
   * The reload's arm motion (D4): the `reload_pistol` key poses at their times, as an arms overlay so the legs keep walking,
   * and back to the aim (or the rest pose) when it ends. Only over a pistol pose: a scene that gave him something else to do
   * keeps it (the reload still runs and sounds).
   */
  private updateReloadMotion(squad: Squad): void {
    if (this.downed) return;
    const showing = this.reloadPose !== null && this.body.idlePose === this.reloadPose;
    const back = (): string => (this.scriptedAimGet || this.scriptedBurst || this.behaviour === 'combat' ? 'aim_pistol' : squad.restPose(this));
    if (this.reloadT <= 0) {
      if (showing) this.body.setPose(back(), 0.4);
      this.reloadPose = null;
      return;
    }
    if (!showing && (this.reloadPose !== null || !PISTOL_POSE_NAME.test(this.body.idlePose))) return;
    const into = COMBAT.reload - this.reloadT;
    let t = 0;
    let want: { pose: string; blend: number } | null = null;
    for (const step of this.reloadSteps) {
      if (into + 1e-9 < t) break;
      want = step;
      t += step.blend + step.hold;
    }
    if (!want || want.pose === this.reloadPose) return;
    // The gun comes off the target while he reloads: the aim would hold the arm up.
    this.body.aimTarget = null;
    if (want.pose.startsWith('reload_pistol')) {
      this.reloadPose = want.pose;
      this.body.setPose(want.pose, want.blend);
    } else {
      // The sequence's last step: the slide is racked and the gun comes back up (to the aim, or the rest pose out of a fight).
      this.reloadPose = RELOAD_DONE;
      this.body.setPose(back(), want.blend);
    }
  }

  /** The `reload_pistol` pose sequence (data/poses/squad.json), timed to PISTOL_RELOAD. */
  private get reloadSteps(): readonly { pose: string; blend: number; hold: number }[] {
    return this.poses.sequence('reload_pistol');
  }

  /** Point the pistol (or, unarmed, the light and gaze) at `p`; never while reloading. */
  private aimAt(p: THREE.Vector3 | null): void {
    this.body.aimTarget = this.armed && this.reloadT > 0 ? null : p;
  }

  /** Toggle the pre-allocated weapon-mounted dynamic flashlight. */
  setFlashlight(on: boolean): void {
    this.flashlightOn = on;
    this.updateWeaponFlashlight();
  }

  /**
   * Keep the weapon flashlight at the muzzle/hand, aimed along the gun bore (or heading), and dark while the mate is
   * hidden. Positions are world ones: `Squad.group` sits at the origin.
   */
  updateWeaponFlashlight(): void {
    const lit = this.flashlightOn && this.body.group.visible;
    this.weaponLight.intensity = lit ? 42 : 0;
    if (this.chestLamp) {
      // Unarmed (D7): the light shines from a lamp on his chest, at what he watches, or else where he looks.
      const lamp = this.chestLamp;
      lamp.visible = this.flashlightOn && this.body.group.visible;
      if (!lamp.visible) return;
      const h = this.body.heading;
      const fx = -Math.sin(h);
      const fz = -Math.cos(h);
      const chest = this.body.jointWorld('chest', reloadTmp);
      lamp.position.set(chest.x + fx * 0.16, chest.y + 0.02, chest.z + fz * 0.16);
      lamp.rotation.set(0, h, 0);
      this.weaponLight.position.copy(lamp.position);
      // Never his look target out of a fight: idle, that is Jay's face.
      const aim = this.body.aimTarget;
      if (aim) this.weaponLightTarget.position.copy(aim);
      else this.weaponLightTarget.position.set(lamp.position.x + fx * 8, lamp.position.y - 0.8, lamp.position.z + fz * 8);
      return;
    }
    if (!lit) return;
    const gun = shotPoints(this);
    this.weaponLight.position.set(gun.muzzle.x, gun.muzzle.y, gun.muzzle.z);
    const aim = this.body.aimTarget;
    if (aim) this.weaponLightTarget.position.set(aim.x, aim.y, aim.z);
    else this.weaponLightTarget.position.set(gun.muzzle.x + gun.forward.x * 8, gun.muzzle.y + gun.forward.y * 8, gun.muzzle.z + gun.forward.z * 8);
  }

  /** Hold pistol drawn forward tracking a live world target (or null to release). */
  setScriptedAim(get: (() => P3 | null) | null): void {
    this.scriptedAimGet = get;
    if (get) {
      // Unarmed, the gate makes this his braced watch (D1); mid-reload, the reload's motion carries on.
      if (!this.reloading) this.body.setPose('aim_pistol', 0.2);
      this.updateScriptedAim(0);
    } else if (!this.scriptedBurst) {
      this.body.aimTarget = null;
    }
  }

  /** Keep pistol and gaze tracking `scriptedAimGet` (runs even while `scripted` is true). */
  updateScriptedAim(dt: number): void {
    if (!this.scriptedAimGet) return;
    const t = this.scriptedAimGet();
    if (!t) return;
    const aim = this.aimPoint.set(t.x, t.y, t.z);
    this.body.lookTarget = aim;
    this.aimAt(aim);
    if (this.scriptedBurst) this.scriptedBurst.target.copy(aim);
    if (!this.reloading && !this.body.poseIs('aim_pistol')) this.body.setPose('aim_pistol', 0.2);
    // Gently turn toward the aim target only when completely stationary, without calling setHeading() (which zeroes speed/velocity).
    if (this.body.speed < 0.005) {
      const dx = t.x - this.position.x;
      const dz = t.z - this.position.z;
      if (Math.hypot(dx, dz) > 0.05) {
        const want = Math.atan2(-dx, -dz);
        const diff = Math.atan2(Math.sin(want - this.body.heading), Math.cos(want - this.body.heading));
        if (Math.abs(diff) > 0.02) {
          this.body.heading += diff * (dt > 0 ? Math.min(1, dt * 5) : 1);
          this.body.group.rotation.y = this.body.heading;
        }
      }
    }
  }

  /**
   * Queue timed scripted pistol bursts toward a world point (e.g. R10 flood charge, R16 surveillance finale). They come from his
   * magazine, no sooner than his own fire interval (D3). Unarmed, he only turns to watch the point (D1).
   */
  startScriptedFire(target: P3, bursts: number, interval: number, boost: number, delay: number, gain = 1, positional = false): void {
    const aim = this.aimPoint.set(target.x, target.y, target.z);
    this.body.lookTarget = aim;
    this.aimAt(aim);
    if (!this.reloading) this.body.setPose('aim_pistol', 0.15);
    const dx = target.x - this.position.x;
    const dz = target.z - this.position.z;
    // Snap to the target only when standing: setHeading stops the body, and a mate backing away (npcMoveTo `face`) already faces it.
    if (Math.hypot(dx, dz) > 0.05 && this.body.speed < 0.05) this.body.setHeading(Math.atan2(-dx, -dz));
    if (!this.armed) return;
    this.scriptedBurst = { target: aim.clone(), remaining: Math.max(0, Math.round(bursts)), interval: Math.max(COMBAT.fireInterval, interval), t: Math.max(0, delay), boost, gain, positional };
  }

  /** End any scripted bursts now, leaving the aim and the light where they are. A reload already running finishes. */
  stopScriptedFire(): void {
    this.scriptedBurst = null;
  }

  /**
   * Advance any active scripted pistol bursts (runs even while `scripted` is true). Each shot waits on the volley's own
   * interval and on his fire clock, takes a round, and an empty magazine starts a reload the rest of the volley waits out (D3).
   */
  updateScriptedFire(dt: number, squad: Squad): void {
    const b = this.scriptedBurst;
    if (!b || !this.armed) return;
    if (b.remaining <= 0) {
      this.scriptedBurst = null;
      return;
    }
    this.body.lookTarget = this.aimPoint.copy(b.target);
    this.aimAt(this.aimPoint);
    b.t = Math.max(0, b.t - dt);
    if (b.t > 0 || this.fireT > 0 || this.reloadT > 0) return;
    if (this.ammo <= 0) {
      this.startReload(squad);
      return;
    }
    b.t = b.interval;
    b.remaining--;
    this.ammo--;
    this.fireT = COMBAT.fireInterval * (0.85 + this.rng.next() * 0.3);
    const gun = shotPoints(this);
    squad.emit('squad:fired', { id: this.id, enemy: 'scripted', hit: false, killed: false, boost: b.boost, ...(b.gain !== 1 ? { gain: b.gain } : {}), ...(b.positional ? { positional: true } : {}), ...gun });
    if (this.ammo <= 0) this.startReload(squad);
  }

  get downed(): boolean {
    return this.behaviour === 'downed';
  }

  /** Soft push from actor separation (the director clears overlap with Jay): slides through level collision. */
  nudge(dx: number, dz: number, colliders: Navigator['world'] | null): void {
    const x0 = this.motor.x;
    const z0 = this.motor.z;
    if (colliders) moveBody(this.motor, dx, dz, 1 / 60, MOTOR, colliders);
    else {
      this.motor.x += dx;
      this.motor.z += dz;
    }
    this.body.group.position.set(this.motor.x, this.motor.y, this.motor.z);
    this.body.nudgeImpulse(this.motor.x - x0, this.motor.z - z0, 1 / 60);
  }

  /** Re-decide on the next step (a task or script just changed). */
  thinkNow(): void {
    this.thinkT = 0;
  }

  /** Working a panel right now (not walking to it, not finished). */
  get working(): boolean {
    return this.task !== null && (this.task.state === 'working' || this.task.state === 'paused');
  }

  /** Release panel hand IK, surface normals, foot pinning, and turn-in state. */
  clearTaskRig(): void {
    this.body.handTargets.L = null;
    this.body.handTargets.R = null;
    this.body.handTargetNormals.L = null;
    this.body.handTargetNormals.R = null;
    this.body.handTargetWeights.L = 1;
    this.body.handTargetWeights.R = 1;
    this.body.plantFeet = false;
    this.taskTurn = null;
    this.taskWorkT = 0;
  }

  /** Desired facing angle when working a task: aim directly at the physical device if present, else anchor yaw or spot. */
  private taskFacingYaw(t: SquadTask, me: THREE.Vector3, useSpotDirection: boolean): number {
    if (t.device) {
      const dx = t.device.pos.x - me.x;
      const dz = t.device.pos.z - me.z;
      if (Math.hypot(dx, dz) > 0.05) return Math.atan2(-dx, -dz);
    }
    if (!useSpotDirection && t.yaw !== undefined) return t.yaw;
    if (t.at) {
      const dx = t.at.x - me.x;
      const dz = t.at.z - me.z;
      if (Math.hypot(dx, dz) > 1e-3) return Math.atan2(-dx, -dz);
    }
    return t.yaw ?? this.body.heading;
  }

  /** Drive device gaze and animated vertical-wall hand IK while working a door/panel job within arm reach. */
  private updateTaskHands(dt: number, t: SquadTask, me: THREE.Vector3, aligned: boolean): void {
    const dev = t.device;
    if (!dev) {
      this.body.handTargets.L = null;
      this.body.handTargets.R = null;
      this.body.handTargetNormals.L = null;
      this.body.handTargetNormals.R = null;
      return;
    }
    this.body.lookTarget = this.taskLook.set(dev.pos.x, dev.pos.y, dev.pos.z);
    const reach = Math.hypot(dev.pos.x - me.x, dev.pos.z - me.z);
    if (!aligned || reach > TASK_DEVICE_REACH) {
      this.body.handTargets.L = null;
      this.body.handTargets.R = null;
      this.body.handTargetNormals.L = null;
      this.body.handTargetNormals.R = null;
      return;
    }
    this.taskWorkT += dt;
    const n = this.taskNormal.set(dev.normal.x, dev.normal.y, dev.normal.z).normalize();
    // Character facing -n into the wall: character's right along the wall plane is (-n) x UP = (n.z, 0, -n.x).
    const right = this.taskRight.set(n.z, 0, -n.x);
    if (right.lengthSq() > 1e-6) right.normalize();
    else right.set(1, 0, 0);

    const smooth01 = (x: number): number => {
      const c = THREE.MathUtils.clamp(x, 0, 1);
      return c * c * (3 - 2 * c);
    };
    const surfaceOff = 0.025;

    if (t.pose === 'biometric_scan') {
      // Tomas: left arm relaxed at his side; right hand taps the lower bezel briefly, then presses flat on the scanner.
      const fadeIn = smooth01(this.taskWorkT / 0.42);
      const fadeOut = 1 - smooth01((t.progress - 0.91) / 0.09);
      const w = fadeIn * fadeOut;
      const tapPhase = this.taskWorkT < 0.7;
      const tapU = tapPhase ? smooth01(this.taskWorkT / 0.35) : 1;
      const dy = tapPhase ? THREE.MathUtils.lerp(-0.055, 0, smooth01((this.taskWorkT - 0.35) / 0.35)) : Math.sin(this.taskWorkT * 1.4) * 0.004;
      const dx = tapPhase ? 0.015 * (1 - smooth01((this.taskWorkT - 0.35) / 0.35)) : Math.cos(this.taskWorkT * 0.9) * 0.004;
      const push = tapPhase ? surfaceOff + 0.025 * (1 - tapU) : surfaceOff;
      this.taskHandR.set(
        dev.pos.x + right.x * dx + n.x * push,
        dev.pos.y + dy,
        dev.pos.z + right.z * dx + n.z * push,
      );
      this.body.handTargets.L = null;
      this.body.handTargetNormals.L = null;
      this.body.handTargetWeights.L = 1;
      this.body.handTargets.R = this.taskHandR;
      this.body.handTargetNormals.R = n;
      this.body.handTargetWeights.R = w;
      return;
    }

    if (t.pose === 'panel_work') {
      // Giles: left hand steadies near the left/lower frame (damped by guardArm when injured); right hand works across points.
      const fadeIn = smooth01(this.taskWorkT / 0.36);
      const fadeOut = 1 - smooth01((t.progress - 0.95) / 0.05);
      const w = fadeIn * fadeOut;
      const hx = Math.min(dev.width * 0.38, 0.13);
      const hy = Math.min(dev.height * 0.34, 0.12);

      // Left hand: steadies on the left edge with gentle small shifts.
      const lx = -hx * 0.85 + Math.sin(this.taskWorkT * 0.8) * 0.014;
      const ly = -hy * 0.35 + Math.cos(this.taskWorkT * 0.65) * 0.016;
      this.taskHandL.set(
        dev.pos.x + right.x * lx + n.x * (surfaceOff + 0.008),
        dev.pos.y + ly,
        dev.pos.z + right.z * lx + n.z * (surfaceOff + 0.008),
      );

      // Right hand: cycles smoothly through 4 wiring/probe targets across the panel with tactile press pulses.
      const pts: readonly [number, number][] = [
        [hx * 0.7, hy * 0.55],
        [hx * 0.15, -hy * 0.15],
        [hx * 0.8, -hy * 0.5],
        [hx * 0.25, hy * 0.4],
      ];
      const seg = this.taskWorkT / 1.15;
      const i0 = Math.floor(seg) % pts.length;
      const i1 = (i0 + 1) % pts.length;
      const u = smooth01(seg - Math.floor(seg));
      const p0 = pts[i0]!;
      const p1 = pts[i1]!;
      const rx = THREE.MathUtils.lerp(p0[0], p1[0], u);
      const ry = THREE.MathUtils.lerp(p0[1], p1[1], u);
      const press = surfaceOff + 0.018 * (0.5 + 0.5 * Math.sin(this.taskWorkT * 5.2));
      this.taskHandR.set(
        dev.pos.x + right.x * rx + n.x * press,
        dev.pos.y + ry,
        dev.pos.z + right.z * rx + n.z * press,
      );

      this.body.handTargets.L = this.taskHandL;
      this.body.handTargets.R = this.taskHandR;
      this.body.handTargetNormals.L = n;
      this.body.handTargetNormals.R = n;
      this.body.handTargetWeights.L = w;
      this.body.handTargetWeights.R = w;
    }
  }

  /**
   * Behaviour selector (every think, ADR-0011): revive > task > combat > follow, with the
   * current behaviour kept unless something higher wins. Sets the movement target for the
   * non-follow behaviours (after `think` has picked the follow target).
   */
  decide(squad: Squad, player: SquadPlayer): void {
    const me = this.position;
    const enemies = squad.enemyList();
    // Revive: the medic's top priority when Jay is down; Giles when it is safe.
    if (this.id === 'medic') {
      const eng = squad.mate('engineer');
      if (player.downed) {
        if (this.revive?.target !== 'player') this.revive = new ReviveJob('player');
      } else if (this.revive?.target === 'player') {
        this.revive = null;
      }
      if (!this.revive && eng.downed && !enemies.some((e) => e.alive && e.position && Math.hypot(e.position.x - me.x, e.position.z - me.z) < REVIVE.safeRadius)) {
        this.revive = new ReviveJob('engineer');
      }
      if (this.revive?.target === 'engineer' && !eng.downed) this.revive = null;
      if (this.revive) {
        const at = this.revive.target === 'player' ? squad.playerFeet : eng.position;
        this.behaviour = 'revive';
        this.target.copy(at);
        this.mode = 'revive';
        return;
      }
    }
    if (this.task && !this.task.done) {
      this.behaviour = 'task';
      if (this.task.at && this.task.state === 'walking') {
        this.target.set(this.task.at.x, this.task.at.y, this.task.at.z);
        this.mode = 'task';
      } else {
        this.target.copy(me);
        this.mode = 'task';
      }
      return;
    }
    const target = squad.combatTarget(this);
    this.targetId = target?.id ?? null;
    this.behaviour = target ? 'combat' : 'follow';
    if (!target) {
      const rest = squad.restPose(this);
      if (this.body.poseIs('aim_pistol') && !this.body.poseIs(rest)) this.body.setPose(rest, 0.5);
      else if (rest === 'idle_pistol' && this.body.idlePose === 'idle' && this.gestureLeft <= 0 && !this.reloading) this.body.setPose(rest, 0.5);
      return;
    }
    // Back off from anything too close (the medic keeps more room).
    let near: SquadEnemy | null = null;
    let nearD = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.position.x - me.x, e.position.z - me.z);
      if (d < nearD) {
        nearD = d;
        near = e;
      }
    }
    if (near && nearD < COMBAT.backoff[this.id]) {
      const ax = (me.x - near.position.x) / Math.max(nearD, 0.1);
      const az = (me.z - near.position.z) / Math.max(nearD, 0.1);
      for (const k of [2.5, 1.6, 1]) {
        const t = tmpC.set(me.x + ax * k, me.y, me.z + az * k);
        if (squad.standable(t) && squad.nav.direct(me, t, 0.25)) {
          this.target.copy(t);
          this.mode = 'backoff';
          return;
        }
      }
    }
  }

  /** The revive job last published as a squad task (null: none). */
  private publishedRevive: ReviveJob | null = null;

  /**
   * Publish a revive as a squad task named `revive` for as long as the job lasts, however it ends (finished, given up, or the
   * medic knocked down), so scene variants keyed on `{ task: 'revive' }` (character-motion) apply while Okafor revives.
   * Runs at the start of each update, before anything can return early.
   */
  private publishRevive(squad: Squad): void {
    if (this.revive === this.publishedRevive) return;
    const ended = this.publishedRevive;
    if (ended) squad.emit('squad:taskDone', { id: this.id, task: REVIVE_TASK, panel: null, progress: ended.progress });
    this.publishedRevive = this.revive;
    if (this.revive) squad.emit('squad:taskStarted', { id: this.id, task: REVIVE_TASK, panel: null, progress: this.revive.progress });
  }

  /** Combat, task, revive and downed upkeep each step (after movement). */
  act(dt: number, squad: Squad, player: SquadPlayer): void {
    const me = this.position;
    this.hitT = Math.max(0, this.hitT - dt);
    const enemies = squad.enemyList();
    // A grab or latch he just broke: point-blank rounds into the staggered enemy (D5, D7), before anything else.
    if (this.pointBlank && this.stepPointBlank(dt, squad)) return;

    // Task progress: pauses while an enemy on his level is within 3 m of the worker; never resets. Enemies above
    // a ceiling or below a floor are no threat to the work (and could otherwise hold it paused for good).
    const t = this.task;
    if (t && !t.done) {
      if (t.state === 'walking') {
        // Walk all the way up to the panel when clear; fall back when Jay occupies the spot or after TASK_GIVE_UP s stalled.
        const ap = this.approach;
        if (ap.task !== t) {
          ap.task = t;
          ap.best = Infinity;
          ap.stall = 0;
        }
        const d = t.at ? Math.hypot(t.at.x - me.x, t.at.z - me.z) : 0;
        if (d < ap.best - 0.1) {
          ap.best = d;
          ap.stall = 0;
        } else ap.stall += dt;
        const jayOnSpot = t.at !== null && Math.hypot(squad.playerFeet.x - t.at.x, squad.playerFeet.z - t.at.z) <= TASK_JAY_BLOCK;
        const blockedByJay = jayOnSpot && d <= TASK_ARRIVE && ap.stall >= TASK_JAY_STALL;
        const gaveUp = ap.stall >= TASK_GIVE_UP;
        if (d <= TASK_ARRIVE_CLOSE || blockedByJay || gaveUp) {
          t.arrive();
          this.target.copy(me);
          this.path = null;
          const wantYaw = this.taskFacingYaw(t, me, blockedByJay || gaveUp);
          this.taskTurn = { yaw: wantYaw, t: 0 };
          this.taskWorkT = 0;
        }
      }
      const threat = enemies.some((e) => e.alive && Math.hypot(e.position.x - me.x, e.position.z - me.z) < TASK_THREAT && Math.abs(e.position.y - me.y) <= REACH_DY);
      const before = t.state;
      t.update(dt, threat, true);
      if (before === 'working' && t.state === 'paused') {
        this.clearTaskRig();
        this.body.lookTarget = null;
        if (!this.reloading) this.body.setPose('aim_pistol', 0.3);
      }
      if (before === 'paused' && t.state === 'working') {
        const wantYaw = this.taskFacingYaw(t, me, false);
        this.taskTurn = { yaw: wantYaw, t: 0 };
        this.taskWorkT = 0;
      }
      if (t.state === 'working') {
        this.body.plantFeet = true;
        let aligned = true;
        if (this.taskTurn) {
          this.taskTurn.t += dt;
          const diff = Math.atan2(Math.sin(this.taskTurn.yaw - this.body.heading), Math.cos(this.taskTurn.yaw - this.body.heading));
          if (Math.abs(diff) > 0.04 && this.taskTurn.t < 0.7) {
            tmpE.set(-Math.sin(this.taskTurn.yaw), 0, -Math.cos(this.taskTurn.yaw));
            this.body.steer(tmpE, dt, { maxSpeed: 0, turnRate: 5.2 });
          } else {
            this.taskTurn = null;
          }
          aligned = Math.abs(diff) <= 0.3 || this.taskTurn === null;
        }
        if (aligned && this.body.idlePose !== t.pose) this.body.setPose(t.pose, 0.45);
        this.updateTaskHands(dt, t, me, aligned);
      }
      if (t.done) {
        this.clearTaskRig();
        this.body.lookTarget = null;
        this.body.setPose(squad.restPose(this), 0.5);
        this.task = null;
      }
    }

    // Revive: kneel beside the target, 3 s, paused by hits.
    const r = this.revive;
    if (r) {
      const at = r.target === 'player' ? squad.playerFeet : squad.mate('engineer').position;
      const kneeling = Math.hypot(at.x - me.x, at.z - me.z) <= REVIVE.reach;
      if (kneeling && this.body.idlePose !== 'kneel_revive') this.body.setPose('kneel_revive', 0.4);
      const done = r.update(dt, kneeling);
      if (kneeling) squad.emit('squad:reviveProgress', { target: r.target, progress: r.progress, paused: r.paused });
      if (done) {
        this.revive = null;
        this.body.setPose(squad.restPose(this), 0.5);
        if (r.target === 'player') player.revive?.();
        else squad.mate('engineer').getUp(squad, true);
        squad.emit('squad:revived', { id: this.id, target: r.target });
      }
      return; // no shooting while reviving
    }

    // Shooting (combat, or defending a paused task). Unarmed, he only faces and watches the threat, braced (D1). The fire
    // clock and the reload run in upkeepArms.
    const canShoot = this.behaviour === 'combat' || (this.behaviour === 'task' && this.task?.state === 'paused');
    const target = canShoot ? (this.behaviour === 'combat' && this.targetId ? enemies.find((e) => e.id === this.targetId && e.alive) ?? null : squad.combatTarget(this)) : null;
    if (!target) return;
    // Face the target, then shoot.
    const face = tmpE.set(target.position.x - me.x, 0, target.position.z - me.z);
    if (face.lengthSq() > 1e-4 && this.body.speed < 0.3) this.body.steer(face.normalize(), dt, { maxSpeed: 0, turnRate: 4 });
    // Its own point (not a shared temporary): the body aims the pistol at it after the squad has updated every mate.
    this.body.lookTarget = this.aimPoint.set(target.position.x, target.position.y + 1.4, target.position.z);
    this.aimAt(this.aimPoint);
    if (this.behaviour === 'combat' && this.body.speed < 0.2 && !this.reloading && !this.body.poseIs('aim_pistol')) this.body.setPose('aim_pistol', 0.3);
    if (!this.armed || this.reloading) return;
    const want = Math.atan2(-face.x, -face.z);
    const off = Math.abs(Math.atan2(Math.sin(want - this.body.heading), Math.cos(want - this.body.heading)));
    // Just hit: no round for HIT_REACTION.hitHold s while the aim settles back (D3).
    if (this.fireT > 0 || off > 0.35 || this.hitT > 0) return;
    this.fireT = COMBAT.fireInterval * (0.85 + this.rng.next() * 0.3);
    squad.fire(this, target);
    this.ammo--;
    if (this.ammo <= 0) this.startReload(squad);
  }

  /**
   * Take damage from an enemy. At 0 HP they go down (nobody dies in the slice). `amount` is the enemy's raw damage: the
   * difficulty's `squadDamageTaken` scales it (D11). With a `blow` (what struck him and from where, D1) he reacts: blood,
   * jolt, a half step away, a wound mark and a cry (D2, D3, D8, D10).
   */
  hurt(amount: number, squad: Squad, blow?: Blow): void {
    if (this.downed || this.scripted) return;
    const scaled = amount * (squad.difficulty().squadDamageTaken ?? 1);
    this.hitT = HIT_REACTION.hitHold;
    this.revive?.hit();
    this.hp -= scaled;
    if (blow) this.react(blow, scaled, squad);
    if (this.hp > 0) {
      this.updateCarriage();
      return;
    }
    this.hp = 0;
    this.behaviour = 'downed';
    this.revive = null;
    this.clearTaskRig();
    this.endHolds();
    this.downedT = this.id === 'medic' ? squad.difficulty().medicDownedTime : REVIVE.engineerDowned;
    // A collapse, not a snap (D9): knees buckle, a hand goes out, onto his side, into the downed pose.
    this.body.playReaction('collapse');
    this.path = null;
    squad.emit('squad:downed', { id: this.id });
    if (this.id === 'medic') squad.emit('squad:noSafetyNet', { downed: true });
  }

  /** Blood, jolt, step, wound and cry for one blow (D2, D3, D8, D10). Grab ticks after the first only bleed a little. */
  private react(blow: Blow, amount: number, squad: Squad): void {
    const landed = landBlow(this.body, blow);
    const hit = landed.hit;
    const holding = blow.kind === 'grab' && this.grapple !== null;
    if (holding && this.grapple!.marked) {
      this.body.applyBlow(hit, amount, landed.dir, { drip: true });
      return;
    }
    if (holding) this.grapple!.marked = true;
    this.body.applyBlow(hit, amount, landed.dir);
    // The mark faces the attacker: its normal points back along the blow.
    this.body.addWound(hit.joint, hit.point, landed.swing, landed.wound, tmpA.copy(landed.dir).negate());
    this.lastWound = landed.part;
    // A half step away from the blow, unless something holds him where he is.
    if (!this.grapple && !this.legHold) {
      this.blowStep.set(landed.dir.x, 0, landed.dir.z);
      if (this.blowStep.lengthSq() > 1e-6) this.blowStep.normalize().multiplyScalar(HIT_REACTION.step / HIT_REACTION.stepTime);
      this.blowStepT = HIT_REACTION.stepTime;
    }
    squad.emit('squad:hurt', { id: this.id, kind: blow.kind, amount, severity: Math.min(1, amount / 20), at: xyz(hit.point) });
  }

  /** The wounded carriage from his health and last wound (D9): kept through a revive, cleared on restore. */
  private updateCarriage(): void {
    if (this.hp > REVIVE.maxHp * 0.5 || !this.lastWound) return;
    const w = this.lastWound;
    const c: SquadCarriage = w === 'legL' ? 'limpL' : w === 'legR' ? 'limpR' : w === 'armL' ? 'guardL' : w === 'armR' ? 'guardR' : this.carriage ?? 'guardR';
    if (c === this.carriage) return;
    this.carriage = c;
    this.body.setCarriage(c);
  }

  /** An enemy grabs him (D4, D5): stop, face it, brace and push. False if he cannot be grabbed now. */
  grab(by: string, from: THREE.Vector3, squad: Squad): boolean {
    if (this.downed || this.scripted || this.rideLocked || this.heldBy !== null || this.latchedBy !== null) return false;
    this.heldBy = by;
    this.grapple = { t: 0, shoveAt: HIT_REACTION.shove + this.hitRng.range(-HIT_REACTION.shoveJitter, HIT_REACTION.shoveJitter), marked: false };
    this.holdStill();
    this.body.setPose('squad_grapple', 0.15);
    squad.emit('squad:grabbed', { id: this.id, enemy: by, at: xyz(tmpA.copy(this.position).lerp(from, 0.5).setY(this.position.y + 1.3)) });
    return true;
  }

  /** The grab ended (he shoved free, Jay shot it off, it died): back to fighting. */
  releaseGrab(): void {
    if (this.heldBy === null) return;
    this.heldBy = null;
    this.grapple = null;
    if (!this.downed && this.body.poseIs('squad_grapple')) this.body.setPose('idle', 0.3);
  }

  /** A crawler or dragger takes hold of his leg nearest `from` (D6, D7): he stumbles, looks down, then stomps it off. */
  latch(by: string, from: THREE.Vector3, mode: 'crawl' | 'drag', squad: Squad): boolean {
    if (this.downed || this.scripted || this.rideLocked || this.heldBy !== null || this.latchedBy !== null) return false;
    // The leg nearer the latcher: its hand never reaches across the other one.
    const fl = this.body.jointWorld('foot_L', tmpA);
    const dl = Math.hypot(fl.x - from.x, fl.z - from.z);
    const fr = this.body.jointWorld('foot_R', tmpB);
    const leg: 'L' | 'R' = dl <= Math.hypot(fr.x - from.x, fr.z - from.z) ? 'L' : 'R';
    const [lo, hi] = HIT_REACTION.stomp;
    const shoot = this.armed && this.ammo > 0 && !this.reloading && this.hitRng.next() < HIT_REACTION.shootDownShare;
    this.latchedBy = by;
    // Where on the lower leg it holds (0 the ankle .. 1 the knee): the point nearest its reaching shoulder `from`, an ankle
    // for a crawler, the shin for a dragger (D6, D13). Kept for the whole hold, so the hand rides the leg.
    const ankle = this.body.jointWorld(`foot_${leg}`, tmpA);
    ankle.y += 0.06;
    const knee = this.body.jointWorld(`shin_${leg}`, tmpB);
    const seg = tmpC.subVectors(knee, ankle);
    const u0 = seg.lengthSq() > 1e-6 ? tmpE.subVectors(from, ankle).dot(seg) / seg.lengthSq() : 0;
    const u = mode === 'crawl' ? THREE.MathUtils.clamp(u0, 0, 0.3) : THREE.MathUtils.clamp(u0, 0.2, 0.6);
    this.legHold = { mode, leg, u, t: 0, stompAt: this.hitRng.range(lo, hi), shoot, started: false, done: false, kneelT: 0 };
    this.holdStill();
    // He stumbles as it takes hold (D7; the captured stumble, played in place) and his feet stay planted: the held foot is
    // pinned where it was gripped (D13).
    this.body.plantFeet = true;
    this.body.playReaction('stumble');
    this.body.jolt('pelvis', tmpA.set(from.x - this.position.x, 0, from.z - this.position.z).normalize(), 0.5);
    const at = this.latchPoint(tmpA) ?? tmpA.copy(this.position);
    squad.emit('squad:latched', { id: this.id, enemy: by, at: xyz(at) });
    return true;
  }

  /** The latch ended: stomped, shot off, its holder dead, or he went down. */
  releaseLatch(): void {
    if (this.latchedBy === null) return;
    this.latchedBy = null;
    this.legHold = null;
    this.body.plantFeet = false;
  }

  /** The held ankle (crawler) or shin (dragger), world, for the latcher's hand (D13); null when not latched. */
  latchPoint(out: THREE.Vector3): THREE.Vector3 | null {
    const l = this.legHold;
    if (!l) return null;
    this.body.group.updateMatrixWorld(true);
    const foot = this.body.jointWorld(`foot_${l.leg}`, out);
    foot.y += 0.06;
    return foot.lerp(this.body.jointWorld(`shin_${l.leg}`, tmpB), l.u);
  }

  /** His ankle nearer `from`, world: where a crawler or dragger goes for (D13). Null while down or held. */
  nearAnkle(from: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 | null {
    if (this.downed || this.scripted || this.heldBy !== null || this.latchedBy !== null) return null;
    this.body.group.updateMatrixWorld(true);
    const fl = this.body.jointWorld('foot_L', tmpA);
    const dl = Math.hypot(fl.x - from.x, fl.z - from.z);
    const fr = this.body.jointWorld('foot_R', tmpB);
    const leg: 'L' | 'R' = dl <= Math.hypot(fr.x - from.x, fr.z - from.z) ? 'L' : 'R';
    out.copy(leg === 'L' ? fl : fr);
    return out.setY(out.y + 0.06);
  }

  /** A dragger's pull (D6): down on one knee for a moment. */
  pullDown(): void {
    const l = this.legHold;
    if (!l || l.done) return;
    l.kneelT = HIT_REACTION.kneel;
    this.body.setPose('kneel_revive', 0.15);
  }

  /** Stop where he is: no path, no panel hands, no hit step. */
  private holdStill(): void {
    this.path = null;
    this.target.copy(this.position);
    this.blowStepT = 0;
    this.clearTaskRig();
    this.body.aimTarget = null;
  }

  /** Let go of everything held (he went down, or a restore). The enemies see it and let go too. */
  private endHolds(): void {
    this.heldBy = null;
    this.grapple = null;
    this.latchedBy = null;
    this.legHold = null;
    this.pointBlank = null;
    this.blowStepT = 0;
  }

  /** Heal the marks and the carriage and drop every hold (load, checkpoint restore, restart, title; D11). */
  clearHurt(): void {
    this.endHolds();
    this.hitT = 0;
    this.lastWound = null;
    this.carriage = null;
    this.body.setCarriage(null);
    this.body.clearWounds();
    if (this.body.reacting && !this.downed) this.body.stopReaction();
  }

  /**
   * Held by a grab or a latch (D5, D7, D13): he does not walk. A grab: face it, brace with both hands, then shove it off. A
   * latch: stumble, look down at it, then stomp it off (or Giles fires down at it). His held foot stays where it is.
   */
  private stepHeld(dt: number, squad: Squad): void {
    const enemies = squad.enemyList();
    const me = this.position;
    this.body.aimTarget = null;
    if (this.grapple) {
      const g = this.grapple;
      const e = enemies.find((x) => x.id === this.heldBy && x.alive);
      if (!e) {
        this.releaseGrab();
        return;
      }
      g.t += dt;
      const face = tmpE.set(e.position.x - me.x, 0, e.position.z - me.z);
      this.body.steer(face.lengthSq() > 1e-4 ? face.normalize() : null, dt, { maxSpeed: 0, turnRate: 6 });
      this.body.lookTarget = this.aimPoint.set(e.position.x, e.position.y + 1.5, e.position.z);
      if (!this.body.poseIs('squad_grapple') && !this.body.reacting) this.body.setPose('squad_grapple', 0.15);
      // The struggle: the bodies rock with the grab's ticks.
      const sway = Math.sin(g.t * 9) * 0.25 * dt;
      this.body.nudgeImpulse(-face.z * sway, face.x * sway, dt);
      if (g.t >= g.shoveAt) {
        const id = e.id;
        this.heldBy = null;
        this.grapple = null;
        this.body.playReaction('shove');
        squad.enemies?.shove?.(id, me);
        squad.emit('squad:shoved', { id: this.id, enemy: id });
        squad.emit('squad:shoveHit', { id: this.id, enemy: id, at: xyz(tmpA.copy(me).lerp(tmpB.set(e.position.x, e.position.y, e.position.z), 0.5).setY(me.y + 1.3)) });
        // Giles, armed: point blank into the staggered grabber (or reload, empty).
        if (this.armed) this.queuePointBlank(id, false, squad);
      }
      return;
    }
    const l = this.legHold!;
    const e = enemies.find((x) => x.id === this.latchedBy && x.alive);
    if (!e) {
      this.releaseLatch();
      return;
    }
    const t0 = l.t;
    l.t += dt;
    this.body.steer(null, dt, { maxSpeed: 0 });
    // The grip and the pull-in tug the held leg toward it (D13): a jolt through the shin, the foot staying put.
    for (const at of [0.15, 0.45]) {
      if (t0 < at && l.t >= at) this.body.jolt(`shin_${l.leg}`, tmpA.set(e.position.x - me.x, 0, e.position.z - me.z).normalize(), 0.35);
    }
    // Looks down at it.
    this.body.lookTarget = this.aimPoint.set(e.position.x, me.y + 0.3, e.position.z);
    if (l.kneelT > 0) {
      l.kneelT -= dt;
      if (l.kneelT <= 0 && !l.started) this.body.setPose(squad.restPose(this), 0.25);
    }
    if (!l.started) {
      const lead = l.shoot ? HIT_REACTION.pointBlankGap * (HIT_REACTION.pointBlankRounds - 1) : this.body.stompContactAt;
      if (l.t >= l.stompAt - lead) {
        l.started = true;
        if (l.shoot) this.queuePointBlank(e.id, true, squad);
        else this.body.playReaction('stomp');
      }
    }
    if (l.started && !l.done && !l.shoot && l.t >= l.stompAt) {
      // The stomp lands: damage, stagger, push; the latcher lets go.
      l.done = true;
      const foot = this.body.jointWorld(`foot_${l.leg === 'L' ? 'R' : 'L'}`, tmpB);
      this.releaseLatch();
      squad.enemies?.stomp?.(e.id, xyz(foot), this.id, HIT_REACTION.stompDamage);
      squad.emit('squad:stomped', { id: this.id, enemy: e.id, at: xyz(tmpA.set(e.position.x, e.position.y + 0.3, e.position.z)) });
    }
    if (this.pointBlank) this.stepPointBlank(dt, squad);
  }

  /** Queue point-blank rounds at a staggered enemy (D5, D7); with an empty magazine he reloads instead. */
  private queuePointBlank(enemy: string, release: boolean, squad: Squad): void {
    if (!this.armed) return;
    if (this.ammo <= 0 || this.reloading) {
      if (!this.reloading) this.startReload(squad);
      // No rounds: a latcher he meant to shoot is stomped instead.
      if (release && this.legHold) {
        this.legHold.shoot = false;
        this.legHold.started = false;
      }
      return;
    }
    this.pointBlank = { enemy, left: HIT_REACTION.pointBlankRounds, t: 0, release };
  }

  /**
   * Point-blank rounds: aimed down at the enemy at his feet, never missing, out of his magazine (D5, D7). The last one off a
   * latcher shoves it away. True while it holds him (nothing else this step).
   */
  private stepPointBlank(dt: number, squad: Squad): boolean {
    const pb = this.pointBlank!;
    const e = squad.enemyList().find((x) => x.id === pb.enemy && x.alive);
    if (!e || this.downed) {
      this.pointBlank = null;
      if (pb.release && this.legHold) this.releaseLatch();
      return false;
    }
    const me = this.position;
    const face = tmpE.set(e.position.x - me.x, 0, e.position.z - me.z);
    if (face.lengthSq() > 1e-4) this.body.steer(face.normalize(), dt, { maxSpeed: 0, turnRate: 8 });
    this.aimPoint.set(e.position.x, e.position.y + (e.crawling ? 0.35 : 1.2), e.position.z);
    this.body.lookTarget = this.aimPoint;
    this.aimAt(this.aimPoint);
    if (!this.body.poseIs('aim_pistol') && !this.body.reacting) this.body.setPose('aim_pistol', 0.12);
    pb.t -= dt;
    if (pb.t > 0) return true;
    pb.t = HIT_REACTION.pointBlankGap;
    if (this.ammo <= 0 || this.reloading) {
      this.pointBlank = null;
      if (!this.reloading) this.startReload(squad);
      if (pb.release && this.legHold) {
        this.releaseLatch();
        squad.enemies?.shove?.(e.id, me);
      }
      return false;
    }
    squad.pointBlank(this, e);
    this.ammo--;
    pb.left--;
    if (this.ammo <= 0) this.startReload(squad);
    if (pb.left <= 0) {
      this.pointBlank = null;
      if (pb.release && this.legHold) {
        // Shot off the leg: it lets go and is knocked back.
        this.releaseLatch();
        squad.enemies?.shove?.(e.id, me);
      }
    }
    return true;
  }

  /** Up again: on his own at half health, or revived. */
  getUp(squad: Squad, revived: boolean): void {
    if (!this.downed) return;
    this.behaviour = 'follow';
    this.downedT = 0;
    this.hp = REVIVE.maxHp * 0.5;
    this.body.setPose('squad_getUp_0', 0.5);
    this.gestureLeft = 0.9; // hold the half-up pose briefly, then stand
    this.gestureT = 30;
    squad.emit('squad:up', { id: this.id, revived });
    if (this.id === 'medic') squad.emit('squad:noSafetyNet', { downed: false });
  }

  private readonly injury = new InjuryExposure();
  private readonly injuryEye = new THREE.Vector3();
  private readonly injuryDir = new THREE.Vector3();
  private readonly injuryAt = new THREE.Vector3();

  /**
   * Giles's concealed injury (design D12): hidden while Jay or Okafor is watching him or he is talking, showing once he has gone
   * unwatched for a few seconds, during a ladder tell, and on arm-loading panel work from stage 2. Full at the reveal (stage 4).
   */
  private updateInjury(dt: number, squad: Squad, player: SquadPlayer): void {
    const stage = squad.infectionStage;
    this.injuryAt.copy(this.position).setY(this.position.y + 1.5);
    player.eyePosition(this.injuryEye);
    const jaySees = inView(this.injuryEye, player.viewDirection(this.injuryDir), this.injuryAt, 10, (35 * Math.PI) / 180);
    const medic = squad.mate('medic');
    const my = medic.body.group.rotation.y;
    this.injuryDir.set(-Math.sin(my), 0, -Math.cos(my));
    this.injuryEye.copy(medic.position).setY(medic.position.y + 1.6);
    const okaforSees = !medic.downed && inView(this.injuryEye, this.injuryDir, this.injuryAt, 10, (60 * Math.PI) / 180);
    const tell = this.gestureLeft > 0;
    const loaded = stage >= 2 && this.task !== null && /bypass|unlock/.test(this.task.kind);
    const exposure = this.injury.update(dt, { watched: jaySees || okaforSees, talking: this.body.speaking, spike: tell || loaded });
    this.body.setInjury(stage >= 4 ? 1 : injuryWeight(stage, exposure), 'L');
    this.body.setHandTwitchStage(stage);
  }

  /** Idle tells per the infection ladder (Giles only), and the get-up settle. */
  private idleGestures(dt: number, squad: Squad): void {
    if (this.gestureLeft > 0) {
      this.gestureLeft -= dt;
      if (this.gestureLeft <= 0) this.body.setPose(squad.restPose(this), 0.6);
      return;
    }
    if (this.behaviour !== 'follow' || this.mode !== 'idle') return;
    const rung = ladderStage(squad.infectionStage);
    if (this.id === 'engineer' && rung.gestures.length) {
      this.gestureT -= dt;
      if (this.gestureT <= 0) {
        this.gestureT = rung.gestureEvery * (0.7 + this.rng.next() * 0.6);
        const tell = this.rng.pick(rung.gestures);
        const pose = tell === 'cough' ? 'cough' : tell;
        this.body.setPose(pose, 0.35);
        this.gestureLeft = tell === 'cough' ? 0.9 : 2.2;
        squad.emit('squad:tell', { id: this.id, tell });
        return;
      }
    }
    // Ambient fidgets while standing about: shift weight, look down, tilt the head. No head turns: they already watch Jay.
    this.ambientT -= dt;
    if (this.ambientT > 0 || this.body.idlePose !== 'idle' || squad.restPose(this) !== 'idle') return;
    this.ambientT = this.idleRng.range(5, 12);
    this.body.setPose(this.idleRng.pick(SQUAD_FIDGETS), 0.8);
    this.gestureLeft = this.idleRng.range(2, 4);
  }

  get position(): THREE.Vector3 {
    return this.body.group.position;
  }

  place(p: P3, heading: number): void {
    this.motor.x = p.x;
    this.motor.y = p.y;
    this.motor.z = p.z;
    this.motor.vy = 0;
    this.motor.grounded = true;
    this.body.group.position.set(p.x, p.y, p.z);
    this.body.setHeading(heading);
    this.path = null;
    this.pathTarget.set(Infinity, 0, 0);
    this.stuckT = 0;
    this.lastPos.copy(this.body.group.position);
    this.stepVel.set(0, 0, 0);
  }

  /** Choose a target (formation slot, trail point or aim-cone sidestep). */
  think(squad: Squad, player: SquadPlayer): void {
    const nav = squad.nav;
    const p = squad.playerFeet;
    const fwd = squad.forward;
    const right = squad.right;
    const me = this.position;
    const view = player.viewDirection(tmpA).setY(0);
    if (view.lengthSq() > 1e-6) view.normalize();
    const side = tmpB.set(-view.z, 0, view.x);
    // A good spot: somewhere to stand, reachable, and never in Jay's line of fire.
    const ok = (t: P3, from: P3): boolean => !squad.inAimCone(t, view) && !squad.crossesAimCone(me, t, view) && squad.standable(t) && nav.direct(from, t, 0.25);

    // Out of the aim cone first: Jay must always have a clear shot.
    if (squad.aimHeld >= SQUAD_TUNING.aimHold && squad.inAimCone(me, view)) {
      // Commit to a side for the whole dodge, so a sweeping view doesn't flip it back and forth.
      const aview = view;
      if (this.dodgeSide === 0) this.dodgeSide = (me.x - p.x) * side.x + (me.z - p.z) * side.z >= 0 ? 1 : -1;
      const away = this.dodgeSide;
      const okDodge = (t: P3): boolean => !squad.inAimCone(t, aview) && squad.standable(t) && nav.direct(me, t, 0.25);
      // The smallest sidestep that clears the cone: out to its edge plus a margin, measured
      // from the line of fire at this distance; wider steps if that spot is blocked.
      const along = (me.x - p.x) * aview.x + (me.z - p.z) * aview.z;
      const footX = p.x + aview.x * along;
      const footZ = p.z + aview.z * along;
      const edge = Math.max(0.5, along) * Math.tan(SQUAD_TUNING.aimCone) + 0.6;
      for (const k of [away, -away]) {
        for (const m of [1, 1.35, 1.8, 2.4]) {
          const t = tmpC.set(footX + side.x * k * edge * m, me.y, footZ + side.z * k * edge * m);
          if (okDodge(t)) {
            this.dodgeSide = k;
            this.target.copy(t);
            this.mode = 'aimDodge';
            return;
          }
        }
      }
    }
    this.dodgeSide = 0;

    // Close enough: stop and stay put. Only start again once Jay has moved off.
    const toJay = Math.hypot(me.x - p.x, me.z - p.z);
    if (this.following && toJay <= SQUAD_TUNING.stopDistance) this.following = false;
    else if (!this.following && toJay > SQUAD_TUNING.resumeDistance) this.following = true;
    if (!this.following) {
      this.target.copy(me);
      this.mode = 'idle';
      return;
    }

    // Formation slot (or its mirror on this mate's side), if Jay can see it and it is somewhere to stand.
    const [r, b] = this.role.slot;
    for (const rr of [r, -r]) {
      const slot = tmpC.set(p.x + right.x * rr - fwd.x * b, p.y, p.z + right.z * rr - fwd.z * b);
      if (ok(slot, p)) {
        this.target.copy(slot);
        this.mode = 'slot';
        return;
      }
    }
    // Otherwise follow Jay's footsteps, unless they lead in front of him (he turned round).
    const trail = squad.trailPoint(this.role.trail);
    if (ok(trail, p) || (!squad.inAimCone(trail, view) && !squad.crossesAimCone(me, trail, view) && squad.standable(trail))) {
      this.target.copy(trail);
      this.mode = 'trail';
      return;
    }
    // Last resort: beside Jay, on this mate's side.
    const mySide = r >= 0 ? 1 : -1;
    for (const [sr, sb] of [[2, 0.5], [2, -0.5], [-2, 0.5], [3, 1.5], [-3, 1.5]] as const) {
      const t = tmpC.set(p.x + right.x * sr * mySide - fwd.x * sb, p.y, p.z + right.z * sr * mySide - fwd.z * sb);
      if (ok(t, p)) {
        this.target.copy(t);
        this.mode = 'slot';
        return;
      }
    }
    // Nowhere better: stay put (and out of the way, since nothing above put us in the cone).
    this.target.copy(me);
    this.mode = 'idle';
  }

  update(dt: number, squad: Squad, player: SquadPlayer, cameraPos: THREE.Vector3 | null): void {
    this.publishRevive(squad);
    // Held, scripted or down, the follow step below does not move him.
    if (this.rideLocked || this.scripted || this.downed) this.stepVel.set(0, 0, 0);
    // Riding the train: stand where placed, face Jay, move only when his body pushes them (the director's player pass).
    if (this.rideLocked) {
      this.path = null;
      this.target.copy(this.position);
      this.mode = 'idle';
      this.wayPhase = null;
      this.body.lookTarget = squad.playerHead;
      this.body.aimTarget = null;
      this.body.steer(null, dt, { maxSpeed: 0 });
      this.body.update(dt, cameraPos);
      return;
    }
    // A sequence is driving this body (npc actions): the NPC director moves and animates it.
    if (this.scripted) {
      if (this.body.handTargets.L || this.body.handTargets.R || this.body.plantFeet) this.clearTaskRig();
      return;
    }
    if ((this.grapple || this.legHold) && !this.downed) {
      // Held: no follow, no give-way; he fights for himself (D5, D7).
      this.stepHeld(dt, squad);
      if (this.id === 'engineer') this.updateInjury(dt, squad, player);
      this.body.update(dt, cameraPos);
      return;
    }
    if (this.downed) {
      this.downedT -= dt;
      if (this.downedT <= 0) this.getUp(squad, false);
      this.body.lookTarget = null;
      this.body.aimTarget = null;
      this.body.steer(null, dt, { maxSpeed: 0 });
      this.body.update(dt, cameraPos);
      return;
    }
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = SQUAD_TUNING.think;
      this.think(squad, player);
      this.decide(squad, player);
    }
    const me = this.position;
    const toTarget = Math.hypot(this.target.x - me.x, this.target.z - me.z);
    const desired = tmpD.set(0, 0, 0);
    let speed = 0;

    // Dodges are short hops, so they need to land precisely.
    const errand = this.mode === 'task' || this.mode === 'revive' || this.mode === 'backoff';
    const arrive = this.mode === 'aimDodge' ? 0.15 : this.mode === 'revive' ? REVIVE.reach * 0.8 : this.mode === 'task' ? 0.12 : SQUAD_TUNING.arrive;
    // Reaching the spot near Jay counts as stopping, even if it is just beyond 10 ft.
    if (!errand && this.following && toTarget <= arrive && Math.hypot(me.x - squad.playerFeet.x, me.z - squad.playerFeet.z) <= SQUAD_TUNING.resumeDistance) {
      this.following = false;
      this.target.copy(me);
      this.mode = 'idle';
    }
    if (toTarget > arrive) {
      this.repathT -= dt;
      if (!this.path || this.repathT <= 0 || this.pathTarget.distanceTo(this.target) > 0.4) {
        this.repathT = SQUAD_TUNING.repath;
        this.path = squad.nav.findPath(me, this.target, { radius: 0.25 });
        this.pathIndex = 0;
        this.pathTarget.copy(this.target);
      }
      if (this.path) {
        let wp = this.path[this.pathIndex];
        while (wp && this.pathIndex < this.path.length - 1 && Math.hypot(wp.x - me.x, wp.z - me.z) < 0.5) wp = this.path[++this.pathIndex];
        if (wp) desired.set(wp.x - me.x, 0, wp.z - me.z).normalize();
      }
      // Further behind = faster; from a walk up to just over Jay's sprint.
      // A normal walk; brisker the further behind, a jog only when well behind.
      const behind = Math.hypot(me.x - squad.playerFeet.x, me.z - squad.playerFeet.z);
      speed = behind < 6 ? SQUAD_TUNING.walk : behind < 12 ? THREE.MathUtils.lerp(SQUAD_TUNING.walk, SQUAD_TUNING.brisk, (behind - 6) / 6) : SQUAD_TUNING.jog;
      // Stepping out of the line of fire: a purposeful step, not a scramble.
      if (this.mode === 'aimDodge') speed = Math.max(speed, 1.8);
      // Errands: a jog to a downed teammate, a brisk walk to a panel (easing into the wall) or out of reach.
      if (this.mode === 'revive') speed = SQUAD_TUNING.jog;
      else if (this.mode === 'task') speed = toTarget < 1.2 ? Math.max(0.65, Math.min(SQUAD_TUNING.brisk, toTarget * 1.9)) : Math.max(speed, SQUAD_TUNING.brisk);
      else if (this.mode === 'backoff') speed = Math.max(speed, SQUAD_TUNING.brisk);
      // Moving again: drop a work or aim pose so the walk cycle shows.
      const rest = squad.restPose(this);
      if (!this.body.poseIs(rest) && this.gestureLeft <= 0 && !this.reloading) this.body.setPose(rest, 0.3);
    }

    // Give way: Jay is solid to them, so a mate standing in his way steps out of his line (out of a
    // doorway along its normal, away from him) within ~0.5 s and comes back to the follow AI once he
    // has moved on. Combat and follow give way anywhere; panel work and revives only in a doorway.
    let yielding = false;
    let turnRate = 3.2;
    let accel = 2.2;
    const wish = player.wish;
    if (wish && (this.wayPhase || (desired.lengthSq() < 1e-6 && this.body.speed < 0.3))) {
      const env: WayEnv = {
        nav: squad.nav,
        colliders: squad.colliders,
        occupied: (x, z, r) => squad.mates.some((o) => o !== this && Math.hypot(o.motor.x - x, o.motor.z - z) < r + o.body.footprint.r),
      };
      const free = this.behaviour === 'follow' || this.behaviour === 'combat';
      if (this.way.press(dt, me, this.body.footprint.r, squad.playerFeet, wish, env, free ? 'any' : 'door')) {
        this.wayPhase = 'out';
        this.wayT = 0;
      }
      if (this.wayPhase) {
        this.wayT += dt;
        yielding = true;
        const s = this.way.spot!;
        const d = Math.hypot(s.x - me.x, s.z - me.z);
        if (this.wayPhase === 'out' && d > 0.12 && this.wayT < 2.5) {
          desired.set(s.x - me.x, 0, s.z - me.z).normalize();
          speed = GIVE_WAY.speed * Math.min(1, 0.4 + d * 2);
          turnRate = GIVE_WAY.turnRate;
          accel = GIVE_WAY.accel;
        } else {
          this.wayPhase = 'hold';
          desired.set(0, 0, 0);
          speed = 0;
          if (this.way.movedOn(dt, squad.playerFeet, wish) || this.wayT > 6) {
            this.wayPhase = null;
            this.way.reset();
            yielding = false;
          }
        }
      }
    }

    // Keep apart from Jay and each other (a softer shove than the give-way above).
    // Skip during panel tasks so Jay watching nearby never blocks the approach or slides a worker off the device.
    let face: number | undefined;
    if (this.behaviour !== 'task') {
      const sep = tmpE.set(0, 0, 0);
      const push = (o: P3, radius: number): void => {
        const dx = me.x - o.x;
        const dz = me.z - o.z;
        const d = Math.hypot(dx, dz);
        if (d >= radius || d < 1e-4) return;
        const k = (radius - d) / radius / d;
        sep.x += dx * k;
        sep.z += dz * k;
      };
      if (!yielding) push(squad.playerFeet, SQUAD_TUNING.personalPlayer);
      for (const m of squad.mates) if (m !== this) push(m.position, SQUAD_TUNING.personalMate);
      if (sep.lengthSq() > 1e-6) {
        // Standing in follow (nothing else sets his facing): the push steps him aside as he faces, at its own pace,
        // carrying on whatever way he was still moving. Steering into it turned him away from whoever crowded him, so
        // a mate stopping beside the other could swing past Jay's back and his turn toward Jay then went the long way round.
        const sidestep = this.behaviour === 'follow' && desired.lengthSq() < 1e-6;
        desired.addScaledVector(sep, 2.2);
        speed = Math.max(speed, 1.0);
        if (sidestep) {
          face = this.body.heading;
          speed *= Math.min(1, desired.length());
          desired.add(this.stepVel);
        }
      }
    }

    if (this.working && desired.lengthSq() < 1e-6) accel = 7;
    const vel = this.body.steer(desired.lengthSq() > 1e-6 ? desired : null, dt, { maxSpeed: speed, turnRate, accel, ...(face !== undefined ? { face } : {}) });
    this.stepVel.copy(vel);
    moveBody(this.motor, vel.x * dt, vel.z * dt, dt, MOTOR, squad.colliders);
    // The half step away from a blow (D3), through the motor so walls stop it.
    if (this.blowStepT > 0) {
      const k = Math.min(dt, this.blowStepT);
      this.blowStepT -= dt;
      moveBody(this.motor, this.blowStep.x * k, this.blowStep.z * k, dt, MOTOR, squad.colliders);
    }
    this.body.group.position.set(this.motor.x, this.motor.y, this.motor.z);

    // Idle: look at Jay now and then; while moving, look where they walk.
    if (this.behaviour !== 'follow') {
      this.body.lookTarget = null;
      this.body.aimTarget = null;
    } else if (speed === 0 && this.body.speed < 0.2) {
      this.mode = this.mode === 'aimDodge' ? 'aimDodge' : 'idle';
      this.body.lookTarget = squad.playerHead;
      // Turn the body toward Jay slowly when he is off to the side.
      // Turn toward Jay, slowly, only when he is well off to the side.
      const face = tmpE.set(squad.playerFeet.x - me.x, 0, squad.playerFeet.z - me.z);
      if (face.lengthSq() > 0.25) {
        const want = Math.atan2(-face.x, -face.z);
        const off = Math.abs(Math.atan2(Math.sin(want - this.body.heading), Math.cos(want - this.body.heading)));
        if (off > 0.8) this.body.steer(face.normalize(), dt, { maxSpeed: 0, turnRate: 1.0 });
      }
    } else {
      this.body.lookTarget = null;
      this.body.aimTarget = null;
    }

    // Stuck: wanted to move but barely did.
    if (speed > 0) {
      const moved = Math.hypot(me.x - this.lastPos.x, me.z - this.lastPos.z);
      this.stuckT = moved < speed * dt * 0.1 ? this.stuckT + dt : Math.max(0, this.stuckT - dt);
      if (this.stuckT > 1.5) {
        this.path = null;
        this.stuckT = 0;
      }
    }
    this.lastPos.copy(me);
    this.act(dt, squad, player);
    this.idleGestures(dt, squad);
    if (this.id === 'engineer') this.updateInjury(dt, squad, player);
    this.body.update(dt, cameraPos);
  }
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpD = new THREE.Vector3();
const tmpE = new THREE.Vector3();

export interface SquadDeps {
  ctx: HumanoidContext;
  nav: Navigator;
  player: SquadPlayer;
  /** Live enemies (ADR-0007); can also be set later with `setEnemies`. */
  enemies?: SquadEnemySource | null;
  difficulty?: () => SquadDifficulty;
  /** Where squad events go (barks, HUD). */
  emit?: (name: keyof SquadEvents, payload: SquadEvents[keyof SquadEvents]) => void;
  /** Giles's voice: rasp per infection stage; laugh removed at the reveal. */
  speech?: { setRasp(speaker: string, amount: number | null): void; setLaugh?(speaker: string, on: boolean): void } | null;
  /** The playthrough's flags: `giles.infectionStage` drives the reveal ladder. */
  flags?: () => Record<string, string | number | boolean>;
  /** Jay went down with the medic down: end the run (the player is killed). */
  gameOver?: () => void;
}

const STANDARD: SquadDifficulty = { squadDamage: 1.0, squadAccuracy: 0.5, medicDownedTime: 10, squadDamageTaken: 0.85 };

export class Squad {
  readonly group = new THREE.Group();
  readonly mates: SquadMate[];
  readonly nav: Navigator;
  readonly playerFeet = new THREE.Vector3();
  readonly playerHead = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  /** Seconds Jay has been aiming down sights. */
  aimHeld = 0;
  /** ADR-0011 kill-share guard. */
  readonly kills = new KillShare();
  enemies: SquadEnemySource | null;
  /** ADR-0022 ladder stage (0..3, 4 = reveal). */
  infectionStage = 0;
  private readonly deps: SquadDeps;
  private readonly rng = new Rng('squad-fire');
  /** Where misses go: its own stream, so it never shifts the hit rolls. */
  private readonly missRng = new Rng('squad-miss');
  private wasDowned = false;
  private stageT = 0;
  private readonly player: SquadPlayer;
  private readonly trail: THREE.Vector3[] = [];
  private placed = false;

  /** The speech manager arrives after the squad is built (main.ts): Giles's rasp and laugh (ADR-0022). */
  setSpeech(speech: NonNullable<SquadDeps['speech']>): void {
    this.deps.speech = speech;
  }

  constructor(deps: SquadDeps) {
    this.nav = deps.nav;
    this.player = deps.player;
    this.deps = deps;
    this.enemies = deps.enemies ?? null;
    this.group.name = 'squad';
    this.mates = ROLES.map((r) => new SquadMate(r, deps.ctx));
    for (const m of this.mates) {
      this.group.add(m.body.group, m.weaponLight, m.weaponLightTarget);
      if (m.chestLamp) this.group.add(m.chestLamp);
    }
  }

  /**
   * Put every weapon light back on its mate. Call after anything that moves, hides or shows a mate: `update` does for
   * its own step, and the session does again once the NPC director has run.
   */
  syncWeaponLights(): void {
    for (const m of this.mates) m.updateWeaponFlashlight();
  }

  get colliders(): Navigator['world'] {
    return this.nav.world;
  }

  mate(id: SquadId): SquadMate {
    return this.mates.find((m) => m.id === id)!;
  }

  setEnemies(source: SquadEnemySource | null): void {
    this.enemies = source;
  }

  /**
   * Has the Lab B drop happened (`gunDrawn` or `drop_done`)? From then on August and Tomas keep their pistols in hand
   * and only put them away to work a door (the task pose replaces the aim pose).
   */
  get gunsDrawn(): boolean {
    const f = this.deps.flags?.();
    return !!f && (f['gunDrawn'] === true || f['drop_done'] === true);
  }

  /**
   * The pose a mate returns to when nothing else holds him: low-ready pistol after the drop, otherwise idle. Okafor, unarmed,
   * always rests empty-handed (squad-gun-discipline D1).
   */
  restPose(m?: SquadMate): string {
    return this.gunsDrawn && (m?.armed ?? true) ? 'idle_pistol' : 'idle';
  }

  enemyList(): readonly SquadEnemy[] {
    return this.enemies?.list() ?? [];
  }

  difficulty(): SquadDifficulty {
    return this.deps.difficulty?.() ?? STANDARD;
  }

  emit<K extends keyof SquadEvents>(name: K, payload: SquadEvents[K]): void {
    this.deps.emit?.(name, payload);
  }

  /** Jay killed something (wire to the enemy death event): feeds the kill-share guard. */
  recordKill(by: 'player' | 'squad'): void {
    this.kills.record(by);
  }

  /** The best target for this mate, or null (role preferences, ADR-0011). */
  combatTarget(m: SquadMate): SquadEnemy | null {
    const list = this.enemyList();
    if (!list.length) return null;
    const eng = this.mate('engineer');
    return pickTarget(list, {
      me: m.position,
      role: m.id,
      player: this.playerFeet,
      medic: this.mate('medic').position,
      engineer: eng.position,
      engineerWorking: eng.working,
      current: m.targetId,
      canSee: (e) => this.nav.direct({ x: m.position.x, y: m.position.y, z: m.position.z }, e.position, 0),
    });
  }

  /**
   * One shot: accuracy and damage from difficulty, halved by the kill-share guard. Only an armed mate fires (D1). A miss flies
   * past the target and strikes the level behind or beside it (`impact`, D5); it never touches the target.
   */
  fire(m: SquadMate, e: SquadEnemy): void {
    if (!m.armed) return;
    const diff = this.difficulty();
    const hit = this.rng.next() < diff.squadAccuracy;
    const gun = shotPoints(m);
    let killed = false;
    if (hit && this.enemies) {
      const damage = COMBAT.playerDamage * diff.squadDamage * this.kills.factor;
      killed = this.enemies.shoot(e.id, aimFor(m.id, e), damage, gun.muzzle);
      if (killed) this.kills.record('squad');
    }
    const impact = hit ? null : this.missImpact(gun.muzzle, e);
    this.emit('squad:fired', { id: m.id, enemy: e.id, hit, killed, ...gun, ...(impact ? { impact } : {}) });
  }

  /**
   * Where a missed shot lands: from the muzzle toward the target's chest, turned aside by 2-6 degrees (never less than clears
   * a body), on to the first level collider within MISS_RANGE. Null when it strikes nothing.
   */
  missImpact(from: Vec3, e: SquadEnemy): Vec3 | null {
    const to = missTmp.a.set(e.position.x - from.x, e.position.y + 1.25 - from.y, e.position.z - from.z);
    const dist = to.length();
    if (dist < 1e-3) return null;
    to.divideScalar(dist);
    // Clear the target's body (a 0.45 m half-width) at its distance; otherwise 2-6 degrees.
    const angle = Math.max(THREE.MathUtils.degToRad(2 + this.missRng.next() * 4), Math.atan2(0.45, dist));
    // A random side, around the line of fire.
    const side = missTmp.b.set(-to.z, 0, to.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = missTmp.c.crossVectors(side, to).normalize();
    const spin = this.missRng.next() * Math.PI * 2;
    const axis = side.multiplyScalar(Math.cos(spin)).addScaledVector(up, Math.sin(spin) * 0.5).normalize();
    const dir = to.applyAxisAngle(axis, angle);
    const t = rayLevel(this.nav.world, from, dir, MISS_RANGE);
    return t === null ? null : { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t };
  }

  /** An enemy hit a squadmate (the enemy AI calls this): `blow` says what struck him and from where (D1). */
  damageMate(id: SquadId, amount: number, blow?: Blow): void {
    this.mate(id).hurt(amount, this, blow);
  }

  /** An enemy grabs, or a crawler or dragger latches, a mate (D4, D6). False when it cannot now. */
  grabMate(id: SquadId, by: string, from: THREE.Vector3): boolean {
    // One squadmate held at a time (D4).
    if (this.mates.some((m) => m.heldBy !== null)) return false;
    return this.mate(id).grab(by, from, this);
  }

  latchMate(id: SquadId, by: string, from: THREE.Vector3, mode: 'crawl' | 'drag'): boolean {
    return this.mate(id).latch(by, from, mode, this);
  }

  /**
   * A point-blank round (D5, D7): Giles, breaking free, fires into the staggered enemy at his feet. It always hits, at the
   * squad's usual per-shot damage (the kill-share guard still halves it).
   */
  pointBlank(m: SquadMate, e: SquadEnemy): void {
    if (!m.armed) return;
    const gun = shotPoints(m);
    let killed = false;
    if (this.enemies) {
      const damage = COMBAT.playerDamage * this.difficulty().squadDamage * this.kills.factor;
      killed = this.enemies.shoot(e.id, 'torso', damage, gun.muzzle);
      if (killed) this.kills.record('squad');
    }
    this.emit('squad:fired', { id: m.id, enemy: e.id, hit: true, killed, ...gun });
  }

  /** Heal marks and carriage and drop every hold on both mates (D11): load, restore, restart, title. */
  clearHurt(): void {
    for (const m of this.mates) m.clearHurt();
  }

  /**
   * Start a panel job (sequence `npcTask`): Giles's bypass/power, Okafor's biometric lock.
   * Replaces any job the mate had. The returned task resolves `whenDone`.
   */
  startTask(id: SquadId, kind: string, opts: { at?: P3 | null; yaw?: number; panel?: string | null; device?: TaskDevice | null; duration?: number } = {}): SquadTask {
    const m = this.mate(id);
    m.clearTaskRig();
    const payload = (t: SquadTask): SquadEvents['squad:taskProgress'] => ({ id, task: t.kind, panel: t.panel, progress: t.progress });
    const ev: TaskEvents = {
      progress: (t) => this.emit('squad:taskProgress', payload(t)),
      paused: (t) => this.emit('squad:taskPaused', payload(t)),
      resumed: (t) => this.emit('squad:taskResumed', payload(t)),
      done: (t) => this.emit('squad:taskDone', payload(t)),
    };
    const task = new SquadTask(kind, { ...opts, who: id }, ev);
    m.task = task;
    m.thinkNow();
    this.emit('squad:taskStarted', payload(task));
    return task;
  }

  /** Enemy target weights (ADR-0011) for the enemy AI: the player is 1.0 on its side. */
  weights(): Array<{ id: SquadId; position: THREE.Vector3; weight: number }> {
    return this.mates.map((m) => ({
      id: m.id,
      position: m.position,
      weight: enemyWeight(m.id, { reviving: m.revive !== null, working: m.working, downed: m.downed }),
    }));
  }

  /** Giles's visible tells (ADR-0022): bandage once `giles.bandaged`, veins and sweat from stage 3. Restored with the flags. */
  applyTells(bandaged: boolean): void {
    this.mate('engineer').body.setTells(tellsFor(this.infectionStage, bandaged));
  }

  /** ADR-0022 ladder: rasp and laugh follow the stage; idle tells follow it too. */
  setInfectionStage(stage: number): void {
    if (stage === this.infectionStage) return;
    this.infectionStage = stage;
    const rung = ladderStage(stage);
    this.deps.speech?.setRasp('engineer', rung.rasp > 0 ? rung.rasp : null);
    this.deps.speech?.setLaugh?.('engineer', rung.laugh);
    this.emit('squad:infectionStage', { stage });
  }

  /** Somewhere a body can stand: floor under it within a step, nothing at body height. */
  standable(p: P3): boolean {
    const floor = floorHeight(p.x, p.z, p.y + MOTOR.stepHeight, MOTOR, this.nav.world);
    if (!(floor > p.y - 0.4)) return false;
    return this.nav.direct({ x: p.x, y: p.y, z: p.z + 0.001 }, { x: p.x + 0.001, y: p.y, z: p.z }, 0.3);
  }

  /** Is p inside Jay's aim cone (horizontal), within range? `view` is his flat, normalised view. */
  inAimCone(p: P3, view: THREE.Vector3): boolean {
    const dx = p.x - this.playerFeet.x;
    const dz = p.z - this.playerFeet.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3 || d > SQUAD_TUNING.aimConeRange) return false;
    return (dx * view.x + dz * view.z) / d > Math.cos(SQUAD_TUNING.aimCone);
  }

  /** Does walking straight from a to b pass through Jay's aim cone? */
  crossesAimCone(a: P3, b: P3, view: THREE.Vector3): boolean {
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      if (this.inAimCone({ x: a.x + (b.x - a.x) * t, y: a.y, z: a.z + (b.z - a.z) * t }, view)) return true;
    }
    return false;
  }

  /** The point `dist` metres back along Jay's footsteps (or Jay's feet if the trail is short). */
  trailPoint(dist: number): THREE.Vector3 {
    let left = dist;
    let prev = this.playerFeet;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const p = this.trail[i]!;
      const d = prev.distanceTo(p);
      if (d >= left) return tmpC.copy(prev).lerp(p, left / d);
      left -= d;
      prev = p;
    }
    return tmpC.copy(prev);
  }

  /** Put both squadmates near Jay, behind him and out of view where possible. */
  placeNearPlayer(): void {
    this.readPlayer();
    this.trail.length = 0;
    for (const m of this.mates) {
      if (m.scripted || m.rideLocked) continue; // a sequence (or the train ride) has placed them
      const spot = this.spawnSpot(m);
      m.place(spot, this.player.yaw);
    }
    this.placed = true;
  }

  /**
   * A load or checkpoint restart happened (checkpoint-restore spec): the next update puts every
   * squadmate no restore scene holds next to Jay, instead of relying on the jump check.
   */
  requestPlacement(): void {
    this.placed = false;
    // A full magazine and no reload running (squad-gun-discipline D3).
    for (const m of this.mates) m.refill();
    // Wounds, carriage, grapple and latch clear on a load, restart or checkpoint restore (squad-hit-reactions D11).
    this.clearHurt();
  }

  /**
   * Scene step `squadRegroup` (squad-tasks spec): a squadmate more than `distance` from Jay and out
   * of his view moves to a spot near him, behind him where possible. Held squadmates count too: the
   * step runs at the start of a beat, often while the previous scene still holds them. Returns the
   * ids moved.
   */
  regroup(distance = REGROUP_DISTANCE): SquadId[] {
    this.readPlayer();
    const moved: SquadId[] = [];
    for (const m of this.mates) {
      if (m.downed || m.rideLocked) continue;
      if (m.position.distanceTo(this.playerFeet) <= distance || this.canSee(m.position)) continue;
      m.place(this.spawnSpot(m), this.player.yaw);
      moved.push(m.id);
    }
    return moved;
  }

  /**
   * Scene step `gatherIn` timed out (scene-gathering spec): each squadmate `inside` says is outside
   * the room moves to a spot near Jay, who is in it. Held or not, visible or not: the scene waited.
   */
  placeIn(inside: (p: P3) => boolean): SquadId[] {
    this.readPlayer();
    const moved: SquadId[] = [];
    for (const m of this.mates) {
      if (m.rideLocked || inside(m.position)) continue;
      const spot = this.spawnSpot(m);
      m.place(spot, this.player.yaw);
      moved.push(m.id);
    }
    return moved;
  }

  /**
   * Scene step `squadCatchUpIn` (morning-briefing spec): move any squadmate outside `inside` into
   * the room ONLY when they are out of Jay's view, landing at an unseen spot (preferring `entry`
   * just inside the doorway, or a spot behind Jay inside the room). Never pops visibly in view.
   */
  /**
   * Bring squadmates outside the room inside it, unseen. `force` (a scene on rails, the view held elsewhere): every
   * mate goes to the entry spots, wherever he is and whether or not Jay could see him, so none is left in a doorway
   * that is about to seal (overhaul-priya-r08-death D41).
   */
  catchUpIn(inside: (p: P3) => boolean, entry?: P3 | null, force = false): SquadId[] {
    this.readPlayer();
    const moved: SquadId[] = [];
    const unseen = (p: P3): boolean => force || !this.canSee(tmpA.set(p.x, p.y, p.z));
    for (const m of this.mates) {
      if (m.downed || m.rideLocked || (!force && (inside(m.position) || this.canSee(m.position)))) continue;
      let spot: P3 | null = null;
      if (entry && inside(entry) && unseen(entry) && this.standable(entry)) {
        const off = m.id === 'engineer' ? -0.45 : 0.45;
        const alt = { x: entry.x, y: entry.y, z: entry.z + off };
        spot = inside(alt) && this.standable(alt) && unseen(alt) ? alt : entry;
      }
      if (!spot) {
        const behind = this.spawnSpot(m);
        if (inside(behind) && unseen(behind)) spot = behind;
      }
      if (!spot) continue;
      m.place(spot, this.player.yaw);
      moved.push(m.id);
    }
    return moved;
  }

  private spawnSpot(m: SquadMate): P3 {
    const p = this.playerFeet;
    const role = ROLES.find((r) => r.id === m.id)!;
    const [r, b] = role.slot;
    const slot = { x: p.x + this.right.x * r - this.forward.x * b, y: p.y, z: p.z + this.right.z * r - this.forward.z * b };
    if (this.standable(slot) && this.nav.direct(p, slot, 0.3)) return slot;
    // Nearest nav node behind Jay that he can walk to.
    let best: P3 | null = null;
    let bestScore = Infinity;
    for (const n of this.nav.nodes) {
      const dx = n.x - p.x;
      const dz = n.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.2 || d > 8 || Math.abs(n.y - p.y) > 0.5) continue;
      const behind = -(dx * this.forward.x + dz * this.forward.z) / d;
      const score = Math.abs(d - b) - behind * 2 + (this.mates.some((o) => o !== m && o.position.distanceTo(tmpA.set(n.x, n.y, n.z)) < 1) ? 5 : 0);
      if (score < bestScore && this.nav.direct(p, n, 0.25)) {
        bestScore = score;
        best = n;
      }
    }
    return best ?? { x: p.x, y: p.y, z: p.z };
  }

  private readPlayer(): void {
    const b = this.player.body;
    this.playerFeet.set(b.x, b.y, b.z);
    this.player.eyePosition(this.playerHead);
    const yaw = this.player.yaw;
    this.forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  }

  update(dt: number, cameraPos: THREE.Vector3 | null): void {
    const before = this.playerFeet.clone();
    this.readPlayer();
    // A respawn, load or checkpoint restart moves Jay far in one step: bring the squad along.
    if (!this.placed || before.distanceTo(this.playerFeet) > 4) {
      this.placeNearPlayer();
      this.syncWeaponLights();
      return;
    }
    this.aimHeld = this.player.aimBlend > 0.5 ? this.aimHeld + dt : 0;
    // Reveal ladder from the flags (sequences set `giles.infectionStage`).
    this.stageT -= dt;
    if (this.stageT <= 0 && this.deps.flags) {
      this.stageT = 0.5;
      const flags = this.deps.flags();
      const v = flags['giles.infectionStage'];
      // A missing flag is stage 0 (a restart or load from before the first tell clears the ladder).
      this.setInfectionStage(typeof v === 'number' ? v : 0);
      this.applyTells(flags['giles.bandaged'] === true);
    }
    // Jay goes down: game over if the medic is already down (ADR-0011), else Okafor comes.
    const downed = this.player.downed === true;
    if (downed && !this.wasDowned && playerDownIsGameOver(this.mate('medic').downed)) {
      this.emit('squad:gameOver', { reason: 'medicDown' });
      this.deps.gameOver?.();
    }
    this.wasDowned = downed;
    this.kills.update(dt, this.mates.some((m) => m.behaviour === 'combat'));
    const last = this.trail.at(-1);
    if (!last || last.distanceTo(this.playerFeet) >= SQUAD_TUNING.trailStep) {
      this.trail.push(this.playerFeet.clone());
      if (this.trail.length > SQUAD_TUNING.trailLength) this.trail.shift();
    }
    for (const m of this.mates) {
      m.upkeepArms(dt, this);
      m.update(dt, this, this.player, cameraPos);
      m.updateScriptedAim(dt);
      m.updateScriptedFire(dt, this);
      this.catchUp(m);
    }
    this.syncWeaponLights();
  }

  /** Aim named squadmates' pistols and weapon flashlights at a live world target (or null to clear). */
  setAim(ids: readonly string[] | undefined, get: (() => P3 | null) | null): void {
    const targets = ids?.length ? ids : ['engineer', 'medic'];
    for (const raw of targets) {
      const sid: SquadId | null = raw === 'giles' || raw === 'engineer' ? 'engineer' : raw === 'okafor' || raw === 'medic' ? 'medic' : null;
      if (sid) this.mate(sid).setScriptedAim(get);
    }
  }

  /** Toggle weapon-mounted dynamic flashlights for the named squadmates (`giles`/`okafor` or `engineer`/`medic`). */
  setFlashlight(ids: readonly string[] | undefined, on: boolean): void {
    const targets = ids?.length ? ids : ['engineer', 'medic'];
    for (const raw of targets) {
      const sid: SquadId | null = raw === 'giles' || raw === 'engineer' ? 'engineer' : raw === 'okafor' || raw === 'medic' ? 'medic' : null;
      if (sid) this.mate(sid).setFlashlight(on);
    }
  }

  /**
   * Fire timed scripted pistol bursts toward a world point with boosted CCTV-readable muzzle flashes. `bursts: 0` stops any
   * volley in progress and leaves the mates aiming where they are (openspec juggernaut-walk-and-roar D7).
   */
  scriptedFire(opts: { ids?: readonly string[]; target?: P3; bursts?: number; interval?: number; boost?: number; gain?: number; positional?: boolean }): void {
    const targets = opts.ids?.length ? opts.ids : ['engineer', 'medic'];
    if (opts.bursts === 0 || !opts.target) {
      for (const raw of targets) {
        const sid: SquadId | null = raw === 'giles' || raw === 'engineer' ? 'engineer' : raw === 'okafor' || raw === 'medic' ? 'medic' : null;
        if (sid) this.mate(sid).stopScriptedFire();
      }
      return;
    }
    const target = opts.target;
    const bursts = opts.bursts ?? 6;
    const interval = opts.interval ?? 0.24;
    const boost = opts.boost ?? 3.2;
    let idx = 0;
    for (const raw of targets) {
      const sid: SquadId | null = raw === 'giles' || raw === 'engineer' ? 'engineer' : raw === 'okafor' || raw === 'medic' ? 'medic' : null;
      if (!sid) continue;
      const m = this.mate(sid);
      // Only an armed mate fires; one named here unarmed turns to watch the point instead (D1).
      m.startScriptedFire(target, bursts, interval, boost, idx * (interval * 0.45), opts.gain ?? 1, opts.positional === true);
      if (m.armed) idx++;
    }
  }

  /** Far away and out of sight: reappear on Jay's trail behind him (ADR-0011). */
  private catchUp(m: SquadMate): void {
    if (m.scripted || m.rideLocked || m.downed || m.behaviour === 'task' || m.behaviour === 'revive') return;
    const d = m.position.distanceTo(this.playerFeet);
    if (d < SQUAD_TUNING.teleportDistance || this.canSee(m.position)) return;
    for (const back of [5, 7, 9, 4]) {
      const t = this.trailPoint(back);
      const behind = (t.x - this.playerFeet.x) * this.forward.x + (t.z - this.playerFeet.z) * this.forward.z < 0;
      if (behind && !this.canSee(t) && this.standable(t)) {
        m.place(t, this.player.yaw);
        return;
      }
    }
  }

  /** Is a point in front of Jay with a clear line from his eyes? */
  canSee(p: THREE.Vector3): boolean {
    return inPlayerView(this.playerHead, this.forward, p, (a, b) => this.nav.direct(a, b, 0));
  }

  /** Dispose both squadmates' humanoid bodies and clear the group (session teardown). */
  dispose(): void {
    for (const m of this.mates) {
      m.setFlashlight(false);
      m.weaponLight.dispose();
      m.body.dispose();
    }
    this.group.clear();
  }
}

const shotTmp = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
const missTmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3() };
/** How far a missed shot is followed into the level (m). */
const MISS_RANGE = 40;

/** Distance along the unit ray to the nearest level collider within `max`, or null (slab tests over the boxes it passes). */
export function rayLevel(world: Navigator['world'], o: Vec3, d: Vec3, max: number): number | null {
  const bx = o.x + d.x * max;
  const bz = o.z + d.z * max;
  const boxes = world.query(Math.min(o.x, bx), Math.min(o.z, bz), Math.max(o.x, bx), Math.max(o.z, bz), rayScratch);
  let best: number | null = null;
  for (const b of boxes) {
    let t0 = 0;
    let t1 = max;
    let ok = true;
    for (let k = 0; k < 3 && ok; k++) {
      const ok0 = k === 0 ? o.x : k === 1 ? o.y : o.z;
      const dk = k === 0 ? d.x : k === 1 ? d.y : d.z;
      const lo = b.min[k]!;
      const hi = b.max[k]!;
      if (Math.abs(dk) < 1e-12) {
        if (ok0 < lo || ok0 > hi) ok = false;
        continue;
      }
      let ta = (lo - ok0) / dk;
      let tb = (hi - ok0) / dk;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) ok = false;
    }
    // A ray starting inside a box (t0 = 0) is the gun inside a collider: no strike there.
    if (ok && t0 > 1e-4 && (best === null || t0 < best)) best = t0;
  }
  rayScratch.length = 0;
  return best;
}
const rayScratch: Aabb[] = [];
const xyz = (v: THREE.Vector3): Vec3 => ({ x: v.x, y: v.y, z: v.z });

/**
 * Where a mate's shot comes from (squad-sidearms D4): the held pistol's muzzle and ejection port and the gun's right vector, in
 * world space, or, with no pistol showing (the body not loaded, or out of the aim pose), the old point 1.4 m above the mate, with
 * the ejection there too and the body's right.
 */
export function shotPoints(m: { position: THREE.Vector3; body: Humanoid }): { muzzle: Vec3; ejectPort: Vec3; right: Vec3; forward: Vec3; fromPistol: boolean } {
  const gun = m.body.pistol;
  if (gun) {
    m.body.group.updateMatrixWorld(true);
    gun.muzzle.getWorldQuaternion(shotTmp.q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(shotTmp.q);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(shotTmp.q);
    return { muzzle: xyz(gun.muzzle.getWorldPosition(shotTmp.p)), ejectPort: xyz(gun.ejectPort.getWorldPosition(shotTmp.p)), right: xyz(right), forward: xyz(forward), fromPistol: true };
  }
  const at = { x: m.position.x, y: m.position.y + 1.4, z: m.position.z };
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(m.body.group.quaternion);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(m.body.group.quaternion);
  return { muzzle: at, ejectPort: { ...at }, right: xyz(right), forward: xyz(forward), fromPistol: false };
}
