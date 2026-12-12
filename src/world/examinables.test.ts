import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials } from '../render/materials.ts';

// openspec examine-objects task 5.4 (D10): the rooms' examinable objects: the world copy in its saved states, the
// "Examine" use, hidden while held, and no longer offered once finished.

// Headless canvases: every drawing call is a no-op (the models draw their wear maps on canvases).
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop: noop, setTransform: noop }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('./registry.ts');
const { Level } = await import('./level.ts');
const lib = await import('../render/examine/build.ts');
const { Interactions } = await import('../actors/interaction.ts');
const { examineFlagKey } = await import('../game/examine/logic.ts');

const levelData = (): LevelData => ({
  id: 'examinables',
  name: 'Examinables',
  seed: 'test',
  playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
  checkpoints: [],
  rooms: [
    {
      id: 'A',
      name: 'A',
      pieces: [{ kit: 'corridor_straight', cell: [0, 0, 0], rot: 0 }],
      examinables: [
        { id: 'lock', object: 'padlock3', pos: [0.2, 0.8, -1], yaw: 20, pitch: -90 },
        { id: 'capsule', object: 'release_capsule', pos: [-0.2, 0.8, -1], hideFlag: 'capsule_gone' },
      ],
    },
  ],
  doors: [],
});

const flags: Record<string, string | number | boolean> = {};
const events = new EventBus();
// One level for the file (a built level is a test's worth of memory).
const lvl = new Level(levelData(), { materials: createMaterials(8, 4), registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene(), inventory: null });
lvl.setFlagSource(() => flags);
const world = lvl.examinableWorld()!;
const interactions = new Interactions();
const offInteractions = lvl.registerInteractions(interactions);

/** A dial's turn in notches (they turn about x), 0..10. */
const dialNotch = (part: string): number => {
  const q = world.modelOf('lock')!.parts.get(part)!.quaternion;
  const angle = 2 * Math.atan2(q.x, q.w);
  return ((((angle / (Math.PI * 2)) * 10) % 10) + 10) % 10;
};

test('a level with examinables has a world for them, with one use each, and none are built before the models load', () => {
  assert.equal(lvl.hasExaminables(), true);
  assert.deepEqual(world.ids(), ['lock', 'capsule']);
  assert.equal(world.modelOf('lock'), null);
  assert.equal(world.shown('lock'), false);
  const near = interactions.pick({ x: 0.2, y: 0.8, z: 0.5 }, { x: 0, y: 0, z: -1 });
  assert.equal(near?.item.id, 'examine:lock');
  assert.equal(near?.item.prompt, 'Examine Padlock');
});

test('the world copies are built into their room in the states the save holds', () => {
  flags[examineFlagKey('padlock3', 'dial_a')] = 3;
  flags[examineFlagKey('padlock3', 'dial_c')] = 1;
  lvl.attachExaminables(lib);
  const model = world.modelOf('lock')!;
  assert.ok(model, 'built');
  assert.equal(world.shown('lock'), true);
  assert.ok(model.object.parent!.parent !== null, 'in a room group');
  assert.ok(Math.abs(dialNotch('dial_a') - 3) < 1e-6, 'dial A at 3');
  assert.ok(Math.abs(dialNotch('dial_c') - 1) < 1e-6, 'dial C at 1');
  assert.ok(Math.abs(dialNotch('dial_b') - 2) < 1e-6, 'dial B at its start, 2');
});

test('a restored save changes the world copy to the saved states', () => {
  flags[examineFlagKey('padlock3', 'dial_a')] = 6; // a checkpoint restore replaces the flags
  world.sync();
  assert.ok(Math.abs(dialNotch('dial_a') - 6) < 1e-6);
});

test('the world copy is hidden while the object is held and shows the new state after', () => {
  events.emit('examine:opened', { object: 'padlock3', id: 'lock' });
  assert.equal(world.shown('lock'), false, 'held');
  assert.equal(world.shown('capsule'), true, 'the other one stays');
  const near = interactions.pick({ x: 0.2, y: 0.8, z: 0.5 }, { x: 0, y: 0, z: -1 });
  assert.notEqual(near?.item.id, 'examine:lock', 'no use while it is in the hands');
  flags[examineFlagKey('padlock3', 'dial_b')] = 7;
  events.emit('examine:closed', { object: 'padlock3', id: 'lock', solved: false });
  assert.equal(world.shown('lock'), true);
  assert.ok(Math.abs(dialNotch('dial_b') - 7) < 1e-6, 'drawn as it was left');
});

test('a use raises the object by examine:open with its placement id', () => {
  const seen: Array<{ object: string; id?: string }> = [];
  const off = events.on('examine:open', (e) => seen.push(e));
  interactions.update(1 / 60, { x: -0.2, y: 0.8, z: 0.5 }, { x: 0, y: 0, z: -1 }, true, true, true);
  off();
  assert.deepEqual(seen, [{ object: 'release_capsule', id: 'capsule' }]);
});

test('hideFlag hides the world copy and its use', () => {
  flags['capsule_gone'] = true;
  world.sync();
  assert.equal(world.shown('capsule'), false);
  assert.equal(interactions.pick({ x: -0.2, y: 0.8, z: 0.5 }, { x: 0, y: 0, z: -1 })?.item.id, undefined);
  delete flags['capsule_gone'];
  world.sync();
  assert.equal(world.shown('capsule'), true);
});

test('a finished object stays in the world, in its solved state, and is no longer offered', () => {
  flags[examineFlagKey('padlock3', 'dial_a')] = 3;
  flags[examineFlagKey('padlock3', 'dial_b')] = 7;
  flags[examineFlagKey('padlock3', 'dial_c')] = 1;
  flags[examineFlagKey('padlock3', 'shackle')] = 1;
  world.sync();
  assert.equal(world.shown('lock'), true, 'still there');
  assert.equal(interactions.pick({ x: 0.2, y: 0.8, z: 0.5 }, { x: 0, y: 0, z: -1 })?.item.id, undefined, 'nothing to offer');
});

test('disposing the level frees the world copies and the events', () => {
  const model = world.modelOf('lock')!;
  let freed = 0;
  model.object.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.addEventListener('dispose', () => freed++);
  });
  offInteractions();
  lvl.dispose();
  assert.ok(freed > 0, 'the geometry is freed');
  assert.equal(world.count, 0);
  // Events after the dispose go nowhere (no throw).
  events.emit('examine:opened', { object: 'padlock3', id: 'lock' });
});
