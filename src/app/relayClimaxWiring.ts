import * as THREE from 'three';
import type { SoundName } from '../audio/sounds.ts';
import type { EventBus } from '../core/events.ts';
import { STALKER_REF_DISTANCE } from '../audio/stalkerAudio.ts';

/**
 * Runtime session wiring for Episode 3's Skybridge & Surface Relay climax (`relayClimax`,
 * openspec ep03-skybridge-and-relay Task 4.2).
 *
 * Routes positional hull groans, glass impacts, water-inrush roars, dialogue lines, camera shakes,
 * HUD toasts, credits pre-preparation, and Episode 3's ambient-only credits handoff on `relay:finished`.
 */

export interface RelayAudioTarget {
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
}

export interface RelayClimaxWiringDeps {
  events: EventBus;
  audio: RelayAudioTarget;
  isPlaying: () => boolean;
  sayLine?: (lineId: string) => void | Promise<unknown>;
  onShake?: (intensity: number, duration: number) => void;
  onToast?: (title: string, detail: string) => void;
  /** Pre-prepare Episode 3's ambient-only credits scene once the Relay Console unlocks. */
  prepareCredits?: () => void;
  /** Complete Episode 3 and open its ambient-only credits when `relay:finished` fires. */
  onEpisodeComplete?: () => void;
}

export function wireRelayClimax(deps: RelayClimaxWiringDeps): () => void {
  const { events, audio, isPlaying, sayLine, onShake, onToast, prepareCredits, onEpisodeComplete } = deps;
  let completed = false;

  const unsubs = [
    events.on('relay:sound', (cue) => {
      if (!isPlaying() || !audio.hasSound(cue.sound)) return;
      const isStalker = cue.sound.startsWith('stalker');
      const pos = cue.at ? new THREE.Vector3(cue.at.x, cue.at.y, cue.at.z) : undefined;
      audio.play(cue.sound, {
        bus: 'sfx',
        ...(pos ? { position: pos } : {}),
        gain: cue.gain ?? 0.85,
        reverb: cue.reverb ?? 0.7,
        ...(cue.rate !== undefined ? { rate: cue.rate } : {}),
        ...(pos && isStalker ? { refDistance: STALKER_REF_DISTANCE } : {}),
        occlude: false,
      });
    }),
    events.on('relay:bark', ({ id }) => {
      if (!isPlaying()) return;
      void sayLine?.(id);
    }),
    events.on('relay:shake', ({ intensity, duration }) => {
      if (!isPlaying()) return;
      onShake?.(intensity, duration);
    }),
    events.on('relay:state', ({ state, silent }) => {
      if (state === 'relay_ready') {
        prepareCredits?.();
        if (!silent) onToast?.('Flood interlock tripped', 'Surface Relay Console unlocked');
      } else if (state === 'buoy_launched' && !silent) {
        prepareCredits?.();
        onToast?.('Distress buoy deployed', '7 of 7 distress packets transmitted');
      }
    }),
    events.on('relay:finished', () => {
      if (completed) return;
      completed = true;
      onEpisodeComplete?.();
    }),
    events.on('level:reset' as never, () => {
      completed = false;
    }),
  ];

  return () => {
    for (const off of unsubs) off();
  };
}
