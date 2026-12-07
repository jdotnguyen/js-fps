import * as THREE from 'three';
import type { P3 } from '../ai/nav.ts';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';

/**
 * Runtime session wiring for Episode 3's Main Stairwell vertical chase (`stairwellChase`,
 * openspec ep03-stairwell-chase Task 4.2).
 *
 * Plays positional reverberant shaft audio (pounding metal grates, electrical breaker pops,
 * echoing Stalker roars with a vertical shaft slapback copy), triggers panicked Giles/Okafor
 * dialogue barks, and executes the Beat 2 -> Beat 3 mid-climb skip to `cp_stairwell_climb`.
 */

export interface StairwellAudioTarget {
  hasSound(name: SoundName): boolean;
  play(
    name: SoundName,
    opts?: {
      bus?: 'sfx' | 'ambience' | 'voice';
      position?: THREE.Vector3;
      gain?: number;
      rate?: number;
      reverb?: number;
      delay?: number;
      cutoff?: number;
      occlude?: boolean;
      refDistance?: number;
    },
  ): void;
  /** Low-pass everything but speech for `seconds` (the engine's damage muffle), then open back up. */
  muffle?(seconds?: number, cutoff?: number): void;
}

export interface StairwellWiringDeps {
  events: EventBus;
  audio: StairwellAudioTarget;
  isPlaying: () => boolean;
  reducedFlashing: () => boolean;
  /** Play a dialogue line id from `stairwell_chase.json` (with subtitles). */
  sayLine?: (lineId: string) => void;
  /** Teleport player & save checkpoint on the Beat 2 -> Beat 3 mid-climb skip. */
  onMidClimbSkip?: (to: P3, checkpoint: string) => void;
  /**
   * The Flight 8B collapse shot (ep03-conservatory-overhaul D12): `target` given, lock movement and look and turn the view
   * onto it; null, hand the view back.
   */
  onCollapseFrame?: (target: P3 | null) => void;
}

/** Cutoff (Hz) of the ringing near-silence after the Flight 8B fall: dull enough to read as ears ringing, speech stays clear. */
export const COLLAPSE_RING_CUTOFF = 380;

/** Vertical shaft slapback echo delay (s) and gain scale for roaring/metallic impacts in the 32 m shaft. */
const SHAFT_ECHO_DELAY = 0.22;
const SHAFT_ECHO_GAIN = 0.38;

export function wireStairwellChase(deps: StairwellWiringDeps): () => void {
  const { events, audio, isPlaying, reducedFlashing, sayLine, onMidClimbSkip, onCollapseFrame } = deps;

  events.emit('stairwell:reduced_flashing', { enabled: reducedFlashing() });

  const unsubs = [
    events.on('stairwell:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      const gain = cue.gain ?? 0.85;
      const reverb = cue.reverb ?? 0.75;
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain,
        reverb,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(pos && isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
        occlude: false,
      });
      // Add a band-limited vertical shaft echo copy for roars and heavy metallic impacts
      if (pos && (isStalker || cue.sound === 'concourseMetalTear' || cue.sound === 'floodDoorSlam')) {
        audio.play(cue.sound, {
          bus: 'sfx',
          position: new THREE.Vector3(pos.x * 0.5, pos.y + 6.0, pos.z * 0.5),
          gain: gain * SHAFT_ECHO_GAIN,
          reverb: Math.min(1, reverb + 0.15),
          delay: SHAFT_ECHO_DELAY,
          cutoff: 1900,
          rate: (cue.rate ?? 1) * 0.96,
          ...(isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
          occlude: false,
        });
      }
    }),
    events.on('stairwell:bark', ({ id }) => {
      if (!isPlaying()) return;
      sayLine?.(id);
    }),
    events.on('stairwell:collapse_frame', ({ active, target }) => {
      if (active && target && isPlaying()) onCollapseFrame?.(target);
      else if (!active) onCollapseFrame?.(null);
    }),
    events.on('stairwell:ring', ({ seconds }) => {
      if (!isPlaying()) return;
      audio.muffle?.(seconds, COLLAPSE_RING_CUTOFF);
    }),
    events.on('stairwell:mid_climb_skip', ({ to, checkpoint }) => {
      events.emit('stairwell:reduced_flashing', { enabled: reducedFlashing() });
      onMidClimbSkip?.(to, checkpoint);
    }),
  ];

  return () => {
    for (const off of unsubs) off();
  };
}
