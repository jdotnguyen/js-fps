import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { DoorKit, LevelData } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';

// Headless canvas for the jamb status screen.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('./registry.ts');
const { Level } = await import('./level.ts');

// body-model-streaming "A door holds until the rooms behind it are ready" (openspec stream-cast-body-models D6).
function twoRooms(kit: DoorKit = 'pressure_slide', state: 'closed' | 'locked' = 'closed'): LevelData {
  return {
    id: 'hold_test',
    name: 'Hold Test',
    seed: 'test',
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    checkpoints: [],
    rooms: [
      { id: 'A', name: 'A', pieces: [{ kit: 'corridor_straight', cell: [0, 0, 0], rot: 0 }] },
      { id: 'B', name: 'B', pieces: [{ kit: 'corridor_straight', cell: [0, 0, 1], rot: 0 }] },
    ],
    doors: [{ id: 'D', kit, between: ['A', 'B'], cell: [0, 0, 1], rot: 0, state }],
  };
}

function make(kit?: DoorKit, state?: 'closed' | 'locked') {
  const materials = createMaterials(8, 4);
  const events = new EventBus();
  const level = new Level(twoRooms(kit, state), { materials, registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene(), inventory: null });
  let hold = true;
  level.setDoorHold((id) => id === 'D' && hold);
  const box = new THREE.Box3().setFromObject(level.group.getObjectByName('door:D')!);
  const at = box.getCenter(new THREE.Vector3());
  const run = (eye: THREE.Vector3, s: number): void => {
    for (let i = 0; i < Math.round(s * 60); i++) level.update(i / 60, 1 / 60, eye, false);
  };
  const done = (): void => {
    level.dispose();
    disposeMaterials(materials);
  };
  return { level, at, run, lift: () => (hold = false), done };
}

test('a held door does not open for the player walking up, and opens by itself when the hold lifts', () => {
  const { level, at, run, lift, done } = make();
  const eye = new THREE.Vector3(at.x, 1.7, at.z + 1.2);
  run(eye, 1);
  assert.equal(level.doorHolding('D'), true);
  assert.equal(level.doorOpenness('D'), 0, 'still shut');
  assert.equal(level.doorStates()['D'], 'closed', 'the state, as saved and as scenes see it, is closed');
  lift();
  run(eye, 0.1);
  assert.equal(level.doorStates()['D'], 'open', 'opened without another action');
  assert.equal(level.doorHolding('D'), false);
  done();
});

test('a held door does not open for other bodies, and navigation treats it as shut', () => {
  const { level, at, run, lift, done } = make();
  level.setActors(() => [{ x: at.x, y: 0, z: at.z + 0.5 }]);
  const far = new THREE.Vector3(0, 1.7, -30);
  const navDoor = level.navGraph().doors.find((d) => d.id === 'D')!;
  run(far, 1);
  assert.equal(level.doorOpenness('D'), 0, 'the squad does not walk through it');
  assert.equal(navDoor.isOpen(), false, 'no route through a held door');
  lift();
  assert.equal(navDoor.isOpen(), true);
  run(far, 0.1);
  assert.equal(level.doorStates()['D'], 'open');
  done();
});

test('a bulkhead used while held opens once the hold lifts', () => {
  const { level, run, lift, done } = make('bulkhead');
  const far = new THREE.Vector3(0, 1.7, -30);
  (level as unknown as { useDoor(d: unknown): void }).useDoor((level as unknown as { doors: unknown[] }).doors[0]);
  run(far, 1);
  assert.equal(level.doorStates()['D'], 'closed');
  lift();
  run(far, 0.1);
  assert.equal(level.doorStates()['D'], 'open');
  done();
});

test('only closed doors hold: a locked one keeps its own state and screen', () => {
  const { level, done } = make('pressure_slide', 'locked');
  assert.equal(level.doorHolding('D'), false);
  done();
});
