import * as THREE from 'three';
import { bladeCreatureProfile } from '../actors/bodyModelLibrary.ts';
import type { HumanoidContext } from '../actors/humanoid.ts';
import type { ClearBand, GoreClip } from '../actors/goreClip.ts';
import { JOINT_NAMES, type JointName } from '../actors/skeleton.ts';
import { beatTrack, clipSpeedAt, type KillBeat, type KillEvent, type KillStyle, type KillTable, type TouchFollow, type TouchPart } from '../data/types/kills.ts';
import type { TargetRef, Vec3Like } from '../script/types.ts';
import { KillRoute, yawAlong, type RouteKnot } from './killRoute.ts';
import { KillRun } from './killRun.ts';
import { planTip, tipPose, type TipPlan } from './killTip.ts';
import type { KillAttacker } from './killAttacker.ts';
import type { NpcActor } from './npcActor.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** Live wet contact on the victim's side of a partition, independent of gore and sound playback. */
    'kill:palm': { npc: string; glass: TargetRef; hand: 'L' | 'R'; at: Vec3Like; mouth: Vec3Like };
    /** The score ducks once at the start of a flurry. */
    'creature:pound': { npc: string };
    /** One landing, after posing. */
    'creature:glassHit': { npc: string; glass: TargetRef; left: Vec3Like; right: Vec3Like };
    /** A `mauled` victim says a line (her beat's `lines`), from her own head. */
    'kill:say': { npc: string; line: string };
    /** A `mauled` victim's voice stops now (a slam impact, a toss landing, or the throw into the glass). */
    'kill:cut': { npc: string };
    /** A slam impact or a toss landing (`n` counts from 1 in its beat) at `at`: sequences wait on it, the view jolts with it. */
    'kill:impact': { npc: string; n: number; at?: Vec3Like; instant?: boolean };
    /** Bring a `mauled` attacker's stare forward (the first bang on the glass); `npc` is the victim, or every kill. */
    'kill:notice': { npc?: string };
    /** The attacker stopped to stare at Jay. */
    'kill:noticed': { npc: string; attacker: string };
  }
}

/**
 * Scripted infected kills on NPCs (infection-kills spec), driven by the NPC director's `kill` command. Binds a `KillRun`
 * (pure beat timing) to the victim's body, the gore system, a key light, sounds and the creature that comes out.
 */
export interface KillWorld {
  ctx: HumanoidContext;
  kills: Readonly<KillTable> | undefined;
  emit: (name: string, payload: unknown) => void;
  /** Subscribe to a bus event; returns the unsubscriber. */
  listen: ((name: string, fn: (payload: unknown) => void) => () => void) | undefined;
  /** Play the first of `ids` that exists at `at` (as `variant`, else a random one); false when none does. */
  sfx: ((ids: readonly string[], at: Vec3Like, gain?: number, variant?: number, seconds?: number) => boolean) | undefined;
  /** A low creature growl or groan (a short slice of a recorded one) from `at`. */
  growl?: ((at: Vec3Like) => void) | undefined;
  warn: (m: string) => void;
  resolve: (ref: TargetRef) => { pos: Vec3Like; yaw?: number | undefined } | null;
  /** Spawn the creature body (a scripted spawn, removed on reset). */
  spawn: (id: string, look: string, at: Vec3Like, yaw: number, pose: string) => NpcActor | null;
  /** Hand a body back to scripted control (no ambient life) while it is in a kill. */
  hold: (id: string) => void;
  /** Is this still the live NPC (or registered attacker) with that id (not despawned or rebuilt)? */
  exists: (id: string, actor: KillAttacker) => boolean;
  /** The live NPC, or a creature attacker a level registered (the Stalker, stalker-motion-and-kills D8), with this id. */
  find: (id: string) => KillAttacker | null;
  /** Jay's eye (a `noticed` stare's target). */
  playerEye: () => Vec3Like | null;
  /** Knock over loose props near a point (physics on only); `done` holds the ones already hit. */
  knock?: ((from: Vec3Like, travel: Vec3Like, reach: number, strength: number, done: Set<string>) => void) | undefined;
  /**
   * Throw the loose props near a point up and away (a slam's impact, livelier-cart-slam D4), or along `dir` (a sweep or a
   * tip's load, voss-death-scene D8, D9). `duck`: their impacts play quieter for a while under the designed crash (D10).
   * True when physics took it; false or nothing when there is no physics, and a sweep or tip lays out its group instead.
   */
  burst?: ((at: Vec3Like, reach: number, strength: number, opts: { up?: number; along?: Vec3Like; toward?: Vec3Like; dir?: Vec3Like; seed?: string; duck?: boolean }) => boolean | void) | undefined;
  /** A prop's authored `after` pose (where a `tip` takes it), without moving it. */
  afterPose?: ((id: string) => { pos: THREE.Vector3; rotation: THREE.Quaternion } | null) | undefined;
  /** A movable prop's pose (the cart a slam lands on), and moving it: its meshes, collision and body (D3). */
  propPose?: ((id: string) => { pos: THREE.Vector3; rotation: THREE.Quaternion } | null) | undefined;
  moveProp?: ((id: string, pos: THREE.Vector3, rotation: THREE.Quaternion) => void) | undefined;
  /** Lay out a prop group at its `after` poses (a skipped or restored kill, D11). */
  layOut?: ((group: string) => void) | undefined;
}

/** The creature behind the glass after a kill: it hammers on the pane until the level lets it out (the contact scene). */
interface Pounder {
  id: string;
  actor: NpcActor;
  glass: Glass;
  t: number;
  /** Hits in this flurry, and the pause before the next. */
  hits: number;
  rest: number;
  windup: boolean;
  landing: boolean;
}

/** A bench `sweep`'s upward share (D9): things go off the bench across it, lifted a little so they tumble. */
const SWEEP_UP = 0.3;

/** Seconds per half-swing, the pause before the first flurry (just the windup), hits per flurry, and between flurries. */
const POUND = { swing: 0.28, first: 0.2, flurry: [3, 6] as const, rest: [0.8, 2.2] as const };

interface Glass {
  ref: TargetRef;
  /** Unit normal from the pane toward the victim's side. */
  n: THREE.Vector3;
  /** A point on the pane's victim-side face. */
  at: THREE.Vector3;
  clip: GoreClip;
  /** Where the victim stands to pound on it, and the yaw that faces it. */
  stand: THREE.Vector3;
  yaw: number;
  band: ClearBand | undefined;
}

/** `mauled`: the attacker's hand (or a fraction along its blade) closed on one of the victim's joints. */
interface Grip {
  hand: 'hand_L' | 'hand_R';
  joint: JointName;
  /** Optional 0..1 fraction along the blade (0 = hand root, 1 = blade tip; rig-necromorph design D9). */
  blade?: number;
  /** How far (m) this hold may raise her off the floor, over the default `MAUL.lift` (medbay-volumetric-fog D8). */
  lift?: number;
}

/** `mauled`: one slam, windup then the impact, with the head held on the surface for a moment. */
interface Slam {
  target: THREE.Vector3;
  t: number;
  /** Swinging down (the hand drives her head toward the surface), then struck (her head is on it). */
  striking: boolean;
  struck: boolean;
  /** The impact's effects wait until her head is on the surface (after the grip this frame). */
  pending: boolean;
  /** This slam's wind-up (s). */
  windup: number;
  /** The props it throws when it lands, and the prop it lands on and how that jumps (livelier-cart-slam D3, D4). */
  burst: KillEvent['burst'];
  prop: string | undefined;
  jolt: KillEvent['jolt'];
}

/** A prop a slam lands on (livelier-cart-slam D3): where it rests now, where it was placed, and the jump playing. */
interface PropJolt {
  id: string;
  /** Its pose when the kill first slammed on it; marks on it are kept relative to this. */
  base: { pos: THREE.Vector3; rotation: THREE.Quaternion };
  /** Where it rests between jumps (the slides and turns so far). */
  rest: { pos: THREE.Vector3; rotation: THREE.Quaternion };
  /** The jump playing: from `from` to `rest`, rocking up to `rock` rad about its bottom edge `edge` m toward the attacker. */
  play: { t: number; from: { pos: THREE.Vector3; rotation: THREE.Quaternion }; rock: number; side: number; edge: number } | null;
}

/** `mauled`: thrown into the glass, then sliding down it. */
interface Throw {
  from: THREE.Vector3;
  to: THREE.Vector3;
  point: THREE.Vector3;
  t: number;
  s: number;
  hit: boolean;
  slide: number;
  rest: THREE.Vector3;
  arc: number;
}

/** `mauled` `toss` (priya-cart-throw-death D2): flying off the blade onto the floor at a mark. */
interface Toss {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  s: number;
  arc: number;
}

/**
 * A part drawn onto a mark (`touch`, voss-death-scene D4). `follow` reads a moving target every frame (the attacker's
 * blade or wrist, priya-backstab-at-glass D2). `from` is where the part was held by the touch this one replaced on it,
 * so the handover blends across instead of dropping back to the pose.
 */
interface Touch {
  part: TouchPart;
  target: THREE.Vector3;
  t: number;
  blend: number;
  hold: number;
  plane: THREE.Plane | null;
  follow: (() => THREE.Vector3 | null) | null;
  from: { target: THREE.Vector3; weight: number } | null;
  /** The weight it was last drawn at (the next touch on the part blends from it). */
  weight: number;
}

interface ActiveKill {
  npc: string;
  actor: NpcActor;
  run: KillRun;
  /** `mauled`: the body that does the killing, its grip, the named marks from the kill step, and the floor height. */
  attacker: KillAttacker | null;
  attackerId: string;
  grip: Grip | null;
  marks: Readonly<Record<string, unknown>>;
  floorY: number;
  slam: Slam | null;
  thrown: Throw | null;
  /** In the air from a `toss`, onto the floor (D2). */
  tossed: Toss | null;
  /** The throw has landed: from now on her body is kept on her side of the pane (infection-kills "The body stays on her side"). */
  landed: boolean;
  /** The attacker's held pose (its last `attackerPose`), which it returns to after each slam. */
  attackerPose: string;
  /** The approach in the first beat (`haulTo` there): where it is going, how fast, and whether it has stared yet. */
  approach: { to: THREE.Vector3; speed: number; cap: number; face: number | undefined; via: THREE.Vector3[] } | null;
  /** A `pin` being walked to during play (design D17): the grip waits until the attacker is there. */
  pinning: boolean;
  /** The grip has drawn her into the hand once; until then she is pulled in at most `MAUL.gripDraw` m a frame. */
  gripDrawn: boolean;
  /** A creature's claw came to her for this grip (it lunged onto the part, `gripReady`): she is held once it is close. */
  gripCame: boolean;
  /** Where the held part sat from her root last frame, while a claw that came to her holds it (null: not yet). */
  gripOff: THREE.Vector3 | null;
  /** `backTo`: she backs away to a mark, facing the attacker. */
  backing: { to: THREE.Vector3; speed: number } | null;
  stare: { t: number; done: boolean; active: boolean };
  /** Seconds since the kill's first beat began (a `noticed` stare with `until` counts its `at` from here, D10). */
  elapsed: number;
  /** Prints being dragged along the pane after her palm (D5): which palm, seconds left, and where the last one went. */
  smears: Array<{ hand: 'hand_L' | 'hand_R'; left: number; last: THREE.Vector3; size: number }>;
  /** Where the current `drag` is taking her (a streak from her hand runs that way). */
  dragTo: THREE.Vector3 | null;
  /** A `knock` sweeping for the rest of its beat: what it has hit, and where she was a frame ago (her travel). */
  knock: { beat: string | null; reach: number; strength: number; done: Set<string>; from: THREE.Vector3 } | null;
  /** Props the slams land on, by id. */
  props: Map<string, PropJolt>;
  /** Props going over on their scripted track (`tip`, voss-death-scene D8): `t` of its `s` seconds. */
  tips: Array<{ id: string; plan: TipPlan; t: number; s: number }>;
  /** The beat the route was last set up for, and the route carrying her through it (voss-death-scene D3). */
  routeBeat: KillBeat | null;
  route: KillRoute | null;
  /** Parts drawn onto marks (`touch`, D4): each eases in over `blend`, holds, and eases out. */
  touches: Touch[];
  /** Route legs already warned about as off their clip's speed (once each per kill). */
  speedWarned: Set<string>;
  /** A `look` glance (D6): seconds left before her head goes back to the beat's gaze (or ahead). */
  glance: { left: number } | null;
  /** A timed `face`: her heading easing from `from` by `by` rad, `t` of its `s` seconds in (ep01-priya-slow-rise D5). */
  turning: { from: number; by: number; t: number; s: number } | null;
  /** The current beat's resting gaze (D6), or null to look ahead. */
  gaze: (() => THREE.Vector3 | null) | null;
  glass: Glass | null;
  /** Where `toGlass` stands her when it names a mark (D1), instead of the glass's own stand. */
  stand: THREE.Vector3 | null;
  arrived: boolean;
  creature: NpcActor | null;
  creatureId: string;
  creatureLook: string;
  creatureT: number;
  instant: boolean;
  resolve: () => void;
  offs: Array<() => void>;
}

