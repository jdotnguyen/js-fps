/**
 * ElevenLabs Sound Effects generator + ffmpeg timing/loudness fitter for supply pickups (add-pickup-sounds D2, D3).
 *
 * Generates the pistol-round, shotgun-shell and medkit pickup takes into `public/assets/audio/pickups/`, and the
 * flashlight on and off clicks (ep01-playthrough-audit D19) into `public/assets/audio/player/`, made mono,
 * with leading silence trimmed so the sound lands on the pickup, and levelled to one loudness through a peak limiter:
 * the takes are mostly a sharp hit, too quiet in play when only peak-normalized.
 *
 * Usage:
 *   npm run pickups:generate -- --list
 *   npm run pickups:generate -- --all
 *   npm run pickups:generate -- --id shells2 --force
 *   npm run pickups:generate -- --relevel            (re-level the existing files, keeping the takes)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const PICKUPS_DIR = join(ROOT, 'public/assets/audio/pickups');
const PLAYER_DIR = join(ROOT, 'public/assets/audio/player');
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';
/** The loudest 50 ms of every clip, which is how loud a sound this short is heard. */
const TARGET_RMS_DB = -12;
/** Limiter ceiling; MP3 encoding overshoots it by up to about 1 dB. */
const CEILING_DB = -1.5;
/** The shortest clip the API makes. */
const DURATION = 0.5;
const FADE_OUT = 0.03;
const RATE = 44100;

export interface PickupAudioSpec {
  id: string;
  file: string;
  promptInfluence: number;
  prompt: string;
  /** Where the file is written; the pickups folder when absent. */
  outDir?: string;
}

