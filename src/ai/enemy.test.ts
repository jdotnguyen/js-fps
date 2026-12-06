import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SLAM, slamFalloff } from '../actors/slam.ts';
import { GRAB_BREAK_DAMAGE } from './enemy.ts';
import { director, room, run, stubTarget } from './enemyTestKit.ts';

const kinds = (log: Array<[string, unknown]>, name: string): unknown[] => log.filter(([n]) => n === name).map(([, p]) => p);

test('a pistol head hit still counts toward a shambler kill after decapitation', () => {
  const { dir } = director();
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -2.5 }, Math.PI);
  const origin = new THREE.Vector3(0, 1.5, 0);
  const view = new THREE.Vector3(0, 0, -1);
  const point = new THREE.Vector3(0, 1.5, -2.5);
  dir.raycast = () => ({ humanoid: e.body, joint: 'head', region: 'head', distance: 2.5, point });
  dir.playerShot('pistol', origin, view, 0);
  assert.equal(e.body.damage.isSevered('head'), true);
  assert.equal(e.body.damage.hpOf('torso'), 72);

  dir.raycast = () => ({ humanoid: e.body, joint: 'chest', region: 'torso', distance: 2.5, point });
  for (let shots = 0; shots < 3; shots++) {
    dir.playerShot('pistol', origin, view, 0);
  }
  assert.equal(e.body.damage.hpOf('torso'), 18);
  dir.playerShot('pistol', origin, view, 0);
  assert.equal(e.body.damage.causeOfDeath, 'torso');
});

test('a close shotgun shell can kill a shambler through its head or chest', () => {
  for (const region of ['head', 'torso'] as const) {
    const { dir } = director();
    const e = dir.spawn('shambler', { x: 0, y: 0, z: -2.5 }, Math.PI);
    const point = new THREE.Vector3(0, 1.5, -2.5);
    let rays = 0;
    dir.raycast = () => ++rays <= 5 && !e.body.damage.isSevered('head')
      ? { humanoid: e.body, joint: region === 'head' ? 'head' : 'spine', region, distance: 2.5, point }
      : null;

    const report = dir.playerShot('shotgun', new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), 0);
    assert.equal(report.bodyHits, 5);
    assert.equal(e.body.damage.causeOfDeath, 'torso');
    assert.equal(e.body.damage.isSevered('head'), region === 'head');
  }
});

test('two close chest blasts kill a Standard blade hunter', () => {
  const { dir } = director();
  const e = dir.spawn('bladeHunter', { x: 0, y: 0, z: -2.5 }, Math.PI);
  const origin = new THREE.Vector3(0, 1.5, 0);
  const view = new THREE.Vector3(0, 0, -1);
  const point = new THREE.Vector3(0, 1.5, -2.5);
  dir.raycast = () => ({ humanoid: e.body, joint: 'spine', region: 'torso', distance: 2.5, point });

  dir.playerShot('shotgun', origin, view, 0);
  assert.equal(e.body.damage.hpOf('torso'), 20);
  dir.playerShot('shotgun', origin, view, 0);
  assert.equal(e.body.damage.dead, true);
});

test('dormant -> alerted -> chase -> windup -> swipe -> recover, damaging the target', () => {
  const { dir, log } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -6 }, 0); // heading 0 faces -Z: back to the player
  run(dir, 1);
  assert.equal(e.state, 'dormant', 'behind it, 6 m: not seen');
  // Step into view.
  e.body.setHeading(Math.PI);
  const seen: string[] = [];
  run(dir, 12, () => p.hits.length > 0, () => {
    if (seen.at(-1) !== e.state) seen.push(e.state);
  });
  assert.deepEqual(seen.slice(0, 4), ['dormant', 'alerted', 'chase', 'windup']);
  assert.equal(p.hits[0]!.kind, 'swipe');
  assert.equal(p.hits[0]!.amount, 15);
  assert.equal(e.state, 'recover');
  assert.equal(kinds(log, 'combat:first').length, 1);
  assert.equal(kinds(log, 'enemy:alerted').length, 1);
  assert.equal(kinds(log, 'enemy:attack').length, 1);
});

