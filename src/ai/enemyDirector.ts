import * as THREE from 'three';
import type { Humanoid, HumanoidContext, HumanoidSpec, BodyHit } from '../actors/humanoid.ts';
import { DEFAULT_PROFILE, HERO_PROFILE, type HitResult } from '../actors/damage.ts';
import { OUTFITS, type Outfit } from '../actors/bodyGeometry.ts';
import { floorBelow, type ColliderQuery } from '../actors/motor.ts';
import { separate, type SepBody } from '../actors/separation.ts';
import { SLAM, slamFalloff } from '../actors/slam.ts';
import type { EventBus } from '../core/events.ts';
import { Rng } from '../core/rng.ts';
import { Enemy, type AttackKind, type EnemyHost, type EnemyState, type EnemyTarget } from './enemy.ts';
import type { HuntCue } from './hunt.ts';
import type { EnemyTable, EnemyVariantId } from './enemyData.ts';
import { segmentHit, type Navigator, type P3 } from './nav.ts';
import { hears, inPlayerView, PERCEPTION, type NoiseKind, type SenseSource } from './perception.ts';
import { Spawner, type SpawnPointData, type SpawnRequest } from './spawner.ts';
import { fireShot, WEAPON_HITS, type ShotReport } from '../actors/shots.ts';
import { castSpec } from '../actors/castLooks.ts';
import { stainBody, type BloodAmount } from '../actors/bodyBlood.ts';
import type { SeverableRegion } from '../actors/skeleton.ts';

/**
 * Runs every enemy (ADR-0007): spawning and limits, perception events (noise, alert sharing),
 * separation (ADR-0018), grabs, hero slams and the events sequences and other systems listen to.
 *
 * For the squad (ADR-0011): `list` holds every enemy (`position`, `alive`, `grabbing`, `target`,
 * `body`), `grabber` is the one holding the player, `raycast` / `applyHit` let a teammate shoot one,
 * and `addTarget` makes a squadmate something enemies hunt. `enemy:attack` reports hits on anyone.
 */

declare module '../core/events.ts' {
  interface EventMap {
    'enemy:spawned': { id: string; variant: EnemyVariantId; group: string | null; x: number; y: number; z: number };
    'enemy:alerted': { id: string; target: string | null; source: SenseSource; x: number; y: number; z: number };
    'enemy:died': { id: string; variant: EnemyVariantId; group: string | null; x: number; y: number; z: number; by: string | null };
    /** An enemy hurt a target (`target` is a target id: 'player', 'engineer', 'medic'). Raw damage. */
    'enemy:attack': { id: string; target: string; kind: AttackKind; amount: number };
    'enemy:grab': { id: string; target: string };
    'enemy:grabReleased': { id: string; reason: 'escaped' | 'shot' | 'died' | 'cleared' };
    /** A crawler or dragger took hold of a squadmate's leg, and let go (squad-hit-reactions D6). */
    'enemy:latch': { id: string; target: string };
    'enemy:latchReleased': { id: string; reason: 'escaped' | 'shot' | 'died' | 'cleared' };
    'enemy:slam': { id: string; x: number; y: number; z: number };
    /** A dropping enemy hit the floor after falling `height` m (enemy-encounters). */
    'enemy:landed': { id: string; x: number; y: number; z: number; height: number };
    /** A hunter started a burst or coiled to lunge, where it is (blade-creature-aggression D8: its shrieks). */
    'enemy:hunt': { id: string; phase: HuntCue; x: number; y: number; z: number };
    /** A weapon hit an enemy (`by`: 'player' or a squad id). */
    'enemy:shotResolved': { id: string };
    'enemy:hit': { id: string; region: string; amount: number; severed: string | null; killed: boolean; weakSpot: boolean; by: string };
    /** Every enemy a spawn group produced is dead (sequences `waitFor` it; also `group:cleared:<group>`). */
    'group:cleared': { group: string };
    /** A spawn-group enemy that could not walk to any target was removed and counted dead (enemy-encounters spec). */
    'enemy:culled': { id: string; group: string | null };
  }
}

/**
 * Removing group enemies that can't reach anyone (enemy-encounters spec), so a scripted fight always ends.
 * Checked every `every` s; removed after `outOfView` s unreachable while Jay can't see it, or `always` s regardless.
 */
export const UNREACHABLE = { every: 1, outOfView: 10, always: 30, nodeAcross: 1.0, nodeDy: 0.6 } as const;

export interface EnemyDirectorDeps {
  ctx: HumanoidContext;
  nav: Navigator;
  colliders: ColliderQuery;
  events: EventBus;
  table: EnemyTable;
  /** ADR-0008 multipliers, read at spawn (HP) and per lurch. */
  difficulty: () => { enemyHp: number; enemyLurchInterval: number };
  seed?: string;
  /** Other bodies enemies must not walk through (squadmates): immovable for enemies. */
  obstacles?: () => Iterable<{ x: number; z: number; r: number }>;
}

/** Corpses kept before the oldest is removed (ADR-0007: 16). */
export const MAX_CORPSES = 16;
const PLAYER_RADIUS = 0.35;
/** Hero tier body (data/body-models.json): the necromorph slasher. If it fails to load the sculpted procedural hero is used. */
const HERO_MODEL = 'necromorph';

