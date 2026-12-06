import { test } from 'node:test';
import assert from 'node:assert/strict';
import { director, run, STUB_GORE, stubTarget } from './enemyTestKit.ts';
import type { SpawnRequest } from './spawner.ts';
import type { EnemyDirector } from './enemyDirector.ts';

/** Count the gore system's calls while `fn` runs (a pre-severed limb throws, spurts and pools nothing). */
function goreCalls(fn: () => void): number {
  const g = STUB_GORE as unknown as Record<string, (...a: unknown[]) => void>;
  const names = ['burst', 'chunks', 'pool', 'spurt', 'addDebris'];
  const saved = names.map((n) => g[n]!);
  let calls = 0;
  for (const n of names) g[n] = () => void calls++;
  try {
    fn();
  } finally {
    names.forEach((n, i) => (g[n] = saved[i]!));
  }
  return calls;
}

/** Spawn one enemy from a level point, as the spawner hands it to the director. */
function spawnPoint(dir: EnemyDirector, point: SpawnRequest['point']): ReturnType<EnemyDirector['spawn']> {
  (dir as unknown as { spawnFrom(r: SpawnRequest): void }).spawnFrom({ point, index: 0, group: null, variant: point.variant ?? 'shambler' });
  return dir.list[dir.list.length - 1]!;
}

test('missingLimbs: a one-armed rusher spawns at full HP with its stump, no debris or spurt, and cannot grab', () => {
  const { dir } = director();
  let e!: ReturnType<EnemyDirector['spawn']>;
  const calls = goreCalls(() => {
    e = spawnPoint(dir, { id: 'kerrigan', pos: [0, 0, 0], kind: 'floor', variant: 'rusher', hp: 105, missingLimbs: ['upperArm_L'] });
  });
  assert.equal(calls, 0, 'nothing thrown, spurted or pooled at spawn');
  assert.ok(e.body.damage.isSevered('upperArm_L') && e.body.damage.isSevered('foreArm_L'));
  assert.equal(e.body.damage.baseHp, 105);
  assert.equal(e.body.damage.hpOf('torso'), e.body.damage.maxHp.torso);
  assert.equal(e.body.locomotion.canGrabL, false);
  assert.equal(e.body.locomotion.mode, 'walk');
  assert.equal(e.body.limbAttached('L', true), false, 'the left arm is gone from the body');
  assert.equal(e.body.limbAttached('R', true), true);
  assert.equal(e.alive, true);
});

test('alert: the spawn hears the player at once and comes for him', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  const e = spawnPoint(dir, { id: 'a', pos: [0, 0, -8], kind: 'floor', variant: 'rusher', alert: true });
  assert.notEqual(e.state, 'dormant');
  assert.equal(e.target?.id, 'player');
  run(dir, 1);
  assert.equal(e.state, 'chase');
  const quiet = spawnPoint(dir, { id: 'q', pos: [6, 0, -8], kind: 'floor', variant: 'rusher' });
  assert.equal(quiet.state, 'dormant', 'a floor spawn without alert still waits');
});

test('charge: an alerted rusher runs at its charge speed on the running gait until it strikes, then is an ordinary rusher', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  dir.rng.chance = () => false;
  const e = spawnPoint(dir, { id: 'k', pos: [0, 0, -8], kind: 'floor', variant: 'rusher', alert: true, charge: 4.2, missingLimbs: ['upperArm_L'] });
  assert.equal(e.charging, true);
  let from = 0;
  let timed = 0;
  let ran = 0;
  let lurchy = 0;
  let chaseT = 0;
  run(dir, 10, () => e.state === 'windup', () => {
    e.sense(p.pos, 'sound', 'player', dir);
    if (e.state !== 'chase') return;
    chaseT += 1 / 60;
    if (chaseT < 0.6) return;
    if (timed === 0) from = e.motor.z;
    timed += 1 / 60;
    if (e.body.run) ran++;
    if (e.body.speedScale < 2) lurchy++;
  });
  assert.equal(e.state, 'windup', 'it reached Jay and struck');
  const speed = (e.motor.z - from) / timed;
  assert.ok(speed > 3.4, `charged at ${speed.toFixed(2)} m/s (an ordinary rusher manages under 2)`);
  assert.ok(ran > 0 && lurchy === 0, 'the whole charge on the running gait, no walking pause');
  assert.equal(e.charging, false, 'the strike ends the charge');
  run(dir, 3, undefined, () => e.sense(p.pos, 'sound', 'player', dir));
  assert.equal(e.body.run, false, 'back to the shamble after the opening charge');
});

test('charge: a stagger ends it for good', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  const e = spawnPoint(dir, { id: 'k', pos: [0, 0, -8], kind: 'floor', variant: 'rusher', alert: true, charge: 4.2 });
  run(dir, 1, undefined, () => e.sense(p.pos, 'sound', 'player', dir));
  assert.equal(e.charging, true);
  e.stagger(0.5, dir);
  run(dir, 2, undefined, () => e.sense(p.pos, 'sound', 'player', dir));
  assert.equal(e.charging, false);
  assert.equal(e.body.run, false);
});

// enemy-encounters, "A scene can alert a spawn group at once".
test('alertGroup: wakes every dormant member toward the player, ignores the dead, and ends a cleared group quietly', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  dir.setSpawns([
    { id: 'w_a', pos: [0, 0, -8], kind: 'floor', group: 'workers', active: false },
    { id: 'w_b', pos: [3, 0, -8], kind: 'floor', group: 'workers', active: false },
    { id: 'w_c', pos: [-3, 0, -8], kind: 'floor', group: 'workers', active: false },
    { id: 'o_a', pos: [8, 0, -8], kind: 'floor', group: 'others', active: false },
  ]);
  assert.equal(dir.spawnGroup('workers'), true);
  assert.equal(dir.spawnGroup('others'), true);
  run(dir, 0.5);
  const [a, b, c] = ['w_a', 'w_b', 'w_c'].map((id) => dir.list.find((e) => e.id === id)!);
  const other = dir.list.find((e) => e.id === 'o_a')!;
  for (const e of [a!, b!, c!, other]) assert.equal(e.state, 'dormant', `${e.id} waits`);
  b!.body.hurt('torso', 1e6);
  run(dir, 0.2);
  assert.equal(b!.state, 'dead');
  assert.equal(a!.state, 'dormant', 'a death elsewhere in the group wakes nobody');
  const count = dir.list.length;
  assert.equal(dir.alertGroup('workers'), true);
  for (const e of [a!, c!]) {
    assert.notEqual(e.state, 'dormant', `${e.id} turns on the player`);
    assert.equal(e.target?.id, 'player');
  }
  assert.equal(b!.state, 'dead', 'the dead stay dead');
  assert.equal(other.state, 'dormant', 'another group is left alone');
  assert.equal(dir.list.length, count, 'nobody is spawned');
  run(dir, 6, () => a!.state === 'chase');
  assert.equal(a!.state, 'chase', 'after the groan, the chase');
  // Alerting again, with members already hunting, carries on without error; a cleared group does nothing.
  assert.equal(dir.alertGroup('workers'), true);
  for (const e of [a!, c!]) e.body.hurt('torso', 1e6);
  run(dir, 0.2);
  assert.equal(dir.groupCleared('workers'), true);
  assert.equal(dir.alertGroup('workers'), true);
  assert.equal(dir.list.length, count);
  assert.equal(dir.alertGroup('nobody'), false, 'an unknown group is reported');
});
