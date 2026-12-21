import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { heardFlag, OverheardDirector } from '../ai/overheard.ts';
import { validate } from '../core/validate.ts';
import { EventBus } from '../core/events.ts';
import { validateOverheard } from '../data/types/overheard.ts';
import { memoryStore } from '../core/storage.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { ActLoadout, type HeldWeapons } from './actLoadout.ts';
import { currentAct, type PlayerAct } from './playerActs.ts';
import { Game, type GameDeps } from './game.ts';
import { SAVE_VERSION, SaveStore, type SaveData } from './save.ts';

// checkpoint-restore spec: a title load and a death restart run the same restore.

function sample(over: Partial<SaveData> = {}): SaveData {
  return {
    version: SAVE_VERSION,
    kind: 'auto',
    slot: 0,
    savedAt: '2026-11-20T03:00:00.000Z',
    playTime: 600,
    difficulty: 'standard',
    episode: 'ep01', loadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 36 } } }, next: null,
    level: 'slice01',
    checkpoint: 'cp_valve',
    location: 'Valve Room',
    player: { position: [36, 1.62, 52], yaw: 1, pitch: 0, health: 40, flashlightOn: true },
    flags: { 'cp:cp_valve': true, valve_done: true },
    items: [],
    map: {},
    ...over,
  };
}

/** Records the levels a mix was last given. */
function mixer() {
  const levels: Record<string, number> = {};
  return {
    levels,
    setMasterVolume: (v: number) => void (levels['master'] = v),
    setBusVolume: (bus: string, v: number) => void (levels[bus] = v),
    discardHeld: () => {},
  };
}

function setup() {
  const events = new EventBus();
  const saves = new SaveStore(memoryStore());
  const log: string[] = [];
  const noop = () => {};
  const timers = new SceneTimers();
  const player = {
    hp: 100,
    placed: null as THREE.Vector3 | null,
    vitals: { hp: 100, checkpoint: noop },
    alive: true,
    reset(hp?: number) {
      this.hp = hp ?? 100;
    },
    placeAtEye(p: THREE.Vector3) {
      this.placed = p.clone();
    },
  };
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
      id: 'slice01',
      checkpoints: [],
      spawn: { position: new THREE.Vector3(), yaw: 0 },
      resetToData: () => log.push('resetToData'),
    },
    audio: mixer(),
    menuAudio: mixer(),
    toasts: { show: (title: string) => log.push(`toast:${title}`) },
    hud: { setFade: (v: number) => log.push(`fade:${v}`), hide: noop },
    cutscene: { cancel: noop, playIntro: noop, update: noop, render: noop, paused: noop },
    inventory: { restore: noop, clear: noop, list: () => [] },
    timers,
  } as unknown as GameDeps;
  events.on('game:mode', ({ mode }) => log.push(`mode:${mode}`));
  events.on('game:restarted', ({ checkpoint }) => log.push(`restarted:${checkpoint}`));
  const game = new Game(deps);
  const scene = deps.audio as unknown as ReturnType<typeof mixer>;
  const menu = deps.menuAudio as unknown as ReturnType<typeof mixer>;
  return { game, saves, player, log, deps, scene, menu, events, timers };
}

test('a title load resets the level, starts play, then announces the restart with the checkpoint', () => {
  const { game, player, log } = setup();
  game.load(sample());
  assert.deepEqual(
    log.filter((l) => l !== 'fade:0'),
    ['resetToData', 'mode:playing', 'toast:Autosave loaded', 'restarted:cp_valve'],
  );
  assert.equal(game.mode, 'playing');
  assert.equal(game.checkpoint, 'cp_valve');
  assert.equal(game.flags['valve_done'], true);
  assert.equal(player.hp, 40);
  assert.deepEqual(player.placed?.toArray(), [36, 1.62, 52]);
});