const CREATURE_GROW = 2.2;
/** Poses a body lies in (held through `carried` on a raised corpse). */
const LYING_KILL_POSE = /^(corpse|writhing)/;
/**
 * `mauled` tuning (design decisions 2-3): the grip never moves her more than `gripStep` m a frame (a pose swap cannot
 * teleport her), a claw that came to her (a lunge) holds her once within `gripCame` m, the attacker hauls and drags at most `haulMax` m/s (a `yank` at most `yankMax`), a slam winds up for `windup` s and holds her head on
 * the surface for `hold` s, and her root stays within `lift` m of the floor while held.
 */
export const MAUL = { gripStep: 0.5, gripDraw: 0.03, gripCame: 0.25, liftCarried: 0.5, haulMax: 1.4, walkMax: 2.2, yankMax: 2.2, rushMax: 8, windup: 0.32, strike: 0.1, hold: 0.08, lift: [-0.55, 0.15] as const, arc: 0.35, slideS: 0.9, reach: 0.7, inFront: 0.55, behind: 0.42, arriveSpare: 0.8, easeAllowance: 1.2, routeEaseAllowance: 3.2, rushAccel: 9, rushTurn: 7, rushClear: 1 };
/** Crunch variants, rotated so two impacts in a row never use the same one (stand-ins until the recordings exist). */
const CRUNCHES = ['head_crunch_1', 'head_crunch_2', 'head_crunch_3'];
/**
 * A slammed prop's jump (livelier-cart-slam D3): seconds the rock lasts, and the seconds it takes to reach where it
 * then rests. The steel and rattle takes of the slam cycle with the impact count (D6).
 */
export const JOLT = { rockS: 0.32, slideS: 0.12 } as const;
const SLAM_VARIANTS = 3;
/**
 * Kill routes (voss-death-scene D3): how fast she turns toward the way she goes (rad/s), and the speed check: a leg more
 * than `speedTolerance` off its clip's own speed warns, unless both are slower than `speedFloor` (m/s; standing).
 */
export const ROUTE = { turn: 6, speedTolerance: 0.35, speedFloor: 0.05 } as const;
/** `touch` defaults (D4): seconds to ease onto the mark and off it again, and to hold it. */
export const TOUCH = { blend: 0.15, hold: 0.3 } as const;
/** A dragged print (priya-backstab-at-glass D5): a new print every `spacing` m of travel while the palm is within `onGlass` m of the pane. */
export const SMEAR = { spacing: 0.025, onGlass: 0.12 } as const;
/** How long a `look` glance lasts by default (s, D6). */
export const LOOK_HOLD = 1.2;
const tmpA = new THREE.Vector3();
/** A landed body's joints stay at least this far in front of `Glass.at` (itself 6 cm off the pane), clearing limb thickness. */
const SIDE_MARGIN = 0;
const tmpB = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpQv = new THREE.Vector3();
const tmpTouch = new THREE.Vector3();

/** Push direction in the body's own frame (it faces -Z, its right is +X). */
function localDir(dir: KillEvent['dir'], out: THREE.Vector3): THREE.Vector3 {
  switch (dir) {
    case 'back':
      return out.set(0, 0, 1);
    case 'left':
      return out.set(-1, 0, 0);
    case 'right':
      return out.set(1, 0, 0);
    case 'up':
      return out.set(0, 1, 0);
    default:
      return out.set(0, 0, -1);
  }
}

export class KillDirector {
  private readonly w: KillWorld;
  private readonly active = new Map<string, ActiveKill>();
  /** The kill's cold white key light (blood reads red under the alarm tint). Always in the scene, so lights never recompile. */
  readonly light: THREE.SpotLight;
  private lightOn = 0;
  private dipFrames = 0;
  private readonly pounders: Pounder[] = [];

  constructor(w: KillWorld, parent: THREE.Object3D) {
    this.w = w;
    this.light = new THREE.SpotLight(0xe8f2ff, 0, 7, THREE.MathUtils.degToRad(34), 0.55, 1.6);
    this.light.name = 'kill-key-light';
    this.light.castShadow = false;
    parent.add(this.light, this.light.target);
  }

  /** Kills in progress, by victim id (tests, debug). */
  running(npc: string): KillRun | null {
    return this.active.get(npc)?.run ?? null;
  }

  start(npc: string, actor: NpcActor, step: Readonly<Record<string, unknown>>, asked: boolean): Promise<void> {
    let instant = asked;
    const kind = typeof step['kind'] === 'string' ? step['kind'] : 'grownInside';
    const style: KillStyle | undefined = this.w.kills?.[kind];
    if (!style) {
      this.w.warn(`kill ${npc}: no kill style "${kind}"`);
      return Promise.resolve();
    }
    this.cancel(npc);
    const body = actor.body;
    const attackerId = typeof step['attacker'] === 'string' ? step['attacker'] : '';
    const attacker = style.kind === 'mauled' ? (attackerId ? this.w.find(attackerId) : null) : null;
    // A restored or skipped kill (instant) needs no attacker: it only lays down the end state. A rigged creature attacker
    // that is not there (its model not loaded, or none in the level) does the same, rather than leave her standing (D5).
    if (style.kind === 'mauled' && style.attackerRig && !attacker && !instant) {
      this.w.warn(`kill ${npc} ("${kind}"): its attacker "${attackerId}" (the ${style.attackerRig}) is not here, or its model has not loaded; laying down the end state`);
      instant = true;
    }
    if (style.kind === 'mauled' && !attacker && !instant) {
      this.w.warn(`kill ${npc}: a mauled kill needs an "attacker" that exists (got "${attackerId}")`);
      return Promise.resolve();
    }
    if (style.kind === 'converted' && style.beats.length === 1) {
      // Converted: the victim's own body becomes the infected, the old transformation (no creature).
      const dur = style.beats.reduce((s, b) => s + (b.s ?? b.max), 0);
      if (instant || dur <= 0) body.setInfection(3);
      else body.startTransformation(dur);
      return Promise.resolve();
    }
    const cues: Record<string, string> = {};
    const lines = step['lines'];
    if (lines && typeof lines === 'object') for (const [k, v] of Object.entries(lines)) if (typeof v === 'string') cues[k] = v;
    this.w.hold(npc);
    actor.stopMove();
    actor.followTarget(null);
    actor.lookAt(null);
    // A multi-beat converted kill on a corpse (the stinger: the bloom raises Priya): the body moves again.
    if (style.kind === 'converted' && !body.alive) body.reviveAfterKill(style.beats[0]!.poses[0]!);
    body.beginKill();
    if (style.screamJaw) body.setKillScreamJaw(true);
    if (style.calm) body.setKillCalm(true);
    if (attacker) {
      // The attacker is held for the whole kill: scripted, no ambient life, nothing else moves it.
      this.w.hold(attackerId);
      attacker.stopMove();
      attacker.followTarget(null);
      attacker.lookAt(null);
      // Its authored upper body holds while it walks (the grip arm does not swing to a walking gait).
      attacker.body.beginKill();
    }
    const marks = step['marks'] && typeof step['marks'] === 'object' ? (step['marks'] as Record<string, unknown>) : {};
    const onGlass = step['marks'] && typeof step['marks'] === 'object' ? (step['marks'] as Record<string, unknown>)['throwAt'] : undefined;
    const glass = this.glassFor(actor, step['glass'], style, onGlass, marks);
    let resolve!: () => void;
    const done = new Promise<void>((r) => (resolve = r));
    const k: ActiveKill = {
      npc,
      actor,
      glass,
      stand: null,
      arrived: glass === null,
      creature: null,
      creatureId: typeof step['creatureId'] === 'string' ? step['creatureId'] : `${npc}_creature`,
      creatureLook: typeof step['creature'] === 'string' ? step['creature'] : (style.creature ?? 'lab_creature'),
      creatureT: 0,
      instant,
      resolve,
      offs: [],
      run: null as unknown as KillRun,
      attacker,
      attackerId,
      grip: null,
      marks,
      floorY: actor.position.y,
      slam: null,
      thrown: null,
      tossed: null,
      landed: false,
      attackerPose: 'maul_grip',
      approach: null,
      stare: { t: 0, done: false, active: false },
      elapsed: 0,
      dragTo: null,
      smears: [],
      knock: null,
      props: new Map(),
      tips: [],
      pinning: false,
      gripDrawn: false,
      gripCame: false,
      gripOff: null,
      backing: null,
      routeBeat: null,
      route: null,
      touches: [],
      speedWarned: new Set(),
      glance: null,
      turning: null,
      gaze: null,
    };
    k.run = new KillRun(style, cues, {
      beat: (id, index) => {
        this.setGaze(k, style.beats[index]?.gaze);
        body.setKillHeadPace(style.beats[index]?.headPace ?? 1);
        this.w.emit(`kill:${id}`, { npc, beat: id, index });
      },
      pose: (name, blend, clipTail) => {
        if (!this.w.ctx.poses.has(name)) return this.w.warn(`kill ${npc}: unknown pose "${name}"`);
        // A raised corpse (multi-beat converted): it is alive again, so lying poses are held as a carried body's are.
        if (style.kind === 'converted' && body.alive) {
          body.carried = LYING_KILL_POSE.test(name) ? name : null;
          if (body.carried) return;
        }
        if (body.alive || name.startsWith('corpse')) body.setPose(name, k.instant ? 0.01 : blend, clipTail);
      },
      // A captured clip (a raised corpse getting up): only on a living body, and never in a skipped scene.
      // The clip may move the body's origin under where it lies: the actor follows (the body is not teleported).
      clip: (id, blend, opts) => {
        if (!body.alive || k.instant) return null;
        const duration = body.playKillClip(id, blend, opts);
        if (duration !== null) actor.place(actor.position.clone());
        return duration;
      },
      clipPhase: (u) => body.killClipPhase(u),
      layer: (joints, pose, blend) => {
        if (pose && !this.w.ctx.poses.has(pose)) return this.w.warn(`kill ${npc}: unknown pose "${pose}"`);
        body.setKillLayer(joints as JointName[] | null, pose, k.instant ? 0.01 : blend);
      },
      convulse: (target, rate) => body.killConvulse(target, rate),
      bulge: (i, path, t, radius, amp) => body.setBulge(i, path as JointName[], t, radius, amp),
      event: (e) => this.event(k, e),
      facesGlass: () => k.glass !== null && (this.atGlass(k) || k.instant),
      arrived: () => this.atGlass(k),
      creatureReady: () => k.creature === null || k.creature.body.alive,
      done: () => this.finish(k),
      say: (line) => {
        if (!k.instant) this.w.emit('kill:say', { npc, line });
      },
      cutVoice: () => this.w.emit('kill:cut', { npc }),
      inReach: (beat) => this.inReach(k, beat),
      closeIn: (beat) => this.closeIn(k, beat),
    });
    k.run.warn = (m) => this.w.warn(`kill ${npc}: ${m}`);
    const listen = this.w.listen;
    if (listen) k.offs.push(listen('speech:ended', (p) => k.run.lineEnded(String((p as { id?: unknown } | null)?.id ?? ''))));
    // "It notices him": a script brings the stare forward (the first bang on the glass).
    if (listen && style.noticed) k.offs.push(listen('kill:notice', (p) => {
      const who = (p as { npc?: unknown } | null)?.npc;
      if (who === undefined || who === npc) this.notice(k);
    }));
    this.active.set(npc, k);
    if (instant) {
      if (glass) actor.place(glass.stand, glass.yaw);
      // Where a played kill's last route leaves her (voss-death-scene D3).
      this.restAtRouteEnd(k);
      // A mauled kill ends with her lying where she was thrown (medbay-attack "She lies where she was thrown").
      const rest = style.kind === 'mauled' && marks['rest'] !== undefined ? this.mark(k, 'rest') : null;
      if (rest) actor.place({ x: rest.x, y: actor.position.y, z: rest.z });
      if (style.kind === 'mauled') this.endMarks(k);
      k.run.finishNow();
    }
    return done;
  }

