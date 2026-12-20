import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireUpperOpening } from './upperOpening.ts';

function setup(flags: Flags = {}) {
  const interactions = new Interactions();
  const state = { room: 'U01', waiting: false, equips: 0, handoffs: 0, stopped: false };
  const doors = new Map<string, string>();
  const checkpoints: string[] = [];
  const actors = new Map<string, { alive: boolean }>();
  const lines: (() => void)[] = [];
  const said: string[] = [];
  const cues: string[] = [];
  const stages: string[] = [];
  const walks: THREE.Vector3[] = [];
  const actor = {
    position: new THREE.Vector3(),
    moving: false,
    body: { kickSlide() {} },
    moveTo(to: THREE.Vector3) { walks.push(to.clone()); this.position.copy(to); },
    turnTo() {},
    lookAt() {},
    resetPose() {},
  };
  const session = {
    game: { flags },
    player: { alive: true, body: { x: 56, y: 4, z: 3 } },
    npcs: { command() {}, actor: () => actor },
    interactions,
    speech: {
      say: (id: string) => { said.push(id.replace(/^ud_/, '')); return { done: new Promise<void>(resolve => lines.push(resolve)) }; },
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
    signal: (stage: string) => stages.push(stage),
    score: (cue: string) => cues.push(cue),
    guardBones() {},
    assistGuard(id: string) { assert.notEqual(id, 'ud_novak'); },
    equipRifles: () => state.equips++,
    checkpoint: (id: string) => checkpoints.push(id),
  };
  const opening = wireUpperOpening(session as unknown as UpperSession, () => state.handoffs++);
  return {
    ...opening, checkpoints, actors, flags, doors, state, walks, said, cues, stages,
    /** Step time in half seconds: Muster's beats advance one per update. */
    step(seconds: number) { for (let t = 0; t < seconds; t += 0.5) opening.update(0.5); },
    safe: () => interactions.update(1, { x: 50.6, y: 5.6, z: 8 }, { x: 0, y: 0, z: 1 }, true, true, true),
    leaf: () => interactions.update(1, { x: 52.6, y: 5.6, z: 8.4 }, { x: -1, y: 0, z: 0 }, true, true, true),
    locker: () => interactions.update(1, { x: 47.8, y: 5.6, z: 7.1 }, { x: -1, y: 0, z: 0 }, true, true, true),
    finishLines: async () => { for (const resolve of lines) resolve(); await Promise.resolve(); },
  };
}

test('the stair and Muster are one walk, but the watch waits for Jay', () => {
  const run = setup();
  run.update(1);
  run.state.room = 'U02';
  run.update(30);
  assert.equal(run.walks.length, 1);
  assert.equal(run.actors.size, 0);
  run.state.room = 'U03';
  run.update(1);
  assert.equal(run.walks.length, 1, 'no second destination unlocked by stepping through the door');
  assert.equal(run.stage(), 'check');
  assert.deepEqual(run.stages, ['muster', 'check']);
  run.dispose();
});

test('an unloaded model is no kill, every attacker must fall, and a Security restore skips Muster', () => {
  const run = setup();
  assert.deepEqual(run.checkpoints, ['cp_ud_start']);
  run.state.room = 'U03';
  run.state.waiting = true;
  // Lines that never finish cannot stall the scene.
  run.step(30);
  assert.deepEqual(run.cues, ['watch', 'rise']);
  assert.ok(!run.stages.includes('stand'), 'the blackout alone cannot reveal the attack');
  assert.equal(run.doors.get('D_U03_U04'), 'locked');
  run.state.waiting = false;
  run.update(1);
  const guards = [...run.actors.values()];
  assert.ok(guards.length > 0);
  for (const g of guards.slice(1)) g.alive = false;
  run.update(1);
  assert.equal(run.stage(), 'stand');
  assert.deepEqual(run.stages, ['muster', 'check', 'stand']);
  guards[0]!.alive = false;
  run.update(1);
  assert.equal(run.doors.get('D_U03_U04'), 'open');
  assert.equal(run.checkpoints.at(-1), 'cp_ud_security');
  assert.deepEqual(run.cues, ['watch', 'rise', 'aftermath']);
  run.dispose();
  const restored = setup({ ...run.flags });
  restored.state.room = 'U03';
  restored.step(20);
  assert.equal(restored.actors.size, 0);
  assert.equal(restored.checkpoints.length, 0);
  assert.equal(restored.cues.length, 0);
  assert.equal(restored.stage(), 'security');
  assert.deepEqual(restored.stages, ['security']);
  restored.dispose();
});

test('Katie calls ahead, kneels by Ellis and counts before the dip, and recovers before leaving', async () => {
  const run = setup({ ud_opening_started: true });
  run.state.room = 'U03';
  run.update(0.1);
  assert.deepEqual(run.said, ['roll']);
  await run.finishLines();
  run.update(0.1);
  assert.deepEqual(run.said, ['roll', 'check']);
  assert.deepEqual(run.cues, ['watch']);
  assert.equal(run.actors.size, 0, 'nobody rises during the check');
  await run.finishLines();
  run.step(1.5);
  assert.deepEqual(run.said, ['roll', 'check', 'watch']);
  assert.equal(run.actors.size, 0);
  assert.ok(!run.stages.includes('stand'));
  await run.finishLines();
  run.step(4);
  assert.deepEqual(run.cues, ['watch', 'rise']);
  assert.ok(run.actors.has('ud_watch_a'), 'Ellis rises first');
  assert.equal(run.stages.at(-1), 'stand');
  assert.equal(run.said.at(-1), 'up');
  run.step(4);
  for (const g of run.actors.values()) g.alive = false;
  run.update(0.1);
  assert.deepEqual(run.cues, ['watch', 'rise', 'aftermath']);
  const walks = run.walks.length;
  run.step(3);
  assert.equal(run.walks.length, walks, 'she stays through her line');
  await run.finishLines();
  run.update(0.5);
  assert.equal(run.walks.length, walks + 1);
  run.dispose();
});

test('inspecting the open door consumes the same safe interaction as the recess', () => {
  const run = setup({ ud_opening_started: true, ud_muster_clear: true });
  run.state.room = 'U05';
  assert.ok(run.leaf());
  assert.equal(run.safe(), null);
  assert.equal(run.leaf(), null);
  assert.equal(run.locker(), null);
  run.dispose();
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
  assert.equal(run.locker(), null);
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
