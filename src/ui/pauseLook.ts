/**
 * The curve of the paused world's colour change (pause-transitions, openspec animate-pause-menu D4): how far the grade
 * has drained the frozen picture, and the brief colour fringe on the way in. Pure; the session feeds it real frame time.
 */

export interface PauseLook {
  /** 0 is the world's own look, 1 the full paused look. */
  amount: number;
  /** Strength of the chromatic fringe pulse, 0..1. */
  fringe: number;
  /** Where the current change is heading, 0 or 1. */
  target: number;
  /** The amount the current change started from, and the seconds since it did. */
  from: number;
  elapsed: number;
}

export interface PauseLookInput {
  target: number;
  /** Real seconds since the last step. */
  dt: number;
  reducedMotion: boolean;
  reducedFlashing: boolean;
}

const RISE = 0.25;
const FALL = 0.15;
const PLAIN_RISE = 0.15;
const FRINGE_PEAK = 0.06;
const FRINGE_END = 0.2;

/** Jump straight to the end state. */
export function snap(target: number): PauseLook {
  return { amount: target, fringe: 0, target, from: target, elapsed: RISE };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function fringeAt(t: number): number {
  if (t >= FRINGE_END) return 0;
  return t < FRINGE_PEAK ? t / FRINGE_PEAK : (FRINGE_END - t) / (FRINGE_END - FRINGE_PEAK);
}

export function step(state: PauseLook, { target, dt, reducedMotion, reducedFlashing }: PauseLookInput): PauseLook {
  const turned = target !== state.target;
  const from = turned ? state.amount : state.from;
  const elapsed = (turned ? 0 : state.elapsed) + dt;
  let amount: number;
  let fringe = 0;
  if (target < state.amount) {
    amount = clamp01(state.amount - dt / FALL);
  } else if (state.amount >= target) {
    amount = target;
  } else if (reducedMotion) {
    amount = Math.min(target, state.amount + dt / PLAIN_RISE);
  } else {
    const left = 1 - clamp01(elapsed / RISE);
    amount = from + (target - from) * (1 - left * left);
    if (!reducedFlashing) fringe = fringeAt(elapsed);
  }
  return { amount, fringe, target, from, elapsed };
}
