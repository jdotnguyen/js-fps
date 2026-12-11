import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { memoryStore } from '../core/storage.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { Game, type GameDeps } from '../game/game.ts';
import { SaveStore } from '../game/save.ts';
import type { Materials } from '../render/materials.ts';
import { createConservatoryEncounter, type ConservatoryState } from '../world/setpieces/conservatoryEncounter.ts';
import { createStairwellChase, type StairwellChaseState } from '../world/setpieces/stairwellChase.ts';
import type { RelayRestorePayload } from '../world/setpieces/relayClimax.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import {
  STAIRWELL_LEVEL_CHECKPOINTS,
  relayRestoreForCheckpoint,
  stairwellJumpCheckpoint,
  stairwellRestoreForCheckpoint,
  triggersAheadOf,
  wireStairwellCheckpoints,
} from './stairwellCheckpoints.ts';

// ep03-conservatory-overhaul, integration playtest bug 1: the stairwell level's checkpoints save when reached, and a death
// restarts at the last one with the set pieces as it had them.

const LEVEL = readLevel('stairwell') as LevelData;
const EYE = 1.7;

/** The authored checkpoint as the game's world gives it (`Level.checkpointSpot`). */
function spotOf(id: string): { position: THREE.Vector3; yaw: number } | null {
  const cp = LEVEL.checkpoints.find((c) => c.id === id);
  return cp ? { position: new THREE.Vector3(cp.pos[0], cp.pos[1] + EYE, cp.pos[2]), yaw: THREE.MathUtils.degToRad(cp.yaw) } : null;
}

/** A Game on the stairwell level, the checkpoint wiring, and the real stairwell chase and Conservatory encounter. */
function setup(anchor?: SetPieceLevel['anchor']) {
  const events = new EventBus();
  const saves = new SaveStore(memoryStore());
  const timers = new SceneTimers();
  const noop = (): void => {};
  const feet = new THREE.Vector3(...LEVEL.playerStart.pos);
  const player = {
    alive: true,
    yaw: 0,
    pitch: 0,
    vitals: { hp: 100, checkpoint: noop },
    reset: noop,
    placeAtEye(p: THREE.Vector3) {
      feet.set(p.x, p.y - EYE, p.z);
    },
    standingEye: (v: THREE.Vector3) => v.set(feet.x, feet.y + EYE, feet.z),
  };
  const mixer = { setMasterVolume: noop, setBusVolume: noop, discardHeld: noop };
  const rearmed: string[] = [];
  const deps = {
    events,
    settings: { get: () => ({ masterVolume: 1 }) },
    saves,
    difficulties: { standard: { label: 'Standard', checkpointHeal: 60 } },
    input: { requestLock: noop, consumeLook: noop },
    camera: new THREE.PerspectiveCamera(),
    player,
    interactions: {},
    freeCam: {},
    flashlight: { on: false },
    world: {
      id: 'stairwell',
      checkpoints: [],
      spawn: { position: new THREE.Vector3(feet.x, feet.y + EYE, feet.z), yaw: 0 },
      resetToData: noop,
      checkpointSpot: spotOf,
    },
    audio: mixer,
    menuAudio: mixer,
    toasts: { show: noop },
    hud: { setFade: noop, hide: noop },
    cutscene: { cancel: noop, playIntro: noop, update: noop, render: noop, paused: noop },
    inventory: { restore: noop, clear: noop, list: () => [] },
    timers,
  } as unknown as GameDeps;
  const game = new Game(deps);
  const offWiring = wireStairwellCheckpoints({ events, rearmTrigger: (id) => void rearmed.push(id) });

  const groups = new Map([['S01', new THREE.Group()], ['C01_conservatory', new THREE.Group()]]);
  const level: SetPieceLevel = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id) => groups.get(id) ?? null, setLight: () => true, ...(anchor ? { anchor } : {}) };
  const chase = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const encounter = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  const chaseStates: StairwellChaseState[] = [];
  const consStates: ConservatoryState[] = [];
  const relayRestores: RelayRestorePayload[] = [];
  events.on('stairwell:state', (e) => chaseStates.push(e.state));
  events.on('conservatory:state', (e) => consStates.push(e.state));
  events.on('relay:restore', (e) => relayRestores.push(e));
  game.newGame(0, 'standard', 'ep03');

  const at = (id: string): void => {
    const s = spotOf(id)!;
    feet.set(s.position.x, s.position.y - EYE, s.position.z);
  };
  const dispose = (): void => {
    offWiring();
    chase.dispose();
    encounter.dispose();
  };
  return { game, events, saves, feet, player, rearmed, chase, encounter, chaseStates, consStates, relayRestores, at, dispose };
}

