import * as THREE from 'three';
import { prepareBodyModel, type PreparedBodyModel } from '../bodyModel.ts';
import { castSpec } from '../castLooks.ts';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import { prepareOptionsFor, validateBodyModelTable, type BodyModelLibrary } from '../bodyModelLibrary.ts';
import { validate } from '../../core/validate.ts';
import { Humanoid, type FootstepEvent } from '../humanoid.ts';
import { ctx as enemyCtx } from '../../ai/enemyTestKit.ts';
import { bodyModelsJson } from '../../data/bodyModelFiles.ts';

/**
 * Test helpers for the blade creature (openspec rig-necromorph): its model loaded headless once per process, its bodies as
 * the scenes build them, and the measurements the tests share. Not a test file itself.
 */

/** The shipped model, or a candidate named by NECROMORPH_MODEL (a path from the repository root). */
export const NECROMORPH_URL = new URL(`../../../${process.env['NECROMORPH_MODEL'] ?? 'public/assets/models/infected/necromorph_slasher.glb'}`, import.meta.url);

/** The creature's entry in the body model table (data/body-models.json). */
export const NECROMORPH_DEF = validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts')['necromorph']!;

let scene: Promise<THREE.Group> | null = null;
let prepared: Promise<PreparedBodyModel> | null = null;

/** The shipped model's scene, textures stripped (a fresh clone per call). */
export async function necromorphScene(): Promise<THREE.Group> {
  scene ??= loadWithoutTextures(NECROMORPH_URL);
  const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js');
  return clone(await scene) as THREE.Group;
}

/** The shipped model prepared as the game prepares it, once per process. */
export function necromorphModel(): Promise<PreparedBodyModel> {
  prepared ??= necromorphScene().then((s) => prepareBodyModel(s, prepareOptionsFor(NECROMORPH_DEF)));
  return prepared;
}

/** A body wearing `look` (`lab_creature`, `flood_elite`), as `NpcDirector` builds it. */
export async function creatureBody(look: string, pose = 'idle', opts: { onFootstep?: (step: FootstepEvent) => void } = {}): Promise<Humanoid> {
  const model = await necromorphModel();
  const spec = castSpec(look, `test-${look}`);
  return new Humanoid({ ...spec, role: 'npc', pose }, { ...enemyCtx(), bodyModels: creatureLib(model), ...(opts.onFootstep ? { onFootstep: opts.onFootstep } : {}) });
}

const FAR_CAMERA = new THREE.Vector3(0, 1.6, 1000);

/**
 * Step a body `frames` frames at 60 fps, optionally walking it straight along -Z at `speed` m/s. `near` puts the camera
 * beside it (foot IK and other near-only layers run only for a body near the camera).
 */
export function stepBody(h: Humanoid, frames: number, opts: { speed?: number; near?: boolean; each?: (i: number) => void } = {}): void {
  const dt = 1 / 60;
  const fwd = new THREE.Vector3(0, 0, -1);
  const cam = new THREE.Vector3();
  for (let i = 0; i < frames; i++) {
    if (opts.speed !== undefined) {
      h.group.position.addScaledVector(h.steer(fwd, dt, { maxSpeed: opts.speed, accel: 20 }), dt);
    }
    if (opts.near) cam.copy(h.group.position).add(new THREE.Vector3(0, 1.6, 3));
    h.update(dt, opts.near ? cam : FAR_CAMERA);
    opts.each?.(i);
  }
}

/** A body-model library holding only the creature; crowd spawns stay procedural. */
export function creatureLib(model: PreparedBodyModel): BodyModelLibrary {
  return { table: { necromorph: NECROMORPH_DEF }, get: (id: string) => (id === 'necromorph' ? model : undefined), pick: () => null } as unknown as BodyModelLibrary;
}

/** What one simulated fight came to (rig-necromorph task 1.2). */
export interface FightFigures {
  resolved: boolean;
  /** Seconds from the first shot to its death, or the time limit. */
  seconds: number;
  shots: number;
  hits: number;
  /** Shots fired up to its first severed limb, or null. */
  shotsToSever: number | null;
  /** Shots fired up to its death, or null. */
  shotsToKill: number | null;
  /** Damage it dealt to Jay and the squadmate. */
  dealt: number;
}

