import { Vector3, type Object3D } from 'three';
import type { MoveMark, StalkerCue } from '../../../actors/creature/hybridGait.ts';
import { ImpactReporter, type CreatureImpact } from '../../../actors/creature/impactReport.ts';
import { StalkerAttacker } from '../../../actors/creature/stalkerAttacker.ts';
import { resolveHorizontal, type Aabb, type ColliderQuery, type MotorConfig, type MotorState } from '../../../actors/motor.ts';
import type { Navigator, P3 } from '../../../ai/nav.ts';
import { PERCEPTION } from '../../../ai/perception.ts';
import { ManualCaster, shadowCasters } from '../../../render/shadowCasters.ts';
import type { Stalker } from '../../../render/fx/stalker.ts';

export type FreightNoise = 'tote' | 'grille' | 'hopper' | 'throw' | 'footstep' | 'sprint' | 'gunshot';
type HuntState = 'waiting' | 'orient' | 'investigate' | 'search' | 'prowl' | 'caught' | 'knock' | 'gate_charge';

/**
 * A scripted charge into an object (ep02-freight-storage design 14): run the nav path to `approach` (in front of the
 * object's face), then shoulder-charge `face`. `onHit` fires on the shoulder's impact, `onMiss` if the impact has not
 * landed within `limit` seconds (the object then stays put); either way `then` runs after, once the hunt can resume.
 */
export interface KnockOrder {
  approach: P3;
  face: P3;
  limit: number;
  /**
   * How it brings the object down from the approach point: a shoulder charge into the face (the default), or a flail of
   * its claws across it, the first claw to reach the face knocking it over (stalker-weight-and-clearance D5).
   */
  style?: 'charge' | 'flail';
  onHit(at: P3): void;
  onMiss?(): void;
  then?(): void;
}

/**
 * The charge at the closing grille after Josh's escape (ep02-freight-followups D8): run to `approach` on the hall side of
 * the bars, then slam `face` with the shoulder. Watched, it runs straight there; unwatched, it goes by whichever of the
 * `flanks` keeps it most out of sight, then in the dark, and comes into view from that side. Each flank is a lane along
 * one side of the hall, its points listed from its far end to its corner by the grille; it may join a lane at any point.
 * `onSlam` fires on the impact; then it searches where it stands and prowls on.
 */
export interface GateChargeOrder {
  approach: P3;
  face: P3;
  flanks: ReadonlyArray<readonly P3[]>;
  limit: number;
  onSlam(at: P3): void;
  then?(): void;
}

interface HunterOptions {
  scene: Object3D;
  nav(): Navigator;
  colliders?: ColliderQuery;
  home: P3;
  patrol: P3;
  grille: P3;
  baseUrl: string;
  onStep(at: P3, kind: 'foot' | 'hand'): void;
  onCue?(cue: StalkerCue, at: P3): void;
  onDistractRoar?(at: P3): void;
  /** It shrieks as it locks onto a sound it heard (stalker-weight-and-clearance D9), at most every `ALERT_SHRIEK_GAP` s. */
  onAlertShriek?(at: P3): void;
  /** A hard hit on a rack or wall while moving fast (stalker-motion-and-kills D9); the scene picks sparks and sound. */
  onImpact?(impact: CreatureImpact): void;
  /** A claw swinging through mid-arc, where it is and which way it sweeps (stalker-weight-and-clearance D7). */
  onSwing?(claw: P3, dir: P3): void;
  onCatch(): void;
  /**
   * Is a body (a sphere about `centre`, `radius` m) seen by the player (D9)? Left out: never, so it places freely. An
   * instant move outside a load waits, or walks, while its start or its end is seen.
   */
  seen?(centre: P3, radius: number): boolean;
  /** How lit a point is (0: dark), to pick the darker flank of a gate charge (D8). */
  lightAt?(p: P3): number;
}

const range: Record<FreightNoise, number> = {
  // Local blind-Stalker hearing tuned for the 32x24 m freight hall (design D3).
  footstep: 7.5, sprint: 18, gunshot: 45,
  tote: 40, grille: 52, hopper: 52, throw: 40,
};
/** Sniff-search circle around a heard noise, and the least search time worth starting one for (s). */
const SEARCH_RADIUS = 2.5;
const SEARCH_MIN_TIME = 0.5;
/** Investigations longer than this (m) are run at full height (`charge`); shorter ones are a low scramble (`bound`). */
const CHARGE_MIN_PATH = 4;
/** The body as the seen test sees it (D9): a sphere about its chest, wide enough for its head and claws. */
const SEEN_LIFT = 1.1;
const SEEN_RADIUS = 1.25;
/** A gate charge's route counts as seen where a point of it this far (m) or more from the grille is seen (D8). */
const GATE_REVEAL = 3.5;
/** How far apart (m) a gate charge's route is sampled for the seen test. */
const GATE_SAMPLE = 1.5;
/** A knock's run ends this close to its approach point (m); the shoulder-charge covers the rest. */
const KNOCK_ARRIVE = 0.6;
/** The least time between two alert shrieks (s), however many noises it hears (D9). */
export const ALERT_SHRIEK_GAP = 3;
/** A throw's distraction roar follows its alert shriek by this much (s). */
export const THROW_ROAR_DELAY = 0.35;
/** Shoulder-charge speed into a rack (m/s): fast enough for a hard impact report. */
const KNOCK_RAM_SPEED = 5;

