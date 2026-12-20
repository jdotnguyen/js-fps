import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import type { Materials } from '../render/materials.ts';
import { createStairwellChase, type StairwellChaseState } from '../world/setpieces/stairwellChase.ts';
import { StairwellDesk } from './stairwellDesk.ts';
import { StairwellEncounter } from './stairwellEncounter.ts';

/** Run the real desk and set piece together, including their nested state/camera notifications. */
function lobby(hasPicture = true, withBody = false) {
  const operator = {
    handTargets: { L: null, R: null },
    handTargetNormals: { L: null, R: null },
    handTargetWeights: { L: 1, R: 1 },
  };
  const events = new EventBus();
  const root = new THREE.Group();
  const piece = createStairwellChase({ loadModel: async () => null }).attach({
    id: 'stairwell', events, roomGroup: () => root, materials: {} as Materials,
  })!;
  const states: StairwellChaseState[] = [];
  const log: string[] = [];
  const lines: string[] = [];
  const status = { light: 0, bag: 0, held: 0, alarm: false, pictureLost: false };
  const hold = () => {
    status.held++;
    return () => { status.held--; };
  };
  const desk = new StairwellDesk({
    events, root, playing: () => true,
    player: { control: { push: hold }, lookAt() {} },
    feeds: { apply: (_, opts) => { status.pictureLost = opts.state === 'static'; } },
    buildApproach: () => ({ root: new THREE.Group(), dispose() {} }),
  });
  const encounter = new StairwellEncounter({
    events, root,
    liftCar: { setLit(k) { status.light = k; }, setBagSettle(k) { status.bag = k; } },
    hasPicture: () => hasPicture,
    losePicture() { status.pictureLost = true; },
    // No actor or speech completion. Neither the door nor the desk may wait on one.
    say(id) { lines.push(id); },
    giles: () => undefined,
    operator: () => withBody ? operator : undefined,
    toast() {}, faceDoor() {}, light() {}, onSeated() {},
    beginPull: hold,
  });
  events.on('stairwell:state', ({ state }) => states.push(state));
  events.on('stairwell:blow', ({ resisted }) => log.push(resisted ? 'resisted' : 'hit'));
  events.on('stairwell:action', ({ action }) => log.push(action));
  events.on('stairwell:alarm', ({ on }) => { status.alarm = on; });
  const wheel = encounter.interactable();
  const advance = (seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) {
      piece.update?.(0.05, { x: -4.5, y: 0, z: -4.5 });
      encounter.update(0.05);
    }
  };
  advance(1);
  const assist = () => {
    desk.enter(1);
    advance(25);
    desk.select(2);
    advance(5);
    assert.equal(states.at(-1), 'assist');
  };
  const dispose = () => {
    encounter.dispose();
    desk.dispose();
    piece.dispose();
    assert.equal(status.held, 0);
    assert.equal(operator.handTargets.R, null);
    assert.equal(operator.handTargetNormals.R, null);
  };
  return { desk, encounter, operator, states, status, lines, log, events, advance, assist, wheel, dispose };
}

test('the operator arm only follows the wheel during use and releases on cancel or disposal', () => {
  const { operator, encounter, assist, wheel, advance, dispose } = lobby(true, true);
  assist();
  assert.equal(operator.handTargets.R, null);
  wheel.use();
  advance(1);
  assert.ok(operator.handTargets.R);
  assert.ok(encounter.cancel());
  assert.equal(operator.handTargets.R, null);
  assert.equal(operator.handTargetNormals.R, null);
  assert.equal(operator.handTargetWeights.R, 1);
  wheel.use();
  advance(1);
  assert.ok(operator.handTargets.R);
  dispose();
});

test('the first bulkhead hit drops debris during assistance, before the chase starts', () => {
  const { events, assist, dispose } = lobby();
  let fragments = 0;
  events.on('fx:debris', e => { fragments += e.count ?? 1; });
  events.emit('stairwell:blow', { resisted: false });
  assert.equal(fragments, 0);
  assist();
  assert.ok(fragments > 0);
  dispose();
});

