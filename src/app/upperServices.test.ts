import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireUpperServices } from './upperServices.ts';

function setup(flags: Flags = {}) {
  const events = new EventBus();
  const doors = new Map<string, string>();
  const lights = new Map<string, string>();
  const checkpoints: string[] = [];
  const interactions = new Interactions();
  const squad: SetPieceEnemy[] = [];
  const spawned: string[] = [];
  const removed: string[] = [];
  let room = 'U24';
  const enter = (id: string) => {
    room = id;
    services.update(1 / 60);
  };
  const services = wireUpperServices({
    events, interactions, game: { flags }, player: { alive: true, body: new Vector3(14, 4, 0) },
    level: {
      currentRoomId: () => room,
      anchor: (id: string) => ({ pos: id === 'u24_extractor' ? new Vector3(2.47, 5.4, -1.45) : new Vector3(24, 5.4, 9.47) }),
      setDoor: (id: string, state: string) => doors.set(id, state),
      setLight: (id: string, pattern: string) => lights.set(id, pattern),
    },
    enemies: {
      spawn(_kind: string, _pos: Vector3, _yaw: number, { id }: { id: string }) {
        spawned.push(id);
        return { id, alive: true, hunt() {}, errand() {}, remove() { removed.push(id); } };
      },
    },
    checkpoint: (id: string) => checkpoints.push(id),
    sound() {},
  } as unknown as UpperSession, flags.ud_split ? undefined : squad);
  const tap = (x: number, z: number, dx: number, dz: number) =>
    interactions.update(1 / 60, new Vector3(x, 5.68, z), new Vector3(dx, 0, dz), true, true, true)?.id;
  return {
    doors, lights, events, checkpoints, enter, squad, services, flags, spawned, removed,
    cut: () => tap(3.4, -1.45, -1, 0),
    bypass: () => tap(8.7, 8, 1, 0),
    link: () => tap(24, 8.4, 0, 1),
  };
}

test('the inspection pane shows one persistent guard without drawing fire through the glass', () => {
  const s = setup();
  s.enter('U06');
  s.enter('U06');
  assert.deepEqual(s.spawned, ['u26_wireman']);
  assert.equal(s.squad.length, 0);
  s.enter('U24');
  s.cut();
  s.enter('U25');
  s.enter('U26');
  assert.equal(s.spawned.filter(id => id === 'u26_wireman').length, 1);
  assert.equal(s.squad.filter(e => e.id === 'u26_wireman').length, 1);
  s.services.dispose();
  const skipped = setup();
  skipped.enter('U06');
  skipped.services.dispose();
  assert.deepEqual(skipped.removed, ['u26_wireman']);
});

test('the extractor trades illumination for access and the workshop checkpoint preserves the return loop independently of the key and sighting', () => {
  const s = setup();
  s.enter('U25');
  s.bypass();
  assert.equal(s.doors.get('D_U25_U26'), 'locked');
  s.enter('U24');
  assert.equal(s.cut(), 'ud_extractor');
  assert.equal(s.doors.get('D_U25_U26'), 'open');
  assert.equal(s.lights.get('ud_u24_fan'), 'off');
  assert.equal(s.doors.get('D_U06_U26'), 'locked');
  s.cut();
  assert.equal(s.doors.get('D_U25_U26'), 'locked');
  assert.equal(s.lights.get('ud_u24_fan'), 'steady');
  s.cut();
  s.enter('U26');
  assert.equal(s.link(), 'ud_reserve_override');
  assert.equal(s.link(), undefined);
  assert.equal(s.flags.ud_override, true);
  assert.deepEqual(s.checkpoints, ['cp_ud_workshop']);
  for (const id of ['ud_key', 'ud_window', 'ud_open', 'ud_split']) assert.ok(!s.flags[id]);
  s.services.dispose();
  assert.equal(s.link(), undefined);
  const restored = setup({ ...s.flags });
  assert.equal(restored.lights.get('ud_u24_fan'), 'off');
  restored.cut();
  for (const id of ['D_U25_U26', 'D_U06_U26']) assert.equal(restored.doors.get(id), 'open');
  restored.services.dispose();
});

test('the manual release draws reinforcements into Katie’s target list once, including across reloads', () => {
  const s = setup({ ud_key: true });
  s.enter('U25');
  assert.equal(s.bypass(), 'ud_workshop_bypass');
  s.enter('U25');
  s.enter('U26');
  assert.equal(s.doors.get('D_U25_U26'), 'open');
  assert.equal(s.lights.get('ud_u24_fan'), 'steady');
  assert.equal(s.squad.filter(actor => actor.id === 'u25_stockman').length, 1);
  s.events.emit('enemy:died', { id: 'u25_stockman', variant: 'shambler', group: null, x: 8, y: 4, z: 7, by: 'player' });
  s.services.dispose();
  const restored = setup({ ...s.flags });
  restored.enter('U25');
  assert.equal(restored.doors.get('D_U25_U26'), 'open');
  assert.ok(!restored.squad.some(actor => actor.id === 'u25_stockman'));
  restored.services.dispose();
});

test('a solo return refreshes an overloaded Operations board without moving the checkpoint back to quarters', () => {
  const s = setup({ ud_split: true, ud_workshop_open: true, ud_motor: true, ud_card: true, ud_transfer: true, ud_reserve: true, ud_sump: true });
  let ready = false;
  s.events.on('upper:power', state => { ready = state.ready; });
  s.enter('U26');
  s.link();
  assert.equal(ready, true);
  assert.deepEqual(s.checkpoints, []);
  s.services.dispose();
});
