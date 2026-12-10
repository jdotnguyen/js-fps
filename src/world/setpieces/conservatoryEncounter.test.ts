import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import {
  MIST_DURATION,
  PRESSURIZE_DURATION,
  TANK_LURE_DURATION,
  createConservatoryEncounter,
  walkpastRoute,
  WALKPAST,
  type ConservatoryState,
} from './conservatoryEncounter.ts';
import { LIFT_CLIMB, liftClimbCues, liftClimbLength, liftClimbProblems } from './conservatory/liftClimb.ts';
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

test('conservatoryEncounter runs breather, climb, walk-past, 15s mist masking, pressurization, and O2 tank blast unlock', () => {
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

  // Clearing -> Giles at his bench -> bench talk -> lift climb -> walk-past (the piece lures itself without a sequence)
  // -> stealth
  const bench = { x: 1.06, y: 30.8, z: -35.66 };
  const sanctuary: string[] = [];
  events.on('conservatory:sanctuary', (e) => sanctuary.push(e.beat));
  events.emit('conservatory:clearing_reached', {});
  assert.deepEqual(sanctuary, ['walk'], 'Giles sets off for his bench');
  for (let i = 0; i < 50; i++) inst.update?.(0.1, bench);
  assert.equal(states.at(-1), undefined, 'the sanctuary is still the breather');
  events.emit('conservatory:sanctuary', { beat: 'giles_at_bench' });
  inst.update?.(0.1, bench);
  assert.deepEqual(sanctuary, ['walk', 'giles_at_bench', 'bench'], 'Okafor is with him: the talk can start');
  events.emit('conservatory:sanctuary', { beat: 'talked' });
  for (let i = 0; i < 2000 && states.at(-1) !== 'stealth'; i++) inst.update?.(0.1, bench);
  assert.deepEqual(states, ['lift_climb', 'reveal_cutscene', 'stealth']);
  assert.deepEqual(cutscenes.slice(-2), [true, false]);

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
  for (let i = 0; i < 100; i++) inst.update?.(0.1, { x: 22.6, y: 30.8, z: -43.8 });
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
const STALKER = { x: -11, y: 30.8, z: -36 };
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

// ------------------------------------------------------------------ the lift climb (ep03-conservatory-overhaul D8)

test('the lift climb keeps its rules: nine decks, gaps that never grow, the hail between decks 3 and 5, doors after Deck 9', () => {
  assert.deepEqual(liftClimbProblems(LIFT_CLIMB), []);
  const gaps = LIFT_CLIMB.decks.slice(1).map((t, i) => t - LIFT_CLIMB.decks[i]!);
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i]! <= gaps[i - 1]!, `gap ${i + 1} (${gaps[i]} s) is not longer than gap ${i} (${gaps[i - 1]} s)`);
  const cues = liftClimbCues();
  const deck9 = cues.findIndex((c) => c.kind === 'deck' && c.deck === 9);
  assert.ok(cues.findIndex((c) => c.kind === 'pry') > deck9 && cues.findIndex((c) => c.kind === 'open') > deck9);
  // The checker catches a climb that slows down, and a hail that runs into Deck 5.
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, decks: [0, 2, 6, 8, 10, 12, 14, 16, 18] }).join(), /longer than/);
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, lines: [{ at: LIFT_CLIMB.decks[3]!, line: 'cons_giles_hail_01', length: 30 }] }).join(), /between decks 3 and 5/);
});

