import type { SoundName } from './sounds.ts';

/**
 * The examine-object foley by verb (examine-objects D12; files in sounds/examine.ts): raise and lower (object up to the
 * face, put away), press, latch, tick (one ratchet notch, three variants), slide, hinge, take, clunk (blocked).
 * Played non-positional and close, since the object is in Jay's hands: `audio.play(EXAMINE_SOUNDS.press, { bus: 'sfx', gain })`.
 */
export const EXAMINE_SOUNDS = {
  raise: 'examineRaise',
  lower: 'examineLower',
  press: 'examinePress',
  latch: 'examineLatch',
  tick: 'examineTick',
  slide: 'examineSlide',
  hinge: 'examineHinge',
  take: 'examineTake',
  clunk: 'examineClunk',
} as const satisfies Record<string, SoundName>;

export type ExamineSound = keyof typeof EXAMINE_SOUNDS;