test('pausing lowers only the menu output; the scene stays at the master setting', () => {
  const { game, scene, menu } = setup();
  game.load(sample());
  assert.deepEqual([scene.levels['master'], menu.levels['master']], [1, 1]);
  game.pause();
  assert.deepEqual([scene.levels['master'], menu.levels['master']], [1, 0.45]);
  game.resume();
  assert.deepEqual([scene.levels['master'], menu.levels['master']], [1, 1]);
});

test('a master volume of 0% silences both outputs, and bus volumes reach both', () => {
  const { game, scene, menu, deps } = setup();
  game.load(sample());
  game.pause();
  Object.assign(deps.settings, { get: () => ({ masterVolume: 0, musicVolume: 0.5, sfxVolume: 0.25, voiceVolume: 0.75 }) });
  game.applyVolume();
  assert.deepEqual([scene.levels['master'], menu.levels['master']], [0, 0]);
  assert.deepEqual([menu.levels['ui'], menu.levels['music'], scene.levels['voice']], [0.25, 0.5, 0.75]);
});

test('a manual save loaded from the title says so', () => {
  const { game, log } = setup();
  game.load(sample({ kind: 'manual' }));
  assert.ok(log.includes('toast:Save loaded'));
  assert.equal(log.filter((l) => l.startsWith('restarted:')).length, 1);
});

test('a death restart restores the autosave once, healed, without resetting the level', () => {
  const { game, saves, player, log } = setup();
  saves.write(sample());
  game.load(sample());
  log.length = 0;
  (game as unknown as { restartFromCheckpoint(): void }).restartFromCheckpoint();
  assert.ok(!log.includes('resetToData'), 'the live level is kept on a death restart');
  assert.deepEqual(log.filter((l) => l.startsWith('restarted:')), ['restarted:cp_valve']);
  assert.ok(log.includes('toast:Restarted'));
  assert.equal(player.hp, 60, 'healed to the checkpoint heal');
});

test('the death restart counts play time: it waits out a pause and fires after resume', () => {
  const { game, saves, log, events, timers } = setup();
  saves.write(sample());
  game.load(sample());
  /** The session's rule: timers step only while the scene is not frozen. */
  const play = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) if (game.mode === 'playing') timers.update(1 / 60);
  };
  log.length = 0;
  events.emit('player:died', {} as never);
  play(1);
  game.pause();
  play(60);
  assert.equal(game.mode, 'paused', 'the menu stays open');
  assert.ok(!log.includes('toast:Restarted'));
  game.resume();
  play(1.3);
  assert.ok(!log.includes('toast:Restarted'), '1.4 s of fade and 1 s of hold, in play');
  play(0.2);
  assert.ok(log.includes('toast:Restarted'));
});

test('loading from the death fade cancels the restart', () => {
  const { game, saves, log, events, timers } = setup();
  saves.write(sample());
  game.load(sample());
  events.emit('player:died', {} as never);
  game.pause();
  game.load(sample({ kind: 'manual' }));
  log.length = 0;
  for (let i = 0; i < 600; i++) timers.update(1 / 60);
  assert.deepEqual(log, []);
});

test('an overheard exchange heard before a checkpoint stays heard after loading it', () => {
  const data = validate(validateOverheard, JSON.parse(readFileSync(new URL('../data/episodes/ep01/overheard.json', import.meta.url), 'utf8')), 'overheard.json');
  const { game, saves } = setup();
  game.load(sample({ flags: { commons_free: true } }));
  Object.assign((game as unknown as { d: GameDeps }).d.player, { eyePosition: (v: THREE.Vector3) => v, standingEye: (v: THREE.Vector3) => v, yaw: 0, pitch: 0 });
  const said: string[] = [];
  const director = () =>
    new OverheardDirector(data, {
      say: (id) => void said.push(id),
      stop: () => undefined,
      ready: () => true,
      flag: (n) => !!game.flags[n],
      setFlag: (n) => void (game.flags[n] = true),
      playerRoom: () => data.room,
      freeControl: () => true,
      sceneRunning: () => false,
      higherSpeech: () => false,
      pair: (chat) => (chat === 'commons_bar' ? { distance: 2, free: true } : null),
      suspend: () => undefined,
    });
  director().update(0.1);
  assert.deepEqual(said, ['overheard_bar_before_01']);
  game.reachCheckpoint('cp_test', 'Commons');
  game.flags = {};
  const saved = saves.read(0, 'auto');
  assert.equal(saved.error, null);
  game.load(saved.data!);
  assert.equal(game.flags[heardFlag('overheard_bar_before')], true);
  director().update(0.1);
  assert.equal(said.length, 1, 'not said again');
});

