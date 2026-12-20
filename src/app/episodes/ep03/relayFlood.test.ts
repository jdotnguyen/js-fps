import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAST } from '../../../actors/castLooks.ts';
import { Humanoid } from '../../../actors/humanoid.ts';
import { loadMainCast, makeLib } from '../../../actors/castModelTestKit.ts';
import { sharedMocapLibrary, type RawMocapFile } from '../../../actors/mocap.ts';
import halePack from '../../../data/cast/hale/mocap.json' with { type: 'json' };
import { ctx } from '../../../ai/enemyTestKit.ts';
import { EventBus } from '../../../core/events.ts';
import { createRapierEngine } from '../../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../../physics/world.ts';
import { WaterBodies, WaterBody } from '../../../world/water.ts';
import { FLOOD_DURATION, HALE_GLASS } from '../../../world/setpieces/relayClimax.ts';
import type { SessionServices } from '../../episodeSession.ts';
import { wire } from './relayFlood.ts';
import { createFloodWake } from './relayFloodWake.ts';

test('the waterline muffles one cry and releases one mouth plume, and reset stops the voice', () => {
  const water = new WaterBody({ room: 'H02_hale_booth', level: 33.8, floor: 32,
    cells: [{ minX: 6, maxX: 10, minZ: -106, maxZ: -102 }] });
  const head = new THREE.Object3D();
  head.position.set(7, 34, -103);
  const body = {
    bones: { head, jaw: new THREE.Object3D() },
    mouthInHead: (out: THREE.Vector3) => out.set(0, 0, -0.1),
    jointWorld: (_name: string, out: THREE.Vector3) => out.copy(head.position),
  } as unknown as Humanoid;
  const events = new EventBus();
  const sounds: string[] = [];
  events.on('relay:sound', e => sounds.push(e.sound));
  const room = new THREE.Group();
  const wake = createFloodWake(room, water, (_p, _age, out) => out.setScalar(0), events, {
    hasSound: () => true,
    play(name, opts) {
      assert.equal(opts?.position?.z, -103.1);
      sounds.push(name);
      return {
        setGain() {},
        setCutoff(hz) {
          assert.ok(hz < opts!.cutoff!);
          sounds.push('muffled');
        },
        stop() { sounds.push('stopped'); },
      };
    },
  });
  try {
    const tick = (i: number) => wake.update(body, 1 + i / 60, 1 / 60, 1);
    for (let i = 0; i < 15; i++) tick(i);
    assert.deepEqual(sounds, ['relayHaleCry']);
    water.setLevel(34.4);
    for (let i = 15; i < 30; i++) tick(i);
    assert.deepEqual(sounds, ['relayHaleCry', 'muffled', 'cultureBubble']);
    assert.ok((room.children[0] as THREE.InstancedMesh).count > 0);
    wake.clear();
    assert.equal(sounds.at(-1), 'stopped');
    assert.equal((room.children[0] as THREE.InstancedMesh).count, 0);
  } finally {
    wake.dispose();
  }
});

test('only submerged movement sheds air, and only near-surface strokes disturb the waterline', () => {
  const water = new WaterBody({ room: 'H02_hale_booth', level: 32, floor: 32,
    cells: [{ minX: 6, maxX: 10, minZ: -106, maxZ: -102 }] });
  const events = new EventBus();
  const room = new THREE.Group();
  const wake = createFloodWake(room, water, (_p, _age, out) => out.setScalar(0), events);
  const head = new THREE.Object3D();
  head.position.set(7, 34, -103);
  const hand = new THREE.Vector3(7, 33, -103);
  const body = {
    bones: { head, jaw: new THREE.Object3D() },
    mouthInHead: (out: THREE.Vector3) => out.set(0, 0, -0.1),
    jointWorld: (joint: string, out: THREE.Vector3) => out.copy(joint === 'hand_R' ? hand : head.position),
  } as unknown as Humanoid;
  const air = room.getObjectByName('hale_trapped_air') as THREE.InstancedMesh;
  const sounds: string[] = [];
  events.on('relay:sound', cue => sounds.push(cue.sound));
  let age = 0;
  const sweep = (effort = 1) => {
    for (let i = 0; i < 6; i++) {
      hand.z -= 0.08;
      wake.update(body, age += 1 / 60, 1 / 60, effort);
    }
  };
  try {
    sweep();
    assert.equal(air.count + sounds.length + water.pending.length, 0);
    water.setLevel(33.2);
    sweep();
    assert.ok(air.count > 0 && sounds.length > 0);
    const stamps = water.takeStamps();
    assert.ok(stamps.length && stamps.every(s => s.x === hand.x && s.z <= -103 && s.z >= hand.z));
    wake.clear();
    assert.equal(air.count, 0);
    water.setLevel(35.2);
    sweep();
    assert.ok(air.count > 0);
    assert.equal(water.pending.length, 0);
    wake.clear();
    sounds.length = 0;
    sweep(0);
    assert.equal(air.count + sounds.length, 0);
  } finally {
    wake.dispose();
  }
});

