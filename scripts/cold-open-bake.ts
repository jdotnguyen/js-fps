/**
 * Bakes an episode's cold open call (openspec intro-cold-open D4, ep02-sub-descent-cinematic D4) from its TTS takes into one
 * radio clip, and writes where each fragment and dropout falls into `src/data/episodes/<episode>/coldOpenCall.json` (the cold
 * open's subtitles read it). Episode 1's is the Halcyon distress call (`public/assets/vo/cold_halcyon_0{1,2,4}.mp3`,
 * `src/data/episodes/ep01/dialogue/cold_open.json`).
 *
 *   node --experimental-strip-types scripts/cold-open-bake.ts <episode>             (for example ep01)
 *   node --experimental-strip-types scripts/cold-open-bake.ts <episode> --cues      rewrite only the cue file (see below)
 *   node --experimental-strip-types scripts/cold-open-bake.ts <episode> --out <dir>  bake an audition: the clip and the cue file go to <dir>
 *
 * Each episode's pieces are listed in `BAKES` below, with its output clip. An episode's `coldOpen.json` names the clip.
 *
 * `--cues` measures the pieces and rewrites `coldOpenCall.json` but leaves the shipped clip alone (openspec
 * episode-radio-intros D4): for a change that only touches the cues, such as naming who says a line, so a clip that was
 * approved by ear is not re-encoded. It fails, writing nothing, when the clip it would have made differs in length from the
 * shipped one by more than 20 ms, and the cue times and the call's duration are then taken from the shipped clip.
 *
 * The chain (also in docs/voice-casting-standard.md §5): each fragment is sped up 14% (atempo=1.14), its leading and
 * trailing silence trimmed; the voice is band-limited to a radio (highpass 300 Hz, lowpass 3.4 kHz), compressed and
 * soft-clipped. Between fragments, and in the long pause before "It's answering us", the voice drops out under a short
 * band-passed static burst. The last fragment keeps the clipped "d—" after "don't let us" and ends hard, with no fade:
 * the cold open plays the squelch (`coldOpenSquelch`) and stops the static bed on that instant. Mono 24 kHz, 64 kbps,
 * like the VO clips. Raw pieces land in `previews/cold-open/` (gitignored).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const VO = join(ROOT, 'public/assets/vo');
const RATE = 24000;
const TEMPO = 1.14;

/** A spoken fragment: a span of one take (seconds in the take), and its subtitle. */
interface Fragment {
  kind: 'voice';
  take: string;
  from: number;
  to: number;
  text: string;
  /** Who says it, when it is not the episode's `caller` (`coldOpen.json`): the cue is captioned with this name. */
  caller?: string;
  /** Leave the end exactly where `to` cuts (the cut-off), instead of trimming trailing silence. */
  hardEnd?: boolean;
  /**
   * Volume change in dB, applied after the radio chain and before the final loudness pass (episode-radio-intros D5). Before
   * it, the chain's compressor and soft clip flatten any gain (measured 2026-12-09: +9 dB on a blast gave +3 LU). So this is a
   * trim: use negative values to set the quiet lines under the loud ones; a positive one can clip the intermediate file.
   * Check by ear.
   */
  gainDb?: number;
  /** The cue is a bracketed sound caption with no speaker name (a replayed voice, "[ his own voice, from deep water ]"). */
  caption?: boolean;
  /** The voice comes from deep water (D5): a low-pass and a short echo ahead of the radio chain. */
  water?: boolean;
}
interface Dropout {
  kind: 'dropout';
  seconds: number;
}
/** Plain silence between fragments of one subtitle: a breath of the same speaker, with no static (it extends the cue before it). */
interface Pause {
  kind: 'pause';
  seconds: number;
}
/**
 * Layered breach SFX (metal tear, creature roar, credited screams) pushed hot into the radio chain and chopped by an
 * accelerating rapid carrier-breakup stutter right into the hard squelch cut (openspec ep03-opening-and-cold-open D3).
 */
