import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import type { SetPieceLevel } from './types.ts';
import {
  APPEAL_AT,
  BOOTH_DRY_WATER_Y,
  BOOTH_FLOODED_WATER_Y,
  BREACH_MIN_DURATION,
  CONFRONTATION_LINES,
  createRelayClimax,
  ENDING_LINES,
  ENDING_STATIC_HOLD,
  FLOOD_DURATION,
  LINE_TIMEOUT,
  MINA_LINE,
  MINA_SEAT_LIMIT,
  PANIC_LINE,
  type HaleBeat,
  type MinaBeat,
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
  const mina: Array<{ beat: MinaBeat; instant?: boolean; token?: number }> = [];
  let finished = 0;
  let buoyLaunches = 0;

  events.on('glass:set', (p) => glassEvents.push(p));
  events.on('relay:console_state', (p) => consoleStates.push(p.status));
  events.on('relay:state', (p) => states.push(p.state));
  events.on('relay:buoy_launch', () => buoyLaunches++);
  events.on('relay:finished', () => finished++);
  events.on('relay:bark', (p) => barks.push(p));
  events.on('relay:hale', (p) => hale.push(p.beat));
  events.on('relay:mina', (p) => mina.push(p));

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

  /** Mina is in her chair, as the session answers once her walk to it is over. */
  const sit = (): void => {
    const token = [...mina].reverse().find((m) => m.beat === 'cameras' && m.token !== undefined)?.token;
    assert.ok(token !== undefined, 'Mina was asked to sit');
    events.emit('relay:mina_seated', { token });
  };

  return { level, events, gallery, booth, waterCalls, glassEvents, consoleStates, states, barks, hale, mina, lastAsked, say, sit, getFinished: () => finished, getBuoyLaunches: () => buoyLaunches };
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

const attach = (ctx: Ctx) => createRelayClimax().attach(ctx.level)!;

test('recurring skybridge flex stays inside the tube, including after backtracking', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  let shakes = 0;
  let groans = 0;
  ctx.events.on('relay:shake', () => shakes++);
  ctx.events.on('relay:sound', ({ sound }) => { if (sound === 'hullGroan') groans++; });
  const wait = (x: number, y: number, z: number): void => {
    for (let i = 0; i < 200; i++) inst.update?.(0.1, { x, y, z });
  };
  wait(-8, 32, -80);
  wait(4, 32, -76);
  wait(4, 28, -88);
  assert.deepEqual([shakes, groans], [0, 0]);
  ctx.events.emit('relay:skybridge_entered', {});
  inst.update?.(0.05, { x: 4, y: 32, z: -80 });
  assert.deepEqual([shakes, groans], [1, 1], 'no second impulse on entry after waiting in Signals');
  for (let i = 0; i < 100; i++) {
    ctx.events.emit('signals:duct_at', { at: { x: 4, y: 36.2, z: -88 } });
    inst.update?.(0.1, { x: 4, y: 32, z: -88 });
  }
  assert.deepEqual([shakes, groans], [1, 1], 'pressure effects leave the overhead passage clear');
  ctx.events.emit('signals:duct_at', { at: null });
  wait(4, 31.35, -88);
  assert.ok(shakes > 1 && groans > 1);
  const before = [shakes, groans];
  wait(4, 32, -76);
  assert.deepEqual([shakes, groans], before);
  inst.dispose();
});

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
  assert.equal(ctx.states.at(-1), 'ocean_breach');
  assert.equal(ctx.lastAsked().id, PANIC_LINE);
  ctx.say();
  advance(inst, APPEAL_AT + 0.5);
  assert.equal(ctx.lastAsked().id, MINA_LINE, 'Mina answers his begging');
  ctx.say();

  advance(inst, BREACH_MIN_DURATION - APPEAL_AT);
  assert.equal(ctx.states.at(-1), 'flooding');
  for (const s of ['hairline', 'cracked', 'critical', 'breached']) {
    assert.ok(ctx.glassEvents.some((g) => g.id === 'h02_ocean_window' && g.state === s), `ocean window reaches ${s}`);
  }
  assert.ok(ctx.waterCalls.some((w) => w.room === 'H02_hale_booth' && w.level === BOOTH_FLOODED_WATER_Y && (w.seconds ?? 0) > 0), 'booth water rises smoothly');
  // ep03-rootworks-to-relay 5.3: only the booth's exterior ocean glass fails; the partition stays whole and the gallery dry.
  assert.ok(ctx.glassEvents.every((g) => g.id.startsWith('h02_ocean_window')), `only the ocean pane cracks: ${ctx.glassEvents.map((g) => g.id).join(', ')}`);
  assert.ok(ctx.waterCalls.every((w) => w.room === 'H02_hale_booth'), 'no water in the gallery');
  assert.deepEqual(
    ctx.hale.slice(-7),
    ['denial', 'window', 'flinch', 'rise', 'appeal', 'mina', 'swept'],
    'Hale turns, recoils and gets up before he walks to the glass and pleads with Mina',
  );

  advance(inst, FLOOD_DURATION + 0.1);
  assert.equal(ctx.states.at(-1), 'relay_ready');
  assert.equal(ctx.consoleStates.at(-1), 'ready');
  assert.equal(ctx.hale.at(-1), 'floating');
  assert.equal(ctx.booth.getObjectByName('h02_ocean_spray')?.visible, false);
  assert.equal(ctx.booth.getObjectByName('h02_glass_shards')?.visible, false);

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
  advance(inst, 0.5);
  ctx.sit();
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

