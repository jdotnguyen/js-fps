import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { memoryStore } from '../core/storage.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import episodeJson from '../data/episodes/ep03/episode.json' with { type: 'json' };
import opening from '../data/episodes/ep03/sequences/stairwell_opening.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import { episodeValidator } from '../data/types/episode.ts';
import type { LevelData } from '../data/types/level.ts';
import { Game, type GameDeps } from '../game/game.ts';
import { SaveStore } from '../game/save.ts';
import type { Materials } from '../render/materials.ts';
import { createGameHost, type GameHostDeps } from '../script/gameHost.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import { resumeChoice } from '../ui/menus/episodeScreens.ts';
import { createConservatoryEncounter, type ConservatoryState } from '../world/setpieces/conservatoryEncounter.ts';
import { conservatoryRestoreForCheckpoint } from './episodes/ep03/conservatoryWiring.ts';
import { StairwellDesk } from './stairwellDesk.ts';
import { wireStairwellObjectives } from './episodes/ep03/stairwellWiring.ts';
import { createStairwellChase, type StairwellChaseState } from '../world/setpieces/stairwellChase.ts';
import type { RelayRestorePayload } from '../world/setpieces/relayClimax.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import {
  STAIRWELL_LEVEL_CHECKPOINTS,
  relayRestoreForCheckpoint,
  signalsRestoreForCheckpoint,
  stairwellJumpCheckpoint,
  stairwellRestoreForCheckpoint,
  triggersAheadOf,
  wireStairwellCheckpoints,
} from './episodes/ep03/stairwellCheckpoints.ts';

// ep03-conservatory-overhaul, integration playtest bug 1: the stairwell level's checkpoints save when reached, and a death
// restarts at the last one with the set pieces as it had them.

const LEVEL = readLevel('stairwell') as LevelData;
const EYE = 1.7;

/** The authored checkpoint as the game's world gives it (`Level.checkpointSpot`). */
function spotOf(id: string): { position: THREE.Vector3; yaw: number } | null {
  const cp = LEVEL.checkpoints.find((c) => c.id === id);
  return cp ? { position: new THREE.Vector3(cp.pos[0], cp.pos[1] + EYE, cp.pos[2]), yaw: THREE.MathUtils.degToRad(cp.yaw) } : null;
}

/** A Game on the stairwell level, the checkpoint wiring, and the real stairwell chase and Conservatory encounter. */
function setup(anchor?: SetPieceLevel['anchor']) {
  const events = new EventBus();
  const saves = new SaveStore(memoryStore());
  const timers = new SceneTimers();
  const noop = (): void => {};
  const feet = new THREE.Vector3(...LEVEL.playerStart.pos);
  const player = {
    alive: true,
    yaw: 0,
    pitch: 0,
    vitals: { hp: 100, checkpoint: noop },
    reset: noop,
    placeAtEye(p: THREE.Vector3) {
      feet.set(p.x, p.y - EYE, p.z);
    },
    standingEye: (v: THREE.Vector3) => v.set(feet.x, feet.y + EYE, feet.z),
  };
  const mixer = { setMasterVolume: noop, setBusVolume: noop, discardHeld: noop };
  const rearmed: string[] = [];
  const deps = {
    events,
    settings: { get: () => ({ masterVolume: 1 }) },
    saves,
    difficulties: { standard: { label: 'Standard', checkpointHeal: 60 } },
    input: { requestLock: noop, consumeLook: noop },
    camera: new THREE.PerspectiveCamera(),
    player,
    interactions: {},
    freeCam: {},
    flashlight: { on: false },
    world: {
      id: 'stairwell',
      checkpoints: [],
      spawn: { position: new THREE.Vector3(feet.x, feet.y + EYE, feet.z), yaw: 0 },
      resetToData: noop,
      checkpointSpot: spotOf,
    },
    audio: mixer,
    menuAudio: mixer,
    toasts: { show: noop },
    hud: { setFade: noop, hide: noop },
    cutscene: { cancel: noop, playIntro: noop, update: noop, render: noop, paused: noop },
    inventory: { restore: noop, clear: noop, list: () => [] },
    timers,
  } as unknown as GameDeps;
  const game = new Game(deps);
  const offWiring = wireStairwellCheckpoints({
    flags: () => game.flags,
    events,
    rearmTrigger: (id) => void rearmed.push(id),
    placeAtCheckpoint: (id) => player.placeAtEye(spotOf(id)!.position),
  });
  const offObjectives = wireStairwellObjectives(events, () => game.flags);

  const groups = new Map([['S01', new THREE.Group()], ['C01_conservatory', new THREE.Group()]]);
  const level: SetPieceLevel = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id) => groups.get(id) ?? null, setLight: () => true, ...(anchor ? { anchor } : {}) };
  const chase = createStairwellChase({ loadModel: async () => null }).attach(level)!;
  const encounter = createConservatoryEncounter().attach(level)!;
  const chaseStates: StairwellChaseState[] = [];
  const consStates: ConservatoryState[] = [];
  const relayRestores: RelayRestorePayload[] = [];
  events.on('stairwell:state', (e) => chaseStates.push(e.state));
  events.on('conservatory:state', (e) => consStates.push(e.state));
  events.on('relay:restore', (e) => relayRestores.push(e));
  game.newGame(0, 'standard', 'ep03');

  const at = (id: string): void => {
    const s = spotOf(id)!;
    feet.set(s.position.x, s.position.y - EYE, s.position.z);
  };
  const dispose = (): void => {
    offWiring();
    offObjectives();
    chase.dispose();
    encounter.dispose();
  };
  return { game, events, saves, feet, player, rearmed, chase, encounter, chaseStates, consStates, relayRestores, at, dispose };
}

