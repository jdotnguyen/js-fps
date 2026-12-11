// The Conservatory's objectives against the encounter that drives them (openspec ep03-conservatory-blackout D10): every id
// they name exists, one required task is active at a time through the whole stealth and from every checkpoint, and the
// optional ones go quietly once the tank has blown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventName } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import dialogue from '../data/episodes/ep03/dialogue/conservatory.json' with { type: 'json' };
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };
import { highlightHits, targetRoom } from '../data/highlights.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { objectivesValidator } from '../data/types/objectives.ts';
import { ObjectiveTracker, type Flags, type LooseBus } from '../ui/objectives.ts';
import { createConservatoryEncounter } from '../world/setpieces/conservatoryEncounter.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';

const LEVEL = readLevel('stairwell') as LevelData;
const defs = validate(objectivesValidator(new Set(dialogue.lines.map((l) => l.id))), objectives, 'data/episodes/ep03/objectives.json');
const dome = Object.values(defs).filter((o) => /^(obj|opt)_cons_/.test(o.id));

function rig() {
  const events = new EventBus();
  const anchors = new Map(LEVEL.rooms.flatMap((r) => r.anchors ?? []).map((a) => [a.id, a.pos as [number, number, number]]));
  const level = {
    events,
    setLight: () => true,
    roomGroup: () => new THREE.Group(),
    anchor: (id: string) => (anchors.has(id) ? { pos: new THREE.Vector3(...anchors.get(id)!), yaw: 0 } : null),
  } as unknown as SetPieceLevel;
  const flags: Flags = {};
  const bus: LooseBus = { on: (n, fn) => events.on(n as EventName, fn as never), emit: (n, p) => events.emit(n as EventName, (p ?? {}) as never) };
  const tracker = new ObjectiveTracker(defs, () => flags, bus);
  const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
  const required = (): string[] => tracker.active().filter((o) => o.required).map((o) => o.id);
  const optional = (): string[] => tracker.active().filter((o) => !o.required).map((o) => o.id);
  const stand = (anchor: string, seconds = 0.1): void => {
    const [x, y, z] = anchors.get(anchor)!;
    for (let t = 0; t < seconds; t += 0.05) inst.update?.(0.05, { x, y, z });
  };
  return { events, flags, tracker, required, optional, stand, dispose: () => inst.dispose() };
}

test('every dome objective has a target and a glow in the dome, and the required ones two hints of Giles\'s', () => {
  assert.equal(dome.filter((o) => o.required).length, 4);
  assert.equal(dome.filter((o) => !o.required).length, 2);
  for (const o of dome) {
    assert.equal(targetRoom(LEVEL, o.target!), 'C01_conservatory', `${o.id}: ${o.target}`);
    assert.deepEqual(highlightHits(LEVEL, o.highlight!).map((h) => h.room), ['C01_conservatory'], `${o.id}: ${o.highlight}`);
    if (!o.required) continue;
    const hints = (o.hints ?? []).flat();
    assert.equal(hints.length, 2, o.id);
    for (const id of hints) {
      const line = dialogue.lines.find((l) => l.id === id)!;
      assert.equal(line.speaker, 'engineer');
      // The session says these from where he hides, by this prefix.
      assert.ok(id.startsWith('cons_hint_'), id);
    }
  }
});

test('one required objective at a time from the first step to the blast; the optional ones close without a word', () => {
  const r = rig();
  const announced: string[] = [];
  r.events.on('objective:done', (e) => announced.push(e.id));
  r.events.emit('conservatory:restore', { state: 'stealth' });
  assert.deepEqual(r.required(), ['obj_cons_lights']);
  assert.deepEqual(r.optional(), []);
  r.events.emit('conservatory:use', { machine: 'console' });
  assert.deepEqual(r.required(), ['obj_cons_tank_reach']);
  assert.deepEqual(r.optional(), ['opt_cons_box', 'opt_cons_irrigation']);
  r.stand('cons_tank');
  assert.deepEqual(r.required(), ['obj_cons_valve']);
  r.events.emit('conservatory:use', { machine: 'irrigation_valve' });
  assert.deepEqual(r.optional(), ['opt_cons_box']);
  r.events.emit('conservatory:use', { machine: 'tank' });
  assert.deepEqual(r.required(), ['obj_cons_breaker']);
  r.stand('cons_breaker', 60);
  r.events.emit('conservatory:use', { machine: 'breaker' });
  assert.deepEqual(r.required(), []);
  r.stand('cons_breaker', 3);
  assert.deepEqual(r.optional(), []);
  assert.equal(r.tracker.state('opt_cons_box'), null, 'dropped, not done');
  assert.ok(!announced.includes('opt_cons_box'));
  r.dispose();
});

test('every stealth checkpoint resumes with its step\'s one objective, from a fresh jump and after a death', () => {
  const cases = [
    [{ state: 'stealth', step: 'lights' }, 'obj_cons_lights'],
    [{ state: 'stealth', step: 'tank' }, 'obj_cons_tank_reach'],
    [{ state: 'stealth', step: 'tank', tankReached: true }, 'obj_cons_valve'],
  ] as const;
  for (const [payload, want] of cases) {
    const r = rig();
    r.events.emit('conservatory:restore', { ...payload });
    assert.deepEqual(r.required(), [want]);
    r.events.emit('conservatory:restore', { ...payload });
    assert.deepEqual(r.required(), [want], 'again after a death');
    r.dispose();
  }
});
