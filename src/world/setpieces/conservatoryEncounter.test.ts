import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import { FILTER_BAND, FILTER_TUNNEL, LOWER_Y, ROOTWORKS_ANCHORS, toWorld } from '../kit/rootworksLayout.ts';
import {
  SANCTUARY,
  TANK_BLAST,
  createConservatoryEncounter,
  walkpastRoute,
  WALKPAST,
  type ConservatoryState,
  type RadioDisplay,
} from './conservatoryEncounter.ts';
import { HUNT } from './conservatory/hunter.ts';
import type { DomeMachine } from './conservatory/steps.ts';
import { LIFT_CLIMB, liftClimbLength } from './conservatory/liftClimb.ts';
import type { SetPieceLevel } from './types.ts';

type Point = { x: number; y: number; z: number };

/** The anchors under the garden where the layout puts them (`rootworks.test.ts` holds the room files to the same). */
const ANCHORS: Readonly<Record<string, Point>> = Object.fromEntries(
  Object.entries(ROOTWORKS_ANCHORS).map(([id, a]) => {
    const [x, y, z] = toWorld(a.pos);
    return [id, { x, y, z }];
  }),
);

const BENCH: Point = { x: 1.06, y: 30.8, z: -35.66 };
/** On the walkway by the east shutter: far from every loop. */
const AWAY: Point = { x: 30, y: 32, z: -40 };
const AT_BASIN = ANCHORS['cons_basin']!;
const AT_FILTER = ANCHORS['cons_filter']!;
const AT_TANK = ANCHORS['cons_tank']!;
const AT_BREAKER = ANCHORS['cons_breaker']!;
/** At the head of the escape stair, short of the reunion door. */
const PAST_AIRLOCK_STAIR: Point = { x: 4, y: 31, z: -65 };
const PAUSE_DECKS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const SHORT_CLIMB = { ...LIFT_CLIMB, decks: PAUSE_DECKS, lines: [], radioStatic: [] };

function fakeLevel(hasRoom = true) {
  const events = new EventBus();
  const room = new THREE.Group();
  const level: SetPieceLevel = {
    id: hasRoom ? 'stairwell' : 'slice01',
    materials: {} as Materials,
    events,
    roomGroup: (id) => (hasRoom && id === 'C01_conservatory' ? room : null),
    anchor: (id) => (ANCHORS[id] ? { pos: new THREE.Vector3(ANCHORS[id]!.x, ANCHORS[id]!.y, ANCHORS[id]!.z), yaw: 0 } : null),
  };
  return { level, events };
}