function takes(id: string, file: string, count: number, prompt: string, outDir?: string): PickupAudioSpec[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${id}${i + 1}`,
    file: `${file}-${i + 1}.mp3`,
    promptInfluence: 0.65,
    prompt,
    ...(outDir ? { outDir } : {}),
  }));
}

function outPathOf(spec: PickupAudioSpec): string {
  return join(spec.outDir ?? PICKUPS_DIR, spec.file);
}

export const PICKUP_AUDIO_MANIFEST: readonly PickupAudioSpec[] = [
  ...takes(
    'pistolAmmo',
    'pickup-pistol-ammo',
    3,
    'one quick hand grab scooping up a handful of loose brass pistol cartridges, bright tight metallic jingle of rounds gathered into a fist, single short close-up foley action, dry, no music, no voice, no electronic chime',
  ),
  ...takes(
    'shells',
    'pickup-shells',
    3,
    'one quick hand grab scooping up a handful of plastic shotgun shells, chunky hollow plastic hulls clacking dully against each other as they are gathered into a fist, single short close-up foley action, dry, no music, no voice, no electronic chime',
  ),
  ...takes(
    'medkit',
    'pickup-medkit',
    2,
    'one quick hand grab of a soft padded nylon first aid pouch, brisk fabric rustle and a soft muffled pat of the case into the palm, single short close-up foley action, dry, no music, no voice, no electronic chime',
  ),
  ...takes(
    'flashlightOn',
    'flashlight-on',
    2,
    'one single crisp firm click of a tactile rubberised push-button switch on a heavy flashlight being pressed on, a short sharp snap in the hand, close-mic, dry, no reverb, no double click, no beep, no music, no voice',
    PLAYER_DIR,
  ),
  ...takes(
    'flashlightOff',
    'flashlight-off',
    2,
    'one single soft low muted click of a tactile rubberised push-button switch on a heavy flashlight being pressed off, a short dull dampened thunk in the hand, close-mic, dry, no reverb, no double click, no beep, no music, no voice',
    PLAYER_DIR,
  ),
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
  return { peak: 20 * Math.log10(peak), rms: 10 * Math.log10(loudest / window) };
}

function probeAudio(filePath: string): string {
  const kb = `${(statSync(filePath).size / 1024).toFixed(1)}KB`;
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration:stream=channels', '-of', 'json', filePath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const info = JSON.parse(out) as { format?: { duration?: string }; streams?: Array<{ channels?: number }> };
    const dur = info.format?.duration ? `${Number(info.format.duration).toFixed(2)}s` : '?s';
    const ch = info.streams?.[0]?.channels;
    return `${dur} ${ch === 1 ? 'mono' : `${ch ?? '?'}ch`} ${kb}`;
  } catch {
    return kb;
  }
}

/**
 * Mono, lead-in trimmed and the cut tail faded, then gain into the limiter until the clip reaches the target loudness.
 * Limiting takes back some of each gain step, so the gain is corrected until it settles. Safe to run on its own output.
 */
function polishClip(inPath: string, outPath: string): void {
  const trimmed = `${outPath}.trim.wav`;
  const filters = ['silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB', 'areverse', `afade=t=in:d=${FADE_OUT}`, 'areverse'];
  // Normalized first, so the trim threshold means the same for a quiet download as for a loud one.
  const mono = `${outPath}.mono.wav`;
  ffmpeg(['-i', inPath, '-ac', '1', '-ar', String(RATE), '-c:a', 'pcm_f32le', mono]);
  ffmpeg(['-i', mono, '-af', [`volume=${(-measure(mono).peak).toFixed(2)}dB`, ...filters].join(','), '-c:a', 'pcm_f32le', trimmed]);
  rmSync(mono);
  const limiter = `alimiter=limit=${(10 ** (CEILING_DB / 20)).toFixed(4)}:attack=1:release=40:level=false:latency=true`;
  let gain = TARGET_RMS_DB - measure(trimmed).rms;
  for (let pass = 0; pass < 6; pass++) {
    ffmpeg(['-i', trimmed, '-af', `volume=${gain.toFixed(2)}dB,${limiter}`, '-c:a', 'libmp3lame', '-b:a', '128k', outPath]);
    const short = TARGET_RMS_DB - measure(outPath).rms;
    if (Math.abs(short) <= 0.3) break;
    gain += short;
  }
  rmSync(trimmed);
}

async function generateOne(spec: PickupAudioSpec, apiKey: string, force: boolean): Promise<'generated' | 'skipped'> {
  const outPath = outPathOf(spec);
  if (existsSync(outPath) && !force) {
    console.log(`[skip] ${spec.id.padEnd(12)} -> ${spec.file} (${probeAudio(outPath)})`);
    return 'skipped';
  }
  mkdirSync(dirname(outPath), { recursive: true });
  const res = await fetch(`${API_URL}?output_format=${encodeURIComponent(OUTPUT_FORMAT)}`, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify({
      text: spec.prompt,
      model_id: MODEL_ID,
      duration_seconds: DURATION,
      prompt_influence: spec.promptInfluence,
      loop: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} generating "${spec.id}": ${await res.text()}`);
  }
  const rawPath = `${outPath}.raw.mp3`;
  writeFileSync(rawPath, Buffer.from(await res.arrayBuffer()));
  polishClip(rawPath, outPath);
  rmSync(rawPath);
  const level = measure(outPath);
  const cost = res.headers.get('character-cost') ?? res.headers.get('x-character-count');
  console.log(`[ok]   ${spec.id.padEnd(12)} -> ${spec.file} (${probeAudio(outPath)}, rms50=${level.rms.toFixed(1)}dB peak=${level.peak.toFixed(1)}dB${cost ? `, cost=${cost}` : ''})`);
  return 'generated';
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const listOnly = args.includes('--list');
  if (args.includes('--relevel')) {
    for (const s of PICKUP_AUDIO_MANIFEST) {
      const path = outPathOf(s);
      const source = `${path}.source.mp3`;
      renameSync(path, source);
      polishClip(source, path);
      rmSync(source);
      const level = measure(path);
      console.log(`[ok]   ${s.id.padEnd(12)} -> ${s.file} (${probeAudio(path)}, rms50=${level.rms.toFixed(1)}dB peak=${level.peak.toFixed(1)}dB)`);
    }
    return;
  }
  const force = args.includes('--force');
  const all = args.includes('--all');
  const ids: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--id' && args[i + 1]) ids.push(args[++i]!);
  }
  if (listOnly || (!all && ids.length === 0)) {
    console.log(`Pickup audio manifest (${PICKUP_AUDIO_MANIFEST.length} assets -> public/assets/audio/pickups/ and player/):\n`);
    for (const s of PICKUP_AUDIO_MANIFEST) {
      const exists = existsSync(outPathOf(s)) ? 'YES' : '---';
      console.log(`  [${exists}] ${s.id.padEnd(12)} ${s.file}`);
    }
    return;
  }
  const targets = all
    ? [...PICKUP_AUDIO_MANIFEST]
    : ids.map((id) => {
        const found = PICKUP_AUDIO_MANIFEST.find((s) => s.id === id);
        if (!found) throw new Error(`Unknown pickup audio id "${id}".`);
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
