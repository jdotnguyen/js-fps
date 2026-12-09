import type { EventBus } from '../core/events.ts';
import type { RelayRestorePayload } from '../world/setpieces/relayClimax.ts';
import type { StairwellRestorePayload } from '../world/setpieces/stairwellChase.ts';
import { conservatoryRestoreForCheckpoint } from './conservatoryWiring.ts';

/**
 * Episode 3's `stairwell` level checkpoints (ep03-conservatory-overhaul, bug 1 of the integration playtest): which ones
 * the set pieces reach, and what a restart at each puts back. The set pieces send `checkpoint:reached` and the game saves
 * it (`Game`); a restart or load sends `game:restarted`, and this puts the stairwell chase, the Conservatory and the relay
 * as that checkpoint had them, and arms again the one-shot triggers that lie ahead of it on a death restart's live level.
 */

/** The level's checkpoints in story order; `null` (no checkpoint yet) comes before all of them. */
export const STAIRWELL_LEVEL_CHECKPOINTS = [
  'cp_stairwell_start',
  'cp_stairwell_top',
  'cp_conservatory_entry',
  'cp_conservatory_clear',
  'cp_skybridge_airlock',
  'cp_skybridge_entry',
  'cp_relay_gallery',
  'cp_relay_post_flood',
] as const;

/**
 * A checkpoint the level no longer has (ep03-stairwell-overhaul D3): the mid-climb skip to Deck 4 is gone with the skip, so
 * a save taken there restarts at the foot of the stairwell, as a fresh climb.
 */
export const LEGACY_STAIRWELL_CHECKPOINTS: Readonly<Record<string, string>> = { cp_stairwell_climb: 'cp_stairwell_start' };

/** The level's one-shot triggers, each with the last checkpoint taken before the player can reach it. */
const TRIGGERS_AFTER: ReadonlyArray<readonly [trigger: string, after: string]> = [
  ['T_stair_deck2_reached', 'cp_stairwell_start'],
  ['T_stair_deck9_reached', 'cp_stairwell_start'],
  // The entry checkpoint stands inside its own trigger: armed again, the breather starts over (calm music, Giles's line).
  ['T_cons_entry', 'cp_conservatory_entry'],
  ['T_cons_clearing', 'cp_conservatory_entry'],
  ['T_skybridge_airlock', 'cp_conservatory_clear'],
  ['T_skybridge_enter', 'cp_skybridge_airlock'],
  ['T_relay_enter', 'cp_skybridge_entry'],
];

/** Where `checkpoint` falls in the story: -1 before any (none, or one this level does not have). */
function storyIndex(checkpoint: string | null | undefined): number {
  return checkpoint ? (STAIRWELL_LEVEL_CHECKPOINTS as readonly string[]).indexOf(checkpoint) : -1;
}

/** The stairwell chase a checkpoint restores: the Deck 1 hold until Flight 8B has fallen, then collapsed. */
export function stairwellRestoreForCheckpoint(checkpoint: string | null | undefined): StairwellRestorePayload {
  return storyIndex(checkpoint) >= storyIndex('cp_stairwell_top') ? { state: 'collapsed' } : { state: 'deck1_hold' };
}

/**
 * The relay climax a checkpoint restores: the skybridge up to its entry, Hale's confrontation from the gallery (its
 * trigger has fired), the console ready after the flood.
 */
export function relayRestoreForCheckpoint(checkpoint: string | null | undefined): RelayRestorePayload {
  const at = storyIndex(checkpoint);
  if (at >= storyIndex('cp_relay_post_flood')) return { state: 'relay_ready' };
  if (at >= storyIndex('cp_relay_gallery')) return { state: 'hale_confrontation' };
  return { state: 'skybridge' };
}

/** The one-shot triggers still ahead of the player at `checkpoint`, to arm again on a restart there. */
export function triggersAheadOf(checkpoint: string | null | undefined): string[] {
  const at = Math.max(storyIndex(checkpoint), storyIndex('cp_stairwell_start'));
  return TRIGGERS_AFTER.filter(([, after]) => storyIndex(after) >= at).map(([trigger]) => trigger);
}