function fakeStalker() {
  return { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
}

/** The encounter with what it says recorded, and the player's hand on its machines. */
function rig(opts: Parameters<typeof createConservatoryEncounter>[0] = {}) {
  const { level, events } = fakeLevel(true);
  const log = {
    steps: [] as string[],
    states: [] as ConservatoryState[],
    checkpoints: [] as string[],
    barks: [] as string[],
    sounds: [] as string[],
    routes: [] as string[],
    unlocked: [] as string[],
    fires: [] as string[],
    cutscenes: [] as boolean[],
    radio: [] as RadioDisplay[],
    gallery: [] as string[],
    shutter: [] as string[],
    beats: [] as string[],
    lamp: [] as number[],
    gates: {} as Record<string, boolean>,
    pumps: undefined as boolean | undefined,
    latch: undefined as boolean | undefined,
    impacts: 0,
    knocks: 0,
    escapes: 0,
    reunions: 0,
    caught: 0,
  };
  events.on('conservatory:step', (e) => log.steps.push(`${e.step}${e.silent ? ' silent' : ''}`));
  events.on('conservatory:state', (e) => log.states.push(e.state));
  events.on('checkpoint:reached', (e) => log.checkpoints.push(e.id));
  events.on('conservatory:bark', (e) => log.barks.push(e.id));
  events.on('conservatory:sound', (e) => log.sounds.push(e.sound));
  events.on('conservatory:route', (e) => log.routes.push(e.stage));
  events.on('conservatory:caught', () => log.caught++);
  events.on('door:unlock', (e) => log.unlocked.push(e.id));
  events.on('fire:ignite', (e) => log.fires.push(e.id));
  events.on('conservatory:cutscene', (e) => log.cutscenes.push(e.active));
  events.on('conservatory:radio', (e) => log.radio.push(e.bars));
  events.on('conservatory:gallery', (e) => log.gallery.push(e.phase));
  events.on('conservatory:shutter', (e) => log.shutter.push(`${e.closed ? 'closed' : 'open'}${e.instant ? ' instant' : ''}`));
  events.on('conservatory:shutter_impact', () => log.impacts++);
  events.on('conservatory:walkpast_beat', (e) => log.beats.push(e.beat));
  events.on('conservatory:escape', () => log.escapes++);
  events.on('conservatory:reunited', () => log.reunions++);
  events.on('rootworks:gate', (e) => (log.gates[e.id] = e.open));
  events.on('rootworks:pumps', (e) => (log.pumps = e.running));
  events.on('rootworks:latch', (e) => (log.latch = e.live));
  events.on('rootworks:lamp', (e) => log.lamp.push(e.swing));
  events.on('rootworks:knock', () => log.knocks++);
  const inst = createConservatoryEncounter({ loadModel: async () => null, ...opts }).attach(level)!;
  const run = (seconds: number, at: Point, until?: () => boolean): void => {
    for (let t = 0; t < seconds && !until?.(); t += 0.05) inst.update?.(0.05, at);
  };
  const use = (machine: DomeMachine): void => events.emit('conservatory:use', { machine });
  return { level, events, log, inst, run, use };
}

test('conservatoryEncounter attaches only when C01_conservatory exists', () => {
  const piece = createConservatoryEncounter({ loadModel: async () => null });
  assert.equal(piece.attach(fakeLevel(false).level), null);
  const inst = piece.attach(fakeLevel(true).level);
  assert.ok(inst);
  inst.dispose();
});

test('a late bench line gets its own timeout and a missing completion cannot strand the lift', () => {
  const { events, log, inst, run } = rig();
  events.emit('conservatory:entered', {});
  run(SANCTUARY.fallback - 1, BENCH);
  events.emit('conservatory:sanctuary', { beat: 'giles_at_bench' });
  run(2, BENCH);
  assert.ok(!log.states.includes('lift_climb'), 'the entry timeout cannot interrupt the new line');
  run(SANCTUARY.fallback, BENCH);
  assert.equal(log.states.at(-1), 'lift_climb');
  events.emit('conservatory:sanctuary', { beat: 'talked' });
  assert.equal(log.states.filter(state => state === 'lift_climb').length, 1);
  inst.dispose();
});

test('the encounter runs from the bench through the separation, the descent and the vessel to the reunion', () => {
  const { events, log, inst, run, use } = rig();
  const sanctuary: string[] = [];
  events.on('conservatory:sanctuary', (e) => sanctuary.push(e.beat));
  events.emit('conservatory:clearing_reached', {});
  assert.deepEqual(sanctuary, ['walk'], 'Giles sets off for his bench');
  run(5, BENCH);
  assert.equal(log.states.at(-1), undefined, 'the sanctuary is still the breather');
  events.emit('conservatory:sanctuary', { beat: 'giles_at_bench' });
  inst.update?.(0.1, BENCH);
  assert.deepEqual(sanctuary, ['walk', 'giles_at_bench', 'bench']);
  events.emit('conservatory:sanctuary', { beat: 'talked' });
  run(200, BENCH, () => log.states.at(-1) === 'stealth');
  assert.deepEqual(log.states, ['lift_climb', 'reveal_cutscene', 'stealth']);
  assert.deepEqual(log.cutscenes.slice(-2), [true, false], 'the controls come back');
  assert.deepEqual(log.radio, [5, 4, 3, 2, 1, 0, 'lower', null], 'the bars fall to blank, then the radio goes down');
  assert.deepEqual(log.gallery, ['run', 'hold', 'quiet'], 'Giles runs, is shut off, then signals quiet');
  assert.equal(log.sounds.filter((s) => s === 'intercomClick').length, 1);
  assert.equal(log.impacts, 1);
  assert.deepEqual(log.barks, ['cons_giles_hail_01', 'cons_giles_hail_02'], 'nobody speaks but the climb');
  assert.deepEqual(log.steps, ['lights']);
  assert.deepEqual(log.checkpoints, ['cp_conservatory_stealth']);

  // Out of order: nothing happens, and the floor below is shut.
  use('tank');
  use('breaker');
  assert.deepEqual(log.steps, ['lights']);
  assert.ok(!log.gates['descent']);

  use('console');
  assert.deepEqual(log.steps, ['lights', 'tank']);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_dark');
  assert.equal(log.gates['descent'], true);
  assert.equal(log.gates['ramp'], true, 'the creature has its own way down');

  run(0.1, AT_BASIN);
  assert.equal(log.checkpoints.at(-1), 'cp_rootworks');
  assert.equal(log.pumps, true, 'the pumps run as he arrives');
  assert.ok(!log.gates['service']);
  run(0.1, AT_FILTER);
  assert.equal(log.checkpoints.at(-1), 'cp_rootworks_filter');
  assert.equal(log.pumps, false);
  assert.equal(log.latch, true, 'help from elsewhere: a panel comes alive');
  assert.equal(log.gates['service'], true);
  assert.deepEqual(log.routes, ['descent', 'basin', 'filter']);
  run(0.1, AT_TANK);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_tank');

  use('tank');
  assert.deepEqual(log.steps, ['lights', 'tank', 'breaker']);
  use('breaker');
  assert.equal(log.states.at(-1), 'stealth', 'too early: it trips');
  run(60, AT_BREAKER);
  assert.equal(log.caught, 0, 'cover by the breaker is safe while the Stalker keeps at the vessel');
  assert.deepEqual(log.fires, []);
  use('breaker');
  assert.equal(log.states.at(-1), 'tank_blast');
  run(TANK_BLAST.arc + 0.2, AT_BREAKER);
  assert.equal(log.states.at(-1), 'cleared');
  use('breaker');
  assert.deepEqual(log.fires, ['cons_tank_fire'], 'one blast only');
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_clear');
  assert.equal(log.gates['escape'], true);
  assert.equal(log.escapes, 1);
  assert.deepEqual(log.unlocked, [], 'the reunion door waits for Giles');

  run(3, PAST_AIRLOCK_STAIR);
  assert.equal(log.knocks, 3, 'three knocks');
  assert.equal(log.gates['upper'], true);
  assert.deepEqual(log.unlocked, ['D_C01_B01']);
  events.emit('conservatory:airlock_entered', {});
  events.emit('conservatory:airlock_entered', {});
  run(2, PAST_AIRLOCK_STAIR);
  assert.equal(log.reunions, 1);
  assert.equal(log.checkpoints.filter((c) => c === 'cp_skybridge_airlock').length, 1);
  assert.equal(log.knocks, 3);
  assert.equal(log.barks.length, 2, 'no companion chatter through the solo hunt');
  inst.dispose();
});

test('skipping the walk-past at any point settles the shutter, radio, controls and checkpoint once', async () => {
  const points: Array<[string, (log: ReturnType<typeof rig>['log']) => boolean]> = [
    ['emerging', () => true],
    ['paused', (log) => log.beats.includes('pause')],
    ['passing', (log) => log.beats.includes('lure')],
    ['mid radio', (log) => log.radio.includes(3)],
  ];
  for (const [name, reached] of points) {
    const stalker = fakeStalker();
    const { events, log, inst, run } = rig({ loadModel: async () => stalker as never, climb: SHORT_CLIMB });
    events.emit('conservatory:restore', { state: 'lift_climb' });
    await new Promise((r) => setTimeout(r, 0));
    const initialShutter = log.shutter.length;
    run(10, BENCH, () => log.states.at(-1) === 'reveal_cutscene');
    run(30, BENCH, () => reached(log));
    assert.equal(log.states.at(-1), 'reveal_cutscene', name);
    const cutscenes = log.cutscenes.length;
    events.emit('conservatory:finish_pass', {});
    events.emit('conservatory:finish_pass', {});
    const radio = log.radio.length;
    const clicks = log.sounds.filter((s) => s === 'intercomClick').length;
    run(8, AWAY);
    assert.equal(log.states.at(-1), 'stealth', name);
    assert.deepEqual(log.cutscenes.slice(cutscenes), [false], `${name}: the lock is released once`);
    assert.equal(log.radio.at(-1), null, `${name}: the radio is down`);
    assert.equal(log.radio.length, radio, `${name}: no late bars`);
    assert.equal(log.sounds.filter((s) => s === 'intercomClick').length, clicks, `${name}: no late click`);
    assert.equal(log.shutter.slice(initialShutter).filter((s) => s.startsWith('closed')).length, 1, `${name}: shut once`);
    assert.deepEqual(log.steps, ['lights'], name);
    assert.deepEqual(log.checkpoints, ['cp_conservatory_stealth'], name);
    assert.equal(log.beats.filter((b) => b === 'done').length, 1, name);
    inst.dispose();
  }
});

test('a reset or a restore during the separation releases the shot, controls and radio, and starts no hunt', () => {
  for (const interrupt of ['reset', 'restore'] as const) {
    const { events, log, inst, run } = rig({ climb: SHORT_CLIMB });
    let shot = false;
    events.on('conservatory:walkpast_frame', (f) => (shot = f.active));
    events.emit('conservatory:restore', { state: 'lift_climb' });
    run(60, BENCH, () => log.radio.includes(3));
    assert.ok(log.radio.includes(3) && shot);
    const steps = log.steps.length;
    if (interrupt === 'reset') events.emit('level:reset', {});
    else events.emit('conservatory:restore', { state: 'breather' });
    assert.equal(log.cutscenes.at(-1), false, interrupt);
    assert.equal(shot, false, interrupt);
    assert.equal(log.radio.at(-1), null, interrupt);
    assert.equal(log.shutter.at(-1), 'closed instant', interrupt);
    const radio = log.radio.length;
    run(10, BENCH);
    assert.equal(log.radio.length, radio, `${interrupt}: no delayed radio`);
    assert.equal(log.steps.length, steps, `${interrupt}: no hunt`);
    assert.deepEqual(log.checkpoints, [], interrupt);
    inst.dispose();
  }
});

test('each restore rebuilds its doors, pumps, step and Giles without reaching a checkpoint or replaying the separation', () => {
  const { events, log, inst, run, use } = rig();
  const reached: boolean[] = [];
  events.on('conservatory:tank_reached', (e) => reached.push(e.silent === true));
  const restore = (p: Parameters<typeof events.emit<'conservatory:restore'>>[1]): void => events.emit('conservatory:restore', p);

  restore({ state: 'stealth' });
  assert.equal(log.steps.at(-1), 'lights silent');
  assert.equal(log.gates['descent'], false);
  assert.equal(log.shutter.at(-1), 'closed instant');

  restore({ state: 'stealth', step: 'tank' });
  assert.equal(log.steps.at(-1), 'tank silent');
  assert.equal(log.gates['descent'], true);
  assert.equal(log.gates['service'], false);

  restore({ state: 'stealth', step: 'tank', route: 'basin' });
  assert.equal(log.pumps, true);
  assert.equal(log.gates['service'], false);

  restore({ state: 'stealth', step: 'tank', route: 'filter' });
  assert.equal(log.pumps, false);
  assert.equal(log.latch, true);
  assert.equal(log.gates['service'], true);
  assert.deepEqual(reached, []);

  restore({ state: 'stealth', step: 'breaker' });
  assert.equal(log.steps.at(-1), 'tank silent', 'the valve is shut again');
  assert.deepEqual(reached, [true]);
  assert.equal(log.pumps, false);
  run(0.3, AT_TANK);
  use('breaker');
  assert.equal(log.states.at(-1), 'stealth', 'the lever cannot finish it');
  assert.equal(log.caught, 0, 'no contact on arrival');

  restore({ state: 'cleared', body: true });
  assert.equal(log.gates['escape'], true);
  assert.equal(log.escapes, 1, 'the reunion still ahead');
  assert.deepEqual(log.unlocked, []);
  assert.deepEqual(log.fires, ['cons_tank_fire']);

  restore({ state: 'cleared' });
  assert.equal(log.escapes, 1);
  assert.deepEqual(log.unlocked, [], 'the door behind the reunited squad stays shut');
  assert.equal(log.gates['upper'], true);
  run(3, PAST_AIRLOCK_STAIR);
  assert.equal(log.knocks, 0, 'no second knocking');

  events.emit('level:reset', {});
  assert.deepEqual(log.gates, { descent: false, ramp: false, service: false, escape: false, upper: false });
  assert.equal(log.latch, false);
  assert.equal(log.shutter.at(-1), 'closed instant');

  assert.deepEqual(log.checkpoints, []);
  assert.deepEqual(log.radio, []);
  assert.deepEqual(log.barks, []);
  assert.ok(!log.cutscenes.includes(true));
  inst.dispose();
});

test('the burned Stalker lies where it fell until the player has left the dome, and is whole again after a restart', async () => {
  const { level, events } = fakeLevel(true);
  const skin = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), skin);
  const root = new THREE.Group().add(mesh);
  const poses: (string | null)[] = [];
  const stalker = { root, rig: { setPose(p: string | null) { poses.push(p); }, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never }).attach(level)!;
  // A restored body lies as the recorded fall came to rest (D18), ragdolls or not.
  let ragdolls = 0;
  inst.setRagdolls?.({ creature: () => { ragdolls++; return null as never; } });
  const run = (seconds: number, at: Point): void => {
    for (let t = 0; t < seconds; t += 0.05) inst.update?.(0.05, at);
  };
  const IN_AIRLOCK = { x: 4, y: 32, z: -72 };
  const ON_BRIDGE = { x: 4, y: 32, z: -76 };
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank' });
  await new Promise((r) => setTimeout(r, 0)); // the model loads
  events.emit('conservatory:restore', { state: 'cleared', body: true });
  run(90, AT_BREAKER);
  assert.equal(root.visible, true, 'it does not vanish with time');
  assert.equal(poses.at(-1), TANK_BLAST.lie.pose);
  assert.equal(ragdolls, 0);
  assert.notEqual(mesh.material, skin, 'charred');
  run(1, IN_AIRLOCK);
  assert.equal(root.visible, true, 'nor while he can look back at it');
  run(0.2, ON_BRIDGE);
  assert.equal(root.visible, false);
  run(1, AT_BREAKER);
  assert.equal(root.visible, false, 'and it is not there when he comes back');

  events.emit('conservatory:restore', { state: 'cleared', body: true });
  run(1, AT_BREAKER);
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank' });
  assert.equal(root.visible, true);
  assert.equal(mesh.material, skin, 'a replayed stealth has it unburned');
  events.emit('conservatory:restore', { state: 'cleared' });
  run(0.2, ON_BRIDGE);
  assert.equal(root.visible, false, 'a restore past the dome has no body');
  inst.dispose();
});

