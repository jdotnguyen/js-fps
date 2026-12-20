import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventMap, type EventName } from '../../../core/events.ts';
import { DARK_SCENE_LIMIT_S, DARK_STANDING, SIGNALS_STAFF, signalsWing } from '../signalsWing.ts';
import type { SetPieceLevel } from '../types.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { CALL_LINES } from './steps.ts';

// openspec ep03-left-outside D1, D4, D7-D9, D12: the Signals wing's set piece.

function rig() {
  const events = new EventBus();
  const log: Array<[string, unknown]> = [];
  const stage = new THREE.Group();
  const view = { operator: false, office: false };
  const doors = new Map<string, string>();
  const lamps = new Map<string, string>();
  const ambient = new Map<string, string | null>();
  const armed = { armed: false, open: [] as readonly string[] };
  const level = {
    id: 'stairwell',
    events,
    roomGroup: () => new THREE.Group(),
    stageGroup: () => stage,
    anchor: (id: string) => ({ signals_op_seat: { pos: new THREE.Vector3(-8, 32, -75.36), yaw: Math.PI }, signals_waiting_door: { pos: new THREE.Vector3(-14, 32, -80), yaw: 0 } })[id] ?? null,
    setLight: (id: string, pattern: string) => {
      lamps.set(id, pattern);
      return true;
    },
    setAmbient: (room: string, preset: string | null) => {
      ambient.set(room, preset);
      return true;
    },
    setPropTransform: () => true,
    onScreen: (p: { y: number }) => p.y > 33 ? view.operator : view.office,
    seen: () => view.operator,
  } as unknown as SetPieceLevel;
  const watch = <K extends EventName>(name: K): void => void events.on(name, ((p: EventMap[K]) => log.push([name, p])) as never);
  for (const n of ['signals:step', 'signals:call', 'signals:operator', 'signals:wake', 'signals:finish', 'signals:hale', 'signals:duct_at', 'signals:dark', 'signals:dark_ready', 'checkpoint:reached'] as const) watch(n);
  events.on('signals:door', ({ id, state }) => void doors.set(id, state));
  events.on('signals:breakers', (e) => void Object.assign(armed, { armed: e.armed, open: e.open ?? [] }));
  const inst = signalsWing.attach(level)!;
  inst.setActors?.({ feet: (id) => (SIGNALS_STAFF.includes(id) ? { x: -4 - SIGNALS_STAFF.indexOf(id), y: 32, z: -74 } : null) });
  const feet = { x: 4, y: 32, z: -72 };
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.05) inst.update?.(0.05, feet);
  };
  const of = (name: string): unknown[] => log.filter(([n]) => n === name).map(([, p]) => p);
  const step = (): string => (of('signals:step').at(-1) as { step: string }).step;
  const use = (what: EventMap['signals:use']['what'], id?: number | string): void => events.emit('signals:use', id === undefined ? { what } : { what, id });
  const call = (line: number): void => {
    use('line', line);
    events.emit('signals:call_done', { line: line as 1 });
  };
  return { events, inst, stage, view, doors, lamps, ambient, armed, feet, run, of, step, use, call, log };
}
const ids = (p: unknown[]): string[] => p.map((x) => (x as { id: string }).id);

test('the wing plays from the hall to Hale’s door, each checkpoint once and in order', () => {
  const r = rig();
  r.inst.reset?.();
  assert.equal(r.doors.get('D_B01E_B01'), 'locked');
  r.events.emit('signals:entered', {});
  for (const l of CALL_LINES) r.call(l);
  assert.equal(r.step(), 'knocking');
  assert.equal(r.doors.get('D_E02_E04'), 'closed');
  r.events.emit('signals:patient_seen', {});
  r.use('mina');
  assert.equal(r.step(), 'stitching');
  r.events.emit('signals:stitched', {});
  r.events.emit('signals:friend_dead', {});
  r.events.emit('signals:aftermath_over', {});
  assert.equal(r.step(), 'breakers');
  r.run(0.1);
  assert.equal(r.doors.get('D_E02_E04'), 'locked', 'Mina is shut in with the staff outside');
  for (const b of ['office', 'exchange']) r.use('breaker', b);
  r.events.emit('signals:office_exit', {});
  assert.equal(r.step(), 'breakers', 'no old breaker, and no office exit before the transfer, does anything');
  r.use('breaker', 'hall');
  assert.equal(r.step(), 'breakers', 'the transfer alone does not bring the power back');
  r.events.emit('signals:office_exit', {});
  assert.equal(r.step(), 'powered', 'the office exit in the dark does (ep03-rootworks-to-relay D5)');
  r.events.emit('signals:office_exit', {});
  assert.equal(r.doors.get('D_B01E_B01'), 'open');
  assert.equal(r.doors.get('D_E02_E04'), 'open');
  r.events.emit('relay:skybridge_entered', {});
  assert.equal(r.doors.get('D_B01_H01'), 'locked');
  r.events.emit('signals:hale_talk_over', {});
  assert.equal(r.doors.get('D_B01_H01'), 'locked', 'the lock’s own scene comes first');
  r.events.emit('signals:hale_opened', {});
  assert.equal(r.doors.get('D_B01_H01'), 'open');
  assert.deepEqual(ids(r.of('checkpoint:reached')), ['cp_signals_entry', 'cp_signals_patient', 'cp_signals_friend', 'cp_signals_breakers', 'cp_signals_powered', 'cp_relay_door']);
  r.inst.dispose();
});

