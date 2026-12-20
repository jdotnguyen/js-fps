import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test, type TestContext } from 'node:test';
import * as THREE from 'three';
import type { Interactable } from '../actors/interaction.ts';
import { PLAYER_TUNING } from '../actors/player.ts';
import { EventBus } from '../core/events.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { memoryStore } from '../core/storage.ts';
import { contentFile } from '../data/contentFolders.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { roomContains, type LevelData } from '../data/types/level.ts';
import { Game, type GameDeps } from '../game/game.ts';
import { SaveStore } from '../game/save.ts';
import { stationFlag, stations } from '../game/southLine.ts';
import { wireSouthLine } from './episodes/ep05/southLine.ts';

const source = readLevel('south_line') as LevelData;
const chapter = JSON.parse(readFileSync(contentFile('dialogue', 'south_line.json'), 'utf8')) as { lines: { id: string }[] };
const dialogue = new Set(chapter.lines.map(line => line.id));
const noop = () => {};

// Keep the real keyboard handlers, interaction callbacks, Game and save format.
// Stand in for rendering, physical travel and voice playback.
function setup(t: TestContext, jump: string | null = null) {
  class ElementStub extends EventTarget {
    style = {};
    append = noop;
    prepend = noop;
    remove = noop;
    focus = noop;
    setAttribute = noop;
    getContext = () => null;
  }
  const keys = new EventTarget();
  const globals = {
    window: keys, HTMLElement: ElementStub,
    document: { createElement: () => new ElementStub(), createTextNode: noop },
    addEventListener: keys.addEventListener.bind(keys), removeEventListener: keys.removeEventListener.bind(keys),
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  let dispose = noop;
  Object.assign(globalThis, globals);
  t.after(() => {
    dispose();
    for (const name of Object.keys(globals)) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name]);
      else Reflect.deleteProperty(globalThis, name);
    }
  });
  const events = new EventBus();
  const timers = new SceneTimers();
  const saves = new SaveStore(memoryStore());
  const camera = new THREE.PerspectiveCamera();
  const eye = (pos: readonly number[]) => new THREE.Vector3().fromArray(pos).add(new THREE.Vector3(0, PLAYER_TUNING.eyeHeight, 0));
  const anchors = source.rooms.flatMap(r => r.anchors ?? []);
  const anchor = (id: string) => ({ pos: new THREE.Vector3(...anchors.find(a => a.id === id)!.pos), yaw: 0 });
  const roomAt = (p: THREE.Vector3) => ({ data: source.rooms.find(r => roomContains(r, p.toArray()))! });
  const doors = new Map(source.doors.map(d => [d.id, d.state]));
  const part = new THREE.Group();
  let rendered = '';
  const level = {
    source, anchor, roomAt, id: source.id, roomGroup: () => ({ getObjectByName: () => part }),
    currentRoomId: () => rendered,
    setDoor: (id: string, state: typeof source.doors[number]['state']) => doors.set(id, state),
    spawn: { position: eye(source.playerStart.pos), yaw: 0 },
    checkpointSpot: (id: string) => ({ position: eye(source.checkpoints.find(cp => cp.id === id)!.pos), yaw: 0 }),
  };
  let locked = false;
  const player = {
    alive: true, yaw: 0, pitch: 0, reset: noop, vitals: { hp: 100, checkpoint: noop },
    body: camera.position, placeAtEye: (p: THREE.Vector3) => camera.position.copy(p),
    standingEye: (v: THREE.Vector3) => v.copy(camera.position),
    control: { push() { locked = true; return () => { locked = false; }; } },
  };
  const audio = { setMasterVolume: noop, setBusVolume: noop, discardHeld: noop };
  const game = new Game({
    events, saves, timers, camera, player, world: level, audio, menuAudio: audio,
    settings: { get: () => ({ masterVolume: 1 }) }, difficulties: { standard: { checkpointHeal: 60 } },
    input: { requestLock: noop }, flashlight: { on: false }, toasts: { show: noop }, hud: { setFade: noop },
    cutscene: { cancel: noop, playIntro: noop }, inventory: { clear: noop, restore: noop, list: () => [] },
  } as unknown as GameDeps);
  const items = new Map<string, Interactable>();
  const lines: string[] = [];
  let endings = 0;
  const south = wireSouthLine({
    level, game, events, camera, player, jump, ui: new ElementStub(),
    interactions: { add(item: Interactable) { items.set(item.id, item); return noop; } },
    hasLine: (id: string) => dialogue.has(id), sound: noop, excerpt: noop,
    ending() { endings++; game.writeEpisodeEnd('ep06'); },
    speech: { say(id: string) { lines.push(id); return { done: Promise.resolve() }; }, stopChannels: noop, stop: noop },
  } as unknown as Parameters<typeof wireSouthLine>[0]);
  dispose = south.dispose;
  game.newGame(0, 'standard', 'ep05');
  function tick(dt = 0.2) {
    rendered = roomAt(camera.position).data.id;
    south.update(dt);
  }
  function visit(room: string) {
    player.placeAtEye(eye(anchor('sl_view_' + room).pos.toArray()));
    tick();
  }
  const press = (code: string) => keys.dispatchEvent(Object.assign(new Event('keydown'), { code, key: code.at(-1) }));
  function skip() { press('KeyN'); tick(); }
  function use(id = 'sl_use_' + roomAt(camera.position).data.id) {
    const item = items.get(id)!;
    assert.ok(item.enabled?.(), id + ' should allow ' + item.prompt);
    item.use();
    tick();
  }
  function save() {
    game.manualSave();
    return saves.read(0, 'manual').data!;
  }
  return { game, events, timers, saves, doors, items, lines, south, tick, visit, press, skip, use, save,
    locked: () => locked, endings: () => endings };
}

