import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_PURR_GAIN, STALKER_PURR_SOUND, STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import type { P3 } from '../ai/nav.ts';
import type { GalleryPhase, RadioDisplay, ConservatoryRestorePayload } from '../world/setpieces/conservatoryEncounter.ts';
import { reached } from './stairwellOrder.ts';

export interface ConservatoryLoopHandle {
  stop(fadeSec?: number): void;
  setGain?(value: number, timeConstant?: number): void;
  setPosition?(x: number, y: number, z: number): void;
}

export interface ConservatoryPlayOptions {
  bus?: 'sfx' | 'ambience' | 'voice' | 'music';
  /** Seconds before a one-shot sounds. */
  delay?: number;
  /** Where in its file a loop starts (s); left out, anywhere. */
  offset?: number;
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
  /** Show a subtle HUD toast on encounter clear. */
  onToast?: (title: string, detail: string) => void;
  onGallery?: (phase: GalleryPhase, at: P3, watch: P3) => void;
  onRadio?: (bars: RadioDisplay) => void;
  /** The difficulty's scale of how far the Stalker hears (`stalkerHearing`). */
  hearingScale?: () => number;
}

/** The breather's calm loop: its level, and how long it takes to fade at the first bang (s). */
const CALM_MUSIC = { gain: 0.55, fadeIn: 3.0, fadeOut: 2.5 } as const;
export function wireConservatory(deps: ConservatoryWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, radioAt, onCutsceneChange, onWalkpastFrame, onCaught, onReset, onToast, onGallery, onRadio, hearingScale } = deps;

  let calmMusic: ConservatoryLoopHandle | null = null;
  let motor: ConservatoryLoopHandle | null = null;
  let motorAt: P3 | null = null;
  const startMotor = (): void => {
    if (motor || !motorAt || !isPlaying() || !audio.hasSound('pumpRoom')) return;
    motor = audio.loop('pumpRoom', { bus: 'sfx', position: new THREE.Vector3(motorAt.x, motorAt.y, motorAt.z), gain: 1.2, refDistance: 9, occlude: false });
  };
  const stopMotor = (fade: number): void => {
    motorAt = null;
    motor?.stop(fade);
    motor = null;
  };
  let purr: ConservatoryLoopHandle | null = null;
  let cutsceneActive = false;

  let framing = false;

  const releaseFrame = (): void => {
    if (!framing) return;
    framing = false;
    onWalkpastFrame?.(null, 0);
  };

  const stopPurr = (): void => {
    purr?.stop(0.3);
    purr = null;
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

  let holdingRadio = false;
  const resetLocalState = (): void => {
    stopMotor(0.1);
    stopPurr();
    stopCalmMusic(0.3);
    setCutscene(false);
    if (holdingRadio) onRadio?.(null);
    holdingRadio = false;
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
    events.on('conservatory:pump', ({ running, at, instant }) => {
      if (!running) return stopMotor(instant ? 0 : 1.8);
      motorAt = at;
      startMotor();
    }),
    events.on('conservatory:gallery', ({ phase, at, watch }) => onGallery?.(phase, at, watch)),
    events.on('conservatory:radio', ({ bars }) => {
      holdingRadio = bars !== null;
      onRadio?.(bars);
    }),
    events.on('conservatory:tank_blast', ({ instant }) => {
      if (instant || !isPlaying() || !audio.hasSound('conservatoryBlastTail')) return;
      audio.play('conservatoryBlastTail', { bus: 'music', gain: 1.25 });
    }),
    // The purr the Stalker carries: with eyes shut, its place can be followed (D4).
    events.on('conservatory:stalker_at', (s) => {
      if (!s.active || !isPlaying()) return stopPurr();
      startMotor();
      if (purr) purr.setPosition?.(s.at.x, s.at.y, s.at.z);
      else if (audio.hasSound(STALKER_PURR_SOUND)) {
        purr = audio.loop(STALKER_PURR_SOUND, { bus: 'sfx', position: new THREE.Vector3(s.at.x, s.at.y, s.at.z), gain: STALKER_PURR_GAIN, reverb: 0.6, occlude: false, refDistance: STALKER_REF_DISTANCE });
      }
    }),
    events.on('conservatory:step', () => {
      events.emit('conservatory:hearing', { scale: hearingScale?.() ?? 1 });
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
        onToast?.('Rootworks', 'Take the escape stairs');
      }
    }),
    events.on('conservatory:caught', () => {
      stopPurr();
      setCutscene(false);
      stopMotor(0);
      onCaught?.();
    }),
    // Not the music or Giles: the checkpoint's own `conservatory:restore` has already put those back by now, for the step it
    // resumes, and this would stop them again.
    events.on('game:restarted', () => {
      // A checkpoint listener can already have rebuilt the pump loop here.
      stopPurr();
      setCutscene(false);
      onReset?.();
    }),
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
 * scorched), with the burned Stalker lying in the dome at `cp_conservatory_clear` alone; the stealth's own resume at their step; anything earlier, and no checkpoint, is `breather` (Stalker hidden, door locked, fire out).
 */
export function conservatoryRestoreForCheckpoint(checkpoint: string | null | undefined): ConservatoryRestorePayload {
  if (checkpoint === 'cp_conservatory_clear') return { state: 'cleared', body: true };
  if (reached(checkpoint, 'cp_conservatory_clear')) return { state: 'cleared' };
  return STEALTH_CHECKPOINTS[checkpoint ?? ''] ?? { state: 'breather' };
}

/**
 * The stealth's checkpoints (ep03-conservatory-blackout D14), one at the start of each step; the valve and the breaker share
 * the tank's, with the valve shut again.
 */
const STEALTH_CHECKPOINTS: Readonly<Record<string, ConservatoryRestorePayload>> = {
  cp_conservatory_stealth: { state: 'stealth', step: 'lights' },
  cp_conservatory_dark: { state: 'stealth', step: 'tank' },
  cp_rootworks: { state: 'stealth', step: 'tank', route: 'basin' },
  cp_rootworks_filter: { state: 'stealth', step: 'tank', route: 'filter' },
  cp_conservatory_tank: { state: 'stealth', step: 'tank', tankReached: true },
};

/**
 * The restore a Conservatory debug jump emits (spec "Conservatory jumps and checkpoints restore the encounter"):
 * `conservatory` the breather at the entry, `conservatory_lift` the start of the lift climb (D8) at Giles's bench,
 * `conservatory_stealth`, `conservatory_dark` and `conservatory_tank` the stealth at the start of a step (doors forced, the
 * Stalker on its loop): the console to find, the dark dome at the console, and the tank with its valve shut, and
 * `conservatory_clear` the blast's aftermath. Where each lands is `DEBUG_JUMPS` (session.ts).
 */
export const CONSERVATORY_JUMP_RESTORES: Readonly<Record<string, ConservatoryRestorePayload>> = {
  conservatory: { state: 'breather' },
  conservatory_lift: { state: 'lift_climb' },
  conservatory_stealth: { state: 'stealth', step: 'lights' },
  conservatory_dark: { state: 'stealth', step: 'tank' },
  rootworks: { state: 'stealth', step: 'tank', route: 'basin' },
  rootworks_filter: { state: 'stealth', step: 'tank', route: 'filter' },
  conservatory_tank: { state: 'stealth', step: 'tank', tankReached: true },
  conservatory_clear: { state: 'cleared', body: true },
};
