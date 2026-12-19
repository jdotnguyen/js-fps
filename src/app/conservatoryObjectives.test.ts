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

/** The garden's objectives in the order the player meets them. */
/** Retired objectives: no flag for them may be written or left behind. */
const RETIRED: readonly string[] = ['obj_cons_lights'];

function rig(seed: Flags = {}) {
  const events = new EventBus();
  const anchors = new Map(LEVEL.rooms.flatMap((r) => r.anchors ?? []).map((a) => [a.id, a.pos as [number, number, number]]));
  const level = {
    events,
    setLight: () => true,
    roomGroup: () => new THREE.Group(),
    anchor: (id: string) => (anchors.has(id) ? { pos: new THREE.Vector3(...anchors.get(id)!), yaw: 0 } : null),
  } as unknown as SetPieceLevel;
  const flags: Flags = { ...seed };
  const bus: LooseBus = { on: (n, fn) => events.on(n as EventName, fn as never), emit: (n, p) => events.emit(n as EventName, (p ?? {}) as never) };
  const tracker = new ObjectiveTracker(defs, () => flags, bus);
  const inst = createConservatoryEncounter().attach(level)!;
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

test('the retired objectives are gone from the table', () => {
  for (const id of RETIRED) assert.equal(defs[id], undefined, id);
});


test('a normal or early exit leaves no garden target', () => {
  for (const early of [true, false]) {
    const h = rig();
    h.events.emit('conservatory:entered', {});
    assert.deepEqual(h.required(), ['obj_cons_follow']);
    if (!early) {
      h.events.emit('conservatory:sanctuary', { beat: 'directions' });
      assert.deepEqual(h.required(), ['obj_cons_exit']);
    }
    h.events.emit('conservatory:airlock_entered', {});
    assert.deepEqual(h.required(), []);
    h.dispose();
  }
});