/** Stalker collision capsules: wide enough to keep its hunched torso & limbs from clipping racks or walls. */
const STALKER_BODY_CFG: MotorConfig = { radius: 0.72, height: 1.85, stepHeight: 0.15, snapDown: 0.25, gravity: 18, jumpSpeed: 0, jumpReach: 0 };
const STALKER_WAYPOINT_CFG: MotorConfig = { radius: 0.88, height: 1.85, stepHeight: 0.15, snapDown: 0.25, gravity: 18, jumpSpeed: 0, jumpReach: 0 };
const STALKER_LIMB_CFG: MotorConfig = { radius: 0.22, height: 1.6, stepHeight: 0.1, snapDown: 0.1, gravity: 18, jumpSpeed: 0, jumpReach: 0 };
/**
 * Every route is planned with the body's own radius (stalker-weight-and-clearance D2), so it never sets out through a gap
 * its 1.44 m body cannot pass: the per-frame push-out can only stop it, not route it.
 */
const NAV_RADIUS = STALKER_BODY_CFG.radius;

const flatDistance = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z);
const routeLength = (path: readonly P3[]) => path.reduce((d, p, i) => d + (i ? flatDistance(path[i - 1]!, p) : 0), 0);
const vector = (p: P3) => new Vector3(p.x, p.y, p.z);

/** Push a floor point out of nearby rack/wall colliders using `resolveHorizontal`. */
function pushClear(p: { x: number; y: number; z: number }, cfg: MotorConfig, colliders: ColliderQuery | undefined): void {
  if (!colliders) return;
  const s: MotorState = { x: p.x, y: p.y, z: p.z, vy: 0, grounded: true };
  if (resolveHorizontal(s, cfg, colliders)) {
    p.x = s.x;
    p.z = s.z;
  }
}

/** How far apart (m) a leg's body-fit checks are made, and the slack (m) they allow for a body resting against a face. */
const FIT_STEP = 0.25;
const FIT_SLACK = 0.02;
const FIT_CFG: MotorConfig = { ...STALKER_BODY_CFG, radius: STALKER_BODY_CFG.radius - FIT_SLACK };

/**
 * Can the body walk straight from `a` to `b` (D2)? The nav's own check casts three lines a radius apart, which misses a
 * box end beside the leg's end and a post between the lines, so the body's circle is also tried every `FIT_STEP` along
 * the leg (its start is where it already stands).
 */
function bodyFits(nav: Navigator, a: P3, b: P3, colliders?: ColliderQuery): boolean {
  if (!nav.direct(a, b, NAV_RADIUS)) return false;
  if (!colliders) return true;
  const len = flatDistance(a, b);
  const n = Math.max(1, Math.ceil(len / FIT_STEP));
  const s: MotorState = { x: 0, y: a.y, z: 0, vy: 0, grounded: true };
  for (let i = 1; i <= n; i++) {
    s.x = a.x + ((b.x - a.x) * i) / n;
    s.z = a.z + ((b.z - a.z) * i) / n;
    if (resolveHorizontal(s, FIT_CFG, colliders)) return false;
  }
  return true;
}

/** How far past the body's radius a corner detour stands off a box's corner (m), and how many detours deep it may go. */
const DETOUR_MARGIN = 0.14;
const DETOUR_DEPTH = 3;

/** The least distance over the floor from the segment a-b to a box (sampled every 10 cm). */
function segmentBoxDistance(a: P3, b: P3, box: Aabb): number {
  const n = Math.max(1, Math.ceil(flatDistance(a, b) / 0.1));
  let least = Infinity;
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    least = Math.min(least, Math.hypot(Math.max(box.min[0] - x, 0, x - box.max[0]), Math.max(box.min[2] - z, 0, z - box.max[2])));
  }
  return least;
}

/**
 * The legs from `a` to `b` the body fits along (each end point, `b` last): straight when it fits, else round the corner of
 * the nearest box in the way, stood off it diagonally by the radius and `DETOUR_MARGIN`, `depth` corners deep at most.
 * The navmesh string-pulls round corners at a man's width, so its legs cut a rack's corner by half the Stalker's body.
 */
function detour(nav: Navigator, a: Vector3, b: Vector3, colliders: ColliderQuery | undefined, depth = DETOUR_DEPTH): Vector3[] | null {
  if (bodyFits(nav, a, b, colliders)) return [b];
  if (!colliders || depth <= 0) return null;
  const r = NAV_RADIUS;
  const boxes = colliders.query(Math.min(a.x, b.x) - r, Math.min(a.z, b.z) - r, Math.max(a.x, b.x) + r, Math.max(a.z, b.z) + r, []);
  let block: Aabb | null = null;
  let nearest = r;
  for (const box of boxes) {
    if (box.max[1] <= a.y + STALKER_BODY_CFG.stepHeight || box.min[1] >= a.y + STALKER_BODY_CFG.height) continue;
    const d = segmentBoxDistance(a, b, box);
    if (d < nearest) {
      nearest = d;
      block = box;
    }
  }
  if (!block) return null;
  const off = r + DETOUR_MARGIN;
  const corners: Vector3[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const c = new Vector3((sx < 0 ? block.min[0] : block.max[0]) + sx * off, a.y, (sz < 0 ? block.min[2] : block.max[2]) + sz * off);
      const s: MotorState = { x: c.x, y: a.y, z: c.z, vy: 0, grounded: true };
      if (!resolveHorizontal(s, FIT_CFG, colliders)) corners.push(c);
    }
  }
  corners.sort((p, q) => flatDistance(a, p) + flatDistance(p, b) - (flatDistance(a, q) + flatDistance(q, b)));
  for (const c of corners) {
    const head = detour(nav, a, c, colliders, depth - 1);
    if (!head) continue;
    const tail = detour(nav, c, b, colliders, depth - 1);
    if (tail) return [...head, ...tail];
  }
  return null;
}

