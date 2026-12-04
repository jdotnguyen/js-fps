/**
 * Topside's masked voice (openspec post-credits-two-weeks-before D8), shared by `scripts/topside-voice-bake.ts` and
 * `scripts/earpiece-bleed-bake.ts`: pitch down with the formants kept, then the mask (a hollow lacquer peak, one early
 * reflection inside it, a lowpass), mixed with a quarter of the pitched, unmasked voice so the words stay clear.
 * docs/voice-casting-standard.md §5.
 */

/** Pitch factor: 0.85 is about three semitones down; 0.5 would be an octave. */
export const PITCH = 0.85;
export const MASK = 'equalizer=f=700:t=q:w=1.2:g=6,aecho=0.8:0.6:4:0.35,lowpass=f=4000';
/** Masked and unmasked shares of the mix. */
export const WEIGHTS = '0.75 0.25';

/** The mask as an ffmpeg filter graph from `[0:a]` to `[out]`, with `tail` (filters, comma-separated) after the mix. */
export function maskGraph(pitch: number, tail: string): string {
  return [
    `[0:a]rubberband=pitch=${pitch}:formant=preserved,asplit=2[plain][in]`,
    `[in]${MASK}[masked]`,
    `[masked][plain]amix=inputs=2:weights='${WEIGHTS}':normalize=0${tail ? `,${tail}` : ''}[out]`,
  ].join(';');
}
