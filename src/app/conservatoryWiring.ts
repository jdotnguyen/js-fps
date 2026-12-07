import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import type { ConservatoryRestorePayload } from '../world/setpieces/conservatoryEncounter.ts';

/**
 * Runtime session wiring for Episode 3's Conservatory encounter (`conservatoryEncounter`,
 * openspec ep03-conservatory Task 4.2).
 *
 * Routes positional dome audio, manages the 15 s white-noise mist sprinkler audio loop,
 * locks player movement during the bright-light blindness-reveal cutscene, chains Giles's
 * and Okafor's breather lines, and triggers the death/checkpoint-restart handler on contact.
 */

export interface ConservatoryLoopHandle {
  stop(fadeSec?: number): void;
}

export interface ConservatoryAudioTarget {
  hasSound(name: SoundName): boolean;
  play(
    name: SoundName,
    opts?: {
      bus?: 'sfx' | 'ambience' | 'voice';
      position?: THREE.Vector3;
      gain?: number;
      rate?: number;
      reverb?: number;
      occlude?: boolean;
      refDistance?: number;
    },
  ): void;
  loop(
    name: SoundName,
    opts?: {
      bus?: 'sfx' | 'ambience' | 'voice';
      position?: THREE.Vector3;
      gain?: number;
      rate?: number;
      reverb?: number;
      occlude?: boolean;
      refDistance?: number;
    },
  ): ConservatoryLoopHandle;
}

export interface ConservatoryWiringDeps {
  events: EventBus;
  audio: ConservatoryAudioTarget;
  isPlaying: () => boolean;
  /** Play a dialogue line id from `conservatory.json` (with subtitles). */
  sayLine?: (lineId: string) => void | Promise<unknown>;
  /** Lock or unlock player movement during the bright-light walk-past cutscene. */
  onCutsceneChange?: (active: boolean) => void;
  /** Handle one-hit kill when the blind Stalker catches the player in quiet stealth. */
  onCaught?: () => void;
  /** Clean up any death overlay on checkpoint restart or level reset. */
  onReset?: () => void;
  /** Show a subtle HUD toast on mist activation or encounter clear. */
  onToast?: (title: string, detail: string) => void;
}

const DOME_MIST_POS = new THREE.Vector3(4.0, 37.5, -24.0);

export function wireConservatory(deps: ConservatoryWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, onCutsceneChange, onCaught, onReset, onToast } = deps;

  let mistLoop: ConservatoryLoopHandle | null = null;
  let cutsceneActive = false;
  let breatherToken = 0;

  const stopMistLoop = (withSputter = false): void => {
    if (!mistLoop) return;
    mistLoop.stop(0.35);
    mistLoop = null;
    if (withSputter && isPlaying() && audio.hasSound('misterSputter')) {
      audio.play('misterSputter', {
        bus: 'sfx',
        position: DOME_MIST_POS.clone(),
        gain: 0.55,
        reverb: 0.7,
        occlude: false,
      });
    }
  };

  const setCutscene = (active: boolean): void => {
    if (cutsceneActive === active) return;
    cutsceneActive = active;
    onCutsceneChange?.(active);
  };

  const resetLocalState = (): void => {
    breatherToken++;
    stopMistLoop(false);
    setCutscene(false);
    onReset?.();
  };

  const unsubs = [
    events.on('conservatory:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain: cue.gain ?? 0.85,
        reverb: cue.reverb ?? 0.65,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(pos && isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
        occlude: false,
      });
    }),
    events.on('conservatory:bark', ({ id }) => {
      if (!isPlaying()) return;
      if (id !== 'cons_giles_01') {
        breatherToken++;
        void sayLine?.(id);
        return;
      }
      const token = ++breatherToken;
      const res = sayLine?.(id);
      if (res && typeof (res as Promise<unknown>).then === 'function') {
        void (res as Promise<unknown>).then(() => {
          if (token !== breatherToken || !isPlaying()) return;
          void sayLine?.('cons_okafor_01');
        });
      }
    }),
    events.on('conservatory:mist_state', ({ active }) => {
      if (active) {
        if (!isPlaying()) return;
        if (audio.hasSound('misterValve')) {
          audio.play('misterValve', {
            bus: 'sfx',
            position: DOME_MIST_POS.clone(),
            gain: 0.7,
            reverb: 0.7,
            occlude: false,
          });
        }
        if (!mistLoop) {
          const loopSound: SoundName | null = audio.hasSound('ambHydroMisters')
            ? 'ambHydroMisters'
            : audio.hasSound('misterSpray')
              ? 'misterSpray'
              : null;
          if (loopSound) {
            mistLoop = audio.loop(loopSound, {
              bus: 'sfx',
              position: DOME_MIST_POS.clone(),
              gain: 0.72,
              reverb: 0.72,
              occlude: false,
            });
          }
        }
        onToast?.('Mist sprinklers active', '15 s white-noise acoustic cover');
      } else {
        stopMistLoop(true);
      }
    }),
    events.on('conservatory:cutscene', ({ active }) => {
      if (active) breatherToken++;
      setCutscene(active);
    }),
    events.on('conservatory:state', ({ state, silent }) => {
      if (!silent && state === 'cleared') {
        onToast?.('Conservatory cleared', 'Skybridge bulkhead unlocked');
      }
    }),
    events.on('conservatory:caught', () => {
      breatherToken++;
      stopMistLoop(false);
      setCutscene(false);
      onCaught?.();
    }),
    events.on('game:restarted', () => resetLocalState()),
    events.on('level:reset', () => resetLocalState()),
  ];

  return () => {
    resetLocalState();
    for (const off of unsubs) off();
  };
}

/**
 * The encounter state a checkpoint or a debug jump restores (ep03-conservatory-overhaul, spec "Conservatory jumps and
 * checkpoints restore the encounter"). Everything from `cp_conservatory_clear` on is `cleared` (door unlocked, tank
 * scorched); anything earlier, and no checkpoint, is `breather` (Stalker hidden, door locked, fire out).
 */
export function conservatoryRestoreForCheckpoint(checkpoint: string | null | undefined): ConservatoryRestorePayload {
  return CLEARED_CHECKPOINTS.has(checkpoint ?? '') ? { state: 'cleared' } : { state: 'breather' };
}

const CLEARED_CHECKPOINTS: ReadonlySet<string> = new Set(['cp_conservatory_clear', 'cp_skybridge_airlock', 'cp_skybridge_entry', 'cp_relay_gallery', 'cp_relay_post_flood']);

/**
 * The restore a Conservatory debug jump emits. `conservatory_lift` and `conservatory_stealth` map to the closest
 * states the encounter has today (the lift climb and the split stealth are built by later tasks 6.2 and 5.x).
 */
export const CONSERVATORY_JUMP_RESTORES: Readonly<Record<string, ConservatoryRestorePayload>> = {
  conservatory: { state: 'breather' },
  conservatory_lift: { state: 'breather' },
  conservatory_stealth: { state: 'stealth' },
  conservatory_clear: { state: 'cleared' },
};