test('a load before the first update takes precedence over a development jump', t => {
  const h = setup(t, 'K15');
  h.game.load(h.save());
  h.tick();
  assert.equal(h.game.checkpoint, 'cp_sl_relay');
  assert.ok(!h.game.flags.sl_done_sea);
});

test('restoring before the next render cannot take a checkpoint in the abandoned room', t => {
  const h = setup(t, 'K08');
  h.tick();
  const earlier = h.save();
  h.visit('K12');
  h.game.load(earlier);
  h.south.update(1 / 60);
  assert.equal(h.game.checkpoint, earlier.checkpoint);
  assert.deepEqual(h.game.flags, earlier.flags);
  assert.equal(h.items.get('sl_use_K08')!.enabled!(), true);
});

test('the interrupted opening can restart, and skipping the briefing still requires all feeds before switching to Mina', t => {
  const h = setup(t);
  h.tick();
  h.game.restartFromCheckpoint();
  h.tick();
  assert.deepEqual(h.lines, ['sl_opening_01', 'sl_opening_01']);
  h.skip();
  h.tick(3);
  h.game.load(h.save());
  h.tick();
  assert.equal(h.lines.length, 2, 'a completed opening stays done');
  h.use();
  h.skip();
  assert.ok(h.locked());
  assert.ok(!h.game.flags.sl_mina);
  t.mock.method(performance, 'now', () => 1e8);
  h.press('Enter');
  h.skip();
  assert.ok(!h.game.flags.sl_mina && h.locked());
  for (const code of ['Digit2', 'Digit3', 'Digit4', 'Enter']) h.press(code);
  h.tick();
  assert.ok(!h.save().flags.sl_mina);
  h.skip();
  h.tick();
  assert.ok(h.game.flags.sl_mina && !h.locked());
  assert.equal(h.game.checkpoint, 'cp_sl_lift');
  assert.notEqual(h.doors.get('sl_lift'), 'locked');
});

test('interrupted Arrival stays with Mina, skipped Arrival cuts once to Jay and completed conversations stay done', t => {
  const h = setup(t, 'SL03');
  h.tick();
  h.use();
  const arrival = h.save();
  h.skip();
  assert.ok(h.game.flags.sl_jay);
  h.game.load(arrival);
  h.tick();
  assert.ok(!h.game.flags.sl_jay && !h.locked());
  assert.equal(h.doors.get('sl_departure'), 'locked');
  h.use();
  h.skip();
  h.tick(3);
  h.tick();
  h.skip();
  h.use('sl_talk_mara');
  const mid = h.save();
  h.skip();
  const done = h.save();
  h.game.load(mid);
  h.tick();
  assert.ok(h.items.get('sl_talk_mara')!.enabled!());
  h.game.load(done);
  h.tick();
  assert.ok(!h.items.get('sl_talk_mara')!.enabled!());
  assert.ok(h.items.get('sl_use_SL04')!.enabled!());
  assert.equal(h.lines.filter(id => id === 'sl_car_01').length, 1);
});

