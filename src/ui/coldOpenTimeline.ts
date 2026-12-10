/**
 * The cold open's timeline (cold-open spec, openspec intro-cold-open D2), built once at start. Every offset is seconds
 * from the one start instant: the audio is scheduled on the AudioContext clock from it and each text node's CSS fade
 * gets it as its `animation-delay`, so a main-thread stall during the load can delay a frame but never one cue against
 * another.
 */
import type { CallCues, ColdOpenSpec } from '../data/types/coldOpen.ts';

export type { CallCues };

/** A text card: in from `at`, fully up after `fade`, out from `out`, gone at `out + fade`. */
export interface TextCue {
  id: 'lead1' | 'lead2' | 'aftermath' | 'later';
  text: string;
  at: number;
  out: number;
  fade: number;
}

export interface SubtitleCue {
  at: number;
  end: number;
  /** Empty for a dropout (`gap`), which shows as a break. */
  text: string;
  gap: boolean;
  /** Non-speech sound caption (e.g. `[ roar, screaming ]`), shown without the caller's radio name prefix. */
  caption: boolean;
  /** Who says it ("Halcyon" shows as "Halcyon [radio]: "): the cue's own name or the episode's. Empty for a dropout or a caption. */
  caller: string;
}

export interface ColdOpenTimeline {
  /** The static bed runs from the start (the menu's signal loss has already faded it in) to the call's cut-off. */
  staticFrom: number;
  staticTo: number;
  callAt: number;
  /** The cut-off: the squelch plays and the static stops here. */
  cutAt: number;
  texts: readonly TextCue[];
  subtitles: readonly SubtitleCue[];
  /** "THREE DAYS LATER" has faded to black: the handoff. */
  total: number;
}

const LEAD_AT = [0.8, 2.4] as const;
const LEAD_OUT = 5.6;
const CALL_AT = 4.6;
/** Silence on black after the cut-off before any more text (at least 1.5 s, cold-open spec). */
export const SILENCE = 1.8;
const AFTERMATH_HOLD = 2.2;
const GAP = 0.3;
const LATER_HOLD = 2.0;
export const FADE = 0.8;

/** The cold open's timeline for one episode's text and baked call. */
export function buildTimeline(spec: ColdOpenSpec, opts: { subtitles: boolean } = { subtitles: true }): ColdOpenTimeline {
  const call = spec.call;
  const cutAt = round(CALL_AT + call.duration);
  const afterAt = round(cutAt + SILENCE);
  const afterOut = afterAt + FADE + AFTERMATH_HOLD;
  const laterAt = afterOut + FADE + GAP;
  const laterOut = laterAt + FADE + LATER_HOLD;
  const texts: TextCue[] = [
    { id: 'lead1', text: spec.lead[0], at: LEAD_AT[0], out: LEAD_OUT, fade: FADE },
    { id: 'lead2', text: spec.lead[1], at: LEAD_AT[1], out: LEAD_OUT, fade: FADE },
    { id: 'aftermath', text: spec.aftermath, at: afterAt, out: afterOut, fade: FADE },
    { id: 'later', text: spec.later, at: laterAt, out: laterOut, fade: FADE },
  ];
  const subtitles = opts.subtitles
    ? call.cues.map((c) => ({
        at: round(CALL_AT + c.at),
        end: round(CALL_AT + c.end),
        text: c.text,
        gap: !!c.gap,
        caption: !!c.caption,
        caller: c.gap || c.caption ? '' : (c.caller ?? spec.caller),
      }))
    : [];
  return { staticFrom: 0, staticTo: cutAt, callAt: CALL_AT, cutAt, texts, subtitles, total: round(laterOut + FADE) };
}

function round(x: number): number {
  return Math.round(x * 1000) / 1000;
}
