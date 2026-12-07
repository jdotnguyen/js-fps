import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import {
  MIST_DURATION,
  PRESSURIZE_DURATION,
  REVEAL_DURATION,
  TANK_LURE_DURATION,
  createConservatoryEncounter,
  type ConservatoryState,
} from './conservatoryEncounter.ts';
import type { SetPieceLevel } from './types.ts';

function fakeLevel(hasRoom = true) {
  const events = new EventBus();
  const room = new THREE.Group();
  const level: SetPieceLevel = {
    id: hasRoom ? 'stairwell' : 'slice01',
    materials: {} as Materials,
    events,
    roomGroup: (id) => (hasRoom && id === 'C01_conservatory' ? room : null),
  };
  return { level, events };
}

test('conservatoryEncounter attaches only when C01_conservatory exists', () => {
  const piece = createConservatoryEncounter({ loadModel: async () => null });
  assert.equal(piece.attach(fakeLevel(false).level), null);
  const inst = piece.attach(fakeLevel(true).level);
  assert.ok(inst);
  inst.dispose();
});

test('conservatoryEncounter runs reveal cutscene, 15s mist masking, pressurization, and O2 tank blast unlock', () => {
  const { level, events } = fakeLevel(true);
  const states: ConservatoryState[] = [];
  const mistEvents: boolean[] = [];
  let pressurized = 0;
  let fires = 0;
  let unlocked = '';
  let cutscenes: boolean[] = [];
  let roars = 0;

  events.on('conservatory:state', (e) => states.push(e.state));
  events.on('conservatory:mist_state', (e) => mistEvents.push(e.active));
  events.on('conservatory:pressurized', () => pressurized++);
  events.on('fire:ignite', (e) => {
    if (e.id === 'cons_tank_fire') fires++;
  });
  events.on('door:unlock', (e) => {
    unlocked = e.id;
  });
  events.on('conservatory:cutscene', (e) => cutscenes.push(e.active));
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'stalkerCatchRoar') roars++;
  });

  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;

  // Enter clearing -> bright-light blindness reveal cutscene -> stealth
  events.emit('conservatory:clearing_reached', {});
  assert.equal(states.at(-1), 'reveal_cutscene');
  assert.equal(cutscenes.at(-1), true);
  for (let i = 0; i < Math.ceil((REVEAL_DURATION + 0.5) / 0.1); i++) inst.update?.(0.1, { x: 4, y: 32, z: -24 });
  assert.equal(states.at(-1), 'stealth');
  assert.equal(cutscenes.at(-1), false);

  // Activate 15s mist sprinklers then pressurize -> zero Stalker alert roars while masked!
  roars = 0;
  events.emit('conservatory:mist_toggle', {});
  assert.equal(mistEvents.at(-1), true);
  events.emit('conservatory:pressurize', {});
  assert.equal(roars, 0, 'pressurizing during active mist must not alert the blind Stalker');
  for (let i = 0; i < Math.ceil((PRESSURIZE_DURATION + 0.5) / 0.1); i++) inst.update?.(0.1, { x: 9.2, y: 32, z: -32.6 });
  assert.equal(pressurized, 1);

  // Mist expires cleanly after 15 s total
  for (let i = 0; i < Math.ceil(MIST_DURATION / 0.1); i++) inst.update?.(0.1, { x: 9.2, y: 32, z: -32.6 });
  assert.equal(mistEvents.at(-1), false);

  // Trigger O2 tank purge & ignition -> detonates tank, ignites fire, unlocks D_C01_B01
  events.emit('conservatory:ignite_tank', {});
  assert.equal(states.at(-1), 'tank_blast');
  for (let i = 0; i < Math.ceil((TANK_LURE_DURATION + 0.5) / 0.1); i++) inst.update?.(0.1, { x: 4, y: 32, z: -34 });
  assert.equal(states.at(-1), 'cleared');
  assert.equal(fires, 1);
  assert.equal(unlocked, 'D_C01_B01');

  inst.dispose();
});

