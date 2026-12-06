import type { SoundName } from '../audio/sounds.ts';
import type { HuntCue } from './hunt.ts';

/**
 * The R06 hunter's one shriek (openspec ep01-playthrough-audit D11, superseding blade-creature-aggression D8; blade-creature
 * "The hunter shrieks when it charges"): which sound an `enemy:hunt` cue plays, if any. An enemy shrieks once, on its
 * first `burst` since `reset()`, which is the burst it breaks into straight out of its landing. It never shrieks on a
 * later burst or when it coils for a lunge.
 */

/** The sound for the burst cue, and the existing creature sound that stands in until it has loaded. */
export const SHRIEK_SOUNDS: Readonly<Record<'burst', { sound: SoundName; fallback: SoundName }>> = {
  burst: { sound: 'bladeShriekBurst', fallback: 'stalkerSnarl' },
};

export class HuntShrieks {
  private readonly shrieked = new Set<string>();

  /** The sound a cue from enemy `id` plays, or null when it has already shrieked or the cue is a lunge. */
  cue(id: string, phase: HuntCue): SoundName | null {
    if (phase !== 'burst' || this.shrieked.has(id)) return null;
    this.shrieked.add(id);
    return SHRIEK_SOUNDS.burst.sound;
  }

  reset(): void {
    this.shrieked.clear();
  }
}