const near = (a: THREE.Vector3, b: THREE.Vector3): boolean => a.distanceTo(b) < 1e-6;

test('the first live inspection replaces the bridge save and never replays the card on restart', (t) => {
  const h = setup();
  t.after(h.dispose);
  const episode = episodeValidator('ep03', new Set([episodeJson.level, LEVEL.id]))(episodeJson, 'ep03/episode.json');
  const end = { ...h.game.snapshot('auto'), episode: 'ep02', level: 'research_wing', next: episode.id, flags: { slice_done: true } };
  h.saves.write(end);
  assert.equal(resumeChoice(end, [episode]).kind, 'continue');
  let cards = 0;
  const host = createGameHost({
    game: h.game, events: h.events, saves: h.saves,
    titleCard: { show: () => cards++, hide: () => {} },
    episodeCard: { card: () => episode.card, ready: () => true },
  } as unknown as GameHostDeps);
  const seq = new SequenceManager(host, validateSequences({ 'stairwell_opening.json': opening }));
  t.after(() => seq.dispose());
  const bridge = { ...end, next: null, episode: episode.id, level: episode.level! };
  h.saves.write(bridge);
  h.game.startNextLevel(bridge);
  assert.equal(h.saves.read(end.slot, 'auto').data!.level, bridge.level);
  h.chase.update?.(1 / 60, h.feet);
  const initial = h.saves.read(end.slot, 'auto').data!;
  assert.equal(initial.episode, episode.id);
  assert.equal(initial.level, LEVEL.id);
  assert.ok(episode.additionalLevels?.some(v => v.level === initial.level));
  assert.equal(initial.next, null);
  assert.equal(initial.checkpoint, 'cp_stairwell_start');
  assert.equal(initial.flags.slice_done, undefined);
  seq.update(10);
  assert.equal(cards, 1);
  h.game.restartFromCheckpoint();
  seq.update(10);
  assert.equal(h.game.episode, episode.id);
  assert.equal(h.chaseStates.at(-1), 'inspect');
  assert.equal(h.game.flags['obj:obj_stairwell_desk'], 'active');
  assert.equal(cards, 1);
});

test('every checkpoint, trigger and jump the wiring names is in the stairwell level, and every one-shot trigger is covered', () => {
  const ids = LEVEL.checkpoints.map((c) => c.id);
  assert.deepEqual([...STAIRWELL_LEVEL_CHECKPOINTS], ids, 'story order is the level order');
  const oneShots = LEVEL.rooms.flatMap((r) => r.triggers ?? []).filter((t) => t.once !== false).map((t) => t.id);
  assert.deepEqual(new Set(triggersAheadOf(null)), new Set(oneShots), 'a restart before everything arms every one-shot trigger');
  for (const jump of ['stairwell_secured', 'stairwell_climb', 'stairwell_top', 'conservatory', 'conservatory_lift', 'conservatory_stealth', 'conservatory_dark', 'rootworks', 'rootworks_filter', 'conservatory_tank', 'conservatory_clear', 'signals', 'signals_patient', 'signals_friend', 'signals_breakers', 'skybridge', 'relay_door', 'relay_climax', 'relay_post_flood']) {
    const cp = stairwellJumpCheckpoint(jump);
    assert.ok(cp && ids.includes(cp.id), `${jump} counts a checkpoint of the level`);
  }
  assert.equal(stairwellJumpCheckpoint('r05'), null);
});

