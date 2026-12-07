import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import type { SetPieceLevel } from './types.ts';
import {
  BOOTH_DRY_WATER_Y,
  BOOTH_FLOODED_WATER_Y,
  BREACH_DURATION,
  CONFRONTATION_DURATION,
  createRelayClimax,
  ENDING_HOLD_DURATION,
  FLOOD_DURATION,
  type RelayClimaxState,
} from './relayClimax.ts';

function makeLevel() {
  const events = new EventBus();
  const gallery = new THREE.Group();
  const booth = new THREE.Group();
  const waterCalls: Array<{ room: string; level: number; seconds?: number }> = [];
  const glassEvents: Array<{ id: string; state: string }> = [];
  const consoleStates: string[] = [];
  const states: RelayClimaxState[] = [];
  let finished = 0;
  let buoyLaunches = 0;

  events.on('glass:set' as never, (p: { id: string; state: string }) => glassEvents.push(p));
  events.on('relay:console_state', (p) => consoleStates.push(p.status));
  events.on('relay:state', (p) => states.push(p.state));
  events.on('relay:buoy_launch', () => buoyLaunches++);
  events.on('relay:finished', () => finished++);

  const level: SetPieceLevel = {
    id: 'stairwell',
    materials: {} as Materials,
    events,
    roomGroup: (id) => (id === 'H01_relay_gallery' ? gallery : id === 'H02_hale_booth' ? booth : null),
    setWaterLevel: (room, lv, seconds) => {
      waterCalls.push({ room, level: lv, ...(seconds !== undefined ? { seconds } : {}) });
      return true;
    },
    disturbWater: () => undefined,
    setLight: () => true,
  };

  return { level, events, gallery, booth, waterCalls, glassEvents, consoleStates, states, getFinished: () => finished, getBuoyLaunches: () => buoyLaunches };
}

function advance(inst: { update?(dt: number): void }, seconds: number, step = 0.05): void {
  let rem = seconds;
  while (rem > 1e-6) {
    const dt = Math.min(step, rem);
    inst.update?.(dt);
    rem -= dt;
  }
}

test('relayClimax gates Relay Console until booth flood interlock trips, then completes on Signal Lock flush', () => {
  const ctx = makeLevel();
  const inst = createRelayClimax({ loadModel: async () => null, loadHale: async () => null }).attach(ctx.level);
  assert.ok(inst, 'attaches when H01_relay_gallery and H02_hale_booth exist');

  // Entering gallery starts Hale confrontation; signal completion ignored while locked
  ctx.events.emit('relay:gallery_entered', {});
  assert.equal(ctx.states.at(-1), 'hale_confrontation');
  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  assert.equal(ctx.getBuoyLaunches(), 0, 'cannot launch buoy before H02 floods');

  // Advance through Hale confrontation -> charred Stalker breach -> violent booth flood
  advance(ctx.level ? inst : inst, CONFRONTATION_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'stalker_breach');

  advance(inst, BREACH_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'flooding');
  assert.ok(
    ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === 'hairline') &&
      ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === 'cracked') &&
      ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === 'critical') &&
      ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === 'breached'),
    'ocean window escalates through all progressive crack stages to breached',
  );
  assert.ok(
    ctx.waterCalls.some((w) => w.room === 'H02_hale_booth' && w.level === BOOTH_FLOODED_WATER_Y && (w.seconds ?? 0) > 0),
    'H02_hale_booth standing water rises smoothly on breach',
  );

  // Flood settles -> interlock trips and unlocks Relay Console
  advance(inst, FLOOD_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'relay_ready');
  assert.equal(ctx.consoleStates.at(-1), 'ready');

  // Completing Signal Lock launches distress buoy and finishes Episode 3
  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  assert.equal(ctx.states.at(-1), 'buoy_launched');
  assert.equal(ctx.getBuoyLaunches(), 1);
  assert.equal(ctx.consoleStates.at(-1), 'flushed');

  advance(inst, ENDING_HOLD_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'complete');
  assert.equal(ctx.getFinished(), 1);

  inst.dispose();
  assert.equal(ctx.booth.children.length, 0, 'dispose cleans up booth meshes');
});

test('relay:restore and level:reset cleanly restore water level, glass state, and console lock', () => {
  const ctx = makeLevel();
  const inst = createRelayClimax({ loadModel: async () => null, loadHale: async () => null }).attach(ctx.level)!;

  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  assert.equal(ctx.states.at(-1), 'relay_ready');
  assert.equal(ctx.consoleStates.at(-1), 'ready');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_FLOODED_WATER_Y);

  ctx.events.emit('level:reset' as never, {} as never);
  assert.equal(ctx.consoleStates.at(-1), 'locked');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_DRY_WATER_Y);
  assert.equal(ctx.glassEvents.at(-1)?.state, 'intact');

  inst.dispose();
});