test('a swipe reports the arm that struck (player-hit-feedback)', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  dir.rng.chance = () => false; // with both arms: the right one
  dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
  run(dir, 6, () => p.hits.length > 0);
  assert.equal(p.hits[0]?.kind, 'swipe');
  assert.equal(p.hits[0]?.side, 'R');
});

test('a staggered body does not start an attack; stagger then resumes the chase', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
  run(dir, 2, () => e.state === 'chase');
  dir.staggerEnemy(e, 0.9);
  assert.equal(e.state, 'stagger');
  assert.ok(e.body.staggered);
  run(dir, 0.8);
  assert.equal(e.state, 'stagger');
  assert.equal(p.hits.length, 0);
  run(dir, 3, () => e.state === 'windup');
  assert.equal(e.state, 'windup');
});

test('hearing a gunshot alerts a dormant enemy facing away; alert spreads within 6 m', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 6], { grabbable: false });
  p.light = false;
  dir.addTarget(p);
  const a = dir.spawn('shambler', { x: 0, y: 0, z: -4 }, 0);
  const b = dir.spawn('shambler', { x: 4, y: 0, z: -7 }, 0);
  const far = dir.spawn('shambler', { x: -9, y: 0, z: -9 }, 0);
  far.body.setHeading(0);
  run(dir, 0.5);
  assert.equal(a.state, 'dormant');
  dir.noise('footstep', p.pos, 'player');
  run(dir, 0.1);
  assert.equal(a.state, 'dormant', 'footsteps carry 4 m');
  dir.noise('gunshot', p.pos, 'player');
  assert.equal(a.state, 'alerted');
  assert.equal(a.memory.targetId, 'player');
  assert.equal(b.state, 'alerted', 'heard it too (or was told)');
  run(dir, 3);
  assert.ok(a.state === 'chase' || a.state === 'windup');
});

test('grab: the player is held and hurt, mashing free staggers the grabber', () => {
  const { dir, log } = director();
  const p = stubTarget('player', [0, 0, 0]);
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
  dir.rng.chance = () => true; // always grab
  run(dir, 4, () => e.state === 'grab');
  assert.equal(e.state, 'grab');
  assert.ok(p.grabbed);
  assert.equal(dir.grabber, e);
  run(dir, 1);
  const held = p.hits.filter((h) => h.kind === 'grab').reduce((s, h) => s + h.amount, 0);
  assert.ok(Math.abs(held - 8) < 2.1, `8 damage per second while held (got ${held})`);
  // The player mashes free.
  p.grabbed = false;
  run(dir, 0.1);
  assert.equal(e.state, 'stagger');
  assert.equal(dir.grabber, null);
  assert.deepEqual(kinds(log, 'enemy:grabReleased'), [{ id: e.id, reason: 'escaped' }]);
});

test('grab: a teammate shooting the grabber off releases the player', () => {
  const { dir, log } = director();
  const p = stubTarget('player', [0, 0, 0]);
  const mate = stubTarget('engineer', [3, 0, 3]);
  dir.addTarget(p);
  dir.addTarget(mate);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
  dir.rng.chance = () => true;
  run(dir, 4, () => e.state === 'grab');
  assert.ok(dir.list.some((x) => x.grabbing));
  // Squad API: find the grabber, shoot its arm.
  const grabber = dir.list.find((x) => x.grabbing)!;
  grabber.body.group.updateMatrixWorld(true);
  const arm = grabber.body.jointWorld('foreArm_R');
  const from = new THREE.Vector3(arm.x + 3, arm.y, arm.z);
  const rayDir = arm.clone().sub(from).normalize();
  let freed = false;
  for (let i = 0; i < 6 && !freed; i++) {
    const hit = dir.raycast(from, rayDir, 10);
    assert.ok(hit, 'the arm is hittable');
    dir.applyHit(hit, 18, rayDir, 'engineer');
    freed = !p.grabbed;
  }
  assert.ok(freed);
  assert.equal(dir.grabber, null);
  assert.ok(kinds(log, 'enemy:grabReleased').some((r) => (r as { reason: string }).reason === 'shot'));
  assert.ok(GRAB_BREAK_DAMAGE > 0);
});