interface Breach {
  kind: 'breach';
  duration: number;
  caption: string;
  layers: ReadonlyArray<{ file: string; delayMs: number; gainDb?: number }>;
  /** Start time inside the breach where rapid stutter-chop begins; alternating [keep, static] durations follow. */
  stutterFrom: number;
  stutterPattern: ReadonlyArray<readonly [number, number]>;
}
/**
 * Sounds laid at set times over a fixed length, through the radio chain, with a caption (episode-radio-intros D5): the four
 * knocks on the hull. Unlike `Breach` it has no stutter and no overdrive, and ends on its own length.
 */
interface Sfx {
  kind: 'sfx';
  duration: number;
  caption: string;
  /** Gain on the whole mix, dB, before the radio chain. */
  gainDb?: number;
  layers: ReadonlyArray<{ file: string; at: number; gainDb?: number }>;
}
type Piece = Fragment | Dropout | Pause | Breach | Sfx;

/** One episode's call: its pieces, the clip it is written to, and the sound registry key that names the clip. */
interface Bake {
  pieces: readonly Piece[];
  out: string;
  clip: string;
  tempo?: number;
  /**
   * An atempo applied to the whole joined call, voices, pauses and dropouts alike, after the per-fragment tempo; the cue
   * times are divided by it. Episode 2's is 0.8, the call slowed 20% (openspec ep02-audit-audio-vo D1).
   */
  stretch?: number;
  /**
   * Set the whole call's level with one fixed gain (measured integrated loudness to -17 LUFS, then a peak limiter at -2 dBFS)
   * instead of `loudnorm`'s moving gain, which lifts quiet passages back up and so undoes a `gainDb` contrast: Episode 4's
   * whispers against TAG's blast (episode-radio-intros D5).
   */
  linear?: boolean;
}

// Spans measured with silencedetect (n=-38 dB, d=0.12) on the takes recorded 2026-11-28.
const EP01_PIECES: readonly Piece[] = [
  { kind: 'voice', take: 'cold_halcyon_01', from: 0, to: 3.51, text: 'Thalassa, this is Halcyon... do you read, Thalassa—' },
  { kind: 'dropout', seconds: 0.32 },
  { kind: 'voice', take: 'cold_halcyon_02', from: 0, to: 6.09, text: '—the lights on the lower deck, they all went... and then the knocking. It’s in the hull.' },
  { kind: 'dropout', seconds: 0.38 },
  { kind: 'voice', take: 'cold_halcyon_02', from: 6.94, to: 7.83, text: 'It’s answering us—' },
  { kind: 'dropout', seconds: 0.26 },
  { kind: 'voice', take: 'cold_halcyon_04', from: 0, to: 3.97, text: 'We’re sealing the forward hatch, if anyone hears this, don’t let us dock, don’t let us d—' },
  // The clipped "d—" straight after "don't let us", with the take's pause before it taken out; it extends the cue above.
  { kind: 'voice', take: 'cold_halcyon_04', from: 4.32, to: 4.48, text: '', hardEnd: true },
];

// Episode 2: TAG's dive team on the trench wall (design D11), the takes recorded 2026-12-03 (`cold_dive_01-04`), their spans
// measured with silencedetect (n=-38 dB, d=0.12) and checked by transcribing each span. Take 03 is split at its long pauses.
const EP02_PIECES: readonly Piece[] = [
  { kind: 'voice', take: 'cold_dive_01', from: 0, to: 3.83, text: "Diver One, Control. That's the last core. Bring it up when you're ready.", caller: 'Dive Control' },
  { kind: 'dropout', seconds: 0.3 },
  { kind: 'voice', take: 'cold_dive_02', from: 0, to: 3.23, text: "Copy, Control. Core four's up. Bagging it.", caller: 'Diver' },
  { kind: 'dropout', seconds: 0.28 },
  { kind: 'voice', take: 'cold_dive_03', from: 0, to: 0.45, text: "Hold on. It's warm. Through the glove, it's... warm.", caller: 'Diver' },
  { kind: 'pause', seconds: 0.24 },
  { kind: 'voice', take: 'cold_dive_03', from: 1.55, to: 2.4, text: '' },
  { kind: 'pause', seconds: 0.26 },
  { kind: 'voice', take: 'cold_dive_03', from: 3.65, to: 4.8, text: '' },
  { kind: 'pause', seconds: 0.3 },
  { kind: 'voice', take: 'cold_dive_03', from: 5.85, to: 6.45, text: '' },
  { kind: 'pause', seconds: 0.4 },
  { kind: 'voice', take: 'cold_dive_03', from: 8.1, to: 9.44, text: 'Control, are you getting my temp?', caller: 'Diver' },
  // Silence on an open channel: nobody answers.
  { kind: 'dropout', seconds: 1.2 },
  { kind: 'voice', take: 'cold_dive_04', from: 0, to: 1.5, text: "Something's on the wall. Bring the lights ov—", caller: 'Diver' },
  { kind: 'pause', seconds: 0.2 },
  // The clipped "ov—", ending hard where the speech stops (take 04 is silent from 2.99).
  { kind: 'voice', take: 'cold_dive_04', from: 2.2, to: 2.99, text: '', hardEnd: true },
];