test('the climb lights decks 1-9 in order with a bang from the shaft each, plays the static from the radio, and forces the doors only after Deck 9', () => {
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
  for (let i = 0; i < Math.ceil((liftClimbLength() + 0.2) / 0.05); i++) inst.update?.(0.05, { x: 1, y: 30.8, z: -35.7 });

  assert.deepEqual(log.filter((l) => l.startsWith('deck')), ['deck 1', 'deck 2', 'deck 3', 'deck 4', 'deck 5', 'deck 6', 'deck 7', 'deck 8', 'deck 9']);
  assert.deepEqual(bangs, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(log.indexOf('music false'), log.indexOf('deck 1') - 1, 'the calm music fades at the first bang');
  const hail = log.indexOf('say cons_giles_hail_01');
  assert.ok(hail > log.indexOf('deck 3') && log.indexOf('say cons_giles_hail_02') < log.indexOf('deck 5'));
  assert.ok(log.indexOf('static') > hail && log.indexOf('static') < log.indexOf('say cons_giles_hail_02'));
  assert.deepEqual(log.filter((l) => l.startsWith('doors')), ['doors open after deck 9']);
  assert.ok(log.indexOf('beat start') > log.indexOf('doors open after deck 9'), 'the walk-past starts once the doors have given');
  inst.dispose();
});

test('the walk-past pauses beside the player, turns to the static from the radio, goes past and hands off into stealth', async () => {
  const { level, events } = fakeLevel(true);
  const beats: string[] = [];
  const states: string[] = [];
  const barks: string[] = [];
  events.on('conservatory:walkpast_beat', (e) => beats.push(e.beat));
  events.on('conservatory:state', (e) => states.push(e.state));
  events.on('conservatory:bark', (e) => barks.push(e.id));
  let caught = 0;
  events.on('conservatory:caught', () => caught++);
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
  const player = { x: 1, y: 30.8, z: -35.7 };
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0)); // the model loads
  let pausedAt: number | null = null;
  for (let i = 0; i < 600 && !beats.includes('lure'); i++) {
    inst.update?.(0.05, player);
    if (beats.at(-1) === 'pause' && pausedAt === null) pausedAt = Math.hypot(stalker.root.position.x - player.x, stalker.root.position.z - player.z);
  }
  assert.deepEqual(beats, ['start', 'pause', 'lure']);
  assert.ok(pausedAt !== null && pausedAt > 1.5 && pausedAt < 3.5, `it pauses close to the player (${pausedAt} m)`);
  assert.equal(states.at(-1), 'reveal_cutscene');

  // The sequence's static sounds from Giles's radio, behind the player: it goes past toward it.
  events.emit('conservatory:radio_heard', { x: 2.5, y: 31.6, z: -38 });
  let closest = Infinity;
  for (let i = 0; i < 600 && states.at(-1) !== 'stealth'; i++) {
    inst.update?.(0.05, player);
    closest = Math.min(closest, Math.hypot(stalker.root.position.x - player.x, stalker.root.position.z - player.z));
  }
  assert.deepEqual(beats, ['start', 'pause', 'lure', 'gone', 'done']);
  assert.equal(states.at(-1), 'stealth');
  assert.ok(closest > 1.45, `it never touches the player on the way past (${closest} m)`);
  assert.equal(caught, 0);
  assert.deepEqual(barks.slice(-2), ['cons_giles_02', 'cons_giles_whisper_split'], 'Giles whispers, then splits off');
  inst.dispose();
});

