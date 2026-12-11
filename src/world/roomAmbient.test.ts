import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { Level } from './level.ts';
import { KitRegistry } from './registry.ts';

// Runtime ambient preset (ep03-conservatory-blackout D2): clearing it or resetting the level puts back the room's own.

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

function build(): { level: Level; events: EventBus } {
  const data: LevelData = {
    id: 'room_ambient_test',
    seed: 1,
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    rooms: [{ id: 'A', name: 'A', atmosphere: { ambient: 'conservatory' }, pieces: [{ kit: 'floor', cell: [0, 0, 0] }] }],
    doors: [],
    checkpoints: [],
  };
  const events = new EventBus();
  return { level: new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene() }), events };
}

test('setAmbient swaps a room to another preset, and null or a level reset restores its own', () => {
  const { level, events } = build();
  const own = level.roomAmbient('A')!;
  assert.equal(own.preset, 'conservatory');
  assert.equal(level.setAmbient('nope', 'conservatory_dark'), false, 'an unknown room');

  const before = level.lightingVersion('A');
  assert.equal(level.setAmbient('A', 'conservatory_dark'), true);
  const dark = level.roomAmbient('A')!;
  assert.equal(dark.preset, 'conservatory_dark');
  assert.ok(dark.intensity < own.intensity && dark.exposure < own.exposure, 'darker, and adaptation does not lift it back');
  assert.ok(level.lightingVersion('A') > before, 'the room light capture is retaken');

  level.setAmbient('A', null);
  assert.deepEqual(level.roomAmbient('A'), own);

  level.setAmbient('A', 'conservatory_dark');
  events.emit('level:reset', {});
  assert.deepEqual(level.roomAmbient('A'), own);
});