  update(dt: number): void {
    for (const k of [...this.active.values()]) {
      if (k.run.beat) k.elapsed += dt;
      k.run.update(dt);
      if (!k.run.over) {
        this.updateRoute(k, dt);
        if (k.touches.length > 0) this.updateTouches(k, dt);
      }
      if (k.turning) this.updateTurn(k, dt);
      if (k.glance) {
        k.glance.left -= dt;
        if (k.glance.left <= 0 || k.run.over) {
          k.glance = null;
          k.actor.lookAt(k.run.over ? null : k.gaze);
        }
      }
      if (k.slam) this.updateSlam(k, dt);
      this.updateStare(k, dt);
      if (k.backing) this.updateBacking(k, dt);
      if (k.knock) this.updateKnock(k);
      if (k.smears.length > 0) this.updateSmears(k, dt);
      if (k.props.size > 0) this.updateJolts(k, dt);
      if (k.tips.length > 0) this.updateTips(k, dt);
      if (k.pinning && k.attacker && !k.attacker.busy) k.pinning = false;
      const ap = k.approach;
      if (ap && ap.via.length > 0 && k.attacker && Math.hypot(ap.via[0]!.x - k.attacker.position.x, ap.via[0]!.z - k.attacker.position.z) < 0.6) ap.via.shift();
      // At the glass she leans the last few centimetres in, so her palms meet the pane (walks stop a little short).
      const g = k.glass;
      // (Not while a mauled attacker holds her, throws her or drags her: then the grip or the flight places her.)
      const free = k.grip === null && k.thrown === null && k.tossed === null && k.actor.body.carried === null;
      // A route beat owns her position (D3): no lean. And only while she pounds and arches (D13): from the burst on she
      // falls where she is, and the collapse takes her off the stand point, clear of the creature.
      // A `toGlass` to a mark (priya-backstab-at-glass D1) leans her onto it the same way, until something takes hold of her.
      const leaning = k.run.beatId === 'glass' || k.run.beatId === 'arch' || k.stand !== null;
      const stand = k.stand ?? g?.stand;
      if (g && stand && free && !k.route && leaning && k.actor.body.alive && (k.stand ? this.atGlass(k) : k.arrived)) {
        const p = k.actor.position;
        const f = Math.min(1, dt * 6);
        const x = p.x + (stand.x - p.x) * f;
        const z = p.z + (stand.z - p.z) * f;
        if (k.stand || k.run.beat?.braceGlass) {
          // On her own mark she turns onto the pane as a person does, never snapped round (D1, "Turns to the glass").
          if (Math.hypot(stand.x - p.x, stand.z - p.z) > 0.005) k.actor.place({ x, y: p.y, z });
          const h = k.actor.body.heading;
          const d = Math.atan2(Math.sin(g.yaw - h), Math.cos(g.yaw - h));
          if (Math.abs(d) > 1e-3) k.actor.body.turnHeading(h + THREE.MathUtils.clamp(d, -ROUTE.turn * dt, ROUTE.turn * dt));
        } else if (Math.hypot(stand.x - p.x, stand.z - p.z) > 0.005) k.actor.place({ x, y: p.y, z }, g.yaw);
      }
      const c = k.creature;
      if (c && k.creatureT < CREATURE_GROW) {
        k.creatureT = Math.min(CREATURE_GROW, k.creatureT + dt);
        const f = k.creatureT / CREATURE_GROW;
        c.body.group.scale.setScalar(0.6 + 0.4 * (1 - (1 - f) ** 2));
      }
    }
    this.updatePounders(dt);
    if (this.dipFrames > 0) {
      this.dipFrames--;
      this.light.intensity = 0;
      if (this.dipFrames === 0) this.light.intensity = this.lightOn;
    }
  }

  /**
   * After every body has moved and posed this frame: a gripped victim goes back into the attacker's hand (her gripped
   * joint onto its hand, or onto the slam surface while an impact holds), and a thrown one flies and slides.
   */
  lateUpdate(dt: number): void {
    for (const p of this.pounders) {
      if (!p.landing) continue;
      p.landing = false;
      this.landBlow(p);
    }
    for (const k of this.active.values()) {
      if (k.thrown) this.updateThrow(k, dt);
      else if (k.tossed) this.updateToss(k, dt);
      else if (k.grip && k.attacker && !k.pinning) this.applyGrip(k);
      // Hands that follow the attacker go back onto it where it and she end the frame (D2).
      if (k.touches.some((tc) => tc.follow)) this.refollow(k);
      if (k.landed) this.keepOnSide(k);
      if (k.slam?.pending) {
        k.slam.pending = false;
        this.impact(k, k.slam);
      }
    }
  }

  /** The gripped joint of `npc`'s victim and the attacker's hand (or blade grip point) holding it (tests, debug). */
  gripPoints(npc: string): { joint: THREE.Vector3; hand: THREE.Vector3; part: JointName; drawn: boolean } | null {
    const k = this.active.get(npc);
    if (!k?.grip || !k.attacker) return null;
    const g = k.grip;
    const hand = g.blade ? k.attacker.body.bladePoint(g.hand === 'hand_L' ? 'L' : 'R', g.blade, new THREE.Vector3()) : k.attacker.body.jointWorld(g.hand, new THREE.Vector3());
    return { joint: k.actor.body.jointWorld(g.joint, new THREE.Vector3()), hand, part: g.joint, drawn: k.gripDrawn };
  }

  private applyGrip(k: ActiveKill): void {
    const g = k.grip!;
    const a = k.attacker!;
    const v = k.actor;
    const slam = k.slam;
    const holding = slam !== null && slam.struck && slam.t < slam.windup + MAUL.strike + MAUL.hold;
    // A creature still lunging onto the part: she stays where she is and its claw comes to her (gripReady).
    if (!g.blade && a.gripReady && !holding && !a.gripReady(g.hand)) {
      a.reach?.(g.hand, v.body.jointWorld(g.joint, new THREE.Vector3()));
      k.gripCame = true;
      return;
    }
    const gripWorld = g.blade ? a.body.bladePoint(g.hand === 'hand_L' ? 'L' : 'R', g.blade, tmpA) : a.body.jointWorld(g.hand, tmpA);
    const target = holding ? slam.target : gripWorld.clone();
    // Her body hangs away from the hand: she faces away from the attacker.
    const j0 = v.body.jointWorld(g.joint, tmpB);
    const ax = j0.x - a.position.x;
    const az = j0.z - a.position.z;
    if (Math.hypot(ax, az) > 0.05) {
      const h = Math.atan2(-ax, -az);
      let dh = h - v.body.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      if (Math.abs(dh) > 0.02) v.body.setHeading(v.body.heading + Math.sign(dh) * Math.min(Math.abs(dh), 0.25));
    }
    // A claw that came to her holds the part where it closed: when her own pose moves the part (the switch from crawling to
    // being dragged), her body moves instead, so the part stays in the claw.
    if (k.gripCame && !holding && !g.blade) {
      const off = v.body.jointWorld(g.joint, new THREE.Vector3()).sub(v.position);
      if (k.gripOff) {
        const p = v.position;
        const top = g.lift ?? (g.joint === 'chest' ? MAUL.liftCarried : MAUL.lift[1]);
        const y = Math.min(k.floorY + top, Math.max(k.floorY + MAUL.lift[0], p.y - (off.y - k.gripOff.y)));
        v.place({ x: p.x - (off.x - k.gripOff.x), y, z: p.z - (off.z - k.gripOff.z) });
      }
    }
    // A new grip draws her into the hand over a few frames (never a snap), then holds her there.
    const cap = k.gripDrawn ? MAUL.gripStep : MAUL.gripDraw;
    for (let i = 0; i < 2; i++) {
      const j = v.body.jointWorld(g.joint, tmpB);
      const d = tmpQv.copy(target).sub(j);
      const len = d.length();
      // A claw that came to her holds her as soon as it is on her (MAUL.gripCame): from then on her body follows it at
      // once, so a pose change under the grip (the switch to being dragged) keeps the held part in the claw.
      if (len < (k.gripCame ? MAUL.gripCame : 0.08)) k.gripDrawn = true;
      if (len < 1e-4) break;
      if (len > cap) d.multiplyScalar(cap / len);
      const p = v.position;
      const top = g.lift ?? (g.joint === 'chest' ? MAUL.liftCarried : MAUL.lift[1]);
      const y = Math.min(k.floorY + top, Math.max(k.floorY + MAUL.lift[0], p.y + d.y));
      v.place({ x: p.x + d.x, y, z: p.z + d.z });
    }
    if (k.gripCame && !holding && !g.blade) k.gripOff = v.body.jointWorld(g.joint, new THREE.Vector3()).sub(v.position);
    // A creature's claw comes onto what it holds, where her body cannot follow it (pinned to the floor, D5).
    if (a.reach && !g.blade) a.reach(g.hand, holding ? null : v.body.jointWorld(g.joint, new THREE.Vector3()));
  }

  private mark(k: ActiveKill, name: string | undefined): THREE.Vector3 | null {
    const ref = name ? k.marks[name] : undefined;
    const r = ref !== undefined ? this.w.resolve(ref as TargetRef) : null;
    if (!r) {
      this.w.warn(`kill ${k.npc}: no mark "${name}" on the kill step`);
      return null;
    }
    return new THREE.Vector3(r.pos.x, r.pos.y, r.pos.z);
  }

  private release(k: ActiveKill): void {
    if (k.grip) k.attacker?.reach?.(k.grip.hand, null);
    k.grip = null;
    k.gripDrawn = false;
    k.gripCame = false;
    k.gripOff = null;
  }

  /**
   * `startWhen: inReach`: the attacker stands within `reach` m of her, and is not stopped staring. `side: back`
   * (priya-backstab-at-glass D3): and on her back's side, away from the way she faces.
   */
  private inReach(k: ActiveKill, beat: KillBeat): boolean {
    const a = k.attacker;
    if (!a || k.instant) return true;
    if (k.stare.active) return false;
    const v = k.actor.position;
    const dx = a.position.x - v.x;
    const dz = a.position.z - v.z;
    if (Math.hypot(dx, dz) > (beat.reach ?? MAUL.reach)) return false;
    if (beat.side !== 'back') return true;
    const h = k.actor.body.heading;
    if (dx * -Math.sin(h) + dz * -Math.cos(h) >= 0) return false;
    // Stopped at her back, not passing it: turned to her within 45 degrees.
    const want = Math.atan2(dx, dz);
    return Math.abs(Math.atan2(Math.sin(want - a.body.heading), Math.cos(want - a.body.heading))) <= Math.PI / 4;
  }

  /**
   * The beat before ran out of time: walk the attacker in to just in front of her, at the haul cap; or, for a beat
   * that takes her from behind (`side: back`, D3), to just behind her, facing her back.
   */
  private closeIn(k: ActiveKill, beat?: KillBeat): void {
    const a = k.attacker;
    if (!a) return;
    const v = k.actor.position;
    if (beat?.side === 'back') {
      const h = k.actor.body.heading;
      // Round her on the side it is on (never through her), then closer than in front: a walk stops a little short of
      // its spot, and it must end within reach of her back.
      const rx = Math.cos(h);
      const rz = -Math.sin(h);
      const side = (a.position.x - v.x) * rx + (a.position.z - v.z) * rz >= 0 ? 1 : -1;
      const round = { x: v.x + rx * side * 0.75 + Math.sin(h) * 0.15, y: a.position.y, z: v.z + rz * side * 0.75 + Math.cos(h) * 0.15 };
      const spot = { x: v.x + Math.sin(h) * MAUL.behind, y: a.position.y, z: v.z + Math.cos(h) * MAUL.behind };
      void a.moveTo(spot, { speed: MAUL.haulMax, yaw: h, track: [round, spot] });
      return;
    }
    const d = new THREE.Vector3(a.position.x - v.x, 0, a.position.z - v.z);
    if (d.lengthSq() < 1e-6) d.set(0, 0, -1);
    d.normalize().multiplyScalar(MAUL.inFront);
    // Facing her: looking back along d.
    const yaw = Math.atan2(d.x, d.z);
    void a.moveTo({ x: v.x + d.x, y: a.position.y, z: v.z + d.z }, { speed: MAUL.haulMax, yaw });
  }

  /**
   * A beat begins: her head rests on its `gaze` (D6) from now on, or looks ahead when it has none. A glance playing
   * keeps her head until it ends, then goes back to this. A beat's own `face` event (it fires after this) still wins.
   */
  private setGaze(k: ActiveKill, gaze: string | undefined): void {
    const had = k.gaze !== null;
    k.gaze = gaze && !k.instant ? this.lookGetter(k, gaze) : null;
    if (gaze && !k.instant && !k.gaze) this.w.warn(`kill ${k.npc}: nothing to gaze at as "${gaze}"`);
    if (!k.glance && (had || k.gaze)) k.actor.lookAt(k.gaze);
  }

  /**
   * Where a `look` turns her head, read each frame so it follows: `player` (Jay's eye), `npc:<id>` (that body's head),
   * or a fixed mark or anchor. Null when there is no such target now.
   */
  private lookGetter(k: ActiveKill, target: string): (() => THREE.Vector3 | null) | null {
    const out = new THREE.Vector3();
    if (target.startsWith('self:')) {
      const joint = target.slice(5) as JointName;
      return () => k.actor.body.jointWorld(joint, out);
    }
    if (target === 'player') {
      if (!this.w.playerEye()) return null;
      return () => {
        const e = this.w.playerEye();
        return e ? out.set(e.x, e.y, e.z) : null;
      };
    }
    if (target.startsWith('npc:')) {
      const id = target.slice(4);
      const who = this.w.find(id);
      if (!who) return null;
      return () => (this.w.exists(id, who) ? who.body.jointWorld('head', out) : null);
    }
    const at = this.routeMark(k, target);
    return at ? () => at : null;
  }