test('the exterior pass begins only after Okafor finishes the Halcyon line, and the pane holds until Hale has begged', () => {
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
  assert.equal(ctx.states.at(-1), 'hale_confrontation', 'no breach while the Halcyon line is still being said');
  ctx.events.on('glass:set', ({ id, state }) => {
    if (id === 'h02_ocean_window' && state === 'hairline') {
      assert.equal(ctx.hale.at(-1), 'window', 'Hale watches the first crack before he recoils');
    }
  });
  ctx.say();
  advance(inst, 0.5);
  assert.equal(ctx.states.at(-1), 'ocean_breach');

  // Hale's panic is still being said: the pane reaches critical and holds.
  advance(inst, BREACH_MIN_DURATION + 3);
  assert.equal(ctx.states.at(-1), 'ocean_breach');
  assert.equal(ctx.glassEvents.filter((g) => g.id === 'h02_ocean_window').at(-1)?.state, 'critical');
  ctx.say();
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, MINA_LINE);
  ctx.say();
  advance(inst, 0.1);
  assert.equal(ctx.states.at(-1), 'flooding');
  inst.dispose();
});

// ep03-left-outside D10, spec skybridge-relay "Mina answers Hale": her line is heard in full, and Hale has seen her, before
// the flood takes him.
test("Mina answers Hale's begging in full before the pane goes, with his eyes on her", () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  assert.deepEqual(ctx.mina.at(-1), { beat: 'gallery' }, 'she walks into the gallery with the scene');
  sayExchange(ctx, inst);
  assert.equal(ctx.lastAsked().id, PANIC_LINE);
  assert.equal(ctx.hale.includes('mina'), false, 'he has not turned to her before he begs');
  // His panic is said at once (no voice): she still waits until he has come to the glass.
  ctx.say();
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, PANIC_LINE, 'not before he is at the glass');
  advance(inst, APPEAL_AT);
  assert.equal(ctx.lastAsked().id, MINA_LINE);
  assert.deepEqual(ctx.hale.slice(-2), ['appeal', 'mina'], 'at the glass, Hale looks at her as she answers');
  assert.equal(ctx.mina.at(-1)?.beat, 'answer');

  // Her voice is slow, or long: the pane holds at critical however long she takes.
  advance(inst, BREACH_MIN_DURATION + 15);
  assert.equal(ctx.states.at(-1), 'ocean_breach');
  assert.equal(ctx.glassEvents.filter((g) => g.id === 'h02_ocean_window').at(-1)?.state, 'critical');

  // With no voice, the subtitle's time is held to the end too.
  ctx.say(2.5);
  advance(inst, 2.3);
  assert.equal(ctx.states.at(-1), 'ocean_breach', 'not before her subtitle has had its time');
  advance(inst, 0.4);
  assert.equal(ctx.states.at(-1), 'flooding');
  assert.equal(ctx.hale.at(-1), 'swept');
  inst.dispose();
});