test('play-dead: lies still, wakes when the player comes within 3 m', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('playDead', { x: 0, y: 0, z: 0 }, 0);
  assert.equal(e.body.state, 'playingDead');
  run(dir, 2);
  assert.equal(e.state, 'playDead', 'in plain view 8 m away it stays down');
  p.pos.set(0, 0, 2.5);
  run(dir, 0.3);
  assert.equal(e.state, 'waking');
  run(dir, 3, () => e.state === 'chase');
  assert.equal(e.body.state, 'alive');
  assert.ok(e.state === 'chase' || e.state === 'windup');
});

test('play-dead: wakes behind a player who walks past and looks away', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 5], { grabbable: false });
  p.facing.set(0, 0, -1); // looking at it
  dir.addTarget(p);
  const e = dir.spawn('playDead', { x: 0, y: 0, z: 0 }, 0);
  run(dir, 1);
  assert.equal(e.state, 'playDead');
  p.facing.set(0, 0, 1); // turned away, still 5 m off
  run(dir, 0.3);
  assert.equal(e.state, 'waking');
});

test('play-dead: being shot wakes it', () => {
  const { dir } = director();
  dir.addTarget(stubTarget('player', [0, 0, 12], { grabbable: false }));
  const e = dir.spawn('playDead', { x: 0, y: 0, z: 0 }, 0);
  run(dir, 0.5);
  e.body.group.updateMatrixWorld(true);
  const chest = e.body.jointWorld('chest');
  const from = chest.clone().add(new THREE.Vector3(0, 2, 0));
  const hit = dir.raycast(from, new THREE.Vector3(0, -1, 0), 5);
  assert.ok(hit);
  dir.applyHit(hit, 18, new THREE.Vector3(0, -1, 0), 'player');
  assert.equal(e.state, 'waking');
});

test('hero: walks in, slams through tryAttack; falloff damage and knockback to player and squad', () => {
  const { dir, log } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  const mate = stubTarget('medic', [0.9, 0, 0.3]);
  dir.addTarget(p);
  dir.addTarget(mate);
  const h = dir.spawn('hero', { x: 0, y: 0, z: -4 }, Math.PI);
  run(dir, 10, () => kinds(log, 'enemy:slam').length > 0);
  assert.equal(kinds(log, 'enemy:slam').length, 1);
  assert.ok(p.hits.some((x) => x.kind === 'slam'), 'player hit');
  const ph = p.hits.find((x) => x.kind === 'slam')!;
  assert.ok(ph.amount > 0 && ph.amount <= SLAM.damage);
  assert.ok(p.knocked.length === 1 && p.knocked[0]!.speed > 0);
  const at = kinds(log, 'enemy:slam')[0] as { x: number; z: number };
  const mateFalloff = slamFalloff(Math.hypot(mate.pos.x - at.x, mate.pos.z - at.z));
  assert.equal(mate.hits.some((x) => x.kind === 'slam'), mateFalloff > 0, 'squad in reach takes it too');
  assert.equal(h.hero, true);
});

test('difficulty scales enemy HP at spawn', () => {
  const { dir } = director(room(), { enemyHp: 1.25 });
  const e = dir.spawn('shambler', { x: 0, y: 0, z: 0 }, 0);
  assert.equal(e.body.damage.baseHp, 56.25);
  const h = dir.spawn('hero', { x: 3, y: 0, z: 0 }, 0);
  assert.equal(h.body.damage.baseHp, 225);
});

