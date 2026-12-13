import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventName } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import dialogue from '../data/episodes/ep03/dialogue/conservatory.json' with { type: 'json' };
import wing from '../data/episodes/ep03/dialogue/signals_wing.json' with { type: 'json' };
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };
import { highlightHits, targetRoom } from '../data/highlights.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { objectivesValidator } from '../data/types/objectives.ts';
import { ObjectiveTracker, type Flags, type LooseBus } from '../ui/objectives.ts';
import { createConservatoryEncounter } from '../world/setpieces/conservatoryEncounter.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';

const LEVEL = readLevel('stairwell') as LevelData;
const defs = validate(objectivesValidator(new Set([...dialogue.lines, ...wing.lines].map((l) => l.id))), objectives, 'data/episodes/ep03/objectives.json');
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

test('the solo route uses resolvable markers without timed dialogue or optional controls', () => {
  for (const o of dome) {
    assert.ok(o.required);
    assert.ok(targetRoom(LEVEL, o.target!), o.id);
    if (o.highlight) assert.ok(highlightHits(LEVEL, o.highlight).length, o.id);
    assert.deepEqual(o.hints ?? [], []);
  }
});

test('one objective from the first live step through the airlock', () => {
  const r = rig();
  r.events.emit('conservatory:restore', { state: 'stealth' });
  assert.deepEqual(r.required(), ['obj_cons_lights']);
  r.events.emit('conservatory:use', { machine: 'console' });
  assert.deepEqual(r.required(), ['obj_cons_descent']);
  r.stand('cons_basin');
  assert.deepEqual(r.required(), ['obj_cons_filter']);
  r.stand('cons_filter');
  assert.deepEqual(r.required(), ['obj_cons_tank_reach']);
  r.stand('cons_tank');
  assert.deepEqual(r.required(), ['obj_cons_valve']);
  r.events.emit('conservatory:use', { machine: 'tank' });
  assert.deepEqual(r.required(), ['obj_cons_breaker']);
  r.stand('cons_breaker', 60);
  r.events.emit('conservatory:use', { machine: 'breaker' });
  r.stand('cons_breaker', 3);
  assert.deepEqual(r.required(), ['obj_cons_escape']);
  r.events.emit('conservatory:airlock_entered', {});
  assert.deepEqual(r.required(), []);
  assert.deepEqual(r.optional(), []);
  r.dispose();
});

test('every stealth checkpoint resumes with its step\'s one objective, from a fresh jump and after a death', () => {
  const cases = [
    [{ state: 'stealth', step: 'lights' }, 'obj_cons_lights'],
    [{ state: 'stealth', step: 'tank' }, 'obj_cons_descent'],
    [{ state: 'stealth', step: 'tank', route: 'basin' }, 'obj_cons_filter'],
    [{ state: 'stealth', step: 'tank', route: 'filter' }, 'obj_cons_tank_reach'],
    [{ state: 'cleared', body: true }, 'obj_cons_escape'],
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
