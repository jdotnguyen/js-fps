import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { BodyHit } from '../actors/humanoid.ts';
import { EventBus } from '../core/events.ts';
import type { Region } from '../actors/skeleton.ts';
import type { JointName } from '../actors/skeleton.ts';
import type { Enemy } from './enemy.ts';
import { EnemyDirector } from './enemyDirector.ts';
import type { EnemyTable } from './enemyData.ts';
import { ctx, director, room, run, stubTarget, TABLE } from './enemyTestKit.ts';
import { gridNodes, NavGraph } from './nav.ts';
import { BoxColliders } from '../actors/motor.ts';
import { PART_HP } from '../actors/damage.ts';

/**
 * The R06 hunter (openspec blade-creature-aggression, tasks 2.4 and 4.1-4.5; enemy-encounters "Blade hunter ..."): how it
 * closes, freezes, bursts, stops hard, lunges, flinches and staggers, how tough it is, and how it comes out of the vent.
 */

const DIFFICULTY = { story: { enemyHp: 0.75, enemyLurchInterval: 1.4 }, standard: { enemyHp: 1, enemyLurchInterval: 1 }, survival: { enemyHp: 1.25, enemyLurchInterval: 0.8 } } as const;

/** A director over `world` whose bladeHunter row is the shipped one with `edit` applied (a deep copy). */
function hunterDirector(opts: { world?: ReturnType<typeof room>; edit?: (row: any) => void; difficulty?: keyof typeof DIFFICULTY; seed?: string } = {}) {
  const table = structuredClone(TABLE) as EnemyTable;
  opts.edit?.(table.bladeHunter);
  const world = opts.world ?? room();
  const events = new EventBus();
  const dir = new EnemyDirector({ ctx: ctx(), nav: world.nav, colliders: world.colliders, events, table, difficulty: () => DIFFICULTY[opts.difficulty ?? 'standard'], seed: opts.seed ?? 'hunt' });
  return { dir, events };
}

/** A hunter `dist` m in front of a player at the origin (hunter at -Z, facing the player), already chasing. */
function faceOff(dist: number, opts: Parameters<typeof hunterDirector>[0] = {}) {
  const { dir, events } = hunterDirector(opts);
  const player = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(player);
  const e = dir.spawn('bladeHunter', { x: 0, y: 0, z: -dist }, Math.PI, { hp: 90 });
  e.sense(player.pos, 'sound', 'player', dir);
  return { dir, events, player, e };
}

/** A weapon hit on a body region, as the director applies it. */
function shoot(dir: EnemyDirector, e: Enemy, region: Region, amount = 18): ReturnType<EnemyDirector['applyHit']> {
  const joint: JointName = region === 'torso' ? 'chest' : (region as JointName);
  const hit: BodyHit = { humanoid: e.body, joint, region, distance: 3, point: e.position.clone().add(new THREE.Vector3(0, 1.2, 0)) };
  return dir.applyHit(hit, amount, new THREE.Vector3(0, 0, -1), 'player');
}

// ------------------------------------------------------------------ toughness (task 2.4, design D10)

test('a Standard hunter dies on the tenth player pistol round to the torso', () => {
  const { dir, e } = faceOff(6);
  const origin = new THREE.Vector3(0, 1.2, 0);
  const view = new THREE.Vector3(0, 0, -1);
  const point = e.position.clone().add(new THREE.Vector3(0, 1.2, 0));
  dir.raycast = () => ({ humanoid: e.body, joint: 'chest', region: 'torso', distance: 6, point });
  for (let shots = 0; shots < 9; shots++) {
    dir.playerShot('pistol', origin, view, 0);
  }
  assert.equal(e.body.damage.hpOf('torso'), 18);
  dir.playerShot('pistol', origin, view, 0);
  assert.equal(e.body.damage.dead, true);
});

test('each of its limbs and its head comes off on the same pistol round as the original 90-health creature', () => {
  for (const region of ['head', 'upperArm_L', 'foreArm_R', 'thigh_L', 'shin_R'] as const) {
    const { dir, e } = faceOff(6);
    let n = 0;
    while (!e.body.damage.isSevered(region) && n < 10) {
      shoot(dir, e, region);
      n++;
    }
    assert.equal(n, Math.ceil((PART_HP[region] * 90) / 18), `${region} came off on hit ${n}`);
  }
});