/** A session's weapons and ammo, as the loadout port sees them. */
function withLoadout() {
  const s = setup();
  Object.assign(s.player, { yaw: 0, pitch: 0, eyePosition: (v: THREE.Vector3) => v.set(0, 1.62, 0), standingEye: (v: THREE.Vector3) => v.set(0, 1.62, 0) });
  (s.player.vitals as { hp: number; checkpoint: () => void }).checkpoint = () => {};
  const held = { pistol: { mag: 12, reserve: 36 } as { mag: number; reserve: number } };
  const applied: unknown[] = [];
  (s.deps as unknown as { loadout: unknown }).loadout = {
    capture: () => ({ weapons: ['pistol'], ammo: { pistol: { ...held.pistol } } }),
    apply: (l: { ammo: { pistol?: { mag: number; reserve: number } } }) => {
      applied.push(l);
      if (l.ammo.pistol) held.pistol = { ...l.ammo.pistol };
    },
  };
  return { ...s, held, applied };
}

test('a station save keeps the pistol at 7 loaded and 24 in reserve, and loading it gives them back (episode-progression)', () => {
  const { game, held, saves } = withLoadout();
  game.newGame(1, 'standard');
  held.pistol = { mag: 7, reserve: 24 };
  game.manualSave();
  const saved = saves.read(1, 'manual').data!;
  assert.deepEqual(saved.loadout, { weapons: ['pistol'], ammo: { pistol: { mag: 7, reserve: 24 } } });
  assert.equal(saved.episode, 'ep01');
  assert.equal(saved.next, null);
  held.pistol = { mag: 0, reserve: 0 };
  game.load(saved);
  assert.deepEqual(held.pistol, { mag: 7, reserve: 24 });
});

test('a death restart keeps the ammo held (D11); a new game of an episode applies its stock loadout and records the episode', () => {
  const { game, held, applied, saves, timers, events } = withLoadout();
  game.newGame(0, 'standard', 'ep02', { loadout: { weapons: ['pistol', 'shotgun'], ammo: { pistol: { mag: 12, reserve: 36 }, shotgun: { mag: 6, reserve: 18 } } }, health: 80, items: ['card_l2'] });
  assert.equal(game.episode, 'ep02');
  assert.equal(game.flags['weapon:shotgun'], true, 'the shotgun is held');
  assert.equal(applied.length, 1);
  game.reachCheckpoint('cp_a', 'A');
  assert.equal(saves.read(0, 'auto').data?.episode, 'ep02');
  held.pistol = { mag: 2, reserve: 5 };
  events.emit('player:died', {} as never);
  for (let i = 0; i < 300; i++) timers.update(1 / 60);
  assert.equal(applied.length, 1, 'nothing applied on the restart');
  assert.deepEqual(held.pistol, { mag: 2, reserve: 5 });
});

test('the end-of-episode autosave records the finished episode, the next one and the loadout held at the end', () => {
  const { game, held, saves } = withLoadout();
  game.newGame(2, 'survival');
  held.pistol = { mag: 3, reserve: 11 };
  game.flags['slice_done'] = true;
  game.writeEpisodeEnd('ep02');
  const end = saves.read(2, 'auto').data!;
  assert.equal(end.episode, 'ep01');
  assert.equal(end.next, 'ep02');
  assert.equal(end.difficulty, 'survival');
  assert.equal(end.flags['slice_done'], true);
  assert.deepEqual(end.loadout.ammo['pistol'], { mag: 3, reserve: 11 });
});