  /** A route or touch mark's world point: a kill step mark, `glass` (her stand point at the pane), or a room anchor. */
  private routeMark(k: ActiveKill, name: string): THREE.Vector3 | null {
    if (name === 'glass') {
      if (k.glass) return k.glass.stand.clone();
      this.w.warn(`kill ${k.npc}: mark "glass" but the kill has no glass`);
      return null;
    }
    if (k.marks[name] !== undefined) return this.mark(k, name);
    const r = this.w.resolve(`anchor:${name}`);
    if (!r) {
      this.w.warn(`kill ${k.npc}: no mark or anchor "${name}"`);
      return null;
    }
    return new THREE.Vector3(r.pos.x, r.pos.y, r.pos.z);
  }

  /** A route mark's facing as the route takes it: a yaw (degrees in the data), or the point of a mark. */
  private routeFace(k: ActiveKill, face: string | number | undefined): RouteKnot['face'] {
    if (face === undefined) return undefined;
    if (typeof face === 'number') return { yaw: THREE.MathUtils.degToRad(face) };
    const at = this.routeMark(k, face);
    return at ? { at: { x: at.x, z: at.z } } : undefined;
  }

  /**
   * Follow the current beat's route (voss-death-scene D3): a new beat sets one up from where she stands (and turns her
   * feet on), and every frame places her on it at the beat's time, turning toward its facing at `ROUTE.turn`.
   */
  private updateRoute(k: ActiveKill, dt: number): void {
    const beat = k.run.beat;
    if (beat !== k.routeBeat) {
      k.routeBeat = beat;
      this.startRoute(k, beat);
    }
    const r = k.route;
    const a = k.actor;
    if (!r || k.instant || !a.body.alive) return;
    const t = k.run.beatTime;
    if (beat?.support) {
      let foot = null;
      for (const key of beat.support) {
        if (key.at > t + 1e-9) break;
        foot = key.foot;
      }
      a.body.setKillSupport(foot);
    }
    const p = r.pointAt(t);
    a.place({ x: p.x, y: a.position.y, z: p.z });
    const want = r.yawAt(t, p, a.body.heading);
    const h = a.body.heading;
    const d = Math.atan2(Math.sin(want - h), Math.cos(want - h));
    const turn = ROUTE.turn * dt;
    a.body.turnHeading(h + THREE.MathUtils.clamp(d, -turn, turn));
  }

  /** A timed `face`: her whole body comes round, eased out of and into rest like a pose blend, so the two can run together. */
  private updateTurn(k: ActiveKill, dt: number): void {
    const r = k.turning!;
    r.t = Math.min(r.s, r.t + dt);
    k.actor.body.turnHeading(r.from + r.by * THREE.MathUtils.smoothstep(r.t / r.s, 0, 1));
    if (r.t >= r.s || k.run.over) k.turning = null;
  }

  private startRoute(k: ActiveKill, beat: KillBeat | null): void {
    const body = k.actor.body;
    k.route = null;
    const brace = beat?.braceGlass && !k.instant && body.alive ? k.glass : null;
    body.setKillSupport(brace ? 'both' : null, brace ? new THREE.Plane().setFromNormalAndCoplanarPoint(brace.n, brace.at) : undefined);
    if (brace) {
      body.setKillFeet(true);
      return;
    }
    if (!beat?.route || k.instant || !body.alive) {
      body.setKillFeet(false);
      return;
    }
    const knots: RouteKnot[] = [];
    const names: string[] = [];
    for (const m of beat.route) {
      const at = this.routeMark(k, m.mark);
      if (!at) continue;
      knots.push({ x: at.x, z: at.z, t: m.t, face: this.routeFace(k, m.face) });
      names.push(m.mark);
    }
    if (knots.length === 0) {
      body.setKillFeet(false);
      return;
    }
    k.actor.stopMove();
    const p = k.actor.position;
    k.route = new KillRoute({ x: p.x, z: p.z }, body.heading, knots);
    body.setKillFeet(true);
    this.checkRouteSpeed(k, beat, k.route, names);
  }

  /**
   * Warn once for each leg of a route whose speed is more than `ROUTE.speedTolerance` off the speed of the clip playing
   * over it (its own travel, at the piece's playback speed): her feet would slide (D3).
   */
  private checkRouteSpeed(k: ActiveKill, beat: KillBeat, route: KillRoute, names: readonly string[]): void {
    const track = beatTrack(beat);
    if (!track) return;
    route.legs.forEach((leg, i) => {
      const mid = (leg.t0 + leg.t1) / 2;
      let piece: (typeof track)[number] | null = null;
      for (const s of track) if (s.at <= mid + 1e-9) piece = s;
      if (!piece?.clip) return;
      const own = k.actor.body.killClipRootSpeed(piece.clip, piece.from, piece.to);
      if (own === null) return;
      const clipSpeed = own * clipSpeedAt(piece.speed, mid - piece.at);
      if (Math.max(clipSpeed, leg.speed) < ROUTE.speedFloor) return;
      if (Math.abs(leg.speed - clipSpeed) <= ROUTE.speedTolerance * clipSpeed) return;
      const key = `${beat.id}:${i}`;
      if (k.speedWarned.has(key)) return;
      k.speedWarned.add(key);
      const off = clipSpeed > 1e-6 ? `${Math.round((Math.abs(leg.speed - clipSpeed) / clipSpeed) * 100)}%` : 'far';
      this.w.warn(`kill ${k.npc}: beat "${beat.id}" route leg to "${names[i]}" goes ${leg.speed.toFixed(2)} m/s, ${off} off its clip "${piece.clip}" (${clipSpeed.toFixed(2)} m/s); her feet will slide`);
    });
  }

  /** A skipped or restored kill: she ends at the last mark of the last route beat, facing as she would arrive (D3). */
  private restAtRouteEnd(k: ActiveKill): void {
    const beats = k.run.style.beats;
    for (let i = beats.length - 1; i >= 0; i--) {
      const route = beats[i]!.route;
      if (!route?.length) continue;
      const last = route[route.length - 1]!;
      const at = this.routeMark(k, last.mark);
      if (!at) return;
      const face = this.routeFace(k, last.face);
      let yaw: number | undefined;
      if (face && 'yaw' in face) yaw = face.yaw;
      else if (face) yaw = yawAlong(face.at.x - at.x, face.at.z - at.z);
      else {
        const prev = route.length > 1 ? this.routeMark(k, route[route.length - 2]!.mark) : null;
        if (prev && Math.hypot(at.x - prev.x, at.z - prev.z) > 0.01) yaw = yawAlong(at.x - prev.x, at.z - prev.z);
      }
      k.actor.place({ x: at.x, y: k.actor.position.y, z: at.z }, yaw);
      return;
    }
  }

  /** Ease each touch in, hold it, and ease it out (D4); the body puts the part there. */
  private updateTouches(k: ActiveKill, dt: number): void {
    const body = k.actor.body;
    const ease = (u: number): number => THREE.MathUtils.smoothstep(u, 0, 1);
    k.touches = k.touches.filter((tc) => {
      tc.t += dt;
      const end = 2 * tc.blend + tc.hold;
      if (tc.t >= end || !body.alive) {
        body.setKillTouch(tc.part, null);
        return false;
      }
      // A followed point is read now, before her limb IK this frame (D2).
      if (tc.follow) {
        const at = tc.follow();
        if (at) tc.target.copy(at);
      }
      const into = tc.blend <= 1e-6 ? 1 : ease(tc.t / tc.blend);
      const out = tc.blend <= 1e-6 ? 1 : ease((end - tc.t) / tc.blend);
      let w = into * out;
      let target = tc.target;
      if (tc.from && into < 1) {
        // Handed over from the touch before it on this part: from where that one held it, at its weight.
        target = tmpTouch.copy(tc.from.target).lerp(tc.target, into);
        w = (tc.from.weight + (1 - tc.from.weight) * into) * out;
      } else tc.from = null;
      tc.weight = w;
      body.setKillTouch(tc.part, target, w, tc.from ? null : tc.plane);
      return true;
    });
  }

  /** After every body moved this frame: followed points read again and her hands put back on them (D2). */
  private refollow(k: ActiveKill): void {
    const body = k.actor.body;
    if (!body.alive) return;
    for (const tc of k.touches) {
      if (!tc.follow || tc.from) continue;
      const at = tc.follow();
      if (!at) continue;
      tc.target.copy(at);
      body.setKillTouch(tc.part, tc.target, tc.weight, null);
    }
    body.resolveKillHands();
  }

  /** A moving point a `touch` follows (D2): along one of the attacker's blades, or one of its joints. */
  private followGetter(k: ActiveKill, f: TouchFollow): (() => THREE.Vector3 | null) | null {
    const out = new THREE.Vector3();
    if ('prop' in f) {
      // A point on a movable prop, where the prop is now (her hands on the cart's rail as it rolls; voss-cart-push).
      const local = new THREE.Vector3(...f.point);
      return () => {
        const pose = this.w.propPose?.(f.prop);
        return pose ? out.copy(local).applyQuaternion(pose.rotation).add(pose.pos) : null;
      };
    }
    const a = k.attacker;
    if (!a) return null;
    if ('blade' in f) return () => a.body.bladePoint(f.blade, f.at, out);
    return () => a.body.jointWorld(f.attacker, out);
  }

  /** The touch points of `npc`'s victim now, by part: where each is drawn and how strongly (tests, debug). */
  touchTargets(npc: string): Map<TouchPart, { target: THREE.Vector3; weight: number }> {
    const out = new Map<TouchPart, { target: THREE.Vector3; weight: number }>();
    for (const tc of this.active.get(npc)?.touches ?? []) out.set(tc.part, { target: tc.target.clone(), weight: tc.weight });
    return out;
  }

  /** The joint a touch puts on its mark. */
  private static touchJoint(part: TouchPart): JointName {
    switch (part) {
      case 'hip_L':
        return 'thigh_L';
      case 'hip_R':
        return 'thigh_R';
      case 'knee_L':
        return 'shin_L';
      case 'knee_R':
        return 'shin_R';
      default:
        return part;
    }
  }

  /** `backTo`: she backs away toward the mark, facing the attacker; her beat's poses step (not a walk cycle). */
  private updateBacking(k: ActiveKill, dt: number): void {
    const b = k.backing!;
    const v = k.actor;
    if (!v.body.alive || k.grip) {
      k.backing = null;
      return;
    }
    const p = v.position;
    const dx = b.to.x - p.x;
    const dz = b.to.z - p.z;
    const len = Math.hypot(dx, dz);
    const step = Math.min(len, b.speed * dt);
    const a = k.attacker;
    const yaw = a ? Math.atan2(-(a.position.x - p.x), -(a.position.z - p.z)) : v.body.heading;
    v.place({ x: p.x + (len > 1e-6 ? (dx / len) * step : 0), y: p.y, z: p.z + (len > 1e-6 ? (dz / len) * step : 0) });
    let dh = yaw - v.body.heading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    v.body.setHeading(v.body.heading + Math.sign(dh) * Math.min(Math.abs(dh), 4 * dt));
    if (len - step < 0.02) k.backing = null;
  }

  /** Is the attacker stopped and staring at Jay right now (tests, debug)? */
  staring(npc: string): boolean {
    return this.active.get(npc)?.stare.active ?? false;
  }

  /** Bring the stare forward (once, only while it approaches: the first beat, or the beats before `until`, D10). */
  private notice(k: ActiveKill): void {
    if (k.stare.done || k.instant || !k.attacker || !this.stareWindow(k)) return;
    this.beginStare(k);
  }

  /** Is the attacker still on its way to her: the first beat, or (`noticed.until`, D10) any beat before that one. */
  private approaching(k: ActiveKill): boolean {
    return k.run.style.noticed?.until !== undefined ? this.stareWindow(k) : k.run.beat === k.run.style.beats[0];
  }

  /** May the stare play now: in the first beat, or (`noticed.until`, D10) in any beat before that one. */
  private stareWindow(k: ActiveKill): boolean {
    const beats = k.run.style.beats;
    const until = k.run.style.noticed?.until;
    const beat = k.run.beat;
    if (!beat) return false;
    if (until === undefined) return beat === beats[0];
    const i = beats.indexOf(beat);
    const end = beats.findIndex((b) => b.id === until);
    // Held at the end of the beat before, waiting for the attacker to reach her, is still before `until`.
    return i >= 0 && i < end;
  }

  private beginStare(k: ActiveKill): void {
    const a = k.attacker!;
    const n = k.run.style.noticed!;
    k.stare.done = true;
    k.stare.active = true;
    k.stare.t = 0;
    a.stopMove();
    if (n.kind === 'orient') {
      // A blind attacker snaps its head to where the sound was (D7), turning its body only when asked.
      const eye = n.target === 'player' ? this.w.playerEye() : null;
      const at = eye ? new THREE.Vector3(eye.x, eye.y, eye.z) : n.target === 'player' ? null : this.routeMark(k, n.target);
      if (at) {
        if (a.snap) a.snap(at);
        else a.lookAt(() => at);
        if (n.turnBody) a.turnTo(Math.atan2(-(at.x - a.position.x), -(at.z - a.position.z)));
      }
      if (n.pose) a.body.setPose(n.pose, 0.2);
      this.w.emit('kill:noticed', { npc: k.npc, attacker: k.attackerId });
      return;
    }
    const eye = this.w.playerEye();
    if (eye) {
      const yaw = Math.atan2(-(eye.x - a.position.x), -(eye.z - a.position.z));
      a.turnTo(yaw);
    }
    a.body.setPose(n.pose ?? 'stare', 0.35);
    this.w.emit('kill:noticed', { npc: k.npc, attacker: k.attackerId });
  }