test('R06 health scales with difficulty: 67.5, 90 and 112.5', () => {
  const hp = (d: keyof typeof DIFFICULTY): number => faceOff(6, { difficulty: d }).e.body.damage.baseHp;
  assert.deepEqual([hp('story'), hp('standard'), hp('survival')], [67.5, 90, 112.5]);
});

test('a pistol round to a hunter leg does not stagger it; the same round staggers a shambler', () => {
  const { dir, e } = faceOff(6);
  shoot(dir, e, 'thigh_L');
  assert.equal(e.body.staggered, false, 'the hunter keeps coming');
  const { dir: d2 } = director();
  const s = d2.spawn('shambler', { x: 0, y: 0, z: 0 }, 0, { hp: 90 });
  shoot(d2, s, 'thigh_L');
  assert.equal(s.body.staggered, true, 'a shambler still flinches to a near stop');
});

test('the other variants keep the default damage profile and no hunt', () => {
  const { dir } = director();
  for (const v of ['shambler', 'rusher', 'playDead', 'hero'] as const) {
    const e = dir.spawn(v, { x: 0, y: 0, z: 0 }, 0, {});
    assert.equal(e.hunt, null, `${v} does not hunt`);
    assert.equal(e.body.spec.damageProfile, undefined, `${v} has no body profile of its own`);
    assert.equal(e.body.huntStyle, null, `${v} moves without the hunting style`);
  }
});

// ------------------------------------------------------------------ approach (task 4.1)

test('from 10 m it runs at 3.5 m/s or faster for at least 1 s within 3 s', () => {
  for (const seed of ['a', 'b', 'c']) {
    const { dir, e } = faceOff(10, { seed });
    let fast = 0;
    let best = 0;
    run(dir, 3, () => e.state !== 'chase' && e.state !== 'alerted', () => {
      fast = e.body.speed >= 3.5 ? fast + 1 / 60 : 0;
      best = Math.max(best, fast);
    });
    assert.ok(best >= 1 - 1e-6 || e.state === 'windup', `seed ${seed}: ran fast for ${best.toFixed(2)} s (${e.state})`);
  }
});

test('it reaches attack range from 10 m sooner than a shambler', () => {
  const reachT = (variant: 'bladeHunter' | 'shambler'): number => {
    const { dir } = hunterDirector();
    const player = stubTarget('player', [0, 0, 0], { grabbable: false });
    dir.addTarget(player);
    const e = dir.spawn(variant, { x: 0, y: 0, z: -10 }, Math.PI, { hp: 90 });
    e.sense(player.pos, 'sound', 'player', dir);
    return run(dir, 30, () => e.state === 'windup' || (e.hunt?.phase === 'coil'));
  };
  const h = reachT('bladeHunter');
  const s = reachT('shambler');
  assert.ok(h < s * 0.6, `hunter ${h.toFixed(1)} s, shambler ${s.toFixed(1)} s`);
});

test('a freeze holds within 5 cm for 0.3 to 0.6 s, then goes straight into a burst', () => {
  const { dir, e } = faceOff(8, { edit: (r) => ((r.hunt.freeze.chance = 1), (r.hunt.burst.interval = [0.5, 0.5])) });
  run(dir, 4, () => e.hunt!.phase === 'freeze');
  assert.equal(e.hunt!.phase, 'freeze');
  // Let the speed it carried in die away (the freeze stops hard), then watch it hold.
  run(dir, 0.15);
  const at = e.position.clone();
  let drift = 0;
  const held = run(dir, 1, () => e.hunt!.phase !== 'freeze', () => (drift = Math.max(drift, Math.hypot(e.position.x - at.x, e.position.z - at.z))));
  assert.ok(drift < 0.05, `drifted ${(drift * 100).toFixed(1)} cm`);
  assert.ok(held + 0.15 >= 0.3 - 1e-6 && held + 0.15 <= 0.6 + 1 / 30, `held ${(held + 0.15).toFixed(2)} s`);
  assert.equal(e.hunt!.phase, 'burst', 'straight into a burst');
});

