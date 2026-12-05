import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/rng.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { DEFAULT_MOTOR, moveBody, type MotorState } from '../actors/motor.ts';
import { CollisionWorld } from '../world/collision.ts';
import { Level } from '../world/level.ts';
import { KitRegistry } from '../world/registry.ts';
import { createRapierEngine } from './rapierAdapter.ts';
import { PhysicsWorld } from './world.ts';
import { BodyPusher, PhysicsProps, PlayerPusher } from './interaction.ts';
import { physicsDebris, STATIC_AFTER } from './debris.ts';

// physical-interaction spec, Block 5 tasks 6.1 and 6.3, headless (a stub 2D canvas for the gore system's textures).
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };
const { GoreSystem } = await import('../actors/gore.ts');

const STEP = 1 / 60;
const WALK = 3.2;

function floorRoom(): CollisionWorld {
  const c = new CollisionWorld();
  c.add({ min: [-10, -0.2, -10], max: [10, 0, 10] }, 'floor', 'concrete');
  return c;
}

/** Walk the player motor from x = -3 to x = 3 along z = 0; return the per-step feet positions. */
function walk(colliders: CollisionWorld, each?: (feet: MotorState) => void): MotorState[] {
  const s: MotorState = { x: -3, y: 0, z: 0, vy: 0, grounded: true };
  const trail: MotorState[] = [];
  for (let i = 0; i < Math.round(6 / WALK / STEP); i++) {
    moveBody(s, WALK * STEP, 0, STEP, DEFAULT_MOTOR, colliders);
    each?.(s);
    trail.push({ ...s });
  }
  return trail;
}

test('walking over a severed arm nudges it aside and leaves the player speed and height unchanged', async () => {
  const colliders = floorRoom();
  const baseline = walk(colliders);

  const world = await PhysicsWorld.create(createRapierEngine, colliders);
  const gore = new GoreSystem(new Rng('push'));
  const debris = physicsDebris(world);
  gore.setDebrisBackend(debris);
  const arm = new THREE.Group();
  arm.position.set(0, 0.06, -0.15);
  arm.updateMatrixWorld(true);
  gore.addDebris(arm, new THREE.Vector3(), [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0.6)], 0.05, noop);
  // Let it settle and lock (as an arm lying there a while would be).
  for (let i = 0; i < Math.round((STATIC_AFTER + 0.5) / STEP); i++) {
    world.step(STEP);
    gore.update(STEP);
  }
  const before = arm.position.clone();

  const pusher = new PlayerPusher(world, DEFAULT_MOTOR.radius);
  const pushed = walk(colliders, (feet) => {
    debris.wakeNear(feet, DEFAULT_MOTOR.radius + 0.8);
    pusher.update(feet);
    world.step(STEP);
    gore.update(STEP);
  });
  for (let i = 0; i < 60; i++) {
    world.step(STEP);
    gore.update(STEP);
  }
  assert.ok(arm.position.distanceTo(before) > 0.2, `the arm moved (${arm.position.distanceTo(before).toFixed(2)} m)`);
  assert.ok(arm.position.y < 0.3, 'and stays on the floor');
  assert.deepEqual(pushed, baseline, 'the player walked exactly as without the arm');
  pusher.destroy();
  world.destroy();
});

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true }) : Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

/** One 3 x 1 cell room with a crate marked dynamic at x = 0 and a locker (unmarked) at x = 8. */
function propLevel(): Level {
  const cells = [0, 1, 2].map((x) => [x, 0, 0] as [number, number, number]);
  const data: LevelData = {
    id: 'props_test',
    seed: 1,
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    rooms: [
      {
        id: 'A',
        name: 'A',
        pieces: [{ kit: 'floor', cells }],
        props: [
          { kit: 'crate', pos: [0, 0, 0], params: { id: 'crate_a' }, dynamic: { mass: 20 } },
          { kit: 'locker', pos: [8, 0, 0] },
        ],
      },
    ],
    doors: [],
    checkpoints: [],
  };
  return new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene() });
}

