import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { loadWithoutTextures } from '../../../actors/castModelTestKit.ts';
import type { CreatureImpact } from '../../../actors/creature/impactReport.ts';
import { NavGraph, type P3 } from '../../../ai/nav.ts';
import { Stalker } from '../../../render/fx/stalker.ts';
import { CollisionWorld } from '../../collision.ts';
import { FreightHunter } from './freightHunter.ts';

const point = (x: number, z: number) => new Vector3(x, 0, z);
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z);
const makeModel = async () => new Stalker(await loadWithoutTextures(new URL('../../../../public/assets/models/infected/rusher.glb', import.meta.url)));
function setup(load = makeModel, { colliders = false } = {}) {
  const world = new CollisionWorld();
  world.add({ min: [4, 0, -2], max: [6, 2.4, 2] }, 'storage rack', 'metal');
  const nodes = [-1, 3, 7, 11].flatMap(x => [-3, 0, 3].map(z => point(x, z)));
  const nav = new NavGraph({ world, nodes, radius: 0.4 });
  const scene = new Group();
  const steps: Vector3[] = [];
  const impacts: Array<CreatureImpact & { t: number }> = [];
  let clock = 0;
  let catches = 0;
  const hunter = new FreightHunter({
    scene, nav: () => nav, home: point(0, 0), patrol: point(0, 4), grille: point(10, 0), baseUrl: '/',
    ...(colliders ? { colliders: world } : {}),
    onImpact: (hit) => impacts.push({ ...hit, t: clock }),
    onCatch: () => { catches++; }, onStep: (at, kind) => { if (kind === 'foot') steps.push(new Vector3().copy(at)); },
  }, load);
  function tick(seconds: number, player: P3 | null = null) {
    for (let i = 0; i < Math.ceil(seconds * 30); i++) {
      clock += 1 / 30;
      hunter.update(1 / 30, player);
    }
  }
  return { hunter, nav, scene, tick, steps, impacts, catches: () => catches };
}

test('a falling tote draws the blind Stalker around a rack, a remote bin redirects it, and its feet sound where they land', async () => {
  const h = setup();
  // The model may still be streaming when the player reaches the entrance trigger.
  assert.equal(h.hunter.hear('tote', point(10, 0)), true);
  await h.hunter.ready;
  assert.equal(h.hunter.state, 'orient');
  const start = point(0, 0);
  let wentAround = false;
  for (let i = 0; i < 180; i++) {
    h.hunter.update(1 / 30, null);
    const p = h.hunter.position;
    if (p.x >= 4 && p.x <= 6) {
      assert.ok(Math.abs(p.z) > 2.3, 'body clears the end of the rack');
      wentAround = true;
    }
  }
  assert.ok(wentAround);
  assert.equal(h.hunter.state, 'search');
  assert.ok(dist(h.hunter.position, point(10, 0)) < 0.1);
  assert.ok(h.steps.some(p => dist(p, start) < 2) && h.steps.some(p => dist(p, start) > 8));
  h.steps.length = 0;
  assert.equal(h.hunter.hear('hopper', point(10, 9)), true);
  h.tick(0.5);
  assert.equal(h.hunter.hear('footstep', point(10, 0)), false, 'ordinary walking does not cancel the bin');
  h.tick(4);
  assert.ok(h.steps.filter(p => dist(p, point(10, 0)) > 2).length >= 2);
  assert.ok(dist(h.hunter.position, point(10, 9)) < 0.1);
  h.tick(7);
  assert.equal(h.hunter.state, 'search', 'a listener who hesitates still has a walking window');
  h.tick(4);
  assert.equal(h.hunter.state, 'prowl');
  h.hunter.dispose();
  assert.equal(h.scene.children.length, 0);
});