test('the weave never leaves a corridor too narrow to step aside in', () => {
  // A 1.6 m wide, 18 m long corridor along Z.
  const boxes = [
    { min: [-10, -0.2, -10] as [number, number, number], max: [10, 0, 10] as [number, number, number] },
    { min: [-10, 0, -10] as [number, number, number], max: [-0.8, 3, 10] as [number, number, number] },
    { min: [0.8, 0, -10] as [number, number, number], max: [10, 3, 10] as [number, number, number] },
  ];
  const colliders = new BoxColliders(boxes);
  const nav = new NavGraph({ world: colliders, nodes: gridNodes(colliders, { minX: -0.6, maxX: 0.6, minZ: -9, maxZ: 9, maxY: 0.4 }, 0.6) });
  const { dir, e } = faceOff(0, { world: { colliders, nav } as never });
  e.motor.z = -8;
  e.position.z = -8;
  const player = dir.targets[0]! as ReturnType<typeof stubTarget>;
  player.pos.set(0, 0, 8);
  let worst = 0;
  run(dir, 8, () => e.state === 'windup', () => (worst = Math.max(worst, Math.abs(e.motor.x))));
  assert.ok(worst <= 0.8 - 0.3 + 1e-3, `strayed to x ${worst.toFixed(2)}`);
  assert.ok(e.motor.z > 4, `kept closing (z ${e.motor.z.toFixed(1)})`);
});

// ------------------------------------------------------------------ hard stop and windup (task 4.2)

test('the windup lasts at least 0.45 s on Story, Standard and Survival', () => {
  for (const d of ['story', 'standard', 'survival'] as const) {
    const { dir, e } = faceOff(1.3, { difficulty: d, edit: (r) => (r.hunt.lunge.chance = 0) });
    run(dir, 3, () => e.state === 'windup');
    assert.equal(e.state, 'windup', d);
    const t = run(dir, 2, () => e.state !== 'windup');
    assert.ok(t >= 0.45 - 1e-6, `${d}: wound up for ${t.toFixed(2)} s`);
  }
});

test('out of a burst it stops hard into the windup', () => {
  const { dir, e } = faceOff(9, { edit: (r) => ((r.hunt.lunge.chance = 0), (r.hunt.freeze.chance = 0), (r.hunt.burst.interval = [0.2, 0.2])) });
  run(dir, 6, () => e.state === 'windup');
  assert.equal(e.state, 'windup');
  const v0 = e.body.speed;
  run(dir, 0.3);
  assert.ok(e.body.speed < 0.1, `from ${v0.toFixed(1)} m/s it is down to ${e.body.speed.toFixed(2)} m/s in 0.3 s`);
});

// ------------------------------------------------------------------ the lunge (task 4.3, design D4)

const LUNGE_ONLY = (r: any): void => {
  r.hunt.lunge.chance = 1;
  r.hunt.burst.interval = [99, 99];
  r.attack.range = 0.5;
};

test('a lunge at a target standing still 2 m away lands within 0.9 s of the coil and hurts', () => {
  const { dir, player, e, events } = faceOff(2, { edit: LUNGE_ONLY });
  const cues: string[] = [];
  events.on('enemy:hunt', (h) => cues.push(h.phase));
  run(dir, 2, () => e.hunt!.phase === 'coil');
  assert.equal(e.hunt!.phase, 'coil');
  assert.deepEqual(cues, ['lunge'], 'it shrieks as it coils');
  const t = run(dir, 2, () => player.hits.length > 0);
  assert.ok(player.hits.length === 1 && t <= 0.9, `hit after ${t.toFixed(2)} s`);
  assert.equal(player.hits[0]!.amount, TABLE.bladeHunter.hunt!.lunge.damage);
});