test('a reset or a checkpoint restore during the walk-past releases the cutscene and returns the encounter to that state', () => {
  const { level, events } = fakeLevel(true);
  const cutscenes: boolean[] = [];
  const states: string[] = [];
  events.on('conservatory:cutscene', (e) => cutscenes.push(e.active));
  events.on('conservatory:state', (e) => states.push(e.state));
  const inst = createConservatoryEncounter({ loadModel: async () => null, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
  const run = () => {
    events.emit('conservatory:restore', { state: 'lift_climb' });
    for (let i = 0; i < 200 && states.at(-1) !== 'reveal_cutscene'; i++) inst.update?.(0.05, { x: 1, y: 30.8, z: -35.7 });
    assert.equal(states.at(-1), 'reveal_cutscene');
    assert.equal(cutscenes.at(-1), true);
  };
  run();
  events.emit('level:reset', {});
  assert.equal(cutscenes.at(-1), false, 'a reset releases the cutscene');
  for (let i = 0; i < 100; i++) inst.update?.(0.1, { x: 1, y: 30.8, z: -35.7 });
  assert.notEqual(states.at(-1), 'stealth', 'nothing of the walk-past runs on after a reset');

  run();
  events.emit('conservatory:restore', { state: 'breather' });
  assert.equal(cutscenes.at(-1), false, 'a checkpoint restore releases the cutscene');
  assert.equal(states.at(-1), 'breather');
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

// ------------------------------------------------------------------ Giles's shadow mode (ep03-conservatory-overhaul D10)

test('Giles shadows the Stalker in stealth: on at its start, spots in the 8-14 m band, off on clear, reset and restore', async () => {
  const { level, events } = fakeLevel(true);
  // Cover spots in a ring round the forest (as the room's `cover_NN` anchors are).
  const covers = Array.from({ length: 16 }, (_, i) => ({ x: 4 + Math.cos((i / 16) * Math.PI * 2) * 14, y: 30.8, z: -40 + Math.sin((i / 16) * Math.PI * 2) * 14 }));
  const shadow: boolean[] = [];
  const moves: Array<{ to: { x: number; z: number }; watch: { x: number; z: number } }> = [];
  const barks: string[] = [];
  let caught = 0;
  let roars = 0;
  events.on('conservatory:shadow', (e) => shadow.push(e.active));
  events.on('conservatory:shadow_move', (e) => moves.push(e));
  events.on('conservatory:bark', (e) => barks.push(e.id));
  events.on('conservatory:caught', () => caught++);
  events.on('conservatory:sound', (e) => {
    if (e.sound === 'stalkerCatchRoar') roars++;
  });
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never }).attach(level)!;
  // The level registers its anchors after it attaches its set pieces: the encounter reads them on first use.
  level.anchor = (id) => {
    const m = /^cover_(\d\d)$/.exec(id);
    const c = m ? covers[Number(m[1]) - 1] : undefined;
    return c ? { pos: new THREE.Vector3(c.x, c.y, c.z), yaw: 0 } : null;
  };
  let giles = { x: 1.9, y: 30.8, z: -35.5 };
  inst.setActors?.({ feet: (id) => (id === 'giles' ? giles : null) });

  events.emit('conservatory:restore', { state: 'stealth' });
  await new Promise((r) => setTimeout(r, 0)); // the model loads
  assert.deepEqual(shadow, [true], 'a restore to stealth (the conservatory_stealth jump) enters shadow mode');
  assert.equal(barks.at(-1), 'cons_giles_whisper_split', 'and he says he is splitting off');

  // The Stalker patrols; he walks to each spot he is sent to (here: arrives at once).
  const far = { x: 30, y: 32, z: -40 };
  for (let i = 0; i < 600; i++) {
    inst.update?.(0.1, far);
    const m = moves.at(-1);
    if (m) giles = { x: m.to.x, y: 30.8, z: m.to.z };
  }
  assert.ok(moves.length >= 2, `he moves as the Stalker does (${moves.length} moves)`);
  for (const m of moves) {
    const d = Math.hypot(m.to.x - m.watch.x, m.to.z - m.watch.z);
    assert.ok(d >= 8 && d <= 14, `each spot is in the band from the Stalker (${d.toFixed(1)} m)`);
  }

  // Under its nose: the Stalker never hears or catches him (it listens to the player's steps, and catches the player).
  const before = { moves: moves.length };
  for (let i = 0; i < 100; i++) {
    // Wherever the Stalker is now, put Giles on it.
    giles = { x: stalker.root.position.x + 0.3, y: 30.8, z: stalker.root.position.z };
    inst.update?.(0.05, far);
  }
  assert.equal(caught, 0, 'Giles is never caught');
  assert.equal(roars, 0, 'and never alerts it');
  assert.ok(moves.length > before.moves, 'he gets clear again');

  events.emit('conservatory:restore', { state: 'cleared' });
  assert.equal(shadow.at(-1), false, 'the blast restore (cleared) ends it');
  events.emit('conservatory:restore', { state: 'stealth' });
  assert.equal(shadow.at(-1), true);
  events.emit('level:reset', {});
  assert.equal(shadow.at(-1), false, 'a reset ends it');
  events.emit('conservatory:restore', { state: 'stealth' });
  events.emit('conservatory:restore', { state: 'breather' });
  assert.deepEqual(shadow.slice(-2), [true, false], 'a restore to an earlier state ends it');
  inst.dispose();
});

test('the tank blast ends shadow mode', () => {
  const { level, events } = fakeLevel(true);
  const shadow: boolean[] = [];
  events.on('conservatory:shadow', (e) => shadow.push(e.active));
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'stealth', pressurized: true });
  events.emit('conservatory:ignite_tank', {});
  for (let i = 0; i < Math.ceil((TANK_LURE_DURATION + 0.5) / 0.1); i++) inst.update?.(0.1, { x: 30, y: 32, z: -40 });
  assert.deepEqual(shadow, [true, false]);
  inst.dispose();
});

