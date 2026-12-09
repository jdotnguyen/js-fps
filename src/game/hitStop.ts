/**
 * Head-burst hit-stop (openspec visceral-gore-overhaul D13): when a player shot bursts the head of a living infected in
 * full gore, the game clock drops to `HIT_STOP_SCALE` for `HIT_STOP_SECONDS` of real time, then goes back. It reads as
 * weight on the hit, not a stutter, so it is short, never stacks, and never fights a scripted scale.
 *
 * It ticks on real frame time, so it ends even while the scaled clock is nearly stopped. Audio is not slowed (it does not
 * read the clock): the head-burst sound plays through it.
 */

/** The game clock's scale during a stop: nearly still, not frozen, so the burst's particles still creep out. */
export const HIT_STOP_SCALE = 0.06;
/** Real seconds a stop lasts. */
export const HIT_STOP_SECONDS = 0.04;
/** Real seconds after a stop starts before another may: a blast through two heads stops once. */
export const HIT_STOP_GAP = 0.35;

/** The part of the loop's clock a stop drives. */
export interface HitStopClock {
  scale: number;
}

/** What the session knows when a burst happens. */
export interface HitStopState {
  /** In play: not the title or a menu. */
  playing: boolean;
  /** The scene is frozen (pause menu, map, tutorial pop-up). */
  paused: boolean;
  /** Jay is dead or downed. */
  dead: boolean;
  /** Reduced gore: no head bursts, so no stop. */
  reducedGore: boolean;
}

export interface HitStopHost {
  /** The loop's clock, or null before it exists. */
  clock(): HitStopClock | null;
  state(): HitStopState;
}

export class HitStop {
  private readonly host: HitStopHost;
  /** The scale found when the stop began, put back when it ends. */
  private found = 1;
  /** Real seconds of stop left (0: none running). */
  private left = 0;
  /** The frame that began the stop already ran at full scale: it does not count against the stop. */
  private fresh = false;
  /** Real seconds until another stop may begin. */
  private gap = 0;

  constructor(host: HitStopHost) {
    this.host = host;
  }

  /** A stop is running now. */
  get active(): boolean {
    return this.left > 0;
  }

  /** A head burst happened: begin a stop if the rules allow one. Returns whether it began. */
  trigger(): boolean {
    if (this.left > 0 || this.gap > 0) return false;
    const clock = this.host.clock();
    if (!clock) return false;
    const s = this.host.state();
    if (!s.playing || s.paused || s.dead || s.reducedGore) return false;
    // A sequence that holds its own scale (a slow-motion beat, or 0) keeps it: a stop never starts over one.
    if (clock.scale !== 1) return false;
    this.found = clock.scale;
    clock.scale = HIT_STOP_SCALE;
    this.left = HIT_STOP_SECONDS;
    this.gap = HIT_STOP_GAP;
    this.fresh = true;
    return true;
  }

  /** Advance on real frame time (seconds), whatever the game clock's scale. */
  tick(realDt: number): void {
    const dt = Math.max(0, realDt);
    this.gap = Math.max(0, this.gap - dt);
    if (this.left <= 0) return;
    const clock = this.host.clock();
    // Something else took the scale (a scripted timeScale, a reset): leave theirs alone.
    if (!clock || clock.scale !== HIT_STOP_SCALE) {
      this.left = 0;
      return;
    }
    if (this.fresh) {
      this.fresh = false;
      return;
    }
    this.left -= dt;
    if (this.left <= 0) {
      this.left = 0;
      clock.scale = this.found;
    }
  }

  /** End a running stop now (death, restart, title), putting the scale back unless something else already changed it. */
  cancel(): void {
    if (this.left <= 0) return;
    this.left = 0;
    const clock = this.host.clock();
    if (clock && clock.scale === HIT_STOP_SCALE) clock.scale = this.found;
  }

  /** Forget a running stop and the gap (a new game). Does not touch the clock: call `cancel()` first to restore it. */
  reset(): void {
    this.left = 0;
    this.gap = 0;
    this.fresh = false;
  }
}
