/**
 * ElevenLabs Sound Effects generator + ffmpeg fitter for creature movement, cover strikes, vocalisations, and body loops
 * (openspec stalker-audio D1).
 *
 * Generates dry, mono 44.1 kHz MP3 clips into `public/assets/audio/creatures/`:
 *   - Timed one-shots (steps, hand slams, cover hits, arm swings) strip leading silence for zero trigger lag, cap length
 *     with a clean tail fade, and normalize peak dB.
 *   - Passive loops (`loop: true`) use ElevenLabs seamless looping and normalize mean loudness to `-22 dB` RMS.
 *
 * Usage:
 *   npm run creatures:generate -- --list
 *   npm run creatures:generate -- --all
 *   npm run creatures:generate -- --id stalker-step-prowl-metal-1 --force
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public/assets/audio/creatures');
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';

export interface CreatureAudioSpec {
  id: string;
  sound: string;
  file: string;
  duration: number;
  promptInfluence: number;
  loop: boolean;
  /** Target peak dB for one-shots, or target mean dB for loops. */
  targetDb: number;
  /** Maximum trimmed duration (s) for one-shots; ignored on loops. */
  maxTrimSeconds?: number;
  /** Trim leading silence so timed hits fire immediately on touchdown/slash. */
  trim?: boolean;
  /** Optional low-shelf sub-bass boost in dB (centered at 85 Hz) for heavy predator weight. */
  bassBoostDb?: number;
  prompt: string;
}

const DRY_STEP =
  'single isolated footstep only, one step not multiple, dry close-mic horror game foley recording, no reverb, no echo, no voice, no speech, no music';
const DRY_HIT =
  'single isolated impact only, one hit not multiple, dry close-mic horror game foley recording, no reverb, no echo, no voice, no speech, no music';
const DRY_VOCAL =
  'single isolated creature sound, dry close-mic horror sound design, no human words, no speech, no music, no room echo';

