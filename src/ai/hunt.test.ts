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

test('a shambler or lab_creature drop still falls as a corpse and unfolds at its old pace', () => {
  const { dir } = director(room([{ min: [-10, 4, -10], max: [10, 4.12, 10] }]));
  dir.addTarget(stubTarget('player', [0, 0, 8], { grabbable: false }));
  const e = dir.spawn('shambler', { x: -2.6, y: 3.3, z: 0 }, 0, { look: 'lab_creature', hp: 90, start: 'drop' });
  assert.equal(e.body.lyingAs, 'corpseProne');
  run(dir, 3, () => e.state !== 'dropping');
  const stood = run(dir, 4, () => e.body.state === 'alive');
  assert.ok(stood > 1.5, `unfolded in ${stood.toFixed(2)} s, as before`);
});

// ------------------------------------------------------------------ the one shriek (ep01-playthrough-audit D11)

test('a hunter that drops, gets up, bursts twice and lunges shrieks exactly once, and once again after a reset', async () => {
  const { HuntShrieks } = await import('./huntShrieks.ts');
  const shrieks = new HuntShrieks();
  const { dir, events } = hunterDirector({ edit: (r) => ((r.hunt.freeze.chance = 0), (r.hunt.burst.interval = [0.4, 0.4]), (r.hunt.burst.seconds = [0.5, 0.5])) });
  const player = stubTarget('player', [0, 0, 6], { grabbable: false });
  dir.addTarget(player);
  const e = dir.spawn('bladeHunter', { x: 0, y: 3.2, z: 0 }, 0, { hp: 90, start: 'drop' });
  const cues: string[] = [];
  const played: string[] = [];
  events.on('enemy:hunt', (h) => {
    cues.push(h.phase);
    const sound = shrieks.cue(h.id, h.phase);
    if (sound) played.push(sound);
  });
  run(dir, 14, undefined, () => {
    // Once it is up and has burst, put Jay where it coils for a lunge.
    if (cues.filter((c) => c === 'burst').length >= 2 && !cues.includes('lunge')) player.pos.set(0, 0, e.position.z + 2.2);
    if (cues.filter((c) => c === 'burst').length >= 2 && cues.includes('lunge')) player.pos.set(0, 0, 40);
  });
  assert.ok(cues.filter((c) => c === 'burst').length >= 2, `it burst at least twice (${cues.join(',')})`);
  assert.ok(cues.includes('lunge'), `it coiled for a lunge (${cues.join(',')})`);
  assert.deepEqual(played, ['bladeShriekBurst'], 'one shriek in all');
  shrieks.reset();
  assert.equal(shrieks.cue(e.id, 'burst'), 'bladeShriekBurst', 'one again after a reset');
  assert.equal(shrieks.cue(e.id, 'burst'), null);
  assert.equal(shrieks.cue(e.id, 'lunge'), null);
});

test('a lunge cue never shrieks, even from an enemy that has not shrieked yet', async () => {
  const { HuntShrieks } = await import('./huntShrieks.ts');
  const shrieks = new HuntShrieks();
  assert.equal(shrieks.cue('a', 'lunge'), null);
  assert.equal(shrieks.cue('a', 'burst'), 'bladeShriekBurst', 'its first burst still does');
  assert.equal(shrieks.cue('b', 'burst'), 'bladeShriekBurst', 'each enemy has its own');
});
