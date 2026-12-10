import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import * as THREE from 'three';
import type { Materials } from '../render/materials.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { createConservatoryEncounter } from '../world/setpieces/conservatoryEncounter.ts';
import { wireConservatory, conservatoryRestoreForCheckpoint, CONSERVATORY_JUMP_RESTORES, type ConservatoryAudioTarget, type ConservatoryLoopHandle } from './conservatoryWiring.ts';
// Register conservatory:* event typings
import '../world/setpieces/conservatoryEncounter.ts';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { SequenceHost } from '../script/host.ts';
import { LIFT_CLIMB } from '../world/setpieces/conservatory/liftClimb.ts';

function fakeAudio(available: readonly SoundName[]) {
  const set = new Set<SoundName>(available);
  const plays: SoundName[] = [];
  const opts: Array<Parameters<ConservatoryAudioTarget['play']>[1]> = [];
  const loops: Array<{ sound: SoundName; stopped: boolean; bus?: string }> = [];
  const audio: ConservatoryAudioTarget = {
    hasSound: (name) => set.has(name),
    play: (name, o) => {
      plays.push(name);
      opts.push(o);
    },
    loop: (name, o): ConservatoryLoopHandle => {
      const rec = { sound: name, stopped: false, ...(o?.bus ? { bus: o.bus } : {}) };
      loops.push(rec);
      return {
        stop() {
          rec.stopped = true;
        },
      };
    },
  };
  return { audio, plays, opts, loops };
}

describe('wireConservatory (ep03-conservatory Task 4.2)', () => {
  it('routes positional audio, mist sprinkler loop start/stop, cutscene lock, caught handler, and cleans up on dispose', () => {
    const events = new EventBus();
    const { audio, plays, loops } = fakeAudio(['stalkerCatchRoar', 'misterValve', 'ambHydroMisters', 'misterSputter']);
    const lines: string[] = [];
    const cutscenes: boolean[] = [];
    const toasts: string[] = [];
    let caughtCount = 0;
    let resetCount = 0;

    let resolveGiles: (() => void) | null = null;
    const dispose = wireConservatory({
      events,
      audio,
      isPlaying: () => true,
      sayLine: (id) => {
        lines.push(id);
        if (id === 'cons_giles_01') {
          return new Promise<void>((resolve) => {
            resolveGiles = resolve;
          });
        }
        return undefined;
      },
      onCutsceneChange: (active) => cutscenes.push(active),
      onCaught: () => caughtCount++,
      onReset: () => resetCount++,
      onToast: (title) => toasts.push(title),
    });

    // Sound & breather bark
    events.emit('conservatory:sound', { sound: 'stalkerCatchRoar', at: { x: 4, y: 32, z: -24 } });
    assert.deepEqual(plays, ['stalkerCatchRoar']);

    events.emit('conservatory:bark', { id: 'cons_giles_01' });
    assert.deepEqual(lines, ['cons_giles_01']);

    // Cutscene lock cancels pending breather follow-up and toggles lock
    events.emit('conservatory:cutscene', { active: true });
    (resolveGiles as (() => void) | null)?.();
    assert.deepEqual(cutscenes, [true]);
    events.emit('conservatory:cutscene', { active: false });
    assert.deepEqual(cutscenes, [true, false]);

    // Mist sprinkler loop starts on active=true and stops cleanly with sputter on active=false
    events.emit('conservatory:mist_state', { active: true, remaining: 15 });
    assert.equal(loops.length, 1);
    assert.equal(loops[0]!.sound, 'ambHydroMisters');
    assert.equal(loops[0]!.stopped, false);
    assert.ok(plays.includes('misterValve'));
    assert.equal(toasts.length, 1);

    events.emit('conservatory:mist_state', { active: false, remaining: 0 });
    assert.equal(loops[0]!.stopped, true);
    assert.ok(plays.includes('misterSputter'));

    // Caught stops mist and triggers handler
    events.emit('conservatory:mist_state', { active: true, remaining: 15 });
    events.emit('conservatory:caught', {});
    assert.equal(loops[1]!.stopped, true);
    assert.equal(caughtCount, 1);

    // Cleared toast
    events.emit('conservatory:state', { state: 'cleared', silent: false });
    assert.ok(toasts.includes('Conservatory cleared'));

    // Dispose unsubscribes everything and calls onReset
    dispose();
    assert.equal(resetCount, 1);
    events.emit('conservatory:caught', {});
    assert.equal(caughtCount, 1);
  });
});