/**
 * A fight against the creature in a plain room, headless and seeded: R06 (the escaped `lab_creature`, 90 health, pistol)
 * or R11 (the hero tier, shotgun). Jay stands still and fires at a fixed rate, each shot aimed at a random point of the
 * creature's drawn skin, so the figures follow how well its hit shapes cover what is drawn.
 */
export async function simulateFight(fight: 'r06' | 'r11', seed: string, limit = 40): Promise<FightFigures> {
  const { EnemyDirector } = await import('../../ai/enemyDirector.ts');
  const { ctx, room, stubTarget, TABLE } = await import('../../ai/enemyTestKit.ts');
  const { EventBus } = await import('../../core/events.ts');
  const { Rng } = await import('../../core/rng.ts');
  const world = room();
  const events = new EventBus();
  const dir = new EnemyDirector({
    ctx: { ...ctx(), bodyModels: creatureLib(await necromorphModel()) },
    nav: world.nav,
    colliders: world.colliders,
    events,
    table: TABLE,
    difficulty: () => ({ enemyHp: 1, enemyLurchInterval: 1 }),
    seed,
  });
  const player = stubTarget('player', [0, 0, 0], { grabbable: false });
  const mate = stubTarget('medic', [1.2, 0, 0.5]);
  dir.addTarget(player);
  dir.addTarget(mate);
  const e =
    fight === 'r06'
      ? dir.spawn('shambler', { x: 0, y: 0, z: -7 }, 0, { look: 'lab_creature', hp: 90, id: 'r06_duct' })
      : dir.spawn('hero', { x: 0, y: 0, z: -8 }, 0, { id: 'hero' });
  const weapon = fight === 'r06' ? 'pistol' : 'shotgun';
  const every = fight === 'r06' ? 0.45 : 0.9;
  const rng = new Rng(`${seed}:aim`);
  const random = (): number => rng.next();
  const figures: FightFigures = { resolved: false, seconds: limit, shots: 0, hits: 0, shotsToSever: null, shotsToKill: null, dealt: 0 };
  events.on('enemy:hit', (h) => {
    if (h.id !== e.id) return;
    figures.hits++;
    if (h.severed && figures.shotsToSever === null) figures.shotsToSever = figures.shots;
  });
  const eye = new THREE.Vector3(0, 1.62, 0);
  const aim = new THREE.Vector3();
  const view = new THREE.Vector3();
  const dt = 1 / 60;
  let next = 1;
  for (let t = 0; t < limit + 1; t += dt) {
    dir.update(dt, null);
    if (!e.alive) {
      figures.resolved = true;
      figures.seconds = t - 1;
      figures.shotsToKill = figures.shots;
      break;
    }
    if (t < next) continue;
    next += every;
    randomSkinPoint(e.body, rng, aim);
    view.copy(aim).sub(eye).normalize();
    dir.playerShot(weapon, eye, view, 1, random);
    figures.shots++;
  }
  figures.dealt = [...player.hits, ...mate.hits].reduce((s, h) => s + h.amount, 0);
  return figures;
}

/** A random vertex of the body's drawn skin, world space. */
export function randomSkinPoint(h: Humanoid, rng: { next(): number }, out: THREE.Vector3): THREE.Vector3 {
  h.group.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  h.group.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.visible) meshes.push(m);
  });
  const total = meshes.reduce((s, m) => s + m.geometry.getAttribute('position').count, 0);
  let k = Math.floor(rng.next() * total);
  for (const m of meshes) {
    const n = m.geometry.getAttribute('position').count;
    if (k < n) return m.localToWorld(m.getVertexPosition(k, out));
    k -= n;
  }
  return out.copy(h.group.position);
}

/** The lowest skinned vertex of the body's visible meshes, world y. */
export function lowestPoint(h: Humanoid): number {
  h.group.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  let min = Infinity;
  h.group.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.visible) return;
    const pos = m.geometry.getAttribute('position');
    for (let k = 0; k < pos.count; k++) {
      m.getVertexPosition(k, v);
      m.localToWorld(v);
      if (v.y < min) min = v.y;
    }
  });
  return min;
}

