/**
 * ElevenLabs Sound Effects generator + ffmpeg fitter for the examine-object foley (examine-objects D12): the sounds of
 * the player working a small object held close to his face, into `public/assets/audio/examine/`. Each take is made
 * mono, its lead-in silence trimmed, cut to the length its sound needs (a ratchet tick is a few hundredths of a second),
 * faded out and levelled to its own quiet loudness through a peak limiter: close, dry and intimate, never UI beeps.
 *
 * Usage:
 *   npm run examine:generate -- --list
 *   npm run examine:generate -- --all
 *   npm run examine:generate -- --id tick2 --force
 *   npm run examine:generate -- --relevel            (re-cut and re-level the existing files)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public/assets/audio/examine');
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';
/** Limiter ceiling; MP3 encoding overshoots it by up to about 1 dB. */
const CEILING_DB = -1.5;
/** The shortest clip the API makes. */
const API_DURATION = 0.5;
const RATE = 44100;

export interface ExamineAudioSpec {
  id: string;
  file: string;
  promptInfluence: number;
  prompt: string;
  /** Seconds kept after the lead-in trim; the rest is cut. */
  keep: number;
  /** Fade-out at the cut, seconds. */
  fade: number;
  /** Loudest-50-ms RMS to level to, dBFS. */
  rms: number;
  /** Seconds the API generates (0.5 minimum); longer for the slow sounds. */
  duration?: number;
}

const STYLE = 'close-mic, dry, no reverb, intimate quiet foley, no music, no voice, no beep';

function takes(id: string, file: string, count: number, keep: number, fade: number, rms: number, prompt: string, duration?: number): ExamineAudioSpec[] {
  return Array.from({ length: count }, (_, i) => ({
    id: count === 1 ? id : `${id}${i + 1}`,
    file: count === 1 ? `${file}.mp3` : `${file}-${i + 1}.mp3`,
    promptInfluence: 0.7,
    prompt: `${prompt}, ${STYLE}`,
    keep,
    fade,
    rms,
    ...(duration ? { duration } : {}),
  }));
}

export const EXAMINE_AUDIO_MANIFEST: readonly ExamineAudioSpec[] = [
  ...takes('raise', 'examine-raise', 1, 0.5, 0.15, -22, 'a hand lifting a small object up close, soft brief cloth and jacket sleeve rustle with a faint fingertip grip, single gentle movement', 0.8),
  ...takes('lower', 'examine-lower', 1, 0.45, 0.15, -23, 'a hand lowering a small object away, soft brief cloth and jacket sleeve rustle, single gentle movement, ends softly', 0.8),
  ...takes('press', 'examine-press', 1, 0.14, 0.04, -17, 'one single small crisp click of a tiny plastic and metal press-stud being pressed by a fingertip, short sharp snap'),
  ...takes('latch', 'examine-latch', 1, 0.2, 0.05, -16, 'one single firm small mechanical latch clicking shut, solid short metallic lock-in click, tight'),
  ...takes('tick', 'examine-tick', 3, 0.06, 0.02, -19, 'one single tiny fine ratchet detent tick of a brass combination dial turning one notch, extremely short dry click, no ring'),
  ...takes('slide', 'examine-slide', 1, 0.6, 0.12, -19, 'a small steel rod sliding out of a metal tube, short smooth metal-on-metal scrape with a faint slight friction, single stroke', 0.8),
  ...takes('hinge', 'examine-hinge', 1, 0.25, 0.08, -17, 'a small plastic lid popping open on a tiny spring hinge, one quick light spring pop with a slight twang'),
  ...takes('take', 'examine-take', 1, 0.5, 0.15, -16, 'a small metal key coming free from a catch, a satisfying brief metallic release click followed by a faint little jingle of metal settling in a hand', 0.8),
  ...takes('clunk', 'examine-clunk', 1, 0.2, 0.06, -20, 'a dull blocked thunk of a stuck metal mechanism that will not move, short muffled low knock, no ring'),
];

function loadApiKey(): string {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    const raw = readFileSync(envPath, 'utf8');
    const match = raw.match(/^ELEVENLABS_API_KEY=(.+)$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('ELEVENLABS_API_KEY not found in environment or .env');
}

function ffmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
}

/** Sample peak and loudest 50 ms RMS, in dBFS. */
function measure(filePath: string): { peak: number; rms: number } {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', filePath, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], {
    maxBuffer: 1 << 26,
  });
  const window = RATE / 20;
  const samples = Array.from({ length: raw.length / 4 }, (_, i) => raw.readFloatLE(i * 4));
  let peak = 0;
  let sum = 0;
  let loudest = 0;
  samples.forEach((s, i) => {
    peak = Math.max(peak, Math.abs(s));
    sum += s * s - (i >= window ? samples[i - window]! ** 2 : 0);
    loudest = Math.max(loudest, sum);
  });
  if (peak === 0) throw new Error(`Silent clip: ${filePath}`);
  // A clip shorter than the window is averaged over the window, so short ticks read lower than they are heard.
  return { peak: 20 * Math.log10(peak), rms: 10 * Math.log10(loudest / Math.min(window, samples.length)) };
}