test('nothing out of turn does anything', () => {
  const r = rig();
  r.inst.reset?.();
  r.log.length = 0;
  r.use('line', 1);
  r.use('mina');
  r.use('breaker', 'hall');
  r.events.emit('signals:patient_seen', {});
  r.events.emit('signals:stitched', {});
  r.events.emit('signals:friend_dead', {});
  r.events.emit('relay:skybridge_entered', {});
  r.events.emit('signals:hale_talk_over', {});
  r.run(2);
  assert.deepEqual(r.log, []);
  r.inst.dispose();
});

test('a call cut off by the next does not end the next; a call nobody answers still ends', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'calls', hale: 'shut' });
  r.use('line', 1);
  r.use('line', 2);
  r.events.emit('signals:call_done', { line: 1 });
  for (const l of [3, 4, 5, 6]) r.call(l);
  r.use('line', 7);
  assert.equal(r.step(), 'calls');
  r.run(25);
  assert.equal(r.step(), 'knocking');
  r.inst.dispose();
});

test('the operator changes only behind the player’s back, and faces the board before he can get up', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'calls', hale: 'shut' });
  const changes = (): number => (r.of('signals:operator').at(-1) as { changes: number }).changes;
  r.call(1);
  r.run(3);
  assert.equal(changes(), 0, 'never seen yet');
  r.view.operator = true;
  r.run(3);
  assert.equal(changes(), 0, 'in view');
  r.view.operator = false;
  r.run(1);
  assert.equal(changes(), 1);
  r.run(5);
  assert.equal(changes(), 1, 'one for each look');
  for (const l of [2, 3, 4, 5, 6, 7]) r.call(l);
  r.events.emit('signals:patient_seen', {});
  r.view.operator = true;
  r.run(2);
  assert.equal(changes(), 1);
  r.view.operator = false;
  r.run(0.2);
  assert.equal(changes(), 4);
  r.inst.dispose();
});

test('the Exchange’s dead stand up unseen once the lamps are out, two more on the crossing, and nobody twice', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  r.events.emit('signals:office_entered', {});
  assert.equal(r.of('signals:wake').length, 0, 'the office before the transfer wakes nobody');
  r.use('breaker', 'hall');
  r.run(0.3);
  r.events.emit('signals:office_entered', {});
  assert.equal(r.of('signals:wake').length, 0, 'nobody while the lamps are still dying');
  r.run(5);
  assert.deepEqual(r.of('signals:wake'), [{ ids: DARK_STANDING, stand: true }], 'the operator and the Exchange’s own, standing');
  r.events.emit('signals:dark_ready', {});
  r.events.emit('signals:dark_ready', {});
  for (let i = 0; i < 3; i++) r.events.emit('signals:office_entered', {});
  r.run(0.2);
  const woken = r.of('signals:wake') as Array<{ ids: string[]; stand?: boolean }>;
  assert.deepEqual(woken.map((w) => [w.ids.length, w.stand === true]), [[6, true], [2, false]]);
  assert.ok(woken[0]!.ids.includes('signals_operator'));
  assert.equal(new Set(woken.flatMap((w) => w.ids)).size, 8, 'one of the office’s dead stays down');
  r.inst.dispose();
});