test('maps each checkpoint to the chase and relay it restores, and to the triggers still ahead of it', () => {
  assert.deepEqual(stairwellRestoreForCheckpoint(null), { state: 'inspect' });
  assert.deepEqual(stairwellRestoreForCheckpoint('cp_stairwell_start'), { state: 'inspect' });
  assert.deepEqual(stairwellRestoreForCheckpoint('cp_stairwell_secured'), { state: 'secured' });
  assert.deepEqual(stairwellJumpCheckpoint('stairwell_climb'), stairwellJumpCheckpoint('stairwell_secured'));
  assert.ok(triggersAheadOf('cp_stairwell_secured').includes('T_stair_deck9_reached'));
  // A save at the old mid-climb checkpoint restarts the climb (ep03-stairwell-overhaul D3).
  assert.deepEqual(stairwellRestoreForCheckpoint('cp_stairwell_climb'), { state: 'inspect' });
  assert.ok(triggersAheadOf('cp_stairwell_climb').includes('T_stair_deck9_reached'));
  for (const cp of ['cp_stairwell_top', 'cp_conservatory_entry', 'cp_conservatory_clear', 'cp_relay_post_flood']) {
    assert.deepEqual(stairwellRestoreForCheckpoint(cp), { state: 'collapsed' }, cp);
  }
  assert.deepEqual(relayRestoreForCheckpoint('cp_conservatory_clear'), { state: 'skybridge' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_skybridge_entry'), { state: 'skybridge' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_relay_gallery'), { state: 'hale_confrontation' });
  assert.deepEqual(relayRestoreForCheckpoint('cp_relay_post_flood'), { state: 'relay_ready' });
  assert.deepEqual(triggersAheadOf('cp_conservatory_entry'), ['T_cons_entry', 'T_cons_clearing', 'T_skybridge_airlock', 'T_signals_enter', 'T_signals_patient', 'T_skybridge_enter', 'T_relay_enter']);
  // In the stealth the sanctuary is behind him: its triggers stay spent.
  for (const cp of ['cp_conservatory_stealth', 'cp_conservatory_dark', 'cp_conservatory_tank']) {
    assert.deepEqual(triggersAheadOf(cp), ['T_signals_enter', 'T_signals_patient', 'T_skybridge_enter', 'T_relay_enter'], cp);
    assert.deepEqual(stairwellRestoreForCheckpoint(cp), { state: 'collapsed' }, cp);
  }
  assert.deepEqual(triggersAheadOf('cp_skybridge_entry'), ['T_relay_enter']);
  assert.deepEqual(triggersAheadOf('cp_relay_post_flood'), []);
});

test('the Signals wing is sealed until it is reached, at its own step from each of its checkpoints, and powered after', () => {
  const steps = Object.fromEntries(STAIRWELL_LEVEL_CHECKPOINTS.map((id) => [id, signalsRestoreForCheckpoint(id)]));
  assert.deepEqual(signalsRestoreForCheckpoint(null), { step: 'sealed', hale: 'shut' });
  assert.deepEqual(steps['cp_conservatory_entry'], { step: 'sealed', hale: 'shut' });
  assert.deepEqual(steps['cp_skybridge_airlock'], { step: 'sealed', hale: 'shut', way: true });
  assert.deepEqual(
    ['entry', 'patient', 'friend', 'breakers', 'powered'].map((s) => steps[`cp_signals_${s}`]!.step),
    ['calls', 'patient', 'friend', 'breakers', 'powered'],
  );
  assert.deepEqual(steps['cp_skybridge_entry'], { step: 'powered', hale: 'talk' });
  assert.deepEqual(steps['cp_relay_door'], { step: 'powered', hale: 'open' });
  for (const cp of ['cp_relay_gallery', 'cp_relay_post_flood']) assert.deepEqual(steps[cp], { step: 'powered', hale: 'open', crossed: true }, cp);
});

