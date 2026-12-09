import type * as THREE from 'three';
import type { GoreMode } from '../actors/gore.ts';
import type { SeverEvent } from '../actors/humanoid.ts';
import { Rng } from '../core/rng.ts';
import type { SoundName } from './sounds.ts';

export interface SeverAudioLike {
  hasSound(name: SoundName): boolean;
  variantCount?(name: SoundName): number;
  play(name: SoundName, opts?: { bus?: 'sfx'; gain?: number; rate?: number; variant?: number; position?: THREE.Vector3; reverb?: number }): unknown;
}

/**
 * Positional wet crunch/tear/burst audio for combat limb severs and head explosions (design D7).
 * Rotates through `kill_crunch` takes so consecutive severs never repeat the same crunch back-to-back, falls back to
 * procedural `fleshTear` before samples settle, and ducks/mutes wet bursts in reduced gore mode.
 */
export class SeverAudioPlayer {
  private lastCrunch = -1;
  private readonly rng: Rng;

  constructor(rng = new Rng('sever-audio')) {
    this.rng = rng;
  }

  play(audio: SeverAudioLike | undefined, ev: Pick<SeverEvent, 'region' | 'point' | 'intensity'>, mode: GoreMode): SoundName[] {
    if (!audio) return [];
    const played: SoundName[] = [];
    const reduced = mode === 'reduced';
    const duck = reduced ? 0.6 : 1;
    const isHead = ev.region === 'head';
    const pos = ev.point.clone();

    if (audio.hasSound('kill_crunch')) {
      const count = Math.max(1, audio.variantCount?.('kill_crunch') ?? 4);
      let variant = this.rng.int(0, count - 1);
      if (count > 1 && variant === this.lastCrunch) {
        variant = (variant + 1 + this.rng.int(0, count - 2)) % count;
      }
      this.lastCrunch = variant;
      audio.play('kill_crunch', {
        bus: 'sfx',
        gain: (isHead ? 0.92 : 0.78) * duck,
        rate: this.rng.range(isHead ? 0.94 : 0.96, isHead ? 1.05 : 1.08),
        variant,
        position: pos,
        reverb: isHead ? 0.36 : 0.32,
      });
      played.push('kill_crunch');
    }

    if (isHead) {
      if (!reduced) {
        const burstSound: SoundName | null = audio.hasSound('kill_burst') ? 'kill_burst' : audio.hasSound('fleshTear') ? 'fleshTear' : null;
        if (burstSound) {
          audio.play(burstSound, {
            bus: 'sfx',
            gain: 0.96,
            rate: this.rng.range(0.94, 1.06),
            position: pos,
            reverb: 0.38,
          });
          played.push(burstSound);
        }
      }
    } else {
      const tearSound: SoundName | null = audio.hasSound('kill_tear') ? 'kill_tear' : audio.hasSound('fleshTear') ? 'fleshTear' : null;
      if (tearSound) {
        audio.play(tearSound, {
          bus: 'sfx',
          gain: 0.76 * duck,
          rate: this.rng.range(0.95, 1.07),
          position: pos,
          reverb: 0.32,
        });
        played.push(tearSound);
      }
    }
    return played;
  }

  get lastCrunchVariant(): number {
    return this.lastCrunch;
  }
}