test('office entry uses current feet, waits for control and clearance, and cancels pending rises on power', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  r.use('breaker', 'hall');
  r.run(1);
  r.events.emit('signals:office_entered', {});
  r.run(1);
  assert.equal(r.of('signals:wake').length, 1, 'only the Exchange during the protected scene');
  r.events.emit('signals:dark_ready', {});
  r.events.emit('signals:office_entered', {});
  Object.assign(r.feet, { x: -9, z: -74 });
  r.run(0.1);
  assert.equal(r.of('signals:wake').length, 1, 'all three too close this frame');
  r.view.office = true;
  r.feet.x = -6.9;
  r.run(0.2);
  assert.equal(r.of('signals:wake').length, 1, 'watching them');
  r.view.office = false;
  r.run(0.2);
  assert.deepEqual(r.of('signals:wake')[1], { ids: ['signals_staff_7'] }, 'one clear, no second entry needed');
  r.events.emit('signals:office_exit', {});
  r.feet.x = 2;
  r.events.emit('signals:office_entered', {});
  r.run(1);
  assert.equal(r.of('signals:wake').length, 2, 'unused slot cancelled');
  r.inst.dispose();
});

test('the transfer is the only control; it puts every lamp of the wing out, without taking a light away', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  const wing = ['signals_hall_l0', 'signals_ex_board', 'signals_ex_desk', 'signals_ex_west', 'signals_office_l0', 'signals_office_l1', 'signals_wait_l0', 'signals_wait_l1', 'signals_wait_glass'];
  const lit = [...r.lamps.keys()].sort();
  assert.deepEqual(r.armed, { armed: true, open: ['hall'] });
  for (const id of wing) assert.equal(r.lamps.get(id), 'steady', id);
  r.log.length = 0;
  r.use('breaker', 'hall');
  assert.deepEqual(r.of('signals:dark'), [{ dark: true, silent: false }], 'the surge starts the flashlight scene');
  assert.deepEqual(r.armed, { armed: true, open: [] }, 'engaged once: nothing more to engage');
  r.run(1);
  for (const id of wing) assert.equal(r.lamps.get(id), 'off', id);
  assert.deepEqual([...r.lamps.keys()].sort(), lit, 'the same lights, switched, none added or removed');
  assert.deepEqual([...r.ambient.values()], ['dark', 'dark', 'dark', 'dark'], 'and the rooms’ fill with them');
  r.use('breaker', 'hall');
  r.events.emit('signals:office_entered', {});
  r.run(2);
  for (const id of wing) assert.equal(r.lamps.get(id), 'off', `${id} stays out until the office exit`);
  r.events.emit('signals:office_exit', {});
  assert.equal(r.step(), 'powered');
  r.run(2);
  for (const id of wing) assert.equal(r.lamps.get(id), 'steady', `${id} back with the power`);
  assert.deepEqual([...r.ambient.values()], [null, null, null, null]);
  assert.equal(r.of('signals:dark').at(-1) && (r.of('signals:dark').at(-1) as { dark: boolean }).dark, false);
  r.inst.dispose();
});

test('dying in the dark puts the wing back lit, with the transfer to engage again and the scene to play again', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  r.use('breaker', 'hall');
  r.run(1);
  r.events.emit('signals:dark_ready', {});
  r.events.emit('signals:office_entered', {});
  r.run(1);
  const woken = r.of('signals:wake').length;
  r.log.length = 0;
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  assert.equal(r.step(), 'breakers');
  assert.deepEqual(r.of('signals:dark'), [{ dark: false, silent: true }]);
  assert.equal(r.lamps.get('signals_hall_l0'), 'steady');
  assert.equal(r.lamps.get('signals_wait_l0'), 'steady');
  assert.deepEqual(r.armed, { armed: true, open: ['hall'] });
  assert.equal(r.doors.get('D_B01E_B01'), 'locked');
  r.use('breaker', 'hall');
  assert.deepEqual(r.of('signals:dark').at(-1), { dark: true, silent: false }, 'the scene again');
  r.run(1);
  const again = r.of('signals:wake').map((w) => (w as { ids: string[] }).ids);
  assert.deepEqual(again, [DARK_STANDING], 'the dead lay where they were, and stand again, the operator with them');
  assert.equal(woken, 2);
  r.inst.dispose();
});

