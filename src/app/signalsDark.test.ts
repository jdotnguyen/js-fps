import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import type { DarkBeam } from '../world/setpieces/signalsWing/darkRisen.ts';
import { wireSignalsWing, type SignalsEnemy } from './episodes/ep03/signalsWiring.ts';
import type { EndReason } from '../dialogue/speech.ts';

// openspec ep03-left-outside D8 revised: the wing's wiring stands the Exchange's dead in the dark, holds them, and lets each
// go with a shriek once the rule starts it.

type P3 = { x: number; y: number; z: number };

function rig() {
  const events = new EventBus();
  const bodies: Record<string, { pos: P3; yaw: number }> = {
    signals_operator: { pos: { x: -8, y: 32, z: -75.36 }, yaw: 0 },
    signals_staff_1: { pos: { x: -4, y: 32, z: -77 }, yaw: 1 },
    signals_staff_2: { pos: { x: -12, y: 32, z: -74 }, yaw: 2 },
  };
  const list: Array<SignalsEnemy & { position: P3 }> = [];
  const spawned: Array<{ group: string; pos: P3; hold?: P3 }> = [];
  const held = new Map<string, P3 | null>();
  const sounds: Array<{ name: string; at: P3 | undefined }> = [];
  const loops = new Set<string>();
  const lines: Array<{ id: string; end: (reason: EndReason) => void }> = [];
  const stopped: string[] = [];
  const gone: string[] = [];
  const looks: P3[] = [];
  const view: { beam: DarkBeam | null; feet: P3; room: string | null } = { beam: null, feet: { x: -1, y: 32, z: -73 }, room: 'E01_signals_hall' };
  const wiring = wireSignalsWing({
    events,
    audio: { hasSound: () => true, play: (name, o) => void sounds.push({ name, at: o?.position }), loop: name => { loops.add(name); return { stop() { loops.delete(name); } }; } },
    isPlaying: () => true,
    flags: () => ({}),
    say: id => ({ done: new Promise<EndReason>(end => lines.push({ id, end })) }),
    stopLine: id => { stopped.push(id); },
    setDoor: () => {},
    anchor: (id) => (id === 'signals_breaker_hall' ? { pos: { x: -0.9, y: 32, z: -73 }, yaw: 0 } : null),
    npc: { command: () => Promise.resolve(), has: () => true, head: () => null, body: (id) => bodies[id] ?? null },
    enemies: {
      spawnGroup: (group, from) => {
        spawned.push({ group, pos: from!.pos, ...(from?.hold ? { hold: from.hold } : {}) });
        list.push({ id: group, group, alive: true, position: { ...from!.pos } });
        if (from?.hold) held.set(group, from.hold);
        return true;
      },
      despawnGroup: (group) => {
        gone.push(group);
        for (const e of list) if (e.group === group) Object.assign(e, { alive: false });
        return true;
      },
      hold: (group, face) => void held.set(group, face),
      list: () => list,
      finish: (id) => {
        gone.push(id);
        for (const e of list) if (e.id === id) Object.assign(e, { alive: false });
      },
    },
    giles: { post: () => {}, position: () => ({ x: 0, y: 32, z: -72 }), fireAt: () => {}, light: () => {}, beam: () => null },
    player: { feet: () => view.feet, health: () => 1, place: () => {}, lookAt: at => { looks.push(at); }, beam: () => view.beam },
    rounds: () => 0,
    onScreen: () => false,
    blocked: () => false,
    room: () => view.room,
    startSequence: () => {},
    toast: () => {},
  });
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 30) wiring.update(1 / 30);
  };
  const free = (): string[] => [...held].filter(([, f]) => f === null).map(([g]) => g).sort();
  const beamAt = (g: string): DarkBeam => {
    const e = list.find((x) => x.group === g)!.position;
    const o = { x: view.feet.x, y: view.feet.y + 1.6, z: view.feet.z };
    const d = Math.hypot(e.x - o.x, e.y + 1.3 - o.y, e.z - o.z);
    return { origin: o, dir: { x: (e.x - o.x) / d, y: (e.y + 1.3 - o.y) / d, z: (e.z - o.z) / d } };
  };
  return { events, wiring, loops, spawned, held, sounds, view, run, free, beamAt, list, gone, lines, stopped, looks };
}

test('the returning beam picks the nearest held survivor, without releasing the group or repeating the exit call', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'breakers', silent: false });
  r.events.emit('signals:wake', { ids: ['signals_operator', 'signals_staff_1', 'signals_staff_2'], stand: true });
  r.events.emit('signals:beam_return', {});
  r.run(1);
  const near = r.list[1]!.position;
  assert.deepEqual(r.looks.map(p => [p.x, p.z]), [[near.x, near.z]]);
  assert.deepEqual(r.free(), []);
  r.events.emit('signals:dark_ready', {});
  r.events.emit('signals:dark_ready', {});
  assert.deepEqual(r.lines.map(l => l.id), ['sig_giles_run']);
  r.wiring.dispose();
});

test('patching over the room reply cuts its voice and only the current call completes', async () => {
  const r = rig();
  const done: number[] = [];
  r.events.on('signals:call_done', ({ line }) => done.push(line));
  r.events.emit('signals:call', { line: 4 });
  r.events.emit('signals:call', { line: 2 });
  assert.deepEqual(r.stopped, ['sig_okafor_medbay']);
  r.lines[0]!.end('stopped');
  r.lines[1]!.end('finished');
  await Promise.resolve();
  assert.deepEqual(done, [2]);
  r.wiring.dispose();
});

