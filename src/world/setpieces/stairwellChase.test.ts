import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { LightPattern } from '../../render/lights.ts';
import type { Materials } from '../../render/materials.ts';
import { DECK_COUNT } from '../stairwellTower.ts';
import {
  DECK_BLACKOUT_SECONDS,
  REDUCED_FLASHING_MAX_HZ,
  createStairwellChase,
  deckBlackoutBrightness,
  deckLightIds,
  type StairwellChaseState,
} from './stairwellChase.ts';
import type { SetPieceLevel, SetPiecePhysics } from './types.ts';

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

test('stairwellChase runs identical state progression, deck blackouts, and Flight 8B collapse with physics on and off', () => {
  for (const withPhysics of [true, false]) {
    const { level, events, lightState } = fakeLevel(true);
    const states: StairwellChaseState[] = [];
    const smashed: number[] = [];
    let collapsed = 0;
    events.on('stairwell:state', (e) => states.push(e.state));
    events.on('stairwell:appliance_smash', (e) => smashed.push(e.deck));
    events.on('stairwell:collapse_8b', () => collapsed++);

    let pusherCreated = 0;
    let pusherUpdates = 0;
    let pusherDestroyed = 0;
    let knocks = 0;
    const mockPhysics: SetPiecePhysics = {
      bodyPusher() {
        pusherCreated++;
        return {
          update() {
            pusherUpdates++;
          },
          destroy() {
            pusherDestroyed++;
          },
        };
      },
      knock() {
        knocks++;
      },
    };

    const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
    if (withPhysics) inst.setPhysics?.(mockPhysics);

    // Beat 2 -> Beat 3 mid-climb skip
    events.emit('stairwell:deck2_reached', {});
    assert.deepEqual(states.slice(0, 2), ['mid_climb_skip', 'chase']);
    if (withPhysics) assert.equal(pusherCreated, 1);

    // Advance chase while player sprints ahead to Deck 9
    for (let i = 0; i < 450; i++) {
      const playerY = Math.min(32.0, 12.0 + i * 0.14);
      if (playerY >= 32.0 && i === 150) events.emit('stairwell:deck9_reached', {});
      inst.update?.(0.05, { x: 4.0, y: playerY, z: -4.2 });
    }

    assert.equal(collapsed, 1, `Flight 8B must collapse (physics=${withPhysics})`);
    assert.equal(states.at(-1), 'collapsed');
    // Decks 1..7 smashed and shut off
    for (let d = 1; d <= 7; d++) {
      assert.ok(smashed.includes(d), `deck ${d} smashed`);
      for (const id of deckLightIds(d)) {
        assert.equal(lightState.get(id)?.pattern, 'off', `${id} must be off after smash`);
      }
    }
    if (withPhysics) {
      assert.ok(pusherUpdates > 0);
      assert.ok(knocks > 0);
      assert.equal(pusherDestroyed, 1, 'BodyPusher destroyed on collapse');
    }

    inst.dispose();
  }
});

test('reducedFlashing blackout ramps monotonically within 3 brightness changes per second', () => {
  // Pure curve check: monotonic non-increasing from 1 -> 0
  let prev = 1;
  for (let i = 0; i <= 20; i++) {
    const v = deckBlackoutBrightness((i / 20) * DECK_BLACKOUT_SECONDS, true);
    assert.ok(v <= prev + 1e-6, 'reducedFlashing curve must never flash upward');
    prev = v;
  }
  assert.equal(prev, 0);

  // Live setpiece rate bound on Deck 1 primary light
  const { level, events, lightCalls } = fakeLevel(true);
  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  events.emit('stairwell:reduced_flashing', { enabled: true });
  events.emit('stairwell:deck2_reached', {});
  lightCalls.length = 0;
  for (let i = 0; i < 20; i++) inst.update?.(0.05, { x: 2.2, y: 14, z: -4.3 });
  const d1Changes = lightCalls.filter((c) => c.id === 'stair_d1_a');
  assert.ok(
    d1Changes.length <= Math.ceil(DECK_BLACKOUT_SECONDS * REDUCED_FLASHING_MAX_HZ) + 1,
    `too many brightness updates (${d1Changes.length}) under reducedFlashing`,
  );
  assert.equal(d1Changes.at(-1)?.pattern, 'off');
  inst.dispose();
});

test('checkpoint restore and reset reconstruct deck darkness, collapse state, and cleanup cleanly', () => {
  const { level, events, lightState } = fakeLevel(true);
  const smashed: Array<{ deck: number; instant?: boolean }> = [];
  const collapses: Array<{ instant?: boolean }> = [];
  events.on('stairwell:appliance_smash', (e) => smashed.push(e));
  events.on('stairwell:collapse_8b', (e) => collapses.push(e));

  const inst = createStairwellChase({ loadModel: async () => null }).attach(level)!;

  // Restore mid-climb chase (Decks 1..3 dark, Decks 4..8 lit)
  events.emit('stairwell:restore', { state: 'chase' });
  assert.deepEqual(
    smashed.map((s) => [s.deck, Boolean(s.instant)]),
    [
      [1, true],
      [2, true],
      [3, true],
    ],
  );
  assert.equal(lightState.get('stair_d3_a')?.pattern, 'off');
  assert.equal(lightState.get('stair_d4_a')?.pattern, 'steady');

  // Restore post-collapse checkpoint (Decks 1..7 dark, Flight 8B collapsed silently)
  smashed.length = 0;
  events.emit('stairwell:restore', { state: 'collapsed' });
  assert.equal(collapses.length, 1);
  assert.equal(collapses[0]?.instant, true);
  assert.equal(lightState.get('stair_d7_a')?.pattern, 'off');

  // Reset restores all 8 decks back to steady
  events.emit('level:reset', {});
  for (let d = 1; d <= DECK_COUNT; d++) {
    assert.equal(lightState.get(`stair_d${d}_a`)?.pattern, 'steady');
  }

  inst.dispose();
});