test('only props marked dynamic get a body; the player pushes one, and its collision follows it', async () => {
  const level = propLevel();
  assert.deepEqual(level.physicsProps().map((p) => p.id), ['crate_a']);
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const props = new PhysicsProps(world, level);
  const pusher = new PlayerPusher(world, DEFAULT_MOTOR.radius);
  const crate = level.propState('crate_a')!;
  const startX = crate.pos.x;
  const lockerBoxes = level.collision.colliders.filter((c) => c.minX > 7).map((c) => [c.minX, c.maxX, c.minY]);

  // Walk into the crate from -x at walking speed; the motor collides with the crate's live boxes.
  const s: MotorState = { x: -2, y: 0, z: 0, vy: 0, grounded: true };
  for (let i = 0; i < 80; i++) {
    moveBody(s, WALK * STEP, 0, STEP, DEFAULT_MOTOR, level.collision);
    pusher.update(s);
    world.step(STEP);
    props.sync();
  }
  const moved = level.propState('crate_a')!;
  assert.ok(moved.pos.x - startX > 1, `the crate was pushed (${(moved.pos.x - startX).toFixed(2)} m)`);
  assert.ok(s.x > 0, `and the player kept walking behind it (feet at x ${s.x.toFixed(2)})`);
  const box = moved.colliders[0]!;
  assert.ok(box.minX > s.x, 'its collision box moved with it, ahead of the player');
  assert.deepEqual(level.collision.colliders.filter((c) => c.minX > 7).map((c) => [c.minX, c.maxX, c.minY]), lockerBoxes, 'the unmarked locker never moved');

  // A blast at the locker does nothing to it: it has no body, only its static mirror.
  const hit = world.engine.raycast({ x: 6, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 5);
  assert.ok(hit, 'the locker is solid to physics');
  assert.equal(props.near({ x: 8, y: 0, z: 0 }, 1.5).length, 0, 'and there is no locker body to push');
  pusher.destroy();
  world.destroy();
});

test('a level reset puts a pushed prop back, and the rebuilt world starts it there', async () => {
  const level = propLevel();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const props = new PhysicsProps(world, level);
  const body = props.bodyOf('crate_a')!;
  world.engine.applyImpulse(body, { x: 80, y: 0, z: 0 });
  for (let i = 0; i < 60; i++) {
    world.step(STEP);
    props.sync();
  }
  assert.ok(level.propState('crate_a')!.pos.x > 0.5, 'pushed away');
  const reset = world.reset();
  props.sync(); // while the reset is in flight: must not write the old body over the level's restore
  level.setPropTransform('crate_a', { x: 0, y: 0, z: 0 }, 0); // what level:reset does
  props.sync();
  await reset;
  for (let i = 0; i < 30; i++) {
    world.step(STEP);
    props.sync();
  }
  assert.ok(Math.abs(level.propState('crate_a')!.pos.x) < 0.05, `back at its spot (${level.propState('crate_a')!.pos.x.toFixed(3)})`);
  assert.equal(props.ids.length, 1);
  world.destroy();
});

// livelier-cart-slam D4, D11 (physical-interaction "Scripted impacts throw loose objects", "A scripted pose can be
// given to loose objects"): loose boxes on a floor, standing in for the cart's instruments.
async function looseBoxes(at: Array<[number, number]>) {
  const colliders = floorRoom();
  const world = await PhysicsWorld.create(createRapierEngine, colliders);
  const objects = at.map(([x, z]) => {
    const o = new THREE.Group();
    o.position.set(x, 0, z);
    o.updateMatrixWorld(true);
    return o;
  });
  const heard: string[] = [];
  const source = {
    physicsProps: () => objects.map((object, i) => ({ id: `box${i}`, mass: 0.3, loose: true, sound: 'metal' as const, object, localColliders: [{ min: [-0.05, 0, -0.05] as [number, number, number], max: [0.05, 0.1, 0.05] as [number, number, number] }], colliders: [] })),
    setPropPose: (id: string, pos: { x: number; y: number; z: number }, q: { x: number; y: number; z: number; w: number }) => {
      const o = objects[Number(id.slice(3))]!;
      o.position.set(pos.x, pos.y, pos.z);
      o.quaternion.set(q.x, q.y, q.z, q.w);
      return true;
    },
  };
  const props = new PhysicsProps(world, source, (i) => void (i.speed > 0.5 && heard.push(i.id)));
  const run = (s: number): void => {
    for (let i = 0; i < Math.round(s / STEP); i++) {
      world.step(STEP);
      props.sync(STEP);
    }
  };
  run(1);
  return { world, props, objects, heard, run };
}

test('a burst throws the loose objects in reach up and away from the impact, and leaves the far ones', async () => {
  const g = await looseBoxes([[0.3, 0], [-0.3, 0], [0, 0.3], [1, 0]]);
  const before = g.objects.map((o) => o.position.clone());
  assert.equal(g.props.burst({ x: 0, y: 0.05, z: 0 }, 0.6, 1, { up: 0.6, seed: 't' }), 3);
  let highest = 0;
  for (let i = 0; i < 20; i++) {
    g.run(STEP);
    highest = Math.max(highest, ...g.objects.slice(0, 3).map((o) => o.position.y));
  }
  g.run(2);
  assert.ok(highest > 0.05, `they go up (${highest.toFixed(2)} m)`);
  for (const i of [0, 1, 2]) {
    const out = g.objects[i]!.position.clone().setY(0).length() - before[i]!.clone().setY(0).length();
    assert.ok(out > 0.1, `box${i} is thrown away from the impact (${out.toFixed(2)} m)`);
  }
  assert.ok(g.objects[3]!.position.distanceTo(before[3]!) < 0.01, 'the far one does not move');
  g.world.destroy();
});

test('a stronger burst throws the same object further', async () => {
  const far = async (strength: number): Promise<number> => {
    const g = await looseBoxes([[0.2, 0]]);
    g.props.burst({ x: 0, y: 0.05, z: 0 }, 0.6, strength, { up: 0.5, seed: 's' });
    g.run(3);
    const d = g.objects[0]!.position.x;
    g.world.destroy();
    return d;
  };
  const [weak, strong] = [await far(1), await far(2)];
  assert.ok(strong > weak + 0.1, `strength 2 goes further (${weak.toFixed(2)} m, then ${strong.toFixed(2)} m)`);
});

test('placing a loose object puts it at rest where it is told, silently', async () => {
  const g = await looseBoxes([[0, 0]]);
  const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  // On its side: 0.05 m half-height once turned, so its centre sits 0.05 m up; the box origin is its base.
  assert.ok(g.props.place('box0', { x: 1, y: 0.05, z: 0.5 }, turned));
  g.run(2);
  const o = g.objects[0]!;
  assert.ok(o.position.distanceTo(new THREE.Vector3(1, 0.05, 0.5)) < 0.03, `it lies where it was put (${o.position.toArray().map((v) => v.toFixed(2)).join(', ')})`);
  assert.ok(o.quaternion.angleTo(turned) < 0.1, 'turned as it was put');
  assert.deepEqual(g.heard, [], 'and makes no sound');
  g.world.destroy();
});

test('destroying the pusher after the world was destroyed makes no engine call', async () => {
  const world = await PhysicsWorld.create(createRapierEngine, floorRoom());
  const pusher = new PlayerPusher(world, DEFAULT_MOTOR.radius);
  pusher.update({ x: 0, y: 0, z: 0 });
  assert.equal(world.engine.liveCounts().bodies, 1);
  let destroyed = 0;
  world.engine.destroyBody = () => void destroyed++;
  world.destroy();
  pusher.destroy();
  assert.equal(destroyed, 0);
});

/** One 3 x 3 cell room with a ceiling_vent and a wall_vent placed off-origin to test latched physics and fallbacks. */
function ventLevel() {
  const cells: Array<[number, number, number]> = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) cells.push([x, 0, z]);
  const events = new EventBus();
  const data: LevelData = {
    id: 'vents_test',
    seed: 2,
    playerStart: { room: 'A', pos: [4, 0, 4], yaw: 0 },
    rooms: [
      {
        id: 'A',
        name: 'A',
        height: 4,
        pieces: [{ kit: 'floor', cells }],
        props: [
          { kit: 'ceiling_vent', pos: [4, 0, 4], params: { id: 'cv', ceiling: 3.6, size: 0.7 } },
          { kit: 'wall_vent_panel', pos: [4, 0, 8], rot: 0, params: { id: 'wv', width: 0.85, height: 0.95, depth: 0.35 } },
        ],
      },
    ],
    doors: [],
    checkpoints: [],
  };
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene() });
  return { level, events };
}