test('should the flashlight scene never end, it counts as over all the same, once', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  r.use('breaker', 'hall');
  r.run(DARK_SCENE_LIMIT_S - 1);
  assert.equal(r.of('signals:dark_ready').length, 0);
  r.run(2);
  assert.equal(r.of('signals:dark_ready').length, 1);
  r.run(DARK_SCENE_LIMIT_S + 2);
  assert.equal(r.of('signals:dark_ready').length, 1, 'once');
  assert.equal(r.of('signals:wake').length, 1, 'and nobody more gets up for it');
  r.inst.dispose();
});

test('before the hall breaker the restore before it is lit, and loading past the power leaves it lit', () => {
  const r = rig();
  for (const step of ['calls', 'friend', 'aftermath', 'breakers', 'powered'] as const) {
    r.events.emit('signals:restore', { step, hale: 'shut' });
    assert.equal(r.lamps.get('signals_ex_desk'), 'steady', step);
    assert.equal((r.of('signals:dark').at(-1) as { dark: boolean }).dark, false, step);
  }
  r.inst.dispose();
});

test('the fight with Elias ends by itself, with an empty pistol or with none', () => {
  for (const rounds of [0, null]) {
    const r = rig();
    r.events.emit('signals:restore', { step: 'friend', hale: 'shut' });
    r.events.emit('signals:rounds', { rounds });
    r.run(rounds === 0 ? 2 : 21);
    assert.equal(r.of('signals:finish').length, 1);
    r.run(12);
    assert.equal(r.step(), 'aftermath');
    r.inst.dispose();
  }
});

test('Hale’s door opens by 150 s whatever becomes of the talk; loading past it starts none', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'powered', hale: 'talk' });
  r.events.emit('signals:duct_start', {});
  r.run(1);
  assert.ok((r.of('signals:duct_at').at(-1) as { at: unknown }).at);
  r.run(150 - 1);
  assert.equal((r.of('signals:duct_at').at(-1) as { at: unknown }).at, null);
  assert.equal(r.doors.get('D_B01_H01'), 'open');
  r.events.emit('signals:hale_talk_over', {});
  r.events.emit('signals:hale_opened', {});
  r.run(15);
  assert.deepEqual(ids(r.of('checkpoint:reached')), ['cp_relay_door'], 'a late completion cannot reopen the door');
  r.log.length = 0;
  r.events.emit('signals:restore', { step: 'powered', hale: 'open' });
  r.run(5);
  assert.deepEqual(r.of('signals:hale'), [{ state: 'open', silent: true }]);
  assert.equal(r.doors.get('D_B01_H01'), 'closed', 'unlocked: it opens as he comes up to it');
  assert.equal(r.of('checkpoint:reached').length, 0);
  r.inst.dispose();
});

test('a skip in the middle of the dragging stops it', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'powered', hale: 'talk' });
  r.events.emit('signals:duct_start', {});
  r.run(2);
  const dust = r.stage.children[0]!;
  assert.equal(dust.visible, true);
  r.events.emit('signals:hale_talk_over', {});
  assert.equal((r.of('signals:duct_at').at(-1) as { at: unknown }).at, null);
  assert.equal(dust.visible, false, 'the skipped passage leaves no active particles');
  r.events.emit('signals:hale_opened', {});
  r.run(1);
  assert.deepEqual(ids(r.of('checkpoint:reached')), ['cp_relay_door']);
  r.inst.dispose();
});

test('the drag comes from behind a player in the middle of the bridge, passes over him and ends at the bent vent', () => {
  const room = (readLevel('stairwell') as LevelData).rooms.find((x) => x.id === 'B01_skybridge')!;
  const anchor = (id: string) => room.anchors!.find((a) => a.id === id)!.pos;
  const [, floor, mid] = anchor('skybridge_mid');
  const ahead = Math.sign(anchor('skybridge_north')[2] - mid);
  const vent = room.props!.find((p) => p.kit === 'signals_vent')!.pos;
  const r = rig();
  r.events.emit('signals:restore', { step: 'powered', hale: 'talk' });
  r.events.emit('signals:duct_start', {});
  const path: Array<{ y: number; z: number }> = [];
  for (let i = 0; i < 18; i++) {
    r.run(0.5);
    const at = (r.of('signals:duct_at').at(-1) as { at: { y: number; z: number } | null }).at;
    if (at) path.push(at);
  }
  assert.ok(path.length >= 15, 'it takes about 9 s');
  const along = path.map((p) => (p.z - mid) * ahead);
  assert.ok(along[0]! < -6, 'it starts well behind him');
  assert.ok(along.at(-1)! > 6, 'it ends well ahead of him');
  for (const p of path) assert.ok(p.y > floor + 2.5, 'always over his head');
  assert.ok(Math.abs(path.at(-1)!.z - vent[2]) < 1.5, 'it ends at the vent');
  assert.equal((r.of('signals:duct_at').at(-1) as { at: unknown }).at, null, 'then stops');
  r.inst.dispose();
});

