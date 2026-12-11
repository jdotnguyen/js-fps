import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { Materials } from '../../render/materials.ts';
import {
  TANK_BLAST,
  createConservatoryEncounter,
  walkpastRoute,
  WALKPAST,
  type ConservatoryState,
} from './conservatoryEncounter.ts';
import { HUNT } from './conservatory/hunter.ts';
import type { DomeMachine } from './conservatory/steps.ts';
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

const BENCH = { x: 1.06, y: 30.8, z: -35.66 };
/** On the walkway by the south door: far from every loop, and from the tank. */
const AWAY = { x: 30, y: 32, z: -40 };
const AT_TANK = { x: -14.6, y: 30.95, z: -43.8 };
const AT_BREAKER = { x: -12.2, y: 30.95, z: -33.3 };

/** The encounter with everything it says about the stealth recorded, and the player's hand on its machines. */
function stealthRig() {
  const { level, events } = fakeLevel(true);
  const log = { steps: [] as string[], states: [] as ConservatoryState[], checkpoints: [] as string[], barks: [] as string[], caught: 0, unlocked: [] as string[], fires: [] as string[], acts: [] as string[], done: [] as string[], dread: [] as string[], hunted: [] as boolean[] };
  events.on('conservatory:step', (e) => log.steps.push(`${e.step}${e.silent ? ' silent' : ''}`));
  events.on('conservatory:state', (e) => log.states.push(e.state));
  events.on('checkpoint:reached', (e) => log.checkpoints.push(e.id));
  events.on('conservatory:bark', (e) => log.barks.push(e.id));
  events.on('conservatory:caught', () => log.caught++);
  events.on('door:unlock', (e) => log.unlocked.push(e.id));
  events.on('fire:ignite', (e) => log.fires.push(e.id));
  events.on('conservatory:machine', (e) => log.acts.push(`${e.machine} ${e.act}`));
  events.on('conservatory:done', (e) => log.done.push(e.machine));
  events.on('conservatory:dread', (e) => log.dread.push(e.on ? 'on' : e.cut ? 'cut' : 'off'));
  events.on('conservatory:hunted', (e) => log.hunted.push(e.on));
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  const run = (seconds: number, at: { x: number; y: number; z: number }, until?: () => boolean): void => {
    for (let t = 0; t < seconds && !until?.(); t += 0.05) inst.update?.(0.05, at);
  };
  const use = (machine: DomeMachine): void => events.emit('conservatory:use', { machine });
  return { level, events, log, inst, run, use };
}