const tmpV = new THREE.Vector3();
const tmpW = new THREE.Vector3();

export class EnemyDirector implements EnemyHost {
  readonly group = new THREE.Group();
  readonly list: Enemy[] = [];
  readonly targets: EnemyTarget[] = [];
  readonly nav: Navigator;
  readonly colliders: ColliderQuery;
  readonly rng: Rng;
  navEpoch = 0;
  /** Who holds each target (grab or leg latch), by target id (squad-hit-reactions D4): one per target. */
  private readonly holders = new Map<string, Enemy>();
  /** The enemy holding the player (one at a time); kept for every caller that only cares about Jay. */
  get grabber(): Enemy | null {
    return this.holders.get('player') ?? null;
  }
  set grabber(e: Enemy | null) {
    this.setHolder('player', e);
  }
  holderOf(targetId: string): Enemy | null {
    return this.holders.get(targetId) ?? null;
  }
  setHolder(targetId: string, e: Enemy | null): void {
    if (e) this.holders.set(targetId, e);
    else this.holders.delete(targetId);
  }
  squadGrabbed(): boolean {
    for (const [id, e] of this.holders) if (id !== 'player' && e.state === 'grab') return true;
    return false;
  }
  /** Separation offsets of the bodies this step (a floor body's circle sits at its head end, D13). */
  private readonly sepOff: THREE.Vector3[] = [];
  /** Debug: stop thinking and moving (bodies still animate). */
  frozen = false;
  /** Debug: enemies ignore the player (sight, sound and wake checks). */
  ignorePlayer = false;
  spawner: Spawner;
  private readonly d: EnemyDirectorDeps;
  private counter = 0;
  private combatStarted = false;
  private readonly sep: SepBody[] = [];
  private readonly sepOwner: Array<Enemy | null> = [];
  private readonly offs: Array<() => void> = [];
  private readonly allTargets: EnemyTarget[] = [];

  constructor(deps: EnemyDirectorDeps) {
    this.d = deps;
    this.nav = deps.nav;
    this.colliders = deps.colliders;
    this.rng = new Rng(deps.seed ?? 'enemies');
    this.group.name = 'enemies';
    this.spawner = new Spawner([]);
    // Doors change the graph: everyone repaths (ADR-0007).
    this.offs.push(deps.events.on('door:state' as never, (() => this.navEpoch++) as never));
  }

  get lurchScale(): number {
    return this.d.difficulty().enemyLurchInterval;
  }

  get aliveCount(): number {
    let n = 0;
    for (const e of this.list) if (e.alive) n++;
    return n;
  }

  /** True once any enemy has engaged a target this session. */
  get inCombat(): boolean {
    return this.list.some((e) => e.engaged);
  }

  // ---------------------------------------------------------------- setup

  addTarget(t: EnemyTarget): () => void {
    this.allTargets.push(t);
    this.syncTargets();
    return () => {
      const i = this.allTargets.indexOf(t);
      if (i >= 0) this.allTargets.splice(i, 1);
      this.syncTargets();
    };
  }

  /** Level spawn points (ADR-0003 `rooms[].spawns`). Points with `on` trigger when that event fires. */
  setSpawns(points: readonly SpawnPointData[]): void {
    for (const off of this.offs.splice(1)) off();
    this.spawner = new Spawner(points);
    for (const t of this.spawner.triggers()) {
      this.offs.push(this.d.events.on(t.event as never, (() => this.spawner.triggerPoint(t.point.id)) as never));
    }
  }

  /** New game or checkpoint restart: remove everyone and queue the level-start spawns again. */
  reset(clearedGroups: ReadonlySet<string> = new Set()): void {
    this.clear();
    this.groupFrom.clear();
    this.combatStarted = false;
    this.spawner.reset(clearedGroups);
  }

  /** Remove every enemy and anything queued (back to the title). */
  clear(): void {
    for (const e of this.holders.values()) {
      if (e.state === 'grab') e.target?.releaseGrab?.();
      if (e.state === 'latch') e.target?.releaseLatch?.('cleared');
    }
    this.holders.clear();
    for (const e of this.list) e.dispose();
    this.list.length = 0;
    this.spawner.clear();
  }

  /**
   * Sequence action `spawnGroup` (ADR-0009). False if unknown or already triggered. `from`: the group's enemies start
   * there instead of at their points (an NPC released as an enemy, e.g. the creature behind the Lab B glass). With `hold`
   * they come up standing, whatever their points say, and are held there turned to it (`holdGroup`).
   */
  spawnGroup(group: string, from?: { pos: P3; yaw?: number | undefined; hold?: P3 | undefined }): boolean {
    const ok = this.spawner.trigger(group);
    if (ok && from) this.groupFrom.set(group, from);
    return ok;
  }

  /** Is this a spawn group of the level, triggered or not? */
  hasGroup(group: string): boolean {
    return this.spawner.groupIds().includes(group);
  }

  /** Has this group been cleared (every enemy it spawned dead)? */
  groupCleared(group: string): boolean {
    return this.spawner.isCleared(group);
  }