test('shove pushes and staggers enemies in the cone; shotgun blasts knock back', () => {
  const { dir } = director();
  dir.addTarget(stubTarget('player', [0, 0, 0], { grabbable: false }));
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -1.1 }, Math.PI);
  const off = dir.spawn('shambler', { x: 3, y: 0, z: 2 }, Math.PI);
  run(dir, 0.2);
  const z0 = e.motor.z;
  assert.equal(dir.shove([0, 1.6, 0], [0, 0, -1], 1.4, 70, 5, 1.5), 1);
  assert.equal(e.state, 'stagger');
  assert.ok(e.motor.z < z0, 'pushed away');
  assert.notEqual(off.state, 'stagger');
  // Shotgun at point blank, aimed at the chest.
  run(dir, 2);
  e.body.group.updateMatrixWorld(true);
  const eye = new THREE.Vector3(0, 1.6, 1);
  const chest = e.body.jointWorld('chest');
  const view = chest.clone().sub(eye).normalize();
  let k = 0;
  const report = dir.playerShot('shotgun', eye, view, 1, () => ((k = (k * 9301 + 49297) % 233280) / 233280));
  assert.ok(report.bodyHits >= 3, `pellets on the body: ${report.bodyHits}`);
  assert.equal(e.state, 'stagger');
});

test('dead enemies report enemy:died; corpses are capped', () => {
  const { dir, log } = director();
  const e = dir.spawn('shambler', { x: 0, y: 0, z: 0 }, 0);
  e.body.hurt('torso', 1e6);
  run(dir, 0.1);
  assert.equal(e.state, 'dead');
  assert.equal(e.body.state, 'dead');
  assert.equal(kinds(log, 'enemy:died').length, 1);
  for (let i = 0; i < 20; i++) dir.spawn('shambler', { x: -8 + (i % 8) * 2, y: 0, z: -8 + Math.floor(i / 8) * 2 }, 0).body.hurt('torso', 1e6);
  run(dir, 0.1);
  assert.equal(dir.list.filter((x) => !x.alive).length, 16);
});

/** Shoot a joint of an enemy from the side until `done`. */
function shootJoint(dir: ReturnType<typeof director>['dir'], e: ReturnType<ReturnType<typeof director>['dir']['spawn']>, joint: Parameters<typeof e.body.jointWorld>[0], done: () => boolean): void {
  for (let i = 0; i < 12 && !done(); i++) {
    e.body.group.updateMatrixWorld(true);
    const at = e.body.jointWorld(joint);
    if (joint === 'head') at.y += 0.09;
    // Heads from above (the hunch puts the chest beside the head), limbs from the side.
    const from = at.clone().add(joint === 'head' ? new THREE.Vector3(0, 2, 0) : new THREE.Vector3(3, 0.05, 0));
    const ray = at.clone().sub(from).normalize();
    const hit = dir.raycast(from, ray, 6);
    if (hit) dir.applyHit(hit, 18, ray, 'player');
    run(dir, 0.05);
  }
}

test('crawl: a lost leg drops it into a crawl; it still comes on and bites low and close', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0]);
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -5 }, Math.PI);
  run(dir, 0.3);
  shootJoint(dir, e, 'shin_L', () => e.body.locomotion.mode !== 'walk');
  assert.equal(e.body.locomotion.mode, 'crawl');
  dir.rng.chance = () => true; // would grab if it could
  run(dir, 25, () => p.hits.length > 0);
  assert.ok(p.hits.length > 0, 'reached and attacked');
  assert.equal(p.hits[0]!.kind, 'bite');
  assert.equal(p.grabbed, false, 'crawlers never grab');
});

test('blind: with the head gone it no longer sees, but feels a target up close', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  dir.ignorePlayer = true;
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -4 }, Math.PI);
  run(dir, 0.2);
  shootJoint(dir, e, 'head', () => e.body.locomotion.blind || !e.alive);
  assert.ok(e.alive && e.body.locomotion.blind);
  e.memory.clear();
  e.setState('dormant');
  dir.ignorePlayer = false;
  run(dir, 1.5);
  assert.equal(e.state, 'dormant', 'cannot see the player 4 m ahead');
  p.pos.set(e.motor.x, 0, e.motor.z + 1.2);
  run(dir, 0.5);
  assert.notEqual(e.state, 'dormant');
});