test('restoring and replaying 07 ignores stale completions and disposal stops its second speaker', async () => {
  const r = rig();
  const done: number[] = [];
  r.events.on('signals:call_done', ({ line }) => done.push(line));
  r.events.emit('signals:call', { line: 7 });
  r.events.emit('signals:step', { step: 'calls', silent: true });
  assert.ok(r.stopped.includes('sig_call_07'));
  r.events.emit('signals:call', { line: 7 });
  r.lines[0]!.end('finished');
  await Promise.resolve();
  assert.equal(r.lines.length, 2);
  r.lines[1]!.end('finished');
  await Promise.resolve();
  assert.equal(r.lines[2]!.id, 'sig_call_07_elias');
  r.wiring.dispose();
  assert.ok(r.stopped.includes('sig_call_07_elias'));
  r.lines[2]!.end('stopped');
  await Promise.resolve();
  assert.deepEqual(done, []);
});

test('the standing dead come up held where they lay, the operator out of his chair, all facing the way in', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'breakers', silent: false });
  r.events.emit('signals:wake', { ids: ['signals_operator', 'signals_staff_1'], stand: true });
  assert.deepEqual(r.spawned.map((s) => s.group), ['signals_operator', 'signals_staff_1']);
  for (const s of r.spawned) assert.deepEqual(s.hold, { x: -0.9, y: 32, z: -73 });
  assert.ok(Math.abs(r.spawned[0]!.pos.z - (-75.36 - 0.7)) < 1e-6, 'a step ahead of his chair');
  assert.deepEqual(r.spawned[1]!.pos, { x: -4, y: 32, z: -77 });
  r.events.emit('signals:wake', { ids: ['signals_staff_2'] });
  assert.equal(r.spawned[2]!.hold, undefined, 'one woken by a later breaker rises hunting, as before');
  r.wiring.dispose();
});

test('nobody starts during the flashlight scene; then the lit one shrieks and comes, and the others stay held', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'breakers', silent: false });
  r.events.emit('signals:wake', { ids: ['signals_operator', 'signals_staff_1'], stand: true });
  r.view.beam = r.beamAt('signals_staff_1');
  r.run(3);
  assert.deepEqual(r.free(), [], 'held through the scene, lit or not');
  r.events.emit('signals:dark_ready', {});
  r.run(0.2);
  assert.deepEqual(r.free(), []);
  r.run(0.8);
  assert.deepEqual(r.free(), ['signals_staff_1']);
  const shriek = r.sounds.filter((s) => s.name === 'zombieVoice');
  assert.equal(shriek.length, 1, 'one shriek');
  assert.ok(Math.abs(shriek[0]!.at!.x - -4) < 1e-6 && Math.abs(shriek[0]!.at!.z - -77) < 1e-6, 'from where it stands');
  assert.deepEqual(r.held.get('signals_operator'), { x: -0.9, y: 32, z: -73 }, 'the operator still stands');
  r.wiring.dispose();
});

test('the one shot starts, and the power coming back clears every one still up, coming or standing', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'breakers', silent: false });
  r.events.emit('signals:wake', { ids: ['signals_operator', 'signals_staff_1'], stand: true });
  r.events.emit('signals:dark_ready', {});
  r.events.emit('enemy:hit', { id: 'signals_operator', region: 'torso', amount: 20, severed: null, killed: false, weakSpot: false, by: 'player' });
  r.run(0.4);
  assert.deepEqual(r.free(), ['signals_operator']);
  // ep03-rootworks-to-relay D5: reaching the office exit clears the danger, so Mina can come out.
  r.events.emit('signals:step', { step: 'powered', silent: false });
  // Reaching the bridge immediately cannot cancel the outstanding cleanup.
  r.events.emit('signals:hale', { state: 'talk', silent: false });
  r.run(2);
  assert.deepEqual([...r.gone].sort(), ['signals_operator', 'signals_staff_1']);
  assert.equal(r.list.filter((e) => e.alive).length, 0);
  r.events.emit('signals:step', { step: 'powered', silent: true });
  r.run(2);
  assert.equal(r.gone.length, 2, 'a restore clears nobody twice');
  r.wiring.dispose();
});

test('kept waiting in the Exchange, they come one by one; a restore stands nobody', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'breakers', silent: false });
  r.events.emit('signals:wake', { ids: ['signals_operator', 'signals_staff_1'], stand: true });
  r.events.emit('signals:dark_ready', {});
  r.run(10);
  assert.deepEqual(r.free(), [], 'not while he stays in the hall');
  r.view.room = 'E02_signals_exchange';
  r.view.feet = { x: -6, y: 32, z: -73 };
  r.run(4.5);
  assert.deepEqual(r.free(), []);
  r.run(1.2);
  assert.equal(r.free().length, 1);
  r.run(3);
  assert.equal(r.free().length, 2);
  r.held.clear();
  r.events.emit('signals:step', { step: 'breakers', silent: true });
  r.events.emit('signals:dark_ready', {});
  r.run(20);
  assert.deepEqual(r.free(), []);
  r.wiring.dispose();
});

test('the phone and score cut on impact and disposal releases unfinished playback', () => {
  const { events, loops, wiring } = rig();
  events.emit('signals:phone', { cue: 'ring' });
  assert.deepEqual([...loops], ['officePhone']);
  events.emit('signals:phone', { cue: 'music' });
  assert.ok(loops.has('conservatoryDread'));
  events.emit('signals:phone', { cue: 'impact' });
  assert.equal(loops.size, 0);
  events.emit('signals:phone', { cue: 'ring' });
  wiring.dispose();
  assert.equal(loops.size, 0);
});