  /** Wake `e` to the player's position, as a door spawn's: the usual alert sound, then the chase. */
  private alertToPlayer(e: Enemy): void {
    const p = this.targets.find((t) => t.kind === 'player');
    if (p) e.sense(p.feet(tmpV), 'sound', p.id, this);
  }

  /**
   * Sequence action `alertGroup` (enemy-encounters, "A scene can alert a spawn group at once"): every living member of the
   * group turns on the player, as a spawn point's `alert` does. Members already hunting carry on; dead ones and a group
   * with no members are left alone. False for an unknown group.
   */
  alertGroup(group: string): boolean {
    if (!this.hasGroup(group)) return false;
    for (const e of this.list) {
      if (e.group === group && e.state !== 'dead') this.alertToPlayer(e);
    }
    return true;
  }

  /**
   * A set piece's hold on a spawn group (ep03-left-outside D8 revised: the risen standing in the dark). With `face`, each
   * living member stands where it is, turned to `face`, hunting and striking nobody (`Enemy.setErrand`); with null a hold
   * ends and they hunt the player at once, rushing in at `charge` m/s first (`Enemy.chargeOnSpawn`). False for an unknown group.
   */
  holdGroup(group: string, face: P3 | null, charge = 0): boolean {
    if (!this.hasGroup(group)) return false;
    for (const e of this.list) {
      if (e.group !== group || !e.alive) continue;
      if (face) {
        e.setErrand({ goal: e.errand?.goal ?? e.position.clone(), speed: 1, face: { x: face.x, y: face.y, z: face.z } });
        e.still = true;
      } else if (e.still) {
        e.still = false;
        e.setErrand(null);
        if (charge > 0) e.chargeOnSpawn(charge);
        this.alertToPlayer(e);
      }
    }
    return true;
  }

