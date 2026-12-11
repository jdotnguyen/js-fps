import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_PURR_GAIN, STALKER_PURR_SOUND, STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';
import { SHADOW_SPEED, type ConservatoryRestorePayload } from '../world/setpieces/conservatoryEncounter.ts';
import { reached } from './stairwellOrder.ts';

/**
 * Runtime session wiring for Episode 3's Conservatory encounter (`conservatoryEncounter`,
 * openspec ep03-conservatory Task 4.2, ep03-conservatory-overhaul D8-D9).
 *
 * Routes positional dome audio (and Giles's radio static, from his handheld), runs the breather's calm music until the
 * first bang from the lift shaft, plays the stealth's two music layers (ep03-conservatory-blackout D12) and the Stalker's
 * purr where it is, tells the encounter how far it hears on this difficulty, locks player movement during the walk-past, says the encounter's lines (a stale hint is dropped, not said late), tells the encounter where the
 * walk-past's static sounded, holds and moves Giles in his stealth `shadow` mode (ep03-conservatory-overhaul D10; his whispers are barks, said at his
 * position as local lines), and triggers the death/checkpoint-restart handler on contact.
 */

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
  /**
   * Giles's `shadow` mode (ep03-conservatory-overhaul D10): hold him crouched (`set(true)`), walk him low to a spot facing
   * the Stalker (`move`), hand him back to his AI (`set(false)`). Only the encounter's events drive it.
   */
  shadow?: ConservatoryShadowTarget;
  /** The difficulty's scale of how far the Stalker hears (`stalkerHearing`). */
  hearingScale?: () => number;
}

export interface ConservatoryShadowTarget {
  set(on: boolean): void;
  move(to: { x: number; y: number; z: number }, watch: { x: number; y: number; z: number }, speed: number, instant: boolean): void;
  /** Beckon Okafor over, facing `watch` (the `breaker` step). */
  wave?(watch: { x: number; y: number; z: number }): void;
}

/** The breather's calm loop: its level, and how long it takes to fade at the first bang (s). */
const CALM_MUSIC = { gain: 0.55, fadeIn: 3.0, fadeOut: 2.5 } as const;
/**
 * The stealth's music (ep03-conservatory-blackout D12). Both loops run from the same moment, the hunt silent, so it can come
 * in on the beat at any time: in while the Stalker warns, charges or has the tank, out once it is back on its loop. The
 * breaker cuts both dead; the tail follows the blast. The gains sit with the stairwell's cues on the quiet music bus.
 */
export const STEALTH_MUSIC = { dread: 1.9, hunt: 3.0, fadeIn: 2.5, huntIn: 0.5, huntOut: 3.5, fadeOut: 1.2, cut: 0.04, tail: 2.2, tailDelay: 1.6 } as const;

export function wireConservatory(deps: ConservatoryWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, radioAt, onCutsceneChange, onWalkpastFrame, onCaught, onReset, onToast, shadow, hearingScale } = deps;

  let calmMusic: ConservatoryLoopHandle | null = null;
  // The stealth's layers; one asked for out of play (a jump's restore) starts with the Stalker's first tick in play.
  let dreadWanted = false;
  let huntWanted = false;
  let dread: { base: ConservatoryLoopHandle; hunt: ConservatoryLoopHandle | null } | null = null;
  let purr: ConservatoryLoopHandle | null = null;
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

  const startDread = (): void => {
    if (dread || !dreadWanted || !isPlaying() || !audio.hasSound('conservatoryDread')) return;
    const base = audio.loop('conservatoryDread', { bus: 'music', gain: 0, offset: 0 });
    const hunt = audio.hasSound('conservatoryHunt') ? audio.loop('conservatoryHunt', { bus: 'music', gain: 0, offset: 0 }) : null;
    base.setGain?.(STEALTH_MUSIC.dread, STEALTH_MUSIC.fadeIn / 3);
    dread = { base, hunt };
    if (huntWanted) setHunted(true);
  };
  const stopDread = (fade: number): void => {
    dreadWanted = false;
    huntWanted = false;
    dread?.base.stop(fade);
    dread?.hunt?.stop(fade);
    dread = null;
  };
  const setHunted = (on: boolean): void => {
    huntWanted = on;
    dread?.hunt?.setGain?.(on ? STEALTH_MUSIC.hunt : 0, (on ? STEALTH_MUSIC.huntIn : STEALTH_MUSIC.huntOut) / 3);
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

  const resetLocalState = (): void => {
    stopDread(0.3);
    stopPurr();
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
    events.on('conservatory:dread', ({ on, cut }) => {
      if (!on) return stopDread(cut ? STEALTH_MUSIC.cut : STEALTH_MUSIC.fadeOut);
      dreadWanted = true;
      startDread();
    }),
    events.on('conservatory:hunted', ({ on }) => setHunted(on)),
    events.on('conservatory:tank_blast', ({ instant }) => {
      if (instant || !isPlaying() || !audio.hasSound('conservatoryBlastTail')) return;
      audio.play('conservatoryBlastTail', { bus: 'music', gain: STEALTH_MUSIC.tail, delay: STEALTH_MUSIC.tailDelay });
    }),
    // The purr the Stalker carries: with eyes shut, its place can be followed (D4).
    events.on('conservatory:stalker_at', (s) => {
      if (!s.active || !isPlaying()) return stopPurr();
      startDread();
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
        onToast?.('Conservatory cleared', 'Skybridge bulkhead unlocked');
      }
    }),
    events.on('conservatory:shadow', ({ active }) => setShadow(active)),
    events.on('conservatory:shadow_move', ({ to, watch, instant }) => {
      if (shadowing) shadow?.move(to, watch, SHADOW_SPEED, instant === true);
    }),
    events.on('conservatory:shadow_wave', ({ watch }) => {
      if (shadowing) shadow?.wave?.(watch);
    }),
    events.on('conservatory:caught', () => {
      stopPurr();
      setCutscene(false);
      onCaught?.();
    }),
    // Not the music or Giles: the checkpoint's own `conservatory:restore` has already put those back by now, for the step it
    // resumes, and this would stop them again.
    events.on('game:restarted', () => {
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
  conservatory_tank: { state: 'stealth', step: 'tank', tankReached: true },
  conservatory_clear: { state: 'cleared', body: true },
};
