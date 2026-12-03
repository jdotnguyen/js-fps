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

  // 5. Prowl footsteps on sealed concrete — sharp heavy hoof-like clacks + sub-bass floor weight
  ...[
    'one sharp hard heavy monster hoof-like claw foot stepping decisively onto a solid concrete warehouse floor, crisp resonant keratin hoof clack paired with a deep sub-bass floor thud',
    'a heavy predatory alien beast planting one hard cloven hoof-like talon firmly onto sealed concrete, sharp crisp clack transient with heavy low-end bass weight',
    'one weighty stalking creature hoof-claw striking industrial concrete flooring, sharp bony clack and deep rumbling sub-bass floor impact',
    'a large blind horror predator taking one heavy measured step on concrete, distinct sharp hard hoof clack with weighty low bass thump',
  ].map((detail, i) => ({
    id: `stalker-step-prowl-concrete-${i + 1}`,
    sound: 'stalkerStepProwlConcrete',
    file: `stalker-step-prowl-concrete-${i + 1}.mp3`,
    duration: 0.65,
    promptInfluence: 0.75,
    loop: false,
    targetDb: -2.5,
    maxTrimSeconds: 0.52,
    trim: true,
    bassBoostDb: 6,
    prompt: `${detail}, heavy bass, sharp hoof attack, ${DRY_STEP}`,
  })),

  // 6. Bound footsteps on sealed concrete — thunderous sharp hoof slams at full sprint
  ...[
    'one explosive heavy monster hoof-claw slamming violently onto a solid concrete floor at full sprint, thunderous sub-bass stomp with razor-sharp hard keratin hoof strike',
    'a massive sprinting horror beast hammering one hard bony hoof down onto industrial concrete, booming low bass impact and sharp loud hoof crack',
    'one aggressive bounding predator hind hoof stomping hard onto concrete slab, seismic low-end thump and crisp hard hoof clack',
    'a heavy charging alien creature hoof striking sealed concrete at speed, loud cracking hoof impact with deep chest-rattling bass weight',
  ].map((detail, i) => ({
    id: `stalker-step-bound-concrete-${i + 1}`,
    sound: 'stalkerStepBoundConcrete',
    file: `stalker-step-bound-concrete-${i + 1}.mp3`,
    duration: 0.7,
    promptInfluence: 0.76,
    loop: false,
    targetDb: -1.2,
    maxTrimSeconds: 0.56,
    trim: true,
    bassBoostDb: 7,
    prompt: `${detail}, heavy sub-bass, sharp hoof transient, ${DRY_STEP}`,
  })),

  // 7. Oversized right-hand slam on concrete — heavy braced hoof/talon pound
  ...[
    'a massive mutated monster clawed hand and hard keratin knuckles slamming violently onto concrete to brace for a lunge, thunderous sub-bass floor slam with sharp bony clack',
    'one huge heavy hoofed-talon creature fist pounding hard onto sealed concrete slab, booming low bass thud and crisp cracking claw strike',
    'an oversized predator limb hammering down onto industrial concrete, seismic low-end bass impact with sharp hard bone-on-concrete crack',
  ].map((detail, i) => ({
    id: `stalker-hand-slam-concrete-${i + 1}`,
    sound: 'stalkerHandSlamConcrete',
    file: `stalker-hand-slam-concrete-${i + 1}.mp3`,
    duration: 0.8,
    promptInfluence: 0.76,
    loop: false,
    targetDb: -1.0,
    maxTrimSeconds: 0.65,
    trim: true,
    bassBoostDb: 7,
    prompt: `${detail}, heavy bass weight, sharp attack, ${DRY_HIT}`,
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

  // 12. Blind alert / coil vocalisation — deep bassy raptor-like clicking & throat rattle
  ...[
    'a terrifying large predator creature emitting heavy deep-bass resonant clicking rattles and a menacing low throaty raptor bark-click as it locks onto prey, heavy sub-bass chest resonance',
    'a monstrous blind hunter snapping alert with loud visceral low-pitched clicking throat rattles and a booming bassy inhale snarl, dinosaur-raptor horror predator sound',
    'a chilling horror beast locking onto a noise with sharp resonant wet clicking chitters backed by a deep rumbling sub-bass throat vibration',
  ].map((detail, i) => ({
    id: `stalker-coil-chitter-${i + 1}`,
    sound: 'stalkerCoilChitter',
    file: `stalker-coil-chitter-${i + 1}.mp3`,
    duration: 1.3,
    promptInfluence: 0.72,
    loop: false,
    targetDb: -1.5,
    maxTrimSeconds: 1.25,
    trim: true,
    bassBoostDb: 7,
    prompt: `${detail}, heavy bass, spine-chilling, ${DRY_VOCAL}`,
  })),

  // 13. Bound / sweep snarl — booming heavy-bass guttural predator snarl
  ...[
    'a massive booming sub-bass guttural predator growl-snarl from a huge blind horror monster, chest-rattling low 55 Hz rumble erupting into a savage raspy beast snarl',
    'an ultra-heavy bassy monster snarl resonating deeply from a large predator chest, ferocious guttural rumble and terrifying wet throat rasp, loud survival horror beast',
    'a deeply pitched thunderous guttural snarl from a huge stalking apex creature, thick sub-bass vocal roar-snarl vibrating violently beneath flesh',
  ].map((detail, i) => ({
    id: `stalker-snarl-${i + 1}`,
    sound: 'stalkerSnarl',
    file: `stalker-snarl-${i + 1}.mp3`,
    duration: 1.8,
    promptInfluence: 0.76,
    loop: false,
    targetDb: -1.0,
    maxTrimSeconds: 1.75,
    trim: true,
    bassBoostDb: 7,
    prompt: `${detail}, massive sub-bass weight, loud menacing tone, no human speech, ${DRY_VOCAL}`,
  })),

  // 14. Gross wet oozing / fleshy organic idle loop (pustule/visceral horror presence)
  {
    id: 'stalker-idle-bed',
    sound: 'stalkerIdleBed',
    file: 'stalker-idle-bed.mp3',
    duration: 8.0,
    promptInfluence: 0.72,
    loop: true,
    targetDb: -14.0,
    bassBoostDb: 4,
    prompt:
      'seamless close-mic horror creature loop of gross wet oozing flesh, thick mucus dripping, viscous squelching pustules pulsing, and damp wet organic slime shifting slowly inside a mutated monster body, disgusting visceral survival horror creature ambience, dry close-mic, no footsteps, no roar, no music, no speech',
  },

  // 15. Deep bassy Jurassic Park raptor-style guttural purring patrol loop
  {
    id: 'stalker-idle-purr',
    sound: 'stalkerIdlePurr',
    file: 'stalker-idle-purr.mp3',
    duration: 8.0,
    promptInfluence: 0.74,
    loop: true,
    targetDb: -13.0,
    bassBoostDb: 8,
    prompt:
      'seamless horror predator loop of a large dinosaur-raptor-like monster emitting a deep bassy guttural purring sound and low chest-vibrating throat rumble as it stalks in the dark, slow rhythmic heavy sub-bass purr-growl with eerie resonant low clicks like a Jurassic predator hunting, chilling heavy bass, dry close-mic, no footsteps, no music, no speech',
  },

  // 16. Enraged distraction roar (pissed off by LMB thrown objects)
  ...[
    'an enraged massive horror monster erupting into a furious loud guttural roar of anger after being startled by a noise, huge sub-bass chest bellow and savage rasping beast shriek, intense terrifying creature rage roar',
    'a furious apex sci-fi horror predator unleashing a deafening deep bassy guttural rage roar, violent snarling inhale bursting into a monstrous echoing bellow of pure fury',
  ].map((detail, i) => ({
    id: `stalker-distract-roar-${i + 1}`,
    sound: 'stalkerDistractRoar',
    file: `stalker-distract-roar-${i + 1}.mp3`,
    duration: 2.4,
    promptInfluence: 0.76,
    loop: false,
    targetDb: -0.8,
    maxTrimSeconds: 2.35,
    trim: true,
    bassBoostDb: 8,
    prompt: `${detail}, heavy sub-bass, loud visceral rage, no music, no human words`,
  })),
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
