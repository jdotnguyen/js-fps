/**
 * ElevenLabs Sound Effects generator for Episode 2's 3D TAG Bio-Synthesizer BS-03 (`public/assets/audio/chem/`),
 * following the `threejs-audio-generator` skill (`threejs_audio_asset.py` contract & `references/audio-workflows.md`):
 * - Uses `eleven_text_to_sound_v2` at `mp3_44100_128`
 * - Preserves ElevenLabs' natural stereo studio dynamics and decay tails (no destructive brickwall limiting or mid-tail chopping)
 * - Volume-balanced at runtime through Web Audio gain groups (`sfx`, `ui`, `ambience`)
 *
 * Usage:
 *   npm run chem:generate -- --list
 *   npm run chem:generate -- --all --force
 *   npm run chem:generate -- --id pour1 --force
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public/assets/audio/chem');
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';

export interface ChemAudioSpec {
  id: string;
  file: string;
  duration: number;
  loop: boolean;
  promptInfluence: number;
  prompt: string;
}

export const CHEM_AUDIO_MANIFEST: readonly ChemAudioSpec[] = [
  {
    id: 'hover',
    file: 'chem-hover.mp3',
    duration: 0.5,
    loop: false,
    promptInfluence: 0.72,
    prompt:
      'tiny soft UI hover tick for sci-fi laboratory game, delicate tactile micro-switch touch, crisp clean transient, ultra-short tail, quiet and unobtrusive, no music, no voice, no harsh beep',
  },
  {
    id: 'pour1',
    file: 'chem-pour-1.mp3',
    duration: 1.1,
    loop: false,
    promptInfluence: 0.62,
    prompt:
      'short liquid pouring sound for sci-fi laboratory puzzle game, clear fluid pouring smoothly into a glass beaker with rising resonant pitch and gentle settling splashes, crisp transient, clean natural 0.3s tail, realistic studio foley, no music, no voice',
  },
  {
    id: 'pour2',
    file: 'chem-pour-2.mp3',
    duration: 1.1,
    loop: false,
    promptInfluence: 0.62,
    prompt:
      'short chemistry liquid transfer sound for sci-fi laboratory game, smooth stream of water pouring cleanly into a glass graduated cylinder with delicate glass resonance and light bubbles, clear transient, natural 0.3s tail, realistic close-up foley, no music, no voice',
  },
  {
    id: 'reset',
    file: 'chem-reset.mp3',
    duration: 1.0,
    loop: false,
    promptInfluence: 0.62,
    prompt:
      'short mechanical apparatus reset sound for sci-fi laboratory game, crisp metallic toggle switch latch followed by a brief soft liquid slosh settling inside glass cylinders, clear transient, clean 0.3s tail, realistic foley, no music, no voice',
  },
  {
    id: 'equalized',
    file: 'chem-equalized.mp3',
    duration: 1.1,
    loop: false,
    promptInfluence: 0.65,
    prompt:
      'short calibration lock confirmation sound for sci-fi laboratory game, crisp mechanical relay latch paired with a clean warm two-note electronic instrument chime, clear transient, smooth 0.4s tail, readable under gameplay mix, no music, no voice',
  },
  {
    id: 'synthesize',
    file: 'chem-synthesize.mp3',
    duration: 2.2,
    loop: false,
    promptInfluence: 0.58,
    prompt:
      'chemical synthesis mixing sound for sci-fi laboratory game, smooth liquid draining into a glass flask followed by lively effervescent chemical fizzing, fine rising bubbles and a gentle warm magnetic stirrer hum, clear transient, natural 0.4s tail, realistic studio foley, no music, no voice',
  },
  {
    id: 'complete',
    file: 'chem-complete.mp3',
    duration: 1.8,
    loop: false,
    promptInfluence: 0.65,
    prompt:
      'synthesis complete reward cue for sci-fi laboratory game, gentle subtle steam puff followed by a warm crystalline scientific instrument ready chord, bright polished transient, smooth resonant 0.7s tail, pleasant and clinical, no music, no voice',
  },
  {
    id: 'ambience',
    file: 'chem-ambience.mp3',
    duration: 12.0,
    loop: true,
    promptInfluence: 0.45,
    prompt:
      'looping deep-sea research laboratory ambience for sci-fi thriller game, soft steady room ventilation hum, gentle cleanroom air filtration, faint warm glass incubator hum with very subtle distant bubbles, calm atmospheric room tone, no melody, no voice, seamless loop',
  },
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

async function generateOne(spec: ChemAudioSpec, apiKey: string, force: boolean): Promise<'generated' | 'skipped'> {
  const outPath = join(OUT_DIR, spec.file);
  if (existsSync(outPath) && !force) {
    const kb = (statSync(outPath).size / 1024).toFixed(1);
    console.log(`[skip] ${spec.id.padEnd(12)} -> ${spec.file} (${kb}KB)`);
    return 'skipped';
  }
  mkdirSync(OUT_DIR, { recursive: true });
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
      duration_seconds: spec.duration,
      prompt_influence: spec.promptInfluence,
      loop: spec.loop,
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} generating "${spec.id}": ${await res.text()}`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  writeFileSync(outPath, bytes);
  const kb = (bytes.length / 1024).toFixed(1);
  const cost = res.headers.get('character-cost') ?? res.headers.get('x-character-count');
  console.log(
    `[ok]   ${spec.id.padEnd(12)} -> ${spec.file} (${spec.duration.toFixed(1)}s${spec.loop ? ' loop' : ''} ${kb}KB${cost ? `, cost=${cost}` : ''})`,
  );
  return 'generated';
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const listOnly = args.includes('--list');
  const force = args.includes('--force');
  const all = args.includes('--all');
  const ids: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--id' && args[i + 1]) ids.push(args[++i]!);
  }
  if (listOnly || (!all && ids.length === 0)) {
    console.log(`Chemical synthesizer audio manifest (${CHEM_AUDIO_MANIFEST.length} assets -> public/assets/audio/chem/):\n`);
    for (const s of CHEM_AUDIO_MANIFEST) {
      const exists = existsSync(join(OUT_DIR, s.file)) ? 'YES' : '---';
      console.log(`  [${exists}] ${s.id.padEnd(12)} ${s.file} (${s.duration}s${s.loop ? ' loop' : ''})`);
    }
    return;
  }
  const targets = all
    ? [...CHEM_AUDIO_MANIFEST]
    : ids.map((id) => {
        const found = CHEM_AUDIO_MANIFEST.find((s) => s.id === id);
        if (!found) throw new Error(`Unknown chem audio id "${id}".`);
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
