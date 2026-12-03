/**
 * The pistol's reload timing, shared by Jay's viewmodel (its sound cues) and Giles's reload (squad-gun-discipline D2), so a
 * change to one changes both. `duration` is the length of the `Reload` clip in `public/assets/models/weapons/pistol.glb`
 * (a test checks it); the cues are seconds into that clip.
 */
export const PISTOL_RELOAD = {
  /** Seconds the whole reload takes: the `Reload` clip's length. */
  duration: 3.667,
  /** Magazine leaves the grip. */
  magOut: 0.62,
  /** Fresh magazine seats. */
  magIn: 2.15,
  /**
   * Rack sound start, near the end of the reload: the slide starts back at 3.05 s and is home at 3.25 s, and the sample's
   * two clicks (0.07 s and 0.21 s into it) land on the pull and on the snap home.
   */
  slide: 3.04,
} as const;
