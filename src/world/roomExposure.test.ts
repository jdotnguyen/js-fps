import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { AMBIENT_PRESETS, type AmbientPreset, type LevelData, type RoomData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { ADAPT_KEY, roomAdaptKey, roomExposure, roomWarmth } from '../render/eyeAdaptation.ts';
import { AMBIENT, BACKUP_AMBIENT, ambientExposure, Level } from './level.ts';
import { CELL } from './kit/types.ts';
import { KitRegistry } from './registry.ts';

// Exposure and colour grading follow the active ambient, including power and scripted overrides.

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

/** Two one-cell rooms 5 cells apart: A with `a`'s ambient, B with `b`'s. */
function build(a: AmbientPreset, b: AmbientPreset): Level {
  const room = (id: string, x: number, ambient: AmbientPreset): RoomData => ({
    id,
    name: id,
    atmosphere: { ambient },
    pieces: [{ kit: 'ceiling', cell: [x, 0, 0] }, { kit: 'floor', cell: [x, 0, 0] }],
  });
  const data: LevelData = { id: 'exposure_test', seed: 1, playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 }, rooms: [room('A', 0, a), room('B', 5, b)], doors: [], checkpoints: [] };
  return new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene() });
}

const inA = new THREE.Vector3(0, 1.6, 0);
const inB = new THREE.Vector3(5 * CELL, 1.6, 0);
let clock = 0;
const run = (level: Level, eye: THREE.Vector3, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 60); i++) level.update((clock += 1 / 60), 1 / 60, eye, false);
};
const hemi = (level: Level): THREE.HemisphereLight => level.group.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
const keyFill = (level: Level): THREE.DirectionalLight => level.group.children.find((o) => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight;

test('only the conservatory changes exposure and only independent circuits retain their ambient on backup', () => {
  for (const id of AMBIENT_PRESETS) {
    if (id === 'conservatory' || id === 'conservatory_dark') continue;
    assert.equal(ambientExposure(AMBIENT[id]), 1, `${id}: exposure`);
    if (id === 'waiting') continue;
    assert.notEqual(AMBIENT[id].ownCircuit, true, `${id}: on the station circuit`);
  }
  assert.ok(ambientExposure(AMBIENT.conservatory) > 1, 'the dome reads brighter than the neutral');
  assert.ok(ambientExposure(AMBIENT.conservatory_dark) < 1, 'and with its lights cut, darker: eye adaptation must not lift it back up');
  for (const id of ['conservatory', 'conservatory_dark'] as const) assert.equal(AMBIENT[id].ownCircuit, true);
  roomExposure.value = 1;
  assert.equal(roomAdaptKey(), ADAPT_KEY, 'the key is unchanged at exposure 1');
});

test('the waiting room grade follows the transfer, restore and doorway on backup power', () => {
  const level = build('waiting', 'admin');
  level.setPower('backup');
  run(level, inA, 1);
  assert.equal(roomWarmth.value, 1);
  level.setAmbient('A', 'dark');
  run(level, inA, 6);
  assert.ok(roomWarmth.value < 1e-3, 'the transfer drops the grade with the lamps');
  level.setAmbient('A', null);
  run(level, inA, 6);
  assert.ok(roomWarmth.value > 0.999, 'power restored');
  run(level, inB, 0.25);
  assert.ok(roomWarmth.value > 0 && roomWarmth.value < 0.999, 'no hard cut in the doorway');
  run(level, inB, 6);
  assert.ok(roomWarmth.value < 1e-3, 'station grade outside');
  run(level, inA, 1);
  level.dispose();
  assert.equal(roomWarmth.value, 0, 'the next level starts neutral');
});

test('the exposure eases to the room the player enters and back, like the rest of the preset', () => {
  const level = build('normal', 'conservatory');
  run(level, inA, 1);
  assert.equal(roomExposure.value, 1, 'a normal room leaves the key alone');
  run(level, inB, 0.25);
  const mid = roomExposure.value;
  const want = ambientExposure(AMBIENT.conservatory);
  assert.ok(mid > 1 && mid < want, `part way after 0.25 s (${mid})`);
  run(level, inB, 6);
  assert.ok(Math.abs(roomExposure.value - want) < 1e-3, 'settles on the conservatory exposure');
  assert.ok(Math.abs(roomAdaptKey() / (ADAPT_KEY * want) - 1) < 1e-3, 'the adaptation key follows');
  run(level, inA, 6);
  assert.ok(Math.abs(roomExposure.value - 1) < 1e-3, 'back to neutral on leaving');
  level.dispose();
  assert.equal(roomExposure.value, 1, 'a disposed level leaves the post chain neutral');
});

test('under backup power an own-circuit preset keeps its ambient and exposure; others take the backup ambient', () => {
  const level = build('gallery', 'conservatory');
  level.setPower('backup');
  run(level, inA, 6);
  assert.ok(Math.abs(hemi(level).intensity - BACKUP_AMBIENT.intensity) < 1e-3, 'the gallery room drops to the backup ambient');
  assert.ok(Math.abs(keyFill(level).intensity - BACKUP_AMBIENT.keyIntensity) < 1e-3);
  assert.ok(Math.abs(roomExposure.value - 1) < 1e-3);
  run(level, inB, 6);
  assert.ok(Math.abs(hemi(level).intensity - AMBIENT.conservatory.intensity) < 1e-2, 'the dome keeps its own ambient');
  assert.ok(Math.abs(keyFill(level).intensity - AMBIENT.conservatory.keyIntensity) < 1e-2);
  assert.ok(Math.abs(roomExposure.value - ambientExposure(AMBIENT.conservatory)) < 1e-3);
  level.dispose();
});
