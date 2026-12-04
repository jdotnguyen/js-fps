/**
 * The caller's murmur on Josh's phone (openspec ep02-sub-descent-cinematic D10): the hidden script, the earpiece-bleed
 * chain and the inverted word check. `scripts/earpiece-bleed-bake.ts` runs them; this module is pure, so it is tested
 * without ffmpeg or a speech model. docs/voice-casting-standard.md §5.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { compareWords, matchShare } from './voCompare.ts';

const ROOT = resolve(import.meta.dirname, '../..');

/** The hidden caller script: the bake's input, and the only place its words are written. */
export const SCRIPT_PATH = join(ROOT, 'scripts/vo-murmur/script.json');

export interface MurmurLine {
  /** The dialogue line the murmur plays as (`sub_descent_murmur_NN`). */
  id: string;
  /** What the caller says. Never shown or written into the dialogue. */
  text: string;
  /** How he says it, for the voice request. */
  direction: string;
  /** Spans where the signal goes, as fractions of the plain take. */
  dropouts?: Array<[number, number]>;
  /** Where the clip stops dead, as a fraction of the plain take (the call dropping). */
  cut?: number;
  /** This line's speed-up instead of `TEMPO`, for a take spoken slower than its slot. */
  tempo?: number;
}

/** Reads and checks the hidden script. */
export function readMurmurScript(path = SCRIPT_PATH): MurmurLine[] {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as { lines?: unknown };
  if (!Array.isArray(raw.lines)) throw new Error(`${path}: no "lines" list`);
  const lines = raw.lines as MurmurLine[];
  const seen = new Set<string>();
  for (const l of lines) {
    if (typeof l.id !== 'string' || !/^[a-z0-9_]+$/.test(l.id)) throw new Error(`${path}: bad id "${String(l.id)}"`);
    if (seen.has(l.id)) throw new Error(`${path}: duplicate id "${l.id}"`);
    seen.add(l.id);
    if (typeof l.text !== 'string' || l.text.trim() === '') throw new Error(`${path} > ${l.id}: no text`);
    if (typeof l.direction !== 'string') throw new Error(`${path} > ${l.id}: no direction`);
    for (const [a, b] of l.dropouts ?? []) if (!(a >= 0 && b > a && b <= 1)) throw new Error(`${path} > ${l.id}: bad dropout ${a}-${b}`);
    if (l.cut !== undefined && !(l.cut > 0 && l.cut <= 1)) throw new Error(`${path} > ${l.id}: bad cut ${l.cut}`);
    if (l.tempo !== undefined && !(l.tempo >= 0.8 && l.tempo <= 1.5)) throw new Error(`${path} > ${l.id}: tempo ${l.tempo} is outside 0.8-1.5`);
  }
  return lines;
}

/** Passband of the earpiece, in Hz: what leaks out of a phone held to an ear. */
export const BAND_LOW = 300;
export const BAND_HIGH = 1800;
/** The bleed's loudness under Josh's clips, in dB (design D10: 20-24 dB). */
export const DB_UNDER = 22;

/** The murmur runs a little quicker than Topside speaks, to fit the gaps between Josh's answers (a line's `tempo` overrides it). */
export const TEMPO = 1.1;
/** Longest pause kept inside a plain take before it is baked, in seconds: a murmur has no long beats. */
export const PAUSE_CAP_S = 0.3;

/**
 * The bleed, after Topside's mask and the speed-up: band-limit it to the earpiece (two 2-pole highpasses at 300 Hz and
 * lowpasses at 1800 Hz, about 24 dB per octave), lowpass it hard to the muffled vowel band that carries through a
 * cupped ear, smear it with a cluster of short reflections (13-181 ms) that blur one syllable into the next, lowpass
 * the smear, add a slow warble of the phone's signal, then drive a soft clipper lightly, as a tiny speaker pressed
 * against skin does. Tuned on 2026-12-03 until base.en heard none of the seven lines' words at full voice.
 */
export const BLEED = [
  `highpass=f=${BAND_LOW}`,
  `highpass=f=${BAND_LOW}`,
  `lowpass=f=${BAND_HIGH}`,
  `lowpass=f=${BAND_HIGH}`,
  'lowpass=f=650',
  'lowpass=f=650',
  'lowpass=f=650',
  'aecho=0.8:0.85:13|27|41|59|83|113|149|181:0.6|0.55|0.5|0.45|0.4|0.35|0.3|0.25',
  'lowpass=f=750',
  'tremolo=f=6:d=0.35',
  'volume=9dB',
  'asoftclip=type=tanh',
].join(',');

/**
 * The bleed chain for one line: the band, smear and drive, then its dropouts and cut, placed by fractions of the take
 * (`seconds` long before the tempo change).
 */
export function bleedFilters(line: Pick<MurmurLine, 'dropouts' | 'cut' | 'tempo'>, seconds: number): string {
  const tempo = line.tempo ?? TEMPO;
  const at = (f: number): string => ((f * seconds) / tempo).toFixed(3);
  const parts = [`atempo=${tempo}`, BLEED];
  for (const [a, b] of line.dropouts ?? []) parts.push(`volume=0:enable='between(t,${at(a)},${at(b)})'`);
  if (line.cut !== undefined) parts.push(`atrim=0:${at(line.cut)}`);
  return parts.join(',');
}

/** The gain, in dB, that takes a clip measured at `measured` LUFS to `target` LUFS. */
export const gainTo = (measured: number, target: number): number => target - measured;

/** Words too common to count as recovered: the speech model invents them in noise ("Thank you.", "you"). */
const COMMON = new Set(['you', 'the', 'and', 'are', 'for', 'with', 'our', 'but', 'not', 'its', 'that', 'this', 'have']);

/** Lower-case words of three or more letters, apostrophes dropped. */
export function words(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, ' ')
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
}

/** At this share of matching characters, enough of the line was heard to count as recovered. */
export const LEAK_SHARE = 0.5;

/**
 * The inverted word check: why the hidden words can be recovered from what speech-to-text heard. Empty when they
 * cannot, which is the only way a murmur ships. The opposite of `compareWords`: a clip fails when it matches its line,
 * when much of the line is heard, or when any of its words is heard.
 */
export function murmurLeaks(hidden: string, heard: string): string[] {
  const reasons: string[] = [];
  if (words(heard).length > 0 && compareWords({ text: hidden, heard }).length === 0) reasons.push('says its hidden line');
  const share = matchShare(hidden, heard);
  if (share >= LEAK_SHARE) reasons.push(`${Math.round(share * 100)}% of its line heard`);
  const heardWords = new Set(words(heard));
  const recovered = [...new Set(words(hidden))].filter((w) => !COMMON.has(w) && heardWords.has(w));
  if (recovered.length > 0) reasons.push(`words heard: ${recovered.join(', ')}`);
  return reasons;
}
