import type { EventBus } from '../core/events.ts';
import type { RelayRestorePayload } from '../world/setpieces/relayClimax.ts';
import type { StairwellRestorePayload } from '../world/setpieces/stairwellChase.ts';
import type { SignalsRestorePayload } from '../world/setpieces/signalsWing.ts';
import { conservatoryRestoreForCheckpoint } from './conservatoryWiring.ts';
import { storyIndex } from './stairwellOrder.ts';

export { STAIRWELL_LEVEL_CHECKPOINTS } from './stairwellOrder.ts';

/**
 * Episode 3's `stairwell` level checkpoints (ep03-conservatory-overhaul, bug 1 of the integration playtest): which ones
 * the set pieces reach, and what a restart at each puts back. The set pieces send `checkpoint:reached` and the game saves
 * it (`Game`); a restart or load sends `game:restarted`, and this puts the stairwell chase, the Conservatory, the Signals wing and the relay
 * as that checkpoint had them, and arms again the one-shot triggers that lie ahead of it on a death restart's live level.
 */

/**
 * A checkpoint the level no longer has (ep03-stairwell-overhaul D3): the mid-climb skip to Deck 4 is gone with the skip, so
 * a save taken there restarts at the foot of the stairwell, as a fresh climb.
 */
export const LEGACY_STAIRWELL_CHECKPOINTS: Readonly<Record<string, string>> = { cp_stairwell_climb: 'cp_stairwell_start' };

/** The level's one-shot triggers, each with the last checkpoint taken before the player can reach it. */
const TRIGGERS_AFTER: ReadonlyArray<readonly [trigger: string, after: string]> = [
  ['T_stair_deck9_reached', 'cp_stairwell_secured'],
  // The entry checkpoint stands inside its own trigger: armed again, the breather starts over (calm music, Giles's line).
  ['T_cons_entry', 'cp_conservatory_entry'],
  ['T_cons_clearing', 'cp_conservatory_entry'],
  ['T_skybridge_airlock', 'cp_conservatory_clear'],
  ['T_signals_enter', 'cp_skybridge_airlock'],
  ['T_signals_patient', 'cp_signals_entry'],
  ['T_skybridge_enter', 'cp_signals_powered'],
  ['T_relay_enter', 'cp_relay_door'],
];

