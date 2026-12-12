import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import type { SetPieceLevel } from './types.ts';
import {
  BOOTH_DRY_WATER_Y,
  BOOTH_FLOODED_WATER_Y,
  BREACH_MIN_DURATION,
  CONFRONTATION_LINES,
  createRelayClimax,
  ENDING_LINES,
  ENDING_STATIC_HOLD,
  FLOOD_DURATION,
  LINE_TIMEOUT,
  PANIC_LINE,
  type HaleBeat,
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
  const barks: Array<{ id: string; token?: number }> = [];
  const hale: HaleBeat[] = [];
  let finished = 0;
  let buoyLaunches = 0;

  events.on('glass:set', (p) => glassEvents.push(p));
  events.on('relay:console_state', (p) => consoleStates.push(p.status));
  events.on('relay:state', (p) => states.push(p.state));
  events.on('relay:buoy_launch', () => buoyLaunches++);
  events.on('relay:finished', () => finished++);
  events.on('relay:bark', (p) => barks.push(p));
  events.on('relay:hale', (p) => hale.push(p.beat));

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

  /** The waited-on line asked for most recently. */
  const lastAsked = (): { id: string; token: number } => {
    const b = [...barks].reverse().find((x) => x.token !== undefined)!;
    return { id: b.id, token: b.token! };
  };
  /** Answer the line asked for most recently, as the session does once it has been said. */
  const say = (after?: number): void => {
    const { id, token } = lastAsked();
    events.emit('relay:line_done', { id, token, ...(after !== undefined ? { after } : {}) });
  };

  return { level, events, gallery, booth, waterCalls, glassEvents, consoleStates, states, barks, hale, lastAsked, say, getFinished: () => finished, getBuoyLaunches: () => buoyLaunches };
}

type Ctx = ReturnType<typeof makeLevel>;

function advance(inst: { update?(dt: number): void }, seconds: number, step = 0.05): void {
  let rem = seconds;
  while (rem > 1e-6) {
    const dt = Math.min(step, rem);
    inst.update?.(dt);
    rem -= dt;
  }
}

/** Run the opening exchange, answering each line as soon as it is asked for. */
function sayExchange(ctx: Ctx, inst: { update?(dt: number): void }): void {
  for (const id of CONFRONTATION_LINES) {
    advance(inst, 0.5);
    assert.equal(ctx.lastAsked().id, id);
    ctx.say();
  }
  advance(inst, 0.5);
}

const attach = (ctx: Ctx) => createRelayClimax({ loadModel: async () => null }).attach(ctx.level)!;

test('relayClimax gates the Relay Console until the booth floods, then completes once on the Signal Lock flush', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  assert.ok(inst, 'attaches when H01_relay_gallery and H02_hale_booth exist');

  ctx.events.emit('relay:gallery_entered', {});
  assert.equal(ctx.states.at(-1), 'hale_confrontation');
  assert.equal(ctx.hale.at(-1), 'intercom', 'Hale is at his intercom as the scene starts');
  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  assert.equal(ctx.getBuoyLaunches(), 0, 'cannot launch buoy before H02 floods');

  sayExchange(ctx, inst);
  assert.equal(ctx.states.at(-1), 'stalker_breach');
  assert.equal(ctx.lastAsked().id, PANIC_LINE);
  ctx.say();

  advance(inst, BREACH_MIN_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'flooding');
  for (const s of ['hairline', 'cracked', 'critical', 'breached']) {
    assert.ok(ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === s), `ocean window reaches ${s}`);
  }
  assert.ok(ctx.waterCalls.some((w) => w.room === 'H02_hale_booth' && w.level === BOOTH_FLOODED_WATER_Y && (w.seconds ?? 0) > 0), 'booth water rises smoothly');
  assert.deepEqual(ctx.hale.slice(-4), ['denial', 'vent', 'appeal', 'swept'], 'Hale reads the denial, turns to the vent, begs at the glass, is swept');

  advance(inst, FLOOD_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'relay_ready');
  assert.equal(ctx.consoleStates.at(-1), 'ready');
  assert.equal(ctx.hale.at(-1), 'gone');

  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  assert.equal(ctx.states.at(-1), 'buoy_launched');
  assert.equal(ctx.getBuoyLaunches(), 1);
  assert.equal(ctx.consoleStates.at(-1), 'flushed');

  for (const id of ENDING_LINES) {
    advance(inst, 2);
    assert.equal(ctx.lastAsked().id, id);
    assert.equal(ctx.states.at(-1), 'buoy_launched', `the credits wait for ${id}`);
    ctx.say();
  }
  advance(inst, ENDING_STATIC_HOLD + 0.5);
  assert.equal(ctx.states.at(-1), 'complete');
  assert.equal(ctx.getFinished(), 1);
  advance(inst, 20);
  assert.equal(ctx.getFinished(), 1, 'the credits are handed off once');

  inst.dispose();
  assert.equal(ctx.booth.children.length, 0, 'dispose cleans up booth meshes');
});