test('a line of Mina nobody answers holds the pane no longer than the timeout', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:gallery_entered', {});
  sayExchange(ctx, inst);
  ctx.say();
  advance(inst, APPEAL_AT + 0.5);
  assert.equal(ctx.lastAsked().id, MINA_LINE);
  advance(inst, LINE_TIMEOUT + 0.5);
  assert.equal(ctx.states.at(-1), 'flooding');
  inst.dispose();
});

test('a restore puts Mina where its checkpoint has her: by the glass, or at the cameras with the notebook', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:restore', { state: 'hale_confrontation' });
  assert.deepEqual(ctx.mina.at(-1), { beat: 'gallery', instant: true });
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  assert.deepEqual(ctx.mina.at(-1), { beat: 'gallery', instant: true });
  ctx.mina.length = 0;
  ctx.events.emit('relay:restore', { state: 'complete' });
  assert.deepEqual(ctx.mina, [{ beat: 'notebook', instant: true }, { beat: 'cameras', instant: true }]);
  ctx.mina.length = 0;
  ctx.events.emit('relay:restore', { state: 'skybridge' });
  assert.deepEqual(ctx.mina, [], 'on the bridge she is the Signals wing\'s');
  inst.dispose();
});

// ep03-left-outside D10, spec skybridge-relay "Mina stays in the Relay Dome": Okafor hands her his notebook and she is at the
// cameras when the credits begin; she never keeps them from beginning.
test('the ending hands Mina the notebook and waits for her in her chair, but not forever', () => {
  const run = (seat: 'sits' | 'stale' | 'never'): { ctx: Ctx; inst: ReturnType<typeof attach> } => {
    const ctx = makeLevel();
    const inst = attach(ctx);
    ctx.events.emit('relay:restore', { state: 'relay_ready' });
    ctx.mina.length = 0;
    ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
    for (const id of ENDING_LINES) {
      advance(inst, 2);
      assert.equal(ctx.lastAsked().id, id);
      if (id === 'relay_okafor_03') assert.equal(ctx.mina.at(-1)?.beat, 'to_okafor', 'she crosses to Okafor as the buoy rises');
      if (id === 'relay_okafor_notebook') assert.equal(ctx.mina.at(-1)?.beat, 'notebook', 'the notebook is hers as he says it');
      ctx.say();
    }
    advance(inst, 0.5);
    const asked = ctx.mina.at(-1)!;
    assert.equal(asked.beat, 'cameras');
    assert.equal(typeof asked.token, 'number', 'her seat is waited on');
    if (seat === 'sits') ctx.sit();
    if (seat === 'stale') ctx.events.emit('relay:mina_seated', { token: asked.token! + 100 });
    return { ctx, inst };
  };

  const sat = run('sits');
  advance(sat.inst, ENDING_STATIC_HOLD + 0.2);
  assert.equal(sat.ctx.getFinished(), 1, 'the credits begin once she is sitting and the static has played');
  sat.inst.dispose();

  const late = run('never');
  advance(late.inst, ENDING_STATIC_HOLD + 1);
  late.ctx.sit();
  advance(late.inst, 0.4);
  assert.equal(late.ctx.getFinished(), 0, 'arriving after the static still leaves time to sit down');
  advance(late.inst, ENDING_STATIC_HOLD);
  assert.equal(late.ctx.getFinished(), 1);
  late.inst.dispose();

  for (const seat of ['stale', 'never'] as const) {
    const r = run(seat);
    advance(r.inst, ENDING_STATIC_HOLD + 1);
    assert.equal(r.ctx.getFinished(), 0, `${seat}: the credits wait for her`);
    advance(r.inst, MINA_SEAT_LIMIT);
    assert.equal(r.ctx.getFinished(), 1, `${seat}: but no longer than the limit`);
    r.inst.dispose();
  }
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
  assert.equal(ctx.states.at(-1), 'ocean_breach');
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
  assert.equal(ctx.hale.at(-1), 'floating');

  ctx.events.emit('relay:restore', { state: 'hale_confrontation' });
  assert.equal(ctx.hale.at(-1), 'intercom', 'restored to the gallery, Hale is back at his intercom');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_DRY_WATER_Y);

  ctx.events.emit('level:reset', {});
  assert.equal(ctx.consoleStates.at(-1), 'locked');
  assert.equal(ctx.waterCalls.at(-1)?.level, BOOTH_DRY_WATER_Y);
  assert.equal(ctx.glassEvents.at(-1)?.state, 'intact');

  inst.dispose();
  assert.equal(ctx.booth.getObjectByName('h02_ocean_spray'), undefined);
  assert.equal(ctx.booth.getObjectByName('h02_glass_shards'), undefined);
});

