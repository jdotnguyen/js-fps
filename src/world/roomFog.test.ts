import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { Level, ROOM_FOG_MAX_DENSITY } from './level.ts';
import { KitRegistry } from './registry.ts';

// Runtime room-fog override (ep03-conservatory-overhaul D7): `setRoomFog` eases a room's FogExp2 and a reset restores it.

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

const AUTHORED = { fog: '#10201a', fogDensity: 0.009 };

function build(): { level: Level; scene: THREE.Scene; events: EventBus } {
  const data: LevelData = {
    id: 'room_fog_test',
    seed: 1,
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    rooms: [{ id: 'A', name: 'A', atmosphere: { ...AUTHORED }, pieces: [{ kit: 'floor', cell: [0, 0, 0] }, { kit: 'ceiling', cell: [0, 0, 0] }] }],
    doors: [],
    checkpoints: [],
  };
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.05);
  const events = new EventBus();
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events, scene });
  return { level, scene, events };
}

const eye = new THREE.Vector3(0, 1.6, 0);
const run = (level: Level, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 60); i++) level.update(i / 60, 1 / 60, eye, false);
};

test('setRoomFog eases to its target over the given time and the scene fog follows', () => {
  const { level, scene } = build();
  assert.equal(level.setRoomFog('nope', 0.3, 1), false, 'an unknown room');
  assert.equal(level.setRoomFog('A', 0.3, 1.5, '#b4c2b8'), true);
  run(level, 0.5);
  const mid = level.roomFog('A')!.density;
  assert.ok(mid > AUTHORED.fogDensity && mid < 0.3, `part way after 0.5 s (${mid})`);
  run(level, 1.2);
  assert.equal(level.roomFog('A')!.density, 0.3);
  assert.equal(level.roomFog('A')!.color, new THREE.Color('#b4c2b8').getHex());
  run(level, 3);
  assert.ok(Math.abs((scene.fog as THREE.FogExp2).density - 0.3) < 0.01, 'the scene FogExp2 reaches the room override');
  // null eases back to the authored density and colour.
  level.setRoomFog('A', null, 0);
  assert.deepEqual(level.roomFog('A'), { density: AUTHORED.fogDensity, color: new THREE.Color(AUTHORED.fog).getHex() });
  level.setRoomFog('A', 5, 0);
  assert.equal(level.roomFog('A')!.density, ROOM_FOG_MAX_DENSITY, 'capped like authored fog');
});

test('a level reset restores the authored room fog, even mid-ease', () => {
  const { level, events } = build();
  level.setRoomFog('A', 0.3, 0, '#ffffff');
  level.setRoomFog('A', 0.2, 2, '#808080');
  run(level, 0.4);
  events.emit('level:reset', {});
  assert.deepEqual(level.roomFog('A'), { density: AUTHORED.fogDensity, color: new THREE.Color(AUTHORED.fog).getHex() });
  run(level, 2.5);
  assert.deepEqual(level.roomFog('A'), { density: AUTHORED.fogDensity, color: new THREE.Color(AUTHORED.fog).getHex() }, 'the cleared ease does not resume');
});
