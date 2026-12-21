type Flags = Record<string, string | boolean | number>;
export const dials = ['Input', 'Balance', 'Damping'] as const;
export const trialTarget = [6, 4, 8] as const;

export function trial(flags: Flags) {
  const read = () => [2, 6, 3].map((fallback, i) => Number(flags['road_dial_' + i] ?? fallback));
  const misses = () => Number(flags.road_misses ?? 0);
  function set(i: number, amount: number) {
    if (flags.road_stable || !dials[i]) return;
    flags['road_dial_' + i] = Math.min(10, Math.max(0, Math.round(amount)));
  }
  function hint() {
    const i = read().findIndex((v, j) => v !== trialTarget[j]);
    return i < 0 ? 'Run the trial again.' : `${dials[i]}   ${read()[i]! < trialTarget[i]! ? '↑ increase' : '↓ decrease'}`;
  }
  function run() {
    if (flags.road_stable) return null;
    const levels = read();
    if (levels.every((v, i) => v === trialTarget[i])) {
      flags.road_stable = true;
      return 'trialWin';
    }
    flags.road_misses = misses() + 1;
    if (misses() === 1) return 'trialMiss';
    if (misses() === 2) return levels[2]! < trialTarget[2] ? 'trialRebound' : 'trialCentre';
    return 'trialHint';
  }
  function assist() {
    if (misses() >= 3) trialTarget.forEach((v, i) => set(i, v));
  }
  function file() {
    if (!flags.road_stable || flags.road_trial_done) return false;
    flags.road_trial_done = true;
    return true;
  }
  return { read, misses, set, run, assist, hint, file };
}

// The reference and the live trace use the same display model. Each knob
// controls a separate feature of the curve so that matching it is unambiguous.
export function trace(t: number, levels: readonly number[] = trialTarget) {
  const rise = Math.exp(-((t - .17) ** 2) * 210) * levels[0]! / 10;
  const tail = Math.max(0, t - .24);
  return rise + (levels[1]! - trialTarget[1]) * .075 * Math.min(1, t * 4) +
    Math.sin(tail * 30) * Math.exp(-tail * 2) * (trialTarget[2] - levels[2]!) * .12;
}