/** The investigation, the safe foot of the climb, or the aftermath of Flight 8B's fall (D7). */
export function stairwellRestoreForCheckpoint(checkpoint: string | null | undefined): StairwellRestorePayload {
  const at = storyIndex(checkpoint);
  if (at >= storyIndex('cp_stairwell_top')) return { state: 'collapsed' };
  return at >= storyIndex('cp_stairwell_secured') ? { state: 'secured' } : { state: 'inspect' };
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

/**
 * The Signals wing a checkpoint restores (ep03-left-outside D12): each of its own at its step, sealed before them and powered
 * after; and Hale's door shut with the talk still to come, the talk starting again on the bridge, or open. The Exchange becomes available only once Giles has rejoined.
 */
export function signalsRestoreForCheckpoint(checkpoint: string | null | undefined): SignalsRestorePayload {
  const at = storyIndex(checkpoint);
  if (at < storyIndex('cp_signals_entry')) return { step: 'sealed', hale: 'shut', ...(at >= storyIndex('cp_skybridge_airlock') ? { way: true } : {}) };
  const step = SIGNALS_CHECKPOINTS[checkpoint ?? ''];
  if (step) return { step, hale: 'shut' };
  return {
    step: 'powered',
    hale: at >= storyIndex('cp_relay_door') ? 'open' : 'talk',
    ...(at >= storyIndex('cp_relay_gallery') ? { crossed: true } : {}),
  };
}

const SIGNALS_CHECKPOINTS: Readonly<Record<string, SignalsRestorePayload['step']>> = {
  cp_signals_entry: 'calls',
  cp_signals_patient: 'patient',
  cp_signals_friend: 'friend',
  cp_signals_breakers: 'breakers',
  cp_signals_powered: 'powered',
};

/** The one-shot triggers still ahead of the player at `checkpoint`, to arm again on a restart there. */
export function triggersAheadOf(checkpoint: string | null | undefined): string[] {
  const at = Math.max(storyIndex(checkpoint), storyIndex('cp_stairwell_start'));
  return TRIGGERS_AFTER.filter(([, after]) => storyIndex(after) >= at).map(([trigger]) => trigger);
}

/** The save label (toast and save slot location) of each checkpoint this wiring or a debug jump reaches. */
export const LABELS: Readonly<Record<string, string>> = {
  cp_stairwell_start: 'Main Stairwell',
  cp_stairwell_secured: 'Main Stairwell · Door secured',
  cp_stairwell_top: 'Main Stairwell · Deck 9',
  cp_conservatory_entry: 'The Conservatory',
  cp_conservatory_stealth: 'The Conservatory · Hunted',
  cp_conservatory_dark: 'The Conservatory · Blackout',
  cp_rootworks: 'Rootworks · Pump basin',
  cp_rootworks_filter: 'Rootworks · Filtration',
  cp_skybridge_airlock: 'Signals · Airlock',
  cp_conservatory_tank: 'Rootworks · Oxygen',
  cp_conservatory_clear: 'Rootworks · Escape',
  cp_signals_entry: 'Signals Exchange',
  cp_signals_patient: 'Signals Exchange · Waiting Room',
  cp_signals_friend: 'Signals Exchange · Waiting Room',
  cp_signals_breakers: 'Signals Exchange · Bridge Transfer',
  cp_signals_powered: 'Signals Exchange',
  cp_skybridge_entry: 'Ocean Glass Skybridge',
  cp_relay_door: 'Ocean Glass Skybridge · Hale\'s Door',
  cp_relay_gallery: 'Surface Relay Gallery',
  cp_relay_post_flood: 'Surface Relay',
};

/**
 * The checkpoint a debug jump on this level counts as reached (`?jump=`), so a death after it restarts there and not at
 * the bottom of the stairwell. The lift-climb jump lands mid-scene; its checkpoint is the dome's entry. The stealth's
 * jumps are its own checkpoints (ep03-conservatory-blackout D14).
 */
const JUMP_CHECKPOINTS: Readonly<Record<string, string>> = {
  stairwell_secured: 'cp_stairwell_secured',
  stairwell_climb: 'cp_stairwell_secured',
  stairwell_top: 'cp_stairwell_top',
  conservatory: 'cp_conservatory_entry',
  conservatory_lift: 'cp_conservatory_entry',
  conservatory_stealth: 'cp_conservatory_stealth',
  conservatory_dark: 'cp_conservatory_dark',
  rootworks: 'cp_rootworks',
  rootworks_filter: 'cp_rootworks_filter',
  conservatory_tank: 'cp_conservatory_tank',
  conservatory_clear: 'cp_conservatory_clear',
  signals: 'cp_signals_entry',
  signals_patient: 'cp_signals_patient',
  signals_friend: 'cp_signals_friend',
  signals_breakers: 'cp_signals_breakers',
  skybridge: 'cp_skybridge_entry',
  relay_door: 'cp_relay_door',
  relay_climax: 'cp_relay_gallery',
  relay_post_flood: 'cp_relay_post_flood',
};

/** The `checkpoint:reached` payload a debug jump on this level sends once it has landed; null for any other jump. */
export function stairwellJumpCheckpoint(jump: string | null | undefined): { id: string; label: string } | null {
  const id = jump ? JUMP_CHECKPOINTS[jump] : undefined;
  return id ? { id, label: LABELS[id] ?? id } : null;
}

export interface StairwellCheckpointDeps {
  flags?: () => Record<string, unknown>;
  events: EventBus;
  /** Arm a one-shot level trigger again (`Level.rearmTrigger`). */
  rearmTrigger: (id: string) => void;
  /** Put the player at an authored checkpoint (a save at a checkpoint the level no longer has restarts at its stand-in). */
  placeAtCheckpoint?: (id: string) => void;
}

/**
 * Save the secured door at the foot, the fallen flight at the top, and the dome at its entry.
 * Silent restores must never replace the player's save with a new checkpoint.
 */
export function wireStairwellCheckpoints(deps: StairwellCheckpointDeps): () => void {
  const { events, rearmTrigger, placeAtCheckpoint } = deps;
  const unsubs = [
    events.on('stairwell:state', ({ state, silent }) => {
      if (silent || (state !== 'secured' && state !== 'collapsed')) return;
      const id = state === 'secured' ? 'cp_stairwell_secured' : 'cp_stairwell_top';
      events.emit('checkpoint:reached', { id, label: LABELS[id]! });
    }),
    events.on('conservatory:entered', () => {
      events.emit('checkpoint:reached', { id: 'cp_conservatory_entry', label: LABELS['cp_conservatory_entry']! });
    }),
    events.on('game:restarted', ({ checkpoint }) => {
      const flags = deps.flags?.();
      if (flags) {
        // Reconstruct progress from the checkpoint. A manual save can be ahead
        // of it (valve already open), or name the previous route's objectives.
        for (const key of Object.keys(flags)) {
          if (/^obj:opt_cons_/.test(key) ||
              /^obj:obj_sig_breaker_(exchange|office)$/.test(key) ||
              (/^obj:obj_sig_(breaker_hall|dark_cross)$/.test(key) && storyIndex(checkpoint) <= storyIndex('cp_signals_breakers')) ||
              (/^obj:obj_cons_/.test(key) && (flags[key] === 'active' || storyIndex(checkpoint) < storyIndex('cp_conservatory_clear'))) ||
              (key === 'obj:obj_sig_wing' && storyIndex(checkpoint) < storyIndex('cp_skybridge_airlock'))) delete flags[key];
        }
      }
      const standIn = checkpoint ? LEGACY_STAIRWELL_CHECKPOINTS[checkpoint] : undefined;
      if (standIn) placeAtCheckpoint?.(standIn);
      // A manual save during pursuit has the player's live position. The restored door and
      // Giles are back at the foot, so the player must also start before the Deck 4 crossing.
      // Old manual positions can be inside a wall or beyond the transfer switch.
      if (checkpoint && (checkpoint === 'cp_stairwell_secured' ||
          (storyIndex(checkpoint) >= storyIndex('cp_conservatory_entry') &&
           storyIndex(checkpoint) <= storyIndex('cp_relay_post_flood')))) placeAtCheckpoint?.(checkpoint);
      for (const id of triggersAheadOf(checkpoint)) rearmTrigger(id);
      events.emit('stairwell:restore', stairwellRestoreForCheckpoint(checkpoint));
      events.emit('conservatory:restore', conservatoryRestoreForCheckpoint(checkpoint));
      events.emit('relay:restore', relayRestoreForCheckpoint(checkpoint));
      events.emit('signals:restore', signalsRestoreForCheckpoint(checkpoint));
    }),
  ];
  return () => {
    for (const off of unsubs) off();
  };
}
