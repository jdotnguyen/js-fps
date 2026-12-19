import type { Flags } from '../script/types.ts';

/** Count errands, not visits. Older saves can carry only the presentation flags, and jumps skip the errands. */
export function commonsStage(flags: Readonly<Flags>): 0 | 1 | 2 | 3 {
  if (flags.rounds_done || flags.drop_started || flags.drop_done) return 3;
  const done = Number(!!flags.round_hydro_done) + Number(!!flags.round_dive_done) + Number(!!flags.round_admin_done);
  if (done === 3) return 3;
  if (done === 2 || flags.commons_changed_2) return 2;
  return done || flags.commons_changed_1 ? 1 : 0;
}

/** Older round checkpoints saved before the presentation and return sequences ran. Restore without replaying the calls. */
export function restoreCommons(flags: Flags): void {
  const stage = commonsStage(flags);
  if (stage >= 1) {
    flags.commons_changed_1 = true;
    flags['seq:rounds_pa_repeat'] = true;
  }
  if (stage === 3) {
    flags.rounds_done = true;
    if (!flags.drop_started && !flags.drop_done && !flags['obj:round_return']) flags['obj:round_return'] = 'active';
  }
}