test('an act with its own pistol: a save and the end-of-episode autosave carry what was carried, and a restart gives the rounds back', () => {
  const s = withLoadout();
  const acts: PlayerAct[] = [{ id: 'okafor', armed: false }, { id: 'okafor_armed', flag: 'signals_pistol', loadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 0 } } } }];
  const port = (s.deps as unknown as { loadout: HeldWeapons }).loadout;
  (s.deps as unknown as { loadout: unknown }).loadout = new ActLoadout(port, () => currentAct(acts, s.game.flags));
  s.game.newGame(0, 'standard', 'ep03');
  s.held.pistol = { mag: 7, reserve: 24 };
  s.game.flags['signals_pistol'] = true;
  s.game.reachCheckpoint('cp_a', 'A');
  assert.deepEqual(s.held.pistol, { mag: 12, reserve: 0 });
  const saved = s.saves.read(0, 'auto').data!;
  assert.deepEqual(saved.loadout.ammo['pistol'], { mag: 7, reserve: 24 });
  assert.deepEqual(saved.actLoadout, { act: 'okafor_armed', loadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 0 } } } });
  s.held.pistol = { mag: 1, reserve: 0 };
  s.events.emit('player:died', {} as never);
  for (let i = 0; i < 300; i++) s.timers.update(1 / 60);
  assert.deepEqual(s.held.pistol, { mag: 12, reserve: 0 }, 'the rounds held at the checkpoint');
  s.held.pistol = { mag: 0, reserve: 0 };
  s.game.load(saved);
  assert.deepEqual(s.held.pistol, { mag: 12, reserve: 0 });
  s.held.pistol = { mag: 0, reserve: 0 };
  s.game.writeEpisodeEnd('ep04');
  assert.deepEqual(s.saves.read(0, 'auto').data!.loadout.ammo['pistol'], { mag: 7, reserve: 24 });
});

test('continuing into the next episode keeps the slot, difficulty, loadout, health and items, and starts with no story flags', () => {
  const { game, held, applied, deps } = withLoadout();
  const restored: string[][] = [];
  (deps as unknown as { inventory: { restore: (i: string[]) => void } }).inventory.restore = (i) => void restored.push(i);
  const end: SaveData = {
    ...sample(),
    slot: 2,
    difficulty: 'standard',
    episode: 'ep01',
    next: 'ep02',
    flags: { slice_done: true, 'weapon:shotgun': true, valve_done: true },
    items: ['card_l2'],
    player: { position: [1, 2, 3], yaw: 0, pitch: 0, health: 55, flashlightOn: true },
    loadout: { weapons: ['pistol', 'shotgun'], ammo: { pistol: { mag: 4, reserve: 9 }, shotgun: { mag: 2, reserve: 7 } } },
  };
  game.startNextEpisode(end);
  assert.equal(game.slot, 2);
  assert.equal(game.episode, 'ep02');
  assert.equal(game.checkpoint, null);
  assert.deepEqual(game.flags, { 'weapon:shotgun': true }, 'only the weapons held carry, as flags');
  assert.deepEqual(held.pistol, { mag: 4, reserve: 9 });
  assert.equal(applied.length, 1);
  assert.deepEqual(restored.at(-1), ['card_l2']);
  assert.equal(game.mode, 'playing');
  assert.throws(() => game.startNextEpisode({ ...end, next: null }), /no next episode/);
});

