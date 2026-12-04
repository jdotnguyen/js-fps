import type { VialIndex } from './chemPuzzle.ts';

/**
 * The rules of a bio-synthesizer played in a level (openspec ep02-synth-lab D3), apart from its 3D machine and the
 * session that drives it: what state the story flags put it in, which batch this playthrough plays, and what each key
 * does in the close-up.
 */

export type ChemStationState = 'idle' | 'ready' | 'solved';

type Flags = Record<string, string | number | boolean>;

/** `solved` once the done flag is set, else `ready` once the ready flag is set, else `idle` (no prompt). */
export function chemStateFor(flags: Readonly<Flags>, readyFlag: string | null, doneFlag: string | null): ChemStationState {
  if (doneFlag && flags[doneFlag]) return 'solved';
  if (readyFlag && flags[readyFlag]) return 'ready';
  return 'idle';
}

/** The story flag that keeps a machine's batch for the playthrough. */
export function chemVariantFlag(id: string): string {
  return `chem_variant_${id}`;
}

/**
 * The batch (0..count-1) this playthrough plays on machine `id`: the one kept in the flags, or one picked now with
 * `random` and kept there, so every save after this moment brings the same batch back (D3).
 */
export function chemVariant(flags: Flags, id: string, random: () => number = Math.random, count = 3): number {
  const key = chemVariantFlag(id);
  const kept = flags[key];
  if (typeof kept === 'number' && Number.isInteger(kept) && kept >= 0 && kept < count) return kept;
  const picked = Math.min(count - 1, Math.max(0, Math.floor(random() * count)));
  flags[key] = picked;
  return picked;
}

export type ChemKeyAction =
  | { kind: 'pour'; from: VialIndex; to: VialIndex }
  | { kind: 'reset' }
  | { kind: 'back' };

/** The close-up's keys, as the sandbox's: 1 = 1→2, 2 = 2→1, 3 = 2→3, 4 = 3→2, R resets, E steps back. */
export function chemKeyAction(code: string): ChemKeyAction | null {
  switch (code) {
    case 'Digit1':
    case 'Numpad1':
      return { kind: 'pour', from: 0, to: 1 };
    case 'Digit2':
    case 'Numpad2':
      return { kind: 'pour', from: 1, to: 0 };
    case 'Digit3':
    case 'Numpad3':
      return { kind: 'pour', from: 1, to: 2 };
    case 'Digit4':
    case 'Numpad4':
      return { kind: 'pour', from: 2, to: 1 };
    case 'KeyR':
      return { kind: 'reset' };
    case 'KeyE':
      return { kind: 'back' };
    default:
      return null;
  }
}