  private updateStare(k: ActiveKill, dt: number): void {
    const n = k.run.style.noticed;
    const a = k.attacker;
    if (!n || !a || k.instant) return;
    const first = k.run.style.beats[0]!;
    const open = this.stareWindow(k);
    const now = n.until !== undefined ? k.elapsed : k.run.beatTime;
    if (!k.stare.done && open && now >= n.at) this.beginStare(k);
    if (!k.stare.active) return;
    k.stare.t += dt;
    if (k.stare.t < n.hold && open) return;
    k.stare.active = false;
    a.body.setPose(k.attackerPose, 0.4);
    a.turnTo(null);
    if (n.kind === 'orient') a.lookAt(null);
    // Back to her, making up the hold so the grab still starts on time (at most MAUL.haulMax).
    const ap = k.approach;
    if (!ap || !open) return;
    // Arrive with time to spare: a walk eases into its turns and its stop, so it runs slower than its nominal speed.
    // With `until` it has the beats before that one to get there (D10).
    const end = n.until !== undefined ? k.run.style.beats.findIndex((b) => b.id === n.until) : 1;
    const span = k.run.style.beats.slice(0, end).reduce((sum, b) => sum + (b.s ?? b.max), 0);
    const left = (n.until !== undefined ? span - k.elapsed : (first.s ?? first.max) - k.run.beatTime) - MAUL.arriveSpare;
    let dist = 0;
    let from: { x: number; z: number } = a.position;
    for (const p of [...ap.via, ap.to]) {
      dist += Math.hypot(p.x - from.x, p.z - from.z);
      from = p;
    }
    // At most as fast as the approach may go (a rush may make up a long way, priya-backstab-at-glass D10), and never
    // slower than it was going.
    // A long walk through doorways and round a room (the beats before `until`) loses more to its turns than a short one.
    const most = n.until !== undefined ? ap.cap : MAUL.haulMax;
    const ease = n.until !== undefined ? MAUL.routeEaseAllowance : MAUL.easeAllowance;
    const speed = Math.min(most, Math.max(ap.speed, left > 0.05 ? (dist / left) * ease : most));
    const track = ap.via.length > 0 ? { track: [...ap.via.map((p) => ({ x: p.x, y: a.position.y, z: p.z })), { x: ap.to.x, y: a.position.y, z: ap.to.z }] } : {};
    const lunge = speed > MAUL.haulMax ? { accel: MAUL.rushAccel, turnRate: MAUL.rushTurn, targetClear: MAUL.rushClear } : {};
    void a.moveTo({ x: ap.to.x, y: a.position.y, z: ap.to.z }, { speed, ...track, ...(ap.face !== undefined ? { yaw: ap.face } : {}), ...lunge });
  }

  private updateSlam(k: ActiveKill, dt: number): void {
    const s = k.slam!;
    const a = k.attacker;
    s.t += dt;
    if (!s.striking && s.t >= s.windup) {
      s.striking = true;
      a?.body.setPose(this.w.ctx.poses.has('maul_impact') ? 'maul_impact' : 'kill_glass_0', MAUL.strike);
    }
    if (!s.struck && s.t >= s.windup + MAUL.strike) {
      s.struck = true;
      s.pending = true;
    }
    if (s.struck && !s.pending && s.t >= s.windup + MAUL.strike + MAUL.hold) {
      k.slam = null;
      a?.body.setPose(k.attackerPose, 0.3);
    }
  }

  /** One slam lands: her head on the surface, the hooks, the blood, the sound. */
  private impact(k: ActiveKill, s: Slam): void {
    const n = k.run.impact();
    const body = k.actor.body;
    this.w.emit('kill:impact', { npc: k.npc, n, at: { x: s.target.x, y: s.target.y, z: s.target.z }, instant: k.instant });
    if (k.instant) return;
    body.killKick('head', localDir('up', tmpA), 0.6 + 0.3 * n);
    body.killKick('neck', localDir('up', tmpA), 0.4 + 0.2 * n);
    const head = body.jointWorld('head', tmpA).clone();
    const gore = this.w.ctx.gore;
    const bone = body.bones['head'];
    bone.getWorldQuaternion(tmpQ).invert();
    // Clipped at the pane: none of it reaches Jay's side of the glass.
    gore.spurt(bone, new THREE.Vector3(), new THREE.Vector3(0, 0.6, 0).add(head.clone().sub(k.attacker?.position ?? head).setY(0).normalize()).normalize().applyQuaternion(tmpQ), 0.6 + 0.3 * n, undefined, k.glass?.clip);
    gore.pool(s.target.clone(), 0.25 + 0.15 * n);
    const order = CRUNCHES.slice((n - 1) % CRUNCHES.length).concat(CRUNCHES.slice(0, (n - 1) % CRUNCHES.length));
    if (this.w.sfx && !this.w.sfx([...order, 'kill_crunch', 'fleshTear'], head)) this.w.warn(`kill ${k.npc}: no head crunch sound yet`);
    // The steel under her and its instruments jumping, a different take each time (livelier-cart-slam D6).
    const variant = (n - 1) % SLAM_VARIANTS;
    this.w.sfx?.(['cartSlam', 'metalKnock'], s.target, undefined, variant);
    this.w.sfx?.(['cartRattle'], s.target, 0.8, variant);
    const pj = s.prop ? k.props.get(s.prop) : undefined;
    if (s.burst && this.w.burst) {
      // Mostly along the surface's long axis, some toward the glass (D4).
      const along = pj ? new THREE.Vector3(1, 0, 0).applyQuaternion(pj.rest.rotation) : undefined;
      this.w.burst(s.target, s.burst.reach, s.burst.strength, {
        ...(s.burst.up !== undefined ? { up: s.burst.up } : {}),
        ...(along ? { along } : {}),
        ...(k.glass ? { toward: k.glass.at } : {}),
        seed: `${k.npc}:slam:${n}`,
      });
    }
    if (pj && s.jolt) this.startJolt(k, pj, s.jolt);
  }

  /** The prop a slam lands on, first seen: where it stands now is its base. */
  private slamProp(k: ActiveKill, id: string): PropJolt | null {
    const known = k.props.get(id);
    if (known) return known;
    const pose = this.w.propPose?.(id);
    if (!pose) return null;
    const pj: PropJolt = { id, base: { pos: pose.pos.clone(), rotation: pose.rotation.clone() }, rest: pose, play: null };
    k.props.set(id, pj);
    return pj;
  }

  /** A mark on a slammed prop, carried with it: placed relative to the prop's base, shown where the prop rests now. */
  private onProp(pj: PropJolt, at: THREE.Vector3): THREE.Vector3 {
    const local = at.clone().sub(pj.base.pos).applyQuaternion(pj.base.rotation.clone().invert());
    return local.applyQuaternion(pj.rest.rotation).add(pj.rest.pos);
  }