/** A step on `surface` beside the Stalker, which stands where `conservatory:stalker_at` last put it. */
function hearingRig() {
  const base = rig();
  let at = { x: 0, y: 0, z: 0 };
  base.events.on('conservatory:stalker_at', (e) => {
    if (e.active) at = e.at;
  });
  /** Its feet: the position it reports is its head. */
  const feet = (): Point => ({ x: at.x, y: at.y - 1.5, z: at.z });
  const step = (surface: 'soil' | 'grate', dist: number, gait: 'crouch' | 'walk' | 'sprint' = 'walk', up = 0): void => {
    base.run(0.15, AWAY);
    const p = feet();
    base.events.emit('player:footstep', { surface, x: p.x + dist, y: p.y + up, z: p.z, sprint: gait === 'sprint', ...(gait === 'crouch' ? { crouch: true } : {}) });
  };
  const growls = (): number => base.log.sounds.filter((s) => s === 'stalkerLowGrowl').length;
  return { ...base, step, feet, growls };
}

test('hearing runs on player:footstep: the grating carries where the soil does not, one noise warns, a second charges', () => {
  const { events, log, inst, step, run, growls } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth' });
  step('soil', 4);
  assert.equal(growls(), 0, 'a soil step 4 m away is not heard');
  step('grate', 4);
  assert.equal(growls(), 1, 'the same step on the grating is heard: it warns');
  assert.ok(!log.sounds.includes('stalkerAlertShriek'));
  run(HUNT.warnGrace + 0.2, AWAY);
  step('grate', 4);
  assert.ok(log.sounds.includes('stalkerAlertShriek'), 'a second noise: it charges');
  inst.dispose();
});

