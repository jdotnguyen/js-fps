import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../../core/events.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { beforeRoom, complete, type SouthFlags } from '../../../game/southLine.ts';
import type { Materials } from '../../../render/materials.ts';
import { CanvasScreen } from '../../kit/kessler/southFx.ts';
import { southLine } from './scene.ts';

// Drive the real set piece and rig without a renderer. Only the train screen
// needs to exist before attachment. The scene builds the other displays.
function setup(t: TestContext) {
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy<Record<string | symbol, unknown>>({
    createLinearGradient: gradient, createRadialGradient: gradient, measureText: () => ({ width: 10 }),
  }, { get: (obj, key) => obj[key] ?? noop });
  const old = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ctx }) } });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'document', old);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  const source = readLevel('south_line') as LevelData;
  const rooms = new Map(source.rooms.map(room => [room.id, new THREE.Group()]));
  const anchors = source.rooms.flatMap(room => room.anchors ?? []);
  const map = new THREE.CanvasTexture(document.createElement('canvas'));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map }));
  screen.name = 'train-route';
  rooms.get('SL07')!.add(screen);
  const events = new EventBus();
  const material = new THREE.MeshStandardMaterial();
  const scene = southLine.attach({
    id: source.id, events, materials: new Proxy({} as Materials, { get: () => material }),
    roomGroup: id => rooms.get(id)!,
    anchor: id => ({ pos: new THREE.Vector3(...anchors.find(a => a.id === id)!.pos), yaw: 0 }),
  })!;
  t.after(() => scene.dispose());
  const animal = rooms.get('K12')!.getObjectByName('scavenger')!;
  const lines: string[] = [];
  const sounds: string[] = [];
  events.on('south:shepherd', ({ line }) => {
    assert.ok(animal.visible);
    assert.equal(animal.parent, rooms.get(line === 'sl_shepherd_01' ? 'K12' : 'K12B'));
    lines.push(line);
  });
  events.on('south:sound', ({ id }) => {
    if (id === 'signalsKnock' || id === 'subPressureGroan') sounds.push(id);
  });
  function state(room: string, flags: SouthFlags, action?: string) {
    events.emit('south:state', { room, flags, ...(action ? { action } : {}) });
  }
  function run(seconds: number) {
    let seen = false;
    for (let i = 0; i < seconds * 10; i++) {
      scene.update!(0.1);
      seen ||= animal.visible;
    }
    return seen;
  }
  function restart() {
    events.emit('game:restarted', { checkpoint: null });
  }
  function reset() {
    scene.reset!();
    lines.length = sounds.length = 0;
  }
  return { events, lines, sounds, state, run, restart, reset };
}

