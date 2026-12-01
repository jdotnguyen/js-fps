import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { LevelData } from '../data/types/level.ts';
import type { BodyModelState } from '../actors/bodyModelLibrary.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { BodyModelRange } from './bodyModelRange.ts';

// Headless canvas for the jamb status screens.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('../world/registry.ts');
const { Level } = await import('../world/level.ts');
const { BodyStreaming } = await import('./bodyStreaming.ts');

// body-model-streaming "A door holds until the rooms behind it are ready" and "A streamed model that fails to load is
// skipped" (openspec stream-cast-body-models D6, task 4.3): the session's hold predicate on a real level.

function twoRooms(): LevelData {
  return {
    id: 'stream_test',
    name: 'Stream Test',
    seed: 'test',
    playerStart: { room: 'A', pos: [0, 0, 0], yaw: 0 },
    checkpoints: [],
    rooms: [
      { id: 'A', name: 'A', pieces: [{ kit: 'corridor_straight', cell: [0, 0, 0], rot: 0 }] },
      { id: 'B', name: 'B', pieces: [{ kit: 'corridor_straight', cell: [0, 0, 1], rot: 0 }], npcs: [{ id: 'voss', look: 'voss', at: [0, 0, 6] }] },
    ],
    doors: [{ id: 'D', kit: 'pressure_slide', between: ['A', 'B'], cell: [0, 0, 1], rot: 0, state: 'closed' }],
  };
}

/** A library whose loads finish (or fail) when the test says so. */
class StubLibrary {
  states = new Map<string, BodyModelState>();
  private done = new Map<string, () => void>();
  state(id: string): BodyModelState {
    return this.states.get(id) ?? 'absent';
  }
  ensure(id: string): Promise<void> {
    if (this.state(id) !== 'absent') return Promise.resolve();
    this.states.set(id, 'loading');
    return new Promise((resolve) => this.done.set(id, resolve));
  }
  release(id: string): void {
    this.states.set(id, 'absent');
  }
  finish(id: string, ok = true): void {
    this.states.set(id, ok ? 'ready' : 'failed');
    this.done.get(id)?.();
  }
}

function setup(opts: { pinned?: readonly string[]; streamed?: readonly string[] } = {}) {
  const data = twoRooms();
  const materials = createMaterials(8, 4);
  const level = new Level(data, { materials, registry: new KitRegistry({ glb: {} }), events: new EventBus(), scene: new THREE.Scene(), inventory: null });
  const lib = new StubLibrary();
  const box = new THREE.Box3().setFromObject(level.group.getObjectByName('door:D')!);
  const door = box.getCenter(new THREE.Vector3());
  // Standing in A, at the door.
  const eye = new THREE.Vector3(door.x, 1.7, door.z - 1.2);
  const streaming = new BodyStreaming({
    library: lib,
    range: new BodyModelRange(data, [], (m) => (opts.streamed ?? ['office3']).includes(m)),
    streamed: opts.streamed ?? ['office3'],
    ...(opts.pinned ? { pinned: opts.pinned } : {}),
    doors: data.doors,
    playerRoom: () => level.roomAt(eye)?.data.id ?? null,
    roomOf: (p) => level.roomAt(new THREE.Vector3(p.x, p.y + 0.5, p.z))?.data.id ?? null,
    runningScenes: () => [],
    npcs: null,
    warm: function* () {
      yield; // an upload
      yield; // the compile
    },
  });
  level.setDoorHold(streaming.holds);
  const frames = async (n: number): Promise<void> => {
    for (let i = 0; i < n; i++) {
      streaming.tick(1 / 60);
      level.update(i / 60, 1 / 60, eye, false);
      await Promise.resolve();
    }
  };
  const done = (): void => {
    streaming.dispose();
    level.dispose();
    disposeMaterials(materials);
  };
  return { level, lib, streaming, frames, done, eye };
}

test('body streaming: the door into a room whose model is loading holds, and opens by itself once it is ready', async () => {
  const { level, lib, frames, done, eye } = setup();
  assert.equal(level.roomAt(eye)?.data.id, 'A');
  await frames(30);
  assert.equal(lib.state('office3'), 'loading', 'the room behind the door is in range');
  assert.equal(level.doorHolding('D'), true);
  assert.equal(level.doorOpenness('D'), 0, 'shut while it loads');
  assert.equal(level.doorStates()['D'], 'closed');
  lib.finish('office3');
  await frames(2);
  assert.equal(level.doorHolding('D'), true, 'prepared, but its warm steps are not done');
  await frames(6);
  assert.equal(level.doorHolding('D'), false);
  assert.equal(level.doorStates()['D'], 'open', 'opened without another action');
  done();
});

test('body streaming: a model that fails to load never holds the door', async () => {
  const { level, lib, frames, done } = setup();
  await frames(5);
  assert.equal(level.doorHolding('D'), true);
  lib.finish('office3', false);
  await frames(2);
  assert.equal(level.doorHolding('D'), false);
  assert.equal(level.doorStates()['D'], 'open');
  done();
});

test('body streaming: the start set is what is in range of the start room', () => {
  const { streaming, done } = setup();
  assert.deepEqual([...streaming.startSet('A')], ['office3']);
  assert.deepEqual([...streaming.startSet(null)], []);
  done();
});

// body-model-streaming "The player's body far from any NPC using it" (openspec player-body-in-game D8).
test("body streaming: the player's body is in the start set and stays loaded out of range for the whole session", () => {
  const streamed = ['office3', 'jay'];
  for (const pinned of [['jay'], []]) {
    const { streaming, lib, done } = setup({ pinned, streamed });
    const start = streaming.startSet('A');
    assert.equal(start.has('jay'), pinned.length > 0, 'loaded before the fade only when pinned');
    // The loading screen loads and warms the start set; then no room uses Jay's model.
    lib.states.set('jay', 'ready');
    streaming.streamer.adoptWarmed(['jay']);
    for (let t = 0; t < 120; t += 0.5) streaming.tick(0.5);
    if (pinned.length) assert.equal(lib.state('jay'), 'ready', 'never released while the session runs');
    else assert.equal(lib.state('jay'), 'absent', 'an unpinned model out of range is released after 30 s');
    done();
  }
  const { streaming, done } = setup({ pinned: ['jay'] });
  assert.equal(streaming.startSet('A').has('jay'), false, 'a resident model is not the streamer to hold');
  done();
});