test('a restore that left Giles out of the dome puts him on his first spot at once; in it he walks', () => {
  const { level, events } = fakeLevel(true);
  level.anchor = (id) => (id === 'cover_01' ? { pos: new THREE.Vector3(1, 30.8, -40), yaw: 0 } : id === 'cover_02' ? { pos: new THREE.Vector3(-1, 30.8, -30), yaw: 0 } : null);
  const moves: Array<{ instant?: boolean }> = [];
  events.on('conservatory:shadow_move', (e) => moves.push(e));
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  let giles = { x: 0, y: 0, z: 0 };
  inst.setActors?.({ feet: () => giles });
  events.emit('conservatory:restore', { state: 'stealth' });
  inst.update?.(0.1, { x: 1.06, y: 30.8, z: -35.66 });
  assert.equal(moves.length, 1);
  assert.equal(moves[0]!.instant, true, 'out of the room (where the level built him): placed');
  events.emit('conservatory:restore', { state: 'stealth' });
  giles = { x: 2, y: 30.8, z: -36 };
  inst.update?.(0.1, { x: 1.06, y: 30.8, z: -35.66 });
  assert.equal(moves.length, 2);
  assert.equal(moves[1]!.instant, undefined, 'in the dome: he walks');
  inst.dispose();
});

// Playtest bug 2: `gone` came 0.02 s after `lure` when the nav found no way past (the route came back empty), so the
// Stalker never walked past and stealth began with it still where it paused. `gone` must wait for the walk itself.
test('the walk-past says gone only after the Stalker has walked past, even when the nav finds no way', async () => {
  const { level, events } = fakeLevel(true);
  // A nav that never has a route and never a clear line: the worst case for the walk-past's planning.
  level.navGraph = () => ({ findPath: () => null, direct: () => false }) as never;
  const beats: Array<{ beat: string; t: number; x: number; z: number }> = [];
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
  let t = 0;
  events.on('conservatory:walkpast_beat', (e) => beats.push({ beat: e.beat, t, x: stalker.root.position.x, z: stalker.root.position.z }));
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
  const player = { x: 1.06, y: 30.8, z: -35.66 };
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 2000 && !beats.some((b) => b.beat === 'lure'); i++, t += 0.05) inst.update?.(0.05, player);
  events.emit('conservatory:radio_heard', { x: 1.94, y: 31.6, z: -35.46 });
  const lure = { t, x: stalker.root.position.x, z: stalker.root.position.z };
  for (let i = 0; i < 2000 && !beats.some((b) => b.beat === 'gone'); i++, t += 0.05) inst.update?.(0.05, player);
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
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
  let pausedAt: { x: number; z: number } | null = null;
  events.on('conservatory:walkpast_beat', (e) => {
    if (e.beat === 'pause') pausedAt = { x: stalker.root.position.x, z: stalker.root.position.z };
  });
  const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
  const player = { x: 1.06, y: 30.8, z: -35.66 };
  events.emit('conservatory:restore', { state: 'lift_climb' });
  await new Promise((r) => setTimeout(r, 0));
  for (let i = 0; i < 2000 && !pausedAt; i++) inst.update?.(0.05, player);
  assert.ok(pausedAt, 'it pauses');
  const p = pausedAt as { x: number; z: number };
  assert.ok(Math.hypot(p.x - pause.x, p.z - pause.z) < 0.2, 'at cons_walkpast_pause');
  const d = Math.hypot(p.x - player.x, p.z - player.z);
  assert.ok(d >= 2 && d <= 3.2, `close to Okafor (${d.toFixed(2)} m)`);
  inst.dispose();
});

