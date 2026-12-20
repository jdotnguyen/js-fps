import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import * as THREE from 'three';
import type { Materials } from '../render/materials.ts';
import type { SetPieceLevel } from '../world/setpieces/types.ts';
import { createConservatoryEncounter } from '../world/setpieces/conservatoryEncounter.ts';
import { wireConservatory, type ConservatoryAudioTarget, type ConservatoryLoopHandle } from './episodes/ep03/conservatoryWiring.ts';
// Register conservatory:* event typings
import '../world/setpieces/conservatoryEncounter.ts';
import { readFileSync } from 'node:fs';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { SequenceHost } from '../script/host.ts';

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

describe('the garden', () => {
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

  it('waits for the last bench line before both hails, independent of the walk and any previous restore', async () => {
    const events = new EventBus();
    const said: string[] = [];
    const staticBursts: string[] = [];
    const calls: string[] = [];
    events.on('conservatory:sanctuary', ({ beat }) => {
      if (beat === 'radio_up' || beat === 'radio_down') calls.push(beat);
    });
    let finishBench!: () => void;
    const benchDone = new Promise<'finished'>((resolve) => { finishBench = () => resolve('finished'); });
    const moves: Array<{ to: unknown; via: unknown; arrive: () => void }> = [];
    const def = JSON.parse(readFileSync(new URL('../data/episodes/ep03/sequences/conservatory_sanctuary.json', import.meta.url), 'utf8'));
    const host: SequenceHost = {
      pushControl: () => assert.fail('the garden must leave the player in control'),
      lookAt: () => assert.fail('the garden must leave the player in control of the camera'),
      events: events as unknown as SequenceHost['events'],
      flags: {},
      resolve: () => ({ x: 0, y: 32, z: 0 }),
      warn: () => {},
      inRoom: () => true,
      hasRoom: () => true,
      say: (line) => {
        said.push(line);
        if (line.startsWith('cons_giles_hail_')) calls.push(line);
        return { done: line === 'cons_giles_walk_02' ? benchDone : Promise.resolve('finished' as const) };
      },
      sfx: (id, _at, opts) => {
        if (id === 'conservatoryRadioStatic') {
          staticBursts.push(opts?.through ?? '');
          calls.push('static');
        }
      },
      npc: (action, step) => {
        if (action !== 'npcMoveTo') return;
        return new Promise<void>((arrive) => moves.push({ to: step['to'], via: step['via'], arrive }));
      },
    };
    const seq = new SequenceManager(host, validateSequences({ 'conservatory_sanctuary.json': def }));
    const level = { id: 'stairwell', materials: {} as Materials, events, roomGroup: (id: string) => (id === 'C01_conservatory' ? new THREE.Group() : null) } as SetPieceLevel;
    const inst = createConservatoryEncounter().attach(level)!;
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
      assert.deepEqual(said.slice(-2), ['cons_giles_01', 'cons_okafor_walk_01'], 'the lines come on the way, before he arrives');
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

    // The last exchange waits briefly for Okafor, even if Giles's walk is delayed.
    said.length = 0;
    await walk();
    assert.equal(said.includes('cons_giles_walk_02'), false, 'the bench talk waits for Okafor');
    await step(5, bench);
    assert.equal(said.at(-1), 'cons_giles_walk_02');
    await step(100, bench);
    assert.ok(!said.includes('cons_giles_hail_01'));
    assert.deepEqual(calls, [], 'Giles finishes talking to Okafor before reaching for the radio');
    finishBench();
    await step(100, bench);
    moves.at(-1)!.arrive();
    await step(600, bench);
    const hails = said.filter(id => id.startsWith('cons_giles_hail_'));
    assert.deepEqual(hails, ['cons_giles_hail_01', 'cons_giles_hail_02']);
    assert.deepEqual(said.slice(-2), ['cons_okafor_reply', 'cons_giles_reply']);
    assert.deepEqual(staticBursts, ['handset', 'handset']);
    assert.deepEqual(calls, ['radio_up', 'cons_giles_hail_01', 'static', 'cons_giles_hail_02', 'static', 'radio_down']);
    assert.ok(states.every(s => s === 'breather'));
    // These are the calls Jay hears downstairs in Episode 4.
    const lines = (file: string): Array<{ id: string; audio: string }> =>
      JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')).lines;
    const local = lines('../data/episodes/ep03/dialogue/conservatory.json');
    const received = lines('../data/episodes/ep04/dialogue/quarters.json');
    for (const id of hails) {
      const clip = local.find(l => l.id === id)?.audio;
      assert.ok(clip && received.some(l => l.audio === clip), id);
    }
    events.emit('game:restarted', { checkpoint: 'cp_conservatory_entry' });
    events.emit('conservatory:restore', { state: 'breather' });
    await walk();
    const beforeDescent = said.length;
    events.emit('conservatory:airlock_entered', {});
    await step(700, { x: 13, y: 30, z: -30.2 });
    assert.equal(said.length, beforeDescent);
    inst.dispose();
    seq.dispose();
  });
});