test('each opening line waits for the one before it, however late its voice is', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, 'relay_hale_01');
  // The voice is slow to load: nothing moves on while the line has not been said.
  advance(inst, 20);
  assert.equal(ctx.lastAsked().id, 'relay_hale_01');
  assert.equal(ctx.states.at(-1), 'hale_confrontation');
  ctx.say();
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, 'relay_okafor_01');
  inst.dispose();
});

test('the Stalker comes only after Okafor finishes the Halcyon line, and the pane holds until Hale has begged', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  for (const id of CONFRONTATION_LINES.slice(0, -1)) {
    advance(inst, 0.5);
    assert.equal(ctx.lastAsked().id, id);
    ctx.say();
  }
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, 'relay_okafor_02');
  assert.equal(ctx.hale.at(-1), 'denial', 'Hale looks down at the denied departure as Okafor reads it');
  advance(inst, 8);
  assert.equal(ctx.states.at(-1), 'hale_confrontation', 'no Stalker while the Halcyon line is still being said');
  ctx.say();
  advance(inst, 0.5);
  assert.equal(ctx.states.at(-1), 'stalker_breach');

  // Hale's panic is still being said: the pane reaches critical and holds.
  advance(inst, BREACH_MIN_DURATION + 3);
  assert.equal(ctx.states.at(-1), 'stalker_breach');
  assert.equal(ctx.glassEvents.filter((g) => g.id === 'h02_ocean_window').at(-1)?.state, 'critical');
  ctx.say();
  advance(inst, 0.1);
  assert.equal(ctx.states.at(-1), 'flooding');
  inst.dispose();
});

test('with no voice, each line holds the scene for its subtitle time', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  advance(inst, 0.5);
  ctx.say(3);
  advance(inst, 2.9);
  assert.equal(ctx.lastAsked().id, 'relay_hale_01', 'still holding for the subtitle');
  advance(inst, 0.6);
  assert.equal(ctx.lastAsked().id, 'relay_okafor_01');
  inst.dispose();
});

test('a line nobody answers holds the scene no longer than the timeout', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  advance(inst, 0.5);
  advance(inst, LINE_TIMEOUT + 0.5);
  assert.equal(ctx.lastAsked().id, 'relay_okafor_01');
  inst.dispose();
});

test('an answer from before a restore, a reset or disposal moves nothing', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  sayExchange(ctx, inst);
  assert.equal(ctx.states.at(-1), 'stalker_breach');
  const stale = ctx.lastAsked();
  assert.equal(stale.id, PANIC_LINE);

  // Restored to the gallery checkpoint mid-breach: the scene starts over, and the old panic line's answer is ignored.
  ctx.events.emit('relay:restore', { state: 'hale_confrontation' });
  assert.equal(ctx.states.at(-1), 'hale_confrontation');
  advance(inst, 0.5);
  const fresh = ctx.lastAsked();
  assert.equal(fresh.id, 'relay_hale_01');
  assert.notEqual(fresh.token, stale.token);
  ctx.events.emit('relay:line_done', stale);
  advance(inst, BREACH_MIN_DURATION + 1);
  assert.equal(ctx.states.at(-1), 'hale_confrontation', 'the stale answer neither advances nor replays the breach');
  assert.equal(ctx.lastAsked().id, 'relay_hale_01');

  // A reset forgets the line too.
  ctx.events.emit('level:reset', {});
  const asked = ctx.barks.length;
  ctx.events.emit('relay:line_done', fresh);
  advance(inst, 5);
  assert.equal(ctx.barks.length, asked, 'back on the bridge, no line is asked for');

  // After disposal an answer reaches nobody.
  ctx.events.emit('relay:gallery_entered', {});
  advance(inst, 0.5);
  const last = ctx.lastAsked();
  inst.dispose();
  const before = ctx.states.length;
  ctx.events.emit('relay:line_done', last);
  advance(inst, 5);
  assert.equal(ctx.states.length, before);
});

test('a stale ending line after a post-flood restore never hands off the credits', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  advance(inst, 2);
  const stale = ctx.lastAsked();
  assert.equal(stale.id, ENDING_LINES[0]);
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  ctx.events.emit('relay:line_done', stale);
  advance(inst, 40);
  assert.equal(ctx.getFinished(), 0);
  assert.equal(ctx.states.at(-1), 'relay_ready');
  inst.dispose();
});

test('relay:restore and level:reset cleanly restore water level, glass state, Hale and console lock', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);

  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  assert.equal(ctx.states.at(-1), 'relay_ready');
  assert.equal(ctx.consoleStates.at(-1), 'ready');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_FLOODED_WATER_Y);
  assert.equal(ctx.hale.at(-1), 'gone');

  ctx.events.emit('relay:restore', { state: 'hale_confrontation' });
  assert.equal(ctx.hale.at(-1), 'intercom', 'restored to the gallery, Hale is back at his intercom');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_DRY_WATER_Y);

  ctx.events.emit('level:reset', {});
  assert.equal(ctx.consoleStates.at(-1), 'locked');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_DRY_WATER_Y);
  assert.equal(ctx.glassEvents.at(-1)?.state, 'intact');

  inst.dispose();
});