/** The R06 hunter fight's difficulty settings that matter here (data/difficulty.json, squad-gun-discipline). */
export const HUNTER_FIGHT_DIFFICULTY = {
  story: { enemyHp: 0.75, enemyLurchInterval: 1.4, playerDamageTaken: 0.5, startReserve: 48, r05Box: 16, squadDamage: 1.3, squadAccuracy: 0.6 },
  standard: { enemyHp: 1, enemyLurchInterval: 1, playerDamageTaken: 1, startReserve: 36, r05Box: 12, squadDamage: 1.0, squadAccuracy: 0.5 },
  survival: { enemyHp: 1.25, enemyLurchInterval: 0.8, playerDamageTaken: 1.4, startReserve: 24, r05Box: 8, squadDamage: 0.8, squadAccuracy: 0.4 },
} as const;

/** What one simulated R06 hunter fight came to (blade-creature-aggression design D10). */
export interface HunterFight {
  resolved: boolean;
  /** cover_me's `waitGroup r06_cover` would carry on. */
  cleared: boolean;
  /** Seconds from the landing to its death (or to the limit). */
  seconds: number;
  /** Rounds Jay fired, and how many of his and Giles's struck it. */
  jayShots: number;
  jayHits: number;
  gilesHits: number;
  /** Damage Jay took after the difficulty's multiplier. */
  jayTaken: number;
  /** Times it staggered. */
  staggers: number;
}

/**
 * The R06 cover fight against the escaped creature, headless and seeded (blade-creature-aggression task 4.6, design D10),
 * on R06's layout: it drops out of the vent 3 m from Jay, Giles works the panel 8 m away. Jay stands his ground with the
 * pistol: a round every `jayInterval` s from a 12-round magazine, a 3.67 s reload, his ammo for the difficulty (a full
 * magazine, the starting reserve and the R05 box), each round
 * aimed at a random point of its drawn skin, missing more while it bursts. With `dodge`, he sidesteps 1.6 m when it winds up
 * or coils. Giles fires as squad-gun-discipline has him (a round every 0.7 s, jittered, 7-round magazine, 3.67 s reload,
 * half his rounds on Standard, 18 x `squadDamage`), but only once his 20 s bypass is done or while it is within 3 m of him.
 * `variant`/`hp` let the same fight run against the 90-health shambler it was before.
 */