const near = (a: THREE.Vector3, b: THREE.Vector3): boolean => a.distanceTo(b) < 1e-6;

test('every checkpoint, trigger and jump the wiring names is in the stairwell level, and every one-shot trigger is covered', () => {
  const ids = LEVEL.checkpoints.map((c) => c.id);
  assert.deepEqual([...STAIRWELL_LEVEL_CHECKPOINTS], ids, 'story order is the level order');
  const oneShots = LEVEL.rooms.flatMap((r) => r.triggers ?? []).filter((t) => t.once !== false).map((t) => t.id);
  assert.deepEqual(new Set(triggersAheadOf(null)), new Set(oneShots), 'a restart before everything arms every one-shot trigger');
  for (const jump of ['stairwell_climb', 'stairwell_top', 'conservatory', 'conservatory_lift', 'conservatory_stealth', 'conservatory_dark', 'conservatory_tank', 'conservatory_clear', 'skybridge', 'relay_climax', 'relay_post_flood']) {
    const cp = stairwellJumpCheckpoint(jump);
    assert.ok(cp && ids.includes(cp.id), `${jump} counts a checkpoint of the level`);
  }
  assert.equal(stairwellJumpCheckpoint('r05'), null);
});

test('maps each checkpoint to the chase and relay it restores, and to the triggers still ahead of it', () => {
  assert.deepEqual(stairwellRestoreForCheckpoint(null), { state: 'deck1_hold' });
  // A save at the old mid-climb checkpoint restarts the climb (ep03-stairwell-overhaul D3).
  assert.deepEqual(stairwellRestoreForCheckpoint('cp_stairwell_climb'), { state: 'deck1_hold' });
  assert.ok(triggersAheadOf('cp_stairwell_climb').includes('T_stair_deck2_reached'));
  for (const cp of ['cp_stairwell_top', 'cp_conservatory_entry', 'cp_conservatory_clear', 'cp_relay_post_flood']) {
    assert.deepEqual(stairwellRestoreForCheckpoint(cp), { state: 'collapsed' }, cp);
  }
  assert.deepEqual(relayRestoreForCheckpoint('cp_conservatory_clear'), { state: 'skybridge' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_skybridge_entry'), { state: 'skybridge' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_relay_gallery'), { state: 'hale_confrontation' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_relay_post_flood'), { state: 'relay_ready' });
  assert.deepEqual(triggersAheadOf('cp_conservatory_entry'), ['T_cons_entry', 'T_cons_clearing', 'T_skybridge_airlock', 'T_skybridge_enter', 'T_relay_enter']);
  // In the stealth the sanctuary is behind him: its triggers stay spent.
  for (const cp of ['cp_conservatory_stealth', 'cp_conservatory_dark', 'cp_conservatory_tank']) {
    assert.deepEqual(triggersAheadOf(cp), ['T_skybridge_airlock', 'T_skybridge_enter', 'T_relay_enter'], cp);
    assert.deepEqual(stairwellRestoreForCheckpoint(cp), { state: 'collapsed' }, cp);
  }
  assert.deepEqual(triggersAheadOf('cp_skybridge_entry'), ['T_relay_enter']);
  assert.deepEqual(triggersAheadOf('cp_relay_post_flood'), []);
});

test('a set piece checkpoint saves once, at its authored spot, and never for a dead player', () => {
  const h = setup();
  h.feet.set(3, 31, -40); // somewhere in the dome when the tank goes up
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
  assert.equal(h.game.checkpoint, 'cp_conservatory_clear');
  const saved = h.saves.read(0, 'auto').data!;
  assert.equal(saved.checkpoint, 'cp_conservatory_clear');
  assert.equal(saved.location, 'The Conservatory');
  assert.ok(near(new THREE.Vector3().fromArray(saved.player.position), spotOf('cp_conservatory_clear')!.position), 'saved where the level authored it');
  assert.equal(saved.flags['cp:cp_conservatory_clear'], true);

  const at = saved.savedAt;
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear' });
  assert.equal(h.saves.read(0, 'auto').data!.savedAt, at, 'taken once');

  h.player.alive = false;
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_entry' });
  assert.equal(h.game.checkpoint, 'cp_conservatory_clear', 'a dead player takes no checkpoint');
  h.dispose();
});

test('the climb takes no checkpoint and the Flight 8B fall saves cp_stairwell_top; a restart at the top keeps the flight down', () => {
  const h = setup();
  // The bulkhead gives as the player starts up the first flight; the chase runs to the fall with the player on Deck 9.
  h.events.emit('stairwell:deck2_reached', {});
  assert.equal(h.chaseStates.at(-1), 'chase');
  assert.equal(h.game.checkpoint, null, 'the climb has no checkpoint of its own');
  h.events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 900 && h.chaseStates.at(-1) !== 'collapsed'; i++) h.chase.update?.(0.05, { x: 4, y: 32, z: -4.5 });
  assert.equal(h.chaseStates.at(-1), 'collapsed');
  assert.equal(h.game.checkpoint, 'cp_stairwell_top', 'the fall saves the top');

  // Killed on the way to the dome: back on the Deck 9 landing, the flight still down, the dome's triggers armed again.
  h.feet.set(4, 32, -20);
  h.chaseStates.length = 0;
  h.game.restartFromCheckpoint();
  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_stairwell_top')!.position), 'on the Deck 9 landing');
  assert.equal(h.chaseStates.at(-1), 'collapsed');
  assert.equal(h.game.checkpoint, 'cp_stairwell_top');
  assert.ok(h.rearmed.includes('T_cons_entry') && !h.rearmed.includes('T_stair_deck9_reached'));
  h.dispose();
});

test('caught on the stairs, a restart puts the climb back at the foot with every trigger armed', () => {
  const h = setup();
  const caught: number[] = [];
  h.events.on('stairwell:caught', (e) => caught.push(e.at.y));
  h.events.emit('stairwell:deck2_reached', {});
  for (let i = 0; i < 400 && !caught.length; i++) h.chase.update?.(0.05, { x: 2.2, y: 0, z: -2 });
  assert.equal(caught.length, 1, 'standing still on the first flight, the Stalker reaches him');
  h.chaseStates.length = 0;
  h.game.restartFromCheckpoint();
  assert.equal(h.chaseStates.at(-1), 'deck1_hold');
  assert.ok(h.rearmed.includes('T_stair_deck2_reached') && h.rearmed.includes('T_stair_deck9_reached'));
  h.dispose();
});

test('the dome entry saves cp_conservatory_entry; a restart there is the breather at the entry, with its triggers armed again', () => {
  const h = setup();
  h.at('cp_conservatory_entry');
  h.events.emit('conservatory:entered', {});
  assert.equal(h.game.checkpoint, 'cp_conservatory_entry');

  // On into the stealth, then caught under a tree in the forest.
  h.events.emit('conservatory:restore', { state: 'stealth' });
  assert.equal(h.consStates.at(-1), 'stealth');
  h.feet.set(-6, 30.8, -41);
  h.game.restartFromCheckpoint();

  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_conservatory_entry')!.position), 'at the entry, not the level start');
  assert.equal(h.consStates.at(-1), 'breather');
  assert.equal(h.chaseStates.at(-1), 'collapsed', 'the stairwell stays collapsed behind');
  assert.deepEqual(h.relayRestores.at(-1), { state: 'skybridge' });
  assert.ok(h.rearmed.includes('T_cons_entry') && h.rearmed.includes('T_cons_clearing'), 'the breather can run again');
  // Walking back into the entry trigger keeps the same save.
  const at = h.saves.read(0, 'auto').data!.savedAt;
  h.events.emit('conservatory:entered', {});
  assert.equal(h.saves.read(0, 'auto').data!.savedAt, at);
  h.dispose();
});

// ep03-conservatory-blackout D14: each stealth step has its checkpoint, and a death resumes at the start of it.
test('a stealth death restarts at the start of its step, the Stalker at least 12 m away and the tank valve shut', () => {
  const anchors = new Map(LEVEL.rooms.flatMap((r) => r.anchors ?? []).map((a) => [a.id, a]));
  for (const [jump, step, reached] of [['conservatory_stealth', 'lights', 0], ['conservatory_dark', 'tank', 0], ['conservatory_tank', 'tank', 1]] as const) {
    const h = setup((id) => {
      const a = anchors.get(id);
      return a ? { pos: new THREE.Vector3(...(a.pos as [number, number, number])), yaw: 0 } : null;
    });
    const steps: string[] = [];
    let tanks = 0;
    let stalker = new THREE.Vector3();
    h.events.on('conservatory:step', (e) => steps.push(e.step));
    h.events.on('conservatory:tank_reached', () => tanks++);
    h.events.on('conservatory:stalker_at', (e) => {
      if (e.active) stalker = new THREE.Vector3(e.at.x, e.at.y, e.at.z);
    });
    h.events.emit('checkpoint:reached', stairwellJumpCheckpoint(jump)!);
    assert.equal(h.game.checkpoint, `cp_${jump}`);
    h.feet.set(-8, 30.8, -28);
    h.events.emit('conservatory:caught', {});
    steps.length = 0;
    tanks = 0;
    h.game.restartFromCheckpoint();
    assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf(`cp_${jump}`)!.position), jump);
    assert.equal(h.consStates.at(-1), 'stealth');
    assert.equal(steps.at(-1), step, jump);
    assert.equal(tanks, reached, jump);
    h.encounter.update?.(0.05, { x: h.feet.x, y: h.feet.y, z: h.feet.z });
    const d = Math.hypot(stalker.x - h.feet.x, stalker.z - h.feet.z);
    assert.ok(d >= 12, `${jump}: the Stalker starts ${d.toFixed(1)} m away`);
    // Its valve is shut: the breaker has nothing to blow.
    h.events.emit('conservatory:use', { machine: 'breaker' });
    assert.equal(h.consStates.at(-1), 'stealth');
    assert.equal(steps.at(-1), step);
    h.dispose();
  }
});