// Episode 3: Station Meridian's held emergency channel (openspec ep03-opening-and-cold-open D2, D3), recorded 2026-12-05
// (`cold_meridian_01-03`). Long internal pauses in takes 02 and 03 are tightened; the caller finishes their lines cleanly
// before a metal tear, B-47's roar, and layered credited screams overload the mic with rapid carrier stutter into the cut.
const EP03_PIECES: readonly Piece[] = [
  {
    kind: 'voice',
    take: 'cold_meridian_01',
    from: 0,
    to: 6.45,
    text: "TAG vessel, this is Meridian—our distress relay's been held at HQ for six hours. We have eleven people left.",
  },
  { kind: 'dropout', seconds: 0.24 },
  {
    kind: 'voice',
    take: 'cold_meridian_02',
    from: 0,
    to: 0.66,
    text: 'Meridian, this vessel is not fitted for evacuation. Clearance is requested for lower-bay recovery.',
    caller: 'TAG',
  },
  { kind: 'pause', seconds: 0.08 },
  { kind: 'voice', take: 'cold_meridian_02', from: 1.13, to: 3.62, text: '' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_meridian_02', from: 4.49, to: 6.92, text: '' },
  { kind: 'dropout', seconds: 0.2 },
  {
    kind: 'voice',
    take: 'cold_meridian_03',
    from: 0,
    to: 2.99,
    text: "What the fuck do you mean you're not fitted for evacuation?! Wait—it's through the bulkhead!",
  },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_meridian_03', from: 4.71, to: 5.44, text: '' },
  { kind: 'pause', seconds: 0.06 },
  { kind: 'voice', take: 'cold_meridian_03', from: 6.4, to: 6.72, text: '' },
  { kind: 'pause', seconds: 0.05 },
  { kind: 'voice', take: 'cold_meridian_03', from: 7.75, to: 8.92, text: '' },
  {
    kind: 'breach',
    duration: 2.05,
    caption: '[ roar, screaming ]',
    layers: [
      { file: 'public/assets/audio/ambience/oneshot-concourse-metal-tear.mp3', delayMs: 0, gainDb: 1 },
      { file: 'public/assets/audio/ambience/oneshot-r16-monster-roar.mp3', delayMs: 120, gainDb: 4 },
      { file: 'public/assets/vo/react_petrakis_scream_01.mp3', delayMs: 280, gainDb: 2 },
      { file: 'public/assets/vo/react_voss_scream_01.mp3', delayMs: 460, gainDb: -4 },
    ],
    stutterFrom: 0.72,
    stutterPattern: [
      [0.22, 0.06],
      [0.17, 0.06],
      [0.13, 0.06],
      [0.1, 0.06],
      [0.08, 0.05],
      [0.07, 0.05],
      [0.06, 0.05],
      [0.05, 0.05],
    ],
  },
];

// Episode 4: Station Anvil, two years before (openspec episode-radio-intros D1), recorded 2026-12-09 (`cold_anvil_01-05`). The
// crew member whispers and TAG's operator answers flat and calm, both set 5-6 dB down by `gainDb`, then the same flat voice
// again at the top of its lungs (the blast, left at full level), cut dead mid-sentence. Spans measured with silencedetect
// (n=-38 dB, d=0.12); each take is used whole, the chain trims its silence.
const EP04_PIECES: readonly Piece[] = [
  { kind: 'voice', take: 'cold_anvil_01', from: 0, to: 5.43, text: "This is Anvil. Keep your voice down. It can't see us. It listens.", gainDb: -8 },
  { kind: 'dropout', seconds: 0.3 },
  { kind: 'voice', take: 'cold_anvil_02', from: 0, to: 4.375, text: 'Anvil, your signal is faint. A louder transmission is requested.', caller: 'TAG', gainDb: -7 },
  { kind: 'dropout', seconds: 0.3 },
  { kind: 'voice', take: 'cold_anvil_03', from: 0, to: 5.65, text: "Turn your radio down. There's nineteen of us in here. Nobody's made a sound in two days.", gainDb: -8 },
  // Silence on a channel where nobody dares speak.
  { kind: 'dropout', seconds: 1.3 },
  { kind: 'voice', take: 'cold_anvil_04', from: 0, to: 1.03, text: '...It stopped walking.', gainDb: -7 },
  { kind: 'dropout', seconds: 0.25 },
  // The blast: far louder than anything before it, ending hard where the speech stops.
  { kind: 'voice', take: 'cold_anvil_05', from: 0, to: 2.62, text: 'Anvil. A louder transmission is—', caller: 'TAG', hardEnd: true },
];

// Episode 5: Kessler Deep, six years before (openspec episode-radio-intros D1), recorded 2026-12-09 (`cold_kessler_01-04`; Topside's
// two lines are `cold_kessler_topside_01-02`, masked by scripts/topside-voice-bake.ts). Take 01's long pauses are tightened.
// The replay is the end of take 01 ("We knocked back. Three times.", from 4.0 s) under water; the last line is take 04
// ("It just said my name.") cut inside the word, at 0.62 s, where "name" has begun (it starts at about 0.51 s).
const EP05_PIECES: readonly Piece[] = [
  { kind: 'voice', take: 'cold_kessler_01', from: 0, to: 1.04, text: 'Topside, Kessler. That knocking under the floor? We knocked back. Three times.' },
  { kind: 'pause', seconds: 0.12 },
  { kind: 'voice', take: 'cold_kessler_01', from: 1.75, to: 3.42, text: '' },
  { kind: 'pause', seconds: 0.12 },
  { kind: 'voice', take: 'cold_kessler_01', from: 4.0, to: 5.17, text: '' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_kessler_01', from: 5.58, to: 6.0, text: '' },
  // Topside is slow to answer: the delay on the line is part of the dread.
  { kind: 'dropout', seconds: 1.0 },
  { kind: 'voice', take: 'cold_kessler_topside_01', from: 0, to: 0.539, text: 'And?', caller: 'Topside' },
  { kind: 'dropout', seconds: 0.2 },
  { kind: 'voice', take: 'cold_kessler_02', from: 0, to: 1.235, text: 'It knocked four.' },
  { kind: 'dropout', seconds: 0.2 },
  { kind: 'voice', take: 'cold_kessler_03', from: 0, to: 1.38, text: "Now it's on the hydrophone. It's... that's my voice." },
  { kind: 'pause', seconds: 0.4 },
  { kind: 'voice', take: 'cold_kessler_03', from: 2.3, to: 2.69, text: '' },
  { kind: 'pause', seconds: 0.4 },
  { kind: 'voice', take: 'cold_kessler_03', from: 3.57, to: 4.43, text: '' },
  // Silence while he listens, then his own words come back from the water: the same take, the same man.
  { kind: 'dropout', seconds: 0.6 },
  { kind: 'voice', take: 'cold_kessler_01', from: 4.0, to: 5.95, text: '[ his own voice, from deep water ]', caption: true, water: true },
  { kind: 'dropout', seconds: 2.0 },
  { kind: 'voice', take: 'cold_kessler_topside_02', from: 0, to: 0.679, text: 'Keep it talking.', caller: 'Topside' },
  { kind: 'dropout', seconds: 0.2 },
  { kind: 'voice', take: 'cold_kessler_04', from: 0, to: 0.62, text: 'It just said my na—', hardEnd: true },
];

// Episode 6: the Halcyon coming home, the day after the episode (openspec episode-radio-intros D1, D5), recorded 2026-12-09
// (`cold_home_*`). Okafor's voice (`medic`) is the creature's: its lines have no `caller`, so they are captioned with the
// episode's "Halcyon", and only Heins's own lines say "Heins". The plea "Don't let us dock." is one slow take
// (`cold_home_heins_02`, where the silent gap after "Don't" runs 0.57-1.04 s) cut at its word gaps and tightened; "Let us dock."
// is the same pieces from "let" on, so it is the same recording with its first word gone. Take 1 of three was kept: the others
// ran 1.2 s and 1.6 s with no gap to cut at.
const HEINS_LET_US_DOCK: readonly Piece[] = [
  { kind: 'voice', take: 'cold_home_heins_02', from: 0.98, to: 1.6, text: 'Let us dock.' },
  { kind: 'pause', seconds: 0.22 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 1.74, to: 2.3, text: '' },
  { kind: 'pause', seconds: 0.22 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 2.6, to: 3.17, text: '' },
];
const EP06_PIECES: readonly Piece[] = [
  { kind: 'voice', take: 'cold_home_okafor_01', from: 0, to: 1.0, text: 'Harbour Control, this is Halcyon. Dr. Tomas Okafor. Requesting permission to dock.' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_okafor_01', from: 1.2, to: 2.2, text: '' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_okafor_01', from: 2.72, to: 4.15, text: '' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_okafor_01', from: 4.69, to: 6.23, text: '' },
  { kind: 'dropout', seconds: 0.8 },
  { kind: 'voice', take: 'cold_home_harbour_01', from: 0, to: 0.94, text: 'Copy, Halcyon. How many aboard?', caller: 'Harbour' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_harbour_01', from: 1.4, to: 2.145, text: '' },
  { kind: 'dropout', seconds: 0.8 },
  { kind: 'voice', take: 'cold_home_okafor_02', from: 0, to: 1.285, text: 'Four. All healthy.' },
  { kind: 'dropout', seconds: 0.9 },
  { kind: 'voice', take: 'cold_home_heins_01', from: 0, to: 0.5, text: "Three. There's three of us. Tomas closed the hatch behind us. From the outside.", caller: 'Heins' },
  { kind: 'pause', seconds: 0.2 },
  { kind: 'voice', take: 'cold_home_heins_01', from: 0.99, to: 1.93, text: '' },
  { kind: 'pause', seconds: 0.3 },
  { kind: 'voice', take: 'cold_home_heins_01', from: 3.02, to: 4.95, text: '' },
  { kind: 'pause', seconds: 0.3 },
  { kind: 'voice', take: 'cold_home_heins_01', from: 6.35, to: 7.48, text: '' },
  {
    kind: 'sfx',
    duration: 2.6,
    caption: '[ four knocks on the hull ]',
    layers: [
      { file: 'public/assets/audio/ambience/oneshot-metal-knock-1.mp3', at: 0.1 },
      { file: 'public/assets/audio/ambience/oneshot-metal-knock-2.mp3', at: 0.65 },
      { file: 'public/assets/audio/ambience/oneshot-metal-knock-1.mp3', at: 1.2 },
      { file: 'public/assets/audio/ambience/oneshot-metal-knock-2.mp3', at: 1.75 },
    ],
  },
  { kind: 'voice', take: 'cold_home_harbour_02', from: 0, to: 2.0, text: "Halcyon, you're breaking up. Say again?", caller: 'Harbour' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_harbour_02', from: 2.45, to: 2.92, text: '' },
  { kind: 'dropout', seconds: 0.8 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 0, to: 0.6, text: "Don't let us dock.", caller: 'Heins' },
  { kind: 'pause', seconds: 0.22 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 0.98, to: 1.6, text: '' },
  { kind: 'pause', seconds: 0.22 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 1.74, to: 2.3, text: '' },
  { kind: 'pause', seconds: 0.22 },
  { kind: 'voice', take: 'cold_home_heins_02', from: 2.6, to: 3.17, text: '' },
  // The channel drops; what comes back is the same recording without its first word.
  { kind: 'dropout', seconds: 0.8 },
  ...HEINS_LET_US_DOCK,
  { kind: 'dropout', seconds: 0.9 },
  { kind: 'voice', take: 'cold_home_harbour_03', from: 0, to: 0.83, text: 'Copy, Halcyon. Berth two. Welcome home.', caller: 'Harbour' },
  { kind: 'pause', seconds: 0.1 },
  // 'Berth two.' is 1.63-2.06 s of the take and 'Welcome home.' 2.69 s on (silence between).
  { kind: 'voice', take: 'cold_home_harbour_03', from: 1.58, to: 2.1, text: '' },
  { kind: 'pause', seconds: 0.1 },
  { kind: 'voice', take: 'cold_home_harbour_03', from: 2.62, to: 3.14, text: '' },
];

/** Every episode that has a baked call. */
const BAKES: Readonly<Record<string, Bake>> = {
  ep01: { pieces: EP01_PIECES, out: 'public/assets/audio/ambience/cold-open-call.mp3', clip: 'coldOpenCall' },
  ep02: { pieces: EP02_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep02.mp3', clip: 'coldOpenCallEp02', stretch: 0.8 },
  ep03: { pieces: EP03_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep03.mp3', clip: 'coldOpenCallEp03', tempo: 0.96 },
  ep04: { pieces: EP04_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep04.mp3', clip: 'coldOpenCallEp04', tempo: 1, linear: true },
  ep05: { pieces: EP05_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep05.mp3', clip: 'coldOpenCallEp05', tempo: 1, stretch: 0.8 },
  ep06: { pieces: EP06_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep06.mp3', clip: 'coldOpenCallEp06', tempo: 1.1, stretch: 0.8 },
};

const args = process.argv.slice(2);
const cuesOnly = args.includes('--cues');
const outFlag = args.indexOf('--out');
const outDir = outFlag >= 0 ? resolve(args[outFlag + 1] ?? '') : null;
const episode = args.find((a, i) => !a.startsWith('--') && i !== (outFlag >= 0 ? outFlag + 1 : -1));
const bake = episode ? BAKES[episode] : undefined;
if (!episode || !bake) {
  console.error(`usage: node --experimental-strip-types scripts/cold-open-bake.ts <episode> [--cues] [--out <dir>]   (one of: ${Object.keys(BAKES).join(', ')})`);
  process.exit(1);
}
const WORK = join(ROOT, 'previews/cold-open', episode);
// --out bakes an audition beside the shipped files, which it never touches.
const OUT = outDir ? join(outDir, bake.out.split('/').pop()!) : join(ROOT, bake.out);
const CUES = outDir ? join(outDir, 'coldOpenCall.json') : join(ROOT, `src/data/episodes/${episode}/coldOpenCall.json`);

const RADIO = 'highpass=f=300,lowpass=f=3400,acompressor=threshold=-22dB:ratio=4:attack=5:release=60:makeup=4,asoftclip=type=tanh';
/** Deep water (`water` fragments): the highs gone, a short smeared echo, a slow swell. Ahead of `RADIO`. */
const WATER = 'lowpass=f=1500,aecho=0.8:0.8:45|95:0.5|0.3,tremolo=f=0.8:d=0.2';
const TRIM_START = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02';
const TRIM_END = `areverse,${TRIM_START},areverse`;

function ffmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

function duration(file: string): number {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
}

mkdirSync(WORK, { recursive: true });
if (outDir) mkdirSync(outDir, { recursive: true });
const files: string[] = [];
const cues: Array<{ at: number; end: number; text: string; gap?: boolean; caption?: boolean; caller?: string }> = [];
const tempo = bake.tempo ?? TEMPO;
let t = 0;
bake.pieces.forEach((p, i) => {
  const out = join(WORK, `piece-${String(i).padStart(2, '0')}.wav`);
  if (p.kind === 'voice') {
    const trims = p.hardEnd ? TRIM_START : `${TRIM_START},${TRIM_END}`;
    ffmpeg(['-i', join(VO, `${p.take}.mp3`), '-af', `atrim=${p.from}:${p.to},asetpts=PTS-STARTPTS,${trims},atempo=${tempo},${p.water ? `${WATER},` : ''}${RADIO},${p.gainDb ? `volume=${p.gainDb}dB,` : ''}aresample=${RATE}`, '-ac', '1', out]);
  } else if (p.kind === 'sfx') {
    const inputs = p.layers.flatMap((l) => ['-i', join(ROOT, l.file)]);
    const chains = p.layers.map((l, idx) => {
      const ms = Math.round(l.at * 1000);
      return `[${idx}:a]aresample=${RATE},aformat=channel_layouts=mono,volume=${l.gainDb ?? 0}dB,adelay=${ms}|${ms}[l${idx}]`;
    });
    const mixInputs = p.layers.map((_, idx) => `[l${idx}]`).join('');
    ffmpeg([
      ...inputs,
      '-filter_complex',
      `${chains.join(';')};${mixInputs}amix=inputs=${p.layers.length}:duration=longest:normalize=0,apad=whole_dur=${p.duration},atrim=0:${p.duration},asetpts=PTS-STARTPTS,afade=t=out:st=${(p.duration - 0.15).toFixed(3)}:d=0.15,volume=${p.gainDb ?? 0}dB,${RADIO},aresample=${RATE}[out]`,
      '-map',
      '[out]',
      '-ac',
      '1',
      out,
    ]);
  } else if (p.kind === 'pause') {
    ffmpeg(['-f', 'lavfi', '-i', `anullsrc=r=${RATE}:cl=mono`, '-t', String(p.seconds), '-ac', '1', out]);
  } else if (p.kind === 'breach') {
    const mixed = join(WORK, `breach-${String(i).padStart(2, '0')}-raw.wav`);
    const inputs = p.layers.flatMap((l) => ['-i', join(ROOT, l.file)]);
    const chains = p.layers.map(
      (l, idx) => `[${idx}:a]aresample=${RATE},aformat=channel_layouts=mono,volume=${l.gainDb ?? 0}dB,adelay=${l.delayMs}|${l.delayMs}[l${idx}]`,
    );
    const mixInputs = p.layers.map((_, idx) => `[l${idx}]`).join('');
    const overdrive = 'volume=9dB,highpass=f=300,lowpass=f=3400,acompressor=threshold=-22dB:ratio=6:attack=3:release=50:makeup=5,asoftclip=type=tanh';
    ffmpeg([
      ...inputs,
      '-filter_complex',
      `${chains.join(';')};${mixInputs}amix=inputs=${p.layers.length}:duration=longest:normalize=0,atrim=0:${p.duration},asetpts=PTS-STARTPTS,${overdrive},aresample=${RATE}[out]`,
      '-map',
      '[out]',
      '-ac',
      '1',
      mixed,
    ]);
    // Rapid carrier-breakup stutter: keep solid roar/scream lead, then cut rapidly between audio and static bursts into a hard end.
    const chops: string[] = [];
    const lead = join(WORK, `breach-${String(i).padStart(2, '0')}-lead.wav`);
    ffmpeg(['-i', mixed, '-af', `atrim=0:${p.stutterFrom},asetpts=PTS-STARTPTS`, '-ac', '1', lead]);
    chops.push(lead);
    let cursor = p.stutterFrom;
    p.stutterPattern.forEach(([keep, stat], j) => {
      if (cursor >= p.duration) return;
      const keepEnd = Math.min(p.duration, cursor + keep);
      if (keepEnd > cursor + 0.01) {
        const seg = join(WORK, `breach-${String(i).padStart(2, '0')}-k${j}.wav`);
        ffmpeg(['-i', mixed, '-af', `atrim=${cursor.toFixed(3)}:${keepEnd.toFixed(3)},asetpts=PTS-STARTPTS`, '-ac', '1', seg]);
        chops.push(seg);
      }
      cursor = keepEnd;
      const statDur = Math.min(stat, Math.max(0, p.duration - cursor));
      if (statDur > 0.01) {
        const st = join(WORK, `breach-${String(i).padStart(2, '0')}-s${j}.wav`);
        ffmpeg([
          '-f',
          'lavfi',
          '-i',
          `anoisesrc=color=pink:amplitude=0.45:duration=${statDur.toFixed(3)}:sample_rate=${RATE}`,
          '-af',
          'highpass=f=500,lowpass=f=3200,tremolo=f=28:d=0.8',
          '-ac',
          '1',
          st,
        ]);
        chops.push(st);
        cursor += statDur;
      }
    });
    const chopList = join(WORK, `breach-${String(i).padStart(2, '0')}-chops.txt`);
    writeFileSync(chopList, chops.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
    ffmpeg(['-f', 'concat', '-safe', '0', '-i', chopList, '-ac', '1', out]);
  } else {
    // Band-passed pink noise with a fast flutter: the channel breaking up.
    ffmpeg(['-f', 'lavfi', '-i', `anoisesrc=color=pink:amplitude=0.35:duration=${p.seconds}:sample_rate=${RATE}`, '-af', 'highpass=f=500,lowpass=f=3000,tremolo=f=23:d=0.7,afade=t=in:d=0.02', '-ac', '1', out]);
  }
  const d = duration(out);
  files.push(out);
  if (p.kind === 'voice' && p.text) cues.push({ at: round(t), end: round(t + d), text: p.text, ...(p.caption ? { caption: true } : {}), ...(p.caller ? { caller: p.caller } : {}) });
  else if ((p.kind === 'voice' || p.kind === 'pause') && cues.length) cues[cues.length - 1]!.end = round(t + d);
  else if (p.kind === 'breach' || p.kind === 'sfx') cues.push({ at: round(t), end: round(t + d), text: p.caption, caption: true });
  else if (p.kind === 'dropout') cues.push({ at: round(t), end: round(t + d), text: '', gap: true });
  t += d;
});
const list = join(WORK, 'pieces.txt');
writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
const stretch = bake.stretch ?? 1;
const stretchFilter = stretch === 1 ? '' : `atempo=${stretch},`;
// With --cues the clip is made beside the pieces, only to be measured against the shipped one.
const made = cuesOnly ? join(WORK, 'cues-check.mp3') : OUT;
let level = 'loudnorm=I=-17:TP=-1.5:LRA=9';
if (bake.linear) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'concat', '-safe', '0', '-i', list, '-af', `${stretchFilter}ebur128`, '-f', 'null', '-'], { encoding: 'utf8' });
  const summary = run.stderr.slice(run.stderr.lastIndexOf('Integrated loudness'));
  const integrated = Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]);
  if (!Number.isFinite(integrated)) throw new Error('[cold-open] could not measure the call\'s loudness');
  const gain = -17 - integrated;
  level = `volume=${gain.toFixed(2)}dB,alimiter=limit=0.78:attack=2:release=40:level=disabled`;
  console.log(`[cold-open] linear level: ${integrated.toFixed(1)} LUFS, gain ${gain.toFixed(2)} dB`);
}
ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-af', `${stretchFilter}${level}`, '-ar', String(RATE), '-ac', '1', '-b:a', '64k', made]);
let total = duration(made);
if (cuesOnly) {
  const shipped = duration(OUT);
  if (Math.abs(shipped - total) > 0.02) {
    console.error(`[cold-open] ${episode} --cues: the pieces make ${total.toFixed(3)} s but the shipped clip is ${shipped.toFixed(3)} s; run without --cues to re-encode it`);
    process.exit(1);
  }
  total = shipped;
}
if (stretch !== 1) for (const c of cues) Object.assign(c, { at: round(c.at / stretch), end: round(c.end / stretch) });
if (cues.length) cues[cues.length - 1]!.end = round(total);
writeFileSync(
  CUES,
  `${JSON.stringify({ source: 'scripts/cold-open-bake.ts', clip: bake.clip, duration: round(total), cues }, null, 2)}\n`,
);
console.log(`[cold-open] ${episode} ${OUT}${cuesOnly ? ' (left as it was)' : ''} ${total.toFixed(2)} s, ${cues.length} cues`);
for (const c of cues) console.log(`  ${c.at.toFixed(2)}-${c.end.toFixed(2)} ${c.gap ? '[dropout]' : c.text}`);

function round(x: number): number {
  return Math.round(x * 1000) / 1000;
}
