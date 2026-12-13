// The Signals wing's objectives against the set piece that drives them (openspec ep03-left-outside D13): every id they name
// exists, and one required task is active at a time from the hall to Hale's door and from every checkpoint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventName } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import conservatory from '../data/episodes/ep03/dialogue/conservatory.json' with { type: 'json' };
import wing from '../data/episodes/ep03/dialogue/signals_wing.json' with { type: 'json' };
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };
import { highlightHits, targetRoom } from '../data/highlights.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { objectivesValidator } from '../data/types/objectives.ts';
import { ObjectiveTracker, type Flags, type LooseBus } from '../ui/objectives.ts';
import { signalsWing } from '../world/setpieces/signalsWing.ts';
import { CALL_LINES } from '../world/setpieces/signalsWing/steps.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { signalsRestoreForCheckpoint } from './stairwellCheckpoints.ts';

const LEVEL = readLevel('stairwell') as LevelData;
const LINES = new Set([...conservatory.lines, ...wing.lines].map((l) => l.id));
const defs = validate(objectivesValidator(LINES), objectives, 'data/episodes/ep03/objectives.json');
const mine = Object.values(defs).filter((o) => /^(obj|opt)_sig_/.test(o.id));

function rig() {
  const events = new EventBus();
  const stage = new THREE.Group();
  const level = {
    events,
    roomGroup: () => new THREE.Group(),
    stageGroup: () => stage,
    anchor: () => ({ pos: new THREE.Vector3(-8, 32, -75), yaw: 0 }),
    setLight: () => true,
    setPropTransform: () => true,
    onScreen: () => false,
    seen: () => false,
  } as unknown as SetPieceLevel;
  const flags: Flags = {};
  const bus: LooseBus = { on: (n, fn) => events.on(n as EventName, fn as never), emit: (n, p) => events.emit(n as EventName, (p ?? {}) as never) };
  const tracker = new ObjectiveTracker(defs, () => flags, bus);
  const inst = signalsWing.attach(level)!;
  const ids = (required: boolean): string[] => tracker.active().filter((o) => o.required === required).map((o) => o.id).sort();
  return { events, tracker, ids, dispose: () => inst.dispose() };
}

test('every objective of the wing has a target in the level, and every glow names one prop', () => {
  assert.equal(mine.filter((o) => o.required).length, 9);
  for (const o of mine) {
    assert.ok(targetRoom(LEVEL, o.target!), `${o.id}: ${o.target}`);
    if (o.highlight) assert.equal(highlightHits(LEVEL, o.highlight).length, 1, `${o.id}: ${o.highlight}`);
    for (const id of (o.hints ?? []).flat()) assert.ok(id.startsWith('sig_hint_'), id);
  }
});

test('one required objective at a time from the hall to the relay', () => {
  const r = rig();
  r.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
  assert.deepEqual(r.ids(true), [], 'the blast alone does not point at Signals (ep03-rootworks-to-relay D5)');
  r.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Skybridge Airlock' });
  assert.deepEqual(r.ids(true), ['obj_sig_wing'], 'the reunion points through Signals');
  r.events.emit('signals:entered', {});
  assert.deepEqual(r.ids(true), ['obj_sig_board']);
  const last = CALL_LINES[CALL_LINES.length - 1]!;
  for (const line of CALL_LINES.filter((l) => l !== last)) {
    r.events.emit('signals:use', { what: 'line', id: line });
    r.events.emit('signals:call_done', { line });
  }
  assert.deepEqual(r.ids(true), ['obj_sig_line7'], 'six patched: the held calls are done, line 07 is next');
  r.events.emit('signals:use', { what: 'line', id: last });
  r.events.emit('signals:call_done', { line: last });
  assert.deepEqual(r.ids(true), ['obj_sig_knock']);
  r.events.emit('signals:patient_seen', {});
  assert.deepEqual(r.ids(true), ['obj_sig_mina']);
  r.events.emit('signals:use', { what: 'mina' });
  r.events.emit('signals:stitched', {});
  assert.deepEqual(r.ids(true), ['obj_sig_elias']);
  r.events.emit('signals:friend_dead', {});
  assert.deepEqual(r.ids(true), []);
  r.events.emit('signals:office_exit', {});
  assert.deepEqual(r.ids(true), [], 'the office exit before the aftermath is over does nothing');
  r.events.emit('signals:aftermath_over', {});
  assert.deepEqual(r.ids(true), ['obj_sig_breaker_hall']);
  r.events.emit('signals:office_exit', {});
  r.events.emit('signals:use', { what: 'breaker', id: 'office' });
  assert.deepEqual(r.ids(true), ['obj_sig_breaker_hall'], 'no old breaker, nor the exit, stands in for the transfer');
  r.events.emit('signals:use', { what: 'breaker', id: 'hall' });
  assert.deepEqual(r.ids(true), ['obj_sig_dark_cross'], 'only the crossing remains, with no breaker markers');
  r.events.emit('signals:use', { what: 'breaker', id: 'hall' });
  assert.deepEqual(r.ids(true), ['obj_sig_dark_cross'], 'a repeat changes nothing');
  r.events.emit('signals:office_exit', {});
  assert.deepEqual(r.ids(true), ['obj_sig_cross']);
  assert.deepEqual(r.ids(false), []);
  r.events.emit('relay:gallery_entered', {});
  assert.deepEqual(r.ids(true), []);
  r.dispose();
});