test('the bent vent hangs open from the bridge opening, after a skip and after loading Hale’s door', () => {
  const r = rig();
  let open: boolean | null = null;
  r.events.on('signals:vent', (e) => void (open = e.open));
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  assert.equal(open, false);
  r.events.emit('signals:restore', { step: 'powered', hale: 'shut' });
  r.events.emit('relay:skybridge_entered', {});
  r.run(0.1);
  r.events.emit('signals:hale_talk_over', {});
  r.events.emit('signals:hale_opened', {});
  r.run(1);
  assert.equal(open, true, 'skipped before the dragging');
  assert.equal(r.of('signals:duct_at').length, 0);
  open = null;
  r.events.emit('signals:restore', { step: 'powered', hale: 'open' });
  r.run(1);
  assert.equal(open, true, 'cp_relay_door');
  r.inst.dispose();
});

test('the waiting room never shuts on a player still inside it', () => {
  const r = rig();
  r.events.emit('signals:restore', { step: 'friend', hale: 'shut' });
  Object.assign(r.feet, { x: -10, z: -74 });
  r.run(0.1);
  r.events.emit('signals:friend_dead', {});
  r.events.emit('signals:aftermath_over', {});
  r.run(1);
  assert.equal(r.doors.get('D_E02_E04'), 'open');
  Object.assign(r.feet, { x: -4.6, z: -73.4 });
  r.run(0.1);
  assert.equal(r.doors.get('D_E02_E04'), 'locked');
  r.inst.dispose();
});

test('dispose leaves nothing behind', () => {
  const r = rig();
  assert.equal(r.stage.children.length, 1);
  r.inst.dispose();
  assert.equal(r.stage.children.length, 0);
  r.log.length = 0;
  r.events.emit('signals:restore', { step: 'breakers', hale: 'shut' });
  r.inst.update?.(0.1);
  assert.deepEqual(r.log, []);
});

test('those who stand in the dark lie in the Exchange, and every one who gets up has a spawn group of its own', () => {
  const level = readLevel('stairwell') as LevelData;
  const room = (id: string) => level.rooms.find((r) => r.id === id)!;
  const exchange = new Set((room('E02_signals_exchange').npcs ?? []).map((n) => n.id));
  for (const id of DARK_STANDING) assert.ok(exchange.has(id), `${id} lies in the Exchange`);
  const groups = new Set(level.rooms.flatMap((r) => (r.spawns ?? []).map((s) => s.group)));
  const npcs = new Set(level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id)));
  for (const id of new Set([...DARK_STANDING, ...SIGNALS_STAFF])) {
    assert.ok(npcs.has(id), `${id} is a body in the level`);
    assert.ok(groups.has(id), `${id} has a spawn group`);
  }
});

test('the hall crossing cannot miss or repeat the phone and the first patch can interrupt it', () => {
  const r = rig();
  const cues: string[] = [];
  r.events.on('signals:phone', ({ cue }) => cues.push(cue));
  r.events.emit('signals:restore', { step: 'sealed', hale: 'shut', way: true });
  r.run(1);
  assert.deepEqual(cues, []);
  r.feet.x = 0;
  r.run(0.1);
  r.feet.x = 4;
  r.inst.update?.(0, r.feet);
  r.events.emit('signals:entered', {});
  assert.deepEqual(cues, ['ring']);
  r.call(1);
  r.run(6);
  assert.deepEqual(cues, ['ring', 'stop']);
  assert.equal(r.of('signals:call').length, 1);
  r.events.emit('signals:restore', { step: 'calls', hale: 'shut' });
  r.feet.x = 0;
  r.run(6);
  assert.equal(cues.length, 2);
  r.events.emit('signals:restore', { step: 'sealed', hale: 'shut', way: true });
  r.events.emit('signals:entered', {});
  r.run(6);
  assert.deepEqual(cues.slice(2), ['ring', 'music', 'impact', 'stop']);
  r.inst.dispose();
});
