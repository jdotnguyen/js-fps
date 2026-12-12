/**
 * The examine-object foley (examine-objects D12; scripts/examine-generate.ts): the sounds of the player working a small
 * object held close to his face. Part of the sound registry (./index.ts).
 *
 * They are played non-positional and close, since the object is in Jay's hands: `audio.play(EXAMINE_SOUNDS.press, { bus: 'sfx', gain })` (../examineSounds.ts)
 * on the `sfx` bus with no `position`. `tick` has three variants picked per play, short enough to repeat quickly.
 */

export const samples = {
  examineRaise: 'assets/audio/examine/examine-raise.mp3',
  examineLower: 'assets/audio/examine/examine-lower.mp3',
  examinePress: 'assets/audio/examine/examine-press.mp3',
  examineLatch: 'assets/audio/examine/examine-latch.mp3',
  examineTick: [
    'assets/audio/examine/examine-tick-1.mp3',
    'assets/audio/examine/examine-tick-2.mp3',
    'assets/audio/examine/examine-tick-3.mp3',
  ],
  examineSlide: 'assets/audio/examine/examine-slide.mp3',
  examineHinge: 'assets/audio/examine/examine-hinge.mp3',
  examineTake: 'assets/audio/examine/examine-take.mp3',
  examineClunk: 'assets/audio/examine/examine-clunk.mp3',
} as const satisfies Record<string, string | readonly string[]>;