  /** Start a prop's jump: it slides and turns to a new rest, and rocks up on its far side and back. */
  private startJolt(k: ActiveKill, pj: PropJolt, j: NonNullable<KillEvent['jolt']>): void {
    const from = { pos: pj.rest.pos.clone(), rotation: pj.rest.rotation.clone() };
    const [sx, sz] = j.slide ?? [0, 0];
    pj.rest = {
      pos: from.pos.clone().add(new THREE.Vector3(sx ?? 0, 0, sz ?? 0).applyQuaternion(from.rotation)),
      rotation: from.rotation.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(j.yaw ?? 0))),
    };
    // Which side of it the attacker is on, in its own frame: that edge stays down, the far side lifts.
    const a = k.attacker?.position;
    const side = a ? Math.sign(a.clone().sub(from.pos).applyQuaternion(from.rotation.clone().invert()).z) || 1 : 1;
    pj.play = { t: 0, from, rock: THREE.MathUtils.degToRad(j.rock ?? 0), side, edge: j.edge ?? 0 };
  }

  private updateJolts(k: ActiveKill, dt: number): void {
    for (const pj of k.props.values()) {
      const p = pj.play;
      if (!p) continue;
      p.t += dt;
      const u = Math.min(1, p.t / JOLT.slideS);
      const ease = 1 - (1 - u) ** 3;
      const pos = p.from.pos.clone().lerp(pj.rest.pos, ease);
      const rot = p.from.rotation.clone().slerp(pj.rest.rotation, ease);
      const r = Math.min(1, p.t / JOLT.rockS);
      // Up fast, down slower: a sine over the rock, damped toward its end.
      const angle = -p.side * p.rock * Math.sin(Math.PI * r) * (1 - 0.5 * r);
      if (angle !== 0) {
        // About the bottom edge on the attacker's side: turn about the prop's X through that pivot.
        const pivot = new THREE.Vector3(0, 0, p.side * p.edge);
        const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle);
        pos.add(pivot.clone().sub(pivot.clone().applyQuaternion(tip)).applyQuaternion(rot));
        rot.multiply(tip);
      }
      if (r >= 1 && u >= 1) {
        pj.play = null;
        this.w.moveProp?.(pj.id, pj.rest.pos.clone(), pj.rest.rotation.clone());
      } else this.w.moveProp?.(pj.id, pos, rot);
    }
  }

  /** Carry each tipping prop along its track; the same frames with physics on or off (D8). */
  private updateTips(k: ActiveKill, dt: number): void {
    for (const tp of k.tips) {
      tp.t += dt;
      const pose = tipPose(tp.plan, tp.s > 0 ? tp.t / tp.s : 1);
      this.w.moveProp?.(tp.id, pose.pos, pose.rotation);
    }
    k.tips = k.tips.filter((tp) => tp.t < tp.s);
  }

  /** `tip` (D8): the prop starts over toward its `after` pose, and its load is thrown (physics) or laid out (none). */
  private startTip(k: ActiveKill, e: KillEvent): void {
    if (k.instant || !e.prop) return;
    const from = this.w.propPose?.(e.prop);
    const to = this.w.afterPose?.(e.prop);
    if (!from || !to) return this.w.warn(`kill ${k.npc}: tip "${e.prop}" needs a movable prop with an "after" pose`);
    const plan = planTip(from, to, e.edge ?? 0, e.keys);
    k.tips = k.tips.filter((tp) => tp.id !== e.prop);
    // Started part way through a frame, it is already that far over, so frame rates agree.
    const tp = { id: e.prop, plan, t: 0, s: e.s ?? 0.7 };
    k.tips.push(tp);
    this.updateTips(k, Math.max(0, k.run.beatTime - e.t));
    const thrown = e.burst ? this.w.burst?.(from.pos, e.burst.reach, e.burst.strength, { ...(e.burst.up !== undefined ? { up: e.burst.up } : {}), dir: plan.fall, seed: `${k.npc}:tip:${e.prop}`, duck: true }) : false;
    if (thrown !== true && e.group) this.w.layOut?.(e.group);
  }

  /** `sweep` (D9): the loose objects at her arm are thrown along `dir` (physics), or laid out at their `after` poses (none). */
  private sweep(k: ActiveKill, e: KillEvent): void {
    if (k.instant || !e.from || !Array.isArray(e.dir)) return;
    const from = this.routeMark(k, e.from);
    if (!from) return;
    const dir = { x: e.dir[0] ?? 0, y: 0, z: e.dir[1] ?? 0 };
    const thrown = this.w.burst?.(from, e.reach ?? 0.5, e.strength ?? 1, { up: SWEEP_UP, dir, seed: `${k.npc}:sweep:${e.t}`, duck: true });
    if (thrown !== true && e.group) this.w.layOut?.(e.group);
  }

  private startThrow(k: ActiveKill, e: KillEvent): void {
    const point = this.mark(k, e.mark);
    if (!point) return;
    k.grip = null;
    const v = k.actor;
    // The way into the room from the pane: the glass's own normal when the kill has one, else back toward where she was.
    const n = k.glass ? k.glass.n.clone() : v.position.clone().sub(point).setY(0).normalize();
    // Back first into the pane: she faces away from it.
    v.body.setHeading(Math.atan2(-n.x, -n.z));
    const from = v.position.clone();
    const to = point.clone().addScaledVector(n, 0.32).setY(k.floorY);
    // Where she comes to rest at the foot of the pane: far enough out that she can kneel and reach up the glass.
    const rest = point.clone().addScaledVector(n, 0.6).setY(k.floorY);
    k.thrown = { from, to, point, t: 0, s: e.s ?? 0.5, hit: false, slide: 0, rest, arc: e.arc ?? MAUL.arc };
    if (k.instant) {
      v.place(rest);
      k.thrown = null;
      k.landed = true;
    }
  }

  /** `toss` (D2): let go of her, and fly her face first to the mark on the floor (placed there in a skipped kill). */
  private startToss(k: ActiveKill, e: KillEvent): void {
    const at = this.mark(k, e.mark);
    if (!at) return;
    this.release(k);
    k.actor.gripped = false;
    k.actor.stopMove();
    const v = k.actor;
    const to = at.clone().setY(k.floorY);
    if (k.instant) {
      v.place(to);
      return;
    }
    const from = v.position.clone();
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    if (Math.hypot(dx, dz) > 1e-3) v.body.setHeading(Math.atan2(-dx, -dz));
    k.tossed = { from, to, t: 0, s: Math.max(0.05, e.s ?? 0.5), arc: e.arc ?? MAUL.arc };
  }

  /** In the air from a toss; on landing, an impact: her voice cut, the beat's next line, the view's jolt. */
  private updateToss(k: ActiveKill, dt: number): void {
    const ts = k.tossed!;
    ts.t = Math.min(1, ts.t + dt / ts.s);
    const p = ts.from.clone().lerp(ts.to, ts.t);
    p.y = ts.from.y + (k.floorY - ts.from.y) * ts.t + 4 * ts.arc * ts.t * (1 - ts.t);
    k.actor.place(p);
    if (ts.t < 1) return;
    k.tossed = null;
    k.actor.place(ts.to);
    const n = k.run.impact();
    this.w.emit('kill:impact', { npc: k.npc, n, at: { x: ts.to.x, y: ts.to.y, z: ts.to.z } });
  }

  /**
   * After the throw lands: no joint of her body may be past the pane (infection-kills "The body stays on her side"). The
   * slide and corpse poses lie her out from a root only 0.6 m off the glass, so a long pose can reach back through it.
   */
  private keepOnSide(k: ActiveKill): void {
    const g = k.glass;
    if (!g) return;
    let least = Infinity;
    for (const j of JOINT_NAMES) least = Math.min(least, k.actor.body.jointWorld(j, tmpA).sub(g.at).dot(g.n));
    if (least >= SIDE_MARGIN) return;
    const p = k.actor.position.clone().addScaledVector(g.n, SIDE_MARGIN - least);
    k.actor.place({ x: p.x, y: k.actor.position.y, z: p.z });
  }

  private updateThrow(k: ActiveKill, dt: number): void {
    const th = k.thrown!;
    const v = k.actor;
    if (!th.hit) {
      th.t = Math.min(1, th.t + dt / th.s);
      const p = th.from.clone().lerp(th.to, th.t);
      // From the height she is held at (raised on a blade, priya-cart-throw-death D8) down to the floor, over the arc.
      p.y = th.from.y + (k.floorY - th.from.y) * th.t + 4 * th.arc * th.t * (1 - th.t);
      v.place(p);
      if (th.t < 1) return;
      // Contact: her head (or upper back) meets the pane at the aimed point.
      const head = v.body.jointWorld('head', tmpA);
      const d = tmpQv.copy(th.point).sub(head);
      const y = Math.min(k.floorY + MAUL.lift[1], Math.max(k.floorY + MAUL.lift[0], v.position.y + d.y));
      v.place({ x: v.position.x + d.x * 0.6, y, z: v.position.z });
      th.hit = true;
      this.contact(k, th);
      return;
    }
    th.slide = Math.min(1, th.slide + dt / MAUL.slideS);
    const p = v.position.clone();
    const f = Math.min(1, dt * 5);
    p.x += (th.rest.x - p.x) * f;
    p.z += (th.rest.z - p.z) * f;
    p.y = p.y + (k.floorY - p.y) * Math.min(1, th.slide * 1.6);
    v.place(p);
    if (th.slide >= 1) {
      v.place({ x: p.x, y: k.floorY, z: p.z });
      k.thrown = null;
      k.landed = true;
    }
  }

  /** Thrown into the glass: the crack and splat where her head struck, the sound, and her voice stops. */
  private contact(k: ActiveKill, th: Throw): void {
    this.w.emit('kill:cut', { npc: k.npc });
    this.w.emit('kill:thrown', { npc: k.npc, at: { x: th.point.x, y: th.point.y, z: th.point.z } });
    if (k.instant) return;
    const body = k.actor.body;
    body.killKick('chest', localDir('fwd', tmpA), 1.2);
    body.killKick('head', localDir('fwd', tmpA), 0.9);
    const n = k.glass?.n ?? new THREE.Vector3(0, 0, 1);
    // One crack centred where her head struck, and the splatter from it (medbay-attack "Crack centred on the impact",
    // infection-kills "Splatter at the impact").
    const at = th.point.clone();
    if (k.glass) {
      if (k.glass.clip.axis === 'z') at.z = k.glass.at.z;
      else at.x = k.glass.at.x;
    }
    this.impactMarks(at, n, MAUL.slideS, () => Math.random());
    // The thud and crack of the pane, loud (one recording; no synthesized ring, which sounds like a bell).
    this.w.sfx?.(['body_glass_hit', 'creature_glass_hit', 'glassThud'], at, 8);
    this.w.sfx?.(['blood_splat_glass', 'glassThud'], at, 1.5);
  }

  /**
   * A mauled kill's marks as it leaves them (a restore or a skip, medbay-attack "Skip and restore give the end state"):
   * the throw's marks where her head struck (`throwAt`), as the live kill leaves them, in a fixed pattern. Nothing on
   * other panes.
   */
  private endMarks(k: ActiveKill): void {
    const g = k.glass;
    if (!g) return;
    const onPane = (p: THREE.Vector3): THREE.Vector3 => {
      const q = p.clone();
      if (g.clip.axis === 'z') q.z = g.at.z;
      else q.x = g.at.x;
      return q;
    };
    const hit = this.mark(k, 'throwAt');
    let seed = 0;
    if (hit) this.impactMarks(onPane(hit), g.n, 0.05, () => ((seed = (seed * 9301 + 49297) % 233280) / 233280));
  }

  /**
   * Where her head struck the pane (infection-kills "Splatter at the impact"): one safety-glass crack and a splat on the
   * point itself (no jitter, no clear band: after the slams the view no longer needs it), a ring of small splats within
   * 0.3 m, two or three runs starting under them, and the smear her body leaves sliding down over `run` s.
   */
  private impactMarks(at: THREE.Vector3, n: THREE.Vector3, run: number, rand: () => number): void {
    const gore = this.w.ctx.gore;
    gore.glassMark(at.clone(), n, 'crack', 0.7);
    gore.glassMark(at.clone(), n, 'splat', 0.42);
    const side = new THREE.Vector3(-n.z, 0, n.x);
    const ring = 6 + Math.floor(rand() * 5);
    const drops: THREE.Vector3[] = [];
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * Math.PI * 2 + rand() * 0.6;
      const d = 0.12 + rand() * 0.17;
      const p = at.clone().addScaledVector(side, Math.cos(a) * d);
      p.y += Math.sin(a) * d;
      drops.push(p);
      gore.glassMark(p, n, 'splat', 0.06 + rand() * 0.07);
    }
    // Runs from the lowest drops, down the pane.
    const low = [...drops].sort((p, q) => p.y - q.y).slice(0, 2 + Math.floor(rand() * 2));
    for (const p of low) gore.glassMark(p.clone(), n, 'streak', 0.35 + rand() * 0.45, { run: Math.max(run, 0.05) * 4 + 2 });
    // The smear down to the floor as she slides.
    const smear = Math.max(0.2, at.y - 0.4);
    gore.glassMark(at.clone(), n, 'streak', smear, { run: Math.max(0.05, run) });
  }

  /** New game or load: every kill stops where it is (the director rebuilds the bodies). */
  reset(): void {
    for (const npc of [...this.active.keys()]) this.cancel(npc);
    this.pounders.length = 0;
    this.lightOn = 0;
    this.dipFrames = 0;
    this.light.intensity = 0;
  }

  private cancel(npc: string): void {
    const k = this.active.get(npc);
    if (!k) return;
    k.actor.gripped = false;
    k.actor.body.carried = null;
    k.actor.body.endKill();
    k.attacker?.body.stopPerformance();
    k.attacker?.body.endKill();
    for (const off of k.offs) off();
    this.active.delete(npc);
    k.resolve();
  }

  private finish(k: ActiveKill): void {
    k.actor.gripped = false;
    k.actor.body.carried = null;
    k.attacker?.body.stopPerformance();
    k.attacker?.body.endKill();
    k.grip = null;
    k.slam = null;
    k.thrown = null;
    k.tossed = null;
    for (const off of k.offs) off();
    k.offs.length = 0;
    k.actor.body.endKill();
    this.setLight(k, 'off');
    if (this.active.get(k.npc) === k) this.active.delete(k.npc);
    if (k.creature) k.creature.body.group.scale.setScalar(1);
    this.startPounding(k);
    this.w.emit('kill:done', { npc: k.npc });
    k.resolve();
  }

  private glassFor(actor: NpcActor, ref: unknown, style: KillStyle, onGlass?: unknown, marks: Readonly<Record<string, unknown>> = {}): Glass | null {
    if (ref === undefined || ref === null) return null;
    const r = this.w.resolve(ref as TargetRef);
    if (!r) {
      this.w.warn(`kill ${actor.id}: cannot resolve glass ${JSON.stringify(ref)}`);
      return null;
    }
    const me = actor.position;
    const dx = me.x - r.pos.x;
    const dz = me.z - r.pos.z;
    // The pane is axis-aligned. A second point on it (the throw's aim) gives its plane: the axis it barely moves along is
    // the normal. Otherwise the normal is the dominant axis toward the victim (she starts in front of it, as in Lab B).
    const other = onGlass !== undefined ? this.w.resolve(onGlass as TargetRef) : null;
    const alongZ = other ? Math.abs(other.pos.z - r.pos.z) <= Math.abs(other.pos.x - r.pos.x) : Math.abs(dz) >= Math.abs(dx);
    // The side is her room's (infection-kills "Thrown from the wrong side"): the kill's floor marks are authored in it, so
    // they outvote wherever she happens to stand. With no marks off the pane, her own side, as before.
    let vote = 0;
    for (const [name, m] of Object.entries(marks)) {
      if (name === 'throwAt') continue;
      const p = this.w.resolve(m as TargetRef)?.pos;
      const off = p ? (alongZ ? p.z - r.pos.z : p.x - r.pos.x) : 0;
      if (Math.abs(off) > 0.15) vote += Math.sign(off);
    }
    const sign = (vote !== 0 ? vote : alongZ ? dz : dx) >= 0 ? 1 : -1;
    const n = alongZ ? new THREE.Vector3(0, 0, sign) : new THREE.Vector3(sign, 0, 0);
    const at = new THREE.Vector3(r.pos.x, r.pos.y, r.pos.z).addScaledVector(n, 0.06);
    const band = style.clearBand ? { min: me.y + style.clearBand.min, max: me.y + style.clearBand.max } : undefined;
    // The clip carries the band too, so drops striking the pane keep it clear like the authored marks do.
    const clip: GoreClip = { axis: alongZ ? 'z' : 'x', at: alongZ ? at.z : at.x, keep: sign > 0 ? 'above' : 'below', ...(band ? { band } : {}) };
    const standOff = style.glassStand ?? 0.5;
    const stand = at.clone().addScaledVector(n, standOff).setY(me.y);
    // Facing the pane: looking along -n.
    const yaw = Math.atan2(n.x, n.z);
    return { ref: ref as TargetRef, n, at, clip, stand, yaw, band };
  }

  /** Reached the glass: the walk is over and she is by her spot (walks stop a little short; she leans the rest). */
  private atGlass(k: ActiveKill): boolean {
    if (k.arrived) return true;
    const g = k.glass;
    if (!g) return true;
    const p = k.actor.position;
    const stand = k.stand ?? g.stand;
    if (!k.actor.busy && Math.hypot(stand.x - p.x, stand.z - p.z) < 0.5) k.arrived = true;
    return k.arrived;
  }

  private forward(k: ActiveKill, out: THREE.Vector3): THREE.Vector3 {
    if (k.glass) return out.copy(k.glass.n).negate();
    const h = k.actor.body.heading;
    return out.set(-Math.sin(h), 0, -Math.cos(h));
  }

  private event(k: ActiveKill, e: KillEvent): void {
    const body = k.actor.body;
    const gore = this.w.ctx.gore;
    switch (e.do) {
      case 'pose':
        if (e.pose) body.setPose(e.pose, k.instant ? 0.01 : (e.blend ?? 0.25));
        return;
      case 'sfx': {
        if (k.instant || !e.id) return;
        let at = (e.prop ? this.w.propPose?.(e.prop)?.pos : undefined) ?? body.jointWorld(e.joint ?? 'head', tmpA);
        // On the pane, level with that spot and just on her side of it, so her room's mic still hears it: sealed glass
        // leaves a sound made on the pane clear (in-world-audio: Sealed observation glass muffles hard).
        if (e.mark === 'glass' && k.glass) {
          const axis = k.glass.clip.axis;
          at = tmpB.set(at.x, at.y, at.z);
          at[axis] = k.glass.at[axis] + k.glass.n[axis] * 0.15;
        }
        if (this.w.sfx && !this.w.sfx(e.id, at, e.gain, undefined, e.s)) this.w.warn(`kill ${k.npc}: no sound "${e.id.join('" or "')}" yet`);
        return;
      }
      case 'kick':
        if (k.instant || !e.joint) return;
        body.killKick(e.joint, localDir(e.dir, tmpA), e.strength ?? 0.6);
        return;
      case 'gore': {
        if (k.instant) return;
        const at = body.jointWorld(e.joint ?? 'chest', tmpA).clone();
        const fwd = this.forward(k, tmpB);
        const clip = k.glass?.clip;
        if (e.kind === 'burst') gore.burst(at, fwd.clone().multiplyScalar(1.6).setY(0.35), e.count ?? 120, undefined, clip);
        else if (e.kind === 'chunks') gore.chunks(at, fwd.clone().setY(0.4), e.count ?? 12, clip);
        else if (e.kind === 'pool') gore.pool(at.setY(0), e.size ?? 1.4);
        else if (e.kind === 'cough') {
          // From her mouth (ahead of and below the head joint, along her heading), forward and falling: a tight spray.
          const h = body.heading;
          const face = new THREE.Vector3(-Math.sin(h), 0, -Math.cos(h));
          const mouth = body.jointWorld('head', tmpA).clone().addScaledVector(face, 0.09).add(new THREE.Vector3(0, -0.05, 0));
          gore.burst(mouth, face.multiplyScalar(0.7).setY(-0.35), e.count ?? 26, undefined, clip, 0.3);
        } else if (e.kind === 'drip') {
          // Blood running from her mouth for `s` seconds, falling from wherever her head goes.
          gore.drip(body.bones.head, body.mouthInHead(new THREE.Vector3()), e.s ?? 3, e.count ?? 16, undefined, clip);
        } else if (e.kind === 'spurt') {
          const bone = body.bones[e.joint ?? 'chest'];
          bone.getWorldQuaternion(tmpQ).invert();
          gore.spurt(bone, new THREE.Vector3(), fwd.clone().setY(0.25).normalize().applyQuaternion(tmpQ), e.s ?? 3, undefined, clip);
        }
        return;
      }
      case 'glass':
        if (!k.instant) this.glassMark(k, e);
        return;
      case 'tear':
        body.tearChest(e.radius ?? 0.16);
        return;
      case 'die':
        body.killDie(e.pose ?? 'corpseSupine', k.instant ? 0.01 : (e.blend ?? 0.5));
        return;
      case 'creature':
        this.spawnCreature(k, e);
        return;
      case 'light':
        this.setLight(k, e.state ?? 'on');
        return;
      case 'touch': {
        if (k.instant || !e.part) return;
        const had = k.touches.find((tc) => tc.part === e.part);
        if (e.release) {
          // Let go: it eases off from wherever it is now, over `blend`.
          if (had) {
            had.blend = Math.max(1e-3, e.blend ?? had.blend);
            if (had.t < had.blend) had.t = had.blend;
            had.hold = Math.max(0, had.t - had.blend);
          }
          return;
        }
        const from = had && had.weight > 0 ? { target: had.target.clone(), weight: had.weight } : null;
        if (e.follow) {
          const follow = this.followGetter(k, e.follow);
          const at = follow?.();
          if (!follow || !at) return this.w.warn(`kill ${k.npc}: touch follows ${JSON.stringify(e.follow)} but ${'prop' in e.follow ? 'there is no such movable prop' : 'the kill has no attacker'}`);
          k.touches = k.touches.filter((tc) => tc.part !== e.part);
          k.touches.push({ part: e.part, target: at.clone(), t: 0, blend: e.blend ?? TOUCH.blend, hold: e.hold ?? TOUCH.hold, plane: null, follow, from, weight: 0 });
          return;
        }
        if (!e.mark) return;
        // `glass`: the pane's face (or `gap` m off it), at the point nearest the part each frame, so the part slides along
        // the pane as she moves (her chest down it as she sinks).
        let target: THREE.Vector3 | null;
        let plane: THREE.Plane | null = null;
        if (e.mark === 'glass') {
          const g = k.glass;
          if (!g) return this.w.warn(`kill ${k.npc}: touch on "glass" but the kill has no glass`);
          plane = new THREE.Plane().setFromNormalAndCoplanarPoint(g.n, g.at.clone().addScaledVector(g.n, e.gap ?? 0));
          target = plane.projectPoint(body.jointWorld(KillDirector.touchJoint(e.part), new THREE.Vector3()), new THREE.Vector3());
        } else {
          target = this.routeMark(k, e.mark);
          // `slide`: at the mark's height, wherever the pose takes the part across (her hand sweeping a bench top).
          if (target && e.slide) plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -target.y);
        }
        if (!target) return;
        k.touches = k.touches.filter((tc) => tc.part !== e.part);
        k.touches.push({ part: e.part, target, t: 0, blend: e.blend ?? TOUCH.blend, hold: e.hold ?? TOUCH.hold, plane, follow: null, from, weight: 0 });
        return;
      }
      case 'look': {
        if (k.instant || !e.target) return;
        const get = this.lookGetter(k, e.target);
        if (!get) return this.w.warn(`kill ${k.npc}: nobody to look at as "${e.target}"`);
        k.actor.lookAt(get);
        k.glance = { left: e.hold ?? LOOK_HOLD };
        return;
      }
      case 'layout':
        // Only a skipped or restored kill: a played one leaves things where they fell (livelier-cart-slam D11).
        if (k.instant && e.prop) this.w.layOut?.(e.prop);
        return;
      case 'sweep':
        return this.sweep(k, e);
      case 'tip':
        return this.startTip(k, e);
      case 'knock':
        // A skipped or restored kill moves nothing (physical-interaction "Restored kill").
        if (!k.instant) k.knock = { beat: k.run.beatId, reach: e.reach ?? 1, strength: e.strength ?? 1, done: new Set(), from: k.actor.position.clone() };
        return;
      case 'toGlass': {
        const g = k.glass;
        // `mark` (priya-backstab-at-glass D1): stand there instead of the glass's own stand, still facing the pane.
        const at = e.mark && g ? this.routeMark(k, e.mark) : null;
        // Her back-off (`backTo`) is over: she turns and walks to the glass now.
        k.backing = null;
        if (at && g) k.stand = new THREE.Vector3(at.x, k.actor.position.y, at.z);
        if (!g || k.instant) {
          if (k.instant && g && k.stand) k.actor.place(k.stand, g.yaw);
          k.arrived = true;
          return;
        }
        void k.actor.moveTo(k.stand ?? g.stand, { speed: e.speed ?? 1.5, yaw: g.yaw });
        return;
      }
      case 'say':
        // A line she says at a time in the beat (her lines at the glass, D1), as a beat's `lines` are said.
        if (!k.instant && e.id?.[0]) this.w.emit('kill:say', { npc: k.npc, line: e.id[0] });
        return;
      case 'stinger':
        // adaptive-music: the score plays it on the victim's hit (a skipped kill plays none).
        if (!k.instant && e.id?.[0]) this.w.emit('score:stinger', { id: e.id[0], npc: k.npc });
        return;
      case 'face': {
        // Toward a mark (the stinger's camera), else to face the glass.
        const at = e.mark ? this.mark(k, e.mark) : null;
        const p = k.actor.position;
        const yaw = at ? Math.atan2(-(at.x - p.x), -(at.z - p.z)) : k.glass?.yaw;
        if (yaw === undefined) return;
        if (e.s && !k.instant) {
          const h = body.heading;
          k.turning = { from: h, by: Math.atan2(Math.sin(yaw - h), Math.cos(yaw - h)), t: 0, s: e.s };
          return;
        }
        k.actor.turnTo(yaw);
        // Facing the pane is the end of the approach. A teleport would discard both foot pins.
        if (!k.instant && !at && k.run.beat?.braceGlass) body.turnHeading(yaw);
        else if (k.instant || !at) body.setHeading(yaw);
        if (at) k.actor.lookAt(() => at);
        return;
      }
      case 'infect':
        if (e.s && !k.instant) body.rampInfection(e.stage ?? 3, e.s);
        else body.setInfection(e.stage ?? 3);
        return;
      case 'pin': {
        const a = k.attacker;
        if (!a) return;
        // Behind her and to her right, in her own frame (she faces -Z rotated by her heading); facing the way she faces.
        const h = body.heading;
        const v = k.actor.position;
        const behind = e.behind ?? 0.45;
        const side = e.side ?? 0;
        a.stopMove();
        // `away`: its back to her (it drags her by the ankle, its hand trailing behind it).
        const spot = { x: v.x + Math.sin(h) * behind + Math.cos(h) * side, y: v.y, z: v.z + Math.cos(h) * behind - Math.sin(h) * side };
        const yaw = e.facing === 'away' ? h + Math.PI : h;
        // Placed only for a skip or a restore; in play it walks there (design D17), and the grip waits for it.
        if (k.instant) a.place(spot, yaw);
        else {
          k.pinning = true;
          void a.moveTo(spot, { speed: MAUL.haulMax, yaw });
        }
        return;
      }
      case 'attackerPose':
        if (k.attacker && e.pose) {
          k.attackerPose = e.pose;
          if (e.gait !== undefined) k.attacker.body.gaitRate = k.instant ? 1 : e.gait;
          if (e.charge !== undefined) k.attacker.body.charge = k.instant ? 0 : e.charge;
          k.attacker.body.setPose(e.pose, k.instant ? 0.01 : (e.blend ?? 0.25));
        }
        return;
      case 'attackerPerf':
        if (k.attacker && e.perf) {
          if (k.instant) k.attacker.body.stopPerformance();
          else k.attacker.body.playPerformance(e.perf, ...(e.hold !== undefined ? [{ hold: e.hold }] : []));
        }
        return;
      case 'grip':
        if (e.release) this.release(k);
        else if (e.joint) {
          // A hold on another joint draws her into the hand again (never a snap); the same joint keeps its hold.
          if (k.grip?.joint !== e.joint) {
            k.gripDrawn = false;
            k.gripCame = false;
            k.gripOff = null;
            // A creature's claw lets go of the old part before it reaches for the new one.
            if (k.grip) k.attacker?.reach?.(k.grip.hand, null);
          }
          k.grip = {
            hand: e.hand === 'L' ? 'hand_L' : 'hand_R',
            joint: e.joint,
            ...(e.blade !== undefined ? { blade: e.blade } : {}),
            ...(e.lift !== undefined ? { lift: e.lift } : {}),
          };
          // Taken off her stand at the glass: nothing leans her back onto it now (D1).
          k.stand = null;
          k.actor.gripped = true;
          k.actor.stopMove();
        }
        return;
      case 'attackerLook': {
        const a = k.attacker;
        if (!a) return;
        const at = e.mark ? this.mark(k, e.mark) : null;
        a.lookAt(at ? () => at : null);
        // Looking at a mark turns the whole body to it (it stares at Jay's side of the glass); none: free again.
        a.turnTo(at && !k.instant ? Math.atan2(-(at.x - a.position.x), -(at.z - a.position.z)) : null);
        return;
      }
      case 'haulTo':
      case 'walkTo':
      case 'drag': {
        const a = k.attacker;
        const at = this.mark(k, e.mark);
        if (!a || !at) return;
        // Hauling (or dragging) her is slow; walking away with nothing held is not (D37).
        // The approach in the first beat is a rush: it holds nothing yet, so it may run (the lab creature breaking in on R08).
        // The approach (the first beat, or with `noticed.until` every beat before it) is a rush: it holds nothing yet.
        const approaching = this.approaching(k);
        // A yank (`drag` with `yank`) is a short snatch back, faster than any haul; a back-pedalling Stalker turns to run
        // above `yankMax`, so it is no faster than that.
        const cap = e.do === 'drag' && e.yank ? MAUL.yankMax : (approaching && e.do !== 'drag') || e.do === 'walkTo' ? MAUL.rushMax : MAUL.haulMax;
        // A yank with no speed given goes as fast as a yank may.
        const want = e.speed ?? (e.do === 'drag' && e.yank ? MAUL.yankMax : 1.0);
        // Dragged along the floor: she holds the beat's lying pose, her legs never step.
        if (e.do === 'drag') {
          k.actor.body.carried = k.run.style.beats.find((b) => b.id === k.run.beatId)?.poses[0] ?? 'corpseProne';
          k.dragTo = at.clone();
        }
        // On arrival it turns to face `faceMark` (the cart it will slam her on), else it keeps the way it walked.
        const face = e.faceMark ? this.mark(k, e.faceMark) : null;
        const yaw = face ? Math.atan2(-(face.x - at.x), -(face.z - at.z)) : Math.atan2(-(at.x - a.position.x), -(at.z - a.position.z));
        // In the first beat this is the approach: a stare can interrupt it, and the walk then makes up the time.
        k.pinning = false;
        const via = (e.via ?? []).map((m) => this.mark(k, m)).filter((p): p is THREE.Vector3 => p !== null);
        if (approaching) k.approach = { to: at.clone(), speed: Math.min(want, cap), cap, face: face ? yaw : undefined, via: via.map((p) => p.clone()) };
        const track = via.length > 0 ? { track: [...via.map((p) => ({ x: p.x, y: a.position.y, z: p.z })), { x: at.x, y: a.position.y, z: at.z }] } : {};
        if (k.instant) a.place(at.setY(a.position.y), yaw);
        // A rush faster than a haul lunges: it gets up to speed and round corners hard (priya-backstab-at-glass).
        const lunge = Math.min(want, cap) > MAUL.haulMax ? { accel: MAUL.rushAccel, turnRate: MAUL.rushTurn, targetClear: MAUL.rushClear } : {};
        if (!k.instant && !k.stare.active) void a.moveTo({ x: at.x, y: a.position.y, z: at.z }, { speed: Math.min(want, cap), ...track, ...(face ? { yaw } : {}), ...lunge });
        return;
      }
      case 'slam': {
        const at = this.mark(k, e.mark);
        if (!at) return;
        // On a prop the slam moves (the cart), the mark rides with it.
        const pj = e.prop && !k.instant ? this.slamProp(k, e.prop) : null;
        const target = pj ? this.onProp(pj, at) : at;
        const windup = e.windup ?? MAUL.windup;
        k.slam = { target, t: 0, striking: false, struck: false, pending: false, windup, burst: e.burst, prop: e.prop, jolt: e.jolt };
        k.attacker?.body.setPose(this.w.ctx.poses.has('maul_windup') ? 'maul_windup' : 'kill_glass_1', k.instant ? 0.01 : windup * 0.8);
        return;
      }
      case 'throw':
        this.startThrow(k, e);
        return;
      case 'toss':
        this.startToss(k, e);
        return;
      case 'backTo': {
        const at = this.mark(k, e.mark);
        if (!at) return;
        k.actor.stopMove();
        if (k.instant) k.actor.place({ x: at.x, y: k.actor.position.y, z: at.z });
        else k.backing = { to: at, speed: Math.min(e.speed ?? 0.6, 1.2) };
        return;
      }
    }
  }

  private updateKnock(k: ActiveKill): void {
    const n = k.knock!;
    if (k.run.beatId !== n.beat) {
      k.knock = null;
      return;
    }
    const p = k.actor.position;
    // Her travel since the last frame; standing still, the way she faces (toward the glass).
    const travel = tmpQv.copy(p).sub(n.from).setY(0);
    if (travel.lengthSq() < 1e-8) this.forward(k, travel);
    this.w.knock?.(p, travel, n.reach, n.strength, n.done);
    n.from.copy(p);
  }

  /**
   * A dragged print (D5): while her palm stays on the pane, another print goes down every `SMEAR.spacing` m it travels
   * across it, overlapping the last, until the drag's time is up. Off the glass, nothing is laid.
   */
  private updateSmears(k: ActiveKill, dt: number): void {
    const g = k.glass;
    if (!g) {
      k.smears.length = 0;
      return;
    }
    k.smears = k.smears.filter((sm) => {
      sm.left -= dt;
      const palm = k.actor.body.jointWorld(sm.hand, tmpA);
      if (palm.clone().sub(g.at).dot(g.n) <= SMEAR.onGlass) {
        const p = palm.clone();
        if (g.clip.axis === 'z') p.z = g.at.z;
        else p.x = g.at.x;
        if (p.distanceTo(sm.last) >= SMEAR.spacing) {
          this.w.ctx.gore.glassMark(p, g.n, 'print', sm.size, {});
          sm.last.copy(p);
        }
      }
      return sm.left > 0;
    });
  }

  private glassMark(k: ActiveKill, e: KillEvent): void {
    const g = k.glass;
    if (!g) return;
    const kind = (e.kind ?? 'splat') as 'print' | 'splat' | 'streak' | 'crack';
    const body = k.actor.body;
    // Marks come from where she touches the glass: her palm, her head, or (Lab B) her chest.
    const from: JointName = kind === 'print' || e.dir === 'pull' ? (e.hand === 'R' ? 'hand_R' : 'hand_L') : kind === 'crack' ? 'head' : 'chest';
    const p = body.jointWorld(from, tmpA).clone();
    // Onto the pane's face.
    if (g.clip.axis === 'z') p.z = g.at.z;
    else p.x = g.at.x;
    if (kind === 'print' && e.hand && e.dir !== 'pull') {
      const mouth = body.bones.head.localToWorld(body.mouthInHead(new THREE.Vector3()));
      mouth[g.clip.axis] = g.at[g.clip.axis];
      this.w.emit('kill:palm', { npc: k.npc, glass: g.ref, hand: e.hand, at: p.clone(), mouth });
    }
    if (e.dir === 'pull') {
      // A hand pulled along the pane: the streak runs from it the way she is dragged, on the glass.
      const toward = k.dragTo ?? k.attacker?.position ?? null;
      const pull = (toward ? toward.clone().sub(k.actor.position) : new THREE.Vector3(-g.n.z, 0, g.n.x)).setY(0);
      pull.addScaledVector(g.n, -pull.dot(g.n));
      this.w.ctx.gore.glassMark(p, g.n, 'streak', e.size ?? 0.9, { along: pull, ...(e.s !== undefined ? { run: e.s } : {}) });
      if (!k.instant) this.w.sfx?.(['glass_squeak', 'creak'], p);
      return;
    }
    if (kind === 'crack') {
      this.w.ctx.gore.glassMark(p, g.n, 'crack', e.size ?? 0.6);
      return;
    }
    if (kind === 'print' && e.drag !== undefined) {
      this.w.ctx.gore.glassMark(p, g.n, 'print', e.size ?? 0.25, {});
      k.smears.push({ hand: e.hand === 'R' ? 'hand_R' : 'hand_L', left: e.drag, last: p.clone(), size: e.size ?? 0.25 });
      return;
    }
    const side = new THREE.Vector3(-g.n.z, 0, g.n.x);
    const rng = (a: number, b: number): number => a + Math.random() * (b - a);
    if (kind === 'splat') {
      p.addScaledVector(side, rng(-0.55, 0.55));
      // Above the face or low on the pane; the clear band moves anything that lands in it.
      p.y = Math.random() < 0.5 ? rng(g.band ? g.band.max + 0.1 : 1.9, (g.band?.max ?? 1.8) + 0.45) : rng(0.35, g.band ? g.band.min - 0.05 : 1.0);
    } else if (kind === 'streak') {
      p.addScaledVector(side, rng(-0.25, 0.25));
      p.y = g.band ? g.band.min - 0.02 : p.y - 0.2;
    }
    this.w.ctx.gore.glassMark(p, g.n, kind, e.size ?? 0.25, { ...(g.band ? { band: g.band } : {}), ...(e.s !== undefined ? { run: e.s } : {}) });
  }

  private setLight(k: ActiveKill, state: 'on' | 'off' | 'dip'): void {
    if (state === 'off' || k.instant) {
      this.lightOn = 0;
      this.dipFrames = 0;
      this.light.intensity = 0;
      return;
    }
    if (state === 'dip') {
      this.dipFrames = 2;
      return;
    }
    const body = k.actor.body;
    const chest = body.jointWorld('chest', tmpA);
    const n = k.glass?.n ?? this.forward(k, tmpB).negate();
    // On arrival the light over the pane would shine straight down on her hair.
    // Aim the same key through the glass, across her face and chest.
    const close = k.run.beatId === 'glass' && k.glass !== null;
    const from = k.glass ? k.glass.at.clone().addScaledVector(n, close ? -0.95 : 0.25) : chest.clone().addScaledVector(n, -1.2);
    if (close) from.addScaledVector(new THREE.Vector3(n.z, 0, -n.x), 0.46);
    this.light.position.set(from.x, chest.y + 1.1, from.z);
    this.light.target.position.copy(chest);
    this.light.target.updateMatrixWorld();
    this.lightOn = close ? 8 : 26;
    this.light.intensity = this.lightOn;
  }

  /** Is a creature hammering on the glass (tests, debug)? */
  pounding(id: string): boolean {
    return this.pounders.some((p) => p.id === id);
  }

  private startPounding(k: ActiveKill): void {
    const c = k.creature;
    const g = k.glass;
    if (k.instant || !c || !g || this.pounding(k.creatureId)) return;
    this.pounders.push({ id: k.creatureId, actor: c, glass: g, t: 0, hits: 0, rest: POUND.first, windup: true, landing: false });
  }

  /**
   * Where the creature appears and pounds from, without a step: square to the pane where she stood at it. A profiled
   * blade creature stands at its profile distance, so its forearms bang flat on the glass without clipping through
   * (design D9).
   */
  private poundSpot(c: NpcActor, g: Glass): THREE.Vector3 {
    const dist = c.body.blade ? bladeCreatureProfile().poundDistance : undefined;
    return dist !== undefined ? g.at.clone().addScaledVector(g.n, dist).setY(g.stand.y) : g.stand.clone();
  }

  private updatePounders(dt: number): void {
    for (let i = this.pounders.length - 1; i >= 0; i--) {
      const p = this.pounders[i]!;
      if (!this.w.exists(p.id, p.actor)) {
        this.pounders.splice(i, 1);
        continue;
      }
      const body = p.actor.body;
      // A nearby speaker would turn the chest away from the pane mid-stroke.
      if (body.blade) p.actor.talkLook = null;
      if (body.state !== 'alive') continue; // still unfolding: a pose now would cut the get-up off for good
      if (p.rest > 0) {
        p.rest -= dt;
        if (p.rest <= 0) {
          p.hits = POUND.flurry[0] + Math.floor(Math.random() * (POUND.flurry[1] - POUND.flurry[0] + 1));
          // infection-kills "Creature blows are reported": the score makes room for the flurry (adaptive-music).
          this.w.emit('creature:pound', { npc: p.id });
        }
        else if (p.rest < 0.25) body.setPose('kill_glass_1', 0.2);
        continue;
      }
      // Finish the forward stroke on the existing sound beat. Reading the joints
      // immediately after setPose would still give us the raised wrists.
      const stroke = POUND.swing * 0.7;
      if (body.blade && p.windup && p.t < stroke && p.t + dt >= stroke) {
        body.setPose('kill_glass_0', POUND.swing - p.t);
      }
      p.t += dt;
      if (p.t < POUND.swing) continue;
      p.t = 0;
      p.windup = !p.windup;
      if (p.windup) {
        body.setPose('kill_glass_1', POUND.swing * 0.8);
        continue;
      }
      if (!body.blade) {
        body.setPose('kill_glass_0', POUND.swing * 0.5);
        body.killKick('chest', tmpA.set(0, 0, 1), 0.5);
      }
      p.landing = true;
    }
  }

  private landBlow(p: Pounder): void {
    const body = p.actor.body;
    const axis = p.glass.clip.axis;
    let at: THREE.Vector3;
    if (body.blade) {
      const left = body.bladePoint('L', 0);
      const right = body.bladePoint('R', 0);
      left[axis] = right[axis] = p.glass.at[axis];
      this.w.emit('creature:glassHit', { npc: p.id, glass: p.glass.ref, left, right });
      at = left.clone().lerp(right, 0.5);
      body.killKick('chest', tmpA.set(0, 0, 1), 0.12);
    } else {
      at = body.jointWorld(Math.random() < 0.5 ? 'hand_L' : 'hand_R', tmpB).clone();
    }
    // Leave the sound just inside the creature's room so the intercom can hear it.
    const side = Math.sign(p.actor.position[axis] - p.glass.at[axis]) || 1;
    at[axis] = p.glass.at[axis] + side * 0.15;
    this.w.sfx?.(['creature_glass_hit', 'glassThud'], at, 1.8);
    if (--p.hits <= 0) {
      p.rest = POUND.rest[0] + Math.random() * (POUND.rest[1] - POUND.rest[0]);
      if (Math.random() < 0.6) this.w.sfx?.(['creature_clicks', 'zombieVoice'], body.jointWorld('head', tmpB));
      if (Math.random() < 0.85) this.w.growl?.(body.jointWorld('head', tmpB));
    }
  }

  private spawnCreature(k: ActiveKill, e: KillEvent): void {
    if (k.creature) return;
    const body = k.actor.body;
    const at = body.jointWorld('chest', tmpA).clone().setY(k.actor.position.y);
    const yaw = k.glass?.yaw ?? body.heading;
    const c = this.w.spawn(k.creatureId, k.creatureLook, at, yaw, 'shamble');
    if (!c) return;
    k.creature = c;
    // Behind a pane it appears on the spot it will pound from, a few centimetres off her chest.
    if (k.glass) c.place(this.poundSpot(c, k.glass), yaw);
    if (k.instant) {
      k.creatureT = CREATURE_GROW;
      return;
    }
    // Curled at her chest, small, then it unfolds and stands (the burst covers the first moments).
    k.creatureT = 0;
    c.body.group.scale.setScalar(0.6);
    c.body.playDead(e.pose ?? 'getUp_0');
    c.body.getUp();
    this.w.growl?.(c.body.jointWorld('head', tmpB));
  }
}