test('no checkpoint after the dome brings the Stalker back (ep03-left-outside D12)', () => {
  const after = STAIRWELL_LEVEL_CHECKPOINTS.slice(STAIRWELL_LEVEL_CHECKPOINTS.indexOf('cp_skybridge_airlock'));
  assert.ok(after.length >= 10);
  for (const cp of after) assert.equal(conservatoryRestoreForCheckpoint(cp).state, 'cleared', cp);
});

test('a set piece checkpoint saves once, at its authored spot, and never for a dead player', () => {
  const h = setup();
  h.feet.set(3, 31, -40); // somewhere in the dome when the tank goes up
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'The Conservatory' });
  assert.equal(h.game.checkpoint, 'cp_skybridge_airlock');
  const saved = h.saves.read(0, 'auto').data!;
  assert.equal(saved.checkpoint, 'cp_skybridge_airlock');
  assert.equal(saved.location, 'The Conservatory');
  assert.ok(near(new THREE.Vector3().fromArray(saved.player.position), spotOf('cp_skybridge_airlock')!.position), 'saved where the level authored it');
  assert.equal(saved.flags['cp:cp_skybridge_airlock'], true);

  const at = saved.savedAt;
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock' });
  assert.equal(h.saves.read(0, 'auto').data!.savedAt, at, 'taken once');

  h.player.alive = false;
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_entry' });
  assert.equal(h.game.checkpoint, 'cp_skybridge_airlock', 'a dead player takes no checkpoint');
  h.dispose();
});

test('the door saves the climb at its foot once, and both title and manual loads restore a quiet, secured lobby', () => {
  const h = setup();
  const saved: string[] = [];
  const alarms: boolean[] = [];
  h.events.on('checkpoint:reached', ({ id }) => saved.push(id));
  h.events.on('stairwell:alarm', ({ on }) => alarms.push(on));
  h.events.emit('stairwell:camera', { channel: 1 });
  for (const action of ['light', 'confirm', 'alert'] as const) h.events.emit('stairwell:action', { action });
  h.events.emit('stairwell:camera', { channel: 2 });
  h.events.emit('stairwell:action', { action: 'impact' });
  h.events.emit('stairwell:action', { action: 'left_latched' });
  assert.deepEqual(saved, [], 'one lock is insufficient');
  h.events.emit('stairwell:action', { action: 'right_latched' });
  h.events.emit('stairwell:action', { action: 'right_latched' });
  assert.deepEqual(saved, ['cp_stairwell_secured']);
  assert.equal(alarms.at(-1), false);
  const auto = h.saves.read(0, 'auto').data!;
  assert.equal(auto.checkpoint, 'cp_stairwell_secured');
  assert.equal(auto.location, stairwellJumpCheckpoint('stairwell_secured')!.label);
  const foot = spotOf('cp_stairwell_secured')!;
  assert.ok(near(new THREE.Vector3(...auto.player.position), foot.position));
  assert.equal(auto.player.yaw, foot.yaw);
  h.feet.set(2.2, 15, -1);
  h.game.manualSave();
  const manual = h.saves.read(0, 'manual').data!;
  for (const save of [auto, manual]) {
    h.events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 3 });
    h.game.showTitle();
    alarms.length = 0;
    h.chaseStates.length = 0;
    h.game.load(save);
    assert.deepEqual(h.chaseStates, ['secured']);
    assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), foot.position));
    assert.equal(h.game.flags['obj:obj_stairwell_climb'], 'active');
    assert.equal(h.game.flags['obj:obj_stairwell_desk'], 'done');
    assert.ok(!alarms.includes(true), 'restoration cannot replay the alarm');
    assert.deepEqual(saved, ['cp_stairwell_secured'], 'restoration cannot save over the original');
  }
  h.dispose();
});