test('latched ceiling_vent and wall_vent stay flush until released, tumble with metal impacts, never block movement, and are pushable', async () => {
  const { level, events } = ventLevel();
  const cvStart = level.propState('cv')!;
  const wvStart = level.propState('wv')!;
  assert.equal(cvStart.colliders.length, 0, 'ceiling_vent never enters CollisionWorld');
  assert.equal(wvStart.colliders.length, 0, 'wall_vent never enters CollisionWorld');
  assert.ok(cvStart.pos.y > 3.5, `ceiling_vent starts at ceiling (${cvStart.pos.y.toFixed(2)})`);
  assert.ok(wvStart.pos.z > 7.5, `wall_vent starts at wall (${wvStart.pos.z.toFixed(2)})`);

  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const impacts: Array<{ id: string; material: string; speed: number }> = [];
  const props = new PhysicsProps(world, level, (i) => impacts.push({ id: i.id, material: i.material, speed: i.speed }));
  const pusher = new PlayerPusher(world, DEFAULT_MOTOR.radius);

  // Step while still latched: neither moves and neither makes a sound.
  for (let i = 0; i < 30; i++) {
    world.step(STEP);
    props.sync(STEP);
  }
  assert.ok(level.propState('cv')!.pos.distanceTo(cvStart.pos) < 1e-4, 'latched ceiling_vent stays flush');
  assert.ok(level.propState('wv')!.pos.distanceTo(wvStart.pos) < 1e-4, 'latched wall_vent stays flush');
  assert.equal(impacts.length, 0, 'no impact sounds while latched');

  // Blast both loose!
  events.emit('ventGrate:set' as never, { id: 'cv', state: 'fallen' } as never);
  events.emit('ventGrate:set' as never, { id: 'wv', state: 'fallen' } as never);
  for (let i = 0; i < 180; i++) {
    world.step(STEP);
    props.sync(STEP);
  }
  const cvLanded = level.propState('cv')!;
  const wvLanded = level.propState('wv')!;
  assert.ok(cvLanded.pos.y < 0.25, `ceiling_vent fell to the deck (y=${cvLanded.pos.y.toFixed(2)})`);
  assert.ok(wvLanded.pos.y < 0.25, `wall_vent landed on the deck (y=${wvLanded.pos.y.toFixed(2)})`);
  assert.ok(wvLanded.pos.z < wvStart.pos.z - 0.5, `wall_vent blasted outward into room (z=${wvLanded.pos.z.toFixed(2)})`);
  assert.ok(impacts.some((i) => i.id === 'cv' && i.material === 'metal' && i.speed > 0.5), 'ceiling_vent emitted metal ImpactAudio');
  assert.ok(impacts.some((i) => i.id === 'wv' && i.material === 'metal' && i.speed > 0.5), 'wall_vent emitted metal ImpactAudio');

  // Walk the player straight across the fallen ceiling grate's centre: it gets pushed aside without impeding the motor.
  const cvPose = level.propPose('cv')!;
  const beforePush = cvPose.pos.clone();
  const center = new THREE.Vector3(0.35, 0, 0).applyQuaternion(cvPose.rotation).add(cvPose.pos);
  const s: MotorState = { x: center.x - 1.5, y: 0, z: center.z, vy: 0, grounded: true };
  for (let i = 0; i < 90; i++) {
    moveBody(s, WALK * STEP, 0, STEP, DEFAULT_MOTOR, level.collision);
    pusher.update(s);
    world.step(STEP);
    props.sync(STEP);
  }
  const movedDist = level.propState('cv')!.pos.distanceTo(beforePush);
  assert.ok(movedDist > 0.1, `PlayerPusher nudged the fallen grate (${movedDist.toFixed(3)} m)`);
  assert.ok(s.x > center.x + 1.0, 'player walked cleanly across without being blocked');

  pusher.destroy();
  world.destroy();
});