test('South Line encounter continuity', async t => {
  const { events, lines, sounds, state, run, restart, reset } = setup(t);
  for (const reason of ['finished', 'stopped'] as const) {
    await t.test('the visible encounters speak once before sealing, gallery speech ' + reason, () => {
      reset();
      const flags = beforeRoom('K12B');
      state('K12', flags, 'lights');
      run(1);
      assert.deepEqual(lines, []);
      events.emit('speech:ended', { id: reason === 'finished' ? 'sl_evan_05' : 'sl_lights_01', speaker: '', reason });
      run(7);
      assert.deepEqual(lines, ['sl_shepherd_01']);
      state('K11', flags);
      run(0.1);
      state('K12', flags);
      run(1);
      state('K12B', flags);
      run(9);
      assert.deepEqual(lines, ['sl_shepherd_01', 'sl_shepherd_02']);
      state('K12', flags);
      run(1);
      state('K12B', flags);
      run(9);
      restart();
      const saved = { ...flags };
      state('K12', saved);
      assert.equal(run(10), false);
      state('K12B', saved);
      run(10);
      assert.ok(complete(saved, 'K12B', 'shepherd'));
      state('K12B', saved, 'shepherd');
      assert.equal(run(1), false);
      assert.equal(saved.sl_survived, true);
      assert.equal(lines.length, 2);
    });
  }

  await t.test('loading in the passage, losing the animal or sealing early stays silent', () => {
    for (const outcome of ['restore', 'lost', 'sealed']) {
      reset();
      const flags = beforeRoom('K12B');
      if (outcome === 'restore') restart();
      state('K12B', flags);
      run(1);
      if (outcome === 'lost') flags.sl_shepherd_lost = true;
      if (outcome === 'sealed') {
        assert.ok(complete(flags, 'K12B', 'shepherd'));
        state('K12B', flags, 'shepherd');
      }
      run(12);
      assert.deepEqual(lines, [], outcome);
    }
  });

  await t.test('a quick return to the glass cannot reverse the two reactions', () => {
    reset();
    const flags = beforeRoom('K12B');
    state('K12', flags, 'lights');
    events.emit('speech:ended', { id: 'sl_evan_05', speaker: '', reason: 'finished' });
    run(2);
    state('K12B', flags);
    run(6);
    state('K12', flags);
    run(5);
    assert.deepEqual(lines, ['sl_shepherd_02']);
  });

  await t.test('skipping before the first gallery line uses the fallback clock, a restart clears it', () => {
    reset();
    const flags = beforeRoom('K12B');
    state('K12', flags, 'lights');
    run(40);
    assert.deepEqual(lines, ['sl_shepherd_01']);
    reset();
    const pending = beforeRoom('K12B');
    state('K12', pending, 'lights');
    run(1);
    restart();
    state('K12', { ...pending });
    assert.equal(run(40), false);
    assert.deepEqual(lines, []);
  });

  for (const survived of [true, false]) {
    await t.test('only a live breach starts the exchange, survived=' + survived, () => {
      reset();
      const flags = beforeRoom('K12B');
      flags.sl_shepherd_lost = !survived;
      assert.ok(complete(flags, 'K12B', 'shepherd'));
      assert.ok(complete(flags, 'K13', 'transferlog'));
      state('K14', flags);
      assert.ok(complete(flags, 'K14', 'breach'));
      state('K14', flags, 'breach');
      assert.equal(run(14), survived);
      const expected = survived ? ['signalsKnock', 'signalsKnock', 'signalsKnock', 'subPressureGroan'] : ['subPressureGroan'];
      assert.deepEqual(sounds, expected);
      state('K13', flags);
      run(1);
      state('K14', flags);
      assert.equal(run(14), false);
      restart();
      state('K14', { ...flags });
      assert.equal(run(14), false);
      assert.deepEqual(sounds, expected);
    });
  }

  await t.test('leaving during the breach cancels the pending exchange', () => {
    reset();
    const flags = beforeRoom('K14');
    assert.ok(complete(flags, 'K14', 'breach'));
    state('K14', flags, 'breach');
    state('K13', flags);
    state('K14', flags);
    assert.equal(run(14), false);
    assert.deepEqual(sounds, []);
  });

  await t.test('skipping ahead to conditioning cannot leave a greeting pending', () => {
    reset();
    const flags = beforeRoom('K14');
    for (const action of ['breach', 'booth', 'condition']) {
      assert.ok(complete(flags, 'K14', action));
      state('K14', flags, action);
      run(0.1);
    }
    assert.equal(run(14), false);
    assert.deepEqual(sounds, []);
  });

  await t.test('death cancels an uncommitted docking display and allows a new release', t => {
    reset();
    const flags = beforeRoom('K15');
    let page = { armed: false, release: 0, arrive: 0 };
    t.mock.method(CanvasScreen.prototype, 'paint', (key: string) => {
      if (key.startsWith('{')) page = JSON.parse(key);
    });
    state('K15', flags, 'docking');
    events.emit('speech:ended', { id: 'sl_docking_04', speaker: '', reason: 'finished' });
    run(2);
    assert.ok(page.armed && page.release > 0);
    restart();
    state('K15', { ...flags });
    run(24);
    assert.equal(page.armed, false);
    assert.equal(page.release, 0);
    assert.equal(page.arrive, 0);
    state('K15', flags, 'docking');
    run(1);
    assert.equal(page.armed, true);
  });
});
