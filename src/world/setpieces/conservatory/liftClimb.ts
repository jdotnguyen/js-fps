/**
 * The Stalker's climb up the hung `LIFT 01` shaft to the Conservatory (ep03-conservatory-overhaul D8), as data: the
 * deck times, the lines and the radio static around them, and the pry-open at the top. The encounter plays the cue list
 * this builds; nothing here knows about the scene, so the rules (decks in order, gaps that never grow, the hail between
 * decks 3 and 5, the doors only after Deck 9) are checked by `liftClimbProblems` in a unit test.
 */

export interface LiftClimbTimeline {
  /** Seconds from the climb's start to each deck's bang: decks 1-9 in order, the gaps between them never growing. */
  readonly decks: readonly number[];
  /** Spoken lines: seconds from the climb's start, and the dialogue line id (`conservatory.json`). */
  readonly lines: ReadonlyArray<{ readonly at: number; readonly line: string; readonly length: number }>;
  /** Dead-air static bursts from Giles's radio (the hail's only answer): seconds from the climb's start. */
  readonly radioStatic: readonly number[];
  /** Seconds after each deck's bang that the hoist cable twangs under the climber's weight. */
  readonly cableAfter: number;
  /** Seconds after the Deck 9 bang that the doors are forced (`conservatoryLiftPry`). */
  readonly pryAfter: number;
  /** Seconds the forced doors take to part. */
  readonly pryOpen: number;
}

/**
 * The climb. Gaps shrink from 8 s to 1.2 s. Giles hails just after Deck 3: his call (6.2 s), the static back (1.6 s),
 * his second try (4.8 s), all done before Deck 5. Okafor sees the indicator after Deck 5 and Giles's realisation
 * (11.2 s) runs on to the pry, so it lands as the doors give.
 */
export const LIFT_CLIMB: LiftClimbTimeline = {
  decks: [2.0, 10.0, 17.5, 25.0, 32.25, 37.25, 40.75, 42.95, 44.15],
  lines: [
    { at: 18.3, line: 'cons_giles_hail_01', length: 6.2 },
    { at: 26.7, line: 'cons_giles_hail_02', length: 4.85 },
    { at: 33.1, line: 'cons_okafor_lift_01', length: 2.2 },
    { at: 35.6, line: 'cons_giles_lift_01', length: 11.2 },
  ],
  radioStatic: [24.8],
  cableAfter: 0.7,
  pryAfter: 1.6,
  pryOpen: 1.8,
};

export type LiftClimbCue =
  | { readonly at: number; readonly kind: 'deck'; readonly deck: number }
  | { readonly at: number; readonly kind: 'cable'; readonly deck: number }
  | { readonly at: number; readonly kind: 'line'; readonly line: string }
  | { readonly at: number; readonly kind: 'static' }
  | { readonly at: number; readonly kind: 'pry' }
  | { readonly at: number; readonly kind: 'open' };

/** Every cue of a climb, in time order (a stable sort: a deck's bang before anything else at the same moment). */
export function liftClimbCues(t: LiftClimbTimeline = LIFT_CLIMB): LiftClimbCue[] {
  const out: LiftClimbCue[] = [];
  t.decks.forEach((at, i) => {
    out.push({ at, kind: 'deck', deck: i + 1 });
    // The last gaps are too short for a twang between bangs; the top deck still gets one, under the pry.
    out.push({ at: at + t.cableAfter, kind: 'cable', deck: i + 1 });
  });
  for (const l of t.lines) out.push({ at: l.at, kind: 'line', line: l.line });
  for (const at of t.radioStatic) out.push({ at, kind: 'static' });
  const top = t.decks.at(-1) ?? 0;
  out.push({ at: top + t.pryAfter, kind: 'pry' });
  out.push({ at: top + t.pryAfter + t.pryOpen, kind: 'open' });
  return out.sort((a, b) => a.at - b.at);
}

/** When the climb is over and the doors stand open (seconds from its start). */
export function liftClimbLength(t: LiftClimbTimeline = LIFT_CLIMB): number {
  return (t.decks.at(-1) ?? 0) + t.pryAfter + t.pryOpen;
}

/** The rules a climb must keep (spec: "The indicator counts up to the dome"); empty when it keeps them all. */
export function liftClimbProblems(t: LiftClimbTimeline = LIFT_CLIMB): string[] {
  const out: string[] = [];
  if (t.decks.length !== 9) out.push(`expected 9 decks, got ${t.decks.length}`);
  for (let i = 1; i < t.decks.length; i++) {
    const gap = t.decks[i]! - t.decks[i - 1]!;
    if (gap <= 0) out.push(`deck ${i + 1} is not after deck ${i}`);
    if (i >= 2) {
      const prev = t.decks[i - 1]! - t.decks[i - 2]!;
      if (gap > prev + 1e-9) out.push(`gap before deck ${i + 1} (${gap} s) is longer than the one before it (${prev} s)`);
    }
  }
  if (t.pryAfter <= 0 || t.pryOpen <= 0) out.push('the doors must be forced after Deck 9, and take time to part');
  const deck3 = t.decks[2] ?? 0;
  const deck5 = t.decks[4] ?? 0;
  const hail = t.lines.filter((l) => l.line.startsWith('cons_giles_hail_'));
  if (hail.length === 0) out.push('no radio hail');
  for (const l of hail) {
    if (l.at <= deck3 || l.at + l.length > deck5) out.push(`${l.line} is not between decks 3 and 5`);
  }
  for (const at of t.radioStatic) if (at <= deck3 || at >= deck5) out.push(`radio static at ${at} s is not between decks 3 and 5`);
  return out;
}
