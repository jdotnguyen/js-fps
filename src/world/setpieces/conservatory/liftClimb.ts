/**
 * The Stalker's climb up the hung `LIFT 01` shaft to the Conservatory (ep03-conservatory-overhaul D8, retimed by
 * ep03-rootworks-to-relay D2), as data: the deck times, Giles's calls and the radio static around them, and the pry-open
 * at the top. The encounter plays the cue list this builds; nothing here knows about the scene, so the rules (decks in
 * order, gaps that never grow, the whole hail and its dead air before Deck 9, the doors only after it) are checked by
 * `liftClimbProblems` in a unit test.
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

/** How long one dead-air burst sounds (`conservatoryRadioStatic`), seconds. */
export const RADIO_STATIC_SECONDS = 1.6;

/**
 * The climb, about 20 s. The first bang follows the bench talk and the gaps shrink from 3.6 s to 0.8 s. Giles calls
 * (6.2 s), gets static back, tries again (4.85 s), and the second burst of dead air ends before Deck 9. Nobody explains.
 */
export const LIFT_CLIMB: LiftClimbTimeline = {
  decks: [0.6, 4.2, 7.4, 10.2, 12.6, 14.5, 16.0, 17.1, 17.9],
  lines: [
    { at: 2.0, line: 'cons_giles_hail_01', length: 6.2 },
    { at: 10.4, line: 'cons_giles_hail_02', length: 4.85 },
  ],
  radioStatic: [8.5, 15.6],
  cableAfter: 0.7,
  pryAfter: 1.0,
  pryOpen: 1.4,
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
  const first = t.decks[0] ?? 0;
  const top = t.decks.at(-1) ?? 0;
  const hail = t.lines.filter((l) => l.line.startsWith('cons_giles_hail_'));
  if (hail.length === 0) out.push('no radio hail');
  // Everything out of the radio is heard whole: after the climb begins, one thing at a time, done by the Deck 9 bang.
  const heard = [
    ...t.lines.map((l) => ({ name: l.line, at: l.at, end: l.at + l.length })),
    ...t.radioStatic.map((at) => ({ name: `radio static at ${at} s`, at, end: at + RADIO_STATIC_SECONDS })),
  ].sort((a, b) => a.at - b.at);
  heard.forEach((h, i) => {
    if (h.at <= first || h.end > top) out.push(`${h.name} is not between Deck 1 and Deck 9`);
    const prev = heard[i - 1];
    if (prev && h.at < prev.end - 1e-9) out.push(`${h.name} overlaps ${prev.name}`);
  });
  const lastHail = Math.max(...hail.map((l) => l.at + l.length));
  if (hail.length > 0 && !t.radioStatic.some((at) => at >= lastHail)) out.push('the last call goes unanswered: no static after it');
  return out;
}
