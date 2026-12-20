import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import { EventBus } from '../../core/events.ts';
import type { LightPattern } from '../../render/lights.ts';
import type { Materials } from '../../render/materials.ts';
import { PLAYER_TUNING } from '../../actors/player.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import { DECK_COUNT, DECK_HEIGHT, RISER_DECKS } from '../stairwellTower.ts';
import {
  ALARM_LIGHT_IDS,
  BREAKER_LIGHT_IDS,
  BREACH_ROAR,
  STAIRWELL_CHASE_SOUNDS,
  CATCH_DISTANCE,
  GILES_COVER,
  GILES_DOOR,
  GILES_SPEED,
  RISER_CIRCUITS,
  SURGE_FACTOR,
  SURGE_SECONDS,
  gilesLeadPath,
  stalkerChaseSpeed,
  type StairwellGilesMove,
  COLLAPSE_RING_DELAY,
  COLLAPSE_RING_SECONDS,
  DECK_BLACKOUT_SECONDS,
  REDUCED_FLASHING_MAX_HZ,
  createStairwellChase,
  deckBlackoutBrightness,
  deckLightIds,
  type StairwellChaseState,
} from './stairwellChase.ts';
import type { SetPieceInstance, SetPieceLevel, SetPiecePhysics } from './types.ts';

function fakeLevel(hasS01 = true) {
  const events = new EventBus();
  const room = new THREE.Group();
  const lightCalls: Array<{ id: string; pattern: LightPattern; power?: number }> = [];
  const lightState = new Map<string, { pattern: LightPattern; power: number }>();
  const level: SetPieceLevel = {
    id: hasS01 ? 'stairwell' : 'slice01',
    materials: {} as Materials,
    events,
    roomGroup: (id) => (hasS01 && id === 'S01' ? room : null),
    setLight(id, pattern, _tint, power) {
      lightCalls.push({ id, pattern, ...(power !== undefined ? { power } : {}) });
      lightState.set(id, { pattern, power: power ?? (pattern === 'off' ? 0 : 1) });
      return true;
    },
  };
  return { level, events, lightCalls, lightState };
}

test('stairwellChase attaches only when S01 exists', () => {
  const piece = createStairwellChase({ loadModel: async () => null });
  assert.equal(piece.attach(fakeLevel(false).level), null);
  const inst = piece.attach(fakeLevel(true).level);
  assert.ok(inst);
  inst.dispose();
});

/** A player climbing the stair spine at `speed` m/s from Deck 1, crossing the level's triggers as he goes. */
function climber(events: EventBus, speed: number) {
  const spine = gilesLeadPath();
  let s = 0;
  let deck9 = false;
  const feet = new THREE.Vector3(-0.85, 0, -0.45);
  return {
    feet,
    step(dt: number): THREE.Vector3 {
      s = Math.min(spine.total, s + speed * dt);
      spine.sample(s, feet);
      if (s >= spine.total) feet.set(4, 32, -4.5);
      if (!deck9 && s >= spine.total) {
        deck9 = true;
        events.emit('stairwell:deck9_reached', {});
      }
      return feet;
    },
  };
}

function mockPhysics(onMove?: (at: P3) => void) {
  const counts = { created: 0, updates: 0, destroyed: 0, knocks: 0 };
  const physics: SetPiecePhysics = {
    bodyPusher() {
      counts.created++;
      return {
        update: (at) => {
          counts.updates++;
          onMove?.(at);
        },
        destroy: () => void counts.destroyed++,
      };
    },
    knock: () => void counts.knocks++,
  };
  return { physics, counts };
}

test('each riser darkens the decks it feeds, above it', () => {
  assert.deepEqual(Object.keys(RISER_CIRCUITS).map(Number), [...RISER_DECKS], 'a circuit for every riser box the tower has');
  assert.deepEqual(RISER_CIRCUITS, { 1: [1, 2, 3], 3: [4, 5], 5: [6, 7], 7: [8] });
  const fed = Object.values(RISER_CIRCUITS).flat().sort((a, b) => a - b);
  assert.deepEqual(fed, [1, 2, 3, 4, 5, 6, 7, 8], 'every deck on exactly one circuit');
  for (const [riser, decks] of Object.entries(RISER_CIRCUITS)) for (const d of decks) assert.ok(d >= Number(riser), `deck ${d} is not below riser ${riser}`);
});