/**
 * Headroom probes (stalker-weight-and-clearance D3): the lowest underside of any solid over a disc of `HEADROOM_REACH` m
 * about a point (the body's shoulders) whose bottom is over `HEADROOM_FLOOR` m off the floor. Answers are cached on a
 * `HEADROOM_CELL` m grid while the root moves less than that from where the cache began.
 */
const HEADROOM_REACH = 0.45;
const HEADROOM_FLOOR = 0.3;
const HEADROOM_CELL = 0.25;

/** Searches the floor beside a shelf or hopper when an impact lands inside its footprint, biasing waypoints toward aisle centerlines. */
function approach(nav: Navigator, from: P3, target: P3, colliders?: ColliderQuery): Vector3[] | null {
  const start = vector(from);
  const goal = vector(target).setY(start.y);
  const tryPoint = (p: P3) => {
    const steps = nav.findPath(start, p, { radius: NAV_RADIUS });
    if (!steps?.length) return null;
    const path = [start];
    for (let i = 0; i < steps.length; i++) {
      const next = vector(steps[i]!).setY(start.y);
      // Bias intermediate corners away from rack faces toward aisle centerlines so the wide Stalker never clips.
      if (colliders && i < steps.length - 1) pushClear(next, STALKER_WAYPOINT_CFG, colliders);
      const prev = path[path.length - 1]!;
      if (flatDistance(prev, next) < 0.01) continue;
      // Round any corner the leg cuts; failing that, the un-nudged step (the nudge may have crossed a narrow opening).
      const legs = detour(nav, prev, next, colliders) ?? detour(nav, prev, vector(steps[i]!).setY(start.y), colliders);
      if (!legs) return null;
      path.push(...legs);
    }
    return path;
  };
  const direct = tryPoint(goal);
  if (direct) return direct;
  // Try the side facing the hunter first at each distance. Approaches stay on the hall deck.
  const bearing = Math.atan2(start.z - goal.z, start.x - goal.x);
  for (const reach of [0.85, 1.45, 2.35]) {
    for (let i = 0; i < 8; i++) {
      const angle = bearing + (i * Math.PI) / 4;
      const path = tryPoint({ x: goal.x + reach * Math.cos(angle), y: goal.y, z: goal.z + reach * Math.sin(angle) });
      if (path) return path;
    }
  }
  return null;
}

const loadModel = async (baseUrl: string) => (await import('../../../render/fx/stalker.ts')).loadStalker(baseUrl);

/** A hearing-only controller with per-frame `CollisionWorld` anti-clipping and enraged throw roars. */
export class FreightHunter {
  readonly ready: Promise<void>;
  private model: Stalker | null = null;
  private dead = false;
  private open = false;
  private dormant = false;
  private pending: { kind: FreightNoise; at: P3 } | null = null;
  private phase: HuntState = 'waiting';
  private timer = 0;
  /** Its own clock (s), for the shriek's gap. */
  private clock = 0;
  private lastShriek = -Infinity;
  /** A throw's roar still to come (s), or -1. */
  private roarIn = -1;
  private focus: FreightNoise | null = null;
  /** Where the noise it is searching came from. */
  private focusAt: Vector3 | null = null;
  /** True once the post-sweep search around `focusAt` has started (stalker-motion-and-kills D1). */
  private searching = false;
  private path: Vector3[] = [];
  private patrolToHome = false;
  private contactTime = 0;
  /** A kill held the body last frame (D8): when it lets go, the hunt starts again from a prowl. */
  private wasHeld = false;
  /** The scene is moving it by hand (design 16: the cabin reveal, the stair lunge): no hunt, no push-out, at any height. */
  private scripted = false;
  private killAdapter: StalkerAttacker | null = null;
  /** The charge into a rack under way (design 14), its stage, and the time it has left to land. */
  private knockOrder: KnockOrder | null = null;
  private knockStage: 'run' | 'ram' | 'recover' = 'run';
  private knockTimer = 0;
  private readonly impacts = new ImpactReporter();
  /**
   * The Stalker as a moving shadow caster (shadow-rich-rooms D4): cached shadow maps in its reach redraw as it moves, so
   * its shadow follows it (Cutscene 1 shows nothing of it but that shadow, ep02-freight-storage design 11).
   */
  private readonly caster = new ManualCaster((out) => {
    const root = this.model?.root;
    if (!root || !root.visible || !root.parent) return false;
    out.center.set(root.position.x, root.position.y + 1.2, root.position.z);
    out.radius = 1.9;
    return true;
  });
  private unregisterCaster: (() => void) | null = null;
  private readonly options: HunterOptions;
  /** Where a live reset could not put it while seen (D9): it goes there once neither end is seen. */
  private pendingPlace: { at: Vector3; open: boolean } | null = null;
  /** Its model came in (or woke) where the player sees it: hidden, holding still, until that place is unseen (D9). */
  private hiddenUntilUnseen = false;
  /** Put to rest the first frame it is out of sight, once done with the grille (`restOnceUnseen`). */
  private restPending = false;
  private readonly headroomCache = new Map<number, number>();
  private readonly headroomFrom = new Vector3(Infinity, 0, Infinity);

