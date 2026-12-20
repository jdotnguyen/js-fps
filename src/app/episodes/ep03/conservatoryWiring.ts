import * as THREE from 'three';
import type { SoundName } from '../../../audio/sounds.ts';
import type { EventBus } from '../../../core/events.ts';
import type { ConservatoryRestorePayload } from '../../../world/setpieces/conservatoryEncounter.ts';
import { reached } from '../../stairwellOrder.ts';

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
}

export function wireConservatory({ events, audio, isPlaying }: ConservatoryWiringDeps): () => void {
  let music: ConservatoryLoopHandle | undefined;
  let active = false;
  const sync = () => {
    if (!active) {
      music?.stop(1.2);
      music = undefined;
    } else if (!music && isPlaying() && audio.hasSound('conservatoryCalmMusic')) {
      music = audio.loop('conservatoryCalmMusic', { bus: 'music', gain: 0.55 });
    }
  };
  const clear = () => { active = false; sync(); };
  const off = [
    events.on('conservatory:calm_music', ({ on }) => { active = on; sync(); }),
    events.on('game:mode', sync),
    events.on('level:reset', clear),
  ];
  return () => { clear(); for (const fn of off) fn(); };
}

export function conservatoryRestoreForCheckpoint(id: string | null | undefined): ConservatoryRestorePayload {
  return { state: reached(id, 'cp_skybridge_airlock') ? 'cleared' : 'breather' };
}
