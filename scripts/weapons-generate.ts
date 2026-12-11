/**
 * Builds the rifle's sounds (openspec change ep04-scar-rifle, design D8) into `public/assets/audio/weapons/`: its shot, in
 * variants that overlap at 10 a second, and its reload (magazine out, magazine in, charging handle). No CC0 or CC BY
 * recording of a 5.56 rifle was at hand in `../audio-src/`, so these are ElevenLabs Sound Effects generations; a recording
 * can replace any of them under the same file name. Each is made mono, its leading silence trimmed, its length capped with a
 * short fade and its peak normalized (the casing script's `polish`); loudness is set at play time.
 *
 * Usage:
 *   npm run weapons:generate -- --list
 *   npm run weapons:generate -- --all            (generates whatever is missing)
 *   npm run weapons:generate -- --id rifle-shot-2 --force
 */
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { polish } from './casings-generate.ts';

const ROOT = resolve(import.meta.dirname, '..');
export const WEAPON_OUT_DIR = 'public/assets/audio/weapons';
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';

export interface WeaponSoundSpec {
  id: string;
  file: string;
  prompt: string;
  /** Seconds asked of the generator. */
  duration: number;
  /** Longest kept length (s) after the leading-silence trim. */
  maxSeconds: number;
}

const FOLEY = 'close-mic foley recording, dry, no gunshot, no music, no voice';
const SHOT = 'a single 5.56mm assault rifle gunshot fired indoors in a steel corridor, a sharp supersonic crack and a punchy mechanical report, one shot only, short tail, no echo, no music, no voice';

export const WEAPON_SOUNDS: readonly WeaponSoundSpec[] = [
  ...[1, 2, 3, 4].map((n) => ({ id: `rifle-shot-${n}`, file: `rifle-shot-${n}.mp3`, prompt: SHOT, duration: 1.0, maxSeconds: 0.6 })),
  { id: 'rifle-mag-out', file: 'rifle-mag-out.mp3', prompt: `the magazine release of an assault rifle clicked and a steel 30-round magazine sliding out of the magazine well, ${FOLEY}`, duration: 0.8, maxSeconds: 0.7 },
  { id: 'rifle-mag-in', file: 'rifle-mag-in.mp3', prompt: `a loaded steel rifle magazine pushed up into an assault rifle and seated with one solid metallic click, ${FOLEY}`, duration: 0.8, maxSeconds: 0.6 },
  { id: 'rifle-charge', file: 'rifle-charge.mp3', prompt: `an assault rifle charging handle pulled back and let go, the bolt slamming forward with a sharp metallic clack, ${FOLEY}`, duration: 0.9, maxSeconds: 0.8 },
];

function loadApiKey(): string {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    const match = readFileSync(envPath, 'utf8').match(/^ELEVENLABS_API_KEY=(.+)$/m);
    if (match?.[1]) return match[1].trim().replace(/^["']|["']$/g, '');
  }
  throw new Error('ELEVENLABS_API_KEY not found in environment or .env');
}

async function build(spec: WeaponSoundSpec, force: boolean, key: () => string): Promise<'built' | 'skipped'> {
  const out = join(ROOT, WEAPON_OUT_DIR, spec.file);
  if (existsSync(out) && !force) return 'skipped';
  mkdirSync(join(ROOT, WEAPON_OUT_DIR), { recursive: true });
  const res = await fetch(`${API_URL}?output_format=${OUTPUT_FORMAT}`, {
    method: 'POST',
    headers: { 'xi-api-key': key(), 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: spec.prompt, model_id: MODEL_ID, duration_seconds: spec.duration, prompt_influence: 0.7, loop: false }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} generating "${spec.id}": ${await res.text()}`);
  const tmp = `${out}.gen.mp3`;
  writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  const stats = polish(tmp, out, spec.maxSeconds);
  unlinkSync(tmp);
  console.log(`[gen]  ${spec.id.padEnd(16)} -> ${spec.file} (${stats})`);
  return 'built';
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const force = args.includes('--force');
  const ids = args.flatMap((a, i) => (args[i - 1] === '--id' ? [a] : []));
  if (args.includes('--list') || (!all && ids.length === 0)) {
    console.log(`Weapon sounds (${WEAPON_SOUNDS.length} clips -> ${WEAPON_OUT_DIR}/):\n`);
    for (const s of WEAPON_SOUNDS) console.log(`  [${existsSync(join(ROOT, WEAPON_OUT_DIR, s.file)) ? 'YES' : '---'}] ${s.id.padEnd(16)} ${s.file}`);
    return;
  }
  const targets = all ? [...WEAPON_SOUNDS] : ids.map((id) => {
    const s = WEAPON_SOUNDS.find((m) => m.id === id);
    if (!s) throw new Error(`Unknown weapon sound id "${id}".`);
    return s;
  });
  let apiKey: string | null = null;
  const key = (): string => (apiKey ??= loadApiKey());
  let built = 0;
  let skipped = 0;
  for (const s of targets) ((await build(s, force, key)) === 'built' ? built++ : skipped++);
  console.log(`\nDone: ${built} built, ${skipped} skipped.`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