test('after the blast, a death restarts at cp_conservatory_clear with the encounter cleared; the relay gallery restores the confrontation', () => {
  const h = setup();
  h.events.emit('conservatory:restore', { state: 'cleared' });
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
  h.game.restartFromCheckpoint();
  assert.equal(h.consStates.at(-1), 'cleared');
  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_conservatory_clear')!.position));
  assert.ok(h.rearmed.includes('T_skybridge_enter') && h.rearmed.includes('T_relay_enter'));

  h.events.emit('checkpoint:reached', { id: 'cp_relay_gallery', label: 'Surface Relay Gallery' });
  h.game.restartFromCheckpoint();
  assert.deepEqual(h.relayRestores.at(-1), { state: 'hale_confrontation' });
  assert.equal(h.consStates.at(-1), 'cleared');
  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_relay_gallery')!.position));
  h.dispose();
});

test('a save at the removed mid-climb checkpoint restarts at the foot of the stairwell, the climb from the start', () => {
  const events = new EventBus();
  const placed: string[] = [];
  const restores: string[] = [];
  const off = wireStairwellCheckpoints({ events, rearmTrigger: () => {}, placeAtCheckpoint: (id) => placed.push(id) });
  events.on('stairwell:restore', (e) => restores.push(e.state));
  events.emit('game:restarted', { checkpoint: 'cp_stairwell_climb' } as never);
  assert.deepEqual(placed, ['cp_stairwell_start']);
  assert.deepEqual(restores, ['deck1_hold']);
  events.emit('game:restarted', { checkpoint: 'cp_stairwell_top' } as never);
  assert.deepEqual(placed, ['cp_stairwell_start'], 'a checkpoint the level has stays where the save put him');
  off();
});