test('a climb at a run: the bulkhead breaks, the risers go one by one with their circuits, and Flight 8B falls only once he is on Deck 9 (physics on and off)', () => {
  for (const withPhysics of [true, false]) {
    const { level, events, lightState } = fakeLevel(true);
    const states: StairwellChaseState[] = [];
    const smashed: number[] = [];
    let collapsed = 0;
    let caught = 0;
    events.on('stairwell:state', (e) => states.push(e.state));
    events.on('stairwell:appliance_smash', (e) => {
      assert.equal(e.instant, false, 'every box actually struck, including after reaching the top');
      smashed.push(e.deck);
    });
    events.on('stairwell:collapse_8b', () => collapsed++);
    events.on('stairwell:caught', () => caught++);
    const { physics, counts } = mockPhysics();
    const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
    if (withPhysics) inst.setPhysics?.(physics);
    const player = climber(events, PLAYER_TUNING.sprintSpeed);
    secureDoor(events);
    for (let i = 0; i < 1600 && !collapsed; i++) inst.update?.(0.05, player.step(0.05));
    assert.equal(caught, 0, 'a running player is never caught');
    assert.equal(collapsed, 1, `Flight 8B falls (physics=${withPhysics})`);
    assert.deepEqual(states.slice(-2), ['chase', 'collapsed']);
    assert.deepEqual(smashed, [1, 3, 5, 7], 'each riser once, bottom up');
    for (let i = 0; i < 100; i++) inst.update?.(0.05, player.feet); // past the fall's sparks
    for (let d = 1; d <= DECK_COUNT; d++) for (const id of deckLightIds(d)) assert.equal(lightState.get(id)?.pattern, 'off', `${id} dark`);
    if (withPhysics) {
      assert.equal(counts.created, 1);
      assert.ok(counts.updates > 0 && counts.knocks === 4);
      assert.equal(counts.destroyed, 1, 'its pusher goes with it');
    }
    inst.dispose();
  }
});

function secureDoor(events: EventBus): void {
  events.emit('stairwell:camera', { channel: 1 });
  for (const action of ['light', 'confirm', 'alert'] as const) events.emit('stairwell:action', { action });
  events.emit('stairwell:camera', { channel: 2 });
  for (const action of ['impact', 'left_latched', 'right_latched'] as const) events.emit('stairwell:action', { action });
}

const deck4 = { x: 4.8, y: 12, z: -4.3 };

function startPursuit(events: EventBus, inst: SetPieceInstance): void {
  let breached = false;
  const off = events.on('stairwell:breach', () => (breached = true));
  secureDoor(events);
  for (let i = 0; i < 100 && !breached; i++) inst.update?.(0.05, deck4);
  off();
  assert.ok(breached);
}

test('only an inspected car, witnessed approach and two distinct latches can advance the lobby', () => {
  const { level, events, lightState } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const states: StairwellChaseState[] = [];
  const alarm: boolean[] = [];
  events.on('stairwell:state', (p) => states.push(p.state));
  events.on('stairwell:alarm', (p) => alarm.push(p.on));
  for (let i = 0; i < 3600; i++) inst.update?.(0.1, { x: 2.2, y: i % 2 ? 0 : 0.4, z: -3 });
  events.emit('stairwell:camera', { channel: 2 });
  for (const action of ['alert', 'impact', 'light'] as const) events.emit('stairwell:action', { action });
  assert.deepEqual(states, ['inspect']);
  assert.deepEqual(alarm, []);
  events.emit('stairwell:camera', { channel: 1 });
  events.emit('stairwell:camera', { channel: null });
  events.emit('stairwell:action', { action: 'light' });
  events.emit('stairwell:action', { action: 'confirm' });
  assert.equal(states.at(-1), 'car_lit');
  events.emit('stairwell:camera', { channel: 1 });
  events.emit('stairwell:action', { action: 'confirm' });
  events.emit('stairwell:camera', { channel: 2 });
  events.emit('stairwell:action', { action: 'alert' });
  events.emit('stairwell:camera', { channel: 4 });
  events.emit('stairwell:action', { action: 'impact' });
  assert.equal(states.at(-1), 'approach');
  events.emit('stairwell:camera', { channel: 2 });
  for (const action of ['impact', 'impact', 'right_latched', 'right_latched'] as const) events.emit('stairwell:action', { action });
  assert.equal(states.at(-1), 'assist');
  for (const id of ALARM_LIGHT_IDS) assert.equal(lightState.get(id)?.pattern, 'alarm');
  events.emit('stairwell:action', { action: 'left_latched' });
  for (let i = 0; i < 3600; i++) inst.update?.(0.1, { x: 2.2, y: 4, z: -3 });
  assert.deepEqual(states, ['inspect', 'car_lit', 'car_confirmed', 'motion_alert', 'approach', 'assist', 'secured']);
  assert.deepEqual(alarm, [true, false]);
  events.emit('stairwell:restore', { state: 'inspect' });
  events.emit('stairwell:action', { action: 'light' });
  assert.equal(states.at(-1), 'inspect');
  inst.dispose();
});

test('only the north Deck 4 landing starts two failures, even if the player pauses, reverses or crosses again', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const cues: string[] = [];
  const barks: string[] = [];
  events.on('stairwell:lock_failed', ({ side }) => cues.push(side));
  events.on('stairwell:sound', ({ sound }) => {
    if (sound === 'signalsHaleLock' || sound === 'batteryLeverLock') cues.push(sound);
  });
  events.on('stairwell:breach', () => cues.push('breach'));
  events.on('stairwell:music', ({ cue }) => { if (cue === 'chase') cues.push('score'); });
  events.on('stairwell:breaker', ({ deck }) => { if (deck === 1) cues.push('fault'); });
  events.on('stairwell:bark', ({ id }) => barks.push(id));
  events.on('stairwell:interrupt', ({ id }) => barks.push('stop ' + id));
  inst.update?.(0.05, deck4);
  secureDoor(events);
  for (const feet of [{ ...deck4, y: 4 }, { ...deck4, y: 8 }, { ...deck4, y: 11.8 }, { ...deck4, z: 2.5 }]) {
    for (let i = 0; i < 200; i++) inst.update?.(0.05, feet);
  }
  assert.deepEqual(barks, ['climb_giles_01', 'climb_okafor_01']);
  assert.deepEqual(cues, []);
  inst.update?.(0.05, deck4);
  for (let i = 0; i < 200; i++) inst.update?.(0, deck4);
  assert.deepEqual(cues, ['right', 'signalsHaleLock']);
  assert.deepEqual(barks.slice(2), ['stop climb_okafor_01', 'stop climb_giles_01']);
  for (let i = 0; i < 60; i++) inst.update?.(0.05, { ...deck4, y: 8 });
  inst.update?.(0.05, deck4);
  assert.deepEqual(cues, ['right', 'signalsHaleLock', 'left', 'batteryLeverLock', 'breach', 'score', 'fault']);
  inst.dispose();
});

