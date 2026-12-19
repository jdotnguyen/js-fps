/**
 * The stairwell level's checkpoints in story order (ep03-left-outside D12). Every restore asks this order what has already
 * happened at a checkpoint; none keeps a list of its own, so a new checkpoint can never bring an earlier scene back.
 * `null` (no checkpoint yet) comes before all of them.
 */
export const STAIRWELL_LEVEL_CHECKPOINTS = [
  'cp_stairwell_start',
  'cp_stairwell_secured',
  'cp_stairwell_top',
  'cp_conservatory_entry',
  'cp_skybridge_airlock',
  'cp_signals_entry',
  'cp_signals_patient',
  'cp_signals_friend',
  'cp_signals_breakers',
  'cp_signals_powered',
  'cp_skybridge_entry',
  'cp_relay_door',
  'cp_relay_gallery',
  'cp_relay_post_flood',
] as const;

export type StairwellCheckpoint = (typeof STAIRWELL_LEVEL_CHECKPOINTS)[number];

export const LEGACY_STAIRWELL_CHECKPOINTS: Readonly<Record<string, StairwellCheckpoint>> = {
  cp_stairwell_climb: 'cp_stairwell_start',
  cp_conservatory_stealth: 'cp_skybridge_airlock',
  cp_conservatory_dark: 'cp_skybridge_airlock',
  cp_rootworks: 'cp_skybridge_airlock',
  cp_rootworks_filter: 'cp_skybridge_airlock',
  cp_conservatory_tank: 'cp_skybridge_airlock',
  cp_conservatory_clear: 'cp_skybridge_airlock',
};

/** Where `checkpoint` falls in the story: -1 before any (none, or one this level does not have). */
export function storyIndex(checkpoint: string | null | undefined): number {
  return checkpoint ? (STAIRWELL_LEVEL_CHECKPOINTS as readonly string[]).indexOf(LEGACY_STAIRWELL_CHECKPOINTS[checkpoint] ?? checkpoint) : -1;
}

/** Whether `checkpoint` is `mark` or any checkpoint after it. */
export function reached(checkpoint: string | null | undefined, mark: StairwellCheckpoint): boolean {
  return storyIndex(checkpoint) >= storyIndex(mark);
}