export const CREATURE_AUDIO_MANIFEST: readonly CreatureAudioSpec[] = [
  // 1. Prowl footsteps on metal deck (plate) — creeping bare pad + delicate claw click
  ...[
    'a stealthy bare fleshy monster foot stepping quietly onto a cold painted steel deck plate, soft damp skin pad followed by a faint sharp keratin claw tick on metal',
    'one slow creeping predatory creature foot planting cautiously on an industrial steel floor plate, muted leathery weight and subtle hard claw click',
    'a stalking barefoot monster taking one quiet measured step on flat metal decking, soft moist heel touch and tiny metallic claw tap',
    'one delicate heavy-toed creature foot pressing onto cold industrial steel flooring, quiet fleshy thump and crisp faint claw contact',
  ].map((detail, i) => ({
    id: `stalker-step-prowl-metal-${i + 1}`,
    sound: 'stalkerStepProwlMetal',
    file: `stalker-step-prowl-metal-${i + 1}.mp3`,
    duration: 0.6,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -7.5,
    maxTrimSeconds: 0.48,
    trim: true,
    prompt: `${detail}, ${DRY_STEP}`,
  })),

  // 2. Bound footsteps on metal deck (plate) — fast slamming sprint impacts
  ...[
    'a fast heavy predatory monster foot slamming hard onto an industrial steel deck plate while sprinting, dense resonant metal thump and sharp claw scrape',
    'one explosive bare monster footfall stomping down at full sprint on a steel warehouse floor, booming low metal impact with wet fleshy slap',
    'a bounding creature hind foot striking cold metal decking hard and fast, punchy metallic plate thud with quick gritty claw push-off',
    'one aggressive sprinting monster foot hitting painted steel deck plate, heavy kinetic slam and brief ringing steel resonance',
  ].map((detail, i) => ({
    id: `stalker-step-bound-metal-${i + 1}`,
    sound: 'stalkerStepBoundMetal',
    file: `stalker-step-bound-metal-${i + 1}.mp3`,
    duration: 0.65,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 0.52,
    trim: true,
    prompt: `${detail}, ${DRY_STEP}`,
  })),

  // 3. Oversized right-hand slam on metal deck / grate (coil brace & tripod bound)
  ...[
    'a massive mutated monster palm and long hard claws slamming flat onto a steel deck floor to brace for a leap, heavy meaty thump with harsh scraping claws on metal',
    'one huge gorilla-like clawed creature hand pounding onto cold industrial steel plate, thick fleshy slap followed by raspy keratin claws gripping metal',
    'an oversized mutated beast fist and talons slapping down hard onto painted steel decking, heavy visceral thud and sharp metallic scratch',
  ].map((detail, i) => ({
    id: `stalker-hand-slam-metal-${i + 1}`,
    sound: 'stalkerHandSlamMetal',
    file: `stalker-hand-slam-metal-${i + 1}.mp3`,
    duration: 0.75,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 0.62,
    trim: true,
    prompt: `${detail}, ${DRY_HIT}`,
  })),

  // 4. Metal grating footsteps (foreshadowing "wtf" moment + grate aisles)
  ...[
    'a bare clawed creature foot stepping onto an industrial steel bar floor grate, hollow metallic rattle of loose grate bars and sharp claw click',
    'one predatory monster foot landing on open metal catwalk grating, crisp clanking bar vibration and damp fleshy contact',
    'a stalking beast foot pressing onto steel drainage grating, distinct hollow metal clatter and brief high-pitched bar buzz',
    'one clawed monster footstep across heavy industrial metal floor grating, resonant metallic ping and rattling grate bars',
  ].map((detail, i) => ({
    id: `stalker-step-grate-${i + 1}`,
    sound: 'stalkerStepGrate',
    file: `stalker-step-grate-${i + 1}.mp3`,
    duration: 0.7,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -5.0,
    maxTrimSeconds: 0.58,
    trim: true,
    prompt: `${detail}, ${DRY_STEP}`,
  })),

  // 5. Prowl footsteps on sealed concrete (post-setpiece corridor stalk)
  ...[
    'a bare fleshy monster foot stepping quietly onto a sealed concrete corridor floor, dull damped skin pad and faint dry grit under hard claws',
    'one slow stalking creature foot planting softly on smooth industrial concrete slab, quiet meaty thump and tiny dry claw tap',
    'a creeping barefoot predator taking one cautious step on dusty concrete floor, muted soft weight and subtle scratch of talon tips',
    'one stealthy monster foot pressing onto cold matte concrete, damp fleshy pad contact with faint gritty friction',
  ].map((detail, i) => ({
    id: `stalker-step-prowl-concrete-${i + 1}`,
    sound: 'stalkerStepProwlConcrete',
    file: `stalker-step-prowl-concrete-${i + 1}.mp3`,
    duration: 0.6,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -7.5,
    maxTrimSeconds: 0.48,
    trim: true,
    prompt: `${detail}, no metallic ring, ${DRY_STEP}`,
  })),

  // 6. Bound footsteps on sealed concrete
  ...[
    'a sprinting heavy bare monster foot slamming hard onto a solid concrete corridor floor, deep dense thud with wet skin slap and gritty claw scuff',
    'one explosive bounding creature foot stomping onto sealed concrete slab, heavy dull kinetic impact and sharp grit kick',
    'a fast predatory monster hind foot striking hard concrete at full speed, punchy low thump and scraping talon push-off',
    'one aggressive bare monster footfall hammering onto industrial concrete floor, thick fleshy stomp and crisp dust grit',
  ].map((detail, i) => ({
    id: `stalker-step-bound-concrete-${i + 1}`,
    sound: 'stalkerStepBoundConcrete',
    file: `stalker-step-bound-concrete-${i + 1}.mp3`,
    duration: 0.65,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 0.52,
    trim: true,
    prompt: `${detail}, no metallic ring, ${DRY_STEP}`,
  })),

  // 7. Oversized right-hand slam on concrete
  ...[
    'a massive mutated monster palm and long claws slapping down hard onto a concrete floor to brace, thick meaty thud and dry gritty claw scrape',
    'one huge heavy clawed creature hand slamming flat onto sealed concrete slab, dense fleshy impact with raspy scratch against concrete',
    'an oversized beast fist and talons planting forcefully onto industrial concrete, dull heavy thump and sharp grit crunch',
  ].map((detail, i) => ({
    id: `stalker-hand-slam-concrete-${i + 1}`,
    sound: 'stalkerHandSlamConcrete',
    file: `stalker-hand-slam-concrete-${i + 1}.mp3`,
    duration: 0.75,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 0.62,
    trim: true,
    prompt: `${detail}, no metallic ring, ${DRY_HIT}`,
  })),

  // 8. Metal rack impact (slamming steel pallet shelving)
  ...[
    'a heavy monstrous limb slamming violently into a tall hollow steel warehouse pallet rack, deep metallic clang followed by shuddering steel uprights and shelf rattle',
    'one massive mutated creature arm bashing into an empty industrial steel storage rack, harsh resonant metal impact and trembling steel frame',
    'a heavy beast body colliding hard against hollow painted steel shelving, booming industrial clang and brief vibrating rack clatter',
  ].map((detail, i) => ({
    id: `stalker-hit-metal-rack-${i + 1}`,
    sound: 'stalkerHitMetalRack',
    file: `stalker-hit-metal-rack-${i + 1}.mp3`,
    duration: 1.4,
    promptInfluence: 0.68,
    loop: false,
    targetDb: -3.0,
    maxTrimSeconds: 1.3,
    trim: true,
    prompt: `${detail}, ${DRY_HIT}`,
  })),

  // 9. Claw-on-metal scrape (dragging claws across steel rack / bulkhead)
  ...[
    'long hard keratin monster claws slowly dragging across a painted steel storage rack beam, eerie raspy metallic screech and gritty scraping friction',
    'sharp organic beast talons scraping deliberately along a hollow sheet metal wall panel, chilling dry metal-on-claw rasp',
    'a creature dragging bony claws along an industrial steel shelf edge, slow unsettling metallic scrape with faint hollow steel resonance',
  ].map((detail, i) => ({
    id: `stalker-scrape-metal-${i + 1}`,
    sound: 'stalkerScrapeMetal',
    file: `stalker-scrape-metal-${i + 1}.mp3`,
    duration: 1.3,
    promptInfluence: 0.65,
    loop: false,
    targetDb: -5.5,
    maxTrimSeconds: 1.25,
    trim: false,
    prompt: `${detail}, ${DRY_VOCAL}`,
  })),

  // 10. Wood crate impact (battering wooden freight boxes)
  ...[
    'a heavy monstrous clawed arm slamming hard into a hollow wooden shipping crate, deep resonant wood box thud with dry plank creak and slight splinter crack',
    'one massive creature limb striking a stacked wooden cargo box violently, heavy hollow timber thump and sharp wood stress snap',
    'a heavy predator claw crashing into a thick industrial wooden freight crate, dense wooden impact and brittle board rattle',
  ].map((detail, i) => ({
    id: `stalker-hit-wood-crate-${i + 1}`,
    sound: 'stalkerHitWoodCrate',
    file: `stalker-hit-wood-crate-${i + 1}.mp3`,
    duration: 1.1,
    promptInfluence: 0.68,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 1.0,
    trim: true,
    prompt: `${detail}, no metallic ring, ${DRY_HIT}`,
  })),

  // 11. Arm swing whoosh (wide 1.28 m frantic claw slashes)
  ...[
    'a huge heavy mutated monster arm slashing rapidly through the air, dense low-mid air whoosh with subtle wet fleshy whip of long claws',
    'one violent wide swipe of a massive clawed beast limb cutting air fast, deep heavy whoosh and taut sinew snap',
    'a giant predatory creature arm whipping sideways through dark air, thick forceful air swoosh with faint organic flesh rustle',
  ].map((detail, i) => ({
    id: `stalker-arm-swing-${i + 1}`,
    sound: 'stalkerArmSwing',
    file: `stalker-arm-swing-${i + 1}.mp3`,
    duration: 0.75,
    promptInfluence: 0.68,
    loop: false,
    targetDb: -5.0,
    maxTrimSeconds: 0.65,
    trim: true,
    prompt: `${detail}, ${DRY_HIT}`,
  })),

  // 12. Blind alert / coil vocalisation (shrouded jawless throat clicking / sonar rattle)
  ...[
    'a blind jawless mutated horror creature emitting a tense series of muffled wet throat clicks and hollow guttural rattle from beneath thick skin, eerie echolocation-like clicking',
    'an unsettling blind fleshy monster snapping alert with rapid damp clicking rattles deep in its throat and a tight muffled wheeze, alien organic predator sound',
    'a shrouded eyeless horror creature making a chilling rapid wet clicking chitter and tense muffled membrane flutter as it locks onto a sound',
  ].map((detail, i) => ({
    id: `stalker-coil-chitter-${i + 1}`,
    sound: 'stalkerCoilChitter',
    file: `stalker-coil-chitter-${i + 1}.mp3`,
    duration: 1.2,
    promptInfluence: 0.65,
    loop: false,
    targetDb: -5.0,
    maxTrimSeconds: 1.15,
    trim: true,
    prompt: `${detail}, no lion roar, no dinosaur roar, ${DRY_VOCAL}`,
  })),

  // 13. Bound / sweep growl (very deep, low-tone sub-bass chest-resonating growl)
  ...[
    'a very deep low-pitched sub-bass guttural growl from a large blind mutated horror creature, heavy cavernous chest rumble around 60 Hz with slow dark muffled throat vibration, ominous subterranean beast snarl',
    'an ultra-low bassy monster growl resonating deep inside a massive mutated chest cavity, heavy slow dark vibrating rumble and muted low-frequency rasp, menacing survival horror predator',
    'a deeply pitched rumbling guttural snarl from a huge eyeless shrouded creature, thick sub-bass vocal cords vibrating heavily beneath flesh, dark low-tone menacing growl',
  ].map((detail, i) => ({
    id: `stalker-snarl-${i + 1}`,
    sound: 'stalkerSnarl',
    file: `stalker-snarl-${i + 1}.mp3`,
    duration: 1.7,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -3.5,
    maxTrimSeconds: 1.65,
    trim: true,
    prompt: `${detail}, very low pitch, deep bassy tone, no high-pitched screech, no shrill hiss, no lion roar, no human scream, ${DRY_VOCAL}`,
  })),

  // 14. Passive close-mic body noise loop (wet breathing + faint gut shift / mucus ticks)
  {
    id: 'stalker-idle-bed',
    sound: 'stalkerIdleBed',
    file: 'stalker-idle-bed.mp3',
    duration: 8.0,
    promptInfluence: 0.6,
    loop: true,
    targetDb: -22.0,
    prompt:
      'seamless ambient close-mic loop of a blind mutated horror creature breathing slowly and raggedly through damp muffled flesh membranes, interspersed with very quiet wet internal squelching gut shifts and soft mucus ticks, tense survival horror creature idle presence, dry close-mic, no footsteps, no roar, no music, no speech',
  },
  // 17. The R06 blade hunter's hunting shrieks (openspec blade-creature-aggression task 5.1): a short rising shriek as it
  // breaks into a burst, and a sharper, rasping screech as it coils for a lunge. Generated at peak -5 dB, then each raised to a mean of about -15 dB (peak -1.4 or lower) to sit with the Stalker's snarls.
  ...[
    'a thin emaciated mutated humanoid creature letting out a sudden short rising wet shriek as it breaks into a sprint, torn raw throat, rattling high scream with clicking jaw',
    'a starved infected horror creature giving one sharp ragged screech as it lunges into a run, strained ripped vocal cords, wet gurgling rasp rising into a piercing cry',
    'a twitching mutated human corpse creature emitting a quick hoarse animal shriek as it bolts forward, splintering raw throat scream with chattering teeth',
  ].map((detail, i) => ({
    id: `blade-shriek-burst-${i + 1}`,
    sound: 'bladeShriekBurst',
    file: `blade-shriek-burst-${i + 1}.mp3`,
    duration: 1.2,
    promptInfluence: 0.74,
    loop: false,
    targetDb: -5.0,
    maxTrimSeconds: 1.1,
    trim: true,
    bassBoostDb: 3,
    prompt: `${detail}, aggressive and frightening, ${DRY_VOCAL}`,
  })),
  ...[
    'a mutated blade-armed horror creature coiling to pounce with a harsh drawn-in hissing screech that snaps into a piercing scream, wet torn throat, savage and sudden',
    'an infected slasher creature crouching to leap, a sharp rasping inhaled shriek bursting into a violent high scream, ragged vocal cords and clicking jaw',
  ].map((detail, i) => ({
    id: `blade-shriek-lunge-${i + 1}`,
    sound: 'bladeShriekLunge',
    file: `blade-shriek-lunge-${i + 1}.mp3`,
    duration: 1.0,
    promptInfluence: 0.76,
    loop: false,
    targetDb: -5.0,
    maxTrimSeconds: 0.95,
    trim: true,
    bassBoostDb: 2,
    prompt: `${detail}, terrifying attack warning, ${DRY_VOCAL}`,
  })),
];

