import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import type { ConservatoryRestorePayload } from '../world/setpieces/conservatoryEncounter.ts';
import { SHADOW } from '../world/setpieces/conservatory/shadow.ts';

/**
 * Runtime session wiring for Episode 3's Conservatory encounter (`conservatoryEncounter`,
 * openspec ep03-conservatory Task 4.2, ep03-conservatory-overhaul D8-D9).
 *
 * Routes positional dome audio (and Giles's radio static, from his handheld), runs the breather's calm music until the
 * first bang from the lift shaft, manages the 15 s white-noise mist sprinkler audio loop, locks player movement during
 * the walk-past, says the encounter's lines (a stale hint is dropped, not said late), tells the encounter where the
 * walk-past's static sounded, holds and moves Giles in his stealth `shadow` mode (ep03-conservatory-overhaul D10; his whispers are barks, said at his
 * position as local lines), and triggers the death/checkpoint-restart handler on contact.
 */

export interface ConservatoryLoopHandle {
  stop(fadeSec?: number): void;
}

export interface ConservatoryPlayOptions {
  bus?: 'sfx' | 'ambience' | 'voice' | 'music';
  position?: THREE.Vector3;
  gain?: number;
  rate?: number;
  reverb?: number;
  occlude?: boolean;
  refDistance?: number;
  /** Out of a handheld radio's small speaker at `position` (diegetic comms). */
  handset?: boolean;
}

export interface ConservatoryAudioTarget {
  hasSound(name: SoundName): boolean;
  play(name: SoundName, opts?: ConservatoryPlayOptions): void;
  loop(name: SoundName, opts?: ConservatoryPlayOptions): ConservatoryLoopHandle;
}

export interface ConservatoryWiringDeps {
  events: EventBus;
  audio: ConservatoryAudioTarget;
  isPlaying: () => boolean;
  /**
   * Play a dialogue line id from `conservatory.json` (with subtitles). `stillValid`: asked again when the line would
   * start after waiting behind another; false drops it (a stale hint, bug 10).
   */
  sayLine?: (lineId: string, opts?: { stillValid?: () => boolean }) => void | Promise<unknown>;
  /** Where Giles's handheld radio is right now (his chest), or null with no Giles: radio sounds play only from there. */
  radioAt?: () => THREE.Vector3 | null;
  /** Lock or unlock player movement during the bright-light walk-past cutscene. */
  onCutsceneChange?: (active: boolean) => void;
  /**
   * The walk-past's shot: hold the view on `target`, eased over `ease` s (called every frame as the Stalker walks), or
   * let go of it (null). Only between the encounter's pause and `gone`, inside its cutscene lock.
   */
  onWalkpastFrame?: (target: { x: number; y: number; z: number } | null, ease: number) => void;
  /** Handle one-hit kill when the blind Stalker catches the player in quiet stealth. */
  onCaught?: () => void;
  /** Clean up any death overlay on checkpoint restart or level reset. */
  onReset?: () => void;
  /** Show a subtle HUD toast on mist activation or encounter clear. */
  onToast?: (title: string, detail: string) => void;
  /**
   * Giles's `shadow` mode (ep03-conservatory-overhaul D10): hold him crouched (`set(true)`), walk him low to a spot facing
   * the Stalker (`move`), hand him back to his AI (`set(false)`). Only the encounter's events drive it.
   */
  shadow?: ConservatoryShadowTarget;
}

export interface ConservatoryShadowTarget {
  set(on: boolean): void;
  move(to: { x: number; y: number; z: number }, watch: { x: number; y: number; z: number }, speed: number, instant: boolean): void;
}

const DOME_MIST_POS = new THREE.Vector3(4.0, 37.5, -40.0);

/** The breather's calm loop: its level, and how long it takes to fade at the first bang (s). */
const CALM_MUSIC = { gain: 0.55, fadeIn: 3.0, fadeOut: 2.5 } as const;

