/**
 * Bakes the caller's murmur on Josh's phone (openspec ep02-sub-descent-cinematic D10). The words are in the hidden
 * script `scripts/vo-murmur/script.json` and nowhere else. Each line is spoken in Topside's voice on his model
 * (voCast.ts `sub_caller`), kept as a plain take in `scripts/vo-murmur/`, masked with Topside's chain
 * (scripts/lib/topsideMask.ts), then turned into an earpiece bleed (scripts/lib/earpieceBleed.ts) set 22 dB under
 * Josh's clips. A clip ships to `public/assets/vo/` and its murmur line's `audio` is pointed at it only if the speech
 * model cannot recover its words, at full voice volume or as shipped: the word check run the other way round. Without
 * the speech model nothing ships.
 *
 *   node --experimental-strip-types scripts/earpiece-bleed-bake.ts                    # bake every murmur (no API calls)
 *   node --experimental-strip-types scripts/earpiece-bleed-bake.ts --record           # first record missing plain takes
 *   node --experimental-strip-types scripts/earpiece-bleed-bake.ts --retake <id1,id2> # re-record these takes, then bake
 *   node --experimental-strip-types scripts/earpiece-bleed-bake.ts --only <id1,id2>
 *   node --experimental-strip-types scripts/earpiece-bleed-bake.ts --out <preview dir> # audition: ship nothing
 *
 * A plain take is recorded one request per line and kept only if it says its hidden line (the normal word check).
 * docs/voice-casting-standard.md §5 and §6.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bleedFilters, DB_UNDER, gainTo, murmurLeaks, PAUSE_CAP_S, readMurmurScript, type MurmurLine } from './lib/earpieceBleed.ts';
import { maskGraph, PITCH } from './lib/topsideMask.ts';
import { writeRecording } from './lib/voArchive.ts';
import { castFor, clipDir, promptProfile } from './lib/voCast.ts';
import { compareWords } from './lib/voCompare.ts';
import { readLines } from './lib/voLines.ts';
import { joinSpans, pauseSpans } from './lib/voPauses.ts';
import { decodeMono } from './lib/voRecut.ts';
import { setLineAudio } from './lib/voManifest.ts';
import { sttSetup } from './lib/voStt.ts';
import { recordBatch } from './lib/voTakes.ts';
import { requestTts } from './lib/voTts.ts';
import { wavSpeech } from './lib/voWav.ts';

const ROOT = resolve(import.meta.dirname, '..');
const SPEAKER = 'sub_caller';
const SHIPPED = join(ROOT, 'public/assets/vo');
const TAKES = join(ROOT, clipDir(SPEAKER));
const BATCHES = join(ROOT, 'previews/vo-batches');
const STAGING = join(ROOT, 'previews/vo-staging/earpiece-bleed');
const CHAPTER = join(ROOT, 'src/data/episodes/ep02/dialogue/sub_descent.json');
/** Josh's lines in the same call: the murmur's level is set against theirs. */
const JOSH_PREFIX = 'sub_descent_josh_';
const SR = 24000;
const REQUEST_GAP_MS = 21_000;

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const list = (name: string): string[] | undefined => flag(name)?.split(',').map((s) => s.trim()).filter(Boolean);

const ffmpeg = (a: string[]): void => {
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
};
const seconds = (file: string): number =>
  Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());

/** Integrated loudness in LUFS (EBU R128); NaN when ffmpeg cannot measure it. */
function loudnessOf(file: string): number {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' });
  return Number(/Integrated loudness:\s*I:\s*(-?[\d.]+) LUFS/.exec(r.stderr ?? '')?.[1] ?? NaN);
}

function loadEnvKey(): string {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = /^\s*GEMINI_API_KEY\s*=\s*(.+?)\s*$/.exec(line);
      if (m) return m[1]!.replace(/^['"]|['"]$/g, '').trim();
    }
  }
  throw new Error('GEMINI_API_KEY not found in environment or .env');
}

