/**
 * A headless squad fight (squad-hit-reactions task 1.1, 8.1): the real Squad and the real enemy director in a plain room,
 * wired the way the game wires them (`squadTarget` per mate, `wireSquadToEnemies`), with Jay standing and shooting the
 * nearest enemy. It counts how often each mate goes down, for the squad down-rate baseline and the tuning check.
 *
 * Fights (not test files themselves):
 * - `r06`: the escaped lab creature (the blade hunter, 90 health) dropping into the room, as in the R06 cover fight.
 * - `r09`: the tunnel group: two shamblers, one crawler (a leg already gone) and one dragger (both gone), coming at the squad.
 * - `r11`: the hero tier in the power bay.
 * Jay stands behind his mates, so they meet the enemies first. Not a test file.
 */
import * as THREE from 'three';
import type { GoreSystem } from '../actors/gore.ts';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/rng.ts';
import type { EnemyDirector } from './enemyDirector.ts';
import { squadTarget } from './enemyTargets.ts';
import type { SquadDifficulty, SquadPlayer } from './squad.ts';

export type SquadFight = 'r06' | 'r09' | 'r11';
export type FightDifficulty = 'story' | 'standard' | 'survival';

/** The difficulty values these fights read, as `difficulty.json` has them (squadDamageTaken from this change). */
export const FIGHT_DIFFICULTY: Record<FightDifficulty, { enemyHp: number; enemyLurchInterval: number; squad: SquadDifficulty }> = {
  story: { enemyHp: 0.75, enemyLurchInterval: 1.4, squad: { squadDamage: 1.3, squadAccuracy: 0.6, medicDownedTime: 6, squadDamageTaken: 0.7 } },
  standard: { enemyHp: 1, enemyLurchInterval: 1, squad: { squadDamage: 1.0, squadAccuracy: 0.5, medicDownedTime: 10, squadDamageTaken: 0.85 } },
  survival: { enemyHp: 1.25, enemyLurchInterval: 0.8, squad: { squadDamage: 0.8, squadAccuracy: 0.4, medicDownedTime: 15, squadDamageTaken: 1.15 } },
};

export interface SquadFightResult {
  /** Times each mate went down. */
  downs: { engineer: number; medic: number };
  /** Raw enemy damage dealt to each mate (before the squad's own scaling). */
  dealt: { engineer: number; medic: number };
  /** Health each mate actually lost (after the squad's scaling; a downed mate loses no more). */
  taken: { engineer: number; medic: number };
  /** Grabs and leg latches that landed on a mate. */
  grabs: number;
  latches: number;
  /** Every enemy died within the limit. */
  resolved: boolean;
  seconds: number;
}

/** Shoot a joint of one enemy from in front until `until` holds (makes crawlers and draggers). */
export function cripple(dir: EnemyDirector, e: EnemyDirector['list'][number], joints: readonly string[]): void {
  for (const joint of joints) {
    for (let i = 0; i < 12; i++) {
      e.body.group.updateMatrixWorld(true);
      const at = e.body.jointWorld(joint as never);
      const from = new THREE.Vector3(at.x, at.y, at.z + 2);
      const d = at.clone().sub(from).normalize();
      const hit = dir.raycast(from, d, 5);
      if (!hit || hit.humanoid !== e.body) continue;
      dir.applyHit(hit, 12, d, 'cripple');
      if (e.body.damage.isSevered(joint as never)) break;
    }
  }
}

/** The real Squad and director in a plain room, wired as the game wires them, Jay a stub target behind his mates. */
/** `squadDamage` overrides the difficulty's, for tests about blows and grabs that the squad must not end by killing the enemy. */
export async function squadArena(
  opts: { seed?: string; difficulty?: FightDifficulty; creature?: boolean; gore?: GoreSystem; squadDamage?: number } = {},
) {
  const { EnemyDirector } = await import('./enemyDirector.ts');
  const { ctx, room, stubTarget, TABLE } = await import('./enemyTestKit.ts');
  const { Squad } = await import('./squad.ts');
  const { wireSquadToEnemies } = await import('./squadEnemies.ts');
  const { creatureLib, necromorphModel } = await import('../actors/blade/bladeTestKit.ts');
  const d = FIGHT_DIFFICULTY[opts.difficulty ?? 'standard'];
  const world = room();
  const events = new EventBus();
  const base = { ...ctx(), ...(opts.gore ? { gore: opts.gore } : {}) };
  const dir = new EnemyDirector({
    ctx: opts.creature ? { ...base, bodyModels: creatureLib(await necromorphModel()) } : base,
    nav: world.nav,
    colliders: world.colliders,
    events,
    table: TABLE,
    difficulty: () => ({ enemyHp: d.enemyHp, enemyLurchInterval: d.enemyLurchInterval }),
    seed: opts.seed ?? 'arena',
  });
  const player = {
    downed: false,
    revive() {
      this.downed = false;
    },
    body: { x: 0, y: 0, z: 5, vy: 0, grounded: true },
    // Facing away from the enemies, so his mates' slots (beside and behind him) put them between him and the fight.
    yaw: Math.PI,
    aimBlend: 0,
    velocity: { x: 0, y: 0 },
    viewDirection(o = new THREE.Vector3()) {
      return o.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    },
    eyePosition(o = new THREE.Vector3()) {
      return o.set(this.body.x, this.body.y + 1.62, this.body.z);
    },
  };
  const emitted: Array<{ name: string; payload: unknown }> = [];
  const squad = new Squad({
    ctx: { ...base, gore: base.gore as GoreSystem },
    nav: world.nav,
    player: player as SquadPlayer,
    difficulty: () => (opts.squadDamage === undefined ? d.squad : { ...d.squad, squadDamage: opts.squadDamage }),
    flags: () => ({ gunDrawn: true }),
    emit: (name, payload) => emitted.push({ name, payload }),
  });
  const jay = stubTarget('player', [player.body.x, 0, player.body.z], { grabbable: false });
  dir.addTarget(jay);
  for (const m of squad.mates) dir.addTarget(squadTarget({ id: m.id, position: () => m.position }));
  wireSquadToEnemies(squad, dir, events);
  const dt = 1 / 60;
  // Settle the squad beside Jay first.
  for (let t = 0; t < 1; t += dt) squad.update(dt, null);
  /** One 60 Hz step of both. */
  const step = (): void => {
    jay.pos.set(player.body.x, 0, player.body.z);
    dir.update(dt, null);
    squad.update(dt, null);
  };
  return { dir, squad, events, player, jay, world, emitted, step, dt };
}