test('a secured or later restore releases desk controls, leaves the feed off and does not award a checkpoint', () => {
  const h = setup();
  let held = 0;
  let feed: string | undefined;
  const desk = new StairwellDesk({
    root: new THREE.Group(),
    events: h.events,
    player: {
      control: { push: () => { held++; return () => { held--; }; } },
      lookAt: () => {},
    },
    playing: () => true,
    feeds: { apply: (_, opts) => { feed = opts.state; } },
  });
  for (const checkpoint of ['cp_stairwell_secured', 'cp_stairwell_top', 'cp_signals_entry']) {
    h.events.emit('stairwell:restore', { state: 'inspect' });
    desk.enter(3);
    assert.equal(held, 1);
    h.events.emit('game:restarted', { checkpoint });
    assert.equal(held, 0);
    assert.equal(feed, 'off');
    assert.equal(desk.available, false);
    assert.equal(h.game.checkpoint, null);
  }
  desk.dispose();
  h.dispose();
});

test('the Flight 8B fall saves cp_stairwell_top and a restart at the top keeps the flight down', () => {
  const h = setup();
  // Restore the active chase; the chase runs to the fall with the player on Deck 9.
  h.events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 1 });
  assert.equal(h.chaseStates.at(-1), 'chase');
  assert.equal(h.game.checkpoint, null, 'a silent restore never saves a checkpoint');
  h.events.emit('stairwell:deck9_reached', {});
  for (let i = 0; i < 900 && h.chaseStates.at(-1) !== 'collapsed'; i++) h.chase.update?.(0.05, { x: 4, y: 32, z: -4.5 });
  assert.equal(h.chaseStates.at(-1), 'collapsed');
  assert.equal(h.game.checkpoint, 'cp_stairwell_top', 'the fall saves the top');

  // Killed on the way to the dome: back on the Deck 9 landing, the flight still down, the dome's triggers armed again.
  h.feet.set(4, 32, -20);
  h.chaseStates.length = 0;
  h.game.restartFromCheckpoint();
  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_stairwell_top')!.position), 'on the Deck 9 landing');
  assert.equal(h.chaseStates.at(-1), 'collapsed');
  assert.equal(h.game.checkpoint, 'cp_stairwell_top');
  assert.ok(h.rearmed.includes('T_cons_entry') && !h.rearmed.includes('T_stair_deck9_reached'));
  h.dispose();
});

test('a death after a chase jump restores the secured foot with the Deck 9 trigger armed', () => {
  const h = setup();
  const caught: number[] = [];
  h.events.on('stairwell:caught', (e) => caught.push(e.at.y));
  h.events.emit('stairwell:restore', { state: 'chase', stalkerDeck: 3 });
  h.events.emit('checkpoint:reached', stairwellJumpCheckpoint('stairwell_climb')!);
  const jump = LEVEL.rooms.flatMap((r) => r.anchors ?? []).find((a) => a.id === 'stair_d4_chase')!;
  h.feet.set(...jump.pos);
  for (let i = 0; i < 400 && !caught.length; i++) h.chase.update?.(0.05, h.feet);
  assert.equal(caught.length, 1, 'standing still on Deck 4, the Stalker reaches him');
  h.chaseStates.length = 0;
  h.game.restartFromCheckpoint();
  assert.equal(h.chaseStates.at(-1), 'secured');
  assert.equal(h.game.checkpoint, 'cp_stairwell_secured');
  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_stairwell_secured')!.position));
  assert.ok(h.rearmed.includes('T_stair_deck9_reached'));
  h.feet.set(...jump.pos);
  for (let i = 0; i < 100 && h.chaseStates.at(-1) === 'secured'; i++) h.chase.update?.(0.05, h.feet);
  assert.equal(h.chaseStates.at(-1), 'chase', 'reaching Deck 4 again breaks the restored locks');
  h.dispose();
});

test('the dome entry saves cp_conservatory_entry; a restart there is the breather at the entry, with its triggers armed again', () => {
  const h = setup();
  h.at('cp_conservatory_entry');
  h.events.emit('conservatory:entered', {});
  assert.equal(h.game.checkpoint, 'cp_conservatory_entry');

  h.feet.set(-6, 30.8, -41);
  h.game.restartFromCheckpoint();

  assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf('cp_conservatory_entry')!.position), 'at the entry, not the level start');
  assert.equal(h.consStates.at(-1), 'breather');
  assert.equal(h.chaseStates.at(-1), 'collapsed', 'the stairwell stays collapsed behind');
  assert.deepEqual(h.relayRestores.at(-1), { state: 'skybridge' });
  assert.ok(h.rearmed.includes('T_cons_entry') && h.rearmed.includes('T_cons_clearing'), 'the breather can run again');
  // Walking back into the entry trigger keeps the same save.
  const at = h.saves.read(0, 'auto').data!.savedAt;
  h.events.emit('conservatory:entered', {});
  assert.equal(h.saves.read(0, 'auto').data!.savedAt, at);
  h.dispose();
});