test('a restart is silent, an unseen quiet player can wait, and a heard footstep leads to contact only at close range', async () => {
  const h = setup();
  await h.hunter.ready;
  h.tick(2, point(1.5, 0));
  assert.equal(h.hunter.state, 'waiting');
  assert.equal(h.hunter.hear('footstep', point(2, 0)), false);
  h.hunter.reset(true);
  assert.deepEqual(h.steps, []);
  assert.ok(dist(h.hunter.position, point(10, 0)) < 0.1);
  h.tick(1, point(8, 0));
  assert.equal(h.hunter.state, 'search');
  assert.equal(h.hunter.hear('footstep', point(0, 0)), false, 'outside footstep range');
  assert.equal(h.hunter.hear('footstep', point(8, 0)), true);
  h.tick(3, point(8, 0));
  assert.equal(h.hunter.state, 'caught');
  assert.equal(h.catches(), 1);
  h.tick(2, point(8, 0));
  assert.equal(h.catches(), 1);
  h.hunter.reset();
  assert.equal(h.hunter.state, 'waiting');
  assert.ok(dist(h.hunter.position, point(0, 0)) < 0.05);
  h.hunter.dispose();
});

test('after its sweep the Stalker sniff-searches around the noise and is never motionless for more than 1.2 s', async () => {
  // openspec stalker-motion-and-kills task 1.4: the post-sweep wait is a search and a living stand, not a frozen model.
  const model = await makeModel();
  const h = setup(async () => model);
  await h.hunter.ready;
  const noise = point(10, 0);
  assert.equal(h.hunter.hear('hopper', noise), true);
  for (let i = 0; i < 600 && h.hunter.state !== 'search'; i++) h.hunter.update(1 / 30, null);
  assert.equal(h.hunter.state, 'search');

  const bones = ['Bone_SM_Spine1_14', 'Bone_SM_Spine2_15', 'Bone_SM_Neck_16', 'Bone_SM_Head_17'].map(n => model.rig.joint(n).bone);
  const limit = (0.5 * Math.PI) / 180;
  let anchor = bones.map(b => b.quaternion.clone());
  let anchorRoot = model.root.position.clone();
  let run = 0;
  let longest = 0;
  let searched = 0;
  let farthest = 0;
  for (let i = 0; i < 30 * 20 && h.hunter.state === 'search'; i++) {
    h.hunter.update(1 / 30, null);
    if (model.gait.mode === 'search') searched += 1 / 30;
    farthest = Math.max(farthest, dist(h.hunter.position, noise));
    const moved = bones.some((b, j) => b.quaternion.angleTo(anchor[j]!) >= limit) || model.root.position.distanceTo(anchorRoot) >= 0.01;
    if (moved) {
      anchor = bones.map(b => b.quaternion.clone());
      anchorRoot = model.root.position.clone();
      run = 0;
    } else {
      run += 1 / 30;
      longest = Math.max(longest, run);
    }
  }
  assert.equal(h.hunter.state, 'prowl', 'the search ends in a prowl');
  assert.ok(longest <= 1.2, `motionless for ${longest.toFixed(2)} s during its search`);
  assert.ok(searched >= 3, `searched around the noise for ${searched.toFixed(1)} s`);
  assert.ok(model.gait.searchProbes >= 1 && farthest > 0.5, 'it probed and moved between stops');
  assert.ok(farthest <= 2.5 + 0.72, `stayed by the noise (${farthest.toFixed(2)} m)`);
  h.hunter.dispose();
});

test('a disposed room never attaches a late creature or plays buffered noise', async () => {
  let release!: (m: Stalker) => void;
  const h = setup(() => new Promise<Stalker>(resolve => { release = resolve; }));
  h.hunter.hear('grille', point(10, 0));
  h.hunter.dispose();
  release(await makeModel());
  await h.hunter.ready;
  assert.equal(h.scene.children.length, 0);
  assert.deepEqual(h.steps, []);
});