test('optional tapes and the archive survive restore without changing the pressure or survey gates', t => {
  const h = setup(t, 'K01');
  h.tick();
  for (const room of ['K01', 'K02', 'K03', 'K04', 'K05', 'K06', 'K07', 'K08', 'K09', 'K10']) {
    h.visit(room);
    for (const step of stations[room]!) {
      h.use();
      h.skip();
      const save = h.save();
      h.game.load(save);
      h.tick();
      assert.ok(h.game.flags[stationFlag(step.key)]);
      assert.deepEqual(h.game.flags, save.flags);
      const gate = source.doors.find(d => d.between[0] === room);
      if (gate?.state === 'locked') {
        assert.equal(h.doors.get(gate.id), step === stations[room]!.at(-1) ? 'closed' : 'locked');
      }
    }
  }
  const before = h.save();
  h.use('sl_archive');
  assert.ok(h.locked());
  h.game.load(before);
  h.tick();
  assert.ok(!h.locked());
  h.use('sl_archive');
  h.press('Digit2');
  h.tick();
  assert.equal(h.lines.at(-1), 'sl_party_01');
  h.skip();
  assert.deepEqual(h.game.flags, before.flags);
});

test('the welcome commits docking before the ending callback and a restore preserves completion', async t => {
  const h = setup(t, 'K15');
  h.tick();
  h.use();
  for (let i = 0; i < dialogue.size && !h.endings(); i++) {
    await Promise.resolve();
    h.tick(5);
  }
  assert.ok(h.lines.includes('sl_welcome_02'));
  assert.equal(h.endings(), 1);
  const end = h.saves.read(0, 'auto').data!;
  assert.equal(end.next, 'ep06');
  assert.ok(end.flags.sl_done_docking);
  h.game.load(end);
  h.tick();
  assert.equal(h.endings(), 1);
  assert.deepEqual(h.game.flags, end.flags);
  assert.ok(!h.items.get('sl_use_K15')!.enabled!());
});

test('Shepherd reactions follow the visible encounter, never the sealed or empty passage', t => {
  const h = setup(t, 'K12');
  h.tick();
  h.events.emit('south:shepherd', { line: 'sl_shepherd_01' });
  assert.deepEqual(h.lines, ['sl_shepherd_01']);
  for (const _ of stations.K12!) { h.use(); h.skip(); }
  h.visit('K12B');
  h.events.emit('south:shepherd', { line: 'sl_shepherd_02' });
  const heard = () => h.lines.filter(id => id.startsWith('sl_shepherd_'));
  assert.deepEqual(heard(), ['sl_shepherd_01', 'sl_shepherd_02']);
  h.game.flags.sl_shepherd_lost = true;
  h.events.emit('south:shepherd', { line: 'sl_shepherd_02' });
  h.use();
  h.tick();
  assert.equal(heard().length, 2);
  assert.equal(h.game.flags.sl_survived, false);
});

for (const lost of [false, true]) {
  test('the five lights, Shepherd outcome, treatment and separate release survive save and restart, lost=' + lost, t => {
    const h = setup(t, 'K12');
    h.tick();
    for (const room of ['K12', 'K12B', 'K13', 'K14', 'K15']) {
      h.visit(room);
      if (room === 'K12B') h.game.flags.sl_shepherd_lost = lost;
      for (const step of stations[room]!) {
        assert.equal(h.items.get('sl_use_' + room)!.prompt, step.prompt);
        h.use();
        const mid = h.save();
        assert.equal(!!mid.flags[stationFlag(step.key)], step.key !== 'docking', step.key);
        h.game.load(mid);
        h.tick();
        assert.ok(!h.locked());
        if (step.key === 'docking') {
          assert.equal(h.endings(), 0);
          h.use();
          assert.ok(h.locked());
          h.events.emit('player:died', {});
          h.timers.update(3);
          h.tick();
          assert.ok(!h.locked());
          assert.equal(h.game.checkpoint, 'cp_sl_docking');
          assert.ok(h.game.flags.sl_done_sea && !h.game.flags.sl_done_docking);
          h.use();
          h.skip();
          h.skip();
          assert.equal(h.endings(), 1);
          assert.ok(h.saves.read(0, 'auto').data!.flags.sl_done_docking);
        }
        if (step.key === 'sea') {
          h.use('sl_thursday');
          h.skip();
          h.game.load(h.save());
          h.tick();
          assert.ok(!h.items.get('sl_thursday')!.enabled!());
        }
        if (room !== 'K12') assert.equal(h.game.flags.sl_survived, !lost);
      }
      const gate = source.doors.find(d => d.between[0] === room);
      if (gate) assert.equal(h.doors.get(gate.id), 'closed');
    }
  });
}