  constructor(options: HunterOptions, load = loadModel) {
    this.options = options;
    this.ready = load(options.baseUrl).then((model) => {
      if (!model) return;
      if (this.dead) { model.dispose(); return; }
      const pending = this.pending;
      const wasDormant = this.dormant;
      this.model = model;
      this.options.scene.add(model.root);
      this.unregisterCaster = shadowCasters.add(this.caster);
      model.onFootfall = (_side, kind, at) => options.onStep(at, kind);
      model.onCue = (cue, at) => options.onCue?.(cue, at);
      model.onSwing = (_arm, claw, dir) => options.onSwing?.(claw, dir);
      model.onBlow = (kind, at) => {
        if (kind === 'impact' || kind === 'flail') this.knockImpact(at);
      };
      if (options.colliders) model.gait.headroom = (x, z) => this.headroomAt(x, z);
      this.reset(this.open);
      if (wasDormant) this.setDormant(true);
      else {
        // It loaded after the first frame: never pop in where the player is looking (D9).
        this.hideWhileSeen();
        if (pending) this.hear(pending.kind, pending.at);
      }
    });
  }

  get state(): HuntState { return this.phase; }
  /** The route it last planned to run or prowl (tests: every leg of it fits its body). */
  get route(): readonly Readonly<P3>[] { return this.path; }
  /**
   * The Stalker as a kill's attacker (stalker-motion-and-kills D5, D8), or null until its model has loaded. A level
   * registers it with its NPC director (`registerAttacker('stalker', () => hunter.attacker)`); while a kill holds it, the
   * hunter gives no orders, and when the kill lets go it prowls on from where the kill left it.
   */
  get attacker(): StalkerAttacker | null {
    if (!this.model) return null;
    this.killAdapter ??= new StalkerAttacker(this.model);
    return this.killAdapter;
  }
  /** Its body is out in the hall (loaded, shown, not dormant): what can shove props. */
  get bodyOut(): boolean { return !!this.model && !this.dead && !this.dormant && this.model.root.visible; }
  /** It is crouched under low headroom (D3). */
  get crouching(): boolean { return this.model?.gait.crouching ?? false; }
  get position(): Readonly<P3> { return this.model?.root.position ?? (this.open ? this.options.grille : this.options.home); }
  get isActive(): boolean { return !this.dormant && !this.dead && this.phase !== 'waiting'; }

  /** Hide and silence the Stalker during Acts 1 & 2 (safe arrival & safe dark flashlight search). */
  setDormant(on: boolean): void {
    const was = this.dormant;
    this.dormant = on;
    this.restPending = false;
    if (on) this.scripted = false;
    if (this.model) this.model.root.visible = !on;
    if (on) this.hiddenUntilUnseen = false;
    // Woken where the player sees it: it comes out only once the place is unseen (D9).
    else if (was) this.hideWhileSeen();
    if (on) {
      this.knockOrder = null;
      this.pendingPlace = null;
      this.pending = null;
      this.path = [];
      this.phase = 'waiting';
      this.focus = null;
      this.contactTime = 0;
    }
  }

  /**
   * Put the Stalker on its mark for a scripted kill (ep02-freight-storage design 11, 13): visible, awake but giving no
   * orders (`waiting`) until the kill takes hold of it. When the kill lets go it prowls on, unless the scene puts it
   * back to sleep (`setDormant`).
   */
  stageForKill(at: P3, yaw: number): void {
    this.scripted = false;
    this.dormant = false;
    this.pendingPlace = null;
    this.hiddenUntilUnseen = false;
    this.pending = null;
    this.knockOrder = null;
    this.phase = 'waiting';
    this.focus = null;
    this.focusAt = null;
    this.searching = false;
    this.path = [];
    this.contactTime = 0;
    if (!this.model) return;
    this.model.root.visible = true;
    this.model.acts.stop();
    this.model.rig.setLookTarget(null);
    this.model.gait.placeAt(vector({ ...at, y: this.options.home.y }), yaw);
    this.model.update(0);
  }

  /**
   * Take it out of the hunt and put it where the scene wants it, at that height (design 16: on the cabin catwalk): visible,
   * standing, breathing, giving no orders and not pushed out of anything until `endScript`.
   */
  stageScripted(at: P3, yaw: number): void {
    this.stageForKill(at, yaw);
    this.scripted = true;
    if (!this.model) return;
    this.model.gait.placeAt(vector(at), yaw);
    this.model.update(0);
  }

  /** Hold its head on a point (it keeps breathing and cocking its head to listen), or let it go. */
  lookAt(point: P3 | null): void {
    if (!this.model) return;
    this.model.rig.setLookWeight(1);
    this.model.rig.setLookTarget(point ? vector(point) : null);
  }

  /** Snap its head to a sound. */
  snapTo(point: P3): void {
    this.model?.gait.snap(vector(point));
  }

  /** Move it along timed marks (s from now, at any height). */
  scriptMove(marks: ReadonlyArray<{ t: number; at: P3; yaw?: number }>): void {
    if (!this.model) return;
    const out: MoveMark[] = marks.map((m) => ({ t: m.t, pos: vector(m.at), ...(m.yaw !== undefined ? { yaw: m.yaw } : {}) }));
    this.model.gait.move(out);
  }

  /** Lunge at a point, claw first: the seconds to the blow (0 without a model). */
  scriptLunge(point: P3): number {
    return this.model ? this.model.gait.lunge(vector(point)) : 0;
  }

  /** True while a scripted move or lunge is still under way. */
  get scriptBusy(): boolean {
    return !!this.model && this.model.gait.active;
  }

  /** Hand it back to the hunt where it stands: it prowls on, and `knock` and `hear` work again. */
  endScript(): void {
    if (!this.scripted) return;
    this.scripted = false;
    this.model?.rig.setLookTarget(null);
  }