test('clipping a rack while charging reports one metal impact on the rack face, and grazing it again within 0.25 s reports nothing more', async () => {
  // openspec stalker-motion-and-kills task 2.4: the push-out reports hard hits (D9).
  const model = await makeModel();
  const h = setup(async () => model, { colliders: true });
  await h.hunter.ready;
  // Charging +X along z = 2.6 overlaps the rack's +Z face (z = 2) by up to 12 cm: 0.72 m body radius.
  model.gait.placeAt(new Vector3(0, 0, 2.6), Math.PI / 2);
  model.gait.charge([new Vector3(0, 0, 2.6), new Vector3(10, 0, 2.6)], 4.5);
  h.tick(3);
  assert.ok(h.impacts.length >= 1, 'the hit is reported');
  const hit = h.impacts[0]!;
  assert.equal(hit.surface, 'metal');
  assert.ok(hit.point.x >= 3.98 && hit.point.x <= 6.02 && Math.abs(hit.point.z - 2) < 0.02, `point ${hit.point.x.toFixed(2)}, ${hit.point.z.toFixed(2)} is on the rack face`);
  assert.ok(hit.point.y >= 0 && hit.point.y <= 2.4, 'at a height on the rack');
  assert.ok(hit.normal.z > 0.5 && hit.normal.y === 0 && Math.abs(Math.hypot(hit.normal.x, hit.normal.z) - 1) < 1e-6, 'the normal points out of the rack');
  assert.ok(hit.speed >= 4 && hit.speed <= 5, `speed ${hit.speed.toFixed(2)} m/s`);
  for (let i = 1; i < h.impacts.length; i++) {
    assert.ok(h.impacts[i]!.t - h.impacts[i - 1]!.t >= 0.25 - 1e-6, 'reports for the same rack are 0.25 s apart');
  }
  h.hunter.dispose();
});

test('a slow brush along a rack reports nothing', async () => {
  const model = await makeModel();
  const h = setup(async () => model, { colliders: true });
  await h.hunter.ready;
  // Prowling at 0.9 m/s pushed out by 4 cm, then by 12 cm: too slow either way, and 4 cm is too shallow.
  for (const z of [2.68, 2.6]) {
    model.gait.placeAt(new Vector3(0, 0, z), Math.PI / 2);
    model.gait.prowl([new Vector3(0, 0, z), new Vector3(10, 0, z)], 0.9);
    h.tick(12);
  }
  assert.deepEqual(h.impacts, []);
  h.hunter.dispose();
});

test('investigations longer than 4 m are charged at full height, short ones bounded', async () => {
  // openspec stalker-motion-and-kills task 2.5.
  const model = await makeModel();
  const h = setup(async () => model);
  await h.hunter.ready;
  const depart = () => {
    for (let i = 0; i < 60 && h.hunter.state === 'orient'; i++) h.hunter.update(1 / 30, null);
  };
  assert.equal(h.hunter.hear('tote', point(10, 0)), true);
  depart();
  assert.equal(h.hunter.state, 'investigate');
  assert.equal(model.gait.mode, 'charge');
  h.hunter.reset();
  assert.equal(h.hunter.hear('throw', point(-2.5, 0)), true);
  depart();
  assert.equal(h.hunter.state, 'investigate');
  assert.equal(model.gait.mode, 'bound');
  h.hunter.dispose();
});