test('other cameras cannot confirm the car, and leaving during repairs preserves light and a single request', () => {
  const { desk, states, status, lines, advance, dispose } = lobby();
  desk.enter(2);
  advance(25);
  assert.deepEqual(states, ['inspect']);
  desk.select(1);
  advance(1);
  desk.exit();
  advance(30);
  assert.equal(status.light, 1);
  assert.equal(states.at(-1), 'car_lit');
  desk.enter(3);
  advance(10);
  assert.equal(status.bag, 0);
  desk.select(1);
  advance(4);
  assert.equal(status.bag, 1);
  assert.equal(states.at(-1), 'car_confirmed');
  desk.select(2);
  for (let n = 0; n < 300 && states.at(-1) !== 'approach'; n++) advance(0.1);
  assert.equal(states.at(-1), 'approach', 'kept watching an initially empty corridor');
  desk.exit();
  advance(40);
  assert.equal(states.at(-1), 'approach');
  desk.enter(2);
  advance(10);
  assert.equal(states.at(-1), 'assist');
  assert.equal(status.held, 0);
  assert.equal(new Set(lines).size, lines.length);
  assert.ok(lines.includes('stair_lobby_light') && lines.includes('stair_lobby_empty'));
  dispose();
});

test('a late viewer can look away mid-charge and resume up to one signal loss and one first impact', () => {
  const { desk, states, lines, status, log, advance, dispose } = lobby();
  desk.enter();
  advance(8);
  desk.exit();
  advance(60);
  assert.equal(states.at(-1), 'motion_alert');
  desk.enter(2);
  advance(1.5);
  desk.select(4);
  advance(60);
  assert.equal(states.at(-1), 'approach');
  desk.select(2);
  advance(1.75);
  assert.ok(status.pictureLost);
  desk.exit(); // The last frame was witnessed. Back cannot suspend the pending blow.
  advance(12);
  assert.equal(states.at(-1), 'assist');
  assert.equal(log.filter(e => e === 'impact').length, 1);
  assert.equal(lines.filter(e => e === 'stairwell_giles_03').length, 1);
  assert.equal(status.alarm, true);
  assert.equal(desk.active, false);
  dispose();
});

test('required feed faults get speaker reports and still need an explicit inspection', () => {
  const { desk, states, lines, advance, dispose } = lobby(false);
  desk.enter(4);
  advance(60);
  assert.equal(states.at(-1), 'inspect');
  desk.select(1);
  advance(60);
  assert.equal(states.at(-1), 'motion_alert');
  desk.select(2);
  advance(12);
  assert.equal(states.at(-1), 'assist');
  assert.ok(lines.includes('stair_lobby_car_fault') && lines.includes('stair_lobby_alarm_fault'));
  assert.ok(!lines.includes('stair_lobby_empty') && !lines.includes('stairwell_giles_03'));
  dispose();
});

test('wrong wheel, duplicate Use and a cancelled partial turn cannot bypass both latches or repeat a blow', () => {
  const { assist, wheel, encounter, log, status, advance, states, dispose } = lobby();
  const interactions = new Interactions();
  interactions.add(wheel);
  assist();
  const facing = { x: -1, y: 0, z: 0 };
  assert.equal(interactions.pick({ x: -4.5, y: 1.2, z: -0.56 }, facing), null);
  assert.equal(interactions.pick({ x: -4.5, y: 1.2, z: -2.64 }, facing)?.item, wheel);
  wheel.use();
  wheel.use();
  assert.equal(status.held, 1);
  advance(1.5);
  assert.ok(encounter.cancel());
  advance(90);
  assert.equal(status.held, 0);
  assert.equal(states.at(-1), 'assist');
  assert.ok(status.alarm);
  assert.ok(log.includes('left_latched'));
  wheel.use();
  advance(10);
  assert.equal(status.held, 0);
  assert.equal(states.at(-1), 'secured');
  assert.ok(!status.alarm);
  const latch = log.indexOf('right_latched');
  assert.deepEqual(log.slice(0, latch + 1).filter(e => ['left_latched', 'right_latched', 'hit', 'resisted'].includes(e)),
    ['hit', 'hit', 'left_latched', 'resisted', 'right_latched']);
  assert.ok(log.slice(latch + 1).every(e => e === 'resisted'), 'only the continuing blows against both locks');
  dispose();
});

test('a silent restore clears unfinished work, releases control and never replays the encounter', () => {
  const { assist, wheel, events, log, status, lines, advance, dispose } = lobby();
  assist();
  wheel.use();
  advance(0.5);
  const heard = [...lines];
  const efforts = [...log];
  events.emit('stairwell:restore', { state: 'secured' });
  assert.deepEqual(log, efforts, 'restore itself is silent');
  advance(20);
  assert.equal(status.held, 0);
  assert.equal(wheel.enabled?.(), false);
  assert.deepEqual(lines, heard);
  assert.ok(log.length > efforts.length && log.slice(efforts.length).every(e => e === 'resisted'));
  events.emit('stairwell:restore', { state: 'inspect' });
  assert.equal(status.light, 0);
  assist();
  wheel.use();
  dispose();
});
