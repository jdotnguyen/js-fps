/**
 * Bakes Topside's masked voice (openspec post-credits-two-weeks-before D8): reads the plain takes in
 * `scripts/vo-plain/` (voCast.ts `takeDir`), pitches and masks them, writes the shipped clips to `public/assets/vo/`
 * and points each line, in whichever episode's dialogue file it is (Episode 1's Topside call, Episode 5's cold open), at its clip. A clip ships only if it still says its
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
import { fileURLToPath } from 'node:url';
import { clipDir } from './lib/voCast.ts';
import { compareWords } from './lib/voCompare.ts';
import { describeHeld } from './lib/voGate.ts';
import { readLines } from './lib/voLines.ts';
import { chapterFiles } from '../src/data/contentFolders.ts';
import { setLineAudio } from './lib/voManifest.ts';
import { sttSetup } from './lib/voStt.ts';
import { maskGraph, PITCH } from './lib/topsideMask.ts';

const ROOT = resolve(import.meta.dirname, '..');
const SHIPPED = join(ROOT, 'public/assets/vo');
const STAGING = join(ROOT, 'previews/vo-staging/topside-bake');

/** The dialogue file each line is in, so a line in any episode is wired in its own file (episode-radio-intros D6). */
function chapterOf(): Map<string, string> {
  const byLine = new Map<string, string>();
  for (const f of chapterFiles()) {
    const path = fileURLToPath(f.url);
    for (const l of (JSON.parse(readFileSync(path, 'utf8')) as { lines: Array<{ id: string }> }).lines) byLine.set(l.id, path);
  }
  return byLine;
}

function bake(take: string, out: string, pitch: number): void {
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', take], { encoding: 'utf8' }).trim());
  const fadeOut = Math.max(0, seconds - 0.035).toFixed(4);
  const graph = maskGraph(pitch, `highpass=f=75,afade=t=in:st=0:d=0.012,afade=t=out:st=${fadeOut}:d=0.035,loudnorm=I=-16:TP=-1.5:LRA=11`);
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
const chapters = chapterOf();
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
    const chapter = chapters.get(line.id)!;
    writeFileSync(chapter, setLineAudio(readFileSync(chapter, 'utf8'), line.id, `assets/vo/${line.id}.mp3`));
  }
  console.log(`  ${reasons.length > 0 ? '✗' : '✓'} ${line.id}${heard === undefined ? '  UNCHECKED' : ''}`);
}

console.log(`\n[topside] pitch ${pitch}: ${baked} baked, ${held.length} failed the word check${audition ? ` -> ${outDir}` : ''}`);
if (held.length > 0) console.log(`[topside] ${audition ? 'failed' : `not shipped (left in ${STAGING})`}:\n${held.join('\n')}`);
if (missing.length > 0 && (!audition || only)) console.log(`[topside] no take in ${takeDir}: ${missing.join(' ')}`);
if (held.length > 0 || baked === 0 || (!audition && missing.length > 0)) process.exitCode = 1;
