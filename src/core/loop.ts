/**
 * Fixed-timestep simulation with variable-rate rendering (ADR-0001).
 */
export interface Clock {
  /** Simulation step in seconds. */
  readonly step: number;
  /** 1 = normal, 0 = paused, <1 = slow motion. */
  scale: number;
  /** Simulated seconds since start. */
  elapsed: number;
  /** Simulation steps run since start. */
  steps: number;
}

export interface LoopHooks {
  update(dt: number): void;
  render(alpha: number, frameDt: number): void;
}

/** The fixed simulation step, seconds. Physics that depends on the step (the motor's jump reach) reads this. */
export const SIM_STEP = 1 / 60;

/** Longest real frame we accept, so a backgrounded tab doesn't explode the sim. */
const MAX_FRAME = 0.25;

export class Loop {
  readonly clock: Clock;
  private readonly hooks: LoopHooks;
  private readonly maxSteps: number;
  private acc = 0;
  private last = -1;
  private raf = 0;
  /** When the next capped frame is due (ms, rAF clock); -1 = not started. */
  private due = -1;
  private readonly frameCap: () => number;

  /** `frameCap`: the most frames a second to run (the `frameRateCap` setting); 0 runs every display frame. */
  constructor(hooks: LoopHooks, step = SIM_STEP, maxSteps = 5, frameCap: () => number = () => 0) {
    this.hooks = hooks;
    this.maxSteps = maxSteps;
    this.frameCap = frameCap;
    this.clock = { step, scale: 1, elapsed: 0, steps: 0 };
  }

  /**
   * Advance by one real frame. Pure apart from hook calls, so it is unit-testable.
   * Returns the number of simulation steps run.
   */
  advance(frameDt: number): number {
    const dt = Math.min(Math.max(frameDt, 0), MAX_FRAME);
    const { step } = this.clock;
    this.acc += dt * this.clock.scale;
    let n = 0;
    while (this.acc >= step && n < this.maxSteps) {
      this.hooks.update(step);
      this.acc -= step;
      this.clock.elapsed += step;
      this.clock.steps++;
      n++;
    }
    // Spiral-of-death guard: drop backlog we could not catch up on.
    if (n === this.maxSteps && this.acc >= step) this.acc = 0;
    this.hooks.render(this.acc / step, dt);
    return n;
  }

  start(): void {
    if (this.raf) return;
    const tick = (now: number): void => {
      if (!this.frameDue(now)) {
        this.raf = requestAnimationFrame(tick);
        return;
      }
      const frameDt = this.last < 0 ? 0 : (now - this.last) / 1000;
      this.last = now;
      this.advance(frameDt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = -1;
    this.due = -1;
  }

  /**
   * Whether a display frame at `now` (ms) runs under the frame cap. Frames come due on a fixed schedule, so a cap
   * that does not divide the display rate still averages to it (60 on a 144 Hz display, not every third frame's 48).
   * A frame is taken when it is within half a millisecond of due; a schedule that falls behind restarts from now.
   */
  frameDue(now: number): boolean {
    const cap = this.frameCap();
    if (!(cap > 0)) {
      this.due = -1;
      return true;
    }
    const interval = 1000 / cap;
    if (this.due < 0 || now - this.due > interval) {
      this.due = now + interval;
      return true;
    }
    if (now < this.due - 0.5) return false;
    this.due += interval;
    return true;
  }
}
