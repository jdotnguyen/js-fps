/**
 * Bakes an episode's cold open call (openspec intro-cold-open D4, ep02-sub-descent-cinematic D4) from its TTS takes into one
 * radio clip, and writes where each fragment and dropout falls into `src/data/episodes/<episode>/coldOpenCall.json` (the cold
 * open's subtitles read it). Episode 1's is the Halcyon distress call (`public/assets/vo/cold_halcyon_0{1,2,4}.mp3`,
 * `src/data/episodes/ep01/dialogue/cold_open.json`).
 *
 *   node --experimental-strip-types scripts/cold-open-bake.ts <episode>      (for example ep01)
 *
 * Each episode's pieces are listed in `BAKES` below, with its output clip. An episode's `coldOpen.json` names the clip.
 *
 * The chain (also in docs/voice-casting-standard.md §5): each fragment is sped up 14% (atempo=1.14), its leading and
 * trailing silence trimmed; the voice is band-limited to a radio (highpass 300 Hz, lowpass 3.4 kHz), compressed and
 * soft-clipped. Between fragments, and in the long pause before "It's answering us", the voice drops out under a short
 * band-passed static burst. The last fragment keeps the clipped "d—" after "don't let us" and ends hard, with no fade:
 * the cold open plays the squelch (`coldOpenSquelch`) and stops the static bed on that instant. Mono 24 kHz, 64 kbps,
 * like the VO clips. Raw pieces land in `previews/cold-open/` (gitignored).
 */
import { execFileSync } from 'node:child_process';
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
  /** Leave the end exactly where `to` cuts (the cut-off), instead of trimming trailing silence. */
  hardEnd?: boolean;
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
type Piece = Fragment | Dropout | Pause;

/** One episode's call: its pieces, the clip it is written to, and the sound registry key that names the clip. */
interface Bake {
  pieces: readonly Piece[];
  out: string;
  clip: string;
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
  { kind: 'voice', take: 'cold_dive_01', from: 0, to: 3.83, text: "Diver One, Control. That's the last core. Bring it up when you're ready." },
  { kind: 'dropout', seconds: 0.3 },
  { kind: 'voice', take: 'cold_dive_02', from: 0, to: 3.23, text: "Copy, Control. Core four's up. Bagging it." },
  { kind: 'dropout', seconds: 0.28 },
  { kind: 'voice', take: 'cold_dive_03', from: 0, to: 0.45, text: "Hold on. It's warm. Through the glove, it's... warm." },
  { kind: 'pause', seconds: 0.24 },
  { kind: 'voice', take: 'cold_dive_03', from: 1.55, to: 2.4, text: '' },
  { kind: 'pause', seconds: 0.26 },
  { kind: 'voice', take: 'cold_dive_03', from: 3.65, to: 4.8, text: '' },
  { kind: 'pause', seconds: 0.3 },
  { kind: 'voice', take: 'cold_dive_03', from: 5.85, to: 6.45, text: '' },
  { kind: 'pause', seconds: 0.4 },
  { kind: 'voice', take: 'cold_dive_03', from: 8.1, to: 9.44, text: 'Control, are you getting my temp?' },
  // Silence on an open channel: nobody answers.
  { kind: 'dropout', seconds: 1.2 },
  { kind: 'voice', take: 'cold_dive_04', from: 0, to: 1.5, text: "Something's on the wall. Bring the lights ov—" },
  { kind: 'pause', seconds: 0.2 },
  // The clipped "ov—", ending hard where the speech stops (take 04 is silent from 2.99).
  { kind: 'voice', take: 'cold_dive_04', from: 2.2, to: 2.99, text: '', hardEnd: true },
];

/** Every episode that has a baked call. */
const BAKES: Readonly<Record<string, Bake>> = {
  ep01: { pieces: EP01_PIECES, out: 'public/assets/audio/ambience/cold-open-call.mp3', clip: 'coldOpenCall' },
  ep02: { pieces: EP02_PIECES, out: 'public/assets/audio/ambience/cold-open-call-ep02.mp3', clip: 'coldOpenCallEp02' },
};

const episode = process.argv[2];
const bake = episode ? BAKES[episode] : undefined;
if (!episode || !bake) {
  console.error(`usage: node --experimental-strip-types scripts/cold-open-bake.ts <episode>   (one of: ${Object.keys(BAKES).join(', ')})`);
  process.exit(1);
}
const WORK = join(ROOT, 'previews/cold-open', episode);
const OUT = join(ROOT, bake.out);
const CUES = join(ROOT, `src/data/episodes/${episode}/coldOpenCall.json`);

const RADIO = 'highpass=f=300,lowpass=f=3400,acompressor=threshold=-22dB:ratio=4:attack=5:release=60:makeup=4,asoftclip=type=tanh';
const TRIM_START = 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.02';
const TRIM_END = `areverse,${TRIM_START},areverse`;

function ffmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

function duration(file: string): number {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
}

mkdirSync(WORK, { recursive: true });
const files: string[] = [];
const cues: Array<{ at: number; end: number; text: string; gap?: boolean }> = [];
let t = 0;
bake.pieces.forEach((p, i) => {
  const out = join(WORK, `piece-${String(i).padStart(2, '0')}.wav`);
  if (p.kind === 'voice') {
    const trims = p.hardEnd ? TRIM_START : `${TRIM_START},${TRIM_END}`;
    ffmpeg(['-i', join(VO, `${p.take}.mp3`), '-af', `atrim=${p.from}:${p.to},asetpts=PTS-STARTPTS,${trims},atempo=${TEMPO},${RADIO},aresample=${RATE}`, '-ac', '1', out]);
  } else if (p.kind === 'pause') {
    ffmpeg(['-f', 'lavfi', '-i', `anullsrc=r=${RATE}:cl=mono`, '-t', String(p.seconds), '-ac', '1', out]);
  } else {
    // Band-passed pink noise with a fast flutter: the channel breaking up.
    ffmpeg(['-f', 'lavfi', '-i', `anoisesrc=color=pink:amplitude=0.35:duration=${p.seconds}:sample_rate=${RATE}`, '-af', 'highpass=f=500,lowpass=f=3000,tremolo=f=23:d=0.7,afade=t=in:d=0.02', '-ac', '1', out]);
  }
  const d = duration(out);
  files.push(out);
  if (p.kind === 'voice' && p.text) cues.push({ at: round(t), end: round(t + d), text: p.text });
  else if ((p.kind === 'voice' || p.kind === 'pause') && cues.length) cues[cues.length - 1]!.end = round(t + d);
  else if (p.kind === 'dropout') cues.push({ at: round(t), end: round(t + d), text: '', gap: true });
  t += d;
});
const list = join(WORK, 'pieces.txt');
writeFileSync(list, files.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-af', 'loudnorm=I=-17:TP=-1.5:LRA=9', '-ar', String(RATE), '-ac', '1', '-b:a', '64k', OUT]);
const total = duration(OUT);
writeFileSync(
  CUES,
  `${JSON.stringify({ source: 'scripts/cold-open-bake.ts', clip: bake.clip, duration: round(total), cues }, null, 2)}\n`,
);
console.log(`[cold-open] ${episode} ${OUT} ${total.toFixed(2)} s, ${cues.length} cues`);
for (const c of cues) console.log(`  ${c.at.toFixed(2)}-${c.end.toFixed(2)} ${c.gap ? '[dropout]' : c.text}`);

function round(x: number): number {
  return Math.round(x * 1000) / 1000;
}
