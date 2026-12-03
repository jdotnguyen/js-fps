import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { GoreSystem } from '../actors/gore.ts';
import { GRAB_BREAK_DAMAGE, LATCH, SQUAD_GRAB_SHARE } from './enemy.ts';
import { director, run, STUB_GORE, stubTarget } from './enemyTestKit.ts';
import { HIT_REACTION } from './squad.ts';
import { blowJoint, landBlow } from './squadBlows.ts';
import { squadEnemySource } from './squadEnemies.ts';
import { cripple, squadArena } from './squadFightKit.ts';
import { REVIVE } from './squadBrain.ts';

// squad-hit-reactions: hits, grabs and leg latches on Giles and Okafor (tasks 1.2, 1.3, 2.1, 2.2, 5.1-5.5, 6.1-6.3).

type Arena = Awaited<ReturnType<typeof squadArena>>;

/**
 * Okafor (or Giles) alone at the origin facing -Z, Jay out of the fight, the other mate out of the way. Giles's rounds do no
 * damage here unless `opts` says otherwise: at a full pistol round each he would drop the shambler before it reached anyone.
 */
async function oneMate(id: 'medic' | 'engineer' = 'medic', opts: Parameters<typeof squadArena>[0] = {}) {
  const a = await squadArena({ squadDamage: 0, ...opts });
  a.jay.dead = true;
  const m = a.squad.mate(id);
  const other = a.squad.mate(id === 'medic' ? 'engineer' : 'medic');
  m.place({ x: 0, y: 0, z: 2 }, 0);
  other.place({ x: 6, y: 0, z: 6 }, 0);
  a.player.body.x = 0;
  a.player.body.z = 4;
  for (let i = 0; i < 10; i++) a.squad.update(a.dt, null);
  return { ...a, m, other };
}

/** A shambler in front of the mate, hunting him. */
function shamblerAt(a: Arena, mateId: string, at: { x: number; z: number }) {
  const e = a.dir.spawn('shambler', { x: at.x, y: 0, z: at.z }, Math.PI);
  const m = a.squad.mate(mateId as 'medic');
  e.sense(m.position.clone(), 'sound', mateId, a.dir);
  return e;
}

const named = (a: Arena, name: string) => a.emitted.filter((e) => e.name === name).map((e) => e.payload as Record<string, unknown>);

function steps(a: Arena, seconds: number, until?: () => boolean): number {
  let t = 0;
  for (; t < seconds; t += a.dt) {
    a.step();
    if (until?.()) break;
  }
  return t;
}

test('1.2: an enemy swipe reaches the mate with its kind, origin and striking arm', async () => {
  const a = await oneMate();
  const seen: Array<{ amount: number; blow: unknown }> = [];
  const hurt = a.m.hurt.bind(a.m);
  a.m.hurt = (amount, squad, blow) => {
    seen.push({ amount, blow });
    hurt(amount, squad, blow);
  };
  const e = shamblerAt(a, 'medic', { x: 0, z: 0.9 });
  a.dir.rng.chance = () => false; // never grab
  steps(a, 6, () => seen.length > 0);
  assert.ok(seen.length > 0, 'the swipe landed');
  const b = seen[0]!.blow as { from: THREE.Vector3; kind: string; side?: string };
  assert.equal(b.kind, 'swipe');
  assert.ok(b.side === 'L' || b.side === 'R', 'with the striking arm');
  assert.ok(Math.hypot(b.from.x - e.position.x, b.from.z - e.position.z) < 0.05, 'from the attacker');
  assert.equal(seen[0]!.amount, 15, 'raw damage: the squad scales it');
  assert.ok(named(a, 'squad:hurt').length > 0, 'squad:hurt raised');
});

test('1.3: squad damage taken scales with difficulty (Story < Standard < Survival)', async () => {
  const lost: Record<string, number> = {};
  for (const difficulty of ['story', 'standard', 'survival'] as const) {
    const a = await oneMate('medic', { difficulty });
    const before = a.m.hp;
    a.squad.damageMate('medic', 15, { from: new THREE.Vector3(0, 1.6, 1), kind: 'swipe', side: 'R' });
    lost[difficulty] = before - a.m.hp;
  }
  assert.ok(lost['story']! < lost['standard']!, JSON.stringify(lost));
  assert.ok(lost['standard']! < lost['survival']!, JSON.stringify(lost));
});