test('the secured door keeps taking blows out of earshot of Giles until the locks fail', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  inst.setActors?.({ feet: () => ({ x: 4.8, y: 32, z: -4.3 }) });
  let hits = 0;
  let locks = 0;
  events.on('stairwell:lock_failed', () => locks++);
  events.on('stairwell:sound', cue => {
    if (cue.sound !== 'stairwellBulkheadHit') return;
    hits++;
    assert.equal(locks, 0, 'pounding yields to the lock failures');
    assert.ok(cue.at && cue.at.y < DECK_HEIGHT && cue.at.x < 0);
    assert.ok(cue.refDistance && cue.refDistance >= DECK_HEIGHT * 2, 'the blows carry up the shaft');
  });
  secureDoor(events);
  for (const y of [4, 8, 4, 8]) {
    const before = hits;
    for (let i = 0; i < 100; i++) inst.update?.(0.1, { ...deck4, y });
    assert.ok(hits > before);
  }
  assert.equal(locks, 0);
  inst.update?.(0.1, deck4);
  for (let i = 0; i < 80; i++) inst.update?.(0.1, { ...deck4, y: 8 });
  assert.equal(locks, 2);
  events.emit('stairwell:restore', { state: 'inspect' });
  for (let i = 0; i < 100; i++) inst.update?.(0.1, { ...deck4, y: 0 });
  inst.dispose();
});

test('secured restore cancels an unfinished failure, returns Giles to the stairs and permits one fresh breach', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const locks: string[] = [];
  const moves: StairwellGilesMove[] = [];
  let restored = false;
  let breaches = 0;
  events.on('stairwell:giles_move', (m) => moves.push(m));
  events.on('stairwell:state', ({ silent, state }) => (restored = state === 'secured' && !!silent));
  events.on('stairwell:lock_failed', ({ side }) => locks.push(side));
  events.on('stairwell:breach', () => breaches++);
  secureDoor(events);
  inst.update?.(0.05, deck4);
  events.emit('stairwell:restore', { state: 'secured' });
  assert.ok(restored);
  assert.ok(moves.at(-1)?.instant);
  assert.equal(moves.at(-1)?.track.at(-1)?.y, 0);
  for (let i = 0; i < 120; i++) inst.update?.(0.05, { ...deck4, y: 0 });
  assert.deepEqual(locks, ['right']);
  assert.equal(breaches, 0);
  for (let i = 0; i < 120; i++) inst.update?.(0.05, deck4);
  assert.deepEqual(locks, ['right', 'right', 'left']);
  assert.equal(breaches, 1);
  inst.dispose();
});

test('sprinting away interrupts the quiet exchange without queuing the reply or starting a pursuit', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const lines: string[] = [];
  events.on('stairwell:bark', ({ id }) => lines.push(id));
  events.on('stairwell:interrupt', ({ id }) => lines.push('stop ' + id));
  events.on('stairwell:breach', () => assert.fail('premature breach'));
  secureDoor(events);
  const spine = gilesLeadPath();
  const start = spine.distanceAtHeight(4);
  for (let i = 0; i < 100; i++) inst.update?.(0.05, spine.sample(start + i * PLAYER_TUNING.sprintSpeed * 0.05));
  assert.deepEqual(lines, ['climb_giles_01', 'stop climb_giles_01']);
  inst.dispose();
});

test('Giles already upstairs covers a fast charge once and a restore cancels his aim', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const top = { x: 4.8, y: 32, z: -4.3 };
  inst.setActors?.({ feet: () => ({ ...top, x: 2.45 }) });
  const log: string[] = [];
  events.on('stairwell:cover', ({ target }) => log.push(target ? 'fire' : 'release'));
  events.on('stairwell:collapse_8b', ({ instant }) => { if (!instant) log.push('collapse'); });
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 8 });
  events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 100 && !log.length; i++) inst.update?.(0.1, top);
  assert.deepEqual(log, ['fire']);
  events.emit('stairwell:restore', { state: 'collapsed' });
  inst.update?.(1, top);
  assert.deepEqual(log, ['fire', 'release']);
  inst.dispose();
});

test('Giles changes his angle when Tomas is between him and the charge', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  let giles = GILES_COVER;
  const top = { x: giles.x, y: 32, z: -4 };
  inst.setActors?.({ feet: () => giles });
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 8 });
  events.emit('stairwell:deck9_reached', {});
  const fired: boolean[] = [];
  events.on('stairwell:cover', ({ target }) => fired.push(!!target));
  events.on('stairwell:giles_move', ({ track }) => { giles = track.at(-1)!; });
  for (let i = 0; i < 100 && giles === GILES_COVER; i++) inst.update?.(0.05, top);
  assert.notEqual(giles.x, top.x);
  assert.deepEqual(fired, []);
  inst.update?.(0.05, top);
  assert.deepEqual(fired, [true]);
  inst.dispose();
  assert.deepEqual(fired, [true, false]);
});