test('Mina waits for arrival at the glass and a lost line only holds its remaining time', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  let together = false;
  ctx.events.on('relay:check', check => { if (check.mark === 'glass') check.ready = together; });
  ctx.events.emit('relay:gallery_entered', {});
  sayExchange(ctx, inst);
  ctx.say();
  advance(inst, APPEAL_AT + 2);
  assert.equal(ctx.lastAsked().id, PANIC_LINE);
  together = true;
  advance(inst, 0.6);
  const line = ctx.lastAsked();
  assert.equal(line.id, MINA_LINE);
  advance(inst, 2);
  ctx.events.emit('relay:line_done', { ...line, minimum: 4 });
  advance(inst, 1);
  assert.equal(ctx.states.at(-1), 'ocean_breach');
  advance(inst, 1.2);
  assert.equal(ctx.states.at(-1), 'flooding');
  ctx.events.emit('relay:restore', { state: 'hale_confrontation' });
  advance(inst, 0.5);
  assert.equal(ctx.lastAsked().id, CONFRONTATION_LINES[0]);
  inst.dispose();
});

test('an early chair arrival cannot cut off the last line or start another walk', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  for (const id of ENDING_LINES) {
    advance(inst, 2);
    assert.equal(ctx.lastAsked().id, id);
    if (id === 'relay_mina_names') {
      assert.equal(ctx.mina.at(-1)?.beat, 'cameras');
      ctx.sit();
      advance(inst, ENDING_STATIC_HOLD + 0.2);
      assert.equal(ctx.getFinished(), 0);
    }
    ctx.say();
  }
  advance(inst, ENDING_STATIC_HOLD + 0.5);
  assert.equal(ctx.mina.filter(m => m.beat === 'cameras').length, 1);
  assert.equal(ctx.getFinished(), 1);
  inst.dispose();
});

test('repeated completion cannot double-launch, and restore invalidates an outstanding chair walk', () => {
  const ctx = makeLevel();
  const inst = attach(ctx);
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  for (let i = 0; i < 2; ++i) ctx.events.emit('signal:completed', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
  assert.equal(ctx.getBuoyLaunches(), 1);
  for (const id of ENDING_LINES) {
    advance(inst, 2);
    assert.equal(ctx.lastAsked().id, id);
    ctx.say();
  }
  advance(inst, 1);
  const old = ctx.mina.at(-1)!.token!;
  ctx.events.emit('relay:restore', { state: 'relay_ready' });
  ctx.events.emit('relay:mina_seated', { token: old });
  advance(inst, MINA_SEAT_LIMIT + ENDING_STATIC_HOLD);
  assert.equal(ctx.getFinished(), 0);
  assert.equal(ctx.consoleStates.at(-1), 'ready');
  assert.equal(ctx.mina.at(-1)?.beat, 'gallery');
  inst.dispose();
});
