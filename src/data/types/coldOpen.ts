import { arr, numRange, obj, str, ValidationError, type Infer, type Validator } from '../../core/validate.ts';

/**
 * An episode's cold open (`data/episodes/<id>/coldOpen.json`, cold-open spec, openspec ep02-sub-descent-cinematic D4):
 * the text around its radio call. The call itself is baked by `scripts/cold-open-bake.ts <episode>` into the
 * episode's `coldOpenCall.json` (where each fragment and dropout falls) and one audio clip, which `clip` names in the
 * sound registry (`src/audio/sounds/coldOpen.ts`).
 */

const shape = {
  /** On black before the call: where we are, then the contact. Exactly two lines. */
  lead: arr(str),
  /** The one short line after the silence. */
  aftermath: str,
  /** The card naming the gap to the episode's start ("THREE DAYS LATER"); `gapDays` must agree with it (a test checks). */
  later: str,
  /** Days from the call to the episode's start, so the ladder can be checked: each episode's call is further back. */
  gapDays: numRange(1, 36500),
  /** Who the call's subtitles name ("Halcyon" shows as "Halcyon [radio]: "). */
  caller: str,
  /** The call's audio clip: a key of `samples` in `src/audio/sounds/coldOpen.ts`. */
  clip: str,
};

export type ColdOpenData = Omit<Infer<typeof shape>, 'lead'> & { lead: readonly [string, string] };
const raw = obj(shape);

export const coldOpenValidator: Validator<ColdOpenData> = (v, p) => {
  const c = raw(v, p);
  if (c.lead.length !== 2) throw new ValidationError(`${p} > lead`, `needs exactly two lines, got ${c.lead.length}`);
  return { ...c, lead: [c.lead[0]!, c.lead[1]!] };
};

/** Where each fragment of the baked call falls (written by scripts/cold-open-bake.ts). */
export interface CallCues {
  duration: number;
  cues: ReadonlyArray<{ at: number; end: number; text: string; gap?: boolean; caption?: boolean }>;
}

/** What the cold open plays for one episode: its text and its baked call's cues. */
export interface ColdOpenSpec extends ColdOpenData {
  call: CallCues;
}

const UNIT_DAYS: Readonly<Record<string, number>> = { DAY: 1, DAYS: 1, MONTH: 30, MONTHS: 30, YEAR: 365, YEARS: 365 };
const WORDS: Readonly<Record<string, number>> = {
  ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10, ELEVEN: 11, TWELVE: 12,
  THIRTEEN: 13, FOURTEEN: 14, FIFTEEN: 15, SIXTEEN: 16, SEVENTEEN: 17, EIGHTEEN: 18, NINETEEN: 19, TWENTY: 20,
};

/** The gap a card names, in days ("SEVENTEEN DAYS LATER" is 17, "FOUR MONTHS LATER" about 120), or null when it names none. */
export function cardGapDays(card: string): number | null {
  const m = /^([A-Z]+) ([A-Z]+) LATER$/.exec(card.trim().toUpperCase());
  if (!m) return null;
  const n = WORDS[m[1]!];
  const unit = UNIT_DAYS[m[2]!];
  return n === undefined || unit === undefined ? null : n * unit;
}