test('player shots: walls stop the hitscan; the shot is heard', () => {
  const w = room([{ min: [-3, 0, -2.2], max: [3, 3, -2] }]);
  const { dir } = director(w);
  dir.addTarget(stubTarget('player', [0, 0, 0], { grabbable: false }));
  const e = dir.spawn('shambler', { x: 0, y: 0, z: -4 }, 0);
  run(dir, 0.2);
  e.body.group.updateMatrixWorld(true);
  const eye = new THREE.Vector3(0, 1.6, 0);
  const view = e.body.jointWorld('chest').sub(eye).normalize();
  const report = dir.playerShot('pistol', eye, view, 1, () => 0.5);
  assert.equal(report.bodyHits, 0);
  assert.ok(report.wall, 'hit the wall');
  assert.equal(e.body.damage.hpOf('torso'), e.body.damage.maxHp.torso);
  // No wall: it lands.
  const { dir: d2 } = director();
  d2.addTarget(stubTarget('player', [0, 0, 0], { grabbable: false }));
  const e2 = d2.spawn('shambler', { x: 0, y: 0, z: -4 }, 0);
  run(d2, 0.2);
  e2.body.group.updateMatrixWorld(true);
  const v2 = e2.body.jointWorld('chest').sub(eye).normalize();
  assert.equal(d2.playerShot('pistol', eye, v2, 1, () => 0.5).bodyHits, 1);
  assert.ok(e2.body.damage.hpOf('torso') < e2.body.damage.maxHp.torso);
  assert.equal(e2.state, 'alerted', 'shot from behind: it turns on the shooter');
});

test('reach: an enemy on a ceiling slab above Jay never winds up, hits or grabs him through it', () => {
  // A roof slab over the whole room at 4.00-4.12: the enemy stands on it, 1 m from Jay horizontally.
  const { dir } = director(room([{ min: [-10, 4, -10], max: [10, 4.12, 10] }]));
  const p = stubTarget('player', [0, 0, 0]);
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 1, y: 4.12, z: 0 }, Math.PI / 2);
  e.sense(p.pos, 'sound', 'player', dir);
  const states = new Set<string>();
  run(dir, 10, undefined, () => {
    states.add(e.state);
    e.sense(p.pos, 'sound', 'player', dir);
  });
  assert.ok(Math.abs(e.motor.y - 4.12) < 1e-3, `stayed on the slab (y ${e.motor.y})`);
  assert.ok(!states.has('windup'), `states: ${[...states].join(', ')}`);
  assert.equal(p.hits.length, 0);
  assert.equal(p.grabbed, false);
});

test('reach: Jay on a 1 m crate is still in reach of an enemy beside it', () => {
  const { dir } = director(room([{ min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] }]));
  const p = stubTarget('player', [0, 1, 0], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 1.1, y: 0, z: 0 }, Math.PI / 2);
  e.sense(p.pos, 'sound', 'player', dir);
  run(dir, 10, () => p.hits.length > 0, () => e.sense(p.pos, 'sound', 'player', dir));
  assert.ok(p.hits.length > 0, `no hit (state ${e.state})`);
});

// The rusher (openspec add-rusher-monster): fast pursuit, frequent lurches, health between a shambler's and a hero's, quick slashes.
test('rusher: spawns with its own tuning, tougher than a shambler and weaker than a hero', () => {
  const { dir, log } = director();
  const r = dir.spawn('rusher', { x: 0, y: 0, z: 0 }, 0);
  const s = dir.spawn('shambler', { x: 3, y: 0, z: 0 }, 0);
  const h = dir.spawn('hero', { x: -3, y: 0, z: 0 }, 0);
  assert.equal(r.variant, 'rusher');
  assert.equal(r.hero, false);
  assert.equal(r.body.damage.baseHp, 80);
  assert.ok(s.body.damage.baseHp < r.body.damage.baseHp && r.body.damage.baseHp < h.body.damage.baseHp);
  assert.ok(r.tuning.walk > s.tuning.walk, 'walks faster');
  assert.ok(r.tuning.attack.windup < s.tuning.attack.windup, 'winds up faster');
  assert.ok(r.tuning.attack.range > s.tuning.attack.range, 'reaches further');
  assert.ok(r.tuning.attack.grabChance < s.tuning.attack.grabChance, 'grabs less, slashes more');
  assert.ok(r.tuning.lurch[3] < s.tuning.lurch[2], 'lurches more often');
  assert.ok((kinds(log, 'enemy:spawned') as Array<{ variant: string }>).some((x) => x.variant === 'rusher'));
});

