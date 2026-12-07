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

function fakeAudio(available: readonly SoundName[]) {
  const set = new Set<SoundName>(available);
  const plays: SoundName[] = [];
  const loops: Array<{ sound: SoundName; stopped: boolean }> = [];
  const audio: ConservatoryAudioTarget = {
    hasSound: (name) => set.has(name),
    play: (name) => {
      plays.push(name);
    },
    loop: (name): ConservatoryLoopHandle => {
      const rec = { sound: name, stopped: false };
      loops.push(rec);
      return {
        stop() {
          rec.stopped = true;
        },
      };
    },
  };
  return { audio, plays, loops };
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