test('it covers at most 2.5 m in at most 0.5 s, and does not turn after its target', () => {
  const { dir, player, e } = faceOff(2.4, { edit: LUNGE_ONLY });
  run(dir, 2, () => e.hunt!.phase === 'coil');
  const from = e.position.clone();
  // Jay steps 1.5 m to the side during the coil.
  player.pos.set(1.5, 0, 0);
  run(dir, 2, () => e.hunt!.phase === 'leap');
  const leapFrom = e.position.clone();
  const flight = run(dir, 1, () => e.hunt!.phase !== 'leap');
  assert.ok(flight <= 0.5, `flew for ${flight.toFixed(2)} s`);
  assert.ok(e.position.distanceTo(from) <= 2.5, `covered ${e.position.distanceTo(from).toFixed(2)} m`);
  assert.ok(Math.abs(e.position.x - leapFrom.x) < 0.05, 'the leap kept its heading');
  assert.equal(player.hits.length, 0, 'the sidestep beat it');
});

test('no lunge starts at a target more than 1.2 m above or below', () => {
  const { dir, player, e } = faceOff(2, { edit: LUNGE_ONLY });
  player.pos.set(0, 1.5, 0);
  e.memory.sense(player.pos, 'sound', 'player');
  let coiled = false;
  run(dir, 3, undefined, () => (coiled ||= e.hunt!.phase === 'coil'));
  assert.equal(coiled, false);
});

// ------------------------------------------------------------------ flinch and stagger (task 4.4, design D7)

test('a pistol round mid-burst: it flinches and is still running at its target within 0.2 s', () => {
  const { dir, e } = faceOff(10, { edit: (r) => ((r.hunt.freeze.chance = 0), (r.hunt.burst.interval = [0.1, 0.1]), (r.hunt.burst.seconds = [2, 2])) });
  run(dir, 3, () => e.hunt!.phase === 'burst' && e.body.speed > 3.4);
  shoot(dir, e, 'torso');
  assert.notEqual(e.state, 'stagger');
  let low = Infinity;
  run(dir, 0.2, undefined, () => (low = Math.min(low, e.body.speed)));
  assert.equal(e.hunt!.phase, 'burst', 'still bursting');
  assert.ok(e.body.speed > 3, `running at ${e.body.speed.toFixed(1)} m/s (lowest ${low.toFixed(1)})`);
});

test('a hit at or above its heavy-hit damage staggers it', () => {
  const { dir, e } = faceOff(6);
  run(dir, 0.5);
  shoot(dir, e, 'torso', 2 * TABLE.bladeHunter.hunt!.flinch.heavyDamage);
  assert.equal(e.state, 'stagger');
});

test('a magazine of pistol rounds at the fastest rate staggers it at most once in any 2 s', () => {
  const { dir, e } = faceOff(8);
  run(dir, 0.5);
  const staggers: number[] = [];
  let t = 0;
  let next = 0;
  let was = false;
  run(dir, 2.9, undefined, () => {
    t += 1 / 60;
    if (t >= next && next < 12 * 0.24) {
      next += 0.24;
      shoot(dir, e, 'torso');
    }
    const now = e.state === 'stagger';
    if (now && !was) staggers.push(t);
    was = now;
  });
  assert.ok(staggers.length >= 1 && staggers.length <= 2, `${staggers.length} staggers`);
  for (let i = 1; i < staggers.length; i++) assert.ok(staggers[i]! - staggers[i - 1]! >= 2 - 1e-6);
});

test('a single pistol round during its windup does not stop the swipe', () => {
  const { dir, player, e } = faceOff(1.3, { edit: (r) => (r.hunt.lunge.chance = 0) });
  run(dir, 3, () => e.state === 'windup');
  run(dir, 0.1);
  shoot(dir, e, 'upperArm_R');
  run(dir, 1, () => player.hits.length > 0);
  assert.equal(player.hits.length, 1, 'the swipe landed');
});

test('a severed limb staggers it', () => {
  const { dir, e } = faceOff(6);
  run(dir, 0.5);
  let staggered = false;
  // One round every 0.6 s: never adding up to a heavy hit, so only the lost forearm staggers it.
  for (let i = 0; i < 4 && !staggered; i++) {
    shoot(dir, e, 'foreArm_L');
    staggered = e.state === 'stagger';
    if (!staggered) run(dir, 0.6);
  }
  assert.ok(e.body.damage.isSevered('foreArm_L') && staggered);
});