test('the difficulty scales its hearing', () => {
  const heard = (scale: number): number => {
    const { events, inst, step, growls } = hearingRig();
    events.on('conservatory:step', () => events.emit('conservatory:hearing', { scale }));
    events.emit('conservatory:restore', { state: 'stealth' });
    step('grate', 7);
    inst.dispose();
    return growls();
  };
  assert.equal(heard(1), 1);
  assert.equal(heard(0.6), 0, 'Story');
});

test('the running pumps mask a step that is heard once they stop, and nothing is heard in retrospect', () => {
  const { events, log, inst, step, run, growls } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', route: 'basin' });
  step('grate', 6);
  assert.equal(growls(), 0, 'under the motors');
  run(20, AWAY);
  assert.equal(log.pumps, false, 'they coast down');
  assert.equal(growls(), 0, 'silence alone alerts nothing, and the masked step stays unheard');
  step('grate', 6);
  assert.equal(growls(), 1);
  inst.dispose();
});

test('a slab between decks blocks both hearing and catching', () => {
  const { events, log, inst, step, feet, run, growls } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', route: 'filter' });
  step('grate', 0, 'sprint', 3.3);
  assert.equal(growls(), 0, 'directly overhead');
  assert.ok(!log.sounds.includes('stalkerAlertShriek'));
  const under = feet();
  run(0.2, { x: under.x, y: under.y + 3.3, z: under.z });
  assert.equal(log.caught, 0);
  step('grate', 2, 'sprint');
  assert.equal(growls(), 1, 'the same floor hears it');
  inst.dispose();
});