  /** Face the player closely during the guttural-roar catch cutscene. */
  stageCatch(at: P3, faceTarget: P3): void {
    this.dormant = false;
    this.pendingPlace = null;
    this.hiddenUntilUnseen = false;
    this.phase = 'caught';
    if (!this.model) return;
    const pAt = { ...at };
    pushClear(pAt, STALKER_BODY_CFG, this.options.colliders);
    this.model.root.visible = true;
    const yaw = Math.atan2(faceTarget.x - pAt.x, faceTarget.z - pAt.z);
    this.model.gait.placeAt(vector(pAt), yaw);
    this.model.gait.sweep(this.model.acts);
    this.model.update(0);
  }

  /** Clear height (m) over the floor at a point, for the gait's crouch (D3). */
  private headroomAt(x: number, z: number): number {
    const col = this.options.colliders;
    if (!col) return Infinity;
    const root = this.model?.root.position;
    if (root && flatDistance(root, this.headroomFrom) >= HEADROOM_CELL) {
      this.headroomCache.clear();
      this.headroomFrom.copy(root);
    }
    const ix = Math.round(x / HEADROOM_CELL);
    const iz = Math.round(z / HEADROOM_CELL);
    const key = ix * 100003 + iz;
    const known = this.headroomCache.get(key);
    if (known !== undefined) return known;
    const floor = this.options.home.y;
    const cx = ix * HEADROOM_CELL;
    const cz = iz * HEADROOM_CELL;
    let least = Infinity;
    for (const box of col.query(cx - HEADROOM_REACH, cz - HEADROOM_REACH, cx + HEADROOM_REACH, cz + HEADROOM_REACH, [])) {
      if (box.min[1] > floor + HEADROOM_FLOOR) least = Math.min(least, box.min[1] - floor);
    }
    this.headroomCache.set(key, least);
    return least;
  }

  /** Is its body seen by the player at a floor point (D9)? */
  private seenAt(p: P3): boolean {
    return this.options.seen?.({ x: p.x, y: this.options.home.y + SEEN_LIFT, z: p.z }, SEEN_RADIUS) ?? false;
  }

  /**
   * Could it be put at a floor point now without the player seeing it vanish or appear (D9): neither where it stands (when
   * shown) nor the point is seen? The scene asks before an instant move outside a cutscene.
   */
  canPlaceUnseen(at: P3): boolean {
    const shown = !!this.model && this.model.root.visible && !this.dormant;
    return !(shown && this.seenAt(this.position)) && !this.seenAt(at);
  }

  /** Shown where the player sees it: hide it, holding still, until the place is unseen (D9). */
  private hideWhileSeen(): void {
    const model = this.model;
    if (!model || this.dormant || !model.root.visible || !this.seenAt(model.root.position)) return;
    model.root.visible = false;
    this.hiddenUntilUnseen = true;
  }

  /**
   * Back to its place for a hall state. `live` false (a load or a checkpoint restore, under the load's cover): it is put
   * there at once, wherever the player looks. `live` true (anything else, D9): where its start or its place is seen, it
   * walks there instead, or, with no way there, waits until neither is seen and then is put there.
   */
  reset(openGrille = false, live = false): void {
    const model = this.model;
    const target = openGrille ? this.options.grille : this.options.home;
    if (live && model && model.root.visible && !this.dormant && !this.dead && (this.seenAt(this.position) || this.seenAt(target))) {
      this.resetState(openGrille);
      const spot = vector(target).setY(this.options.home.y);
      pushClear(spot, STALKER_BODY_CFG, this.options.colliders);
      const path = approach(this.options.nav(), vector(this.position).setY(this.options.home.y), spot, this.options.colliders);
      model.acts.stop();
      model.rig.setLookTarget(null);
      if (path && path.length > 1) {
        this.path = path;
        this.phase = 'prowl';
        this.timer = 1;
        model.gait.prowl(path);
      } else {
        model.gait.stop();
        this.pendingPlace = { at: spot, open: openGrille };
      }
      return;
    }
    this.resetState(openGrille);
    if (!model) return;
    const spot = { ...target };
    pushClear(spot, STALKER_BODY_CFG, this.options.colliders);
    this.hiddenUntilUnseen = false;
    model.root.visible = true;
    model.acts.stop();
    model.rig.setLookTarget(null);
    // Facing the hall's north wall: world +z, where the hall stands turned 180° in the station (ep02-research-wing D4).
    model.gait.placeAt(vector(spot), 0);
    model.update(0);
  }

  private resetState(openGrille: boolean): void {
    this.headroomCache.clear();
    this.pendingPlace = null;
    this.roarIn = -1;
    this.lastShriek = -Infinity;
    this.scripted = false;
    this.open = openGrille;
    this.knockOrder = null;
    this.dormant = false;
    this.restPending = false;
    this.pending = null;
    this.path = [];
    this.phase = openGrille ? 'search' : 'waiting';
    this.focus = openGrille ? 'grille' : null;
    this.focusAt = openGrille ? vector(this.options.grille) : null;
    this.searching = false;
    this.timer = openGrille ? 8 : 0;
    this.contactTime = 0;
    this.patrolToHome = false;
  }

  /** Wake a waiting Stalker into active hall prowl. */
  wakeToProwl(): void {
    if (this.dead || this.phase !== 'waiting') return;
    if (!this.model) {
      this.phase = 'prowl';
      this.timer = 0.2;
      return;
    }
    this.prowl();
  }

