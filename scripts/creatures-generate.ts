/**
 * ElevenLabs Sound Effects generator + ffmpeg fitter for creature movement, cover strikes, vocalisations, and body loops
 * (openspec stalker-audio D1).
 *
 * Generates dry, mono 44.1 kHz MP3 clips into `public/assets/audio/creatures/`:
 *   - Timed one-shots (steps, hand slams, cover hits, arm swings) strip leading silence for zero trigger lag, cap length
 *     with a clean tail fade, and normalize peak dB.
 *   - Passive loops (`loop: true`) use ElevenLabs seamless looping and normalize mean loudness to `-22 dB` RMS.
 *
 * Every run rewrites `src/audio/creatureLoudness.json` (average and peak dB per file present), which
 * `stalkerAudio.test.ts` reads to keep the Stalker's mix from sinking (stalker-weight-and-clearance D9).
 *
 * Usage:
 *   npm run creatures:generate -- --loudness   (rewrite the loudness manifest only)
 *   npm run creatures:generate -- --derive     (make the shipped Stalker steps from `scripts/creature-src/`, no API calls)
 *   npm run creatures:generate -- --list
 *   npm run creatures:generate -- --all
 *   npm run creatures:generate -- --id stalker-step-prowl-metal-1 --force
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public/assets/audio/creatures');
const SRC_DIR = join(ROOT, 'scripts/creature-src');
const LOUDNESS_PATH = join(ROOT, 'src/audio/creatureLoudness.json');
/** The ceiling a `targetMeanDb` clip is limited to, and the most it is pushed into that limiter (dB). */
const PEAK_CEILING_DB = -1;
const MAX_LIMIT_DB = 8;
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
  /** Optional high cut (Hz): a low-pass after generating, for a sound that must carry no whistle or hiss. */
  lowPassHz?: number;
  /** Loops only: squash the spikes before levelling, so a spiky bed reaches its mean without the -3 dB peak ceiling holding it down. */
  compress?: boolean;
  /**
   * One-shots only: raise to this average (mean) dB instead of normalising the peak, under a -1 dB limiter, limiting at
   * most `MAX_LIMIT_DB` (stalker-weight-and-clearance D9). `targetDb` is then unused.
   */
  targetMeanDb?: number;
  /** A source take, kept in `scripts/creature-src/` and never shipped: `--derive` builds the shipped files from it. */
  source?: boolean;
  prompt: string;
}

const DRY_STEP =
  'single isolated footstep only, one step not multiple, dry close-mic horror game foley recording, no reverb, no echo, no voice, no speech, no music';
const DRY_HIT =
  'single isolated impact only, one hit not multiple, dry close-mic horror game foley recording, no reverb, no echo, no voice, no speech, no music';
const DRY_VOCAL =
  'single isolated creature sound, dry close-mic horror sound design, no human words, no speech, no music, no room echo';

