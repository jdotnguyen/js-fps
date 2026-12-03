import type { SoundName } from '../audio/sounds.ts';
import type { HuntCue } from './hunt.ts';

/**
 * The R06 hunter's shrieks (openspec blade-creature-aggression design D8; blade-creature "The hunter shrieks when it
 * charges"): which sound an `enemy:hunt` cue plays, if any. One enemy shrieks at most once every `SHRIEK_GAP` seconds,
 * except that a coil always shrieks, because it is Jay's warning to sidestep.
 */

export const SHRIEK_GAP = 2.5;

/** The sound for each cue, and the existing creature sound that stands in until it has loaded. */
export const SHRIEK_SOUNDS: Readonly<Record<HuntCue, { sound: SoundName; fallback: SoundName }>> = {
  burst: { sound: 'bladeShriekBurst', fallback: 'stalkerSnarl' },
  lunge: { sound: 'bladeShriekLunge', fallback: 'stalkerCoilChitter' },
};

export class HuntShrieks {
  private readonly last = new Map<string, number>();

  /** The sound a cue from enemy `id` at `now` (seconds) plays, or null when it is too soon after the last. */
  cue(id: string, phase: HuntCue, now: number): SoundName | null {
    const prev = this.last.get(id);
    if (phase === 'burst' && prev !== undefined && now - prev < SHRIEK_GAP) return null;
    this.last.set(id, now);
    return SHRIEK_SOUNDS[phase].sound;
  }

  reset(): void {
    this.last.clear();
  }
}