test('quiet-window pressurization alerts the blind Stalker and contact triggers one-hit kill; restore works cleanly', () => {
  const { level, events } = fakeLevel(true);
  let alertRoars = 0;
  let caught = 0;
  let unlocked = '';
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'stalkerCatchRoar') alertRoars++;
  });
  events.on('conservatory:caught', () => caught++);
  events.on('door:unlock', (e) => {
    unlocked = e.id;
  });

  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'stealth' });

  // Quiet window pressurization draws the Stalker to the console and kills on contact
  events.emit('conservatory:pressurize', {});
  assert.equal(alertRoars, 1, 'quiet-window machinery must alert the blind Stalker');
  for (let i = 0; i < 60; i++) inst.update?.(0.1, { x: 9.2, y: 32, z: -33.8 });
  assert.equal(caught, 1, 'Stalker reaching the player in stealth triggers one-hit kill');

  // Restoring cleared checkpoint unlocks D_C01_B01 silently
  events.emit('conservatory:restore', { state: 'cleared' });
  assert.equal(unlocked, 'D_C01_B01');

  inst.dispose();
});

/** A handle that records the fog hooks the mist drives (ep03-conservatory-overhaul D7). */
function fogLevel() {
  const { level, events } = fakeLevel(true);
  const fog: string[] = [];
  level.setFogVolume = (room, scale, seconds = 0) => (fog.push(`volume ${room} ${scale} ${seconds}`), true);
  level.setRoomFog = (room, density, seconds = 0, color) => (fog.push(`room ${room} ${density} ${seconds} ${color ?? 'authored'}`), true);
  return { level, events, fog };
}

// The Stalker stands here after a restore to `stealth` until it is sent somewhere.
const STALKER = { x: -0.5, y: 32, z: -29.5 };
const step = (surface: 'soil' | 'grate', dist: number, gait: 'crouch' | 'walk' | 'sprint') => ({
  surface,
  x: STALKER.x + dist,
  y: STALKER.y,
  z: STALKER.z,
  sprint: gait === 'sprint',
  ...(gait === 'crouch' ? { crouch: true } : {}),
});

test('stealth hearing runs on player:footstep: the walkway carries where the soil does not', () => {
  const { level, events } = fakeLevel(true);
  let roars = 0;
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'stalkerCatchRoar') roars++;
  });
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'stealth' });

  events.emit('player:footstep', step('soil', 4, 'walk'));
  assert.equal(roars, 0, 'a soil step 4 m away is not heard');
  events.emit('player:footstep', step('grate', 4, 'walk'));
  assert.equal(roars, 1, 'the same step on the walkway is heard');
  events.emit('player:footstep', step('grate', 4, 'walk'));
  assert.equal(roars, 1, 'a hunting Stalker retargets without roaring again');
  inst.dispose();
});

test('the mist masks walking, still gives away a sprint within 2 m, and ramps the room fog in and out', () => {
  const { level, events, fog } = fogLevel();
  let roars = 0;
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'stalkerCatchRoar') roars++;
  });
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'stealth' });
  assert.deepEqual(fog.splice(0), ['volume C01_conservatory 0 0', 'room C01_conservatory null 0 authored'], 'a restore clears the mist at once');

  events.emit('conservatory:mist_toggle', {});
  assert.equal(fog.length, 2);
  assert.match(fog[0]!, /^volume C01_conservatory 1 1\.5$/);
  assert.match(fog[1]!, /^room C01_conservatory 0\.3 1\.5 #/);
  fog.length = 0;

  events.emit('player:footstep', step('grate', 1, 'walk'));
  events.emit('player:footstep', step('grate', 0.8, 'crouch'));
  assert.equal(roars, 0, 'walking and crouching are masked in the mist, even on the walkway');
  events.emit('player:footstep', step('soil', 1.8, 'sprint'));
  assert.equal(roars, 1, 'sprinting within 2 m in the mist is heard');

  // The burst ends: the fog clears over about 3 s.
  for (let i = 0; i < Math.ceil(MIST_DURATION / 0.1) + 1; i++) inst.update?.(0.1, { x: 40, y: 32, z: 0 });
  assert.deepEqual(fog.splice(0), ['volume C01_conservatory 0 3', 'room C01_conservatory null 3 authored']);

  // A level reset mid-burst snaps it clear.
  events.emit('conservatory:mist_toggle', {});
  fog.length = 0;
  events.emit('level:reset', {});
  assert.deepEqual(fog, ['volume C01_conservatory 0 0', 'room C01_conservatory null 0 authored']);
  inst.dispose();
});