function wavFile(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** The speech in a one-line recording, with a little air either side. */
function speechSpan(samples: Float32Array): Float32Array {
  const win = Math.round(SR * 0.02);
  let peak = 1e-6;
  const rms: number[] = [];
  for (let i = 0; i + win <= samples.length; i += win) {
    let sum = 0;
    for (let j = i; j < i + win; j++) sum += samples[j]! * samples[j]!;
    const r = Math.sqrt(sum / win);
    rms.push(r);
    peak = Math.max(peak, r);
  }
  const thr = Math.max(peak * 0.025, 0.004);
  const first = rms.findIndex((r) => r >= thr);
  let last = rms.length - 1;
  while (last > first && rms[last]! < thr) last--;
  const a = Math.max(0, first * win - Math.round(SR * 0.03));
  const b = Math.min(samples.length, (last + 1) * win + Math.round(SR * 0.08));
  return samples.slice(a, b);
}

function prompt(line: MurmurLine): string {
  return [
    '# AUDIO PROFILE',
    `- ${castFor(SPEAKER).label}: ${promptProfile(SPEAKER)}`,
    '',
    '## THE SCENE',
    'He is on a phone call to a young scientist riding a small submarine down to a deep-sea research station. One line of the call.',
    '',
    "### DIRECTOR'S NOTES",
    '- Grounded, natural, conversational; never theatrical. Do not read any notes aloud.',
    `- ${line.direction}`,
    '',
    '### TRANSCRIPT',
    line.text.replace(/-$/, '—'),
  ].join('\n');
}

/** Records the plain take of one hidden line. Returns why it was not kept, or null. */
async function record(line: MurmurLine, apiKey: string, transcribe: ((f: string) => string) | null): Promise<string | null> {
  const cast = castFor(SPEAKER);
  const name = `murmur_${line.id}`;
  const pcm = await requestTts({ apiKey, model: cast.model, prompt: prompt(line), speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cast.voice } } }, label: name });
  // The reply wrapped as the generators keep it (a 3.8 reply is itself a WAV; wavSpeech reads through it).
  const header = Buffer.from(wavFile(new Float32Array(0)));
  header.writeUInt32LE(36 + pcm.length, 4);
  header.writeUInt32LE(pcm.length, 40);
  const raw = Buffer.concat([header, pcm]);
  const rawPath = join(BATCHES, `${name}.wav`);
  writeRecording(rawPath, raw);
  const { samples } = wavSpeech(raw);
  const dir = mkdtempSync(join(tmpdir(), 'murmur-'));
  try {
    const tmp = join(dir, 'take.wav');
    writeFileSync(tmp, wavFile(speechSpan(samples)));
    const staged = join(STAGING, `${line.id}.plain.mp3`);
    const fadeOut = Math.max(0, seconds(tmp) - 0.035).toFixed(4);
    ffmpeg(['-i', tmp, '-af', `highpass=f=75,afade=t=in:st=0:d=0.012,afade=t=out:st=${fadeOut}:d=0.035,loudnorm=I=-16:TP=-1.5:LRA=11`, '-ac', '1', '-ar', String(SR), '-b:a', '64k', staged]);
    if (transcribe) {
      const heard = transcribe(staged);
      const reasons = compareWords({ text: line.text, heard });
      if (reasons.length > 0) return `${reasons.join('; ')} (heard "${heard}"); left in ${staged}`;
    }
    renameSync(staged, join(TAKES, `${line.id}.mp3`));
    recordBatch({ name, speakers: [SPEAKER], voices: [cast.voice], model: cast.model, lines: [line.id] }, { resplit: false });
    return null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Caps the take's pauses, then masks and bleeds it into `out` (a WAV) at unit level. */
function bleed(line: MurmurLine, take: string, out: string): void {
  const plain = decodeMono(take);
  const tight = joinSpans(plain, SR, pauseSpans(plain, SR, PAUSE_CAP_S));
  const capped = out.replace(/\.wav$/, '.capped.wav');
  writeFileSync(capped, wavFile(tight));
  ffmpeg(['-i', capped, '-filter_complex', maskGraph(PITCH, bleedFilters(line, tight.length / SR)), '-map', '[out]', '-ac', '1', '-ar', String(SR), out]);
}

/** Sets `src` to `lufs` and writes the shipped format; no tail fade when the line is cut off. */
function level(src: string, lufs: number, cut: boolean, out: string): void {
  const gain = gainTo(loudnessOf(src), lufs);
  const fadeOut = Math.max(0, seconds(src) - 0.035).toFixed(4);
  const fades = `afade=t=in:st=0:d=0.012${cut ? '' : `,afade=t=out:st=${fadeOut}:d=0.035`}`;
  ffmpeg(['-i', src, '-af', `volume=${gain.toFixed(2)}dB,${fades},alimiter=limit=0.84:level=false`, '-ac', '1', '-ar', String(SR), '-b:a', '64k', out]);
}

async function main(): Promise<void> {
  const only = list('--only');
  const retake = list('--retake') ?? [];
  const recordMissing = args.includes('--record') || retake.length > 0;
  const outArg = flag('--out');
  const outDir = outArg === undefined ? SHIPPED : resolve(ROOT, outArg);
  const audition = outDir !== SHIPPED;

  const script = readMurmurScript();
  const dialogue = readLines();
  const murmurs = [...dialogue.values()].filter((l) => l.speaker === SPEAKER).map((l) => l.id);
  const unscripted = murmurs.filter((id) => !script.some((l) => l.id === id));
  const unspoken = script.filter((l) => !murmurs.includes(l.id)).map((l) => l.id);
  if (unscripted.length > 0 || unspoken.length > 0) throw new Error(`[murmur] script and dialogue disagree: no hidden line for ${unscripted.join(' ') || '-'}; no dialogue line for ${unspoken.join(' ') || '-'}`);
  const unknown = [...(only ?? []), ...retake].filter((id) => !script.some((l) => l.id === id));
  if (unknown.length > 0) throw new Error(`[murmur] not a murmur line: ${unknown.join(', ')}`);
  const wanted = script.filter((l) => !only || only.includes(l.id) || retake.includes(l.id));

  const stt = sttSetup();
  if (!stt.transcribe && !audition) {
    console.error(`[murmur] nothing baked, a murmur cannot ship unchecked: ${stt.reason}`);
    process.exit(2);
  }
  mkdirSync(STAGING, { recursive: true });
  mkdirSync(TAKES, { recursive: true });
  mkdirSync(BATCHES, { recursive: true });
  mkdirSync(outDir, { recursive: true });

  const notRecorded: string[] = [];
  if (recordMissing) {
    const apiKey = loadEnvKey();
    let last = -Infinity;
    for (const line of wanted) {
      if (existsSync(join(TAKES, `${line.id}.mp3`)) && !retake.includes(line.id)) continue;
      const wait = REQUEST_GAP_MS - (Date.now() - last);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      last = Date.now();
      console.log(`[murmur] recording ${line.id} on ${castFor(SPEAKER).model} (${castFor(SPEAKER).voice})...`);
      try {
        const why = await record(line, apiKey, stt.transcribe);
        if (why) notRecorded.push(`  - ${line.id}: ${why}`);
      } catch (err) {
        notRecorded.push(`  - ${line.id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // Josh's clips set the level: the murmur sits DB_UNDER below their mean loudness.
  const josh = [...dialogue.values()].filter((l) => l.id.startsWith(JOSH_PREFIX) && typeof l.audio === 'string');
  const joshLufs = josh.map((l) => loudnessOf(join(ROOT, 'public', l.audio as string))).filter(Number.isFinite);
  if (joshLufs.length === 0) throw new Error('[murmur] none of Josh\'s call clips is on disk to set the level against');
  const fullVoice = joshLufs.reduce((a, b) => a + b, 0) / joshLufs.length;
  const target = fullVoice - DB_UNDER;
  console.log(`[murmur] Josh's clips: ${fullVoice.toFixed(1)} LUFS (${joshLufs.length}); murmurs at ${target.toFixed(1)} LUFS`);

  const leaked: string[] = [];
  const missing: string[] = [];
  const dir = mkdtempSync(join(tmpdir(), 'murmur-bake-'));
  let baked = 0;
  try {
    for (const line of wanted) {
      const take = join(TAKES, `${line.id}.mp3`);
      if (!existsSync(take)) {
        missing.push(line.id);
        continue;
      }
      const unit = join(dir, `${line.id}.wav`);
      bleed(line, take, unit);
      const loud = join(STAGING, `${line.id}.full.mp3`);
      const staged = join(STAGING, `${line.id}.mp3`);
      level(unit, fullVoice, line.cut !== undefined, loud);
      level(unit, target, line.cut !== undefined, staged);
      baked++;
      const heard = stt.transcribe ? [stt.transcribe(loud), stt.transcribe(staged)] : [];
      const reasons = heard.flatMap((h, k) => murmurLeaks(line.text, h).map((r) => `${k === 0 ? 'at full voice' : 'as shipped'}: ${r}`));
      const ok = stt.transcribe !== null && reasons.length === 0;
      const report = `${seconds(staged).toFixed(2)}s ${loudnessOf(staged).toFixed(1)} LUFS; heard at full voice "${heard[0] ?? '?'}", as shipped "${heard[1] ?? '?'}"`;
      console.log(`  ${ok ? '✓' : '✗'} ${line.id}  ${report}${stt.transcribe ? '' : '  UNCHECKED'}`);
      if (reasons.length > 0) leaked.push(`  - ${line.id}: ${reasons.join('; ')}`);
      const out = join(outDir, `${line.id}.mp3`);
      if (audition) copyFileSync(staged, out);
      else if (ok) {
        renameSync(staged, out);
        rmSync(loud, { force: true });
        writeFileSync(CHAPTER, setLineAudio(readFileSync(CHAPTER, 'utf8'), line.id, `assets/vo/${line.id}.mp3`));
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  console.log(`\n[murmur] ${baked} baked, ${leaked.length} could be understood${audition ? ` -> ${outDir}` : ''}`);
  if (leaked.length > 0) console.log(`[murmur] ${audition ? 'would not ship' : `not shipped (left in ${STAGING})`}:\n${leaked.join('\n')}`);
  if (notRecorded.length > 0) console.log(`[murmur] takes not recorded:\n${notRecorded.join('\n')}`);
  if (missing.length > 0) console.log(`[murmur] no plain take in ${TAKES} (record with --record): ${missing.join(' ')}`);
  if (leaked.length > 0 || notRecorded.length > 0 || baked === 0 || (!audition && missing.length > 0)) process.exitCode = 1;
}

main().catch((err) => {
  console.error('[murmur] error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