test('Hale survives the handoff as a jointed body, floats, and releases every handle on reset and disposal', async () => {
  const world = await PhysicsWorld.create(createRapierEngine, { colliders: [] });
  const bodyModels = makeLib({ hale: await loadMainCast('hale') });
  sharedMocapLibrary().addPack('hale', halePack as unknown as RawMocapFile);
  const body = new Humanoid({ ...CAST.hale!, role: 'npc', pose: 'hale_hand_glass' }, { ...ctx(), bodyModels });
  body.group.position.copy(HALE_GLASS);
  body.setHeading(Math.PI / 2);
  const water = new WaterBodies();
  water.add(new WaterBody({ room: 'H02_hale_booth', level: 35.2, floor: 32,
    cells: [{ minX: 6, maxX: 10, minZ: -106, maxZ: -102 }] }));
  const events = new EventBus();
  const room = new THREE.Group();
  const levels: number[] = [];
  const audio = { hasSound: () => false, hush: (_buses: string[], _seconds: number, level = 1) => levels.push(level) };
  const hooks = wire({ events, audio, npcBody: () => body, ragdollWorld: world,
    level: { water, roomGroup: () => room } } as unknown as SessionServices);
  const p = new THREE.Vector3();
  const tick = () => {
    hooks.physics!(1 / 60);
    world.step(1 / 60);
    body.update(1 / 60);
    hooks.update!(1 / 60);
  };
  try {
    const face = body.group.getObjectsByProperty('isSkinnedMesh', true)
      .find(m => (m as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>).material.name === 'humanoid-surface:AvatarHead') as THREE.SkinnedMesh;
    const weights = face.geometry.getAttribute('skinWeight');
    const dry = weights.array.slice();
    events.emit('relay:hale', { beat: 'swept' });
    const armOffset = body.bones.foreArm_L.position.clone();
    for (let i = 0; i < 60 * FLOOD_DURATION; i++) tick();
    const live = world.engine.liveCounts();
    assert.ok(live.joints > 0 && live.bodies > 1);
    assert.ok(weights.array.some((value, i) => value !== dry[i]));
    assert.ok(levels.some(level => level < 1));
    events.emit('relay:hale', { beat: 'floating' });
    assert.equal(levels.at(-1), 1);
    for (let i = 0; i < 1800; i++) {
      tick();
      body.bones.pelvis.getWorldPosition(p);
      assert.ok(p.y > 32.4 && p.y < 35 && water.at(p.x, p.z), 'body stays suspended inside the booth');
    }
    assert.deepEqual(world.engine.liveCounts(), live);
    events.emit('relay:clear', {});
    assert.deepEqual(weights.array, dry);
    assert.equal(world.engine.liveCounts().bodies, 0);
    assert.ok(body.bones.foreArm_L.position.equals(armOffset), 'dry take must recover the original bone offsets');
    events.emit('relay:hale', { beat: 'floating', instant: true });
    tick();
    assert.deepEqual(world.engine.liveCounts(), live);
    await world.reset();
    tick();
    assert.deepEqual(world.engine.liveCounts(), live);
    hooks.dispose!();
    assert.deepEqual(world.engine.liveCounts(), { bodies: 0, joints: 0, colliders: 0 });
    assert.equal(room.children.length, 0);
  } finally {
    body.dispose();
    world.destroy();
  }
});

test('only a relay impulse with a view component reaches the player, and disposal disconnects it', () => {
  const events = new EventBus();
  const water = new WaterBodies();
  water.add(new WaterBody({ room: 'H02_hale_booth', level: 32, floor: 32,
    cells: [{ minX: 6, maxX: 10, minZ: -106, maxZ: -102 }] }));
  const calls: number[][] = [];
  const hooks = wire({ events, level: { water, roomGroup: () => new THREE.Group() },
    player: { rumble: (...args: number[]) => calls.push(args) } } as unknown as SessionServices);
  const wave = { intensity: 0.04, duration: 0.5 };
  const hit = { ...wave, view: 0.01 };
  events.emit('relay:shake', wave);
  events.emit('relay:shake', hit);
  hooks.dispose!();
  events.emit('relay:shake', hit);
  assert.deepEqual(calls, [[hit.view, hit.duration]]);
});

test('without physics a flooded restore still poses the body, and a dry reset releases the cast rig', async () => {
  const bodyModels = makeLib({ hale: await loadMainCast('hale') });
  sharedMocapLibrary().addPack('hale', halePack as unknown as RawMocapFile);
  const body = new Humanoid({ ...CAST.hale!, role: 'npc', pose: 'hale_intercom' }, { ...ctx(), bodyModels });
  body.group.position.copy(HALE_GLASS);
  const water = new WaterBodies();
  water.add(new WaterBody({ room: 'H02_hale_booth', level: 35.2, floor: 32,
    cells: [{ minX: 6, maxX: 10, minZ: -106, maxZ: -102 }] }));
  const events = new EventBus();
  const room = new THREE.Group();
  const hooks = wire({ events, npcBody: () => body, ragdollWorld: null,
    level: { water, roomGroup: () => room } } as unknown as SessionServices);
  try {
    events.emit('relay:hale', { beat: 'floating', instant: true });
    hooks.update!(1 / 60);
    const head = body.bones.head.getWorldPosition(new THREE.Vector3());
    assert.ok(water.depthAt(head.x, head.y, head.z) > 0);
    events.emit('level:reset', {});
    body.update(1 / 60);
    const dry = body.bones.pelvis.position.clone();
    hooks.update!(1 / 60);
    assert.ok(body.bones.pelvis.position.equals(dry));
  } finally {
    hooks.dispose!();
    body.dispose();
  }
});