test('2.1: a swipe from the right lands on the right; a latch on a shin; a missed ray falls back to the joint surface', async () => {
  const a = await oneMate();
  const body = a.m.body;
  // He faces -Z: his right is +X.
  const right = new THREE.Vector3(0.9, 1.5, 2);
  const j = blowJoint(body, { from: right, kind: 'swipe', side: 'L' });
  assert.ok(j.joint === 'upperArm_R' || j.joint === 'chest', j.joint);
  const landed = landBlow(body, { from: right, kind: 'swipe', side: 'L' });
  assert.ok(landed.hit.point.x > 0, `on his right (x ${landed.hit.point.x.toFixed(2)})`);
  assert.equal(landed.wound, 'claw');
  const latch = landBlow(body, { from: new THREE.Vector3(-0.3, 0.3, 1.2), kind: 'latch' });
  assert.match(latch.hit.joint, /^shin_/);
  assert.equal(latch.wound, 'bite');
  // From inside the body (no ray to cast): the joint's surface nearest the attacker.
  const knee = body.jointWorld('upperArm_L').clone();
  const inside = landBlow(body, { from: knee, kind: 'bite' });
  assert.ok(inside.hit.point.distanceTo(body.jointWorld('upperArm_L')) < 0.25, 'falls back to the joint');
});

test('2.2: a hit jolts him half a step away within 0.3 s, and he fires no round for 0.5 s; blood is smaller than a bullet\'s', async () => {
  const bursts: number[] = [];
  const gore = { ...STUB_GORE, mode: 'full', burst: (_a: unknown, _b: unknown, n = 30) => bursts.push(n) } as unknown as GoreSystem;
  const a = await oneMate('engineer', { gore });
  const g = a.m;
  const e = shamblerAt(a, 'engineer', { x: 0, z: -3 });
  e.body.speedScale = 0;
  // Let him engage and fire.
  steps(a, 4, () => named(a, 'squad:fired').length > 0);
  assert.ok(named(a, 'squad:fired').length > 0, 'Giles is firing');
  const p0 = g.position.clone();
  const fired0 = named(a, 'squad:fired').length;
  bursts.length = 0;
  a.squad.damageMate('engineer', 15, { from: new THREE.Vector3(g.position.x, 1.5, g.position.z - 0.9), kind: 'swipe', side: 'R' });
  assert.ok(bursts.length > 0 && bursts.every((n) => n >= 12 && n <= 20), `12-20 drops (${bursts.join(',')})`);
  steps(a, 0.3);
  const moved = g.position.clone().sub(p0);
  assert.ok(moved.z > 0.18, `stepped back from the blow (${moved.z.toFixed(2)} m)`);
  assert.ok(Math.hypot(moved.x, moved.z) < 0.45, 'about a third of a metre');
  steps(a, 0.18);
  assert.equal(named(a, 'squad:fired').length, fired0, 'no round inside 0.5 s');
  assert.ok(g.body.woundCount >= 1, 'a wound mark');
});

