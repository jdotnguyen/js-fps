import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import * as THREE from 'three';
import type { Materials } from '../render/materials.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { createConservatoryEncounter } from '../world/setpieces/conservatoryEncounter.ts';
import { wireConservatory, conservatoryRestoreForCheckpoint, CONSERVATORY_JUMP_RESTORES, type ConservatoryAudioTarget, type ConservatoryLoopHandle } from './conservatoryWiring.ts';
import { wireStairwellCheckpoints } from './stairwellCheckpoints.ts';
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
  const loops: Array<{ sound: SoundName; stopped: boolean; bus?: string; gain: number }> = [];
  const audio: ConservatoryAudioTarget = {
    hasSound: (name) => set.has(name),
    play: (name, o) => {
      plays.push(name);
      opts.push(o);
    },
    loop: (name, o): ConservatoryLoopHandle => {
      const rec = { sound: name, stopped: false, gain: o?.gain ?? 1, ...(o?.bus ? { bus: o.bus } : {}) };
      loops.push(rec);
      return {
        stop() {
          rec.stopped = true;
        },
        setGain(g) {
          rec.gain = g;
        },
      };
    },
  };
  return { audio, plays, opts, loops };
}

describe('wireConservatory (ep03-conservatory Task 4.2)', () => {
  it('routes positional audio, cutscene lock, caught handler, and cleans up on dispose', () => {
    const events = new EventBus();
    const { audio, plays } = fakeAudio(['stalkerCatchRoar']);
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

    events.emit('conservatory:caught', {});
    assert.equal(caughtCount, 1);

    // A live clear says so once; a restored one is silent.
    events.emit('conservatory:state', { state: 'cleared', silent: true });
    assert.equal(toasts.length, 0);
    events.emit('conservatory:state', { state: 'cleared', silent: false });
    assert.equal(toasts.length, 1);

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
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_stealth'), { state: 'stealth', step: 'lights' });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_dark'), { state: 'stealth', step: 'tank' });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_tank'), { state: 'stealth', step: 'tank', tankReached: true });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_conservatory_clear'), { state: 'cleared', body: true });
    assert.deepEqual(conservatoryRestoreForCheckpoint('cp_skybridge_entry'), { state: 'cleared' });
  });

  it('every Conservatory jump has a restore', () => {
    for (const k of ['conservatory', 'conservatory_lift', 'conservatory_stealth', 'conservatory_dark', 'conservatory_tank', 'conservatory_clear']) assert.ok(CONSERVATORY_JUMP_RESTORES[k], k);
  });

  it('keeps the reunion door shut on both sides of the reunion when restoring', () => {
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
    assert.deepEqual(unlocks, [], 'Giles is still behind it');
    assert.deepEqual(fires, ['cons_tank_fire']);
    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_skybridge_airlock'));
    assert.deepEqual(unlocks, [], 'the lock seals behind the squad');

    // Back to the entry (a death restart on an earlier save): no further unlock, no fire event.
    events.emit('conservatory:restore', conservatoryRestoreForCheckpoint('cp_conservatory_entry'));
    assert.equal(states.at(-1), 'breather');
    assert.equal(unlocks.length, 0);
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

  // ep03-rootworks-to-relay D3: no continuous dread or chase layer, and no hints, however long the hunt runs.
  it('keeps the live hunt silent of music and lines: only the creature and the pumps loop, and the blast alone has a tail', () => {
    const events = new EventBus();
    const { audio, plays, loops } = fakeAudio(['conservatoryCalmMusic', 'conservatoryBlastTail', 'stalkerIdlePurr', 'pumpRoom']);
    const lines: string[] = [];
    const dispose = wireConservatory({ events, audio, isPlaying: () => true, sayLine: (id) => void lines.push(id) });
    const level = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id: string) => (id === 'C01_conservatory' ? new THREE.Group() : null) } as SetPieceLevel;
    const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
    for (const jump of ['conservatory_stealth', 'rootworks', 'rootworks_filter']) {
      events.emit('conservatory:restore', CONSERVATORY_JUMP_RESTORES[jump]!);
      for (let i = 0; i < 600; i++) inst.update?.(0.1, { x: 4, y: 32, z: -12.2 });
    }
    assert.deepEqual(lines, []);
    assert.deepEqual(loops.filter((l) => l.bus === 'music'), []);
    events.emit('conservatory:tank_blast', { instant: true });
    assert.ok(!plays.includes('conservatoryBlastTail'), 'a restore past the blast is silent');
    events.emit('conservatory:tank_blast', {});
    assert.ok(plays.includes('conservatoryBlastTail'));
    dispose();
    inst.dispose();
    assert.ok(loops.every((l) => l.stopped));
  });

  it('runs one pump loop while the pumps run, and none after they stop, a catch, a reset or dispose', () => {
    const events = new EventBus();
    const { audio, loops } = fakeAudio(['pumpRoom']);
    let playing = false;
    const dispose = wireConservatory({ events, audio, isPlaying: () => playing });
    const running = () => loops.filter((l) => !l.stopped).length;
    const at = { x: 0, y: 27, z: -40 };
    const on = () => events.emit('conservatory:pump', { running: true, at });
    const tick = () => events.emit('conservatory:stalker_at', { active: true, at });
    on();
    assert.equal(running(), 0, 'out of play (a jump, a load): not yet');
    playing = true;
    tick();
    on();
    assert.equal(running(), 1);
    for (const end of [
      () => events.emit('conservatory:pump', { running: false, at }),
      () => events.emit('conservatory:caught', {}),
      () => events.emit('level:reset', {}),
    ]) {
      on();
      assert.equal(running(), 1);
      end();
      tick();
      assert.equal(running(), 0, 'a later tick does not bring it back');
    }
    on();
    dispose();
    assert.equal(running(), 0);
  });

  it('passes on the radio display and gallery, and lets go of a held radio on reset and dispose', () => {
    const events = new EventBus();
    const radio: unknown[] = [];
    const gallery: string[] = [];
    const dispose = wireConservatory({
      events,
      audio: fakeAudio([]).audio,
      isPlaying: () => true,
      onRadio: (bars) => radio.push(bars),
      onGallery: (phase) => gallery.push(phase),
    });
    const p = { x: 0, y: 32, z: -40 };
    events.emit('level:reset', {});
    assert.deepEqual(radio, [], 'nothing held, nothing to lower');
    events.emit('conservatory:gallery', { phase: 'hold', at: p, watch: p });
    assert.deepEqual(gallery, ['hold']);
    events.emit('conservatory:radio', { bars: 5 });
    events.emit('level:reset', {});
    assert.deepEqual(radio, [5, null]);
    events.emit('conservatory:radio', { bars: 0 });
    dispose();
    assert.deepEqual(radio, [5, null, 0, null]);
    events.emit('conservatory:gallery', { phase: 'run', at: p, watch: p });
    assert.deepEqual(gallery, ['hold']);
  });

  it('a death restart leaves the pumps as that checkpoint has them', () => {
    const events = new EventBus();
    const { audio, loops } = fakeAudio(['pumpRoom']);
    // As the session has them: the checkpoints first, and the encounter resuming inside their restore.
    const offCheckpoints = wireStairwellCheckpoints({ events, rearmTrigger: () => {} });
    const level = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id: string) => (id === 'C01_conservatory' ? new THREE.Group() : null) } as SetPieceLevel;
    const inst = createConservatoryEncounter({ loadModel: async () => null }).attach(level)!;
    const dispose = wireConservatory({ events, audio, isPlaying: () => true });
    const running = () => loops.filter((l) => !l.stopped).length;
    for (const [checkpoint, expected] of [['cp_rootworks', 1], ['cp_rootworks', 1], ['cp_rootworks_filter', 0], ['cp_conservatory_entry', 0]] as const) {
      events.emit('game:restarted', { checkpoint });
      assert.equal(running(), expected, checkpoint);
    }
    dispose();
    inst.dispose();
    offCheckpoints();
  });

  it("answers each step with the difficulty's hearing scale", () => {
    const events = new EventBus();
    const scales: number[] = [];
    events.on('conservatory:hearing', (e) => scales.push(e.scale));
    const dispose = wireConservatory({ events, audio: fakeAudio([]).audio, isPlaying: () => true, hearingScale: () => 0.6 });
    events.emit('conservatory:step', { step: 'lights' });
    assert.deepEqual(scales, [0.6]);
    dispose();
  });

  // Playtest bug 10: a hint carries its condition to the speech manager, which asks it again before saying it late.
  it("hands a hint's condition to the line, so a stale one can be dropped", () => {
    const events = new EventBus();
    const { audio } = fakeAudio([]);
    const said: Array<{ id: string; valid: boolean | null }> = [];
    const dispose = wireConservatory({ events, audio, isPlaying: () => true, sayLine: (id, opts) => void said.push({ id, valid: opts?.stillValid ? opts.stillValid() : null }) });
    let warning = true;
    events.emit('conservatory:bark', { id: 'cons_giles_hail_01', valid: () => warning });
    events.emit('conservatory:bark', { id: 'cons_giles_hail_02' });
    warning = false;
    events.emit('conservatory:bark', { id: 'cons_giles_hail_01', valid: () => warning });
    assert.deepEqual(said, [
      { id: 'cons_giles_hail_01', valid: true },
      { id: 'cons_giles_hail_02', valid: null },
      { id: 'cons_giles_hail_01', valid: false },
    ]);
    dispose();
  });

  it('waits for the last bench line before the climb, independent of the walk and any previous restore', async () => {
    const events = new EventBus();
    const said: string[] = [];
    let finishBench!: () => void;
    const benchDone = new Promise<'finished'>((resolve) => { finishBench = () => resolve('finished'); });
    const moves: Array<{ to: unknown; via: unknown; arrive: () => void }> = [];
    const def = JSON.parse(readFileSync(new URL('../data/episodes/ep03/sequences/conservatory_sanctuary.json', import.meta.url), 'utf8'));
    const host: SequenceHost = {
      events: events as unknown as SequenceHost['events'],
      flags: {},
      resolve: () => ({ x: 0, y: 32, z: 0 }),
      warn: () => {},
      inRoom: () => true,
      hasRoom: () => true,
      say: (line) => {
        said.push(line);
        return { done: line === 'cons_giles_walk_02' ? benchDone : Promise.resolve('finished' as const) };
      },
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
      assert.deepEqual(said.slice(-3), ['cons_giles_01', 'cons_giles_walk_01', 'cons_okafor_walk_01'], 'the lines come on the way, before he arrives');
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

    // The last exchange waits briefly for Okafor. Giles's navigation
    // promise must never strand the lift if he is delayed in the doorway.
    said.length = 0;
    await walk();
    assert.equal(said.includes('cons_giles_walk_02'), false, 'the bench talk waits for Okafor');
    await step(5, bench);
    assert.equal(said.at(-1), 'cons_giles_walk_02');
    await step(100, bench);
    assert.equal(states.includes('lift_climb'), false, 'no lift or radio while the final line is playing');
    finishBench();
    await step(10, bench);
    assert.equal(states.at(-1), 'lift_climb', 'the completed line releases the lift even with a pending walk');
    moves.at(-1)!.arrive();
    await step(2, bench);
    assert.equal(states.filter(s => s === 'lift_climb').length, 1);
    inst.dispose();
    seq.dispose();
  });

  it('the walk-past sequence locks and frames the player, and a checkpoint restart or reset mid-walk-past releases control and the camera', async () => {
    const events = new EventBus();
    const control = new ControlStack();
    const statics: string[] = [];
    const gallery: string[] = [];
    events.on('conservatory:sound', (c) => void (c.sound === 'conservatoryRadioStatic' && statics.push(c.from ?? '')));
    events.on('conservatory:gallery', (g) => gallery.push(g.phase));
    const def = JSON.parse(readFileSync(new URL('../data/episodes/ep03/sequences/conservatory_walkpast.json', import.meta.url), 'utf8'));
    const host: SequenceHost = {
      events: events as unknown as SequenceHost['events'],
      flags: {},
      resolve: (t) => (typeof t === 'string' && t.startsWith('npc:') ? { x: 2.5, y: 32.4, z: -38 } : { x: -4, y: 32, z: -12.4 }),
      warn: () => {},
      pushControl: (over, owner) => control.push(over, owner),
      lookAt: () => {},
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
    for (let i = 0; i < 80 && seq.isRunning('conservatory_walkpast'); i++) {
      step(10);
      await new Promise((r) => setTimeout(r, 0));
    }
    assert.equal(seq.isRunning('conservatory_walkpast'), false);
    assert.equal(control.state.move, 'free', 'control is handed back after the walk-past');
    assert.deepEqual(statics, ['radio'], 'once, from his radio');
    assert.ok(gallery.includes('run') && gallery.indexOf('run') < gallery.indexOf('quiet'), 'Giles runs, then signs for quiet');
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
});
