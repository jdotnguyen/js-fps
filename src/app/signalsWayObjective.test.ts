// "Find another way onto the Skybridge" (obj_sig_wing, openspec ep03-left-outside D13) through the real save and restore path:
// the Game saves a checkpoint BEFORE the objective tracker hears of it, so a save taken at the reunion airlock carries no
// objective, and a restore sends no `checkpoint:reached`. The restore itself has to say the way is shown (`signals:way`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventName } from '../core/events.ts';
import { memoryStore } from '../core/storage.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { validate } from '../core/validate.ts';
import conservatory from '../data/episodes/ep03/dialogue/conservatory.json' with { type: 'json' };
import wing from '../data/episodes/ep03/dialogue/signals_wing.json' with { type: 'json' };
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { objectivesValidator } from '../data/types/objectives.ts';
import { Game, type GameDeps } from '../game/game.ts';
import { SaveStore } from '../game/save.ts';
import { ObjectiveTracker, type LooseBus } from '../ui/objectives.ts';
import { signalsWing } from '../world/setpieces/signalsWing.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { signalsRestoreForCheckpoint, stairwellJumpCheckpoint, wireStairwellCheckpoints } from './stairwellCheckpoints.ts';

const LEVEL = readLevel('stairwell') as LevelData;
const EYE = 1.7;
const defs = validate(objectivesValidator(new Set([...conservatory.lines, ...wing.lines].map((l) => l.id))), objectives, 'objectives');

/** The real Game, the checkpoint wiring, the real Signals wing and the real tracker on the game's flags, in the session's order. */
function setup() {
  const events = new EventBus();
  const saves = new SaveStore(memoryStore());
  const noop = (): void => {};
  const feet = new THREE.Vector3(...LEVEL.playerStart.pos);
  const player = {
    alive: true,
    yaw: 0,
    pitch: 0,
    vitals: { hp: 100, checkpoint: noop },
    reset: noop,
    placeAtEye: (p: THREE.Vector3) => void feet.set(p.x, p.y - EYE, p.z),
    standingEye: (v: THREE.Vector3) => v.set(feet.x, feet.y + EYE, feet.z),
  };
  const mixer = { setMasterVolume: noop, setBusVolume: noop, discardHeld: noop };
  const spotOf = (id: string) => {
    const cp = LEVEL.checkpoints.find((c) => c.id === id);
    return cp ? { position: new THREE.Vector3(cp.pos[0], cp.pos[1] + EYE, cp.pos[2]), yaw: 0 } : null;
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
    // A load from the title puts the level back as authored first.
    world: { id: 'stairwell', checkpoints: [], spawn: { position: new THREE.Vector3(), yaw: 0 }, resetToData: () => events.emit('level:reset' as EventName, {} as never), checkpointSpot: spotOf },
    audio: mixer,
    menuAudio: mixer,
    toasts: { show: noop },
    hud: { setFade: noop, hide: noop },
    cutscene: { cancel: noop, playIntro: noop, update: noop, render: noop, paused: noop },
    inventory: { restore: noop, clear: noop, list: () => [] },
    timers: new SceneTimers(),
  } as unknown as GameDeps;
  const game = new Game(deps);
  const offWiring = wireStairwellCheckpoints({ events, rearmTrigger: noop });
  const bus: LooseBus = { on: (n, fn) => events.on(n as EventName, fn as never), emit: (n, p) => events.emit(n as EventName, (p ?? {}) as never) };
  const tracker = new ObjectiveTracker(defs, () => game.flags, bus);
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
  const inst = signalsWing.attach(level)!;
  game.newGame(0, 'standard', 'ep03');
  const required = (): string[] => tracker.active().filter((o) => o.required).map((o) => o.id).sort();
  const die = (): void => game.restartFromCheckpoint();
  const load = (): void => game.load(saves.read(0, 'auto').data!);
  const dispose = (): void => {
    offWiring();
    tracker.dispose();
    inst.dispose();
  };
  return { game, events, saves, required, die, load, dispose };
}

// ep03-rootworks-to-relay D5: the way into Signals shows at the reunion airlock, not at the Rootworks escape.
test('the reunion airlock shows the way into the wing, and a death or a load there shows it again', () => {
  const h = setup();
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'Rootworks · Escape' });
  assert.deepEqual(h.required(), [], 'not yet at the escape');
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' });
  assert.equal(h.game.checkpoint, 'cp_skybridge_airlock');
  assert.deepEqual(h.required(), ['obj_sig_wing']);
  h.die();
  assert.deepEqual(h.required(), ['obj_sig_wing'], 'after a death in the airlock');
  h.die();
  assert.deepEqual(h.required(), ['obj_sig_wing'], 'and after another');
  h.load();
  assert.deepEqual(h.required(), ['obj_sig_wing'], 'from the autosave loaded off the title');
  h.dispose();
});

test('the way stays through the airlock, and is done and gone once the wing is entered', () => {
  const h = setup();
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' });
  h.die();
  assert.deepEqual(h.required(), ['obj_sig_wing'], 'a death in the airlock');
  h.load();
  assert.deepEqual(h.required(), ['obj_sig_wing'], 'a load in the airlock');

  h.events.emit('signals:entered', {});
  assert.equal(h.game.checkpoint, 'cp_signals_entry');
  assert.deepEqual(h.required(), ['obj_sig_board'], 'never beside the held calls');
  h.die();
  assert.deepEqual(h.required(), ['obj_sig_board'], 'a death in the hall');
  h.load();
  assert.deepEqual(h.required(), ['obj_sig_board'], 'a load in the hall');
  h.dispose();
});

test('a save that still holds the way as active does not keep it beside the held calls', () => {
  const h = setup();
  h.events.emit('checkpoint:reached', { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' });
  h.events.emit('signals:entered', {});
  h.game.flags['obj:obj_sig_wing'] = 'active'; // as a save taken before the tracker finished it would hold it
  h.events.emit('game:restarted', { checkpoint: 'cp_signals_entry' });
  assert.deepEqual(h.required(), ['obj_sig_board']);
  h.dispose();
});

test('nothing before the airlock starts it, and a debug jump to a wing checkpoint does not', () => {
  const h = setup();
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_entry', label: 'The Conservatory' });
  h.die();
  assert.deepEqual(h.required(), [], 'a death in the dome before the blast');
  h.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'Rootworks · Escape' });
  h.die();
  assert.deepEqual(h.required(), [], 'a death at the Rootworks escape');

  // The jump as the session sends it: the wing restores to the checkpoint, then the checkpoint is reached.
  for (const jump of ['conservatory_clear', 'signals', 'signals_patient', 'signals_breakers', 'skybridge', 'relay_door']) {
    const j = setup();
    const cp = stairwellJumpCheckpoint(jump)!;
    j.events.emit('signals:restore', signalsRestoreForCheckpoint(cp.id));
    j.events.emit('checkpoint:reached', cp);
    assert.ok(!j.required().includes('obj_sig_wing'), jump);
    j.dispose();
  }
  // A restore at the airlock (no jump lands there) says the way again.
  const j = setup();
  const airlock = { id: 'cp_skybridge_airlock', label: 'Signals · Airlock' };
  j.events.emit('signals:restore', signalsRestoreForCheckpoint(airlock.id));
  j.events.emit('checkpoint:reached', airlock);
  assert.deepEqual(j.required(), ['obj_sig_wing'], 'a restore at the airlock');
  j.dispose();
  h.dispose();
});