test('a delayed Giles must also clear the final flight, without losing the collapse or catching a safe player', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const top = { x: 4.8, y: 32, z: -4.3 };
  let giles = { ...top, y: 28 };
  let collapsed = 0;
  inst.setActors?.({ feet: () => giles });
  events.on('stairwell:collapse_8b', () => collapsed++);
  events.on('stairwell:caught', () => assert.fail('caught above the failing span'));
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 8 });
  events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 400; i++) inst.update?.(0.05, top);
  assert.equal(collapsed, 0);
  let shots = 0;
  events.on('stairwell:cover', ({ target }) => { if (target) shots++; });
  giles = top;
  inst.update?.(0.05, top);
  assert.equal(shots, 1);
  assert.equal(collapsed, 0);
  for (let i = 0; i < 10; i++) inst.update?.(0.05, top);
  assert.equal(shots, 1);
  assert.equal(collapsed, 1);
  inst.dispose();
});

test('Flight 8B never falls before the player reaches Deck 9: one waiting at the top unannounced is caught instead', () => {
  const { level, events } = fakeLevel(true);
  let collapsed = 0;
  const states: StairwellChaseState[] = [];
  events.on('stairwell:collapse_8b', () => collapsed++);
  events.on('stairwell:state', (e) => states.push(e.state));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  startPursuit(events, inst);
  for (let i = 0; i < 2400 && states.at(-1) === 'chase'; i++) inst.update?.(0.05, { x: 4.8, y: 32, z: -4.3 });
  assert.equal(collapsed, 0);
  assert.equal(states.at(-1), 'caught');
  inst.dispose();
});

test('a player who stops is caught within reach, and the chase then holds still', () => {
  const { level, events } = fakeLevel(true);
  const caught: Array<{ x: number; y: number; z: number }> = [];
  const states: StairwellChaseState[] = [];
  events.on('stairwell:caught', (e) => caught.push(e.at));
  events.on('stairwell:state', (e) => states.push(e.state));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const feet = { x: 2.2, y: 4, z: -4.3 }; // Deck 2's landing
  startPursuit(events, inst);
  for (let i = 0; i < 1200 && !caught.length; i++) inst.update?.(0.05, feet);
  assert.equal(caught.length, 1);
  assert.equal(states.at(-1), 'caught');
  const at = caught[0]!;
  assert.ok(Math.hypot(at.x - feet.x, at.y - 1.6 - feet.y, at.z - feet.z) < CATCH_DISTANCE + 1e-6, 'within reach');
  for (let i = 0; i < 100; i++) inst.update?.(0.05, feet);
  assert.equal(caught.length, 1, 'once');
  inst.dispose();
});

test('the pursuit reaches players waiting out on the lift bridges and inspection bays', () => {
  for (const feet of [{ x: -2.9, y: 8, z: -5 }, { x: -1, y: 12, z: -1.95 }, { x: -1, y: 26, z: 3.9 }]) {
    const { level, events } = fakeLevel();
    const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
    let caught = 0;
    events.on('stairwell:caught', ({ at }) => {
      assert.ok(Math.hypot(at.x - feet.x, at.y - 1.6 - feet.y, at.z - feet.z) < CATCH_DISTANCE);
      caught++;
    });
    startPursuit(events, inst);
    for (let i = 0; i < 1000 && !caught; i++) inst.update?.(0.05, feet);
    assert.equal(caught, 1, 'unreachable at Y=' + feet.y);
    inst.dispose();
  }
});

test('leaving a bay during pursuit brings the Stalker back to the stairs and remaining risers', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  let inBay = false;
  let collapsed = false;
  const smashed: number[] = [];
  inst.setPhysics?.(mockPhysics((at) => {
    if (at.y === 12 && at.x < 0.5) inBay = true;
  }).physics);
  events.on('stairwell:appliance_smash', ({ deck }) => smashed.push(deck));
  events.on('stairwell:collapse_8b', () => (collapsed = true));
  startPursuit(events, inst);
  for (let i = 0; i < 800 && !inBay; i++) inst.update?.(0.05, { x: -1, y: 12, z: -1.95 });
  assert.ok(inBay);
  events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 800 && !collapsed; i++) inst.update?.(0.05, { x: 4, y: 32, z: -4.2 });
  assert.deepEqual(smashed, RISER_DECKS);
  assert.ok(collapsed);
  inst.dispose();
});