describe('Conservatory restores (ep03-conservatory-overhaul 2.2)', () => {
  function fakeLevel() {
    const events = new EventBus();
    const level: SetPieceLevel = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id) => (id === 'C01_conservatory' ? new THREE.Group() : null) };
    return { level, events };
  }

  it('maps checkpoints: earlier ones to breather, from the clear on to cleared', () => {
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_entry'), { state: 'breather' });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_stairwell_top'), { state: 'breather' });
    assert.deepEqual(conservatoryRestoreForCheckpoint(null), { state: 'breather' });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_clear'), { state: 'cleared' });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_skybridge_entry'), { state: 'cleared' });
  });

  it('every Conservatory jump has a restore', () => {
    for (const k of ['conservatory', 'conservatory_lift', 'conservatory_stealth', 'conservatory_clear']) assert.ok(CONSERVATORY_JUMP_RESTORES[k], k);
  });

  it('the entry restore leaves the encounter in breather with the Stalker hidden, the door locked and the fire out; the clear restore clears it and unlocks', () => {
    const { level, events } = fakeLevel();
    const states: string[] = [];
    const unlocks: string[] = [];
    const fires: string[] = [];
    events.on('conservatory:state', (e) => states.push(e.state));
    events.on('door:unlock', (e) => unlocks.push(e.id));
    events.on('fire:ignite', (e) => fires.push(e.id));
    const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;

    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_conservatory_entry'));
    assert.equal(states.at(-1), 'breather');
    assert.deepEqual(unlocks, [], 'door stays locked');
    assert.deepEqual(fires, [], 'no fire ignited');

    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_conservatory_clear'));
    assert.equal(states.at(-1), 'cleared');
    assert.deepEqual(unlocks, ['D_C01_B01']);
    assert.deepEqual(fires, ['cons_tank_fire']);

    // Back to the entry (a death restart on an earlier save): no further unlock, no fire event.
    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_conservatory_entry'));
    assert.equal(states.at(-1), 'breather');
    assert.equal(unlocks.length, 1);
    inst.dispose();
  });
});