test('latched vents use ballistic fallback when physics is off, staying at their room position', () => {
  const { level, events } = ventLevel();
  const sounds: string[] = [];
  events.on('world:sfx', (ev) => sounds.push(ev.sound));
  const cvStart = level.propState('cv')!;
  const wvStart = level.propState('wv')!;

  events.emit('ventGrate:set' as never, { id: 'cv', state: 'fallen' } as never);
  events.emit('ventGrate:set' as never, { id: 'wv', state: 'fallen' } as never);
  let t = 0;
  for (let i = 0; i < 180; i++) {
    t += STEP;
    level.update(t, STEP, new THREE.Vector3(4, 1.6, 4), false);
  }
  const cvEnd = level.propState('cv')!;
  const wvEnd = level.propState('wv')!;
  assert.ok(Math.abs(cvEnd.pos.y - 0.012) < 0.01, `fallback ceiling_vent on floor (${cvEnd.pos.y.toFixed(3)})`);
  assert.ok(Math.abs(cvEnd.pos.x - cvStart.pos.x) < 0.2, `fallback ceiling_vent stayed under its duct (${cvEnd.pos.x.toFixed(2)} vs ${cvStart.pos.x.toFixed(2)})`);
  assert.ok(Math.abs(wvEnd.pos.y - 0.014) < 0.01, `fallback wall_vent on floor (${wvEnd.pos.y.toFixed(3)})`);
  assert.ok(wvEnd.pos.z < wvStart.pos.z - 0.5, `fallback wall_vent flew into room (${wvEnd.pos.z.toFixed(2)})`);
  assert.equal(sounds.filter((s) => s === 'grateClatter').length, 2, 'each vent played grateClatter once');
});