test('a shout makes it shriek and come on faster for a moment', () => {
  const reach = (shout: boolean): number => {
    const { level, events } = fakeLevel(true);
    const sounds: string[] = [];
    let at = -1;
    let clock = 0;
    events.on('stairwell:sound', (e) => sounds.push(e.sound));
    events.on('stairwell:appliance_smash', (e) => {
      if (e.deck === 3 && at < 0) at = clock;
    });
    const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
    startPursuit(events, inst);
    for (let i = 0; i < 400 && at < 0; i++) {
      clock += 0.05;
      if (shout && i === 80) events.emit('stairwell:bark', { deck: 2, id: 'chase_okafor_01' });
      inst.update?.(0.05, { x: 4.8, y: 20, z: -4.3 });
    }
    if (shout) assert.ok(sounds.includes('stalkerAlertShriek'), 'it shrieks');
    inst.dispose();
    return at;
  };
  const calm = reach(false);
  const drawn = reach(true);
  assert.ok(calm > 0 && drawn > 0);
  // Running `SURGE_FACTOR` times faster for `SURGE_SECONDS` saves about this much time over the same ground.
  const gain = SURGE_SECONDS * (1 - 1 / SURGE_FACTOR);
  assert.ok(calm - drawn >= gain * 0.7, `the surge brought it to riser 3 sooner (${calm.toFixed(2)} s, ${drawn.toFixed(2)} s)`);
});

test('the chase pace rises with the gap and is never slower close behind than a walk', () => {
  let prev = 0;
  for (let gap = 0; gap <= 40; gap += 0.5) {
    const v = stalkerChaseSpeed(gap);
    assert.ok(v >= prev, 'more gap, never slower');
    prev = v;
  }
  assert.ok(stalkerChaseSpeed(0) > PLAYER_TUNING.walkSpeed, 'a walking player is run down');
  assert.ok(stalkerChaseSpeed(4) < PLAYER_TUNING.sprintSpeed, 'a sprinting player gains on it');
});

test('Giles can sprint to Deck 9 without starting a breach for Tomas below Deck 4', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  let giles: P3 = deck4;
  inst.setActors?.({ feet: () => giles });
  let chasing = false;
  events.on('stairwell:breach', () => { chasing = true; });
  events.on('stairwell:exit_open', () => assert.fail('Giles alone cannot open the exit'));
  events.on('stairwell:giles_move', (move) => {
    if (move.instant) return;
    assert.equal(move.speed, GILES_SPEED);
    // Complete each short route immediately so the pursuer cannot catch the stationary player first.
    giles = move.track.at(-1)!;
  });
  secureDoor(events);
  for (let i = 0; i < 200 && giles !== GILES_COVER; i++) inst.update?.(0.05, { x: 2, y: 4, z: -4 });
  assert.equal(chasing, false);
  assert.deepEqual(giles, GILES_COVER);
  inst.dispose();
});

test('Giles leads one loop at a time, checks the drop and clears the pressure lock before the player can enter', () => {
  const { level, events } = fakeLevel(true);
  const leads: boolean[] = [];
  const moves: StairwellGilesMove[] = [];
  let exits = 0;
  const recovery: string[] = [];
  events.on('stairwell:check_drop', ({ active }) => recovery.push(active ? 'lean' : 'clear'));
  events.on('stairwell:collapse_8b', () => recovery.push('collapse'));
  events.on('stairwell:exit_open', () => recovery.push('open'));
  events.on('stairwell:giles_lead', (e) => leads.push(e.on));
  events.on('stairwell:giles_move', (m) => moves.push(m));
  events.on('stairwell:exit_open', () => exits++);
  const states: StairwellChaseState[] = [];
  events.on('stairwell:state', (e) => states.push(e.state));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const player = climber(events, 4.6);
  inst.update?.(0.05, player.feet);
  assert.deepEqual(leads, [true], 'his lead run starts with the player on Deck 1');
  assert.deepEqual(states, ['inspect']);
  assert.equal(moves[0]?.instant, true);
  let lastY = -1;
  secureDoor(events);
  for (let i = 0; i < 1600 && exits === 0; i++) {
    const feet = player.step(0.05);
    const before = moves.length;
    inst.update?.(0.05, feet);
    for (const m of moves.slice(before)) {
      const end = m.track.at(-1)!;
      if (states.at(-1) === 'chase' || states.at(-1) === 'secured') assert.equal(m.speed, GILES_SPEED);
      else assert.ok(m.speed <= PLAYER_TUNING.walkSpeed);
      assert.ok(end.y >= lastY, 'never sent back down');
      lastY = end.y;
      // A run never passes the same spot twice: an NPC follows its route in plan, and would lose it on the repeat.
      const spots = m.track.map((q) => `${q.x.toFixed(2)},${q.z.toFixed(2)}`);
      assert.equal(new Set(spots).size, spots.length, `a run over the same spot twice: ${spots.join(' ')}`);
    }
  }
  assert.equal(exits, 1);
  assert.deepEqual(recovery, ['collapse', 'lean', 'clear', 'open']);
  assert.deepEqual(moves.at(-1)!.track.at(-1), GILES_DOOR);
  assert.ok(GILES_DOOR.x < 3.1 || GILES_DOOR.x > 4.9, 'clear of the exit');
  inst.dispose();
});