test('a noise in the filter gap brings it to the reachable side to listen, never into the gap', () => {
  const { events, log, inst, run, feet } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', route: 'filter' });
  const [x, y, z] = toWorld([(FILTER_TUNNEL.minX + FILTER_TUNNEL.maxX) / 2, LOWER_Y, (FILTER_BAND.minZ + FILTER_BAND.maxZ) / 2]);
  const gap = { x, y, z };
  run(0.15, gap);
  const lamp = log.lamp.length;
  events.emit('player:footstep', { surface: 'grate', ...gap, sprint: true });
  assert.equal(log.lamp.length, lamp + 1, 'the work lamp swings');
  // No nav here, so only its way to the listening place means anything (`hunter.test.ts` holds what it does there).
  const lip = ANCHORS['cons_filter_listen']!;
  const from = (p: Point): number => Math.hypot(feet().x - p.x, feet().z - p.z);
  // Leave quietly. The investigator must stay on the sound, even when its
  // source has left. A straight-line stub has no steel bank to route around.
  run(20, AWAY, () => from(lip) < 0.6);
  assert.ok(from(lip) < 0.6, 'it comes to listen at the lip');
  assert.ok(from(gap) > 1.2, `the listening place is clear of the gap (${from(gap).toFixed(2)} m)`);
  inst.dispose();
});