// ------------------------------------------------------------------ the vent landing (task 4.5, design D6)

test('out of the R06 vent it falls tucked, lands, stands within 1.0 s and runs at Jay within 0.5 s after', () => {
  const { dir, events } = hunterDirector({ world: room([{ min: [-10, 4, -10], max: [10, 4.12, 10] }]) });
  const player = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(player);
  dir.setSpawns([{ id: 'r06_duct', pos: [-2.6, 3.3, 0], kind: 'ceiling', group: 'r06_cover', active: false, variant: 'bladeHunter', look: 'lab_creature', infection: 2, hp: 90, start: 'drop' }]);
  let landedAt = -1;
  let t = 0;
  events.on('enemy:landed', () => (landedAt = t));
  dir.spawnGroup('r06_cover');
  run(dir, 1 / 60);
  const e = dir.list[0]!;
  assert.equal(e.body.idlePose === 'shamble' || e.body.state === 'playingDead', true);
  run(dir, 3, () => landedAt >= 0, () => (t += 1 / 60));
  assert.ok(landedAt > 0);
  const stood = run(dir, 2, () => e.body.state === 'alive', () => (t += 1 / 60));
  assert.ok(stood <= 1.0, `on its feet ${stood.toFixed(2)} s after landing`);
  const ran = run(dir, 1, () => e.body.speed >= 3.5);
  assert.ok(ran <= 0.5, `running at 3.5 m/s ${ran.toFixed(2)} s after standing`);
  assert.equal(e.hunt!.phase, 'burst');
});

test('a shambler or lab_creature drop still falls as a corpse and unfolds at its old pace', () => {
  const { dir } = director(room([{ min: [-10, 4, -10], max: [10, 4.12, 10] }]));
  dir.addTarget(stubTarget('player', [0, 0, 8], { grabbable: false }));
  const e = dir.spawn('shambler', { x: -2.6, y: 3.3, z: 0 }, 0, { look: 'lab_creature', hp: 90, start: 'drop' });
  assert.equal(e.body.lyingAs, 'corpseProne');
  run(dir, 3, () => e.state !== 'dropping');
  const stood = run(dir, 4, () => e.body.state === 'alive');
  assert.ok(stood > 1.5, `unfolded in ${stood.toFixed(2)} s, as before`);
});

// ------------------------------------------------------------------ shrieks (task 5.2, design D8)

test('two bursts 1.5 s apart shriek once; a third 2.5 s after the first shrieks again', async () => {
  const { HuntShrieks } = await import('./huntShrieks.ts');
  const s = new HuntShrieks();
  assert.equal(s.cue('r06_duct', 'burst', 10), 'bladeShriekBurst');
  assert.equal(s.cue('r06_duct', 'burst', 11.5), null);
  assert.equal(s.cue('other', 'burst', 11.5), 'bladeShriekBurst', 'each enemy has its own gap');
  assert.equal(s.cue('r06_duct', 'burst', 12.5), 'bladeShriekBurst');
});

test('the lunge shriek plays when it coils, before it leaves the ground, even right after a burst shriek', async () => {
  const { HuntShrieks } = await import('./huntShrieks.ts');
  const shrieks = new HuntShrieks();
  const { dir, events, e } = faceOff(2.2, { edit: LUNGE_ONLY });
  let t = 0;
  const played: Array<{ sound: string; t: number }> = [];
  events.on('enemy:hunt', (h) => {
    const sound = shrieks.cue(h.id, h.phase, t);
    if (sound) played.push({ sound, t });
  });
  shrieks.cue(e.id, 'burst', 0);
  run(dir, 3, () => e.hunt!.phase === 'leap', () => (t += 1 / 60));
  const lunge = played.find((p) => p.sound === 'bladeShriekLunge');
  assert.ok(lunge, 'a lunge shriek played');
  assert.ok(t - lunge.t >= 0.35 - 1e-6, `it shrieked ${(t - lunge.t).toFixed(2)} s before take-off`);
});