function probeAudio(filePath: string): string {
  const kb = `${(statSync(filePath).size / 1024).toFixed(1)}KB`;
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=channels', '-of', 'json', filePath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const info = JSON.parse(out) as { format?: { duration?: string }; streams?: Array<{ channels?: number }> };
    const dur = info.format?.duration ? `${Number(info.format.duration).toFixed(2)}s` : '?s';
    const ch = info.streams?.[0]?.channels;
    return `${dur} ${ch === 1 ? 'mono' : `${ch ?? '?'}ch`} ${kb}`;
  } catch {
    return kb;
  }
}

/** Mono, lead-in trimmed, cut to `keep` and faded, then gain into the limiter until the clip reaches its loudness. */
function polishClip(spec: ExamineAudioSpec, inPath: string, outPath: string): void {
  const mono = `${outPath}.mono.wav`;
  const trimmed = `${outPath}.trim.wav`;
  ffmpeg(['-i', inPath, '-ac', '1', '-ar', String(RATE), '-c:a', 'pcm_f32le', mono]);
  const filters = [
    `volume=${(-measure(mono).peak).toFixed(2)}dB`,
    'silenceremove=start_periods=1:start_duration=0:start_threshold=-35dB',
    `atrim=end=${spec.keep}`,
    `afade=t=out:st=${Math.max(0, spec.keep - spec.fade).toFixed(3)}:d=${spec.fade}`,
  ];
  ffmpeg(['-i', mono, '-af', filters.join(','), '-c:a', 'pcm_f32le', trimmed]);
  rmSync(mono);
  const limiter = `alimiter=limit=${(10 ** (CEILING_DB / 20)).toFixed(4)}:attack=1:release=40:level=false:latency=true`;
  let gain = spec.rms - measure(trimmed).rms;
  for (let pass = 0; pass < 6; pass++) {
    ffmpeg(['-i', trimmed, '-af', `volume=${gain.toFixed(2)}dB,${limiter}`, '-c:a', 'libmp3lame', '-b:a', '128k', outPath]);
    const short = spec.rms - measure(outPath).rms;
    if (Math.abs(short) <= 0.3) break;
    gain += short;
  }
  rmSync(trimmed);
}

async function generateOne(spec: ExamineAudioSpec, apiKey: string, force: boolean): Promise<'generated' | 'skipped'> {
  const outPath = join(OUT_DIR, spec.file);
  if (existsSync(outPath) && !force) {
    console.log(`[skip] ${spec.id.padEnd(8)} -> ${spec.file} (${probeAudio(outPath)})`);
    return 'skipped';
  }
  mkdirSync(dirname(outPath), { recursive: true });
  const res = await fetch(`${API_URL}?output_format=${encodeURIComponent(OUTPUT_FORMAT)}`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: spec.prompt,
      model_id: MODEL_ID,
      duration_seconds: spec.duration ?? API_DURATION,
      prompt_influence: spec.promptInfluence,
      loop: false,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} generating "${spec.id}": ${await res.text()}`);
  const rawPath = `${outPath}.raw.mp3`;
  writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
  polishClip(spec, rawPath, outPath);
  rmSync(rawPath);
  const level = measure(outPath);
  console.log(`[ok]   ${spec.id.padEnd(8)} -> ${spec.file} (${probeAudio(outPath)}, rms50=${level.rms.toFixed(1)}dB peak=${level.peak.toFixed(1)}dB)`);
  return 'generated';
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--relevel')) {
    for (const s of EXAMINE_AUDIO_MANIFEST) {
      const path = join(OUT_DIR, s.file);
      const source = `${path}.source.mp3`;
      renameSync(path, source);
      polishClip(s, source, path);
      rmSync(source);
      console.log(`[ok]   ${s.id.padEnd(8)} -> ${s.file} (${probeAudio(path)})`);
    }
    return;
  }
  const force = args.includes('--force');
  const all = args.includes('--all');
  const ids: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--id' && args[i + 1]) ids.push(args[++i]!);
  }
  if (args.includes('--list') || (!all && ids.length === 0)) {
    console.log(`Examine audio manifest (${EXAMINE_AUDIO_MANIFEST.length} assets -> public/assets/audio/examine/):\n`);
    for (const s of EXAMINE_AUDIO_MANIFEST) {
      console.log(`  [${existsSync(join(OUT_DIR, s.file)) ? 'YES' : '---'}] ${s.id.padEnd(8)} ${s.file}`);
    }
    return;
  }
  const targets = all
    ? [...EXAMINE_AUDIO_MANIFEST]
    : ids.map((id) => {
        const found = EXAMINE_AUDIO_MANIFEST.find((s) => s.id === id);
        if (!found) throw new Error(`Unknown examine audio id "${id}".`);
        return found;
      });
  const apiKey = loadApiKey();
  let generated = 0;
  let skipped = 0;
  for (const spec of targets) {
    if ((await generateOne(spec, apiKey, force)) === 'generated') generated++;
    else skipped++;
  }
  console.log(`\nDone: ${generated} generated, ${skipped} skipped.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