test('the pipes call it down once on a descent, and not again on a restart below', () => {
  const { events, log, inst, run } = rig();
  const bursts = (): number => log.sounds.filter((s) => s === 'conservatoryPipeBurst').length;
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank' });
  run(20, AWAY);
  assert.equal(bursts(), 1);
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', route: 'basin' });
  run(20, AWAY);
  assert.equal(bursts(), 1);
  inst.dispose();
});

test('a hanging fitting sounds once for each brush against it', () => {
  const { events, log, inst, run } = rig();
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', route: 'basin' });
  const chain = { x: 16, y: 27.5, z: -42 };
  const knocks = (): number => log.sounds.filter((s) => s === 'metalKnock').length;
  run(0.5, chain);
  assert.equal(knocks(), 1);
  run(0.1, AWAY);
  run(0.5, chain);
  assert.equal(knocks(), 2);
  inst.dispose();
});

test('crouching in the open cannot put the contact ray under the deck', () => {
  const { events, level, inst, log, feet, run } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth' });
  run(0.2, AWAY);
  const p = feet();
  const body = { ...p, x: p.x + 0.8 };
  const cameraFeet = { ...body, y: body.y - 0.65 };
  level.navGraph = () => ({
    direct: (_from: Point, to: Point) => to.y + 0.45 > p.y,
    findPath: () => null,
  }) as never;
  inst.setActors?.({ feet: () => null, playerFeet: () => body });
  run(0.1, cameraFeet);
  assert.equal(log.caught, 1);
  inst.dispose();
});

test('contact with the Stalker kills in one hit, and it takes no more after that', () => {
  const { events, log, inst, feet, run } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth' });
  run(0.2, AWAY);
  const p = feet();
  run(1, { x: p.x + 0.8, y: p.y, z: p.z });
  assert.equal(log.caught, 1);
  inst.dispose();
});

// ------------------------------------------------------------------ the lift climb (ep03-conservatory-overhaul D8)

test('the climb lights decks 1-9 in order with a bang from the shaft each, plays the hail whole, and forces the doors only after Deck 9', () => {
  const { level, events } = fakeLevel(true);
  const log: string[] = [];
  const bangs: number[] = [];
  let lastDeck = 0;
  events.on('conservatory:lift_deck', (e) => {
    log.push(`deck ${e.deck}`);
    if (e.deck > 0) lastDeck = e.deck;
  });
  events.on('conservatory:lift_doors', (e) => log.push(`doors ${e.open ? 'open' : 'shut'}${e.instant ? ' instant' : ''} after deck ${lastDeck}`));
  events.on('conservatory:calm_music', (e) => log.push(`music ${e.on}`));
  events.on('conservatory:bark', (e) => log.push(`say ${e.id}`));
  events.on('conservatory:walkpast_beat', (e) => log.push(`beat ${e.beat}`));
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'conservatoryShaftBang') {
      bangs.push(lastDeck);
      assert.ok(e.at && e.at.x < -1 && e.at.z > -6.1 && e.at.z < -3, 'the bang comes from the shaft');
    }
    if (e.sound === 'conservatoryRadioStatic') {
      log.push('static');
      assert.equal(e.from, 'radio', "the static comes out of Giles's radio");
      assert.equal(e.at, undefined, 'never in the ear: placed by the radio alone');
    }
  });
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'lift_climb' });
  log.length = 0;
  for (let i = 0; i < Math.ceil((liftClimbLength() + 0.2) / 0.05); i++) inst.update?.(0.05, BENCH);

  assert.deepEqual(log.filter((l) => l.startsWith('deck')), ['deck 1', 'deck 2', 'deck 3', 'deck 4', 'deck 5', 'deck 6', 'deck 7', 'deck 8', 'deck 9']);
  assert.deepEqual(bangs, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(log.indexOf('music false'), log.indexOf('deck 1') - 1, 'the calm music fades at the first bang');
  const hail = log.indexOf('say cons_giles_hail_01');
  assert.ok(hail > log.indexOf('deck 1') && log.indexOf('say cons_giles_hail_02') < log.indexOf('deck 9'));
  assert.ok(log.indexOf('static') > hail && log.indexOf('static') < log.indexOf('say cons_giles_hail_02'));
  assert.deepEqual(log.filter((l) => l.startsWith('doors')), ['doors open after deck 9']);
  assert.ok(log.indexOf('beat start') > log.indexOf('doors open after deck 9'), 'the walk-past starts once the doors have given');
  inst.dispose();
});