// Final-check bug: with Giles on Okafor's west side the Stalker went by on the west while the view turned east, up to 178
// degrees off it. The shot must follow it whichever side the radio sends it past.
test('the walk-past shot stays on the Stalker from the static to gone, whichever side it passes, and lets go on gone, a reset and a restore', async () => {
  const player = { x: 1.06, y: 30.8, z: -35.2 };
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  const sides: number[] = [];
  for (const radioX of [player.x - 0.4, player.x + 0.9]) {
    const { level, events } = fakeLevel(true);
    const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {} }, dispose() {} };
    const beats: string[] = [];
    let shot: { target: { x: number; z: number }; ease: number } | null = null;
    events.on('conservatory:walkpast_beat', (e) => {
      beats.push(e.beat);
      if (e.beat === 'gone') assert.equal(shot, null, 'the shot lets go before the sequence turns to Giles');
    });
    events.on('conservatory:walkpast_frame', (f) => (shot = f.active ? f : null));
    const inst = createConservatoryEncounter({ loadModel: async () => stalker as never, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
    const to = (p: { x: number; z: number }): number => Math.atan2(p.x - player.x, p.z - player.z);
    const toLure = async (): Promise<void> => {
      beats.length = 0;
      events.emit('conservatory:restore', { state: 'lift_climb' });
      await new Promise((r) => setTimeout(r, 0));
      for (let i = 0; i < 4000 && !beats.includes('lure'); i++) inst.update?.(1 / 60, player);
      assert.ok(shot, 'the shot is on it from the pause');
      events.emit('conservatory:radio_heard', { x: radioX, y: 31.5, z: player.z });
    };
    await toLure();
    // The player's own easing onto a framed target (`Player.lookFramed`), with reduced motion's slower turn.
    let yaw = to(stalker.root.position);
    let turned = 0;
    for (let i = 0; i < 4000 && !beats.includes('gone'); i++) {
      inst.update?.(1 / 60, player);
      const s = shot as { target: { x: number; z: number }; ease: number } | null;
      if (!s) break;
      assert.ok(Math.hypot(s.target.x - stalker.root.position.x, s.target.z - stalker.root.position.z) < 0.01, 'the target is where the Stalker is');
      const turn = wrap(to(s.target) - yaw) * (1 - Math.exp(-5 / 60 / (s.ease * 1.6)));
      yaw += turn;
      turned += turn;
      const off = Math.abs(wrap(to(stalker.root.position) - yaw)) * (180 / Math.PI);
      assert.ok(off <= 35, `${off.toFixed(0)} degrees off the view axis`);
    }
    assert.ok(beats.includes('gone'));
    sides.push(Math.sign(turned));

    // Cut short mid-pass: the camera is let go.
    await toLure();
    for (let i = 0; i < 30; i++) inst.update?.(1 / 60, player);
    assert.ok(shot);
    events.emit('level:reset', {});
    assert.equal(shot, null, 'a reset lets go');
    await toLure();
    events.emit('conservatory:restore', { state: 'breather' });
    assert.equal(shot, null, 'a restore lets go');
    inst.dispose();
  }
  assert.notEqual(sides[0], sides[1], 'both sides were passed');
});

test("Okafor's purge line is dropped once the tank has blown", () => {
  const { level, events } = fakeLevel(true);
  let valid: (() => boolean) | undefined;
  events.on('conservatory:bark', (b) => {
    if (b.id === 'cons_okafor_02') valid = b.valid;
  });
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  events.emit('conservatory:restore', { state: 'stealth', pressurized: true });
  events.emit('conservatory:ignite_tank', {});
  assert.equal(valid?.(), true, 'said while the tank purges');
  for (let i = 0; i < Math.ceil((TANK_LURE_DURATION + 0.5) / 0.1); i++) inst.update?.(0.1, { x: 4, y: 32, z: -34 });
  assert.equal(valid?.(), false, 'too late after the blast');
  inst.dispose();
});
