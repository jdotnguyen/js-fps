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
type Box = { min: [number, number, number]; max: [number, number, number] };
const RACK: Box = { min: [4, 0, -2], max: [6, 2.4, 2] };

/** The least distance (m, over the floor) from the segment a-b to any box at body height. */
function clearance(world: CollisionWorld, a: P3, b: P3): number {
  let least = Infinity;
  const n = Math.max(1, Math.ceil(dist(a, b) / 0.05));
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const z = a.z + ((b.z - a.z) * i) / n;
    for (const c of world.colliders) {
      if (c.minY > 1.85 || c.maxY < 0.15) continue;
      least = Math.min(least, Math.hypot(Math.max(c.minX - x, 0, x - c.maxX), Math.max(c.minZ - z, 0, z - c.maxZ)));
    }
  }
  return least;
}

type SeenFn = (centre: P3, radius: number) => boolean;
function setup(load = makeModel, { colliders = false, boxes = [RACK], seen, lightAt }: { colliders?: boolean; boxes?: Box[]; seen?: SeenFn; lightAt?: (p: P3) => number } = {}) {
  const world = new CollisionWorld();
  for (const b of boxes) world.add(b, 'storage rack', 'metal');
  const nodes = [-1, 3, 7, 11].flatMap(x => [-3, 0, 3].map(z => point(x, z)));
  const nav = new NavGraph({ world, nodes, radius: 0.4 });
  const scene = new Group();
  const steps: Vector3[] = [];
  const impacts: Array<CreatureImpact & { t: number }> = [];
  let clock = 0;
  let catches = 0;
  const shrieks: number[] = [];
  const roars: number[] = [];
  /** Every cue, with the hunt's state as it fired. */
  const cues: Array<{ cue: string; state: string; t: number }> = [];
  const hunter: FreightHunter = new FreightHunter({
    scene, nav: () => nav, home: point(0, 0), patrol: point(0, 4), grille: point(10, 0), baseUrl: '/',
    ...(colliders ? { colliders: world } : {}),
    ...(seen ? { seen } : {}),
    ...(lightAt ? { lightAt } : {}),
    onImpact: (hit) => impacts.push({ ...hit, t: clock }),
    onAlertShriek: () => shrieks.push(clock), onDistractRoar: () => roars.push(clock),
    onCue: (cue) => cues.push({ cue, state: hunter.state, t: clock }),
    onCatch: () => { catches++; }, onStep: (at, kind) => { if (kind === 'foot') steps.push(new Vector3().copy(at)); },
  }, load);
  function tick(seconds: number, player: P3 | null = null) {
    for (let i = 0; i < Math.ceil(seconds * 30); i++) {
      clock += 1 / 30;
      hunter.update(1 / 30, player);
    }
  }
  return { hunter, world, nav, scene, tick, steps, impacts, shrieks, roars, cues, now: () => clock, catches: () => catches };
}