function loadApiKey(): string {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  const envPath = join(ROOT, '.env');
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*ELEVENLABS_API_KEY\s*=\s*(.+?)\s*$/);
      if (m) return m[1]!.replace(/^['"]|['"]$/g, '');
    }
  }
  throw new Error('ELEVENLABS_API_KEY not found in environment or .env');
}

function detectVolume(filePath: string): { mean: number; max: number } | null {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', filePath, '-af', 'volumedetect', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const text = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const mean = text.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const max = text.match(/max_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  if (!mean || !max) return null;
  return { mean: Number(mean[1]), max: Number(max[1]) };
}

function probeDuration(filePath: string): number {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', filePath],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  return Number(out.trim()) || 0;
}

function probeAudio(filePath: string): string {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration:stream=channels,sample_rate', '-of', 'json', filePath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const info = JSON.parse(out) as { format?: { duration?: string }; streams?: Array<{ channels?: number }> };
    const st = info.streams?.[0];
    const dur = info.format?.duration ? `${Number(info.format.duration).toFixed(2)}s` : '?s';
    const ch = st?.channels === 1 ? 'mono' : st?.channels === 2 ? 'stereo' : `${st?.channels ?? '?'}ch`;
    const kb = (statSync(filePath).size / 1024).toFixed(1);
    return `${dur} ${ch} ${kb}KB`;
  } catch {
    return `${(statSync(filePath).size / 1024).toFixed(1)}KB`;
  }
}