test('reducedFlashing blackout ramps monotonically within 3 brightness changes per second', () => {
  let prev = 1;
  for (let i = 0; i <= 20; i++) {
    const v = deckBlackoutBrightness((i / 20) * DECK_BLACKOUT_SECONDS, true);
    assert.ok(v <= prev + 1e-6, 'reducedFlashing curve must never flash upward');
    prev = v;
  }
  assert.equal(prev, 0);

  // Live: Deck 1's light from the moment riser 1 is smashed until it is dark.
  const { level, events, lightCalls } = fakeLevel(true);
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  events.emit('stairwell:reduced_flashing', { enabled: true });
  let smashedAt = -1;
  events.on('stairwell:appliance_smash', () => {
    if (smashedAt < 0) smashedAt = lightCalls.length;
  });
  startPursuit(events, inst);
  for (let i = 0; i < 200; i++) inst.update?.(0.05, { x: 4.8, y: 20, z: -4.3 });
  assert.ok(smashedAt >= 0, 'riser 1 was smashed');
  const d1Changes = lightCalls.slice(smashedAt).filter((c) => c.id === 'stair_d1_a');
  assert.ok(d1Changes.length <= Math.ceil(DECK_BLACKOUT_SECONDS * REDUCED_FLASHING_MAX_HZ) + 1, `too many brightness updates (${d1Changes.length}) under reducedFlashing`);
  assert.equal(d1Changes.at(-1)?.pattern, 'off');
  inst.dispose();
});

test('the top checkpoint restores settled dust immediately and a restart clears both fog layers', () => {
  const { level, events } = fakeLevel();
  let density: number | null = null;
  let tint: string | null = null;
  let scale = 1;
  level.setRoomFog = (id, value, seconds, color) => {
    assert.equal(id, 'S01');
    assert.equal(seconds, 0);
    density = value;
    tint = color ?? null;
    return true;
  };
  level.setFogVolume = (id, value, seconds) => {
    assert.equal(id, 'S01');
    assert.equal(seconds, 0);
    scale = value;
    return true;
  };
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  events.emit('stairwell:restore', { state: 'collapsed' });
  assert.notEqual(density, null);
  assert.notEqual(tint, null);
  assert.ok(scale > 1);
  events.emit('stairwell:restore', { state: 'secured' });
  assert.equal(density, null);
  assert.equal(tint, null);
  assert.equal(scale, 1);
  inst.dispose();
});

test('checkpoint restore and reset put back the risers, their dark decks and the fallen flights', () => {
  const { level, events, lightState } = fakeLevel(true);
  const smashed: Array<{ deck: number; instant?: boolean }> = [];
  const collapses: Array<{ instant?: boolean }> = [];
  const states: StairwellChaseState[] = [];
  events.on('stairwell:appliance_smash', (e) => smashed.push(e));
  events.on('stairwell:collapse_8b', (e) => collapses.push(e));
  events.on('stairwell:state', (e) => states.push(e.state));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;

  // The debug jump into the chase: the Stalker at the foot of Deck 3, riser 1 already down.
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 3 });
  assert.deepEqual(smashed.map((s) => [s.deck, Boolean(s.instant)]), [[1, true]]);
  assert.equal(states.at(-1), 'chase');
  assert.equal(lightState.get('stair_d3_a')?.pattern, 'off');
  assert.equal(lightState.get('stair_d4_a')?.pattern, 'steady');

  // The top: every riser down, every deck dark, the flights fallen, with no sound or shot.
  smashed.length = 0;
  events.emit('stairwell:restore', { state: 'collapsed' });
  assert.deepEqual(smashed.map((s) => [s.deck, Boolean(s.instant)]), [[1, true], [3, true], [5, true], [7, true]]);
  assert.deepEqual(collapses, [{ instant: true }]);
  for (let d = 1; d <= DECK_COUNT; d++) assert.equal(lightState.get(`stair_d${d}_a`)?.pattern, 'off');

  // A fresh climb: every deck lit again, the hold back.
  events.emit('stairwell:restore', { state: 'inspect' });
  assert.equal(states.at(-1), 'inspect');
  for (let d = 1; d <= DECK_COUNT; d++) assert.equal(lightState.get(`stair_d${d}_a`)?.pattern, 'steady');
  inst.dispose();
});

test('the warmed Stalker pauses off CAM 02 and returns to the bulkhead only at the breach', async () => {
  const { level, events } = fakeLevel(true);
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  root.add(mesh);
  let placed: THREE.Vector3 | null = null;
  let charges = 0;
  let time = 0;
  const fake = {
    root,
    rig: { lookAt: { head: { bone: new THREE.Bone() } } },
    gait: {
      placeAt: (p: THREE.Vector3) => void (placed = p.clone()),
      stop() {},
      charge() { charges++; },
      setPathSpeed() {},
      pathDistance: 0,
      active: true,
    },
    update(dt: number) { time += dt; },
    dispose() {},
  } as unknown as Stalker;
  const inst = createStairwellChase({ loadModel: async () => fake }).attach(level)!;
  await new Promise((r) => setTimeout(r, 0));
  assert.ok(root.parent, 'in the room from the start, for the warm-up');
  assert.ok(placed!.y < -10, 'parked under the floor');
  inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.equal(root.visible, true, 'shown until the warm-up has drawn it once, or its shaders would compile in play');
  mesh.onAfterRender(null as never, null as never, null as never, null as never, null as never, null as never);
  inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.equal(root.visible, false);
  events.emit('stairwell:camera', { channel: 1 });
  for (const action of ['light', 'confirm', 'alert'] as const) events.emit('stairwell:action', { action });
  events.emit('stairwell:camera', { channel: 2 });
  inst.update?.(0.05, deck4);
  assert.equal(root.visible, true);
  const elapsed = time;
  events.emit('stairwell:camera', { channel: null });
  for (let i = 0; i < 200; i++) inst.update?.(0.05, deck4);
  assert.equal(root.visible, false);
  assert.equal(time, elapsed, 'frozen off camera');
  events.emit('stairwell:camera', { channel: 2 });
  inst.update?.(0.05, deck4);
  assert.ok(time > elapsed);
  assert.equal(charges, 1, 'resumes the same run');
  events.emit('stairwell:action', { action: 'impact' });
  assert.equal(root.visible, false);
  for (const action of ['left_latched', 'right_latched'] as const) events.emit('stairwell:action', { action });
  for (let i = 0; i < 100 && !root.visible; i++) inst.update?.(0.05, deck4);
  assert.equal(root.visible, true);
  assert.ok(placed!.y > -0.01 && placed!.x < -4, 'at the bulkhead');
  inst.dispose();
});