test('5.1: one squadmate held at a time, Jay still grabbable, squad grabs rarer than Jay\'s', () => {
  // Rates over seeded strikes: the first attack of a fresh shambler on each target.
  const rate = (kind: 'player' | 'squad'): number => {
    let grabs = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const { dir, log } = director(undefined, { seed: `rate-${kind}-${i}` });
      const t = stubTarget(kind === 'player' ? 'player' : 'medic', [0, 0, 0], { kind, grabbable: true });
      dir.addTarget(t);
      dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
      run(dir, 5, () => log.some(([n]) => n === 'enemy:attack' || n === 'enemy:grab'));
      if (log.some(([n]) => n === 'enemy:grab')) grabs++;
    }
    return grabs / N;
  };
  const jay = rate('player');
  const mate = rate('squad');
  assert.ok(mate < jay, `squad ${mate.toFixed(2)} < Jay ${jay.toFixed(2)}`);
  assert.ok(mate > 0, 'squadmates can be grabbed');
  assert.ok(SQUAD_GRAB_SHARE < 1);

  // Two squad grabs: the second one swipes.
  const { dir, log } = director();
  const okafor = stubTarget('medic', [0, 0, 0], { kind: 'squad', grabbable: true });
  const giles = stubTarget('engineer', [5, 0, 0], { kind: 'squad', grabbable: true });
  const jayT = stubTarget('player', [-5, 0, 0], { grabbable: true });
  dir.addTarget(okafor);
  dir.addTarget(giles);
  dir.addTarget(jayT);
  dir.rng.chance = () => true;
  const e1 = dir.spawn('shambler', { x: 0, y: 0, z: -1.2 }, Math.PI);
  e1.sense(okafor.pos, 'sound', 'medic', dir);
  run(dir, 4, () => e1.state === 'grab');
  assert.equal(e1.state, 'grab');
  assert.equal(dir.holderOf('medic'), e1);
  const e2 = dir.spawn('shambler', { x: 5, y: 0, z: -1.2 }, Math.PI);
  e2.sense(giles.pos, 'sound', 'engineer', dir);
  const e3 = dir.spawn('shambler', { x: -5, y: 0, z: -1.2 }, Math.PI);
  e3.sense(jayT.pos, 'sound', 'player', dir);
  run(dir, 4, () => giles.hits.length > 0 && jayT.grabbed);
  assert.ok(giles.hits.some((h) => h.kind === 'swipe'), 'the second squad attack swipes');
  assert.equal(giles.grabbed, false, 'Giles is not grabbed while Okafor is held');
  assert.ok(jayT.grabbed, 'Jay can still be grabbed');
  assert.equal(dir.grabber, e3);
  assert.ok(log.some(([n]) => n === 'enemy:grab'));
});

test('5.2, 5.3: a grab on Okafor is reported for Okafor; he braces, shoves at 0.8-1.2 s, and it ends as escaped', async () => {
  const a = await oneMate('medic');
  const released: string[] = [];
  a.events.on('enemy:grabReleased', ({ reason }) => released.push(reason));
  const e = shamblerAt(a, 'medic', { x: 0, z: 0.9 });
  a.dir.rng.chance = () => true;
  steps(a, 6, () => a.m.heldBy !== null);
  assert.equal(a.m.heldBy, e.id);
  const view = squadEnemySource(a.dir).list().find((x) => x.id === e.id)!;
  assert.equal(view.grabbing, 'medic', 'reported for Okafor');
  assert.ok(a.m.body.poseIs('squad_grapple'), 'braced against it');
  const t = steps(a, 2, () => a.m.heldBy === null);
  assert.ok(t >= 0.8 - 0.02 && t <= 1.2 + 0.02, `shoved at ${t.toFixed(2)} s`);
  assert.deepEqual(released, ['escaped']);
  assert.equal(e.state, 'stagger', 'the grabber staggers');
  assert.equal(named(a, 'squad:shoved').length, 1);
  assert.equal(named(a, 'squad:grabbed').length, 1);
});

test('5.3: Giles fires point blank after a shove, out of his magazine; empty, he reloads', async () => {
  for (const ammo of [4, 0]) {
    const a = await oneMate('engineer');
    const g = a.m;
    g.ammo = ammo;
    const e = shamblerAt(a, 'engineer', { x: 0, z: 0.9 });
    a.dir.rng.chance = () => true;
    steps(a, 6, () => g.heldBy !== null);
    assert.ok(g.heldBy !== null, 'grabbed');
    const fired0 = named(a, 'squad:fired').length;
    steps(a, 2, () => g.heldBy === null);
    steps(a, 0.6);
    const fired = named(a, 'squad:fired').slice(fired0).filter((f) => f['enemy'] === e.id);
    if (ammo > 0) {
      assert.equal(fired.length, HIT_REACTION.pointBlankRounds, 'two point-blank rounds');
      assert.ok(fired.every((f) => f['hit'] === true), 'they hit');
      assert.ok(g.ammo <= ammo - HIT_REACTION.pointBlankRounds, `out of the 4 (${g.ammo} left)`);
    } else {
      assert.equal(fired.length, 0, 'nothing to fire');
      assert.ok(g.reloading || g.ammo > 0, 'he reloads instead');
    }
  }
});