/** The save label (toast and save slot location) of each checkpoint this wiring or a debug jump reaches. */
const LABELS: Readonly<Record<string, string>> = {
  cp_stairwell_start: 'Main Stairwell',
  cp_stairwell_top: 'Main Stairwell · Deck 9',
  cp_conservatory_entry: 'The Conservatory',
  cp_conservatory_clear: 'The Conservatory',
  cp_skybridge_entry: 'Ocean Glass Skybridge',
  cp_relay_gallery: 'Surface Relay Gallery',
  cp_relay_post_flood: 'Surface Relay',
};

/**
 * The checkpoint a debug jump on this level counts as reached (`?jump=`), so a death after it restarts there and not at
 * the bottom of the stairwell. The lift-climb and stealth jumps land mid-scene; their checkpoint is the dome's entry.
 */
const JUMP_CHECKPOINTS: Readonly<Record<string, string>> = {
  // A jump into the chase restarts a death at the foot: the climb has no checkpoint of its own (D3).
  stairwell_climb: 'cp_stairwell_start',
  stairwell_top: 'cp_stairwell_top',
  conservatory: 'cp_conservatory_entry',
  conservatory_lift: 'cp_conservatory_entry',
  conservatory_stealth: 'cp_conservatory_entry',
  conservatory_clear: 'cp_conservatory_clear',
  skybridge: 'cp_skybridge_entry',
  relay_climax: 'cp_relay_gallery',
  relay_post_flood: 'cp_relay_post_flood',
};

/** The `checkpoint:reached` payload a debug jump on this level sends once it has landed; null for any other jump. */
export function stairwellJumpCheckpoint(jump: string | null | undefined): { id: string; label: string } | null {
  const id = jump ? JUMP_CHECKPOINTS[jump] : undefined;
  return id ? { id, label: LABELS[id] ?? id } : null;
}

export interface StairwellCheckpointDeps {
  events: EventBus;
  /** Arm a one-shot level trigger again (`Level.rearmTrigger`). */
  rearmTrigger: (id: string) => void;
  /** Put the player at an authored checkpoint (a save at a checkpoint the level no longer has restarts at its stand-in). */
  placeAtCheckpoint?: (id: string) => void;
}

/**
 * Reach `cp_stairwell_top` when Flight 8B falls (Okafor is on the Deck 9 landing) and `cp_conservatory_entry` at the
 * dome's entry trigger; on a restart or load, restore every set piece of the level to the checkpoint's state.
 */
export function wireStairwellCheckpoints(deps: StairwellCheckpointDeps): () => void {
  const { events, rearmTrigger, placeAtCheckpoint } = deps;
  const unsubs = [
    events.on('stairwell:state', ({ state, silent }) => {
      if (state === 'collapsed' && !silent) events.emit('checkpoint:reached', { id: 'cp_stairwell_top', label: LABELS['cp_stairwell_top']! });
    }),
    events.on('conservatory:entered', () => {
      events.emit('checkpoint:reached', { id: 'cp_conservatory_entry', label: LABELS['cp_conservatory_entry']! });
    }),
    events.on('game:restarted', ({ checkpoint }) => {
      const standIn = checkpoint ? LEGACY_STAIRWELL_CHECKPOINTS[checkpoint] : undefined;
      if (standIn) placeAtCheckpoint?.(standIn);
      for (const id of triggersAheadOf(checkpoint)) rearmTrigger(id);
      events.emit('stairwell:restore', stairwellRestoreForCheckpoint(checkpoint));
      events.emit('conservatory:restore', conservatoryRestoreForCheckpoint(checkpoint));
      events.emit('relay:restore', relayRestoreForCheckpoint(checkpoint));
    }),
  ];
  return () => {
    for (const off of unsubs) off();
  };
}