function polishClip(filePath: string, spec: CreatureAudioSpec): string {
  const tmp1 = `${filePath}.work.wav`;
  const tmp2 = `${filePath}.fit.mp3`;

  const preFilters: string[] = [];
  if (!spec.loop && spec.trim) {
    preFilters.push('silenceremove=start_periods=1:start_duration=0:start_threshold=-42dB');
  }
  if (!spec.loop && spec.maxTrimSeconds) {
    preFilters.push(`atrim=0:${spec.maxTrimSeconds.toFixed(3)}`);
  }
  if (spec.bassBoostDb && spec.bassBoostDb > 0) {
    preFilters.push(`bass=g=${spec.bassBoostDb}:f=85:w=0.6`);
  }

  // Pass 1: mono 44.1 kHz WAV with optional leading-silence trim & duration cap.
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      filePath,
      '-ac',
      '1',
      '-ar',
      '44100',
      ...(preFilters.length ? ['-af', preFilters.join(',')] : []),
      tmp1,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  const vol = detectVolume(tmp1);
  const postFilters: string[] = [];
  if (spec.loop) {
    // Normalize loop by mean loudness (preventing clipping with a gentle peak ceiling at -3 dB).
    const wantGain = vol ? Math.min(spec.targetDb - vol.mean, -3 - vol.max) : 0;
    if (Math.abs(wantGain) >= 0.5) postFilters.push(`volume=${wantGain.toFixed(2)}dB`);
  } else {
    const dur = Math.max(0.08, probeDuration(tmp1));
    const fadeDur = Math.min(0.05, dur * 0.2);
    const fadeStart = Math.max(0, dur - fadeDur);
    postFilters.push(`afade=t=out:st=${fadeStart.toFixed(4)}:d=${fadeDur.toFixed(4)}`);
    const gainDb = vol ? spec.targetDb - vol.max : 0;
    if (Math.abs(gainDb) >= 0.5) postFilters.push(`volume=${gainDb.toFixed(2)}dB`);
  }

  // Pass 2: final normalized mono 44.1 kHz MP3.
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      tmp1,
      '-ac',
      '1',
      '-ar',
      '44100',
      ...(postFilters.length ? ['-af', postFilters.join(',')] : []),
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      tmp2,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  renameSync(tmp2, filePath);
  try {
    unlinkSync(tmp1);
  } catch {
    /* ignore cleanup failure */
  }
  const after = detectVolume(filePath);
  return `mean=${after?.mean.toFixed(1) ?? '?'}dB max=${after?.max.toFixed(1) ?? '?'}dB`;
}