test('every leg the Stalker plans keeps its 0.72 m body clear of the racks, and it never sets out through a gap narrower than its body', async () => {
  // openspec stalker-weight-and-clearance task 1.1 (D2).
  const h = setup(makeModel, { colliders: true });
  await h.hunter.ready;
  assert.equal(h.hunter.hear('tote', point(10, 0)), true);
  const route = [...h.hunter.route];
  assert.ok(route.length >= 3, 'it goes round the rack');
  for (let i = 1; i < route.length; i++) {
    const c = clearance(h.world, route[i - 1]!, route[i]!);
    assert.ok(c >= 0.72 - 1e-6, `leg ${i} passes ${c.toFixed(2)} m from the rack`);
  }
  h.hunter.dispose();

  // A wall at x 8-8.2 with a 0.9 m gap in it (z -0.45..0.45): wide enough for a man, not for the Stalker.
  const wall = (z0: number, z1: number): Box => ({ min: [8, 0, z0], max: [8.2, 2.4, z1] });
  const g = setup(makeModel, { colliders: true, boxes: [wall(-6, -0.45), wall(0.45, 6)] });
  await g.hunter.ready;
  g.hunter.wakeToProwl();
  g.tick(0.5);
  // The can lands just beyond the gap: it goes to the near side of it and searches there, never through.
  if (g.hunter.hear('throw', point(9, 0))) {
    for (let i = 1; i < g.hunter.route.length; i++) {
      const c = clearance(g.world, g.hunter.route[i - 1]!, g.hunter.route[i]!);
      assert.ok(c >= 0.72 - 1e-6, `leg ${i} passes ${c.toFixed(2)} m from the wall`);
    }
  }
  // It may go round the wall's far end (a wider way), but never across the wall's line inside it, nor into it.
  let was = { ...g.hunter.position };
  for (let i = 0; i < 30 * 12; i++) {
    g.hunter.update(1 / 30, null);
    const at = { ...g.hunter.position };
    if ((was.x - 8.1) * (at.x - 8.1) <= 0 && was.x !== at.x) assert.ok(Math.abs(at.z) > 6 + 0.7, `crossed the wall's line at z ${at.z.toFixed(2)}`);
    const c = clearance(g.world, at, at);
    assert.ok(c >= 0.72 - 0.03, `pushed into the gap (${c.toFixed(2)} m from a wall at ${at.x.toFixed(2)}, ${at.z.toFixed(2)})`);
    was = at;
  }
  g.hunter.dispose();
});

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
  // The empty search ends in a listening pause, then it moves on (ep02-freight-sound-and-escape D3).
  h.tick(4);
  assert.ok(['listen', 'prowl'].includes(h.hunter.state), h.hunter.state);
  h.tick(3);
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
  // Through the search and the listening pause after it (ep02-freight-sound-and-escape D3: still, but alive).
  let listened = false;
  for (let i = 0; i < 30 * 20 && (h.hunter.state === 'search' || h.hunter.state === 'listen'); i++) {
    listened ||= String(h.hunter.state) === 'listen';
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
  assert.ok(listened, 'the search ends in a listening pause');
  assert.equal(h.hunter.state, 'prowl', 'and then a prowl');
  assert.ok(longest <= 1.2, `motionless for ${longest.toFixed(2)} s during its search and listening`);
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
  assert.ok(hit.normal.z > 0.5 && hit.normal.y === 0 && Math.abs(Math.hypot(hit.normal.x, hit.normal.z) - 1) < 1e-6, 'the normal points out of the rack');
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
  // ep02-freight-sound-and-escape D3: a charge under way does not turn, but keeps what it hears, the strongest first.
  h.tick(1);
  assert.equal(h.hunter.state, 'knock');
  assert.equal(h.hunter.hear('throw', point(10, 3)), false, 'a knock under way does not turn to other noises');
  assert.equal(h.hunter.hear('sprint', point(0, -3)), false);
  assert.equal(h.hunter.heldNoise?.kind, 'throw', 'it keeps the throw over the weaker running step');
  for (let i = 0; i < 8 * 30 && thens === 0; i++) h.tick(1 / 30);
  assert.equal(hits.length, 1, 'the shoulder landed once');
  assert.equal(misses, 0);
  assert.equal(thens, 1, 'the hunt resumes after the knock');
  assert.ok(dist(hits[0]!, point(4, 0)) < 1.0, `hit on the rack face (at ${hits[0]!.x.toFixed(2)}, ${hits[0]!.z.toFixed(2)})`);
  assert.ok(h.hunter.position.x < 4 - 0.6, 'the body never passes into the rack');
  assert.notEqual(h.hunter.state, 'knock');
  assert.equal(h.hunter.state, 'orient', 'once the knock is done it turns to the throw it kept');
  assert.equal(h.hunter.focusKind, 'throw');
  assert.ok(dist(h.hunter.route.at(-1)!, point(10, 3)) < 1.0, 'and goes for it');
  assert.equal(h.hunter.heldNoise, null);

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

test('the Stalker crouches under a low deck on its own colliders, rises past it, and does not rear up into a sweep under it', async () => {
  // openspec stalker-weight-and-clearance task 3.2 (D3): a 1.94 m deck across z 4-8, like the Mezzanine's.
  const DECK: Box = { min: [-3, 1.94, 4], max: [3, 2.2, 8] };
  const model = await makeModel();
  const h = setup(async () => model, { colliders: true, boxes: [DECK] });
  await h.hunter.ready;
  const bones: import('three').Object3D[] = [];
  model.root.traverse((o) => { if ((o as { isBone?: boolean }).isBone) bones.push(o); });
  const p = new Vector3();
  const underDeckBonesClear = () => {
    for (const b of bones) {
      b.getWorldPosition(p);
      if (Math.abs(p.x) <= 3 && p.z >= 4 && p.z <= 8) assert.ok(p.y < 1.94, `${b.name} at ${p.y.toFixed(2)} m in the deck (root z ${h.hunter.position.z.toFixed(2)}, ${h.hunter.state}, ${model.gait.mode}, ${model.rig.basePose.name})`);
    }
  };
  assert.equal(h.hunter.hear('tote', point(0, 14)), true);
  let crouched = false;
  for (let i = 0; i < 30 * 16 && h.hunter.state !== 'search'; i++) {
    h.hunter.update(1 / 30, null);
    crouched ||= model.gait.crouching;
    underDeckBonesClear();
  }
  assert.ok(crouched, 'it crouched under the deck');
  assert.equal(h.hunter.state, 'search');
  assert.ok(dist(h.hunter.position, point(0, 14)) < 0.2, 'it reached the noise past the deck');
  assert.equal(model.gait.crouching, false, 'and rose once clear of it');

  // A noise under the deck: it arrives crouched and sniff-searches there, never rearing into the sweep.
  h.hunter.reset();
  assert.equal(h.hunter.hear('throw', point(0, 6)), true);
  let swept = false;
  for (let i = 0; i < 30 * 10; i++) {
    h.hunter.update(1 / 30, null);
    swept ||= model.gait.mode === 'sweep';
    underDeckBonesClear();
  }
  assert.equal(swept, false, 'no sweep under the deck');
  assert.ok(model.gait.searchProbes > 0, 'it sniff-searched instead');
  h.hunter.dispose();
});

test("a flail knock claws the object over on the first claw's blow; a flail that would land too late leaves it standing", async () => {
  // openspec stalker-weight-and-clearance task 4.3 (D5).
  const model = await makeModel();
  const h = setup(async () => model, { colliders: true });
  await h.hunter.ready;
  h.hunter.reset(true);
  h.hunter.wakeToProwl();
  const swings: string[] = [];
  model.onSwing = (arm) => swings.push(arm);
  const hits: P3[] = [];
  let thens = 0;
  let misses = 0;
  // The rack's west face (x = 4), flailed from the aisle 1.2 m in front of it.
  assert.equal(h.hunter.knock({
    approach: { x: 2.8, y: 0, z: 0 }, face: { x: 4, y: 1.4, z: 0 }, limit: 8, style: 'flail',
    onHit: (at) => hits.push(at), onMiss: () => { misses++; }, then: () => { thens++; },
  }), true);
  let swungAtHit = -1;
  for (let i = 0; i < 10 * 30 && thens === 0; i++) {
    h.tick(1 / 30);
    if (hits.length && swungAtHit < 0) swungAtHit = swings.length;
  }
  assert.equal(hits.length, 1, 'one blow knocks it');
  assert.equal(misses, 0);
  assert.equal(thens, 1);
  assert.ok(dist(hits[0]!, point(4, 0)) < 0.5, `the claw meets the face (at ${hits[0]!.x.toFixed(2)}, ${hits[0]!.z.toFixed(2)})`);
  assert.ok(h.hunter.position.x < 4 - 0.6, 'the body never passes into the rack');

  // Given less time than its blow takes: the object stays up, and the miss is reported.
  h.hunter.reset(true);
  h.hunter.wakeToProwl();
  hits.length = 0;
  thens = 0;
  misses = 0;
  const at = h.hunter.position;
  h.hunter.knock({
    approach: { x: at.x, y: 0, z: at.z }, face: { x: at.x + 1.2, y: 1.4, z: at.z }, limit: 0.3, style: 'flail',
    onHit: (p) => hits.push(p), onMiss: () => { misses++; }, then: () => { thens++; },
  });
  h.tick(2);
  assert.equal(hits.length, 0, 'a late flail knocks nothing over');
  assert.equal(misses, 1);
  assert.equal(thens, 1);
  h.hunter.dispose();
});

test('it shrieks as it locks onto a sound, at most once in 3 s however many it hears, and a throw has it shriek and then roar', async () => {
  // openspec stalker-weight-and-clearance task 6.3 (D9).
  const h = setup();
  await h.hunter.ready;
  h.hunter.wakeToProwl();
  h.tick(0.5);
  // A burst of running steps around it: it locks on to the first, and stays quiet for the rest of the burst.
  const heard: number[] = [];
  for (let i = 0; i < 7; i++) {
    if (h.hunter.hear('sprint', point(3 + (i % 3), i % 2 ? 1 : -1))) heard.push(h.now());
    h.tick(0.4);
  }
  assert.ok(heard.length >= 2, `it heard several steps (${heard.length})`);
  assert.equal(h.shrieks.length, 1, `one shriek for the burst (${h.shrieks.map((t) => t.toFixed(2)).join(', ')})`);
  assert.equal(h.roars.length, 0, 'no roar for steps');
  // Past the gap, a throw: the shriek, then the roar 0.35 s after it.
  h.tick(3);
  assert.equal(h.hunter.hear('throw', point(10, 0)), true);
  h.tick(1);
  assert.equal(h.shrieks.length, 2, 'a shriek for the throw');
  assert.equal(h.roars.length, 1, 'and its roar');
  h.hunter.dispose();
});

test('a live reset to a place the player sees never moves the body in a frame: it walks there; a load still places at once', async () => {
  // openspec ep02-freight-followups task 5.2 (D9).
  let watched = (p: P3) => dist(p, point(10, 0)) < 1.5;
  const h = setup(makeModel, { boxes: [], seen: (c) => watched(c) });
  await h.hunter.ready;
  h.hunter.wakeToProwl();
  h.tick(0.5);
  const before = { ...h.hunter.position };
  h.hunter.reset(true, true);
  h.tick(1 / 30);
  assert.ok(dist(h.hunter.position, before) < 0.2, 'not moved to the seen grille in one frame');
  let arrived = false;
  for (let i = 0; i < 30 * 20 && !arrived; i++) {
    const was = { ...h.hunter.position };
    h.tick(1 / 30);
    assert.ok(dist(h.hunter.position, was) < 0.5, 'it walks, never jumps');
    arrived = dist(h.hunter.position, point(10, 0)) < 1.0;
  }
  assert.ok(arrived, 'and gets there');

  // A live reset with neither end seen is a plain placement; a restore (live false) places even when seen.
  watched = () => false;
  h.hunter.reset(false, true);
  assert.ok(dist(h.hunter.position, point(0, 0)) < 0.1);
  watched = () => true;
  h.hunter.reset(true);
  assert.ok(dist(h.hunter.position, point(10, 0)) < 0.1, 'a restore is placed under the load cover');
  h.hunter.dispose();
});

test('a body that loads where the player is looking stays hidden, holding still, until that place is unseen', async () => {
  let watching = true;
  let release!: (m: Stalker) => void;
  const model = await makeModel();
  const h = setup(() => new Promise<Stalker>((resolve) => { release = resolve; }), { seen: () => watching });
  h.hunter.reset(false);
  h.hunter.wakeToProwl();
  release(model);
  await h.hunter.ready;
  assert.equal(model.root.visible, false, 'not shown in view');
  const at = model.root.position.clone();
  h.tick(1);
  assert.equal(model.root.visible, false);
  assert.ok(model.root.position.distanceTo(at) < 0.01, 'holding still while hidden');
  watching = false;
  h.tick(1 / 30);
  assert.equal(model.root.visible, true, 'shown once the place is unseen');
  h.hunter.dispose();
});

test('the gate charge: watched, it runs straight at the grille; unwatched, it keeps to the darker flank; it slams once, then searches and prowls on', async () => {
  // openspec ep02-freight-followups task 6.1 (D8). The grille is the line x = 12 in front of the hall, the player beyond it.
  const grille = { approach: { x: 10.4, y: 0, z: 0 }, face: { x: 11.9, y: 1.3, z: 0 } };
  const flanks = [[{ x: 4, y: 0, z: 3 }, { x: 9, y: 0, z: 3 }], [{ x: 4, y: 0, z: -3 }, { x: 9, y: 0, z: -3 }]];
  const run = async (watchedAt: (p: P3) => boolean, lit: (p: P3) => number) => {
    const h = setup(makeModel, { boxes: [], seen: (c) => watchedAt(c), lightAt: lit });
    await h.hunter.ready;
    h.hunter.reset(false);
    h.hunter.wakeToProwl();
    h.tick(0.2);
    const states: string[] = [];
    const slams: P3[] = [];
    let thens = 0;
    assert.equal(h.hunter.chargeGate({ ...grille, flanks, limit: 14, onSlam: (at) => slams.push(at), then: () => { thens++; } }), true);
    const route = [...h.hunter.route];
    assert.equal(h.hunter.hear('throw', point(0, 4)), false, 'committed to the charge');
    for (let i = 0; i < 30 * 24 && states.at(-1) !== 'prowl'; i++) {
      h.tick(1 / 30);
      if (states.at(-1) !== h.hunter.state) states.push(h.hunter.state);
    }
    h.hunter.dispose();
    return { route, states, slams, thens };
  };

  // Watched where it stands: no detour by a flank.
  const watched = await run((p) => p.x < 1, () => 0);
  assert.ok(watched.route.every((p) => Math.abs(p.z) < 2.5), `straight at the grille (${watched.route.map((p) => p.z.toFixed(1)).join(', ')})`);
  assert.equal(watched.slams.length, 1, 'it slams the bars once');
  assert.ok(watched.slams[0]!.x > 10.6, 'at the bars');
  assert.deepEqual(watched.states.slice(0, 1), ['gate_charge']);
  assert.ok(watched.states.includes('search') && watched.states.at(-1) === 'prowl', `then searches and prowls on (${watched.states.join(' > ')})`);
  assert.equal(watched.thens, 1);

  // Unwatched, the north flank lit and the south one dark: it comes round by the south.
  const unwatched = await run(() => false, (p) => (p.z > 1 ? 1 : 0));
  assert.ok(unwatched.route.some((p) => dist(p, flanks[1]![1]!) < 1.2), 'by the dark south flank');
  assert.ok(!unwatched.route.some((p) => p.z > 2), 'not the lit north one');
  assert.equal(unwatched.slams.length, 1);
  // Unwatched but the south flank seen: the north one, dark or not.
  // (A lane is joined where it hides it best: with nothing seen on the way, at its corner.)
  const southSeen = await run((p) => p.z < -2, () => 0);
  assert.ok(southSeen.route.some((p) => dist(p, flanks[0]![1]!) < 1.2), 'by the unseen north flank');
});

test('after the gate slam it turns back into the hall and is put to rest once unseen, never while watched (ep02-breach-hide-polish D6)', async () => {
  const grille = { approach: { x: 10.4, y: 0, z: 0 }, face: { x: 11.9, y: 1.3, z: 0 } };
  let watched = true;
  const h = setup(makeModel, { boxes: [], seen: () => watched });
  await h.hunter.ready;
  h.hunter.reset(false);
  h.hunter.wakeToProwl();
  h.tick(0.2);
  const slams: P3[] = [];
  assert.equal(h.hunter.chargeGate({ ...grille, flanks: [], limit: 14, onSlam: (at) => slams.push(at) }), true);
  h.hunter.restOnceUnseen();
  // Watched all the way: it slams, turns back, and goes on, in plain sight.
  for (let i = 0; i < 30 * 20 && h.hunter.state === 'gate_charge'; i++) h.tick(1 / 30);
  assert.equal(slams.length, 1);
  h.tick(2);
  assert.ok(h.hunter.isActive && h.hunter.resting, 'never put away while seen');
  assert.ok(h.hunter.bodyOut);
  // Out of sight: at rest at once, hidden and still, and it stays so.
  watched = false;
  h.tick(1 / 30);
  assert.equal(h.hunter.isActive, false);
  assert.equal(h.hunter.bodyOut, false);
  const steps = h.steps.length;
  const at = { ...h.hunter.position };
  watched = true;
  h.tick(5);
  assert.equal(h.steps.length, steps, 'not a step more');
  assert.ok(dist(h.hunter.position, at) < 1e-6, 'not moved');
  assert.equal(h.hunter.isActive, false, 'seen again, it does not come back');
  assert.equal(h.hunter.hear('throw', point(0, 4)), false, 'nor does a noise wake it');
  h.hunter.dispose();
});

test('a rest ordered while it charges waits for the slam, even unseen; a reset cancels it', async () => {
  const grille = { approach: { x: 10.4, y: 0, z: 0 }, face: { x: 11.9, y: 1.3, z: 0 } };
  const h = setup(makeModel, { boxes: [], seen: () => false });
  await h.hunter.ready;
  h.hunter.reset(false);
  h.hunter.wakeToProwl();
  h.tick(0.2);
  const slams: P3[] = [];
  assert.equal(h.hunter.chargeGate({ ...grille, flanks: [], limit: 14, onSlam: (at) => slams.push(at) }), true);
  h.hunter.restOnceUnseen();
  h.tick(0.5);
  assert.equal(h.hunter.state, 'gate_charge', 'still on its way to the bars');
  for (let i = 0; i < 30 * 20 && h.hunter.isActive; i++) h.tick(1 / 30);
  assert.equal(slams.length, 1, 'the slam is never cut short');
  assert.equal(h.hunter.isActive, false);
  h.hunter.reset(true);
  assert.equal(h.hunter.resting, false);
  h.hunter.dispose();
});

// openspec ep02-freight-sound-and-escape task 5.3 (D3): competing sounds, kept and stale sounds, bounces, the listening
// pause and the withdrawal to dispatch, running steps, a reachable lunge, and a noise it cannot reach.

test('a thrown thing outranks steps, the grille and the stair lamp; a newer throw replaces it; a sprint right beside it breaks the lure', async () => {
  const h = setup();
  await h.hunter.ready;
  h.hunter.reset(true);
  h.tick(0.2);
  assert.equal(h.hunter.focusKind, 'grille', 'searching round dispatch');
  assert.equal(h.hunter.hear('throw', point(3, 3)), true);
  assert.equal(h.hunter.state, 'orient');
  assert.equal(h.hunter.focusKind, 'throw');
  h.tick(0.1);
  assert.equal(h.hunter.hear('lamp', point(7, -3)), false, 'the stair lamp does not take it off a lure');
  assert.equal(h.hunter.hear('grille', point(10, 0)), false, 'nor the grille');
  assert.equal(h.hunter.hear('footstep', point(8, 0)), false, 'nor walking steps');
  assert.equal(h.hunter.hear('sprint', point(7, 3)), false, 'nor running steps away from it');
  assert.equal(h.hunter.focusKind, 'throw');
  h.tick(1);
  assert.equal(h.hunter.hear('throw', point(-1, -3)), true, 'a second lure, later, wins');
  assert.ok(dist(h.hunter.route.at(-1)!, point(-1, -3)) < 1.0);
  const at = h.hunter.position;
  assert.equal(h.hunter.hear('sprint', { x: at.x + 2, y: 0, z: at.z }), true, 'a sprint 2 m off is heard over it');
  assert.equal(h.hunter.focusKind, 'sprint');
  h.hunter.dispose();
});

test('a bounce of the impact it has is the same noise: no new route, shriek or roar', async () => {
  const h = setup();
  await h.hunter.ready;
  h.hunter.wakeToProwl();
  h.tick(0.3);
  assert.equal(h.hunter.hear('throw', point(10, 0)), true);
  const end = { ...h.hunter.route.at(-1)! };
  const legs = h.hunter.route.length;
  h.tick(0.2);
  assert.equal(h.hunter.hear('throw', point(10.6, 0.4)), true, 'heard, as the same noise');
  assert.equal(h.hunter.route.length, legs);
  assert.ok(dist(h.hunter.route.at(-1)!, end) < 1e-6, 'its route is unchanged');
  h.tick(2);
  assert.equal(h.shrieks.length, 1, 'one shriek');
  assert.equal(h.roars.length, 1, 'one roar for one throw');
  h.hunter.dispose();
});

test('a running step kept while it is held out of sight wakes it once shown, unless the step has gone stale', async () => {
  for (const [wait, expected] of [[0.5, 'orient'], [3, 'waiting']] as const) {
    let watching = true;
    let release!: (m: Stalker) => void;
    const model = await makeModel();
    const h = setup(() => new Promise<Stalker>((resolve) => { release = resolve; }), { seen: () => watching });
    release(model);
    await h.hunter.ready;
    assert.equal(model.root.visible, false, 'loaded in view: hidden');
    assert.equal(h.hunter.hear('sprint', point(4, 3)), false, 'kept, not acted on, while hidden');
    assert.equal(h.hunter.heldNoise?.kind, 'sprint');
    h.tick(wait);
    watching = false;
    h.tick(1 / 30);
    assert.equal(model.root.visible, true);
    assert.equal(h.hunter.state, expected, `kept ${wait} s`);
    assert.equal(h.hunter.heldNoise, null, 'and the kept step is gone either way');
    h.hunter.dispose();
  }
});

test('a crash right beside it is lunged at claw first, then searched; a throw heard during the lunge is taken when it lands', async () => {
  const model = await makeModel();
  const h = setup(async () => model, { boxes: [] });
  await h.hunter.ready;
  h.hunter.reset(true);
  h.tick(0.1);
  const crash = point(12, 0);
  assert.ok(dist(h.hunter.position, crash) < 3, 'the crash is within a lunge');
  assert.equal(h.hunter.hear('lamp', crash), true);
  assert.equal(h.hunter.state, 'investigate', 'no coil: straight at it');
  assert.equal(model.gait.mode, 'move', 'a lunge');
  for (let i = 0; i < 30 * 3 && h.hunter.state === 'investigate'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'search');
  assert.equal(h.hunter.focusKind, 'lamp');
  assert.ok(dist(h.hunter.position, crash) < 1.8, `it lunged onto it (${dist(h.hunter.position, crash).toFixed(2)} m off)`);

  h.hunter.reset(true);
  h.tick(0.1);
  assert.equal(h.hunter.hear('lamp', crash), true);
  h.tick(1 / 30);
  assert.equal(h.hunter.hear('throw', point(0, 3)), false, 'mid-lunge it cannot turn');
  assert.equal(h.hunter.heldNoise?.kind, 'throw');
  for (let i = 0; i < 30 * 3 && h.hunter.state === 'investigate'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.focusKind, 'throw', 'it lands, and turns to the throw it heard');
  assert.equal(h.hunter.state, 'orient');
  h.hunter.dispose();
});

test('an empty search ends in a still listening pause, marked by its search cue, that carries walking steps farther; then it withdraws to search round dispatch and patrols on', async () => {
  const h = setup(makeModel, { boxes: [] });
  await h.hunter.ready;
  h.hunter.reset(true);
  h.tick(0.1);
  const lure = point(0, 3);
  assert.equal(h.hunter.hear('throw', lure), true);
  for (let i = 0; i < 30 * 25 && h.hunter.state !== 'listen'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'listen');
  assert.equal(h.hunter.focusKind, 'throw', 'listening after the lure');
  const marker = h.cues.filter((c) => c.cue === 'search' && c.state === 'listen');
  assert.equal(marker.length, 1, 'one search cue marks the pause');
  const still = { ...h.hunter.position };
  // Beyond even its listening reach (7.5 x 1.4 = 10.5 m): nothing.
  assert.equal(h.hunter.hear('footstep', { x: still.x, y: 0, z: still.z + 11 }), false);
  h.tick(1.5);
  assert.equal(h.hunter.state, 'listen');
  assert.ok(dist(h.hunter.position, still) < 0.1, 'it stands still while it listens');

  // Nothing more: it withdraws to dispatch, searches round the opening, then patrols away from it.
  for (let i = 0; i < 30 * 3 && h.hunter.state === 'listen'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'prowl');
  assert.equal(h.hunter.withdrawing, true);
  assert.ok(dist(h.hunter.route.at(-1)!, point(10, 0)) < 1.0, 'back toward dispatch');
  assert.ok(dist(h.hunter.position, point(10, 0)) > 5, 'from where it listened');
  // A prowl is slow (0.9 m/s): about 10 m back.
  for (let i = 0; i < 30 * 25 && h.hunter.state === 'prowl'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'search', 'it searches round dispatch on arrival');
  assert.equal(h.hunter.focusKind, 'grille');
  assert.ok(dist(h.hunter.position, point(10, 0)) < 2.5 + 0.1);
  for (let i = 0; i < 30 * 10 && h.hunter.state === 'search'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'prowl', 'then patrols on: never parked in the opening');
  assert.equal(h.hunter.withdrawing, false);
  assert.ok(dist(h.hunter.route.at(-1)!, point(0, 4)) < 1.0, 'toward its patrol point');
  // Prowling, a walking step 9 m off is out of earshot...
  const p = h.hunter.position;
  assert.equal(h.hunter.hear('footstep', { x: p.x + 9, y: 0, z: p.z }), false, 'a walk carries 7.5 m');

  // ...but the same step while it listens is heard.
  assert.equal(h.hunter.hear('throw', lure), true);
  for (let i = 0; i < 30 * 25 && h.hunter.state !== 'listen'; i++) h.tick(1 / 30);
  assert.equal(h.hunter.state, 'listen');
  const q = h.hunter.position;
  assert.equal(h.hunter.hear('footstep', { x: q.x, y: 0, z: q.z + 9 }), true, 'listening, it hears a walk 9 m off');
  assert.equal(h.hunter.focusKind, 'footstep');
  assert.equal(h.hunter.state, 'orient');
  h.hunter.dispose();
});

test('two heard running steps lead the charge along clear floor, never through a rack or after silence', async () => {
  const model = await makeModel();
  const h = setup(async () => model, { colliders: true });
  await h.hunter.ready;
  try {
    for (const z of [3.5, 0]) {
      h.hunter.reset();
      assert.ok(h.hunter.hear('sprint', point(1, z)));
      h.tick(0.3);
      assert.ok(h.hunter.hear('sprint', point(2.5, z)));
      const goal = h.hunter.route.at(-1)!;
      if (z === 0) assert.equal(goal.x, 2.5, 'solid shelving blocks the lead');
      else assert.ok(goal.x > 2.5 && goal.x < 7, 'bounded interception');
      h.tick(0.7, point(-5, -5));
      assert.equal(h.hunter.route.at(-1)!.x, goal.x, 'a silent player is not tracked');
    }
  } finally {
    h.hunter.dispose();
  }
});

test('crossing the body of a charging hunter registers even in one stride, a passing brush does not', async () => {
  const h = setup(makeModel, { boxes: [] });
  await h.hunter.ready;
  try {
    h.hunter.reset(true);
    assert.ok(h.hunter.hear('sprint', point(2, 0)));
    h.tick(1);
    assert.equal(h.hunter.state, 'investigate');
    const at = h.hunter.position;
    h.tick(1 / 30, point(at.x, at.z + 0.95));
    assert.equal(h.catches(), 0);
    h.tick(1 / 30, point(at.x, at.z));
    assert.equal(h.catches(), 1);
  } finally {
    h.hunter.dispose();
  }
});

test('running steps redirect the turn without holding it in place: it sets off and closes on the runner', async () => {
  const h = setup();
  await h.hunter.ready;
  h.hunter.reset(true);
  h.tick(0.1);
  // A runner along z = 3 toward the grille side at 5 m/s, a step every 0.3 s.
  let firstHeard = -1;
  let setOff = -1;
  let nearest = Infinity;
  for (let i = 0; i < 12 && h.catches() === 0; i++) {
    const step = point(-1 + 1.5 * i, 3);
    if (h.hunter.hear('sprint', step) && firstHeard < 0) firstHeard = h.now();
    for (let k = 1; k <= 9; k++) {
      const feet = point(-1 + 1.5 * (i + k / 9), 3);
      h.tick(1 / 30, feet);
      if (setOff < 0 && h.hunter.state === 'investigate') setOff = h.now();
      nearest = Math.min(nearest, dist(h.hunter.position, feet));
    }
  }
  assert.ok(firstHeard >= 0, 'it hears the run');
  assert.ok(setOff >= 0 && setOff - firstHeard < 1.0, `it sets off after ${(setOff - firstHeard).toFixed(2)} s`);
  assert.ok(h.catches() === 1 || nearest < 2, `it closes on him (nearest ${nearest.toFixed(2)} m, ${h.catches()} catches)`);
  h.hunter.dispose();
});

test('a noise it cannot reach changes nothing: it keeps the lure it has', async () => {
  // A closed pen at x 22-28, z -3..3: a can landing inside it has no way in.
  const pen: Box[] = [
    { min: [22, 0, -3], max: [22.2, 2.4, 3] },
    { min: [27.8, 0, -3], max: [28, 2.4, 3] },
    { min: [22, 0, 2.8], max: [28, 2.4, 3] },
    { min: [22, 0, -3], max: [28, 2.4, -2.8] },
  ];
  const h = setup(makeModel, { colliders: true, boxes: [RACK, ...pen] });
  await h.hunter.ready;
  h.hunter.reset(true);
  h.tick(0.1);
  assert.equal(h.hunter.hear('throw', point(-1, 3)), true);
  const target = { ...h.hunter.route.at(-1)! };
  h.tick(1);
  assert.equal(h.hunter.hear('throw', point(25, 0)), false, 'sealed in: no route to it');
  assert.equal(h.hunter.focusKind, 'throw');
  assert.ok(dist(h.hunter.route.at(-1)!, target) < 1e-6, 'still on its way to the first');
  h.hunter.dispose();
});