export function wireConservatory(deps: ConservatoryWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, radioAt, onCutsceneChange, onWalkpastFrame, onCaught, onReset, onToast, shadow } = deps;

  let mistLoop: ConservatoryLoopHandle | null = null;
  let calmMusic: ConservatoryLoopHandle | null = null;
  let cutsceneActive = false;
  let shadowing = false;
  let framing = false;

  const releaseFrame = (): void => {
    if (!framing) return;
    framing = false;
    onWalkpastFrame?.(null, 0);
  };

  /** Into or out of Giles's shadow mode; out only lets go of him when the mode had him (never a scene's hold). */
  const setShadow = (on: boolean): void => {
    if (shadowing === on) return;
    shadowing = on;
    shadow?.set(on);
  };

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

  const stopCalmMusic = (fade: number): void => {
    calmMusic?.stop(fade);
    calmMusic = null;
  };

  const setCutscene = (active: boolean): void => {
    if (cutsceneActive === active) return;
    cutsceneActive = active;
    if (!active) releaseFrame();
    onCutsceneChange?.(active);
  };

  const resetLocalState = (): void => {
    stopMistLoop(false);
    stopCalmMusic(0.3);
    setCutscene(false);
    setShadow(false);
    onReset?.();
  };

  const unsubs = [
    events.on('conservatory:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      // Radio sound comes out of Giles's handheld, never into the player's ear: no radio, no sound.
      const radio = cue.from === 'radio' ? (radioAt?.() ?? null) : null;
      if (cue.from === 'radio' && !radio) return;
      const pos = radio ?? (cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined);
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain: cue.gain ?? 0.85,
        reverb: cue.reverb ?? 0.65,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(cue.refDistance !== undefined ? { refDistance: cue.refDistance } : pos && isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
        ...(radio ? { handset: true } : {}),
        occlude: false,
      });
    }),
    // The entry and bench lines are the sanctuary sequence's own (`conservatory_sanctuary`); these are the encounter's.
    events.on('conservatory:bark', ({ id, valid }) => {
      if (!isPlaying()) return;
      void sayLine?.(id, valid ? { stillValid: valid } : undefined);
    }),
    events.on('conservatory:calm_music', ({ on }) => {
      if (!on) {
        stopCalmMusic(CALM_MUSIC.fadeOut);
        return;
      }
      if (calmMusic || !isPlaying() || !audio.hasSound('conservatoryCalmMusic')) return;
      calmMusic = audio.loop('conservatoryCalmMusic', { bus: 'music', gain: CALM_MUSIC.gain });
    }),
    // The walk-past sequence played the static from Giles's radio: the Stalker turns toward where it sounded.
    events.on('conservatory:walkpast_static', () => {
      const at = radioAt?.();
      if (at) events.emit('conservatory:radio_heard', { x: at.x, y: at.y, z: at.z });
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
    events.on('conservatory:cutscene', ({ active }) => setCutscene(active)),
    events.on('conservatory:walkpast_frame', (f) => {
      if (!f.active) {
        releaseFrame();
      } else if (cutsceneActive && isPlaying()) {
        framing = true;
        onWalkpastFrame?.(f.target, f.ease);
      }
    }),
    events.on('conservatory:state', ({ state, silent }) => {
      if (!silent && state === 'cleared') {
        onToast?.('Conservatory cleared', 'Skybridge bulkhead unlocked');
      }
    }),
    events.on('conservatory:shadow', ({ active }) => setShadow(active)),
    events.on('conservatory:shadow_move', ({ to, watch, instant }) => {
      if (shadowing) shadow?.move(to, watch, SHADOW.speed, instant === true);
    }),
    events.on('conservatory:caught', () => {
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
 * The restore a Conservatory debug jump emits (spec "Conservatory jumps and checkpoints restore the encounter"):
 * `conservatory` the breather at the entry, `conservatory_lift` the start of the lift climb (D8) at Giles's bench,
 * `conservatory_stealth` the stealth just after the walk-past (doors forced, the Stalker in the forest), and
 * `conservatory_clear` the blast's aftermath. Where each lands is `DEBUG_JUMPS` (session.ts).
 */
export const CONSERVATORY_JUMP_RESTORES: Readonly<Record<string, ConservatoryRestorePayload>> = {
  conservatory: { state: 'breather' },
  conservatory_lift: { state: 'lift_climb' },
  conservatory_stealth: { state: 'stealth' },
  conservatory_clear: { state: 'cleared' },
};