test('instant fallen restore snaps latched vents silently to the floor, and level:reset re-latches them', async () => {
  const { level, events } = ventLevel();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const impacts: string[] = [];
  const sfx: string[] = [];
  events.on('world:sfx', (ev) => sfx.push(ev.sound));
  const props = new PhysicsProps(world, level, (i) => impacts.push(i.id));

  events.emit('ventGrate:set' as never, { id: 'cv', state: 'fallen', instant: true } as never);
  events.emit('ventGrate:set' as never, { id: 'wv', state: 'fallen', instant: true } as never);
  for (let i = 0; i < 60; i++) {
    world.step(STEP);
    props.sync(STEP);
  }
  assert.ok(level.propState('cv')!.pos.y < 0.1, 'cv snapped to floor');
  assert.ok(level.propState('wv')!.pos.y < 0.1, 'wv snapped to floor');
  assert.deepEqual(impacts, [], 'zero physics impact sounds on instant restore');
  assert.deepEqual(sfx, [], 'zero fallback sfx on instant restore');

  // Level reset + physics world reset puts both back flush and kinematic.
  const reset = world.reset();
  events.emit('level:reset', {});
  await reset;
  for (let i = 0; i < 30; i++) {
    world.step(STEP);
    props.sync(STEP);
  }
  assert.ok(level.propState('cv')!.pos.y > 3.5, 'cv re-latched at ceiling');
  assert.ok(level.propState('wv')!.pos.z > 7.5, 'wv re-latched at wall');
  world.destroy();
});

test('a creature-sized body pusher charging through a crate shoves it aside and keeps its own line, and crouches lower', async () => {
  // openspec stalker-weight-and-clearance task 5.1 (D7): the Stalker's 0.72 m body, 1.85 m tall, at a 4.5 m/s charge.
  const level = propLevel();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const props = new PhysicsProps(world, level);
  const pusher = new BodyPusher(world, 0.72 + 0.12, 1.85);
  assert.ok(pusher instanceof BodyPusher && new PlayerPusher(world, DEFAULT_MOTOR.radius) instanceof BodyPusher, 'the player pusher is a body pusher');
  const crate = level.propState('crate_a')!.pos.clone();
  // The creature's root is scripted (its gait follows its path): the pusher follows it, and nothing it hits moves it.
  const feet = { x: -3, y: 0, z: 0.2 };
  let crouched = false;
  for (let i = 0; i < 80; i++) {
    feet.x += 4.5 * STEP;
    pusher.update(feet, i > 40 ? 1.2 : 1.85);
    world.step(STEP);
    props.sync(STEP);
    crouched ||= i > 40;
  }
  assert.ok(feet.x > 2.9, 'the line it ran is its own');
  const moved = level.propState('crate_a')!.pos;
  assert.ok(moved.distanceTo(crate) > 0.5, `the crate was shoved (${moved.distanceTo(crate).toFixed(2)} m)`);
  assert.ok(Math.abs(moved.z - crate.z) > 0.3 || moved.x > feet.x - 0.5, 'aside or ahead, out of its way');
  // Crouched (a 1.2 m capsule), it shoves only what is below 1.2 m: nothing reaches above it.
  assert.ok(crouched);
  const top = world.engine.raycast({ x: feet.x, y: 1.6, z: feet.z }, { x: 0, y: -1, z: 0 }, 0.3);
  assert.equal(top, null, 'nothing of the crouched pusher at 1.3-1.6 m');
  const low = world.engine.raycast({ x: feet.x, y: 1.1, z: feet.z }, { x: 0, y: -1, z: 0 }, 0.6);
  assert.ok(low, 'its crouched capsule is there below');
  pusher.destroy();
  world.destroy();
});