// ------------------------------------------------------------------ the walk-past

test('the walk-past pauses beside the player, turns to the static from the radio, goes past and hands off into stealth', async () => {
  const stalker = fakeStalker();
  const { events, log, inst, run } = rig({ loadModel: async () => stalker as never, climb: SHORT_CLIMB });
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0)); // the model loads
  const gap = (): number => Math.hypot(stalker.root.position.x - BENCH.x, stalker.root.position.z - BENCH.z);
  run(30, BENCH, () => log.beats.includes('pause'));
  assert.ok(gap() > 1.5 && gap() < 3.5, `it pauses close to the player (${gap()} m)`);

  // The sequence's static sounds from Giles's radio, behind the player: it goes past toward it.
  events.on('conservatory:walkpast_static', () => events.emit('conservatory:radio_heard', { x: 2.5, y: 31.6, z: -38 }));
  let closest = Infinity;
  for (let i = 0; i < 600 && log.states.at(-1) !== 'stealth'; i++) {
    inst.update?.(0.05, BENCH);
    closest = Math.min(closest, gap());
  }
  assert.deepEqual(log.beats, ['start', 'pause', 'lure', 'gone', 'done']);
  assert.equal(log.states.at(-1), 'stealth');
  assert.ok(closest > 1.45, `it never touches the player on the way past (${closest} m)`);
  assert.equal(log.caught, 0);
  assert.deepEqual(log.barks, []);
  inst.dispose();
});

test('the walk-past route stops short of a player beside it and never walks through him', () => {
  const route = [{ x: -2.85, y: 32, z: -7 }, { x: -4, y: 32, z: -8.2 }, { x: -4, y: 32, z: -12.4 }, { x: -4, y: 30.8, z: -18.6 }];
  const near = (pts: { x: number; z: number }[], p: { x: number; z: number }) => {
    let m = Infinity;
    for (let i = 1; i < pts.length; i++) {
      for (let t = 0; t <= 1; t += 0.05) m = Math.min(m, Math.hypot(pts[i - 1]!.x + (pts[i]!.x - pts[i - 1]!.x) * t - p.x, pts[i - 1]!.z + (pts[i]!.z - pts[i - 1]!.z) * t - p.z));
    }
    return m;
  };
  for (const player of [{ x: -4, y: 32, z: -11.5 }, { x: -4, y: 31.4, z: -16 }, { x: 1, y: 30.8, z: -35.7 }, { x: 12, y: 30.8, z: -30 }]) {
    const pts = walkpastRoute(route, player);
    const end = pts.at(-1)!;
    const gap = Math.hypot(end.x - player.x, end.z - player.z);
    assert.ok(Math.abs(gap - WALKPAST.pauseFromPlayer) < 0.3, `pauses ${WALKPAST.pauseFromPlayer} m from a player at ${player.x},${player.z} (${gap.toFixed(2)} m)`);
    assert.ok(near(pts, player) > WALKPAST.pauseFromPlayer - 0.3, 'never walks through him');
  }
});

// Playtest bug 2: `gone` came 0.02 s after `lure` when the nav found no way past (the route came back empty), so the
// Stalker never walked past and stealth began with it still where it paused. `gone` must wait for the walk itself.
test('the walk-past says gone only after the Stalker has walked past, even when the nav finds no way', async () => {
  const { level, events } = fakeLevel(true);
  // A nav that never has a route and never a clear line: the worst case for the walk-past's planning.
  level.navGraph = () => ({ findPath: () => null, direct: () => false }) as never;
  const beats: Array<{ beat: string; t: number; x: number; z: number }> = [];
  const stalker = fakeStalker();
  let t = 0;
  events.on('conservatory:walkpast_beat', (e) => beats.push({ beat: e.beat, t, x: stalker.root.position.x, z: stalker.root.position.z }));
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: SHORT_CLIMB }).attach(level)!;
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 2000 && !beats.some((b) => b.beat === 'lure'); i++, t += 0.05) inst.update?.(0.05, BENCH);
  events.emit('conservatory:radio_heard', { x: 1.94, y: 31.6, z: -35.46 });
  const lure = { t, x: stalker.root.position.x, z: stalker.root.position.z };
  for (let i = 0; i < 2000 && !beats.some((b) => b.beat === 'gone'); i++, t += 0.05) inst.update?.(0.05, BENCH);
  const gone = beats.find((b) => b.beat === 'gone');
  assert.ok(gone, 'it goes');
  assert.ok(gone.t - lure.t >= WALKPAST.minPastSeconds, `gone ${(gone.t - lure.t).toFixed(2)} s after the static`);
  const moved = Math.hypot(gone.x - lure.x, gone.z - lure.z);
  assert.ok(moved >= WALKPAST.minPastDistance - 0.5, `it walked on past (${moved.toFixed(1)} m)`);
  inst.dispose();
});