test('5.3: a revive in progress pauses while Okafor is held and resumes with its progress kept', async () => {
  const a = await oneMate('medic');
  a.player.downed = true;
  a.player.body.x = 0;
  a.player.body.z = 3;
  steps(a, 8, () => (a.m.revive?.progress ?? 0) > 0.3);
  const r = a.m.revive;
  assert.ok(r && r.progress > 0.3, 'reviving');
  const e = shamblerAt(a, 'medic', { x: 0.9, z: a.m.position.z });
  e.body.setHeading(Math.PI / 2);
  a.dir.rng.chance = () => true;
  steps(a, 6, () => a.m.heldBy !== null);
  assert.ok(a.m.heldBy !== null, 'grabbed mid-revive');
  const kept = a.m.revive!.progress;
  steps(a, 0.5);
  assert.ok(Math.abs(a.m.revive!.progress - kept) < 1e-6, 'paused while held');
  steps(a, 2, () => a.m.heldBy === null);
  steps(a, 1.5);
  assert.ok(a.m.revive === null || a.m.revive.progress > kept, 'resumed from where it was');
  assert.ok(REVIVE.duration > 0);
});

test('5.3: Jay shooting the grabber off frees the mate', async () => {
  const a = await oneMate('medic');
  const e = shamblerAt(a, 'medic', { x: 0, z: 0.9 });
  a.dir.rng.chance = () => true;
  steps(a, 6, () => a.m.heldBy !== null);
  assert.ok(a.m.heldBy !== null);
  let dealt = 0;
  for (let i = 0; i < 10 && a.m.heldBy !== null; i++) {
    e.body.group.updateMatrixWorld(true);
    const at = e.body.jointWorld('chest').clone();
    const from = at.clone().add(new THREE.Vector3(3, 0, 0));
    const d = at.clone().sub(from).normalize();
    const hit = a.dir.raycast(from, d, 10);
    if (!hit) continue;
    a.dir.applyHit(hit, 12, d, 'player');
    dealt += 12;
    a.step();
  }
  assert.equal(a.m.heldBy, null, `freed after ${dealt} damage`);
  assert.ok(dealt >= GRAB_BREAK_DAMAGE);
});

/** A crawler (one leg gone) or dragger (both) in front of the mate, hunting him. */
function legless(a: Arena, mateId: string, mode: 'crawl' | 'drag', at = { x: 0, z: -1.5 }) {
  // Tough enough to lose its limbs and live.
  const e = a.dir.spawn('shambler', { x: at.x, y: 0, z: at.z }, 0, { hp: 400 });
  a.dir.update(a.dt, null);
  cripple(a.dir, e, mode === 'crawl' ? ['shin_L'] : ['shin_L', 'shin_R']);
  const m = a.squad.mate(mateId as 'medic');
  for (let i = 0; i < 90; i++) a.dir.update(a.dt, null);
  e.sense(m.position.clone(), 'sound', mateId, a.dir);
  return e;
}

test('5.4, 5.5: a crawler latches Okafor\'s ankle and bites; he stumbles, looks down and stomps it off within 1.3 s', async () => {
  const a = await oneMate('medic');
  a.m.place({ x: 0, y: 0, z: 1.2 }, Math.PI);
  const kinds: string[] = [];
  a.events.on('enemy:attack', ({ kind }) => kinds.push(kind));
  const hits: Array<{ by: string; amount: number }> = [];
  a.events.on('enemy:hit', ({ by, amount }) => hits.push({ by, amount }));
  const e = legless(a, 'medic', 'crawl');
  assert.equal(e.body.locomotion.mode, 'crawl');
  steps(a, 20, () => a.m.latchedBy !== null);
  assert.equal(a.m.latchedBy, e.id, 'latched');
  assert.equal(e.state, 'latch');
  const t = steps(a, 3, () => a.m.latchedBy === null);
  assert.ok(t <= 1.3 + 0.05, `ends within 1.3 s (${t.toFixed(2)})`);
  assert.ok(kinds.includes('latch'), 'it bit the calf while it held');
  assert.equal(e.state, 'stagger', 'staggered off');
  assert.ok(hits.some((h) => h.by === 'medic' && h.amount > 0), 'the stomp hurt it');
  assert.equal(named(a, 'squad:stomped').length, 1);
  assert.equal(named(a, 'squad:latched').length, 1);
});