  hear(kind: FreightNoise, at: P3): boolean {
    if (this.dead || this.dormant || this.scripted || this.hiddenUntilUnseen || this.phase === 'caught' || this.phase === 'knock' || this.phase === 'gate_charge' || this.model?.busy) return false;
    const playerStep = kind === 'footstep' || kind === 'sprint';
    if (kind === 'footstep' && this.phase === 'waiting') return false;
    if (playerStep && (this.focus === 'throw' || this.focus === 'hopper' || this.focus === 'tote')) return false;
    if (flatDistance(this.position, at) > range[kind]) return false;
    if (!this.model) {
      if (!playerStep || !this.pending) this.pending = { kind, at: { ...at } };
      return true;
    }
    const movingAfterSteps = playerStep && (this.focus === 'footstep' || this.focus === 'sprint') && this.phase === 'investigate';
    const nav = this.options.nav();
    const from = vector(this.position).setY(this.options.home.y);
    const path = approach(nav, from, at, this.options.colliders);
    if (!path) return false;
    const length = path.reduce((d, p, i) => d + (i ? flatDistance(path[i - 1]!, p) : 0), 0);
    if (length > range[kind] * PERCEPTION.pathSlack && !nav.direct(from, { ...at, y: from.y }, 0)) return false;
    this.path = path;
    this.focus = kind;
    this.focusAt = vector(at);
    this.searching = false;
    if (kind === 'grille') this.open = true;
    // Thrown distractions piss it off into a loud echoing roar just after its shriek, before it charges.
    if (kind === 'throw') this.roarIn = THROW_ROAR_DELAY;
    if (movingAfterSteps) this.depart();
    else {
      this.phase = 'orient';
      if (this.clock - this.lastShriek >= ALERT_SHRIEK_GAP) {
        this.lastShriek = this.clock;
        this.options.onAlertShriek?.(this.position);
      }
      // Long enough for the slower coil to settle before it sets off (stalker-weight-and-clearance D4: about ×1.6).
      this.timer = kind === 'tote' ? 1.1 : kind === 'hopper' || kind === 'throw' ? 0.85 : 0.6;
      this.model.acts.stop();
      this.model.gait.coil(vector(at));
    }
    return true;
  }

  /**
   * Charge into an object (design 14). False, with `onMiss` and `then` called at once, when it cannot start: no model yet,
   * dormant, held by a kill, catching Jay, or no path to the approach point.
   */
  knock(order: KnockOrder): boolean {
    const model = this.model;
    const fail = (): false => {
      order.onMiss?.();
      order.then?.();
      return false;
    };
    if (!model || this.dead || this.dormant || model.busy || this.phase === 'caught') return fail();
    const from = vector(this.position).setY(this.options.home.y);
    const goal = { ...order.approach, y: this.options.home.y };
    const path = flatDistance(from, goal) <= KNOCK_ARRIVE ? [from] : this.knockPath(from, goal);
    if (!path) return fail();
    this.knockOrder = order;
    this.knockTimer = order.limit;
    this.focus = null;
    this.focusAt = vector(goal);
    this.searching = false;
    this.pending = null;
    this.phase = 'knock';
    model.acts.stop();
    model.rig.setLookTarget(null);
    if (path.length < 2) this.ram(model, order);
    else {
      this.knockStage = 'run';
      this.path = path;
      model.gait.charge(path);
    }
    return true;
  }

  /**
   * Put the Stalker to rest for good once it is out of sight (ep02-breach-hide-polish D6): after Josh's escape, when it
   * is done with the grille (no charge or knock under way) and the player does not see where it stands, it goes dormant,
   * hidden and silent, and stays so. Never while seen, so it never vanishes in view. A reset or a wake undoes the order.
   */
  restOnceUnseen(): void {
    if (!this.dormant && !this.dead) this.restPending = true;
  }

  /** True while it waits to be put to rest (`restOnceUnseen`). */
  get resting(): boolean {
    return this.restPending;
  }

  /**
   * Charge the closing grille (D8). False when it cannot: no model yet, dormant, held by a kill or a script, catching Jay,
   * or no way to the grille. A rack knock under way gives way to it (its `onMiss` and `then` run).
   */
  chargeGate(order: GateChargeOrder): boolean {
    const model = this.model;
    if (!model || this.dead || this.dormant || this.scripted || model.busy || this.phase === 'caught') return false;
    const y = this.options.home.y;
    const from = vector(this.position).setY(y);
    const goal = vector(order.approach).setY(y);
    const direct = flatDistance(from, goal) <= KNOCK_ARRIVE ? [from] : this.knockPath(from, goal);
    let path = direct;
    // Unwatched, it keeps out of sight along the darker flank and comes round into view at the grille.
    if (!this.seenAt(from) && order.flanks.length > 0) {
      let best: { path: Vector3[]; score: number } | null = null;
      for (const lane of order.flanks) {
        const pts = lane.map((p) => vector(p).setY(y));
        const corner = pts[pts.length - 1];
        if (!corner || this.seenAt(corner)) continue;
        const dark = (this.options.lightAt?.(corner) ?? 0) * 10;
        for (let i = 0; i < pts.length; i++) {
          const route = this.laneRoute(from, pts.slice(i), goal);
          if (!route) continue;
          const score = this.exposure(route, goal) * 100 + dark + routeLength(route) * 0.01;
          if (!best || score < best.score) best = { path: route, score };
        }
      }
      if (best) path = best.path;
    }
    if (!path) return false;
    if (this.knockOrder) this.endKnock(true);
    this.knockOrder = {
      approach: goal,
      face: order.face,
      limit: order.limit,
      onHit: (at) => order.onSlam(at),
      ...(order.then ? { then: order.then } : {}),
    };
    this.knockTimer = order.limit;
    this.focus = null;
    this.focusAt = goal.clone();
    this.searching = false;
    this.pending = null;
    this.pendingPlace = null;
    this.roarIn = -1;
    this.phase = 'gate_charge';
    model.acts.stop();
    model.rig.setLookTarget(null);
    if (path.length < 2) this.ram(model, this.knockOrder);
    else {
      this.knockStage = 'run';
      this.path = path;
      model.gait.charge(path);
    }
    return true;
  }