test('a save at the removed mid-climb checkpoint restarts at the foot of the stairwell, the climb from the start', () => {
  const events = new EventBus();
  const placed: string[] = [];
  const restores: string[] = [];
  const off = wireStairwellCheckpoints({ events, rearmTrigger: () => {}, placeAtCheckpoint: (id) => placed.push(id) });
  events.on('stairwell:restore', (e) => restores.push(e.state));
  events.emit('game:restarted', { checkpoint: 'cp_stairwell_climb' } as never);
  assert.deepEqual(placed, ['cp_stairwell_start']);
  assert.deepEqual(restores, ['inspect']);
  events.emit('game:restarted', { checkpoint: 'cp_stairwell_top' } as never);
  assert.deepEqual(placed, ['cp_stairwell_start', 'cp_stairwell_top'], 'a fall retries on the safe landing');
  off();
});

// ep03-rootworks-to-relay D6: a manual save holds the live position, which the rebuilt route may have turned into a wall.
test('loading a manual save from a remapped beat puts the player at its checkpoint and saves nothing', () => {
  const h = setup();
  for (const cp of ['cp_conservatory_entry', 'cp_conservatory_stealth', 'cp_conservatory_dark', 'cp_rootworks', 'cp_rootworks_filter', 'cp_conservatory_tank', 'cp_conservatory_clear', 'cp_signals_entry', 'cp_signals_breakers', 'cp_signals_powered', 'cp_relay_door', 'cp_relay_gallery', 'cp_relay_post_flood']) {
    h.game.newGame(0, 'standard', 'ep03');
    h.events.emit('checkpoint:reached', { id: cp });
    h.feet.set(99, 1, 99);
    h.game.manualSave();
    const manual = h.saves.read(0, 'manual').data!;
    const auto = h.saves.read(0, 'auto').data!.savedAt;
    h.game.showTitle();
    h.game.load(manual);
    assert.ok(near(h.feet.clone().setY(h.feet.y + EYE), spotOf(stairwellJumpCheckpoint(cp.slice(3))?.id ?? cp)!.position), cp);
    assert.equal(h.saves.read(0, 'auto').data!.savedAt, auto, `${cp}: restoring writes no checkpoint`);
  }
  h.dispose();
});

test('legacy garden flags cannot survive an airlock restore', () => {
  const h = setup();
  h.game.newGame(0, 'standard', 'ep03');
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_tank' });
  Object.assign(h.game.flags, {
    'obj:obj_cons_lights': 'done',
    'obj:opt_cons_box': 'active', 'obj:opt_cons_irrigation': 'done',
    'obj:obj_cons_breaker': 'active', 'obj:obj_cons_valve': 'done', 'obj:obj_sig_wing': 'active',
  });
  const snap = h.game.snapshot('manual');
  h.game.showTitle();
  h.game.load(snap);
  for (const key of ['obj_cons_lights', 'opt_cons_box', 'opt_cons_irrigation', 'obj_cons_breaker']) {
    assert.equal(h.game.flags['obj:' + key], undefined, key);
  }
  assert.notEqual(h.game.flags['obj:obj_cons_valve'], 'done');
  h.dispose();
});

test('a manual save during the old blackout resets the transfer and drops the three-breaker trail', () => {
  const h = setup();
  h.game.newGame(0, 'standard', 'ep03');
  h.events.emit('checkpoint:reached', { id: 'cp_signals_breakers' });
  Object.assign(h.game.flags, {
    'obj:obj_sig_breaker_hall': 'done', 'obj:obj_sig_breaker_exchange': 'active',
    'obj:obj_sig_breaker_office': 'done', 'obj:obj_sig_dark_cross': 'active',
  });
  const snap = h.game.snapshot('manual');
  h.game.showTitle();
  h.game.load(snap);
  for (const key of ['breaker_exchange', 'breaker_office', 'dark_cross']) {
    assert.equal(h.game.flags['obj:obj_sig_' + key], undefined, key);
  }
  assert.notEqual(h.game.flags['obj:obj_sig_breaker_hall'], 'done');
  h.dispose();
});