test('the way into the wing is marked on the airlock’s Signals door, starts at the reunion and ends on entering', () => {
  assert.equal(defs['obj_sig_wing']?.target, 'door:D_B01E_E01');
  const r = rig();
  r.events.emit('checkpoint:reached', { id: 'cp_signals_entry', label: 'x' });
  assert.equal(r.tracker.state('obj_sig_wing'), null, 'another checkpoint does not start it');
  r.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
  assert.equal(r.tracker.state('obj_sig_wing'), null, 'nor the blast');
  r.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Skybridge Airlock' });
  assert.equal(r.tracker.state('obj_sig_wing'), 'active');
  r.events.emit('signals:entered', {});
  assert.equal(r.tracker.state('obj_sig_wing'), 'done');
  assert.deepEqual(r.ids(true), ['obj_sig_board']);
  r.dispose();
});

test('the guard’s pistol is marked while it can be taken, and off the list once it is in hand by the fight', () => {
  const r = rig();
  const offer = (offered: boolean): void => r.events.emit('signals:pistol', { shown: offered, offered });
  offer(false);
  assert.deepEqual(r.ids(false), []);
  offer(true);
  assert.deepEqual(r.ids(false), ['opt_sig_pistol']);
  offer(false);
  assert.equal(r.tracker.state('opt_sig_pistol'), null, 'walked past: dropped, not done');
  offer(true);
  r.events.emit('signals:use', { what: 'pistol' });
  offer(false);
  assert.equal(r.tracker.state('opt_sig_pistol'), 'done');
  r.dispose();
});

test('a restore at the reunion airlock shows the way into the wing', () => {
  const r = rig();
  // As the jump or a load does: the airlock restores, the checkpoint is reached, the wing restores to its sealed start.
  r.events.emit('signals:restore', signalsRestoreForCheckpoint('cp_skybridge_airlock'));
  r.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Skybridge Airlock' });
  assert.deepEqual(r.ids(true), ['obj_sig_wing']);
  r.dispose();
});

test('every checkpoint of the wing resumes with its one objective, and again after a death', () => {
  const cases = { cp_signals_entry: 'obj_sig_board', cp_signals_patient: 'obj_sig_mina', cp_signals_friend: 'obj_sig_elias', cp_signals_breakers: 'obj_sig_breaker_hall', cp_signals_powered: 'obj_sig_cross', cp_skybridge_entry: 'obj_sig_cross' };
  for (const [cp, want] of Object.entries(cases)) {
    const r = rig();
    for (const when of ['from a load', 'after a death']) {
      r.events.emit('signals:restore', signalsRestoreForCheckpoint(cp));
      assert.deepEqual(r.ids(true), [want], `${cp} ${when}`);
    }
    r.dispose();
  }
});

test('a gallery restore completes the crossing without replaying the gallery trigger', () => {
  for (const cp of ['cp_relay_gallery', 'cp_relay_post_flood']) {
    const r = rig();
    r.events.on('relay:gallery_entered', () => assert.fail('the restore must not restart the confrontation'));
    r.events.emit('signals:restore', signalsRestoreForCheckpoint('cp_relay_door'));
    assert.deepEqual(r.ids(true), ['obj_sig_cross']);
    r.events.emit('signals:restore', signalsRestoreForCheckpoint(cp));
    assert.deepEqual(r.ids(true), [], cp);
    r.dispose();
  }
});

test('nothing the story needs is optional: only the guard’s pistol may be left undone', () => {
  assert.deepEqual(mine.filter((o) => !o.required).map((o) => o.id), ['opt_sig_pistol']);
  for (const id of ['obj_sig_wing', 'obj_sig_board', 'obj_sig_line7', 'obj_sig_knock', 'obj_sig_mina', 'obj_sig_elias', 'obj_sig_breaker_hall', 'obj_sig_dark_cross', 'obj_sig_cross']) {
    assert.equal(defs[id]?.required, true, id);
  }
});