  /** The run from `from` through each of `via` in turn to `goal`, every leg fitting its body, or null. */
  private laneRoute(from: Vector3, via: readonly Vector3[], goal: Vector3): Vector3[] | null {
    const route = [from];
    for (const p of [...via, goal]) {
      const end = route[route.length - 1]!;
      if (flatDistance(end, p) <= KNOCK_ARRIVE) continue;
      // Straight along the lane when its body fits: the navmesh is built once, so it may still route round a lane a
      // knocked cage or a fallen rack has since opened or shut.
      if (bodyFits(this.options.nav(), end, p, this.options.colliders)) {
        route.push(p);
        continue;
      }
      const leg = this.knockPath(end, p);
      if (!leg) return null;
      route.push(...leg.slice(1));
    }
    return route;
  }

  /** How many points of a route, short of the last `GATE_REVEAL` m to `goal`, the player sees (D8). */
  private exposure(route: readonly Vector3[], goal: P3): number {
    if (!this.options.seen) return 0;
    let seen = 0;
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1]!;
      const b = route[i]!;
      const n = Math.max(1, Math.ceil(flatDistance(a, b) / GATE_SAMPLE));
      for (let k = 0; k < n; k++) {
        const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y, z: a.z + ((b.z - a.z) * k) / n };
        if (flatDistance(p, goal) >= GATE_REVEAL && this.seenAt(p)) seen++;
      }
    }
    return seen;
  }

  /**
   * The run to a knock's approach point: the cleared route `approach` gives when it can, else the nav graph's own steps
   * when every leg of them fits the body (D2). Neither: no run, and the object stays put.
   */
  private knockPath(from: Vector3, goal: P3): Vector3[] | null {
    const nav = this.options.nav();
    const cleared = approach(nav, from, goal, this.options.colliders);
    if (cleared) return cleared;
    const steps = nav.findPath(from, vector(goal), { radius: NAV_RADIUS });
    if (!steps?.length) return null;
    const path = [from, ...steps.map((p) => vector(p).setY(from.y))];
    for (let i = 1; i < path.length; i++) if (!bodyFits(nav, path[i - 1]!, path[i]!, this.options.colliders)) return null;
    return path;
  }

  private ram(model: Stalker, order: KnockOrder): void {
    this.knockStage = 'ram';
    if (order.style === 'flail') model.gait.flail(vector(order.face));
    else model.gait.shoulderCharge(vector(order.face), { speed: KNOCK_RAM_SPEED });
  }

  /** The shoulder or the claw landed: the object goes over now, the Stalker recovers, then the hunt resumes (`then`). */
  private knockImpact(at: Vector3): void {
    const order = this.knockOrder;
    if (!order || this.knockStage !== 'ram') return;
    this.knockStage = 'recover';
    order.onHit({ x: at.x, y: at.y, z: at.z });
  }

  /** Leave the knock (hit, missed or cut short) into a short search where it stands, then run `then`. */
  private endKnock(missed: boolean): void {
    const order = this.knockOrder;
    this.knockOrder = null;
    if (!order) return;
    if (missed) order.onMiss?.();
    this.phase = 'search';
    this.searching = false;
    this.timer = 2.5;
    this.focusAt = vector(this.position);
    if (this.model && missed) this.model.gait.stop();
    order.then?.();
  }

  private depart(): void {
    if (!this.model) return;
    if (this.path.length < 2) { this.search(); return; }
    this.path[0] = vector(this.position).setY(this.options.home.y);
    this.phase = 'investigate';
    this.model.rig.setLookTarget(null);
    const length = this.path.reduce((d, p, i) => d + (i ? flatDistance(this.path[i - 1]!, p) : 0), 0);
    if (length > CHARGE_MIN_PATH) this.model.gait.charge(this.path);
    else this.model.gait.bound(this.path);
  }

  /** Sweep where it arrived; `update` then searches around the noise for the rest of the search time. */
  private search(): void {
    this.phase = 'search';
    this.searching = false;
    this.timer = this.focus === 'throw' || this.focus === 'hopper' ? 10 : 6;
    // No rearing up under a low deck: crouched, it goes straight to its sniff-search (D3).
    if (!this.model!.gait.crouching) this.model!.gait.sweep(this.model!.acts);
  }

  /** After the sweep: sniff-search around the noise point (only along legs the hall lets it walk), then a living stand. */
  private searchAround(model: Stalker): void {
    this.searching = true;
    const center = this.focusAt ?? vector(this.position);
    const nav = this.options.nav();
    const colliders = this.options.colliders;
    const y = this.options.home.y;
    model.gait.search(center.clone().setY(y), SEARCH_RADIUS, this.timer, {
      canReach: (from, to) => bodyFits(nav, { x: from.x, y, z: from.z }, { x: to.x, y, z: to.z }, colliders),
    });
  }

  private prowl(): void {
    this.focus = null;
    this.phase = 'prowl';
    const next = this.patrolToHome ? (this.open ? this.options.grille : this.options.home) : this.options.patrol;
    this.patrolToHome = !this.patrolToHome;
    const path = approach(this.options.nav(), vector(this.position).setY(this.options.home.y), next, this.options.colliders);
    if (path && path.length > 1) {
      this.path = path;
      this.model!.gait.prowl(path);
    }
    this.timer = 1;
  }

  /**
   * Enforce horizontal capsule collision & IK limb clamping against solid racks/walls every frame, reporting a hard hit
   * (a push of over 5 cm at over 2 m/s) through `onImpact`.
   */
  private resolveRackCollision(model: Stalker): void {
    const col = this.options.colliders;
    if (!col) return;
    const pos = model.root.position;
    const beforeX = pos.x;
    const beforeZ = pos.z;
    const state: MotorState = { x: beforeX, y: this.options.home.y, z: beforeZ, vy: 0, grounded: true };
    const pushed = resolveHorizontal(state, STALKER_BODY_CFG, col);
    const dx = pushed ? state.x - beforeX : 0;
    const dz = pushed ? state.z - beforeZ : 0;
    if (pushed && this.options.onImpact) {
      const at = { x: beforeX, y: this.options.home.y, z: beforeZ };
      const hit = this.impacts.check(at, dx, dz, model.gait.speed, STALKER_BODY_CFG.radius, STALKER_BODY_CFG.height, col);
      if (hit) this.options.onImpact(hit);
    }
    model.gait.nudgeWorld(dx, dz, (pt) => {
      const ls: MotorState = { x: pt.x, y: this.options.home.y, z: pt.z, vy: 0, grounded: true };
      if (resolveHorizontal(ls, STALKER_LIMB_CFG, col)) {
        pt.x = ls.x;
        pt.z = ls.z;
      }
    });
  }

  /** Pass null while the player is in the entrance shelter, downed, on the mezzanine or absent. */
  update(dt: number, playerFeet: P3 | null): void {
    const model = this.model;
    if (!model || this.dead || this.dormant || dt <= 0) return;
    this.clock += dt;
    // Done with the grille and out of sight: to rest, for the rest of the act (ep02-breach-hide-polish D6).
    if (this.restPending && this.phase !== 'gate_charge' && this.phase !== 'knock' && !this.seenAt(model.root.position)) {
      this.setDormant(true);
      return;
    }
    // Held out of sight until its place is unseen (D9): then it is shown where it stands, and the hunt goes on.
    if (this.hiddenUntilUnseen) {
      if (this.seenAt(model.root.position)) return;
      this.hiddenUntilUnseen = false;
      model.root.visible = true;
    }
    // A live reset it could not walk: put there the moment neither end is seen (D9).
    const place = this.pendingPlace;
    if (place && !this.seenAt(model.root.position) && !this.seenAt(place.at)) {
      this.pendingPlace = null;
      model.gait.placeAt(place.at, 0);
    }
    if (this.roarIn >= 0 && (this.roarIn -= dt) < 0) {
      this.roarIn = -1;
      this.options.onDistractRoar?.(this.position);
    }
    this.impacts.advance(dt);
    model.update(dt);
    // Its limbs move every frame it is out (even standing, it breathes and sways), so its shadow redraws with it.
    if (model.root.visible) this.caster.bump();
    if (this.scripted) {
      this.contactTime = 0;
      return;
    }
    // A kill owns the body (D8): it is still updated, but the hunt (and the push-out, which would fight its marks) waits.
    if (model.busy) {
      this.wasHeld = true;
      this.contactTime = 0;
      return;
    }
    if (this.wasHeld) {
      this.wasHeld = false;
      this.phase = 'prowl';
      this.focus = null;
      this.focusAt = null;
      this.searching = false;
      this.path = [];
      this.timer = 1.5;
    }
    this.resolveRackCollision(model);
    if (this.phase === 'waiting' || this.phase === 'caught') return;
    this.timer -= dt;
    if ((this.phase === 'knock' || this.phase === 'gate_charge') && this.knockOrder) {
      const order = this.knockOrder;
      this.knockTimer -= dt;
      const near = flatDistance(this.position, order.approach);
      if (this.knockStage === 'run' && near <= KNOCK_ARRIVE) this.ram(model, order);
      // The run stopped short (blocked): no straight ram from out of place, so the object stays put.
      else if (this.knockStage === 'run' && !model.gait.active) {
        if (near <= KNOCK_ARRIVE * 3) this.ram(model, order);
        else this.endKnock(true);
      }
      else if (this.knockStage === 'recover' && !model.gait.active) this.endKnock(false);
      else if (this.knockStage !== 'recover' && this.knockTimer <= 0) this.endKnock(true);
      else if (this.knockStage === 'ram' && !model.gait.active) this.endKnock(true);
    } else if (this.phase === 'orient' && this.timer <= 0) this.depart();
    else if (this.phase === 'investigate' && !model.gait.active) this.search();
    else if (this.phase === 'search' && !this.searching && !model.gait.active && this.timer > SEARCH_MIN_TIME) this.searchAround(model);
    // A sniff-search gives way to the prowl on time; anything else finishes first.
    else if ((this.phase === 'search' || this.phase === 'prowl') && this.timer <= 0 && (!model.gait.active || model.gait.mode === 'search')) this.prowl();

    const contact = playerFeet && Math.abs(playerFeet.y - this.options.home.y) < 1.2 &&
      flatDistance(this.position, playerFeet) < 1.05 && this.options.nav().direct(this.position, playerFeet, 0);
    this.contactTime = contact ? this.contactTime + dt : 0;
    if (this.contactTime >= 0.4) {
      this.phase = 'caught';
      model.gait.sweep(model.acts);
      this.options.onCatch();
    }
  }

  dispose(): void {
    this.dead = true;
    this.unregisterCaster?.();
    this.unregisterCaster = null;
    this.killAdapter = null;
    this.pending = null;
    this.model?.dispose();
    this.model = null;
  }
}
