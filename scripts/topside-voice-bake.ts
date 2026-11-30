/**
 * Bakes Topside's masked voice (openspec post-credits-two-weeks-before D8): reads the plain takes in
 * `scripts/vo-plain/` (voCast.ts `takeDir`), pitches and masks them, writes the shipped clips to `public/assets/vo/`
 * and points their lines in `src/data/episodes/ep01/dialogue/topside_call.json` at them. A clip ships only if it still says its
 * line after processing (scripts/lib/voCompare.ts); without the speech model nothing ships. Rerun after any retake.
 *
 *   node --experimental-strip-types scripts/topside-voice-bake.ts
 *   node --experimental-strip-types scripts/topside-voice-bake.ts --only topside_call_topside_03,topside_call_topside_05
 *   node --experimental-strip-types scripts/topside-voice-bake.ts --pitch 0.65 --in <takes dir> --out <preview dir>
 *
 * With `--out` it is an audition: every clip is written there, passing or not, and nothing shipped changes.
 *
 * The chain (also in docs/voice-casting-standard.md §5): pitch down with the formants kept, then the mask (a hollow
 * lacquer peak, one early reflection inside it, a lowpass), mixed with a quarter of the pitched, unmasked voice so
 * the words stay clear, then the project's VO tail.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { clipDir } from './lib/voCast.ts';
import { compareWords } from './lib/voCompare.ts';
import { describeHeld } from './lib/voGate.ts';
import { readLines } from './lib/voLines.ts';
import { setLineAudio } from './lib/voManifest.ts';
import { sttSetup } from './lib/voStt.ts';

const ROOT = resolve(import.meta.dirname, '..');
const SHIPPED = join(ROOT, 'public/assets/vo');
const STAGING = join(ROOT, 'previews/vo-staging/topside-bake');
const CHAPTER = join(ROOT, 'src/data/episodes/ep01/dialogue/topside_call.json');

/** Pitch factor: 0.85 is about three semitones down; 0.5 would be an octave. */
const PITCH = 0.85;
const MASK = 'equalizer=f=700:t=q:w=1.2:g=6,aecho=0.8:0.6:4:0.35,lowpass=f=4000';
/** Masked and unmasked shares of the mix. */
const WEIGHTS = '0.75 0.25';

function bake(take: string, out: string, pitch: number): void {
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', take], { encoding: 'utf8' }).trim());
  const fadeOut = Math.max(0, seconds - 0.035).toFixed(4);
  const graph = [
    `[0:a]rubberband=pitch=${pitch}:formant=preserved,asplit=2[plain][in]`,
    `[in]${MASK}[masked]`,
    `[masked][plain]amix=inputs=2:weights='${WEIGHTS}':normalize=0,` +
      `highpass=f=75,afade=t=in:st=0:d=0.012,afade=t=out:st=${fadeOut}:d=0.035,loudnorm=I=-16:TP=-1.5:LRA=11[out]`,
  ].join(';');
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', take, '-filter_complex', graph, '-map', '[out]', '-ac', '1', '-ar', '24000', '-b:a', '64k', out], { stdio: 'inherit' });
}

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const pitch = Number(flag('--pitch') ?? PITCH);
if (!(pitch >= 0.5 && pitch <= 1)) throw new Error(`[topside] --pitch must be between 0.5 and 1, not "${flag('--pitch')}"`);
const takeDir = resolve(ROOT, flag('--in') ?? clipDir('topside'));
const outArg = flag('--out');
const outDir = outArg === undefined ? SHIPPED : resolve(ROOT, outArg);
const audition = outDir !== SHIPPED;
const only = flag('--only')?.split(',').filter(Boolean);

const lines = [...readLines().values()].filter((l) => l.speaker === 'topside');
const unknown = only?.filter((id) => !lines.some((l) => l.id === id)) ?? [];
if (unknown.length > 0) throw new Error(`[topside] not a Topside line: ${unknown.join(', ')}`);

const stt = sttSetup();
if (!stt.transcribe && !audition) {
  console.error(`[topside] nothing baked, a clip cannot ship unchecked: ${stt.reason}`);
  process.exit(2);
}

mkdirSync(STAGING, { recursive: true });
mkdirSync(outDir, { recursive: true });
const held: string[] = [];
const missing: string[] = [];
let baked = 0;
for (const line of lines.filter((l) => !only || only.includes(l.id))) {
  const take = join(takeDir, `${line.id}.mp3`);
  if (!existsSync(take)) {
    missing.push(line.id);
    continue;
  }
  const staged = join(STAGING, `${line.id}.mp3`);
  bake(take, staged, pitch);
  baked++;
  const heard = stt.transcribe?.(staged);
  const reasons = heard === undefined ? [] : compareWords({ text: line.text, heard });
  if (reasons.length > 0) held.push(describeHeld(line.id, line.text, heard ?? '', reasons));
  const out = join(outDir, `${line.id}.mp3`);
  if (audition) copyFileSync(staged, out);
  else if (reasons.length === 0) {
    renameSync(staged, out);
    writeFileSync(CHAPTER, setLineAudio(readFileSync(CHAPTER, 'utf8'), line.id, `assets/vo/${line.id}.mp3`));
  }
  console.log(`  ${reasons.length > 0 ? '✗' : '✓'} ${line.id}${heard === undefined ? '  UNCHECKED' : ''}`);
}

console.log(`\n[topside] pitch ${pitch}: ${baked} baked, ${held.length} failed the word check${audition ? ` -> ${outDir}` : ''}`);
if (held.length > 0) console.log(`[topside] ${audition ? 'failed' : `not shipped (left in ${STAGING})`}:\n${held.join('\n')}`);
if (missing.length > 0 && (!audition || only)) console.log(`[topside] no take in ${takeDir}: ${missing.join(' ')}`);
if (held.length > 0 || baked === 0 || (!audition && missing.length > 0)) process.exitCode = 1;