export async function simulateHunterFight(
  seed: string,
  difficulty: keyof typeof HUNTER_FIGHT_DIFFICULTY,
  opts: { dodge?: boolean; variant?: 'bladeHunter' | 'shambler'; hp?: number; jayInterval?: number; limit?: number } = {},
): Promise<HunterFight> {
  const { EnemyDirector } = await import('../../ai/enemyDirector.ts');
  const { ctx, room, stubTarget, TABLE } = await import('../../ai/enemyTestKit.ts');
  const { EventBus } = await import('../../core/events.ts');
  const { Rng } = await import('../../core/rng.ts');
  const { PISTOL_RELOAD } = await import('../../game/pistolTiming.ts');
  const d = HUNTER_FIGHT_DIFFICULTY[difficulty];
  const world = room();
  const events = new EventBus();
  const dir = new EnemyDirector({
    ctx: { ...ctx(), bodyModels: creatureLib(await necromorphModel()) },
    nav: world.nav,
    colliders: world.colliders,
    events,
    table: TABLE,
    difficulty: () => ({ enemyHp: d.enemyHp, enemyLurchInterval: d.enemyLurchInterval }),
    seed,
  });
  const player = stubTarget('player', [0, 0, 0], { grabbable: false });
  const giles = stubTarget('engineer', [-1.7, 0, 7.8], { kind: 'squad', grabbable: false });
  dir.addTarget(player);
  dir.addTarget(giles);
  const variant = opts.variant ?? 'bladeHunter';
  // R06's spawn point, opened by cover_me's group.
  dir.setSpawns([{ id: 'r06_duct', pos: [-2.9, 3.2, 1.1], kind: 'ceiling', group: 'r06_cover', active: false, variant, look: 'lab_creature', hp: opts.hp ?? 90, start: 'drop', ...(variant === 'bladeHunter' ? { infection: 2 } : {}) }]);
  dir.spawnGroup('r06_cover');
  dir.update(1 / 60, null);
  const e = dir.list[0]!;
  const rng = new Rng(`${seed}:fight`);
  const random = (): number => rng.next();
  const out: HunterFight = { resolved: false, cleared: false, seconds: opts.limit ?? 60, jayShots: 0, jayHits: 0, gilesHits: 0, jayTaken: 0, staggers: 0 };
  events.on('enemy:hit', (h) => {
    if (h.id !== e.id) return;
    if (h.by === 'player') out.jayHits++;
    else out.gilesHits++;
  });
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const view = new THREE.Vector3();
  const dt = 1 / 60;
  const limit = opts.limit ?? 60;
  // The drop lands about 7.7 s into cover_me; the bypass finishes at 20 s.
  const BYPASS_LEFT = 20 - 7.7;
  // A full magazine, the new-game reserve and the R05 ammo box (scaled like every box, game/pickups.ts).
  let ammo = 12 + d.startReserve + d.r05Box;
  let mag = 12;
  let jayNext = 0;
  let jayReloadT = 0;
  let gMag = 7;
  let gNext = 0;
  let gReloadT = 0;
  let landedAt = null as number | null;
  let dodgeT = 0;
  const dodgeDir = new THREE.Vector3();
  let wasStagger = false;
  events.on('enemy:landed', () => (landedAt ??= 0));
  for (let t = 0; t < limit + 2; t += dt) {
    dir.update(dt, null);
    if (landedAt === null) continue;
    landedAt += dt;
    const since = landedAt;
    if (!e.alive) {
      out.resolved = true;
      out.seconds = since;
      break;
    }
    if (since > limit) break;
    const st = e.state === 'stagger';
    if (st && !wasStagger) out.staggers++;
    wasStagger = st;
    // Jay sidesteps a windup or a coil.
    const threat = e.state === 'windup' || e.hunt?.phase === 'coil';
    if (opts.dodge && threat && dodgeT <= 0 && e.position.distanceTo(player.pos) < 3) {
      dodgeT = 0.45;
      dodgeDir.set(player.pos.z - e.position.z, 0, -(player.pos.x - e.position.x)).normalize();
      if (rng.next() < 0.5) dodgeDir.multiplyScalar(-1);
      // Keep inside the room.
      if (Math.abs(player.pos.x + dodgeDir.x * 1.6) > 8 || Math.abs(player.pos.z + dodgeDir.z * 1.6) > 8) dodgeDir.multiplyScalar(-1);
    }
    const dodging = dodgeT > 0;
    if (dodging) {
      dodgeT -= dt;
      player.pos.addScaledVector(dodgeDir, (1.6 / 0.45) * dt);
    }
    // Jay's pistol (not while he sidesteps).
    if (jayReloadT > 0) {
      jayReloadT -= dt;
      if (jayReloadT <= 0) mag = Math.min(12, ammo);
    } else if (!dodging && since >= jayNext && ammo > 0) {
      jayNext = since + (opts.jayInterval ?? 0.35);
      ammo--;
      mag--;
      out.jayShots++;
      const hitChance = e.body.speed > 2.5 ? 0.55 : 0.8;
      if (rng.next() < hitChance) {
        eye.copy(player.pos).setY(1.62);
        randomSkinPoint(e.body, rng, aim);
        view.copy(aim).sub(eye).normalize();
        dir.playerShot('pistol', eye, view, 1, random);
      }
      if (mag <= 0 && ammo > 0) jayReloadT = PISTOL_RELOAD.duration;
    }
    // Giles.
    const near = Math.hypot(e.position.x - giles.pos.x, e.position.z - giles.pos.z) < 3;
    if (gReloadT > 0) {
      gReloadT -= dt;
      if (gReloadT <= 0) gMag = 7;
    } else if ((since >= BYPASS_LEFT || near) && since >= gNext) {
      gNext = since + 0.7 * (0.85 + 0.3 * rng.next());
      gMag--;
      if (rng.next() < d.squadAccuracy) {
        eye.copy(giles.pos).setY(1.55);
        randomSkinPoint(e.body, rng, aim);
        view.copy(aim).sub(eye).normalize();
        const hit = dir.raycast(eye, view, 30);
        if (hit && hit.humanoid === e.body) dir.applyHit(hit, 18 * d.squadDamage, view, 'engineer');
      }
      if (gMag <= 0) gReloadT = PISTOL_RELOAD.duration;
    }
  }
  out.cleared = dir.groupCleared('r06_cover');
  out.jayTaken = player.hits.reduce((s, h) => s + h.amount, 0) * d.playerDamageTaken;
  return out;
}