test('Flight 8B collapses, the shaft rings and only then does Giles speak', () => {
  const { level, events, lightState } = fakeLevel(true);
  const rings: number[] = [];
  const sounds: string[] = [];
  const barks: Array<{ id: string; at: number }> = [];
  let clock = 0;
  events.on('stairwell:ring', () => rings.push(clock));
  events.on('stairwell:sound', ({ sound }) => {
    if (sound === 'stairwellSpanSnap' || sound === 'stalkerHandSlamMetal' || sound === 'stalkerHitMetalRack') sounds.push(sound);
  });
  events.on('stairwell:bark', (e) => barks.push({ id: e.id, at: clock }));

  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  events.emit('stairwell:restore', { state: 'chase' });
  events.emit('stairwell:deck9_reached', {});
  // Run the chase until the Stalker reaches Flight 8B and it collapses.
  let collapsedAt = -1;
  events.on('stairwell:collapse_8b', () => (collapsedAt = clock));
  const step = 0.05;
  for (let i = 0; i < 800 && collapsedAt < 0; i++) {
    clock += step;
    inst.update?.(step, { x: 4.0, y: 32, z: -4.2 });
  }
  assert.ok(collapsedAt >= 0, 'Flight 8B collapsed');
  sounds.length = 0;
  assert.equal(barks.filter((b) => b.id === 'chase_giles_03').length, 0, 'Giles waits for the ring');
  for (const id of ['stair_d8_a', 'stair_d8_b']) assert.equal(lightState.get(id)?.pattern, 'fire', `${id} spark-lit`);

  for (let i = 0; i < (COLLAPSE_RING_DELAY + COLLAPSE_RING_SECONDS + 1) / step; i++) {
    clock += step;
    inst.update?.(step, { x: 4.0, y: 32, z: -4.2 });
  }
  assert.deepEqual(sounds.slice(0, 3), ['stairwellSpanSnap', 'stalkerHandSlamMetal', 'stalkerHitMetalRack']);
  assert.equal(rings.length, 1);
  const giles = barks.filter((b) => b.id === 'chase_giles_03');
  assert.equal(giles.length, 1);
  assert.ok(rings[0]! - collapsedAt >= COLLAPSE_RING_DELAY - 1e-6);
  assert.ok(giles[0]!.at - rings[0]! >= COLLAPSE_RING_SECONDS - step, 'the ring runs its length before Giles speaks');
  for (const id of ['stair_d8_a', 'stair_d8_b']) assert.equal(lightState.get(id)?.pattern, 'off', `${id} back to dark (riser 7 feeds Deck 8)`);
  inst.dispose();
});

test('a reset or restore mid-collapse cancels Giles’s brace, the exit cue and the recovery line', () => {
  const { level, events } = fakeLevel(true);
  const recovery: string[] = [];
  events.on('stairwell:check_drop', ({ active }) => recovery.push(active ? 'lean' : 'clear'));
  events.on('stairwell:exit_open', () => recovery.push('open'));
  const barks: string[] = [];
  events.on('stairwell:bark', (e) => barks.push(e.id));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;

  events.emit('stairwell:restore', { state: 'collapsed' });
  for (let i = 0; i < 200; i++) inst.update?.(0.05, { x: 4, y: 32, z: -4.2 });
  assert.deepEqual(recovery, []);
  assert.deepEqual(barks, []);

  events.emit('stairwell:restore', { state: 'chase' });
  events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 800 && recovery.length === 0; i++) inst.update?.(0.05, { x: 4, y: 32, z: -4.2 });
  assert.deepEqual(recovery, ['lean']);
  events.emit('level:reset', {});
  assert.deepEqual(recovery, ['lean', 'clear']);
  for (let i = 0; i < 200; i++) inst.update?.(0.05, { x: 4, y: 0, z: 0 });
  assert.deepEqual(recovery, ['lean', 'clear']);
  assert.deepEqual(barks.filter((b) => b === 'chase_giles_03'), [], 'no line after the reset');
  inst.dispose();
});

test('a jump to the dome and a return to the lobby cannot start the door hits', () => {
  const { level, events } = fakeLevel(true);
  const sounds: string[] = [];
  events.on('stairwell:sound', (e) => sounds.push(e.sound));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  events.emit('level:reset', {});
  for (let i = 0; i < 200; i++) inst.update?.(0.05, { x: 4, y: 32, z: -12.2 });
  assert.equal(sounds.join(), '', 'nothing slams with the player in the Conservatory');
  for (let i = 0; i < 200; i++) inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.deepEqual(sounds, []);
  inst.dispose();
});

