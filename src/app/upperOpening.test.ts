import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { UpperSession } from './upperDeck.ts';
import { wireUpperOpening } from './upperOpening.ts';

function setup(flags: Flags = {}) {
  const interactions = new Interactions();
  const state = { room: 'U01', waiting: false, equips: 0, handoffs: 0, stopped: false };
  const doors = new Map<string, string>();
  const checkpoints: string[] = [];
  const actors = new Map<string, { alive: boolean }>();
  const lines: (() => void)[] = [];
  const actor = {
    position: new THREE.Vector3(),
    body: { kickSlide() {} },
    moveTo(to: THREE.Vector3) { this.position.copy(to); },
    turnTo() {},
    resetPose() {},
  };
  const session = {
    game: { flags },
    player: { alive: true, body: { x: 56, y: 4, z: 3 } },
    npcs: { command() {}, actor: () => actor },
    interactions,
    speech: {
      say: () => ({ done: new Promise<void>(resolve => lines.push(resolve)) }),
      stopChannel: () => { state.stopped = true; },
    },
    level: {
      navGraph: () => ({ direct: () => true }),
      currentRoomId: () => state.room,
      setDoor: (id: string, value: string) => doors.set(id, value),
      setLight() {},
    },
    enemies: {
      spawn(_variant: string, at: THREE.Vector3, _yaw: number, opts: { id: string }) {
        if (state.waiting) return null;
        assert.ok(!actors.has(opts.id), 'guard arises once');
        const e = { alive: true, feet: () => at, hunt() {}, remove() { this.alive = false; } };
        actors.set(opts.id, e);
        return e;
      },
    },
    sound() {},
    signal() {},
    assistGuard() {},
    equipRifles: () => state.equips++,
    checkpoint: (id: string) => checkpoints.push(id),
  };
  const opening = wireUpperOpening(session as unknown as UpperSession, () => state.handoffs++);
  return {
    ...opening, checkpoints, actors, flags, doors, state,
    safe: () => interactions.update(1, { x: 50.6, y: 5.6, z: 8 }, { x: 0, y: 0, z: 1 }, true, true, true),
    locker: () => interactions.update(1, { x: 47.8, y: 5.6, z: 7.1 }, { x: -1, y: 0, z: 0 }, true, true, true),
    finishLines: async () => { for (const resolve of lines) resolve(); await Promise.resolve(); },
  };
}

test('an unloaded model is no kill, every attacker must fall, and a Security restore skips Muster', () => {
  const run = setup();
  assert.deepEqual(run.checkpoints, ['cp_ud_start']);
  run.state.room = 'U03';
  run.state.waiting = true;
  run.update(20);
  assert.equal(run.doors.get('D_U03_U04'), 'locked');
  run.state.waiting = false;
  run.update(1);
  const guards = [...run.actors.values()];
  assert.ok(guards.length > 0);
  for (const g of guards.slice(1)) g.alive = false;
  run.update(1);
  assert.equal(run.stage(), 'stand');
  guards[0]!.alive = false;
  run.update(1);
  assert.equal(run.doors.get('D_U03_U04'), 'open');
  assert.equal(run.checkpoints.at(-1), 'cp_ud_security');
  run.dispose();
  const restored = setup({ ...run.flags });
  restored.state.room = 'U03';
  restored.update(20);
  assert.equal(restored.actors.size, 0);
  assert.equal(restored.checkpoints.length, 0);
  assert.equal(restored.stage(), 'security');
  restored.dispose();
});

test('the safe leads to Novak, the locker grants once and the handoff waits for the last local line', async () => {
  const run = setup({ ud_muster_clear: true });
  run.state.room = 'U05';
  assert.equal(run.locker(), null);
  assert.ok(run.safe());
  assert.equal(run.safe(), null);
  run.update(10);
  assert.equal(run.locker(), null);
  assert.equal(run.doors.get('D_U04_U06'), 'locked');
  run.actors.get('ud_novak')!.alive = false;
  run.update(1);
  assert.ok(run.locker());
  assert.equal(run.locker(), null);
  assert.equal(run.state.equips, 1);
  assert.equal(run.doors.get('D_U04_U06'), 'open');
  run.state.room = 'U04';
  run.update(1);
  assert.equal(run.state.handoffs, 0);
  await run.finishLines();
  run.update(1);
  run.update(1);
  assert.equal(run.state.handoffs, 1);
  run.dispose();
});

test('disposing during the office attack clears live enemies, interactions and pending speech', async () => {
  const run = setup({ ud_opening_started: true, ud_muster_clear: true, ud_safe: true });
  run.state.room = 'U05';
  run.update(10);
  assert.ok(run.actors.get('ud_novak')?.alive);
  run.dispose();
  await run.finishLines();
  run.update(10);
  assert.equal(run.actors.get('ud_novak')?.alive, false);
  assert.equal(run.state.stopped, true);
  assert.equal(run.safe(), null);
  assert.equal(run.locker(), null);
  assert.equal(run.flags.ud_novak_down, undefined);
});