/** Metres per second covered in a steady chase toward a player 16 m away (lurches included). */
function chaseSpeed(variant: 'rusher' | 'shambler'): number {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 8], { grabbable: false });
  dir.addTarget(p);
  const e = dir.spawn(variant, { x: 0, y: 0, z: -8 }, Math.PI);
  e.sense(p.pos, 'sound', 'player', dir);
  let chaseT = 0;
  let from = 0;
  let to = 0;
  let timed = 0;
  run(dir, 12, () => e.motor.z > 3, () => {
    e.sense(p.pos, 'sound', 'player', dir);
    if (e.state !== 'chase') return;
    chaseT += 1 / 60;
    // Past the first half second (turning and getting up to speed).
    if (chaseT < 0.5) return;
    if (timed === 0) from = e.motor.z;
    to = e.motor.z;
    timed += 1 / 60;
  });
  assert.ok(timed > 0.5, `${variant} chased for ${timed.toFixed(2)} s`);
  return (to - from) / timed;
}

test('rusher: pursues at about twice a shambler\'s speed', () => {
  const rusher = chaseSpeed('rusher');
  const shambler = chaseSpeed('shambler');
  assert.ok(rusher > 1.4 && rusher < 2.0, `rusher ${rusher.toFixed(2)} m/s`);
  assert.ok(shambler > 0.6 && shambler < 1.0, `shambler ${shambler.toFixed(2)} m/s, as before the rusher`);
  assert.ok(rusher > 1.7 * shambler, `rusher ${rusher.toFixed(2)} vs shambler ${shambler.toFixed(2)} m/s`);
});

test('rusher: a quick slash, landing about half a second after the windup starts', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0], { grabbable: false });
  dir.addTarget(p);
  dir.rng.chance = () => false; // no grab: a slash
  const e = dir.spawn('rusher', { x: 0, y: 0, z: -1.5 }, Math.PI);
  e.sense(p.pos, 'sound', 'player', dir);
  let windup = -1;
  let t = 0;
  run(dir, 6, () => p.hits.length > 0, () => {
    t += 1 / 60;
    if (windup < 0 && e.state === 'windup') windup = t;
  });
  assert.ok(windup >= 0, 'wound up');
  assert.equal(p.hits[0]?.kind, 'swipe');
  assert.equal(p.hits[0]?.amount, 22);
  assert.ok(t - windup < 0.6, `hit ${(t - windup).toFixed(2)} s after the windup (a shambler takes 0.8 s)`);
});

// ---------------------------------------------------------------- captured rise (infected-floor-mocap D1-D3)

type ClipAnimator = { playClip: (id: string, ...rest: never[]) => number | null; poseName: string };
const animatorOf = (body: object): ClipAnimator => (body as { animator: ClipAnimator }).animator;

/** Record the clips a body's animator is asked to play. */
function clipsPlayed(e: { body: object }): string[] {
  const played: string[] = [];
  const a = animatorOf(e.body);
  const play = a.playClip.bind(a);
  a.playClip = ((id: string, ...rest: never[]) => {
    played.push(id);
    return play(id, ...rest);
  }) as typeof a.playClip;
  return played;
}