test('after the breach it roars in the doorway before it charges: a player who never moves from the start is caught, but not at once', () => {
  const { level, events } = fakeLevel(true);
  let clock = 0;
  let breachAt = -1;
  let caughtAt = -1;
  events.on('stairwell:breach', () => (breachAt = clock));
  events.on('stairwell:caught', () => (caughtAt = clock));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  clock = 0.05;
  startPursuit(events, inst);
  for (let i = 0; i < 400 && caughtAt < 0; i++) {
    clock += 0.05;
    inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  }
  assert.ok(breachAt > 0 && caughtAt > 0, 'breached, then caught');
  assert.ok(caughtAt - breachAt >= BREACH_ROAR + 0.5, `${(caughtAt - breachAt).toFixed(2)} s from the breach to the catch`);
  inst.dispose();
});

test('every sound the chase plays is one it lists, and its music stops on a catch, a reset and a fall', () => {
  const { level, events } = fakeLevel(true);
  const sounds = new Set<string>();
  const music: string[] = [];
  events.on('stairwell:sound', (e) => sounds.add(e.sound));
  events.on('stairwell:music', (e) => music.push(e.cue));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  startPursuit(events, inst);
  for (let i = 0; i < 600; i++) inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.equal(music.at(-1), 'stop', 'a catch stops the cue');
  events.emit('level:reset', {});
  assert.equal(music.at(-1), 'stop');
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 8 });
  events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 400; i++) inst.update?.(0.05, { x: 4, y: DECK_COUNT * DECK_HEIGHT, z: -6.4 });
  assert.equal(music.at(-1), 'aftermath', 'the fall cuts to the drone');
  for (const s of sounds) assert.ok((STAIRWELL_CHASE_SOUNDS as readonly string[]).includes(s), `${s} is listed`);
  inst.dispose();
});

test('a jump off Deck 1 releases Giles without an alarm', () => {
  const { level, events } = fakeLevel(true);
  const lead: boolean[] = [];
  const alarm: boolean[] = [];
  events.on('stairwell:giles_lead', (e) => lead.push(e.on));
  events.on('stairwell:alarm', (e) => alarm.push(e.on));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  // The jump's level runs a moment with the player at the foot, then lands in the dome.
  for (let i = 0; i < 8; i++) inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.deepEqual(lead, [true]);
  assert.deepEqual(alarm, []);
  inst.update?.(0.05, { x: 4, y: 32, z: -12.2 });
  assert.deepEqual(lead, [true, false], 'Giles is let go');
  assert.deepEqual(alarm, []);
  for (let i = 0; i < 300; i++) inst.update?.(0.05, { x: 4, y: 32, z: -12.2 });
  assert.deepEqual(lead, [true, false], 'and stays let go');
  inst.dispose();
});

test('one riser box faults at a time from the breach, the next one up taking over as each is smashed, and none after a reset', () => {
  const { level, events, lightState } = fakeLevel(true);
  const faults: Array<number | null> = [];
  events.on('stairwell:breaker', (e) => faults.push(e.deck));
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const lit = () => RISER_DECKS.filter((r) => lightState.get(BREAKER_LIGHT_IDS[r])?.pattern === 'alarm');
  inst.update?.(0.05, { x: -0.85, y: 0, z: -0.45 });
  assert.deepEqual(lit(), [], 'quiet through the hold');
  startPursuit(events, inst);
  assert.deepEqual(faults, [1], 'the Deck 1 box faults at the breach');
  assert.deepEqual(lit(), [1]);
  // Run ahead of it: the Stalker smashes the boxes one by one.
  for (let i = 0; i < 2000 && faults.length < 4; i++) inst.update?.(0.05, { x: 4.8, y: 30, z: -4.3 });
  assert.deepEqual(faults.slice(0, 4), [1, 3, 5, 7], 'then 3, 5 and 7, in turn');
  assert.ok(lit().length <= 1, 'never two at once');
  events.emit('level:reset', {});
  assert.equal(faults.at(-1), null);
  assert.deepEqual(lit(), [], 'a reset puts them all out');
  events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 5 });
  assert.equal(faults.at(-1), 5, 'a restored chase faults the first box it has not smashed');
  events.emit('stairwell:restore', { state: 'collapsed' });
  assert.equal(faults.at(-1), null);
  assert.deepEqual(lit(), []);
  inst.dispose();
});

test('a fall through the broken edge fails once, and a restored landing is safe', () => {
  const { level, events } = fakeLevel();
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  let falls = 0;
  events.on('stairwell:fall', () => falls++);
  events.on('stairwell:caught', () => assert.fail('no pursuer after collapse'));
  const below = { x: 4.8, y: 30, z: -2 };
  events.emit('stairwell:restore', { state: 'secured' });
  inst.update?.(0.05, below);
  assert.equal(falls, 0);
  for (let n = 0; n < 2; n++) {
    events.emit('stairwell:restore', { state: 'collapsed' });
    inst.update?.(0.05, { x: 4.8, y: 32, z: -4.3 });
    assert.equal(falls, n);
    inst.update?.(0.05, below);
    inst.update?.(0.05, below);
    assert.equal(falls, n + 1);
  }
  inst.dispose();
});
