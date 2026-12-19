import type { Flags } from './upperDeck.ts';

export const motorMarks = 12;
export const jog = { left: -3, right: 2 } as const;
export type Jog = keyof typeof jog;
export interface MotorState {
  running: boolean;
  mark: number;
  guide: Jog | null;
  /** Signed travel since the last input. A load snaps directly to the saved mark. */
  travel: number;
}

const wrap = (mark: number) => (mark + motorMarks) % motorMarks;

// Search backwards once from the alignment notch. Each pilot points along a
// shortest path, including states reached by following the wrong pilot.
const guide = new Map<number, Jog>();
const queue = [0];
for (const target of queue) {
  for (const direction of Object.keys(jog) as Jog[]) {
    const from = wrap(target - jog[direction]);
    if (from === 0 || guide.has(from)) continue;
    guide.set(from, direction);
    queue.push(from);
  }
}

export function motorState(flags: Flags, travel = 0): MotorState {
  const running = !!flags.ud_motor;
  const mark = running ? 0 : Number(flags.ud_index ?? 7);
  const assisted = flags.ud_override || Number(flags.ud_jogs ?? 0) >= 5;
  return { running, mark, guide: assisted ? guide.get(mark) ?? null : null, travel };
}

export function jogMotor(flags: Flags, direction: Jog): MotorState | null {
  const state = motorState(flags);
  if (!flags.ud_card || !flags.ud_driven || !state.mark || state.running) return null;
  flags.ud_index = wrap(state.mark + jog[direction]);
  flags.ud_jogs = Number(flags.ud_jogs ?? 0) + 1;
  return motorState(flags, jog[direction]);
}