test('advancing within an episode keeps the campaign loadout and the last playable autosave', () => {
  const { game, saves, player, applied, deps } = withLoadout();
  const restored: string[][] = [];
  (deps as unknown as { inventory: { restore: (i: string[]) => void } }).inventory.restore = i => void restored.push(i);
  const bridge = sample({
    slot: 2, episode: 'ep03', level: 'mina_morning', difficulty: 'story', items: ['card_l2'],
    flags: { signed: true }, map: { mina_morning: { seen: ['A'], revealed: [] } },
    loadout: { weapons: ['pistol', 'shotgun'], ammo: { pistol: { mag: 5, reserve: 7 }, shotgun: { mag: 1, reserve: 2 } } },
  });
  saves.write(bridge);
  game.startNextLevel(bridge);
  assert.equal(game.episode, bridge.episode);
  assert.equal(game.slot, bridge.slot);
  assert.equal(game.playTime, bridge.playTime);
  assert.equal(game.difficulty, bridge.difficulty);
  assert.equal(game.checkpoint, null);
  assert.equal(player.hp, bridge.player.health);
  assert.deepEqual(game.flags, { 'weapon:shotgun': true });
  assert.deepEqual(restored.at(-1), bridge.items);
  assert.deepEqual(applied.at(-1), bridge.loadout);
  assert.deepEqual(game.snapshot('auto').map.mina_morning, bridge.map.mina_morning);
  assert.equal(saves.read(bridge.slot, 'auto').data!.level, bridge.level);
  assert.throws(() => game.startNextLevel({ ...bridge, next: 'ep04' }), /episode end save/);
});

test('a keepsake survives only the same episode and follows a restored branch', () => {
  const { game } = withLoadout();
  const evening = { version: 1, josh: 38, nick: 39, opened: false, portrait: 'pair', offset: 0 } as const;
  const flat = sample({ episode: 'ep04', level: 'josh_evening', evening });
  game.startNextLevel(flat);
  const station = game.snapshot('manual');
  assert.deepEqual(station.evening, evening);
  game.startNextEpisode({ ...station, next: 'ep05' });
  assert.equal(game.snapshot('auto').evening, undefined);
  game.load(station);
  assert.deepEqual(game.evening, evening);
  game.newGame(0, 'standard', 'ep04');
  assert.equal(game.evening, undefined);
});

test('Upper Deck manual progress stays in its slot and only the loadout continues to the South Line', () => {
  const { game, saves, deps, applied } = withLoadout();
  const loadout: SaveData['loadout'] = {
    weapons: ['pistol', 'shotgun', 'rifle'],
    ammo: { pistol: { mag: 4, reserve: 9 }, shotgun: { mag: 2, reserve: 7 }, rifle: { mag: 13, reserve: 25 } },
  };
  const port = (deps as unknown as { loadout: HeldWeapons }).loadout;
  port.capture = () => loadout;
  game.newGame(1, 'story', 'ep04');
  Object.assign(game.flags, { ud_split: true, ud_form: 1, ud_part_foreArm_L: 0, ud_wounds: 14 });
  game.manualSave();
  const manual = saves.read(1, 'manual').data!;
  assert.equal(manual.flags.ud_form, 1);
  assert.equal(manual.flags.ud_part_foreArm_L, 0);
  assert.equal(manual.flags.ud_wounds, 14);
  Object.assign(game.flags, { ud_form: 2, ud_defeated: true, ud_card: true, ud_landing: true });
  game.writeEpisodeEnd('ep05');
  const end = saves.read(1, 'auto').data!;
  assert.equal(end.episode, 'ep04');
  assert.equal(end.next, 'ep05');
  game.startNextEpisode(end);
  assert.equal(game.episode, 'ep05');
  assert.equal(game.difficulty, 'story');
  assert.equal(game.slot, 1);
  assert.deepEqual(applied.at(-1), loadout);
  assert.deepEqual(game.flags, { 'weapon:shotgun': true, 'weapon:rifle': true });
  assert.equal(saves.read(1, 'manual').data!.flags.ud_form, 1);
});

test('a death prompt can release the cursor without also opening the pause menu', () => {
  const { game, deps, events } = setup();
  game.load(sample());
  let open = true;
  deps.ownsPointer = () => open;
  events.emit('input:pointerLock', { locked: false });
  assert.equal(game.mode, 'playing');
  open = false;
  events.emit('input:pointerLock', { locked: false });
  assert.equal(game.mode, 'paused');
});
