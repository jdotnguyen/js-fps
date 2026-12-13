import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { Rng } from '../core/rng.ts';
import type { Materials } from '../render/materials.ts';
import { pressureLock } from '../world/kit/pressureLock.ts';
import { PressureLock } from './pressureLock.ts';

const OUTER = 'D_S01_S02', INNER = 'D_S02_C01';
const TOP = 'cp_stairwell_top';
function fixture() {
  const events = new EventBus();
  const operator = {
    handTargets: { L: null as THREE.Vector3 | null, R: null },
    handTargetNormals: { L: null as THREE.Vector3 | null, R: null },
    handTargetWeights: { L: 1, R: 1 },
  };
  const doors: Record<string, string> = {};
  const travel: Record<string, number> = {};
  const phases: string[] = [];
  const leads: boolean[] = [];
  const flags: Record<string, unknown> = {};
  const status = { pressed: 0, held: false, ready: 0, messages: 0, moves: 0 };
  const lock = new PressureLock({
    events, flags: () => flags, light() {}, giles: () => null,
    level: {
      pryDoor(id, k) { travel[id] = k; return true; },
      setDoor(id, state) { doors[id] = state; return true; },
      doorOpenness(id) { return travel[id] ?? 0; },
    },
    operator: () => operator,
    toast() { status.messages++; },
    press() {
      status.held = true;
      status.pressed++;
      return () => { status.held = false; };
    },
  });
  events.on('pressure_lock:phase', ({ phase }) => phases.push(phase));
  events.on('pressure_lock:ready', () => status.ready++);
  events.on('stairwell:giles_lead', ({ on }) => leads.push(on));
  events.on('stairwell:giles_move', () => status.moves++);
  const step = (z: number, dt = 0.1) => lock.update(dt, { x: 4, y: 32, z });
  const press = () => events.emit('pressure_lock:pressed', {});
  const ready = () => {
    lock.restore(TOP);
    step(-7.7);
    step(-7.7, 10);
    travel[OUTER] = 0;
    step(-7.7);
  };
  return { lock, events, operator, doors, travel, status, leads, phases, press, ready, step };
}

test('player can double back without being trapped or bypassing the outer seal', () => {
  const h = fixture();
  h.events.emit('stairwell:exit_open', {});
  h.travel[OUTER] = 1;
  h.step(-7.5);
  h.step(-5.4, 60);
  assert.equal(h.phases.at(-1), 'joining');
  h.step(-8);
  assert.equal(h.doors[OUTER], 'locked');
  h.press();
  assert.equal(h.status.pressed, 0);
  h.step(-6.24);
  assert.equal(h.doors[OUTER], 'open');
  h.step(-7.9, 20);
  h.travel[OUTER] = 0;
  h.step(-7.9);
  assert.equal(h.status.ready, 1);
  h.lock.dispose();
});

test('only one use cycles the lock after an indefinite wait, including without an actor', () => {
  const h = fixture();
  h.ready();
  h.step(-7.5, 120);
  assert.equal(h.doors[INNER], 'locked');
  h.press();
  h.press();
  assert.equal(h.status.pressed, 1);
  assert.equal(h.status.held, true);
  h.step(-7.5, 12);
  assert.equal(h.status.held, false);
  assert.equal(h.leads.at(-1), false);
  assert.equal(h.doors[INNER], 'open');
  assert.equal(h.doors[OUTER], 'locked');
  h.press();
  assert.equal(h.status.pressed, 1);
  h.lock.dispose();
  assert.equal(h.operator.handTargets.L, null);
});

test('the authored switch can operate the lock only after both occupants have entered and the door has sealed', () => {
  const h = fixture();
  const material = new THREE.MeshStandardMaterial();
  const kit = pressureLock.generate({}, new Rng(8), new Proxy({} as Materials, { get: () => material }));
  const use = kit.interactions?.find((item) => item.id === 'conservatory_equalise');
  assert.ok(use);
  for (const l of kit.listeners ?? []) h.events.on(l.event as never, l.fn);
  const press = () => use.use((event, payload) => h.events.emit(event as never, payload as never));
  assert.equal(use.enabled?.(), false);
  press();
  assert.equal(h.status.pressed, 0);
  h.ready();
  assert.equal(use.enabled?.(), true);
  press();
  assert.equal(use.enabled?.(), false);
  assert.equal(h.status.pressed, 1);
  h.lock.dispose();
});

test('restoring the landing cancels a press and replays, later checkpoints skip the cycle without moving Giles', () => {
  const h = fixture();
  h.ready();
  h.press();
  h.step(-7.5, 0.5);
  assert.ok(h.operator.handTargets.L);
  h.lock.restore(TOP);
  assert.equal(h.operator.handTargets.L, null);
  assert.equal(h.status.held, false);
  assert.equal(h.doors[OUTER], 'open');
  assert.equal(h.doors[INNER], 'locked');
  const moves = h.status.moves;
  for (const id of ['cp_conservatory_entry', 'cp_signals_entry']) {
    h.lock.restore(id);
    h.step(-7.1, 30);
    assert.equal(h.travel[INNER], 1);
    assert.equal(h.travel[OUTER], 0);
    assert.equal(h.status.moves, moves);
    assert.equal(h.status.messages, 0);
  }
  h.lock.dispose();
});