test('a kill starting mid-investigation owns the Stalker until it ends, then the hunt prowls on from where it left it', async () => {
  // openspec stalker-motion-and-kills D8.
  const model = await makeModel();
  const h = setup(async () => model);
  assert.equal(h.hunter.attacker, null, 'no attacker until the model has loaded');
  await h.hunter.ready;
  const attacker = h.hunter.attacker!;
  assert.equal(h.hunter.attacker, attacker, 'one adapter for the model');
  assert.equal(h.hunter.hear('tote', point(10, 0)), true);
  for (let i = 0; i < 60 && h.hunter.state === 'orient'; i++) h.hunter.update(1 / 30, null);
  h.tick(0.5);
  assert.equal(h.hunter.state, 'investigate');
  // The kill takes it: it brakes, and only the kill moves it now.
  attacker.body.beginKill();
  assert.equal(model.busy, true);
  const state = h.hunter.state;
  const kill = { x: model.root.position.x, y: 0, z: 2.5 };
  let arrived = false;
  void attacker.moveTo(kill, { speed: 1 }).then(() => (arrived = true));
  let last = model.root.position.clone();
  let jump = 0;
  for (let i = 0; i < 30 * 6 && !arrived; i++) {
    h.hunter.update(1 / 30, null);
    jump = Math.max(jump, model.root.position.distanceTo(last));
    last = model.root.position.clone();
    await Promise.resolve();
  }
  assert.ok(arrived, 'the kill walked it to its mark');
  assert.ok(dist(model.root.position, kill) < 0.1, 'the hunter did not take it on to the tote');
  assert.ok(jump < 0.3, `no jump (${jump.toFixed(3)} m)`);
  assert.equal(h.hunter.state, state, 'the hunt waited');
  assert.equal(h.hunter.hear('tote', point(-2, 0)), false, 'it hears nothing while the kill holds it');
  h.tick(1, point(model.root.position.x + 0.3, model.root.position.z));
  assert.equal(h.catches(), 0, 'a kill is not a catch');
  // The kill lets go: it stands where the kill left it, then prowls.
  const left = model.root.position.clone();
  attacker.body.endKill();
  assert.equal(model.busy, false);
  h.tick(0.5);
  assert.equal(h.hunter.state, 'prowl');
  assert.ok(dist(model.root.position, left) < 0.05, 'handed back where the kill left it');
  h.tick(3);
  assert.ok(dist(model.root.position, left) > 0.3, 'and the hunt goes on');
  h.hunter.dispose();
});

test('a knock charges to the object and reports the hit on the shoulder impact; one it cannot reach in time is skipped', async () => {
  const h = setup(makeModel, { colliders: true });
  await h.hunter.ready;
  h.hunter.reset(true);
  h.hunter.wakeToProwl();
  // The rack's west face (x = 4) from the aisle in front of it.
  const hits: P3[] = [];
  let thens = 0;
  let misses = 0;
  assert.equal(h.hunter.knock({
    approach: { x: 2.4, y: 0, z: 0 }, face: { x: 3.98, y: 1.2, z: 0 }, limit: 8,
    onHit: (at) => hits.push(at), onMiss: () => { misses++; }, then: () => { thens++; },
  }), true);
  assert.equal(h.hunter.state, 'knock');
  assert.equal(h.hunter.hear('throw', point(10, 3)), false, 'a knock under way ignores other noises');
  for (let i = 0; i < 8 * 30 && thens === 0; i++) h.tick(1 / 30);
  assert.equal(hits.length, 1, 'the shoulder landed once');
  assert.equal(misses, 0);
  assert.equal(thens, 1, 'the hunt resumes after the knock');
  assert.ok(dist(hits[0]!, point(4, 0)) < 1.0, `hit on the rack face (at ${hits[0]!.x.toFixed(2)}, ${hits[0]!.z.toFixed(2)})`);
  assert.ok(h.hunter.position.x < 4 - 0.6, 'the body never passes into the rack');
  assert.notEqual(h.hunter.state, 'knock');

  // Too far for the time it is given: no hit, the miss is reported, and the hunt resumes.
  h.hunter.reset(true);
  h.hunter.wakeToProwl();
  hits.length = 0;
  thens = 0;
  h.hunter.knock({
    approach: { x: -1, y: 0, z: 3 }, face: { x: -1, y: 1.2, z: 3.6 }, limit: 0.3,
    onHit: (at) => hits.push(at), onMiss: () => { misses++; }, then: () => { thens++; },
  });
  h.tick(1.5);
  assert.equal(hits.length, 0, 'no hit past the limit');
  assert.equal(misses, 1);
  assert.equal(thens, 1);
  h.hunter.dispose();
});