  /** Sequence action `despawnGroup`: drop queued spawns and remove the group's enemies at once. */
  despawnGroup(group: string): boolean {
    if (!this.hasGroup(group)) return false;
    this.spawner.cancel(group);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]!;
      if (e.group !== group) continue;
      if (e.holding !== null) {
        const t = e.target;
        if (e.state === 'grab') t?.releaseGrab?.();
        if (e.state === 'latch') t?.releaseLatch?.('cleared');
        if (t) this.setHolder(t.id, null);
        if (e.state === 'grab') this.onGrabEnd(e, 'cleared');
        else this.onLatchEnd(e, 'cleared');
      } else if (this.grabber === e) this.onGrabEnd(e, 'cleared');
      e.dispose();
      this.list.splice(i, 1);
    }
    return true;
  }

  /** Take one enemy out of the scene (a set piece's, ep04-priya-arm-fight D4), freeing whoever it holds. False if it is not here. */
  despawn(e: Enemy): boolean {
    const i = this.list.indexOf(e);
    if (i < 0) return false;
    if (e.holding !== null) {
      const t = e.target;
      if (e.state === 'grab') t?.releaseGrab?.();
      if (e.state === 'latch') t?.releaseLatch?.('cleared');
      if (t) this.setHolder(t.id, null);
      if (e.state === 'grab') this.onGrabEnd(e, 'cleared');
      else this.onLatchEnd(e, 'cleared');
    } else if (this.grabber === e) this.onGrabEnd(e, 'cleared');
    e.dispose();
    this.list.splice(i, 1);
    return true;
  }

  /** Spawn one enemy now (debug, scripts). Feet position. */
  spawn(variant: EnemyVariantId, pos: P3, yaw = 0, opts: { group?: string | null; outfit?: string; infection?: number; start?: 'stand' | 'playDead' | 'emerge' | 'drop' | 'rise'; pose?: string; rise?: string; id?: string; model?: string | null; look?: string; hp?: number; blood?: BloodAmount; whiteEyes?: boolean; fatalHeadshot?: boolean; missingLimbs?: readonly SeverableRegion[]; alert?: boolean; charge?: number; attack?: Partial<EnemyTable[EnemyVariantId]['attack']> } = {}): Enemy {
    const table = this.d.table;
    const base = table[variant];
    const tuning = opts.attack ? { ...base, attack: { ...base.attack, ...opts.attack } } : base;
    const id = opts.id ?? `${variant}-${++this.counter}`;
    const rng = this.rng.fork(id);
    const hero = variant === 'hero';
    const outfit: Outfit = (OUTFITS as readonly string[]).includes(opts.outfit ?? '') ? (opts.outfit as Outfit) : hero ? 'lab' : rng.pick(['crew', 'lab', 'security', 'medic', 'engineer'] as const);
    const spec: HumanoidSpec = {
      seed: id,
      outfit,
      role: 'enemy',
      infection: opts.infection ?? (hero ? 2 : rng.range(1.2, 3)),
      // A spawn point's `hp` stands in for the variant's base health (enemy-encounters); difficulty still scales it.
      baseHp: (opts.hp ?? tuning.baseHp) * this.d.difficulty().enemyHp,
      ...(hero ? { hero: true, height: 2.15, build: 1.25, pose: 'hulk' } : {}),
    };
    // A variant's own body profile (the R06 hunter's toughness, blade-creature-aggression D10); others keep the default.
    const body = tuning.body;
    if (body) spec.damageProfile = { weakSpotTaken: 1, poise: body.poise, ...(body.taken ? { taken: body.taken } : {}), ...(body.partHp ? { partHp: body.partHp } : {}) };
    if (opts.fatalHeadshot) spec.damageProfile = { ...(spec.damageProfile ?? (hero ? HERO_PROFILE : DEFAULT_PROFILE)), fatalHeadshot: true };
    // Imported bodies for the crowd only (ADR-0026). Own rng fork, so procedural spawns stay as they were.
    const model = opts.model !== undefined ? opts.model : hero ? (this.d.ctx.bodyModels?.get(HERO_MODEL) ? HERO_MODEL : null) : (this.d.ctx.bodyModels?.pick(variant, rng.fork('model')) ?? null);
    if (model) spec.model = model;
    if (opts.look !== undefined) {
      // A cast look: that character's body (seed, model, height, build, outfit), e.g. the creature out of Voss.
      const look = castSpec(opts.look, id);
      Object.assign(spec, look, { role: 'enemy', baseHp: spec.baseHp, infection: opts.infection ?? 0, ...(opts.model ? { model: opts.model } : {}) });
    }
    const start = opts.start ?? (variant === 'playDead' ? 'playDead' : 'stand');
    if (start === 'emerge') {
      // Out of a vent or through the ceiling: come out on the floor below the point, never on a slab above it
      // (a point just under a ceiling is within step height of the slab's top).
      const floor = floorBelow({ x: pos.x, y: pos.y, z: pos.z, vy: 0, grounded: true }, this.d.colliders);
      if (Number.isFinite(floor)) pos = { x: pos.x, y: floor, z: pos.z };
    }
    // A drop starts at the point itself and falls to the same floor an emerge would come out on.
    let dropTo: number | undefined;
    if (start === 'drop') {
      const floor = floorBelow({ x: pos.x, y: pos.y, z: pos.z, vy: 0, grounded: true }, this.d.colliders);
      dropTo = Number.isFinite(floor) ? floor : pos.y;
    }
    const e = new Enemy({ id, variant, tuning, group: opts.group ?? null, pos, yaw, spec, start, ...(dropTo !== undefined ? { dropTo } : {}), ...(opts.pose !== undefined ? { pose: opts.pose } : {}), ...(opts.rise !== undefined ? { rise: opts.rise } : {}) }, this.d.ctx, rng, (this.list.length * 0.037) % 0.2);
    this.list.push(e);
    this.group.add(e.body.group);
    // A risen crewman's dressing (enemy-encounters): limbs it came without, its blood, dead white eyes; its opening charge.
    if (opts.missingLimbs?.length) e.body.preSever(opts.missingLimbs);
    if (opts.blood) stainBody(e.body, id, opts.blood);
    if (opts.whiteEyes) e.body.setWhiteEyes(true);
    if (opts.charge) e.chargeOnSpawn(opts.charge);
    // Already hunting: as a door spawn, it hears the player at once (the usual groan, then the chase).
    if (opts.alert && e.state === 'dormant') this.alertToPlayer(e);
    if (start === 'emerge' || start === 'drop' || start === 'rise') {
      // Out of a vent or through the ceiling: it comes out already hunting the player.
      const p = this.targets.find((t) => t.kind === 'player');
      if (p) {
        p.feet(tmpV);
        e.memory.sense(tmpV, 'sound', p.id);
        e.target = p;
      }
    }
    this.d.events.emit('enemy:spawned', { id, variant, group: e.group, x: pos.x, y: pos.y, z: pos.z });
    return e;
  }

  // ---------------------------------------------------------------- per step

  update(dt: number, cameraPos: THREE.Vector3 | null): void {
    this.syncTargets();
    this.spawner.update(dt, this.aliveCount, (r) => this.spawnFrom(r));
    if (this.frozen) {
      for (const e of this.list) e.body.update(dt, cameraPos);
      return;
    }
    for (const e of this.list) e.step(dt, this);
    // Separation after steering, before level collision (ADR-0018).
    const sep = this.sep;
    const owner = this.sepOwner;
    this.sepN = 0;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i]!;
      const fp = e.body.footprint;
      const off = (this.sepOff[i] ??= new THREE.Vector3());
      e.sepOffset(off);
      this.put(e.planned.x + off.x, e.planned.z + off.z, fp.r, e.mobile ? fp.mass : Infinity, e.mobile ? e : null);
    }
    for (const t of this.targets) {
      if (t.kind !== 'player' || !t.alive()) continue;
      t.feet(tmpV);
      this.put(tmpV.x, tmpV.z, PLAYER_RADIUS, Infinity, null);
    }
    if (this.d.obstacles) for (const o of this.d.obstacles()) this.put(o.x, o.z, o.r, Infinity, null);
    const n = this.sepN;
    sep.length = n;
    owner.length = n;
    if (n > 1) separate(sep);
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i]!;
      const b = sep[i]!;
      const off = this.sepOff[i]!;
      e.commit(dt, b.x - off.x, b.z - off.z, cameraPos, this);
    }
    this.fadeCorpses();
    this.reachCheckT -= dt;
    if (this.reachCheckT <= 0) {
      this.reachCheckT += UNREACHABLE.every;
      this.cullUnreachable(UNREACHABLE.every);
    }
  }

  private reachCheckT: number = UNREACHABLE.every;
  /** Seconds each spawn-group enemy has been unable to walk to any target. */
  private readonly unreachableT = new Map<Enemy, number>();
  /** Groups released from somewhere else than their points (`spawnGroup ... from`). */
  private readonly groupFrom = new Map<string, { pos: P3; yaw?: number | undefined; hold?: P3 | undefined }>();

  /** Can this enemy walk to any living target? Its feet must be on the walkable floor (not on a slab above it). */
  private reachable(e: Enemy): boolean {
    const me = e.motor;
    const onFloor = this.d.nav.nodes.some((n) => Math.abs(n.y - me.y) <= UNREACHABLE.nodeDy && Math.abs(n.x - me.x) <= UNREACHABLE.nodeAcross && Math.abs(n.z - me.z) <= UNREACHABLE.nodeAcross);
    if (!onFloor) return false;
    for (const t of this.targets) {
      if (!t.alive()) continue;
      t.feet(tmpV);
      if (this.d.nav.findPath(me, tmpV, { radius: 0.25 })) return true;
    }
    return false;
  }

  /** Whether Jay could see this enemy now (in front of him, clear line to its chest). */
  private playerSees(e: Enemy): boolean {
    const p = this.targets.find((t) => t.kind === 'player' && t.alive());
    if (!p) return false;
    p.feet(tmpV);
    const eye = { x: tmpV.x, y: tmpV.y + PERCEPTION.eyeHeight, z: tmpV.z };
    const fwd = p.view ? p.view(tmpW) : null;
    if (!fwd) return true;
    const chest = { x: e.motor.x, y: e.motor.y + 1.2, z: e.motor.z };
    return inPlayerView(eye, fwd, chest, (a, b) => !this.blocked(a, b));
  }

  private cullUnreachable(step: number): void {
    for (const k of [...this.unreachableT.keys()]) if (!this.list.includes(k)) this.unreachableT.delete(k);
    const gone: Enemy[] = [];
    for (const e of this.list) {
      if (!e.alive || !e.group) {
        this.unreachableT.delete(e);
        continue;
      }
      if (this.reachable(e)) {
        this.unreachableT.delete(e);
        continue;
      }
      const t = (this.unreachableT.get(e) ?? 0) + step;
      this.unreachableT.set(e, t);
      if (t >= UNREACHABLE.always || (t >= UNREACHABLE.outOfView && !this.playerSees(e))) gone.push(e);
    }
    for (const e of gone) {
      this.unreachableT.delete(e);
      this.d.events.emit('enemy:culled', { id: e.id, group: e.group });
      e.cull(this);
      e.dispose();
      const i = this.list.indexOf(e);
      if (i >= 0) this.list.splice(i, 1);
    }
  }

  private sepN = 0;
  private put(x: number, z: number, r: number, mass: number, e: Enemy | null): void {
    let b = this.sep[this.sepN];
    if (!b) {
      b = { x: 0, z: 0, r: 0, mass: 1 };
      this.sep[this.sepN] = b;
    }
    b.x = x;
    b.z = z;
    b.r = r;
    b.mass = mass;
    this.sepOwner[this.sepN] = e;
    this.sepN++;
  }

  // ---------------------------------------------------------------- noise and hits

  /** A sound at a point (ADR-0007 hearing): gunshots 25 m, impacts 8 m, footsteps 4 m (sprint 8 m). */
  noise(kind: NoiseKind, at: P3, source: string | null): void {
    if (source === 'player' && this.ignorePlayer) return;
    const radius = PERCEPTION.hear[kind];
    for (const e of this.list) {
      if (!e.alive || e.state === 'playDead') {
        // A gunshot right beside a play-dead wakes it.
        if (e.state === 'playDead' && kind === 'gunshot' && Math.hypot(e.motor.x - at.x, e.motor.z - at.z) < 2.5) e.wake();
        continue;
      }
      if (Math.hypot(e.motor.x - at.x, e.motor.z - at.z) > radius) continue;
      // Already chasing what it can see: nothing new.
      if (e.memory.age < 0.5) continue;
      if (!hears(kind, at, e.motor, (a, b) => this.nav.direct(a, b, 0), (a, b) => routeLength(this.nav, a, b))) continue;
      e.sense(at, 'sound', source, this);
    }
  }

  /** Extra scripted creature bodies that take cosmetic blood/flinch hits without damage (e.g. R10 door-pry ambush). */
  private cosmeticTargets: (() => ReadonlyArray<{ body: Humanoid; lockArms?: boolean; pastDoorM?: number }>) | null = null;

  /** Register scripted bodies that react to player gunshots with blood and flinch (zero damage). */
  setCosmeticTargets(fn: (() => ReadonlyArray<{ body: Humanoid; lockArms?: boolean; pastDoorM?: number }>) | null): void {
    this.cosmeticTargets = fn;
  }

  /** Nearest enemy (or scripted cosmetic creature) body hit along a ray (normalised `dir`), within `maxDist`. */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = Infinity): BodyHit | null {
    let best: BodyHit | null = null;
    for (const e of this.list) {
      const hit = e.body.raycast(origin, dir, best ? best.distance : maxDist);
      if (hit && (!best || hit.distance < best.distance)) best = hit;
    }
    if (this.cosmeticTargets) {
      for (const t of this.cosmeticTargets()) {
        if (!t.body.group.visible || !t.body.alive) continue;
        // Allow shots through a partially pried doorway whose player-blocker collider stays active below 0.6 openness.
        const limit = best ? best.distance : maxDist + (t.pastDoorM ?? 0);
        const hit = t.body.raycast(origin, dir, limit);
        if (hit && (!best || hit.distance < best.distance)) best = hit;
      }
    }
    return best;
  }

  /** The enemy that owns a body hit. */
  enemyOf(hit: BodyHit): Enemy | null {
    return this.list.find((e) => e.body === hit.humanoid) ?? null;
  }

  /** Apply weapon damage (player or squad) to the hit body: gore, severing, stagger, waking, alerting. */
  applyHit(hit: BodyHit, amount: number, dir: THREE.Vector3, by: string, coreDamage?: number, shotIntensity?: number): HitResult | null {
    const cosmetic = this.cosmeticTargets?.().find((t) => t.body === hit.humanoid);
    if (cosmetic) {
      cosmetic.body.applyCosmeticHit(hit, amount, dir, { ...(cosmetic.lockArms !== undefined ? { lockArms: cosmetic.lockArms } : {}), ...(shotIntensity !== undefined ? { shotIntensity } : {}) });
      return null;
    }
    const e = this.enemyOf(hit);
    if (!e || !e.alive) {
      // Shooting a corpse still makes it bleed.
      return hit.humanoid.applyHit(hit, amount, dir, undefined, shotIntensity, by === 'player');
    }
    const result = hit.humanoid.applyHit(hit, amount, dir, coreDamage, shotIntensity, by === 'player');
    const shooter = this.targets.find((t) => t.id === by) ?? null;
    if (shooter) shooter.feet(tmpW);
    e.onDamaged(result.applied, shooter ? tmpW : null, shooter ? by : null, this);
    if (result.newLimb && !result.killed) e.stagger(e.tuning.stagger, this);
    this.d.events.emit('enemy:hit', { id: e.id, region: result.region, amount: result.applied, severed: result.severed, killed: result.killed, weakSpot: result.weakSpot, by });
    return result;
  }

  /**
   * The player fired (`weapon:fired`): hitscan against the level and enemy bodies (ADR-0005), a
   * shotgun blast of 3+ pellets knocks a body back, and the shot is heard 25 m away.
   */
  playerShot(
    weapon: 'pistol' | 'shotgun' | 'rifle',
    origin: THREE.Vector3,
    view: THREE.Vector3,
    aimBlend: number,
    random: () => number = Math.random,
    spreadRad?: number,
  ): ShotReport {
    const spec = WEAPON_HITS[weapon];
    const report = fireShot(spec, origin, view, aimBlend, this.colliders, this, random, 'player', spreadRad, (x, z) => floorBelow({ x, y: origin.y, z, vy: 0, grounded: false }, this.colliders));
    for (const [body, hit] of report.bodySummaries) {
      if (!hit.severed && hit.intensity >= 0.7) this.drenchBodies(body, hit.point, hit.dir, hit.intensity);
    }
    for (const [body, pellets] of report.perBody) {
      if (pellets < spec.staggerPellets) continue;
      const e = this.list.find((x) => x.body === body);
      if (e?.alive) this.staggerEnemy(e, e.hero ? 0.3 : e.tuning.stagger, view.x, view.z, e.hero ? 0 : 0.25);
    }
    // Commit scripted changes only once every pellet has hit its original target.
    for (const body of report.perBody.keys()) {
      const enemy = this.list.find(e => e.body === body);
      if (enemy) this.d.events.emit('enemy:shotResolved', { id: enemy.id });
    }
    this.noise('gunshot', origin, 'player');
    return report;
  }

  laidBodies?: () => Iterable<Humanoid>;

  drenchBodies(victim: Humanoid, point: THREE.Vector3, dir: THREE.Vector3, strength: number): void {
    victim.drenchBody(point, dir.clone().negate().add(new THREE.Vector3(0, 0.5, 0)), strength);
    const chest = new THREE.Vector3();
    const travel = new THREE.Vector3();
    const splash = (body: Humanoid): void => {
      if (body === victim || !body.group.visible) return;
      body.jointWorld('chest', chest);
      travel.subVectors(chest, point);
      const distance = travel.length();
      if (distance >= 2.2 || distance < 0.001 || travel.dot(dir) < distance * 0.5) return;
      body.drenchBody(chest, travel.negate(), strength * (1 - distance / 2.2));
    };
    for (const e of this.list) splash(e.body);
    if (this.laidBodies) for (const body of this.laidBodies()) splash(body);
  }

  /** Stagger an enemy (shotgun blast, shove), optionally pushing it `push` m along (dx, dz). */
  staggerEnemy(e: Enemy, seconds: number, dx = 0, dz = 0, push = 0): void {
    e.stagger(seconds, this);
    if (push > 0) e.push(dx * push, dz * push, this);
  }

  /** Player shove (ADR-0004 `player:shove`): enemies in the cone are pushed, staggered and hurt a little. */
  shove(origin: readonly number[], dir: readonly number[], range: number, coneDeg: number, damage: number, push: number): number {
    const cos = Math.cos(((coneDeg / 2) * Math.PI) / 180);
    const dl = Math.hypot(dir[0]!, dir[2]!) || 1;
    const fx = dir[0]! / dl;
    const fz = dir[2]! / dl;
    let n = 0;
    for (const e of this.list) {
      if (!e.mobile) continue;
      const dx = e.motor.x - origin[0]!;
      const dz = e.motor.z - origin[2]!;
      const d = Math.hypot(dx, dz);
      if (d > range + e.body.footprint.r || (d > 0.3 && (dx * fx + dz * fz) / d < cos)) continue;
      // Heroes barely budge (ADR-0018 masses).
      const k = 1 / e.body.footprint.mass;
      e.body.hurt('torso', damage);
      this.staggerEnemy(e, e.tuning.stagger * (e.hero ? 0.4 : 1), fx, fz, push * 0.4 * k);
      n++;
    }
    return n;
  }

  // ---------------------------------------------------------------- EnemyHost

  blocked(a: P3, b: P3): boolean {
    return segmentHit(this.colliders, a.x, a.y, a.z, b.x, b.y, b.z) !== null;
  }

  onAlert(e: Enemy, source: SenseSource): void {
    const at = e.memory.last;
    this.d.events.emit('enemy:alerted', { id: e.id, target: e.memory.targetId, source, x: e.motor.x, y: e.motor.y, z: e.motor.z });
    if (!this.combatStarted && e.memory.targetId !== null) {
      this.combatStarted = true;
      this.d.events.emit('combat:first', {});
    }
    // Alert spreads to dormant enemies within 6 m (ADR-0007).
    if (source === 'ally') return;
    for (const o of this.list) {
      if (o === e || !o.alive || (o.state !== 'dormant' && o.state !== 'search')) continue;
      if (Math.hypot(o.motor.x - e.motor.x, o.motor.z - e.motor.z) > PERCEPTION.share) continue;
      o.sense(at, 'ally', e.memory.targetId, this);
    }
  }

  onAttack(e: Enemy, target: EnemyTarget, kind: AttackKind, amount: number): void {
    this.d.events.emit('enemy:attack', { id: e.id, target: target.id, kind, amount });
  }

  onGrab(e: Enemy): void {
    this.d.events.emit('enemy:grab', { id: e.id, target: e.target?.id ?? 'player' });
  }

  onGrabEnd(e: Enemy, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void {
    if (this.grabber === e) this.grabber = null;
    this.d.events.emit('enemy:grabReleased', { id: e.id, reason });
  }

  onLatch(e: Enemy): void {
    this.d.events.emit('enemy:latch', { id: e.id, target: e.target?.id ?? '' });
  }

  onLatchEnd(e: Enemy, reason: 'escaped' | 'shot' | 'died' | 'cleared'): void {
    this.d.events.emit('enemy:latchReleased', { id: e.id, reason });
  }

  onDied(e: Enemy): void {
    this.d.events.emit('enemy:died', { id: e.id, variant: e.variant, group: e.group, x: e.motor.x, y: e.motor.y, z: e.motor.z, by: null });
    if (e.group && this.spawner.died(e.group)) {
      this.d.events.emit('group:cleared', { group: e.group });
      // Name-qualified copy, so a sequence can `waitFor` one particular group.
      (this.d.events.emit as (n: string, p: unknown) => void)(`group:cleared:${e.group}`, { group: e.group });
    }
  }

  /** Hero slam landed: falloff damage and knockback to every target, and crowd bodies stagger (ADR-0021). */
  onLand(e: Enemy, height: number): void {
    const p = e.motor;
    this.d.events.emit('enemy:landed', { id: e.id, x: p.x, y: p.y, z: p.z, height });
  }

  onHunt(e: Enemy, phase: HuntCue): void {
    this.d.events.emit('enemy:hunt', { id: e.id, phase, x: e.motor.x, y: e.motor.y, z: e.motor.z });
  }

  onSlam(e: Enemy, at: THREE.Vector3): void {
    this.d.events.emit('enemy:slam', { id: e.id, x: at.x, y: at.y, z: at.z });
    const knock = e.tuning.knockback ?? 0;
    for (const t of this.targets) {
      if (!t.alive()) continue;
      t.feet(tmpV);
      const dx = tmpV.x - at.x;
      const dz = tmpV.z - at.z;
      const d = Math.hypot(dx, dz);
      const f = slamFalloff(d);
      if (f <= 0) continue;
      const amount = SLAM.damage * f;
      tmpW.set(at.x, at.y + 1, at.z);
      t.hurt(amount, tmpW, 'slam');
      this.onAttack(e, t, 'slam', amount);
      if (knock > 0 && t.knock) {
        const nx = d > 1e-3 ? dx / d : -Math.sin(e.body.heading);
        const nz = d > 1e-3 ? dz / d : -Math.cos(e.body.heading);
        t.knock(nx, nz, knock * f);
      }
    }
    for (const o of this.list) {
      if (o === e || !o.mobile || o.hero) continue;
      const dx = o.motor.x - at.x;
      const dz = o.motor.z - at.z;
      const d = Math.hypot(dx, dz);
      const f = slamFalloff(d);
      if (f <= 0) continue;
      this.staggerEnemy(o, 0.6, d > 1e-3 ? dx / d : 0, d > 1e-3 ? dz / d : 0, 0.5 * f);
    }
  }

  // ---------------------------------------------------------------- internals

  /** The working target list: what is registered, minus the player when debug says ignore. */
  private syncTargets(): void {
    this.targets.length = 0;
    for (const t of this.allTargets) if (!(this.ignorePlayer && t.kind === 'player')) this.targets.push(t);
  }

  private spawnFrom(r: SpawnRequest): void {
    const p = r.point;
    // Several enemies from one point come out a little apart.
    const off = r.index === 0 ? 0 : 0.35;
    const a = r.index * 2.4;
    let pos = { x: p.pos[0] + Math.sin(a) * off, y: p.pos[1], z: p.pos[2] + Math.cos(a) * off };
    let yaw = ((p.yaw ?? 0) * Math.PI) / 180;
    const from = r.group ? this.groupFrom.get(r.group) : undefined;
    const start = from?.hold ? 'stand' : r.variant === 'playDead' ? 'playDead' : p.start === 'drop' ? 'drop' : p.start === 'rise' ? 'rise' : p.kind === 'vent' || p.kind === 'ceiling' ? 'emerge' : 'stand';
    const opts: Parameters<EnemyDirector['spawn']>[3] = { group: r.group, start, id: r.index === 0 ? p.id : `${p.id}.${r.index}` };
    if (from) {
      pos = { x: from.pos.x + Math.sin(a) * off, y: from.pos.y, z: from.pos.z + Math.cos(a) * off };
      if (from.yaw !== undefined) yaw = from.yaw;
    }
    if (p.look !== undefined) opts.look = p.look;
    if (p.pose !== undefined) opts.pose = p.pose;
    if (p.rise !== undefined) opts.rise = p.rise;
    if (p.outfit !== undefined) opts.outfit = p.outfit;
    if (p.infection !== undefined) opts.infection = p.infection;
    if (p.model !== undefined) opts.model = p.model;
    if (p.hp !== undefined) opts.hp = p.hp;
    if (p.blood !== undefined) opts.blood = p.blood;
    if (p.whiteEyes !== undefined) opts.whiteEyes = p.whiteEyes;
    if (p.missingLimbs !== undefined) opts.missingLimbs = p.missingLimbs;
    if (p.alert !== undefined) opts.alert = p.alert;
    if (p.charge !== undefined) opts.charge = p.charge;
    const e = this.spawn(r.variant, pos, yaw, opts);
    if (from?.hold) {
      e.setErrand({ goal: new THREE.Vector3(pos.x, pos.y, pos.z), speed: 1, face: { x: from.hold.x, y: from.hold.y, z: from.hold.z } });
      e.still = true;
      return;
    }
    // Door and vent spawns arrive hunting; floor and corpse spawns wait to notice someone.
    if (p.kind === 'door' && e.state === 'dormant') {
      const pl = this.targets.find((t) => t.kind === 'player');
      if (pl) e.sense(pl.feet(tmpV), 'sound', pl.id, this);
    }
  }

  /** Keep at most MAX_CORPSES dead bodies: the oldest go first (ADR-0007). */
  private fadeCorpses(): void {
    let dead = 0;
    for (const e of this.list) if (!e.alive) dead++;
    while (dead > MAX_CORPSES) {
      let oldest = -1;
      for (let i = 0; i < this.list.length; i++) {
        const e = this.list[i]!;
        if (!e.alive && (oldest < 0 || e.deadFor > this.list[oldest]!.deadFor)) oldest = i;
      }
      if (oldest < 0) break;
      this.list[oldest]!.dispose();
      this.list.splice(oldest, 1);
      dead--;
    }
  }

  /** Counts per state (debug HUD). */
  stateCounts(): Partial<Record<EnemyState, number>> {
    const out: Partial<Record<EnemyState, number>> = {};
    for (const e of this.list) out[e.state] = (out[e.state] ?? 0) + 1;
    return out;
  }

  dispose(): void {
    this.clear();
    for (const off of this.offs) off();
    this.offs.length = 0;
  }
}

/** Walking route length a -> b through the navgraph (open doors only), or Infinity. */
export function routeLength(nav: Navigator, a: P3, b: P3): number {
  const path = nav.findPath(a, b, { radius: 0 });
  if (!path) return Infinity;
  let len = 0;
  let px = a.x;
  let pz = a.z;
  for (const p of path) {
    len += Math.hypot(p.x - px, p.z - pz);
    px = p.x;
    pz = p.z;
  }
  return len;
}
