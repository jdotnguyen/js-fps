import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import type { Materials } from '../../render/materials.ts';
import { createSynthesisHide } from './synthesisHide.ts';

const cover = new THREE.Vector3(93.55, 0, 79.35);

function fixture(load: () => Promise<Stalker | null>) {
  const room = new THREE.Group();
  const events = new EventBus();
  const piece = createSynthesisHide(load).attach({
    id: 'research_wing', materials: {} as Materials, events,
    roomGroup: () => room, anchor: () => ({ pos: cover, yaw: 0 }),
  })!;
  const log: string[] = [];
  events.on('wing:covered', () => log.push('covered'));
  events.on('wing:hide_view', view => log.push(view ? 'lock' : 'release'));
  events.on('wing:clear', () => log.push('clear'));
  const tick = (dt: number, feet = cover) => piece.update!(dt, feet);
  events.emit('wing:take_cover', {});
  return { room, events, piece, log, tick };
}

test('the hide waits for cover, pauses with simulation and releases Josh once before the office beat', async () => {
  const { room, piece, log, tick } = fixture(async () => null);
  await new Promise(resolve => setImmediate(resolve));
  tick(10, new THREE.Vector3(99.55, 0, 78));
  tick(0);
  assert.deepEqual(log, []);
  tick(0.1);
  tick(0);
  assert.deepEqual(log, ['covered', 'lock']);
  for (let i = 0; i < 300; i++) tick(0.1);
  assert.deepEqual(log.filter(e => e !== 'lock'), ['covered', 'release', 'clear']);
  piece.dispose();
  assert.equal(room.children.length, 0);
});

test('restore invalidates pending loads and interrupts control without advancing the story', async () => {
  let resolve!: (actor: Stalker) => void;
  const late = new Promise<Stalker>(done => { resolve = done; });
  let disposed = 0;
  const { piece, events, log, tick } = fixture(() => late);
  events.emit('wing:hide_reset', {});
  resolve({ dispose: () => disposed++ } as unknown as Stalker);
  await new Promise(resolve => setImmediate(resolve));
  tick(6);
  assert.equal(disposed, 1);
  assert.deepEqual(log, []);
  piece.dispose();
  const active = fixture(async () => { throw new Error('offline'); });
  await new Promise(resolve => setImmediate(resolve));
  active.tick(0.1);
  active.piece.reset!();
  active.tick(30);
  active.piece.dispose();
  assert.deepEqual(active.log, ['covered', 'lock', 'release']);
});