export async function simulateSquadFight(fight: SquadFight, seed: string, difficulty: FightDifficulty = 'standard', limit = 45): Promise<SquadFightResult> {
  const { randomSkinPoint } = await import('../actors/blade/bladeTestKit.ts');
  const { dir, squad, events, player, jay, emitted } = await squadArena({ seed, difficulty, creature: fight !== 'r09' });
  const result: SquadFightResult = { downs: { engineer: 0, medic: 0 }, dealt: { engineer: 0, medic: 0 }, taken: { engineer: 0, medic: 0 }, grabs: 0, latches: 0, resolved: false, seconds: limit };
  events.on('enemy:attack', ({ target, amount }) => {
    if (target === 'engineer' || target === 'medic') result.dealt[target] += amount;
  });
  const dt = 1 / 60;
  const rng = new Rng(`${seed}:jay`);
  const random = (): number => rng.next();
  if (fight === 'r06') {
    dir.spawn('bladeHunter', { x: -1, y: 0, z: -4 }, 0, { look: 'lab_creature', hp: 90, infection: 2, id: 'r06_duct' });
  } else if (fight === 'r11') {
    dir.spawn('hero', { x: 0, y: 0, z: -6 }, 0, { id: 'hero' });
  } else {
    dir.spawn('shambler', { x: -2, y: 0, z: -5 }, 0, { id: 'r09_floor_1' });
    dir.spawn('shambler', { x: 2.5, y: 0, z: -6 }, 0, { id: 'r09_vent' });
    const crawler = dir.spawn('shambler', { x: -0.8, y: 0, z: -3 }, 0, { id: 'r09_floor_2' });
    const dragger = dir.spawn('shambler', { x: 1, y: 0, z: -3.5 }, 0, { id: 'r09_corpse_1' });
    dir.update(dt, null);
    cripple(dir, crawler, ['shin_L']);
    cripple(dir, dragger, ['shin_L', 'shin_R']);
  }
  // Everyone knows where the squad is: the fight starts at once.
  for (const e of dir.list) e.sense(new THREE.Vector3(0, 0, 3), 'sound', 'engineer', dir);
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const view = new THREE.Vector3();
  let next = 1.5;
  for (let t = 0; t < limit; t += dt) {
    jay.pos.set(player.body.x, 0, player.body.z);
    const hp0 = squad.mates.map((m) => m.hp);
    dir.update(dt, null);
    squad.update(dt, null);
    squad.mates.forEach((m, i) => (result.taken[m.id] += Math.max(0, hp0[i]! - m.hp)));
    const live = dir.list.filter((e) => e.alive);
    if (live.length === 0) {
      result.resolved = true;
      result.seconds = t;
      break;
    }
    if (t < next) continue;
    next += 0.55;
    // Jay fires at the nearest live enemy; 75% of his shots land on its skin.
    let best = live[0]!;
    for (const e of live) if (e.position.distanceToSquared(jay.pos) < best.position.distanceToSquared(jay.pos)) best = e;
    if (rng.next() > 0.75) continue;
    eye.copy(jay.pos).setY(1.62);
    randomSkinPoint(best.body, rng, aim);
    view.copy(aim).sub(eye).normalize();
    dir.playerShot('pistol', eye, view, 1, random);
  }
  for (const { name, payload } of emitted) {
    const id = (payload as { id: 'engineer' | 'medic' }).id;
    if (name === 'squad:downed') result.downs[id]++;
    if (name === 'squad:grabbed') result.grabs++;
    if (name === 'squad:latched') result.latches++;
  }
  squad.dispose();
  dir.dispose();
  return result;
}