test('conservatoryEncounter runs breather, climb, walk-past, then the three steps of the stealth to the blast', () => {
  const { events, log, inst, run, use } = stealthRig();
  const cutscenes: boolean[] = [];
  events.on('conservatory:cutscene', (e) => cutscenes.push(e.active));

  // Clearing -> Giles at his bench -> bench talk -> lift climb -> walk-past (the piece lures itself without a sequence)
  // -> stealth
  const sanctuary: string[] = [];
  events.on('conservatory:sanctuary', (e) => sanctuary.push(e.beat));
  events.emit('conservatory:clearing_reached', {});
  assert.deepEqual(sanctuary, ['walk'], 'Giles sets off for his bench');
  run(5, BENCH);
  assert.equal(log.states.at(-1), undefined, 'the sanctuary is still the breather');
  events.emit('conservatory:sanctuary', { beat: 'giles_at_bench' });
  inst.update?.(0.1, BENCH);
  assert.deepEqual(sanctuary, ['walk', 'giles_at_bench', 'bench'], 'Okafor is with him: the talk can start');
  events.emit('conservatory:sanctuary', { beat: 'talked' });
  run(200, BENCH, () => log.states.at(-1) === 'stealth');
  assert.deepEqual(log.states, ['lift_climb', 'reveal_cutscene', 'stealth']);
  assert.deepEqual(cutscenes.slice(-2), [true, false]);
  assert.deepEqual(log.steps, ['lights'], 'the stealth starts with the grow lights to cut');
  assert.deepEqual(log.checkpoints, ['cp_conservatory_stealth']);
  assert.equal(log.dread.at(-1), 'on');

  // Out of order: nothing happens.
  use('tank');
  use('breaker');
  use('electrical_box');
  assert.deepEqual(log.steps, ['lights']);
  assert.deepEqual(log.acts, []);

  use('console');
  assert.deepEqual(log.steps, ['lights', 'tank']);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_dark');
  run(3, AWAY);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_dark');
  run(0.1, AT_TANK);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_tank', 'reaching the tank is a checkpoint of its own');

  use('tank');
  assert.deepEqual(log.steps, ['lights', 'tank', 'breaker']);
  // Too early: it trips, and can be thrown again.
  run(1, AT_BREAKER);
  use('breaker');
  assert.deepEqual(log.acts, ['breaker tripped']);
  assert.equal(log.barks.at(-1), 'cons_giles_wait_01');
  assert.equal(log.states.at(-1), 'stealth');
  run(60, AT_BREAKER);
  assert.equal(log.caught, 0, 'the Stalker keeps at the tank');
  assert.deepEqual(log.unlocked, [], 'and nothing blows until he throws it');
  use('breaker');
  assert.equal(log.states.at(-1), 'tank_blast');
  assert.equal(log.dread.at(-1), 'cut', 'the music stops dead before the blast');
  assert.deepEqual(log.unlocked, []);
  run(TANK_BLAST.arc + 0.2, AT_BREAKER);
  assert.equal(log.states.at(-1), 'cleared');
  assert.deepEqual(log.fires, ['cons_tank_fire']);
  assert.deepEqual(log.unlocked, ['D_C01_B01']);
  assert.equal(log.checkpoints.at(-1), 'cp_conservatory_clear');
  assert.deepEqual(log.done, ['breaker']);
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
  const run = (seconds: number, at: { x: number; y: number; z: number }): void => {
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

test('each stealth restore resumes at its step with fresh machines; the breaker step resumes at the tank, its valve shut', () => {
  const { events, log, inst, run, use } = stealthRig();
  const reached: boolean[] = [];
  let resets = 0;
  events.on('conservatory:tank_reached', (e) => reached.push(e.silent === true));
  events.on('conservatory:machines_reset', () => resets++);
  events.emit('conservatory:restore', { state: 'stealth' });
  assert.equal(log.steps.at(-1), 'lights silent', 'no step: the first');
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank' });
  assert.equal(log.steps.at(-1), 'tank silent');
  assert.deepEqual(reached, []);
  use('electrical_box');
  assert.equal(log.acts.at(-1), 'electrical_box used');
  use('electrical_box');
  assert.equal(log.acts.length, 1, 'once per life');
  events.emit('conservatory:restore', { state: 'stealth', step: 'breaker' });
  assert.equal(log.steps.at(-1), 'tank silent');
  assert.deepEqual(reached, [true], 'he is at the tank');
  assert.equal(resets, 3);
  use('electrical_box');
  assert.equal(log.acts.length, 2, 'fresh after a restart');
  run(0.5, AT_TANK);
  assert.deepEqual(log.checkpoints, [], 'a restore reaches no checkpoint');
  use('breaker');
  assert.equal(log.steps.at(-1), 'tank silent', 'the valve is shut: the breaker does nothing');
  assert.equal(log.caught, 0);
  events.emit('conservatory:restore', { state: 'cleared' });
  assert.deepEqual(log.unlocked, ['D_C01_B01']);
  assert.equal(log.dread.at(-1), 'off', 'no music left behind');
  inst.dispose();
});

/** A step on `surface` beside the Stalker, which stands where `conservatory:stalker_at` last put it. */
function hearingRig() {
  const rig = stealthRig();
  let at = { x: 0, y: 0, z: 0 };
  rig.events.on('conservatory:stalker_at', (e) => {
    if (e.active) at = e.at;
  });
  const step = (surface: 'soil' | 'grate', dist: number, gait: 'crouch' | 'walk' | 'sprint' = 'walk'): void => {
    rig.run(0.15, AWAY);
    rig.events.emit('player:footstep', { surface, x: at.x + dist, y: at.y - 1.5, z: at.z, sprint: gait === 'sprint', ...(gait === 'crouch' ? { crouch: true } : {}) });
  };
  return { ...rig, step, at: () => at };
}

test('stealth hearing runs on player:footstep: the walkway carries where the soil does not, one noise warns, a second charges', () => {
  const { events, log, inst, step, run } = hearingRig();
  const sounds: string[] = [];
  events.on('conservatory:sound', (e) => sounds.push(e.sound));
  events.emit('conservatory:restore', { state: 'stealth' });
  step('soil', 4);
  assert.ok(!sounds.includes('stalkerLowGrowl'), 'a soil step 4 m away is not heard');
  step('grate', 4);
  assert.ok(sounds.includes('stalkerLowGrowl'), 'the same step on the walkway is heard: it warns');
  run(0.1, AWAY);
  assert.equal(log.hunted.at(-1), true, 'and the hunting music comes in');
  assert.ok(!sounds.includes('stalkerAlertShriek'));
  run(HUNT.warnGrace + 0.2, AWAY);
  step('grate', 4);
  assert.ok(sounds.includes('stalkerAlertShriek'), 'a second noise: it charges');
  inst.dispose();
});

test('the difficulty scales its hearing, and a burst irrigation valve halves it', () => {
  const growls = (scale: number, burst: boolean, dist: number): number => {
    const { events, inst, step, use } = hearingRig();
    let n = 0;
    events.on('conservatory:sound', (e) => {
      if (e.sound === 'stalkerLowGrowl') n++;
    });
    events.on('conservatory:step', () => events.emit('conservatory:hearing', { scale }));
    events.emit('conservatory:restore', { state: 'stealth', step: 'tank' });
    if (burst) use('irrigation_valve');
    n = 0; // what it does about the footstep, not the burst
    step('grate', dist);
    inst.dispose();
    return n;
  };
  assert.equal(growls(1, false, 7), 1);
  assert.equal(growls(0.6, false, 7), 0, 'Story');
  assert.equal(growls(1, true, 7), 0, 'under the roar of the water');
  assert.equal(growls(1, true, 3), 1, 'but not right beside it');
});

test('contact with the Stalker kills in one hit, and it takes no more after that', () => {
  const { events, log, inst, at, run } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth' });
  run(0.2, AWAY);
  const beside = { x: at().x + 0.8, y: at().y - 1.5, z: at().z };
  run(1, beside);
  assert.equal(log.caught, 1);
  assert.equal(log.dread.at(-1), 'off', 'death stops the music');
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
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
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

/** Giles's hiding places, as the room's anchors have them. */
const HIDES: Record<string, { x: number; y: number; z: number }> = {
  giles_hide_lights: { x: 19, y: 30.8, z: -47 },
  giles_hide_lights_alt: { x: 19, y: 30.8, z: -36 },
  giles_hide_tank: { x: -10, y: 30.8, z: -47 },
  giles_hide_tank_alt: { x: -10, y: 30.8, z: -52 },
  giles_hide_breaker: { x: -11, y: 30.8, z: -31 },
  giles_hide_breaker_alt: { x: -8, y: 30.8, z: -30 },
};

test('Giles hides through the stealth: on at its start, one place per step, off on clear, reset and restore', () => {
  const { level, events, log, inst, run, use } = stealthRig();
  const shadow: boolean[] = [];
  const moves: Array<{ to: { x: number; z: number }; instant?: boolean }> = [];
  let waves = 0;
  events.on('conservatory:shadow', (e) => shadow.push(e.active));
  events.on('conservatory:shadow_move', (e) => moves.push(e));
  events.on('conservatory:shadow_wave', () => waves++);
  // The level registers its anchors after it attaches its set pieces: the encounter reads them on first use.
  level.anchor = (id) => (HIDES[id] ? { pos: new THREE.Vector3(HIDES[id]!.x, HIDES[id]!.y, HIDES[id]!.z), yaw: 0 } : null);
  let giles = { x: 0, y: 0, z: 0 };
  inst.setActors?.({ feet: (id) => (id === 'giles' ? giles : null) });

  events.emit('conservatory:restore', { state: 'stealth' });
  assert.deepEqual(shadow, [true], 'a restore to stealth (a jump, a death) enters shadow mode');
  assert.deepEqual(log.barks, [], 'and repeats no line');
  run(0.05, AWAY);
  assert.equal(moves.length, 1);
  assert.equal(moves[0]!.instant, true, 'out of the room (where the level built him): placed');
  assert.deepEqual({ x: moves[0]!.to.x, z: moves[0]!.to.z }, { x: 19, z: -47 });
  giles = { ...HIDES['giles_hide_lights']! };
  run(5, AWAY);
  assert.equal(moves.length, 1, 'he stays put');
  use('console');
  run(0.2, AWAY);
  assert.equal(moves.length, 2);
  assert.deepEqual([moves[1]!.to.x, moves[1]!.to.z, moves[1]!.instant], [-10, -47, undefined], 'a new step: he walks to its place');
  giles = { ...HIDES['giles_hide_tank']! };
  run(0.1, AT_TANK);
  use('tank');
  run(0.2, AWAY);
  // Either of the breaker's places: the Stalker may be standing by the first.
  const spot = [HIDES['giles_hide_breaker']!, HIDES['giles_hide_breaker_alt']!].find((p) => p.x === moves.at(-1)!.to.x);
  assert.ok(spot);
  assert.equal(waves, 0);
  giles = { ...spot };
  run(1, AWAY);
  assert.ok(waves >= 1, 'at the breaker he waves Okafor in');
  assert.equal(log.caught, 0);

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

test('the Stalker never hears or catches Giles', () => {
  const { events, log, inst, at, run } = hearingRig();
  events.emit('conservatory:restore', { state: 'stealth' });
  inst.setActors?.({ feet: () => ({ x: at().x + 0.3, y: at().y - 1.5, z: at().z }) });
  run(20, AWAY);
  assert.equal(log.caught, 0);
  assert.deepEqual(log.hunted, []);
  inst.dispose();
});

// Playtest bug 2: `gone` came 0.02 s after `lure` when the nav found no way past (the route came back empty), so the
// Stalker never walked past and stealth began with it still where it paused. `gone` must wait for the walk itself.
test('the walk-past says gone only after the Stalker has walked past, even when the nav finds no way', async () => {
  const { level, events } = fakeLevel(true);
  // A nav that never has a route and never a clear line: the worst case for the walk-past's planning.
  level.navGraph = () => ({ findPath: () => null, direct: () => false }) as never;
  const beats: Array<{ beat: string; t: number; x: number; z: number }> = [];
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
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
  const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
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
    const stalker = { root: new THREE.Group(), rig: { setPose() {}, resetSprings() {}, update() {}, clearLayers() {} }, dispose() {} };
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

test("the breaker's lines are dropped once they no longer fit", () => {
  const { events, inst, run, use } = stealthRig();
  const valid = new Map<string, (() => boolean) | undefined>();
  events.on('conservatory:bark', (b) => valid.set(b.id, b.valid));
  events.emit('conservatory:restore', { state: 'stealth', step: 'tank', tankReached: true });
  use('tank');
  assert.equal(valid.get('cons_okafor_02')?.(), true, 'said while the Stalker is on its way');
  run(60, AT_BREAKER);
  assert.equal(valid.get('cons_okafor_02')?.(), false, 'it is at the tank');
  assert.equal(valid.get('cons_giles_breaker')?.(), true);
  use('breaker');
  run(2, AT_BREAKER);
  assert.equal(valid.get('cons_giles_breaker')?.(), false, 'too late after the blast');
  inst.dispose();
});