test('with Okafor at the bench the Stalker pauses at the authored spot, a couple of metres from him', async () => {
  const { level, events } = fakeLevel(true);
  const pause = { x: 0.3, y: 33.0, z: -33.2 };
  level.anchor = (id) => (id === 'cons_walkpast_pause' ? { pos: new THREE.Vector3(pause.x, pause.y, pause.z), yaw: 0 } : null);
  const stalker = fakeStalker();
  let pausedAt: { x: number; z: number } | null = null;
  events.on('conservatory:walkpast_beat', (e) => {
    if (e.beat === 'pause') pausedAt = { x: stalker.root.position.x, z: stalker.root.position.z };
  });
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: SHORT_CLIMB }).attach(level)!;
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 2000 && !pausedAt; i++) inst.update?.(0.05, BENCH);
  assert.ok(pausedAt, 'it pauses');
  const p = pausedAt as { x: number; z: number };
  assert.ok(Math.hypot(p.x - pause.x, p.z - pause.z) < 0.2, 'at cons_walkpast_pause');
  const d = Math.hypot(p.x - BENCH.x, p.z - BENCH.z);
  assert.ok(d >= 2 && d <= 3.2, `close to Okafor (${d.toFixed(2)} m)`);
  inst.dispose();
});

// Final-check bug: with Giles on Okafor's west side the Stalker went by on the west while the view turned east, up to 178
// degrees off it. The shot must follow it whichever side the radio sends it past.
test('the walk-past shot stays on the Stalker to gone, whichever side it passes, then turns to Giles at the pane and lets go', async () => {
  const player = { x: 1.06, y: 30.8, z: -35.2 };
  const pane = ANCHORS['cons_shutter_giles']!;
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  const sides: number[] = [];
  for (const radioX of [player.x - 0.4, player.x + 0.9]) {
    const { level, events } = fakeLevel(true);
    const stalker = fakeStalker();
    const beats: string[] = [];
    let shot: { target: { x: number; z: number }; ease: number } | null = null;
    events.on('conservatory:walkpast_beat', (e) => beats.push(e.beat));
    events.on('conservatory:walkpast_frame', (f) => (shot = f.active ? f : null));
    const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: SHORT_CLIMB }).attach(level)!;
    const to = (p: { x: number; z: number }): number => Math.atan2(p.x - player.x, p.z - player.z);
    events.on('conservatory:walkpast_static', () => events.emit('conservatory:radio_heard', { x: radioX, y: 31.5, z: player.z }));
    const toLure = async (): Promise<void> => {
      beats.length = 0;
      events.emit('conservatory:restore', { state: 'lift_climb' });
      await new Promise((r) => setTimeout(r, 0));
      for (let i = 0; i < 4000 && !beats.includes('lure'); i++) inst.update?.(1 / 60, player);
      assert.ok(shot, 'the shot is on it from the pause');
    };
    await toLure();
    // The player's own easing onto a framed target (`Player.lookFramed`), with reduced motion's slower turn.
    let yaw = to(stalker.root.position);
    let turned = 0;
    for (let i = 0; i < 4000 && !beats.includes('gone'); i++) {
      inst.update?.(1 / 60, player);
      if (beats.includes('gone')) break;
      const s = shot as { target: { x: number; z: number }; ease: number } | null;
      assert.ok(s);
      assert.ok(Math.hypot(s.target.x - stalker.root.position.x, s.target.z - stalker.root.position.z) < 0.01, 'the target is where the Stalker is');
      const turn = wrap(to(s.target) - yaw) * (1 - Math.exp(-5 / 60 / (s.ease * 1.6)));
      yaw += turn;
      turned += turn;
      const off = Math.abs(wrap(to(stalker.root.position) - yaw)) * (180 / Math.PI);
      assert.ok(off <= 35, `${off.toFixed(0)} degrees off the view axis`);
    }
    assert.ok(beats.includes('gone'));
    const held = shot as { target: { x: number; z: number } } | null;
    assert.ok(held && held.target.x === pane.x && held.target.z === pane.z, 'then on the window');
    for (let i = 0; i < 4000 && !beats.includes('done'); i++) inst.update?.(1 / 60, player);
    assert.equal(shot, null, 'let go');
    sides.push(Math.sign(turned));
    inst.dispose();
  }
  assert.notEqual(sides[0], sides[1], 'both sides were passed');
});