describe('the lift climb and the walk-past (ep03-conservatory-overhaul D8-D9)', () => {
  it("plays radio sound only from Giles's radio, never in the ear, and answers the walk-past's static with where it sounded", () => {
    const events = new EventBus();
    const { audio, plays, opts } = fakeAudio(['conservatoryRadioStatic', 'conservatoryShaftBang']);
    let radio: THREE.Vector3 | null = new THREE.Vector3(1, 31.6, -36);
    const heard: Array<{ x: number; z: number }> = [];
    events.on('conservatory:radio_heard', (p) => heard.push({ x: p.x, z: p.z }));
    const dispose = wireConservatory({ events, audio, isPlaying: () => true, radioAt: () => radio?.clone() ?? null });

    events.emit('conservatory:sound', { sound: 'conservatoryRadioStatic', from: 'radio' });
    assert.deepEqual(plays, ['conservatoryRadioStatic']);
    assert.ok(opts[0]?.position && opts[0].position.distanceTo(radio!) < 1e-6 && opts[0].handset === true);
    events.emit('conservatory:sound', { sound: 'conservatoryShaftBang', at: { x: -2.4, y: 1.6, z: -5 }, refDistance: 14 });
    assert.equal(opts[1]?.refDistance, 14, 'the shaft bangs carry');

    events.emit('conservatory:walkpast_static', {});
    assert.deepEqual(heard, [{ x: 1, z: -36 }]);

    radio = null;
    events.emit('conservatory:sound', { sound: 'conservatoryRadioStatic', from: 'radio' });
    assert.equal(plays.length, 2, 'no radio, no static: never played in the ear');
    dispose();
  });

  it('runs the calm music on the music bus until it is faded, and stops it on a reset', () => {
    const events = new EventBus();
    const { audio, loops } = fakeAudio(['conservatoryCalmMusic']);
    const dispose = wireConservatory({ events, audio, isPlaying: () => true });
    events.emit('conservatory:calm_music', { on: true });
    events.emit('conservatory:calm_music', { on: true });
    assert.equal(loops.length, 1);
    assert.equal(loops[0]!.bus, 'music');
    events.emit('conservatory:calm_music', { on: false });
    assert.equal(loops[0]!.stopped, true);
    events.emit('conservatory:calm_music', { on: true });
    events.emit('level:reset', {});
    assert.equal(loops[1]!.stopped, true);
    dispose();
  });

  // Playtest bug 10: a hint carries its condition to the speech manager, which asks it again before saying it late.
  it("hands a hint's condition to the line, so a stale one can be dropped", () => {
    const events = new EventBus();
    const { audio } = fakeAudio([]);
    const said: Array<{ id: string; valid: boolean | null }> = [];
    const dispose = wireConservatory({ events, audio, isPlaying: () => true, sayLine: (id, opts) => void said.push({ id, valid: opts?.stillValid ? opts.stillValid() : null }) });
    let mist = true;
    events.emit('conservatory:bark', { id: 'cons_giles_whisper_mist', valid: () => mist });
    events.emit('conservatory:bark', { id: 'cons_giles_02' });
    mist = false;
    events.emit('conservatory:bark', { id: 'cons_giles_whisper_mist', valid: () => mist });
    assert.deepEqual(said, [
      { id: 'cons_giles_whisper_mist', valid: true },
      { id: 'cons_giles_02', valid: null },
      { id: 'cons_giles_whisper_mist', valid: false },
    ]);
    dispose();
  });

  // The sanctuary (beat 4): Giles walks Okafor to his bench, they talk there once Okafor has come, and only then the
  // climb starts. A death restart to the breather mid-walk starts it all over cleanly.
  it('the sanctuary walks Giles to his bench and talks there before the climb, and starts over after a restore', async () => {
    const events = new EventBus();
    const said: string[] = [];
    const moves: Array<{ to: unknown; via: unknown; arrive: () => void }> = [];
    const def = JSON.parse(readFileSync(new URL('../data/episodes/ep03/sequences/conservatory_sanctuary.json', import.meta.url), 'utf8'));
    const host: SequenceHost = {
      events: events as unknown as SequenceHost['events'],
      flags: {},
      resolve: () => ({ x: 0, y: 32, z: 0 }),
      warn: () => {},
      inRoom: () => true,
      hasRoom: () => true,
      say: (line) => (said.push(line), { done: Promise.resolve('finished') }),
      npc: (action, step) => {
        if (action !== 'npcMoveTo') return;
        return new Promise<void>((arrive) => moves.push({ to: step['to'], via: step['via'], arrive }));
      },
    };
    const seq = new SequenceManager(host, validateSequences({ 'conservatory_sanctuary.json': def }));
    const level = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id: string) => (id === 'C01_conservatory' ? new THREE.Group() : null) } as SetPieceLevel;
    const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
    const states: string[] = [];
    events.on('conservatory:state', (e) => states.push(e.state));
    const entry = { x: 4, y: 32, z: -12.2 };
    const bench = { x: 1.06, y: 30.8, z: -35.66 };
    const step = async (n: number, at: { x: number; y: number; z: number }) => {
      for (let i = 0; i < n; i++) {
        inst.update?.(0.1, at);
        seq.update(0.1);
        await Promise.resolve();
      }
    };
    const walk = async () => {
      events.emit('conservatory:entered', {});
      await step(50, entry);
      assert.deepEqual(said.slice(-4), ['cons_giles_01', 'cons_okafor_01', 'cons_giles_walk_01', 'cons_okafor_walk_01'], 'the welcome, then the lines on the way');
      assert.deepEqual(moves.at(-1)?.to, 'anchor:cons_bench');
      assert.equal(moves.at(-1)?.via, 'giles_to_bench', 'Giles leads along the walkway and down the lobby path');
    };

    await walk();
    // Restored to the breather mid-walk (a death restart at cp_conservatory_entry): nothing of the old walk runs on.
    events.emit('game:restarted', { checkpoint: 'cp_conservatory_entry' });
    events.emit('conservatory:restore', { state: 'breather' });
    moves.at(-1)!.arrive(); // the old walk's promise settling late changes nothing
    await step(1700, entry);
    assert.equal(states.includes('lift_climb'), false, 'no climb from a breather that has not begun again');
    assert.equal(said.includes('cons_giles_walk_02'), false);

    // The walk again: the climb waits for Giles at the bench and Okafor beside him.
    said.length = 0;
    await walk();
    await step(600, entry);
    assert.equal(states.includes('lift_climb'), false, 'no climb while Giles is still walking');
    moves.at(-1)!.arrive();
    await step(100, entry);
    assert.equal(said.includes('cons_giles_walk_02'), false, 'the bench talk waits for Okafor');
    await step(5, bench);
    assert.deepEqual(said.slice(-2), ['cons_giles_walk_02', 'cons_okafor_bench_01']);
    await step(40, bench);
    assert.equal(states.at(-1), 'lift_climb', 'the climb starts after the bench talk');
    inst.dispose();
    seq.dispose();
  });

  it('the walk-past sequence locks and frames the player, and a checkpoint restart or reset mid-walk-past releases control and the camera', async () => {
    const events = new EventBus();
    const control = new ControlStack();
    const looks: string[] = [];
    const sfx: string[] = [];
    const npc: string[] = [];
    const def = JSON.parse(readFileSync(new URL('../data/episodes/ep03/sequences/conservatory_walkpast.json', import.meta.url), 'utf8'));
    const host: SequenceHost = {
      events: events as unknown as SequenceHost['events'],
      flags: {},
      resolve: (t) => (typeof t === 'string' && t.startsWith('npc:') ? { x: 2.5, y: 32.4, z: -38 } : { x: -4, y: 32, z: -12.4 }),
      warn: () => {},
      pushControl: (over, owner) => control.push(over, owner),
      lookAt: (at) => looks.push(`${at.x},${at.z}`),
      sfx: (id) => sfx.push(id),
      npc: (action, step) => void npc.push(`${action} ${String(step['npc'])}`),
    };
    const seq = new SequenceManager(host, validateSequences({ 'conservatory_walkpast.json': def }));
    const { level } = { level: { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id: string) => (id === 'C01_conservatory' ? new THREE.Group() : null) } as SetPieceLevel };
    const inst = createConservatoryEncounter({ loadModel: async () => null, climb: { ...LIFT_CLIMB, decks: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], lines: [], radioStatic: [] } }).attach(level)!;
    const locks: boolean[] = [];
    let frame: string | null = null;
    let frames = 0;
    const dispose = wireConservatory({ events, audio: fakeAudio([]).audio, isPlaying: () => true, radioAt: () => new THREE.Vector3(2.5, 32, -38), onCutsceneChange: (a) => locks.push(a), onWalkpastFrame: (t) => (frame = t ? (frames++, 'held') : null) });
    const player = { x: 1, y: 30.8, z: -35.7 };
    const step = (n: number) => {
      for (let i = 0; i < n; i++) {
        inst.update?.(0.05, player);
        seq.update(0.05);
      }
    };
    const toWalkpast = async () => {
      events.emit('conservatory:restore', { state: 'lift_climb' });
      step(120);
      await new Promise((r) => setTimeout(r, 0));
      step(1);
      assert.ok(seq.isRunning('conservatory_walkpast'), 'the doors opening starts the walk-past sequence');
      assert.equal(control.state.move, 'locked');
      assert.equal(control.state.look, 'locked');
      assert.equal(locks.at(-1), true);
    };

    // The full walk-past: the static plays from Giles, the Stalker goes past, play hands back.
    await toWalkpast();
    assert.ok(npc.includes('npcFollow giles') && npc.includes('npcAnim giles'), 'Giles holds and crouches');
    for (let i = 0; i < 40 && !sfx.includes('conservatoryRadioStatic'); i++) {
      step(10);
      await new Promise((r) => setTimeout(r, 0));
    }
    assert.deepEqual(sfx, ['conservatoryRadioStatic']);
    for (let i = 0; i < 80 && seq.isRunning('conservatory_walkpast'); i++) {
      step(10);
      await new Promise((r) => setTimeout(r, 0));
    }
    assert.equal(seq.isRunning('conservatory_walkpast'), false);
    assert.equal(control.state.move, 'free', 'control is handed back after the walk-past');
    assert.ok(frames > 60, 'the shot followed the Stalker');
    assert.equal(frame, null, 'and let go of the view');
    assert.equal(locks.at(-1), false);

    // A death restart mid-walk-past: the checkpoint's restore (session) and the sequence's cancel free everything.
    await toWalkpast();
    for (let i = 0; i < 400 && frame === null; i++) step(1);
    assert.equal(frame, 'held', 'mid-shot');
    events.emit('game:restarted', { checkpoint: 'cp_conservatory_entry' });
    assert.equal(frame, null, 'the shot is released at once');
    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_conservatory_entry'));
    assert.equal(seq.isRunning('conservatory_walkpast'), false);
    assert.equal(control.state.move, 'free');
    assert.equal(control.state.look, 'free', 'the camera is released');
    assert.equal(locks.at(-1), false);

    // A level reset mid-walk-past (a new game: the session cancels every sequence).
    await toWalkpast();
    events.emit('level:reset', {});
    seq.cancelAll();
    assert.equal(control.state.move, 'free');
    assert.equal(control.state.look, 'free');
    assert.equal(locks.at(-1), false);

    dispose();
    inst.dispose();
    seq.dispose();
  });

  // ep03-conservatory-overhaul D10: the encounter's shadow events hold and move Giles; letting go happens only when the
  // mode had him, so a reset never frees him from someone else's scene.
  it("drives Giles's shadow mode from the encounter's events and lets him go on clear and reset", () => {
    const events = new EventBus();
    const calls: string[] = [];
    const dispose = wireConservatory({
      events,
      audio: fakeAudio([]).audio,
      isPlaying: () => true,
      shadow: {
        set: (on) => calls.push(`set ${on}`),
        move: (to, watch, speed) => calls.push(`move ${to.x},${to.z} watching ${watch.x},${watch.z} at ${speed}`),
      },
    });
    events.emit('level:reset', {});
    events.emit('conservatory:shadow_move', { to: { x: 1, y: 30.8, z: -30 }, watch: { x: 0, y: 30.8, z: -40 } });
    assert.deepEqual(calls, [], 'not in the mode: a reset lets nobody go and a move goes nowhere');
    events.emit('conservatory:shadow', { active: true });
    events.emit('conservatory:shadow', { active: true });
    events.emit('conservatory:shadow_move', { to: { x: 1, y: 30.8, z: -30 }, watch: { x: 0, y: 30.8, z: -40 } });
    events.emit('conservatory:shadow', { active: false });
    assert.equal(calls.length, 3);
    assert.equal(calls[0], 'set true');
    assert.match(calls[1]!, /^move 1,-30 watching 0,-40 at /);
    assert.equal(calls[2], 'set false');
    events.emit('conservatory:shadow', { active: true });
    events.emit('level:reset', {});
    assert.deepEqual(calls.slice(-2), ['set true', 'set false'], 'a reset ends it');
    dispose();
  });
});