export const CREATURE_AUDIO_MANIFEST: readonly CreatureAudioSpec[] = [
  {
    id: 'freight-glass-in', sound: 'freightGlassIn', file: 'freight-glass-in.mp3',
    duration: 1.55, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.55, bassBoostDb: 4,
    prompt: `one long nasal inhalation from a huge reptilian predator inches from the microphone, chest filling, air rushing into wide nostrils and deep fluttering throat resonance building, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-glass-out', sound: 'freightGlassOut', file: 'freight-glass-out.mp3',
    duration: 1.25, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.25, bassBoostDb: 4,
    prompt: `one deep forceful exhale through the nostrils of a giant reptilian predator, hot textured gust of air with a vibrating chesty purr falling in pitch, breath only, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-taste', sound: 'freightTaste', file: 'freight-taste.mp3',
    duration: 0.74, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 0.74, bassBoostDb: 2,
    prompt: `two distinct short curious sniffs, a giant reptile sampling the air with its nostrils, sharp inhale twice in rapid succession, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-throat', sound: 'freightThroat', file: 'freight-throat.mp3',
    duration: 1.8, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.8, bassBoostDb: 3,
    prompt: `deep resonant dinosaur throat softly fluttering like a tiger purr, restrained low rattling animal chest vibration, breath only, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-listen', sound: 'freightListen', file: 'freight-listen.mp3',
    duration: 1.2, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.2, bassBoostDb: 3,
    prompt: `huge animal cautiously smelling the air with a quiet breathy rumbling puff through flared nostrils, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-coil', sound: 'freightCoil', file: 'freight-coil.mp3',
    duration: 0.62, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 0.62, bassBoostDb: 3,
    prompt: `sudden aggressive nasal intake of a powerful giant reptile preparing to leap, guttural sharp inward gasp, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-withdraw', sound: 'freightWithdraw', file: 'freight-withdraw.mp3',
    duration: 1.5, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.5, bassBoostDb: 4,
    prompt: `one low deep airy exhalation of a sleeping grizzly bear breathing out heavily through nostrils, only breath and a faint bass rumble, no howl, ${DRY_VOCAL}`,
  },
  {
    id: 'freight-landing', sound: 'freightLanding', file: 'freight-landing.mp3',
    duration: 1.3, promptInfluence: 0.65, loop: false, targetDb: -4, trim: true, maxTrimSeconds: 1.3, bassBoostDb: 6,
    prompt: `single huge fleshy animal landing heavily on concrete, massive deep body thud, brief gritty skid and pads slapping the floor immediately after the impact, ${DRY_HIT}`,
  },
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

  // 6. Bound footsteps on sealed concrete: the same foot at a run, a harder, deeper slam, still with no claw or tick. These are
  // SOURCES, kept in `scripts/creature-src/`, not shipped: `--derive` makes the shipped step files from them (ep02-stalker-sharp-steps D1).
  // The prowl set that was group 5 is retired (D2).
  ...[
    'one huge bare monster foot slamming onto concrete at a full sprint, a hard deep fleshy slam with heavy sub-bass weight and a booming low thud',
    'a massive predator creature landing one running stride hard on a concrete floor, booming wet flesh impact, low chest thump felt in the floor',
    'one violent bounding footfall of a big beast on sealed concrete, heavy padded slam, thick deep low end, a dense bass hit',
    'a charging horror creature hammering one broad fleshy foot onto concrete at speed, loud deep bass thud and a wet skin slap, no sharp sounds',
  ].map((detail, i) => ({
    id: `stalker-step-bound-concrete-${i + 1}`,
    sound: 'stalkerStepBoundConcrete',
    source: true,
    file: `stalker-step-bound-concrete-${i + 1}.mp3`,
    duration: 0.7,
    promptInfluence: 0.78,
    loop: false,
    targetDb: -1.2,
    targetMeanDb: -4,
    maxTrimSeconds: 0.56,
    trim: true,
    bassBoostDb: 8,
    lowPassHz: 2000,
    prompt: `${detail}, heavy sub-bass, fleshy, no claws, no claw tick, no scratching, no click, no patter, no hoof, no boots, ${DRY_STEP}`,
  })),

  // 7. Oversized right-hand slam on concrete: a braced pound with heavy bass and no tick (D7); the takes are levelled within 3 dB.
  ...[
    'a massive mutated monster hand slamming violently onto concrete to brace for a lunge, a thunderous sub-bass floor slam, a deep dense thud',
    'one huge heavy creature fist pounding hard onto a sealed concrete slab, a booming low bass thud felt through the floor',
    'an oversized predator limb hammering down onto industrial concrete, a seismic low-end bass impact, heavy and dull',
  ].map((detail, i) => ({
    id: `stalker-hand-slam-concrete-${i + 1}`,
    sound: 'stalkerHandSlamConcrete',
    file: `stalker-hand-slam-concrete-${i + 1}.mp3`,
    duration: 0.8,
    promptInfluence: 0.78,
    loop: false,
    targetDb: -1.0,
    targetMeanDb: -7,
    maxTrimSeconds: 0.65,
    trim: true,
    bassBoostDb: 8,
    lowPassHz: 2200,
    prompt: `${detail}, heavy bass weight, no tick, no click, no crack, no claws, ${DRY_HIT}`,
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

  // 11. Arm swing (D9): one beat of a huge dragon's wing, a deep whump of displaced air and a leathery membrane snap, no
  // whistle or swish; its highs cut after generating.
  ...[
    'one single powerful beat of a huge dragon wing, a deep whump of displaced air and a leathery membrane snap, heavy low air pressure',
    'a giant leathery bat-like wing thrown down once with great force, a dense low whoomp of air and a taut skin membrane crack',
    'one heavy sweep of an enormous creature wing through still air, a deep thick air thump with a dry leathery flap',
  ].map((detail, i) => ({
    id: `stalker-arm-swing-${i + 1}`,
    sound: 'stalkerArmSwing',
    file: `stalker-arm-swing-${i + 1}.mp3`,
    duration: 0.75,
    promptInfluence: 0.7,
    loop: false,
    targetDb: -5.0,
    targetMeanDb: -8,
    maxTrimSeconds: 0.65,
    trim: true,
    bassBoostDb: 3,
    lowPassHz: 3200,
    prompt: `${detail}, single wing beat only, no whistle, no swish, no sword, no wind howl, dry close-mic horror creature foley, no reverb, no voice, no music`,
  })),

  // 11b. Alert shriek (D9): a big predator locking onto a sound, loud, piercing and ragged with a throaty low body under it.
  ...[
    'a huge blind predator creature letting out one loud piercing ragged shriek as it locks onto a sound, a raw tearing high scream with a deep throaty growl under it',
    'a monstrous horror beast screeching once, sharp and earsplitting, a rasping torn-throat shriek over a heavy low chest rumble, startled and hunting',
    'one sudden violent shriek of a large alien predator hearing its prey, a shrill ragged cry cracking into a rough throaty snarl underneath',
  ].map((detail, i) => ({
    id: `stalker-alert-shriek-${i + 1}`,
    sound: 'stalkerAlertShriek',
    file: `stalker-alert-shriek-${i + 1}.mp3`,
    duration: 1.3,
    promptInfluence: 0.74,
    loop: false,
    targetDb: -1.0,
    targetMeanDb: -6,
    maxTrimSeconds: 1.2,
    trim: true,
    bassBoostDb: 3,
    prompt: `${detail}, ${DRY_VOCAL}`,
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
    targetDb: -24.0,
    bassBoostDb: 4,
    compress: true,
    prompt:
      'seamless close-mic horror creature loop of a soft steady wet oozing, low viscous slime shifting slowly inside a mutated monster body, even and continuous, no sudden loud squelches, no sharp drips, no spikes, quiet and constant, dry close-mic, no footsteps, no roar, no music, no speech',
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
  // 17. The R06 blade hunter's one shriek, as it rises and breaks into its first burst (openspec blade-creature-aggression
  // task 5.1; the lunge shriek was retired in ep01-playthrough-audit D11). Generated at peak -5 dB, then each raised to a mean of about -15 dB (peak -1.4 or lower) to sit with the Stalker's snarls.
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
  // 18. The maimed R10 elite crawling off through the R09 ducts (ep01-playthrough-audit D12): three takes of scrabbling,
  // dragging and thumping inside sheet-metal ductwork, muffled and moving away. Played by the `r10_vent_escape` sequence
  // at three ceiling anchors, with the duct bangs, at falling gain. Distinct from the Lab B vent-cover one-shots (ambience).
  ...[
    { duration: 2.2, detail: 'a wounded creature crawling and scrabbling away along the inside of a sheet-metal air duct, hard claws scraping and skittering on thin metal, uneven dragging, a few dull knocks against the duct walls' },
    { duration: 2.5, detail: 'something large and injured clambering steadily through a ventilation shaft, continuous scratching claws and scuffing limbs on tin ductwork, hollow metal thumps and a rattling flex of the duct, getting further away' },
    { duration: 1.8, detail: 'a creature dragging itself along a metal vent pipe, frantic scraping and scuttling claw clicks, muffled booming creak of the duct taking its weight, retreating into the distance' },
  ].map(({ duration, detail }, i) => ({
    id: `vent-crawl-${i + 1}`,
    sound: 'ventCrawl',
    file: `vent-crawl-${i + 1}.mp3`,
    duration,
    promptInfluence: 0.7,
    loop: false,
    targetDb: -4.0,
    maxTrimSeconds: duration - 0.05,
    trim: true,
    bassBoostDb: 2,
    prompt: `${detail}, muffled by the metal, moving away, no voice, no growl, no scream, no speech, no music, dry close foley recording`,
  })),
  // The Stalker snuffling at the lab's glass door from the spine (ep02-breach-hide-polish D3): low, wet and close, no roar.
  ...[
    'a large predator monster sniffing and snuffling slowly at a door seam, three deep wet nasal inhales and a low chesty huff, heavy bassy breath, curious and patient',
    'a big blind horror creature smelling along a glass door, slow heavy snorting sniffs with a faint wet throat rattle and a soft low exhale, menacing and quiet',
  ].map((detail, i) => ({
    id: `stalker-sniff-${i + 1}`,
    sound: 'stalkerSniff',
    file: `stalker-sniff-${i + 1}.mp3`,
    duration: 2.2,
    promptInfluence: 0.74,
    loop: false,
    targetDb: -4.0,
    maxTrimSeconds: 2.2,
    trim: true,
    bassBoostDb: 5,
    prompt: `${detail}, no roar, no growl, no scream, ${DRY_VOCAL}`,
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
  if (spec.loop && spec.compress) preFilters.push('acompressor=threshold=-34dB:ratio=6:attack=4:release=120:makeup=6');
  if (spec.lowPassHz) preFilters.push(`lowpass=f=${spec.lowPassHz}:poles=2`, `lowpass=f=${spec.lowPassHz}:poles=2`);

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
    if (spec.targetMeanDb !== undefined) {
      // Toward the average, pushing the peaks into a -1 dB limiter by no more than MAX_LIMIT_DB.
      const gainDb = vol ? Math.min(spec.targetMeanDb - vol.mean, PEAK_CEILING_DB - vol.max + MAX_LIMIT_DB) : 0;
      if (Math.abs(gainDb) >= 0.5) postFilters.push(`volume=${gainDb.toFixed(2)}dB`);
      postFilters.push(`alimiter=limit=${Math.pow(10, PEAK_CEILING_DB / 20).toFixed(4)}:attack=1:release=40:level=0`);
    } else {
      const gainDb = vol ? spec.targetDb - vol.max : 0;
      if (Math.abs(gainDb) >= 0.5) postFilters.push(`volume=${gainDb.toFixed(2)}dB`);
    }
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
  const dir = spec.source ? SRC_DIR : OUT_DIR;
  const outPath = join(dir, spec.file);
  if (existsSync(outPath) && !force) {
    console.log(`[skip] ${spec.id.padEnd(32)} -> ${spec.file} (${probeAudio(outPath)})`);
    return 'skipped';
  }
  mkdirSync(dir, { recursive: true });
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

/**
 * The shipped Stalker steps, derived from the four bound sources (ep02-stalker-sharp-steps D1). The filter chains are the
 * ones the user auditioned, verbatim; each ends in a limiter and is written as mono 44.1 kHz 128 kbps MP3. The pitch
 * and level of a walking step are baked in, so a play needs no rate.
 */
const PUNCH = 'acompressor=threshold=-26dB:ratio=5:attack=16:release=90:makeup=5';
const TIGHT = 'highpass=f=38,equalizer=f=130:t=q:w=1:g=-4,equalizer=f=1600:t=q:w=1.2:g=5,afade=t=out:st=0.26:d=0.14';
const SLOWER = 'asetrate=41454,aresample=44100';
// The audition's limiter (0.891), then 0.7 dB off: the MP3 decodes about 0.6 dB over its limiter and the audio tests hold peaks to -0.5 dB.
const LIMIT = 'alimiter=limit=0.891,volume=-0.7dB';
export interface DerivedStep {
  file: string;
  /** The source take, 1-4. */
  take: number;
  chain: string;
}
export const DERIVED_STEPS: DerivedStep[] = [1, 2, 3, 4].flatMap((take) => [
  { file: `stalker-step-bound-punch-${take}.mp3`, take, chain: [PUNCH, LIMIT].join(',') },
  { file: `stalker-step-bound-tight-${take}.mp3`, take, chain: [TIGHT, LIMIT].join(',') },
  { file: `stalker-step-bound-sharp-${take}.mp3`, take, chain: [TIGHT, PUNCH, LIMIT].join(',') },
  { file: `stalker-step-prowl-${take}.mp3`, take, chain: [SLOWER, 'volume=-3dB', LIMIT].join(',') },
  { file: `stalker-step-prowl-sharp-${take}.mp3`, take, chain: [TIGHT, PUNCH, SLOWER, 'volume=-3dB', LIMIT].join(',') },
]);

/** The energy above 1.5 kHz in a file's first 40 ms, dB (the onset hiss the retired prowl clip had, D5). */
export function onsetHissDb(filePath: string): number | null {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-t', '0.04', '-i', filePath, '-af', 'highpass=f=1500,volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const text = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const m = text.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  return m ? Number(m[1]) : null;
}
/** The ceiling for that, dB: the retired clip measured -24, the sources -32 to -43. */
export const ONSET_HISS_CEILING_DB = -28;

/** Build the shipped step files from the sources, with no API calls; fails if a file has onset hiss. */
function deriveSteps(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  const bad: string[] = [];
  for (const d of DERIVED_STEPS) {
    const src = join(SRC_DIR, `stalker-step-bound-concrete-${d.take}.mp3`);
    if (!existsSync(src)) throw new Error(`Missing source ${src}`);
    const out = join(OUT_DIR, d.file);
    execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', src, '-ac', '1', '-af', d.chain, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', out], { stdio: ['ignore', 'pipe', 'pipe'] });
    const hiss = onsetHissDb(out);
    console.log(`[derive] ${d.file.padEnd(34)} (${probeAudio(out)}, onset above 1.5 kHz ${hiss?.toFixed(1) ?? '?'} dB)`);
    if (hiss === null || hiss > ONSET_HISS_CEILING_DB) bad.push(`${d.file} ${hiss} dB`);
  }
  if (bad.length) throw new Error(`Onset hiss over ${ONSET_HISS_CEILING_DB} dB: ${bad.join(', ')}`);
}

/** Rewrite the loudness manifest: average and peak dB of every manifest file present, by file name. */
function writeLoudness(): void {
  const out: Record<string, { mean: number; peak: number }> = {};
  const shipped = [...CREATURE_AUDIO_MANIFEST.filter((s) => !s.source).map((s) => s.file), ...DERIVED_STEPS.map((d) => d.file)];
  for (const file of shipped.sort((a, b) => a.localeCompare(b))) {
    const path = join(OUT_DIR, file);
    if (!existsSync(path)) continue;
    const v = detectVolume(path);
    if (v) out[file] = { mean: v.mean, peak: v.max };
  }
  writeFileSync(LOUDNESS_PATH, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`Loudness of ${Object.keys(out).length} files -> src/audio/creatureLoudness.json`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.includes('--derive')) {
    deriveSteps();
    writeLoudness();
    return;
  }
  if (args.includes('--loudness')) {
    writeLoudness();
    return;
  }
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
  writeLoudness();
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