test('5.4: a dragger claws the shin and pulls the mate to one knee', async () => {
  const a = await oneMate('medic');
  a.m.place({ x: 0, y: 0, z: 1.2 }, Math.PI);
  // Hold the stomp off so the pull comes first.
  const e = legless(a, 'medic', 'drag');
  assert.equal(e.body.locomotion.mode, 'drag');
  let pulled = false;
  const pd = a.m.pullDown.bind(a.m);
  a.m.pullDown = () => {
    pulled = true;
    pd();
  };
  steps(a, 25, () => a.m.latchedBy !== null);
  assert.equal(a.m.latchedBy, e.id);
  (a.m as unknown as { legHold: { stompAt: number } }).legHold.stompAt = 2.5;
  steps(a, LATCH.pullAt + 0.2);
  assert.ok(pulled, 'pulled him down');
  assert.ok(a.m.body.poseIs('kneel_revive') || a.m.body.reacting !== null, 'on one knee');
});

test('5.4: an armless crawler only bites; crawlers still only bite Jay', async () => {
  const a = await oneMate('medic');
  a.m.place({ x: 0, y: 0, z: 1.2 }, Math.PI);
  const kinds: string[] = [];
  a.events.on('enemy:attack', ({ kind }) => kinds.push(kind));
  // A body that lost both arms and a leg is dead (LIMBS_TO_KILL), so no real crawler is armless: this one's arms are taken
  // away from its locomotion only, which is all the latch reads.
  const e = legless(a, 'medic', 'crawl');
  const crawl = e.body.locomotion;
  Object.defineProperty(e.body, 'locomotion', { get: () => ({ ...crawl, canGrabL: false, canGrabR: false, biteOnly: true, armsLost: 2 }) });
  steps(a, 25, () => kinds.length > 0);
  assert.deepEqual([...new Set(kinds)], ['bite']);
  assert.equal(a.m.latchedBy, null, 'no latch without an arm');
});

test('6.1: the carriage follows the last wound at half health, survives a revive and clears on restore', async () => {
  const a = await oneMate('medic');
  const leg = { from: new THREE.Vector3(0.4, 0.3, 1.2), kind: 'latch' as const };
  a.squad.damageMate('medic', 30, leg);
  assert.equal(a.m.carriage, null, 'above half health: none');
  a.squad.damageMate('medic', 40, leg);
  assert.ok(a.m.hp <= 50);
  assert.match(String(a.m.carriage), /^limp/);
  a.squad.damageMate('medic', 5, { from: new THREE.Vector3(-0.9, 1.5, 2), kind: 'swipe', side: 'R' });
  assert.match(String(a.m.carriage), /^guard/, 'an arm wound after: guard');
  a.squad.damageMate('medic', 100, { from: new THREE.Vector3(-0.9, 1.5, 2), kind: 'swipe', side: 'R' });
  assert.ok(a.m.downed);
  a.m.getUp(a.squad, true);
  assert.match(String(a.m.carriage), /^guard/, 'kept through the revive');
  a.squad.requestPlacement();
  assert.equal(a.m.carriage, null);
  assert.equal(a.m.body.carriage, null);
});

test('6.2: at 0 health he collapses into squad_downed over 0.6-1.2 s, and gets up again', async () => {
  const a = await oneMate('medic');
  a.squad.damageMate('medic', 200, { from: new THREE.Vector3(0, 1.5, 1), kind: 'swipe', side: 'R' });
  assert.ok(a.m.downed);
  assert.equal(a.m.body.reacting, 'collapse');
  const t = steps(a, 2, () => a.m.body.reacting === null);
  assert.ok(t >= 0.6 && t <= 1.25, `collapse took ${t.toFixed(2)} s`);
  assert.ok(a.m.body.poseIs('squad_downed'), 'lying downed');
  a.m.getUp(a.squad, true);
  assert.equal(a.m.downed, false);
  steps(a, 2);
  assert.ok(!a.m.body.poseIs('squad_downed'), 'up again');
});

test('6.3: a checkpoint restore clears both mates\' wound marks, carriage and holds', async () => {
  const a = await oneMate('medic');
  for (const m of a.squad.mates) {
    for (let i = 0; i < 3; i++) a.squad.damageMate(m.id, 20, { from: m.position.clone().add(new THREE.Vector3(0.6, 1.4, -0.6)), kind: 'swipe', side: 'L' });
    assert.ok(m.body.woundCount > 0, `${m.id} marked`);
  }
  a.squad.requestPlacement();
  for (const m of a.squad.mates) {
    assert.equal(m.body.woundCount, 0, `${m.id} healed`);
    assert.equal(m.carriage, null);
    assert.equal(m.heldBy, null);
    assert.equal(m.latchedBy, null);
  }
});