// A play-dead ignores gunfire it only hears (it wakes when shot, or the player comes close): the shot is a hit.
test('rise: a corpse on its back woken by a gunshot gets up with the supine capture, stands within 3 s and hunts', () => {
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 7], { grabbable: false });
  dir.addTarget(p);
  // Spawn corpses until one lies on its back (the lying pose is seeded from the id).
  let e = dir.spawn('playDead', { x: 0, y: 0, z: 0 }, 0, { id: 'rise-0' });
  for (let i = 1; e.body.lyingAs !== 'corpseSupine'; i++) {
    assert.ok(i < 40, 'some id lies supine');
    e.body.dispose();
    e = dir.spawn('playDead', { x: 0, y: 0, z: 0 }, 0, { id: `rise-${i}` });
  }
  const played = clipsPlayed(e);
  run(dir, 0.5);
  assert.equal(e.state, 'playDead');
  e.body.group.updateMatrixWorld(true);
  const chest = e.body.jointWorld('chest');
  const hit = dir.raycast(chest.clone().add(new THREE.Vector3(0, 2, 0)), new THREE.Vector3(0, -1, 0), 5);
  assert.ok(hit);
  dir.applyHit(hit, 10, new THREE.Vector3(0, -1, 0), 'player');
  assert.equal(e.state, 'waking');
  assert.deepEqual(played, ['infected_rise_supine']);
  const t = run(dir, 3, () => e.body.state === 'alive');
  assert.equal(e.body.state, 'alive', 'stood up');
  assert.ok(t <= 3, `up in ${t.toFixed(2)} s`);
  e.body.group.updateMatrixWorld(true);
  assert.ok(e.body.jointWorld('pelvis').y > 0.8, `pelvis at standing height (${e.body.jointWorld('pelvis').y.toFixed(2)} m)`);
  run(dir, 1.5, () => e.state === 'chase' || e.state === 'windup');
  assert.ok(e.state === 'chase' || e.state === 'windup', `hunting (${e.state})`);
});

test('rise: vent and drop spawns rise face down with the prone capture', () => {
  const { dir } = director();
  dir.addTarget(stubTarget('player', [0, 0, 7], { grabbable: false }));
  const e = dir.spawn('shambler', { x: 0, y: 0, z: 0 }, 0, { start: 'emerge' });
  assert.equal(e.body.lyingAs, 'corpseProne');
  assert.equal(e.body.riseClip, 'infected_rise_prone');
  assert.equal(e.body.risingCaptured, true);
});

test('rise: two corpses woken together rise at different paces, the same every run', () => {
  const rise = (id: string): number => {
    const { dir } = director();
    dir.addTarget(stubTarget('player', [0, 0, 7], { grabbable: false }));
    const e = dir.spawn('shambler', { x: 0, y: 0, z: 0 }, 0, { start: 'emerge', id });
    return run(dir, 4, () => e.body.state === 'alive');
  };
  const a = rise('pace-a');
  const b = rise('pace-b');
  assert.ok(a <= 3 && b <= 3, `both up within 3 s (${a.toFixed(2)}, ${b.toFixed(2)})`);
  assert.ok(Math.abs(a - b) > 0.05, `different paces (${a.toFixed(2)} vs ${b.toFixed(2)})`);
  assert.equal(rise('pace-a'), a, 'the same id rises the same every run');
});

test('rise: a library without the get-up clip falls back to the authored poses, warning once', async () => {
  const { readFileSync } = await import('node:fs');
  const { MocapLibrary } = await import('../actors/mocap.ts');
  const { Humanoid } = await import('../actors/humanoid.ts');
  const { ctx } = await import('./enemyTestKit.ts');
  const core = JSON.parse(readFileSync(new URL('../data/mocap-core.json', import.meta.url), 'utf8'));
  for (const id of Object.keys(core.clips)) if (id.startsWith('infected_rise_')) delete core.clips[id];
  const mocap = new MocapLibrary(core);
  const warned: string[] = [];
  const warn = console.warn;
  console.warn = (...args: unknown[]) => void warned.push(args.map(String).join(' '));
  try {
    for (const seed of ['fallback-a', 'fallback-b']) {
      const h = new Humanoid({ seed, outfit: 'crew', role: 'enemy', infection: 2 }, { ...ctx(), mocap });
      h.playDead('corpseSupine');
      h.update(1 / 60);
      h.getUp();
      const seen = new Set<string>();
      for (let i = 0; i < 60 * 4 && h.state !== 'alive'; i++) {
        h.update(1 / 60);
        seen.add(animatorOf(h).poseName);
      }
      assert.equal(h.state, 'alive', 'it still gets up');
      assert.ok(seen.has('getUp_0') || seen.has('getUp_1'), `through the authored get-up (${[...seen].join(', ')})`);
      assert.equal(h.risingCaptured, false);
      h.dispose();
    }
  } finally {
    console.warn = warn;
  }
  assert.equal(warned.filter((m) => m.includes('infected_rise_supine')).length, 1, 'one warning names the missing clip');
});