async function generateOne(spec: CreatureAudioSpec, apiKey: string, force: boolean): Promise<'generated' | 'skipped'> {
  const outPath = join(OUT_DIR, spec.file);
  if (existsSync(outPath) && !force) {
    console.log(`[skip] ${spec.id.padEnd(32)} -> ${spec.file} (${probeAudio(outPath)})`);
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
  writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
  const stats = polishClip(outPath, spec);
  const cost = res.headers.get('character-cost') ?? res.headers.get('x-character-count');
  console.log(`[ok]   ${spec.id.padEnd(32)} -> ${spec.file} (${probeAudio(outPath)}, ${stats}${cost ? `, cost=${cost}` : ''})`);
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
    console.log(`Creature audio manifest (${CREATURE_AUDIO_MANIFEST.length} assets -> public/assets/audio/creatures/):\n`);
    for (const s of CREATURE_AUDIO_MANIFEST) {
      const exists = existsSync(join(OUT_DIR, s.file)) ? 'YES' : '---';
      const kind = s.loop ? 'loop' : 'shot';
      console.log(`  [${exists}] ${s.id.padEnd(32)} ${kind} ${s.duration.toFixed(1)}s  ${s.sound.padEnd(26)} ${s.file}`);
    }
    return;
  }
  const targets = all
    ? [...CREATURE_AUDIO_MANIFEST]
    : ids.map((id) => {
        const found = CREATURE_AUDIO_MANIFEST.find((s) => s.id === id);
        if (!found) throw new Error(`Unknown creature audio id "${id}".`);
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
