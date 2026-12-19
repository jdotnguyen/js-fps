/**
 * ElevenLabs Sound Effects generator for environmental ambience beds and one-shots.
 *
 * Reads `ELEVENLABS_API_KEY` from `.env` or the process environment (never logged or written to code),
 * generates seamless looping ambient beds (`loop: true`) and environmental foley one-shots into
 * `public/assets/audio/ambience/`, and verifies each file with `ffprobe` when available.
 *
 * Usage:
 *   npm run ambience:generate -- --list
 *   npm run ambience:generate -- --id hull_hum
 *   npm run ambience:generate -- --all
 *   npm run ambience:generate -- --all --force
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'public/assets/audio/ambience');
const API_URL = 'https://api.elevenlabs.io/v1/sound-generation';
const MODEL_ID = 'eleven_text_to_sound_v2';
const OUTPUT_FORMAT = 'mp3_44100_128';

export interface AmbienceAssetSpec {
  id: string;
  file: string;
  category: 'bed' | 'emitter' | 'oneshot';
  loop: boolean;
  duration: number;
  promptInfluence: number;
  prompt: string;
  /** Downmix after generation: for a positional sound, where stereo only doubles its decoded memory. */
  mono?: boolean;
  /**
   * Trim a one-shot after generation: cut everything before it first reaches `startThresholdDb` (default -42 dB) so it
   * starts on its first transient, and with `maxSeconds` cap its length, fading its end out over `fadeOut` seconds
   * (default 0.25) so the cap never clicks.
   */
  trim?: { startThresholdDb?: number; maxSeconds?: number; fadeOut?: number };
  /** A low-shelf boost (dB at 90 Hz) after generation, for a one-shot that should land deeper than it came out. */
  bassBoostDb?: number;
  /**
   * Compress a one-shot after generation (before its peak is set), so a burst of crashes stays dense and loud rather
   * than one spike over quiet tails: a sound heard through a wall needs the body more than the peak.
   */
  compress?: boolean;
  /**
   * For a loop whose seam still clicks: crossfade its last `loopCrossfade` seconds into its start (equal power) and drop
   * them, so the file ends where it begins.
   */
  loopCrossfade?: number;
}

export const AMBIENCE_MANIFEST: readonly AmbienceAssetSpec[] = [
  {
    id: 'freightLift', file: 'oneshot-freight-lift.mp3', category: 'oneshot', loop: false,
    duration: 1.7, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 1.7, fadeOut: 0.12 },
    prompt: 'massive industrial roller gate starting to lift, heavy geared electric motor biting into motion, taut steel chain rattling with a rising low motor growl, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightDescent', file: 'oneshot-freight-descent.mp3', category: 'oneshot', loop: false,
    duration: 1.66, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 1.66, fadeOut: 0.12 },
    prompt: 'heavy steel rolling gate coming down fast, descending motor whine and heavy steel bars chattering down metal tracks, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightLock', file: 'oneshot-freight-lock.mp3', category: 'oneshot', loop: false,
    duration: 0.78, promptInfluence: 0.65, mono: true, bassBoostDb: 5,
    trim: { startThresholdDb: -38, maxSeconds: 0.78, fadeOut: 0.12 },
    prompt: 'thick steel security bolts snapping home at once, deep double clunk and short mechanical ring, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightBars', file: 'oneshot-freight-bars.mp3', category: 'oneshot', loop: false,
    duration: 2.4, promptInfluence: 0.65, mono: true, bassBoostDb: 7,
    trim: { startThresholdDb: -38, maxSeconds: 2.4, fadeOut: 0.12 },
    prompt: 'violent single body impact against thick reinforced prison bars, massive low boom with a metallic bending twang, bars flex and ring out rattling to a stop, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightCable', file: 'oneshot-freight-cable.mp3', category: 'oneshot', loop: false,
    duration: 2.7, promptInfluence: 0.65, mono: true, bassBoostDb: 3,
    trim: { startThresholdDb: -38, maxSeconds: 2.7, fadeOut: 0.12 },
    prompt: 'taut steel crane cable strain, twisting strands creaking under extreme tension and groaning briefly, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightLoad', file: 'oneshot-freight-load.mp3', category: 'oneshot', loop: false,
    duration: 1.95, promptInfluence: 0.65, mono: true, bassBoostDb: 5,
    trim: { startThresholdDb: -38, maxSeconds: 1.95, fadeOut: 0.12 },
    prompt: 'large suspended empty steel cargo container resonating, rounded deep hollow metal drum hum and a loose panel shudder, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightClamp', file: 'oneshot-freight-clamp.mp3', category: 'oneshot', loop: false,
    duration: 0.83, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 0.83, fadeOut: 0.12 },
    prompt: 'industrial crane giant steel docking clamp slamming shut, two-part clank with a bass thunk, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightBuckle', file: 'oneshot-freight-buckle.mp3', category: 'oneshot', loop: false,
    duration: 1.23, promptInfluence: 0.65, mono: true, bassBoostDb: 5,
    trim: { startThresholdDb: -38, maxSeconds: 1.23, fadeOut: 0.12 },
    prompt: 'tall steel shelving twisting and buckling under stress, tearing metal groan ending in fast sharp snaps, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightSettle', file: 'oneshot-freight-settle.mp3', category: 'oneshot', loop: false,
    duration: 2.4, promptInfluence: 0.65, mono: true, bassBoostDb: 2,
    trim: { startThresholdDb: -38, maxSeconds: 2.4, fadeOut: 0.12 },
    prompt: 'loose small metal freight parts bouncing across concrete, short rolling clatter gradually settling to silence, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightShelf', file: 'oneshot-freight-shelf.mp3', category: 'oneshot', loop: false,
    duration: 0.92, promptInfluence: 0.65, mono: true, bassBoostDb: 3,
    trim: { startThresholdDb: -38, maxSeconds: 0.92, fadeOut: 0.12 },
    prompt: 'loose metal canisters on a thin steel shelf lightly vibrating against one another after a tremor, brief delicate rattle, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightShift', file: 'oneshot-freight-shift.mp3', category: 'oneshot', loop: false,
    duration: 2.5, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 2.5, fadeOut: 0.12 },
    prompt: 'a heavy steel beam shifting under pressure in the hull of a deep underwater station, long low metallic groan ending with a muted deep bump, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightDrop', file: 'oneshot-freight-drop.mp3', category: 'oneshot', loop: false,
    duration: 1.45, promptInfluence: 0.65, mono: true, bassBoostDb: 3,
    trim: { startThresholdDb: -38, maxSeconds: 1.45, fadeOut: 0.12 },
    prompt: 'single metal tool falling from a workbench onto concrete with two small bounces then silence, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightStrain', file: 'oneshot-freight-strain.mp3', category: 'oneshot', loop: false,
    duration: 0.8, promptInfluence: 0.65, mono: true, bassBoostDb: 3,
    trim: { startThresholdDb: -38, maxSeconds: 0.8, fadeOut: 0.12 },
    prompt: 'single short heavy lamp suspension chain stretching under tension, stressed links click and squeak, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightHousing', file: 'oneshot-freight-housing.mp3', category: 'oneshot', loop: false,
    duration: 1.4, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 1.4, fadeOut: 0.12 },
    prompt: 'heavy steel work lamp smashing onto concrete, sharp deep hollow metal impact with brief glass tinkle, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightVent', file: 'oneshot-freight-vent.mp3', category: 'oneshot', loop: false,
    duration: 0.76, promptInfluence: 0.65, mono: true, bassBoostDb: 3,
    trim: { startThresholdDb: -38, maxSeconds: 0.76, fadeOut: 0.12 },
    prompt: 'pneumatic dump valve snapping open, clunk and short sharp expulsion of compressed air, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightBin', file: 'oneshot-freight-bin.mp3', category: 'oneshot', loop: false,
    duration: 1.7, promptInfluence: 0.65, mono: true, bassBoostDb: 6,
    trim: { startThresholdDb: -38, maxSeconds: 1.7, fadeOut: 0.12 },
    prompt: 'heavy empty industrial steel container falling into a hollow metal hopper, one huge blunt metallic boom with rattling panels dying away, dry close recording, no reverb, no voices, no music',
  },
  {
    id: 'freightStatic', file: 'oneshot-freight-static.mp3', category: 'oneshot', loop: false,
    duration: 0.95, promptInfluence: 0.65, mono: true, bassBoostDb: 0,
    trim: { startThresholdDb: -38, maxSeconds: 0.95, fadeOut: 0.12 },
    prompt: 'a quiet empty handheld radio squelch opening, short uneven band limited static crackle then cuts out, dry close recording, no reverb, no voices, no music',
  },
  // ---- The cold open (openspec intro-cold-open): an open radio channel on black, and the call's cut-off ----
  {
    id: 'coldOpenStatic',
    file: 'bed-radio-static.mp3',
    category: 'bed',
    loop: true,
    duration: 12,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of an open long-range radio channel with nobody talking: soft steady hiss of radio static, faint crackle and occasional quiet electrical pops, slow gentle swells of interference, analog marine radio receiver, lo-fi, no voice, no speech, no music, no tones, no beeps, constant texture',
    mono: true,
  },
  {
    id: 'coldOpenSquelch',
    file: 'oneshot-radio-squelch.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.6,
    prompt:
      'single short harsh analog radio squelch burst as a transmission cuts out, a crackle of static that clips off abruptly into dead silence, walkie-talkie carrier dropping, dry, no voice, no music',
    mono: true,
  },
  // ---- The post-credits phone call (openspec post-credits-topside-call D8): registered in src/audio/sounds/cinematic.ts.
  // Its call-end tone is rendered (scripts/cinematic-audio-render.ts): this generator makes beeps as one long tone. ----
  {
    id: 'topsidePhoneBuzz',
    file: 'oneshot-phone-buzz.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'a single burst of a smartphone vibrating face up on a hard wooden coffee table, one buzz under a second long, the phone rattling against the wood, close microphone, quiet dry room, no ringtone, no beeps, no music, no voice',
    mono: true,
  },
  {
    id: 'topsidePhoneSpeaker',
    file: 'oneshot-phone-speaker.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.5,
    promptInfluence: 0.6,
    prompt:
      'a fingertip tapping a smartphone glass screen on a table and the faint click of the speakerphone coming on, a soft line hiss opening up, very short, close, dry, no ringtone, no music, no voice',
    mono: true,
  },
  // ---- Room ambient beds (10 presets authored in src/data/episodes/ep01/levels/slice01/rooms/) ----
  {
    id: 'hull_hum',
    file: 'bed-hull-hum.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone inside a pressurized deep-sea steel research station hull, deep warm sub-bass ocean pressure outside thick steel walls, distant steady ship ventilation and generator vibration, subtle pressurized air circulation, dark industrial sci-fi horror atmosphere, no music, no voice, no melody, constant steady texture',
  },
  {
    id: 'commons_murmur',
    file: 'bed-commons-murmur.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet retro-industrial underwater station crew lounge and galley, gentle overhead HVAC airflow, distant soft refrigerator and kitchen equipment hum, warm enclosed hall acoustics, faint steel hull settling, no music, no speech, no voices, no melody, constant steady bed',
  },
  {
    id: 'lab_hum',
    file: 'bed-lab-hum.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a sterile underwater biological research laboratory, clean HEPA air filtration airflow, soft electronic cooling fans, subtle low hum of glass containment pumps and lab instruments, tense clinical sci-fi atmosphere, no music, no voice, no beeps, constant steady loop',
  },
  {
    id: 'hull_groan',
    file: 'bed-hull-groan.mp3',
    category: 'bed',
    loop: true,
    duration: 20,
    promptInfluence: 0.45,
    prompt:
      'seamless dark ambient bed of a deep-sea steel maintenance corridor under extreme ocean depth pressure, heavy low-frequency abyssal water rumble through metal bulkheads, faint tense metallic structural vibration, claustrophobic drafty air hum, survival horror atmosphere, no music, no voice, no sudden loud bangs, constant steady loop',
  },
  {
    id: 'office_hvac',
    file: 'bed-office-hvac.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet 1980s retro corporate security office inside an underwater facility, steady low overhead HVAC air conditioning vent hum, soft computer server and monitor fan whirr, subtle dry interior acoustics, muted background fluorescent hum, no music, no voice, no keyboard typing, constant steady loop',
  },
  {
    id: 'med_beeps',
    file: 'bed-med-bay.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet dimly lit medical bay on an underwater research station, sterile cleanroom ventilation airflow, soft medical refrigerator and diagnostic equipment hum, faint pressurized air whisper, eerie quiet hospital atmosphere, no music, no voice, no loud alarms, constant steady loop',
  },
  {
    id: 'water_drip',
    file: 'bed-flooded-tunnel.mp3',
    category: 'bed',
    loop: true,
    duration: 20,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of a dark flooded underground steel maintenance tunnel deep under the ocean, gentle dark water lapping and rippling softly against metal walls, sparse echoing water drips into standing puddles, heavy muffled underwater hull pressure rumble, cavernous damp acoustics, no music, no voice, constant steady loop',
  },
  {
    id: 'pipes_knock',
    file: 'bed-valve-room.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of an industrial pressurized water valve and pump room in an underwater facility, steady rushing water flowing through thick steel pipes, deep rhythmic mechanical pump vibration, subtle steam and pressure valve hiss, enclosed metallic acoustics, no music, no voice, constant steady loop',
  },
  {
    id: 'hydro_misters',
    file: 'bed-hydro-misters.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a humid enclosed sci-fi hydroponics greenhouse bay, gentle warm circulating grow-room HVAC ventilation airflow, subtle low grow-light fixture hum, damp enclosed greenhouse air without loud spraying water, calm working atmosphere, no music, no voice, no birds, constant steady loop',
  },
  {
    id: 'dive_drip',
    file: 'bed-dive-bay.mp3',
    category: 'bed',
    loop: true,
    duration: 20,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of a cavernous deep-sea diving moon pool chamber, dark cold ocean water gently sloshing and lapping inside an open concrete and steel pool, soft echoing condensation drips, deep muffled underwater ocean surge, heavy pressurized chamber hum, no music, no voice, constant steady loop',
  },

  // ---- Positional / emitter loops (upgrade DemoRoomAudio & level emitters) ----
  {
    id: 'ventFan',
    file: 'emitter-vent-fan.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of an industrial metal wall ventilation duct exhaust fan spinning steadily, rushing air through steel grille slats, soft rhythmic mechanical motor hum and gentle blade flutter, no music, no voice',
  },
  {
    id: 'fluorescentBuzz',
    file: 'emitter-fluorescent-buzz.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.55,
    prompt:
      'close-up seamless loop of an aging overhead fluorescent tube light ballast humming and buzzing electrically with subtle occasional tiny filament crackle, raw realistic electrical sound, no music, no voice',
  },
  {
    id: 'waterRumble',
    file: 'emitter-water-rumble.mp3',
    category: 'emitter',
    loop: true,
    duration: 14,
    promptInfluence: 0.45,
    prompt:
      'seamless loop of deep abyssal ocean water pressure rumbling heavily against a thick reinforced underwater viewing window, dark muffled underwater current and subtle deep bubble turbulence, low sub-bass weight, no music, no voice',
  },
  {
    id: 'consoleHum',
    file: 'emitter-console-hum.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of a vintage 1980s industrial computer terminal and CRT monitor humming softly, quiet internal cooling fan airflow and warm analog electronics power supply hum, no beeps, no music, no voice',
  },

  // ---- Environmental spatial one-shots (paced by AmbienceDirector & DemoRoomAudio) ----
  {
    id: 'hullGroan_1',
    file: 'oneshot-hull-groan-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5.5,
    promptInfluence: 0.55,
    prompt:
      'deep eerie submarine steel hull groaning slowly under immense deep-ocean water pressure, resonant bending metal bulkhead stress creak, heavy sub-bass weight fading out naturally, sci-fi horror ambience foley, no music, no voice',
  },
  {
    id: 'hullGroan_2',
    file: 'oneshot-hull-groan-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.5,
    promptInfluence: 0.55,
    prompt:
      'distant muffled metallic hull pressure shift and slow low-pitched structural steel groan inside a deep underwater station, subtle stick-slip metal torsion, natural dark decay, no music, no voice',
  },
  {
    id: 'metalKnock_1',
    file: 'oneshot-metal-knock-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'distant heavy muffled metallic clank and bulkhead knock echoing down an empty steel ship corridor, single thermal pipe expansion bang with dark metallic decay, no music, no voice',
  },
  {
    id: 'metalKnock_2',
    file: 'oneshot-metal-knock-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.6,
    prompt:
      'two subtle distant hollow metal pipe knocks in an underwater industrial facility, muffled heavy steel resonance fading into silence, realistic environmental foley, no music, no voice',
  },
  {
    id: 'creak_1',
    file: 'oneshot-creak-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.0,
    promptInfluence: 0.6,
    prompt:
      'subtle realistic metallic ceiling beam creak in a pressurized steel corridor, slow dry metal-on-metal tension groan, short natural tail, no music, no voice',
  },
  {
    id: 'creak_2',
    file: 'oneshot-creak-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.6,
    prompt:
      'short quiet steel bulkhead hinge and frame stress creak inside an old ship compartment, dry industrial metal groan, natural decay, no music, no voice',
  },
  {
    id: 'drip_1',
    file: 'oneshot-drip-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.65,
    prompt:
      'single crisp realistic water droplet falling into a shallow puddle inside a damp metal tunnel, clean resonant plink with brief wet room reflection, no music, no voice',
  },
  {
    id: 'drip_2',
    file: 'oneshot-drip-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.65,
    prompt:
      'two quick quiet condensation water drips landing on wet steel grating and puddle in a cavernous underwater tunnel, realistic foley, no music, no voice',
  },
  {
    id: 'pressurePing',
    file: 'oneshot-pressure-ping.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.55,
    prompt:
      'distant muffled deep-sea acoustic sonar ping heard faintly through a thick submarine steel hull underwater, lonely eerie underwater echo fading away, no music, no voice',
  },
  {
    id: 'distantMoan',
    file: 'oneshot-distant-moan.mp3',
    category: 'oneshot',
    loop: false,
    duration: 6.5,
    promptInfluence: 0.5,
    prompt:
      'eerie distant deep-ocean resonant moan from an enormous unseen creature far outside an underwater research station, heavily muffled through deep dark water and steel hull, low ominous sub-bass swell, no music, no voice',
  },
  {
    id: 'medBeep',
    file: 'oneshot-med-beep.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.6,
    promptInfluence: 0.65,
    prompt:
      'quiet clinical medical diagnostic monitor double soft electronic pulse beep in a quiet sterile hospital room, subtle muffled hospital equipment telemetry, no loud alarm, no music, no voice',
  },
  // Dock checkpoint (dock-checkpoint spec): the walk-through metal detector arch and the guard's hand wand.
  {
    id: 'archPass',
    file: 'oneshot-arch-pass.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.7,
    mono: true,
    prompt:
      'single short soft two-tone electronic confirmation chime from a walk-through airport security metal detector, clean and friendly, slight metal room reverb, no alarm, no music, no voice',
  },
  {
    id: 'archAlarm',
    file: 'oneshot-arch-alarm.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.6,
    promptInfluence: 0.7,
    mono: true,
    prompt:
      'walk-through airport security metal detector alarm, a fast repeating electronic warning beep for about one second, loud but not harsh, slight metal room reverb, no siren, no music, no voice',
  },
  // The shipped file is a take cut by hand to its first two beeps (regenerating needs the same cut):
  //   ffmpeg -i raw.mp3 -t 0.25 -af "afade=t=out:st=0.235:d=0.015" -c:a libmp3lame -b:a 96k oneshot-wand-beep.mp3
  {
    id: 'wandBeep',
    file: 'oneshot-wand-beep.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.7,
    mono: true,
    prompt:
      'two short soft electronic beeps from a handheld security metal detector wand, a brief beep then a second brief beep with silence between them, quiet, close and dry, no continuous tone, no whine, no hum, no alarm, no music, no voice',
  },
  // Dive bay launch hall (rebuild-dive-bay, dive-bay spec): the `launch_bay` bed and the trunk secure event.
  {
    id: 'ambLaunchBay',
    file: 'bed-launch-bay.mp3',
    category: 'bed',
    loop: true,
    duration: 20,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a large clean steel submersible launch hall inside a deep-sea research station, steady low hydraulic power pack hum, faint water moving and lapping deep inside a narrow steel shaft below the floor, distant ventilation airflow, calm working atmosphere, no music, no voice, no melody, constant steady loop',
  },
  {
    id: 'winchClunk',
    file: 'oneshot-winch-clunk.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'single heavy deep metallic clunk of an industrial steel hoist winch lock engaging, followed by a brief low taut steel cable tension creak, inside a large metal hall with light reverb, slow heavy machinery foley, no rapid clicking, no music, no voice',
  },
  {
    id: 'trunkChirp',
    file: 'oneshot-trunk-chirp.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.7,
    prompt:
      'short industrial two-tone electronic warning chirp, two clean notes high then low, from a wall speaker in a large steel hall, slight reverb, not a siren, no music, no voice',
  },
  {
    id: 'trunkHatch',
    file: 'oneshot-trunk-hatch.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.5,
    promptInfluence: 0.55,
    prompt:
      'hydraulic rams whine steadily as a heavy steel pressure hatch slowly swings shut over four seconds, ending in a deep metallic clunk and a latch locking, large metal hall reverb, no music, no voice',
  },
  {
    id: 'trunkVent',
    file: 'oneshot-trunk-vent.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.0,
    promptInfluence: 0.6,
    prompt:
      'short pressurised air vent hiss tapering off quickly, followed by a few water drips into a steel shaft, metal hall reverb, no music, no voice',
  },
  {
    id: 'leakHiss',
    file: 'oneshot-leak-hiss.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'thin irregular hissing steam leak from a pipe joint in a narrow dark metal corridor, two to three seconds, with a faint drip, close and dry, no music, no voice',
  },
  // Supply sub docking (intro-sequence spec, fix-supply-sub-docking): muffled underwater through the station hull.
  // The raw takes are nearly all 60-150 Hz and vanish under the theme, so the shipped files are cut from them
  // (raw: ../audio-src/ambience/*.raw.mp3). Regenerating overwrites the cut: save each filter graph below to a file
  // and run its command from public/assets/audio, with the raw take as the first input.
  //   subPass (adds harmonics of the propulsion hum, 150-900 Hz):
  //   ffmpeg -i ../../../../audio-src/ambience/oneshot-sub-pass.raw.mp3 -/filter_complex pass.filter -c:a libmp3lame -b:a 128k ambience/oneshot-sub-pass.mp3
  //     [0:a]aformat=channel_layouts=stereo,asplit=2[base][low];
  //     [base]highpass=f=35,volume=-5dB[b];
  //     [low]highpass=f=50,lowpass=f=160,volume=22dB,asoftclip=type=tanh,highpass=f=180,highpass=f=180,lowpass=f=900,volume=-11dB[harm];
  //     [b][harm]amix=inputs=2:duration=first:normalize=0,lowpass=f=2500,acompressor=threshold=-22dB:ratio=2.5:attack=20:release=250,volume=10.5dB,alimiter=limit=-6.6dB:attack=5:release=120:level=false
  //   subClamp (harmonics, plus clunks and hydraulic hiss from the door and knock clips; lock lands 2 s in):
  //   ffmpeg -i ../../../../audio-src/ambience/oneshot-sub-clamp.raw.mp3 -i doors/door-bulkhead-close.mp3 -i ambience/oneshot-metal-knock-2.mp3 \
  //     -i doors/door-pressure-open.mp3 -/filter_complex clamp.filter -c:a libmp3lame -b:a 128k ambience/oneshot-sub-clamp.mp3
  //     [0:a]aformat=channel_layouts=stereo,asplit=2[base][low];
  //     [base]highpass=f=35,volume=-14dB[b];
  //     [low]highpass=f=50,lowpass=f=160,volume=26dB,asoftclip=type=tanh,highpass=f=180,highpass=f=180,lowpass=f=900,volume=-19dB[harm];
  //     [1:a]aformat=channel_layouts=stereo,asetrate=35280,aresample=44100,lowpass=f=2400,asplit=2[s1][s2];
  //     [s1]adelay=270:all=1,volume=-4dB[c1];
  //     [s2]adelay=1920:all=1,volume=0dB[c3];
  //     [2:a]aformat=channel_layouts=stereo,asetrate=35280,aresample=44100,lowpass=f=2000,asplit=2[k1][k2];
  //     [k1]adelay=1150:all=1,volume=-2dB[c2];
  //     [k2]adelay=2450:all=1,volume=-5dB[c4];
  //     [3:a]aformat=channel_layouts=stereo,highpass=f=600,lowpass=f=3200,asplit=2[h1][h2];
  //     [h1]atempo=0.65,afade=t=in:d=0.25,adelay=100:all=1,volume=-13dB[hiss1];
  //     [h2]atempo=0.8,adelay=2350:all=1,volume=-16dB[hiss2];
  //     [b][harm][c1][c2][c3][c4][hiss1][hiss2]amix=inputs=8:duration=first:normalize=0,lowpass=f=3500,acompressor=threshold=-22dB:ratio=3.5:attack=6:release=180,volume=13.5dB,alimiter=limit=-6.6dB:attack=4:release=90:level=false,afade=t=out:st=2.8:d=2.4:curve=qsin
  {
    id: 'subPass',
    file: 'oneshot-sub-pass.mp3',
    category: 'oneshot',
    loop: false,
    duration: 10.5,
    promptInfluence: 0.55,
    prompt:
      'deep heavily muffled underwater submarine gliding slowly into dock outside a thick steel research station hull, low sub-bass propulsion hum and slow propeller water displacement swelling gradually then easing to a stop, heard dimly through deep ocean water and thick pressure glass, dark realistic underwater foley, no bright highs, no sonar ping, no music, no voice',
  },
  {
    id: 'subClamp',
    file: 'oneshot-sub-clamp.mp3',
    category: 'oneshot',
    loop: false,
    duration: 6.0,
    promptInfluence: 0.6,
    prompt:
      'heavily muffled underwater hydraulic docking clamps closing and locking onto a submarine hull outside a deep-sea steel station, two seconds of low submerged hydraulic servo groan followed by heavy dull muffled steel thuds and a deep resonant sub-bass settle into underwater silence, heard through thick hull plating, no bright metallic ringing, no music, no voice',
  },
  // Hydroponics wing (hydroponics-misters-audio-and-crew): room beds, mister bursts, positional equipment loops, reactive alarm, interactions.
  {
    id: 'ambHydroVestibule',
    file: 'bed-hydro-vestibule.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a clean industrial biosecurity airlock vestibule in an underwater research station, steady filtered cleanroom air curtain and gentle overhead HEPA ventilation airflow, faint stainless steel room acoustics, calm sterile atmosphere, no music, no voice, no alarms, constant steady loop',
  },
  {
    id: 'ambHydroSeedLab',
    file: 'bed-hydro-seed-lab.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet sterile botanical seed propagation laboratory inside an underwater station, soft steady cooling hum of germination incubators and cold-storage seed vault, gentle cleanroom air circulation, crisp quiet glass-walled lab acoustics, no music, no voice, no beeps, constant steady loop',
  },
  {
    id: 'ambHydroPlantRoom',
    file: 'bed-hydro-plant-room.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of an industrial hydroponics nutrient mixing and climate control plant room inside an underwater facility, steady warm low mechanical compressor hum, gentle fluid circulation through pressurized plastic and steel pipes, subtle exhaust fan airflow, enclosed tiled utility room acoustics, no music, no voice, no loud bangs, constant steady loop',
  },
  {
    id: 'ambHydroStoreroom',
    file: 'bed-hydro-storeroom.mp3',
    category: 'bed',
    loop: true,
    duration: 14,
    promptInfluence: 0.45,
    prompt:
      'seamless quiet ambient room tone of a small enclosed utility storeroom inside a deep-sea station, very soft distant muffled station ventilation hum behind thick walls, still intimate enclosed air, calm quiet atmosphere, no music, no voice, no water spray, constant steady loop',
  },
  {
    id: 'misterValve_1',
    file: 'oneshot-mister-valve-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.9,
    promptInfluence: 0.65,
    prompt:
      'crisp realistic mechanical brass solenoid irrigation valve clicking open with a brief pressurized water line thump and initial micro-hiss, greenhouse overhead misting rail foley, light hall reverb, no music, no voice',
  },
  {
    id: 'misterValve_2',
    file: 'oneshot-mister-valve-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.9,
    promptInfluence: 0.65,
    prompt:
      'short realistic industrial pneumatic water solenoid valve snapping open with a subtle metallic clack and sudden pressure release into a pipe, hydroponic mister rail foley, light room reverb, no music, no voice',
  },
  {
    id: 'misterSpray_1',
    file: 'oneshot-mister-spray-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.6,
    prompt:
      'realistic fine high-pressure greenhouse misting nozzles spraying a soft steady cloud of atomized water mist for three seconds then tapering off cleanly as the valve closes, crisp airy water aerosol hiss in a large metal-and-glass grow hall, no loud splash, no music, no voice',
  },
  {
    id: 'misterSpray_2',
    file: 'oneshot-mister-spray-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.6,
    prompt:
      'realistic overhead hydroponic fine-mist sprayers hissing steadily with delicate pressurized water vapor for three seconds before smoothly shutting off with a faint valve click, humid indoor greenhouse acoustics, no rainstorm, no music, no voice',
  },
  {
    id: 'misterSputter',
    file: 'oneshot-mister-sputter.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.65,
    prompt:
      'faulty greenhouse overhead water misting nozzle sputtering with two quick pressurized coughs and a brief uneven aerosol mist hiss before cutting off with a dry solenoid click, realistic hydroponics foley, light hall reverb, no music, no voice',
  },
  {
    id: 'hydroTrickle',
    file: 'emitter-hydro-trickle.mp3',
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of gentle recirculating water trickling and softly gurgling through shallow indoor hydroponic grow troughs and plastic drain pipes, calm continuous indoor water flow, quiet and steady, no loud waterfall, no music, no voice',
  },
  {
    id: 'dehumidifierHum',
    file: 'emitter-dehumidifier-hum.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of an industrial commercial dehumidifier and HVAC air handler running steadily, low rhythmic compressor hum and steady blower fan airflow through metal louver vents, realistic utility room machinery, no alarm, no music, no voice',
  },
  {
    id: 'fertigationPump',
    file: 'emitter-fertigation-pump.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of a quiet industrial hydroponic liquid dosing pump and slow vertical tank agitator motor churning nutrient solution inside a large polyethylene tank, gentle rhythmic low motor pulse and muffled fluid circulation, no loud splash, no music, no voice',
  },
  {
    id: 'kettleSimmer',
    file: 'emitter-kettle-simmer.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.55,
    prompt:
      'close-up seamless loop of a small countertop stainless electric kettle gently simmering on keep-warm, very soft delicate bubbling water murmur and faint warm steam whisper, cozy quiet room foley, no whistle, no music, no voice',
  },
  {
    id: 'humidityAlarm',
    file: 'oneshot-humidity-alarm.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.7,
    prompt:
      'soft industrial climate control panel humidity fault warning chirp, two short muted amber-alert electronic beeps from a wall-mounted dehumidifier cabinet in a tiled utility room, realistic subtle telemetry alert, not harsh, not a loud siren, no music, no voice',
  },
  {
    id: 'hydroDrip_1',
    file: 'oneshot-hydro-drip-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.9,
    promptInfluence: 0.65,
    prompt:
      'two soft realistic condensation water droplets falling off broad wet plant leaves onto damp steel floor grating in an indoor greenhouse bay, gentle crisp foliage drip foley, light hall reverb, no music, no voice',
  },
  {
    id: 'hydroDrip_2',
    file: 'oneshot-hydro-drip-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.9,
    promptInfluence: 0.65,
    prompt:
      'single realistic water drop dripping from an overhead hydroponic misting pipe onto a wet plastic plant tray and leaf, delicate indoor greenhouse foley with light natural tail, no music, no voice',
  },
  {
    id: 'hydroLogSign',
    file: 'oneshot-hydro-log-sign.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.1,
    promptInfluence: 0.7,
    prompt:
      'crisp 1980s industrial hydroponics workstation terminal confirmation chime, soft tactile key click followed by a warm clean ascending two-note electronic log-saved tone, close realistic office equipment foley, no music, no voice',
  },
  {
    id: 'hydroAlarmReset',
    file: 'oneshot-hydro-alarm-reset.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.7,
    prompt:
      'industrial climate control console button press followed by a solid mechanical relay clunk and a calm resolving descending-to-neutral electronic acknowledgment chime as a humidity fault alarm clears, realistic utility room foley, no music, no voice',
  },
  // ---- Flooded tunnel and pump room (openspec overhaul-flooded-tunnel) ----
  {
    id: 'waterSlosh',
    file: 'emitter-water-slosh.mp3',
    category: 'emitter',
    loop: true,
    duration: 6,
    promptInfluence: 0.55,
    prompt:
      'seamless loop of a person wading slowly through knee-deep murky standing water in a narrow steel maintenance tunnel, continuous gentle sloshing and water swirling around legs, soft wet drag, close perspective, no music, no voice, no footsteps on hard floor, constant steady texture',
  },
  {
    id: 'pipePour',
    file: 'emitter-pipe-pour.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.55,
    prompt:
      'seamless loop of water pouring steadily from a burst overhead steel pipe into a pool of standing water below, heavy splattering stream hitting the surface, churning bubbling water, metallic pipe resonance, enclosed concrete tunnel, no music, no voice, constant steady texture',
  },
  {
    id: 'waterLap',
    file: 'emitter-water-lap.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.5,
    prompt:
      'seamless loop of small ripples lapping softly against a steel wall in a flooded underground tunnel, quiet slow wet slaps and gurgles, very gentle, still water, no music, no voice, constant steady texture',
  },
  {
    id: 'pumpRoom',
    file: 'emitter-pump-room.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'seamless loop of old industrial water pumps running in a small steel pump room aboard an underwater station, deep rhythmic motor drone, valve chatter, water rushing through large pipes, low mechanical vibration, no music, no voice, constant steady texture',
  },
  {
    id: 'klaxon',
    file: 'emitter-klaxon.mp3',
    category: 'emitter',
    loop: true,
    duration: 4,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of an industrial emergency klaxon alarm horn inside a steel pump room, slow repeating two-second low harsh horn blasts, metallic room reverb, no music, no voice, constant steady repetition',
  },
  {
    id: 'sparkHiss_1',
    file: 'oneshot-spark-hiss-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1,
    promptInfluence: 0.6,
    prompt:
      'single small electrical spark falling into water and fizzling out, short sharp hiss and tiny sizzle, close, dry, no music, no voice',
  },
  {
    id: 'sparkHiss_2',
    file: 'oneshot-spark-hiss-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1,
    promptInfluence: 0.6,
    prompt:
      'a few hot electrical sparks dropping onto a wet surface and hissing briefly, quick crackling sizzle that dies away, close, no music, no voice',
  },
  {
    id: 'tubeStrike',
    file: 'oneshot-tube-strike.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.6,
    prompt:
      'a failing fluorescent tube light struggling to strike, ballast ticking and buzzing, two quick electric flutters then a steady hum, industrial ceiling fixture, no music, no voice',
  },
  {
    id: 'floodDoorSlam',
    file: 'oneshot-flood-door-slam.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'a heavy steel pressure door slamming shut with a deep hydraulic thud and metal clang while water rushes behind it, muffled slosh after the slam, sealed hatch locking, no music, no voice',
  },
  {
    id: 'valveTurn',
    file: 'oneshot-valve-turn.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.65,
    prompt:
      'a large rusted iron valve wheel being forced open by hand, heavy metal grinding and squealing as it turns two full turns, gritty ratcheting stem, a final clunk as it opens and water pressure rushing in the pipe, close, industrial pump room, no music, no voice',
  },
  {
    id: 'creatureCharge',
    file: 'oneshot-creature-charge.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.6,
    prompt:
      'a horrifying infected human creature shrieking as it charges, wet torn throat, raw guttural scream rising to a screech, splashing through water as it runs, echoing in a concrete tunnel, horror, no music',
  },
  // The blade creature's sustained raging roar as it charges down the R09 flooded hall, plus heavy stomp/kick water splashes (rig-necromorph).
  {
    id: 'creatureChargeRage',
    file: 'oneshot-creature-charge-rage.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 5.0,
    promptInfluence: 0.72,
    prompt:
      'continuous furious raging mutated horror monster snarling, roaring, and raspy guttural shrieking with violent aggression as it charges forward down an echoing wet concrete tunnel, feral wet throat bellows building to a savage rage roar, terrifying creature sound, no music, no human words',
  },
  {
    id: 'waterSplashStomp1',
    file: 'oneshot-water-stomp-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.7,
    prompt:
      'loud heavy violent splash of a massive creature stomping hard into knee-deep flooded tunnel water, big booming water impact and heavy bursting spray, crisp close splash inside a concrete corridor, no music, no voice',
  },
  {
    id: 'waterSplashStomp2',
    file: 'oneshot-water-stomp-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.7,
    prompt:
      'heavy powerful crash of a giant wet foot slamming down into deep standing water on a concrete floor, explosive churning splash and scattering water spray, loud raw foley, no music, no voice',
  },
  {
    id: 'waterSplashStomp3',
    file: 'oneshot-water-stomp-3.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.72,
    prompt:
      'loud crisp splashing stomp of a heavy boot slamming into knee-deep standing water in a concrete hallway, huge explosive splash spray and surging water waves, bright sharp wet foley, no music, no voice',
  },
  {
    id: 'waterSplashKick1',
    file: 'oneshot-water-kick-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'loud forceful splash of a heavy leg tearing upward out of knee-deep flooded water while sprinting, sharp sloshing surge and thrown water spray in a concrete corridor, crisp raw foley, no music, no voice',
  },
  {
    id: 'waterSplashKick2',
    file: 'oneshot-water-kick-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'violent rushing water churn and sharp kicking splash as a heavy foot rips out of deep standing water at high speed, energetic splashing spray in a flooded tunnel, raw foley, no music, no voice',
  },
  {
    id: 'doorPound',
    file: 'oneshot-door-pound.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'fists violently pounding on the far side of a heavy sealed steel pressure door, three hard banging hits, muffled by water, deep metallic thuds resonating through the hatch, horror, no music, no voice',
  },
  {
    id: 'creatureSeverShriek',
    file: 'oneshot-creature-sever-shriek.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.6,
    prompt:
      'a heavy steel door slamming shut and crunching through flesh and bone, wet snap, then an infected creature screaming in agony, an ear-splitting raw shriek that cracks and gurgles, very loud and close, horror, no music',
  },
  {
    id: 'ambushSting',
    file: 'oneshot-ambush-sting.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.5,
    promptInfluence: 0.6,
    prompt:
      'sudden horror movie jump scare stinger, a violent dissonant orchestral string stab with a huge metallic impact, then frantic shrieking violins and a pounding low drum pulse that fades, very loud, cinematic horror',
  },
  // The valve cutscene's slam (flooded-tunnel design D13): one hit, fired on the step that seals the door. The generated
  // impact lands about 0.03 s in; after generating, pad it so the impact sits at 0.9 s (the door's slide):
  //   ffmpeg -i raw.mp3 -af "adelay=870:all=1" -c:a libmp3lame -b:a 128k oneshot-flood-slam-hit.mp3
  // The Lab B score plays under it.
  {
    id: 'floodSlamHit',
    file: 'oneshot-flood-slam-hit.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.7,
    prompt:
      'horror film score stinger: a very short fast string and brass crescendo rising for under one second into a single enormous orchestral impact hit, huge low drum and metallic boom together, then a long ringing low tail that fades, one hit only, no repeats, cinematic, no voice',
  },
  // The elite's blades forcing the sealed R09-R10 door apart from the middle (r10_ambush).
  {
    id: 'doorPry',
    file: 'oneshot-door-pry.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'heavy steel sliding pressure door being forced apart from the middle by a monster, metal blades scraping and grinding in the seam, door leaves screeching open a little against straining hydraulics, groaning metal, close, industrial, horror, no music, no voice',
  },
  {
    id: 'alarmBlast',
    file: 'oneshot-alarm-blast.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'a very loud industrial emergency evacuation alarm klaxon blaring twice in a small steel pump room, harsh low horn, metallic room echo, no music, no voice',
  },
  {
    id: 'bodyDrip',
    file: 'oneshot-body-drip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.55,
    prompt:
      'water dripping and running off wet clothes and boots onto a steel deck after climbing out of water, brief patter of drips slowing down, close, no music, no voice',
  },
  // Station blackout (station-power spec): the drop's lockdown alarm, the mains failing, and the backup lamps.
  {
    id: 'lockdownAlarm',
    file: 'oneshot-lockdown-alarm.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.6,
    prompt:
      'one cycle of a heavy industrial emergency evacuation alarm in a deep-sea steel research station, loud deep two-tone klaxon horn with a hard attack, metallic resonant tail ringing through steel corridors, serious real emergency, no music, no voice, no synth beeps',
  },
  {
    id: 'powerDown',
    file: 'oneshot-power-down.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.55,
    prompt:
      'main power failing across a large underwater steel facility, heavy electrical relays clunking off one after another, big generators spooling down with a falling whine, fluorescent hum dying out into silence, a distant metallic thud, no music, no voice',
  },
  {
    id: 'stationShutdownSlam',
    file: 'oneshot-station-shutdown-slam.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.6,
    prompt:
      'massive industrial power failure in a huge steel warehouse: a heavy breaker relay slamming shut with a deafening metallic crack, a deep transformer thunk, then an electrical whine winding down to nothing, loud, dramatic, no music, no voice',
  },
  {
    id: 'backupHum',
    file: 'emitter-backup-hum.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.5,
    prompt:
      'seamless close-up loop of a low electrical mains ballast hum from an emergency backup lamp, steady 50 hertz buzz with a faint transformer whine, quiet, constant, no music, no voice, no clicks',
  },
  // The Lab B creature escaping through the vents (trim-lab-wing-encounters design D6): heard tearing off Lab B's grate
  // in the blackout, crawling along the ducts over R05 and R06, then kicking out R06's grate and landing.
  {
    id: 'ventCoverRip',
    file: 'oneshot-vent-cover-rip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a metal ceiling ventilation grate violently torn off its frame by a monster in the dark, screws shearing, sheet metal bending and screeching, the grate swinging and clanging on one hinge, close, horror, no music, no voice',
  },
  {
    id: 'ventCoverBurst',
    file: 'oneshot-vent-cover-burst.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.7,
    prompt:
      'a ceiling vent grate violently kicked out from inside the duct by a heavy monster, a single huge metal bang and a shriek of bending sheet metal, close, industrial, horror, no music, no voice',
  },
  {
    id: 'ductBang_1',
    file: 'oneshot-duct-bang-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a heavy creature crawling inside a sheet-metal ventilation duct above a ceiling, two slow heavy body-weight bangs, hollow metallic thuds and the duct flexing and booming, muffled through the ceiling, close, horror, no music, no voice',
  },
  {
    id: 'ductBang_2',
    file: 'oneshot-duct-bang-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a heavy creature crawling inside a sheet-metal ventilation duct above a ceiling, a single hard knock and a dent popping, hollow metallic thuds and the duct flexing and booming, muffled through the ceiling, close, horror, no music, no voice',
  },
  {
    id: 'ductBang_3',
    file: 'oneshot-duct-bang-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a heavy creature crawling inside a sheet-metal ventilation duct above a ceiling, three fast scrambling bangs moving along, hollow metallic thuds and the duct flexing and booming, muffled through the ceiling, close, horror, no music, no voice',
  },
  {
    id: 'ductBang_4',
    file: 'oneshot-duct-bang-4.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a heavy creature crawling inside a sheet-metal ventilation duct above a ceiling, a heavy lurching thump and a long metal groan, hollow metallic thuds and the duct flexing and booming, muffled through the ceiling, close, horror, no music, no voice',
  },
  {
    id: 'ductScrape_1',
    file: 'oneshot-duct-scrape-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'claws and a body dragging along the inside of a sheet-metal air duct, long metallic scraping and squealing, muffled through a ceiling, horror, no music, no voice',
  },
  {
    id: 'ductScrape_2',
    file: 'oneshot-duct-scrape-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'quick skittering claws scratching inside a metal ventilation duct overhead, short scrape and a hollow knock, muffled, horror, no music, no voice',
  },
  {
    id: 'creatureLand_1',
    file: 'oneshot-creature-land-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.7,
    prompt:
      'a heavy wet monster body dropping from a ceiling and slamming flat onto a steel deck plate floor, a deep thud with a flesh slap and metal ring, close, horror, no music, no voice',
  },
  {
    id: 'creatureLand_2',
    file: 'oneshot-creature-land-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.7,
    prompt:
      'a large creature landing hard on a metal floor from a height, heavy body impact, bones cracking, deck plating booming, close, horror, no music, no voice',
  },
  {
    id: 'grateClatter',
    file: 'oneshot-grate-clatter.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.7,
    prompt:
      'a metal ventilation grate falling from a ceiling and clattering onto a steel floor, bouncing twice and rattling to a stop, close, industrial, no music, no voice',
  },
  // overhaul-priya-r08-death D25/D31: the medbay intercom's switch and static, and the vitals monitor's steady beep.
  {
    id: 'intercomClick',
    file: 'oneshot-intercom-click.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.5,
    promptInfluence: 0.7,
    prompt:
      'a single hard click of an old intercom push-to-talk switch through a small wall loudspeaker, tiny speaker pop, dry, no music, no voice',
  },
  {
    id: 'intercomStatic',
    file: 'oneshot-intercom-static.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.65,
    prompt:
      'a short burst of loudspeaker static as a room intercom channel opens, harsh crackle and hiss that settles to a faint hum, small wall speaker, dry, no music, no voice',
  },
  {
    id: 'monitorBeep',
    file: 'oneshot-monitor-beep.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.5,
    promptInfluence: 0.75,
    prompt:
      'one single short clean electronic heart monitor beep, a pure soft sine tone, hospital vital signs monitor, one beep only, dry, no music, no voice',
  },
  // detail-r11-power-bay: R11 Power Bay switchgear breaker throw and continuous generator hum.
  {
    id: 'breaker_clunk',
    file: 'oneshot-breaker-clunk.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.7,
    prompt:
      'heavy industrial high voltage electrical switchgear breaker throwing shut, deep metallic mechanical clunk followed by a crisp spring latch snap and brief electrical contact arc hum, dry, close, no music, no voice',
  },
  {
    id: 'generator_hum',
    file: 'emitter-generator-hum.mp3',
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.55,
    prompt:
      'seamless steady hum of a large industrial electrical power generator and turbine running at speed inside a deep-sea steel power bay, low 60 hertz transformer drone and smooth mechanical turbine whirr, constant steady loop, no music, no voice',
  },
  {
    id: 'generatorPhase1',
    file: 'oneshot-generator-phase-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.55,
    prompt:
      'heavy industrial switchgear relay thump followed by a deep muffled low-frequency sub-bass turbine generator beginning to rumble and spool up inside a steel deep-sea power room, mechanical inertia, dark sci-fi facility, no music, no voice',
  },
  {
    id: 'generatorPhase2',
    file: 'oneshot-generator-phase-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.55,
    prompt:
      'heavy high-voltage power bus engagement clunk followed by a deeper, heavier layered twin industrial turbine generator rumble climbing in resonant low-end bass weight inside a pressurized steel power plant, no music, no voice',
  },
  {
    id: 'generatorPhase3',
    file: 'oneshot-generator-phase-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.0,
    promptInfluence: 0.55,
    prompt:
      'massive industrial breaker lock-in followed by full-load subsea power plant turbines reaching operating speed with a deep resonant sub-bass rumble and steady 60 hertz electrical transformer hum settling in, no music, no voice',
  },
  {
    id: 'heavyBulkheadOpen',
    file: 'oneshot-heavy-bulkhead-open.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.6,
    promptInfluence: 0.55,
    prompt:
      'massive heavy steel submarine bulkhead blast door slowly unlocking with a deep metallic latch clunk and pressurized hydraulic air release, then grinding slowly open on heavy steel tracks with resonant low-frequency weight and a final heavy mechanical stop thud, dark sci-fi industrial facility, no music, no voice',
  },
  {
    id: 'powerBayHum',
    file: 'emitter-power-bay-hum.mp3',
    category: 'emitter',
    loop: true,
    duration: 14,
    promptInfluence: 0.6,
    prompt:
      'loud deep resonant low-bass hum of massive industrial subsea electrical turbines and heavy high-voltage power transformers running at full load inside a steel generator hall, rich rumbling 60 hertz sub-bass drone with warm mechanical vibration and steady power-plant thrumming, seamless constant loop, no music, no voice',
  },
  // Terminal circuit-routing puzzle & physical power-cell dock (r11-terminal-puzzle-and-battery-swap).
  {
    id: 'terminalBoot',
    file: 'oneshot-terminal-boot.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.65,
    prompt:
      'vintage 1980s CRT computer monitor powering on with a crisp heavy rocker switch click, short high-voltage cathode tube degauss buzz and warm low phosphor hum settling in, retro sci-fi terminal boot, dry, no music, no voice',
  },
  {
    id: 'terminalSolved',
    file: 'oneshot-terminal-solved.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.65,
    prompt:
      'retro 1980s industrial computer terminal confirming circuit lock-in: crisp dual-tone digital relay confirmation chime followed by a solid electromechanical solenoid clack and brief warm power hum, clean retro sci-fi UI, no music, no voice',
  },
  {
    id: 'batteryLeverPull',
    file: 'oneshot-battery-lever-pull.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.1,
    promptInfluence: 0.65,
    prompt:
      'heavy industrial steel locking lever being pulled upward on a wall-mounted electrical battery dock: solid metallic latch release clack, stiff spring hinge creak and brisk mechanical detent stop, realistic dry foley, no music, no voice',
    mono: true,
  },
  {
    id: 'batteryDrop',
    file: 'oneshot-battery-drop.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.65,
    prompt:
      'heavy depleted industrial power cell battery pack detaching from a wall dock and dropping heavily onto a steel grating floor with a dense metallic housing thud, solid impact clatter and brief settling rattle, realistic foley, no music, no voice',
    mono: true,
  },
  {
    id: 'batteryPickup',
    file: 'oneshot-battery-pickup.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.9,
    promptInfluence: 0.65,
    prompt:
      'picking up a heavy chunky industrial metal-and-polymer battery canister off a steel trolley: solid metallic grip clunk, faint casing handle shift and subtle low electrical hum of a charged cell, realistic close-up foley, no music, no voice',
    mono: true,
  },
  {
    id: 'batteryInsert',
    file: 'oneshot-battery-insert.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.1,
    promptInfluence: 0.65,
    prompt:
      'heavy industrial battery pack sliding firmly into a tight steel wall receptacle: smooth metal rail slide, solid terminal seating thud and crisp high-current electrical contact buzz powering up, realistic dry foley, no music, no voice',
    mono: true,
  },
  {
    id: 'batteryLeverLock',
    file: 'oneshot-battery-lever-lock.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.65,
    prompt:
      'spring-loaded industrial steel locking lever snapping sharply downward to lock a battery dock closed: brisk mechanical snap, heavy metallic slam latch clank and solid locking pin click, realistic dry foley, no music, no voice',
    mono: true,
  },
  // R15a Departure Bay & 3-stage abyssal transit ride (r15a-train-ride-narrative).
  {
    id: 'trainDoorClose',
    file: 'oneshot-train-door-close.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'heavy industrial pressurized subway transit train sliding door closing with a crisp pneumatic air hiss, metallic slide along steel rails, and a firm solid mechanical latch lock clunk inside a steel cabin, realistic foley, no music, no voice',
  },
  {
    id: 'blastGateOpen',
    file: 'oneshot-blast-gate-open.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'massive armored subsea rail tunnel blast gate shutter retracting rapidly upward with heavy hydraulic pressure hiss, deep resonant steel track rumble, and solid upper lock thud, industrial sci-fi facility, no music, no voice',
  },
  {
    id: 'blastGateClose',
    file: 'oneshot-blast-gate-close.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.6,
    prompt:
      'massive armored subsea rail tunnel blast gate shutter slamming downward onto steel floor with deep heavy hydraulic descent, resonant metallic impact thud, and pressurized seal lock, industrial sci-fi facility, no music, no voice',
  },
  {
    id: 'trainPullout',
    file: 'oneshot-train-pullout.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.2,
    promptInfluence: 0.6,
    prompt:
      'interior perspective of an electric subsea industrial transit train car accelerating smoothly out of a station dock, rising low electric traction motor hum, heavy steel wheels rolling and clacking faster over rail joints, deep resonant cabin rumble, no music, no voice',
  },
  {
    id: 'trainTunnelCruise',
    file: 'emitter-train-tunnel-cruise.mp3',
    category: 'emitter',
    loop: true,
    duration: 8.0,
    promptInfluence: 0.6,
    prompt:
      'interior perspective of an electric industrial transit train cruising steadily through a deep pressurized underwater steel tunnel, smooth low electric motor drone, rhythmic muted steel rail wheel clack, and soft muffled tunnel air whoosh, seamless constant loop, no music, no voice',
  },
  {
    id: 'trainBrakeStop',
    file: 'oneshot-train-brake-stop.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5.0,
    promptInfluence: 0.6,
    prompt:
      'interior perspective of a heavy electric industrial transit train smoothly decelerating to a complete stop at a station dock, descending traction motor pitch, deep pneumatic air brake hiss, soft metallic brake shoe groan, and final gentle settle, no music, no voice',
  },
  {
    id: 'trainCommsRing',
    file: 'oneshot-train-comms-ring.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.7,
    prompt:
      'urgent retro-industrial two-tone electronic incoming radio hail chime ringing twice on a steel bulkhead comms terminal inside a quiet metal train cabin, crisp clear telemetry alert beep with subtle cabin reflection, no music, no voice',
  },
  {
    id: 'trainPowerDown',
    file: 'oneshot-train-power-down.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.8,
    promptInfluence: 0.7,
    prompt:
      'heavy industrial electric train traction power failure, loud high-voltage circuit breaker clunk tripping off followed by deep electric traction motor pitch winding down and shutting off inside an underwater steel tunnel, ominous power outage drop, no music, no voice',
  },
  {
    id: 'r16HorrorHit',
    file: 'oneshot-r16-horror-hit.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.2,
    promptInfluence: 0.75,
    prompt:
      'massive cinematic sci-fi horror low-end sub-bass impact hit and dark metallic hull slam reverberating in a cavernous concrete terminal, terrifying dread reveal stinger with deep echoing tail, no voice, no speech',
  },
  {
    id: 'r16MonsterRoar',
    file: 'oneshot-r16-monster-roar.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.0,
    promptInfluence: 0.75,
    prompt:
      'long terrifying close-range deep-sea abyssal juggernaut monster guttural roar and sustained echoing shriek inside a cavernous dark concrete terminal hall, massive organic predator bellow with deep sub-bass rumble and resonant reverb tail, raw scary creature sound, no music, no human voice',
  },
  {
    id: 'r16MonsterRoarBlackout',
    file: 'oneshot-r16-monster-roar-blackout.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5.5,
    promptInfluence: 0.78,
    prompt:
      'very long drawn-out ferocious angry close-range deep-sea abyssal juggernaut monster sustained guttural roar and extended violent raspy shriek inside a cavernous dark concrete hall, enraged massive organic predator bellow held for several seconds with heavy sub-bass rumble, snarling rage, and long echoing cavernous reverb tail, raw terrifying creature sound, no music, no human voice',
  },
  // Commons conversation murmur (in-world-audio: Conversation murmur). Played quietly from each talking group. Prompts that
  // ask for "quiet" came back near silent with a steady tone under them; ask for the speech, and let the game set level.
  {
    id: 'murmurA',
    file: 'emitter-murmur-a.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.4,
    prompt:
      'indoor walla, two people having a relaxed conversation across the room, natural human speech rhythm heard as indistinct mumbling, words cannot be made out, no music, no tones, no hum',
  },
  {
    id: 'murmurB',
    file: 'emitter-murmur-b.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.4,
    prompt:
      'indoor walla, a small group of three coworkers chatting in a break room, overlapping natural human voices heard as indistinct babble, words cannot be made out, no music, no tones, no hum',
  },
  {
    id: 'murmurC',
    file: 'emitter-murmur-c.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.4,
    prompt:
      'indoor walla, a man and a woman talking in low voices across a quiet lounge, natural human speech rhythm heard as indistinct mumbling, words cannot be made out, no music, no tones, no hum',
  },

  // ---- Living-station full pass: bespoke per-room stereo beds (living-station-audio) ----
  {
    id: 'dock_ring',
    file: 'bed-dock-ring.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a large pressurized underwater station docking bay hall with a moored supply submarine outside the hull, deep hollow steel chamber resonance, low ocean pressure against thick bulkheads, subtle steady airlock ventilation and distant gantry machinery hum, no music, no voices, constant steady bed',
  },
  {
    id: 'dock_walk',
    file: 'bed-dock-walk.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a narrow pressurized steel connecting corridor beside an underwater docking bay, warm steady overhead air duct flow, faint muffled sub-bay hydraulic hum behind bulkhead walls, deep ocean pressure undertone, no music, no voices, constant steady loop',
  },
  {
    id: 'dock_airlock',
    file: 'bed-dock-airlock.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone inside a tight sealed heavy steel submarine docking airlock chamber, pressurized air equalization whisper, faint rubber seal creak tension, deep muted abyssal water pressure outside the outer hatch, claustrophobic enclosed acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'obs_gallery',
    file: 'bed-obs-gallery.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet retro-industrial underwater observation gallery overlooking a sealed research lab behind thick glass, soft overhead briefing-room air conditioning, gentle wall-screen and console cooling hum, very faint muffled laboratory air filtration through thick observation glass, no music, no voices, constant steady loop',
  },
  {
    id: 'security_office',
    file: 'bed-security-office.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a 1980s retro industrial station security office, steady low CRT monitor bank and console electronics hum, soft office air conditioning vent, faint muted rack cooling fan, dry enclosed room acoustics, no music, no voices, no beeps, constant steady loop',
  },
  {
    id: 'armory',
    file: 'bed-armory.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a small sealed dry steel weapons armory vault inside an underwater station, hushed dead acoustic room air, very quiet locker climate dehumidifier hum, heavy quiet steel walls, tense stillness, no music, no voices, constant steady loop',
  },
  {
    id: 'surgery',
    file: 'bed-surgery.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a sterile ultra-quiet surgical operating room inside a deep-sea facility, crisp cleanroom positive-pressure air filtration whisper, subtle steady medical equipment standby hum, cold clinical tiled stillness, no music, no voices, no loud beeps, constant steady loop',
  },
  {
    id: 'power_bay',
    file: 'bed-power-bay.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of a vast deep-sea industrial power generator and switchgear hall, deep heavy 60Hz electrical transformer hum, massive subterranean turbine bay low-frequency resonance, subtle high-voltage switchgear vibration, cavernous steel acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'wet_vestibule',
    file: 'bed-wet-vestibule.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a damp industrial dive-bay changing vestibule and boot-wash room, subtle floor-drain trickle, steady dehumidifier ventilation airflow, faint muffled water resonance from the launch hall beyond the bulkhead, calm working acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'rov_workshop',
    file: 'bed-rov-workshop.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of an underwater diving ROV maintenance workshop, steady heavy battery charger transformer hum, faint overhead exhaust ventilation, subtle pressurized air-line readiness whisper, metallic workshop acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'sample_store',
    file: 'bed-sample-store.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a chilled deep-sea core sample cold-storage room, steady cold-store refrigeration compressor hum and circulating freezer evaporator fan, crisp chilly enclosed metal locker acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'admin_reception',
    file: 'bed-admin-reception.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet polished 1980s corporate reception lobby inside an underwater headquarters, smooth hushed central air conditioning, soft carpet and wood acoustic warmth, very faint distant office life murmur behind glass doors, no music, no intelligible speech, constant steady loop',
  },
  {
    id: 'admin_open_office',
    file: 'bed-admin-open-office.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a quiet carpeted 1980s corporate open-plan office, warm central HVAC airflow, gentle hum of desktop computer terminals and fluorescent lighting, soft carpeted acoustics of a calm working floor, no music, no voices, no loud typing, constant steady loop',
  },
  {
    id: 'directors_office',
    file: 'bed-directors-office.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of a private hushed corporate executive office with heavy carpet and wood bookshelves inside an underwater facility, ultra-quiet dampened air conditioning whisper, subtle prestige isolation and stillness, no music, no voices, constant steady loop',
  },
  {
    id: 'admin_boardroom',
    file: 'bed-admin-boardroom.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone of an enclosed glass-walled corporate boardroom with a large wood conference table, quiet balanced conference-room ventilation air, subtle wall-screen standby hum, intimate enclosed acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'security_booth',
    file: 'bed-security-booth.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone inside a cramped corporate security CCTV monitoring booth, close steady CRT monitor flyback hum and video switcher cooling fan whirr, tight small-booth acoustics, no music, no voices, constant steady loop',
  },
  {
    id: 'transit_boarding',
    file: 'bed-transit-boarding.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of an empty subterranean deep-sea monorail boarding station under emergency power, hollow vaulted concrete and steel platform, eerie cold draft from the dark rail tunnel bore, low electrical traction bus transformer hum, dark sci-fi horror atmosphere, no music, no voices, constant steady loop',
  },
  {
    id: 'transit_tunnel',
    file: 'bed-transit-tunnel.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape inside an abyssal undersea transit tunnel deep on the ocean floor, immense heavy low-frequency ocean current rumble and crushing hydrostatic water pressure outside thick glass and steel tunnel rings, dark claustrophobic horror tension, no music, no voices, constant steady loop',
  },
  {
    id: 'transit_dock',
    file: 'bed-transit-dock.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient soundscape of an abandoned dark underwater rail arrival dock on auxiliary power, hollow metallic platform acoustics, faint cooling rail traction hiss, damp cold tunnel air draft, uneasy horror stillness, no music, no voices, constant steady loop',
  },
  {
    id: 'transit_concourse',
    file: 'bed-transit-concourse.mp3',
    category: 'bed',
    loop: true,
    duration: 20,
    promptInfluence: 0.45,
    prompt:
      'seamless dark ambient soundscape of a massive cavernous abandoned underwater transit concourse hall, vast high steel truss echo, eerie slow cold air drafts through empty check-in booths, distant abyssal hull rumble, oppressive survival horror silence, no music, no voices, constant steady loop',
  },
  {
    id: 'transit_dispatch',
    file: 'bed-transit-dispatch.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.45,
    prompt:
      'seamless ambient room tone inside an abandoned glass-fronted rail dispatch control booth, faint dead radio receiver static hiss, low emergency console fan hum, cramped eerie glass-enclosed stillness, no music, no voices, constant steady loop',
  },
  {
    id: 'dead_station',
    file: 'bed-dead-station.mp3',
    category: 'bed',
    loop: true,
    duration: 18,
    promptInfluence: 0.45,
    prompt:
      'seamless dark ambient room tone of an evacuated underwater research station after main power blackout, dead ventilation silence, cold still indoor air with very faint deep ocean pressure through steel hull walls, eerie empty survival horror dread, no music, no voices, no fans, constant steady loop',
  },

  // ---- Living-station positional emitters (mono loops) ----
  {
    id: 'freezerHum',
    file: 'emitter-freezer-hum.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of a laboratory ultra-low temperature freezer compressor humming steadily with soft cold fan airflow, realistic scientific refrigeration hum, no music, no voice',
  },
  {
    id: 'cultureBubble',
    file: 'emitter-culture-bubble.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of a glass biological culture tank aerator gently bubbling underwater with a tiny soft circulation pump hum, clinical laboratory fluid sound, no music, no voice',
  },
  {
    id: 'ductHiss',
    file: 'emitter-duct-hiss.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.5,
    prompt:
      'close-up seamless loop of pressurized air hissing steadily from a ruptured industrial steel ventilation duct flange, continuous escaping compressed air draft, no music, no voice',
  },

  // ---- Living-station room-life foley one-shots (mono) ----
  {
    id: 'officeType1',
    file: 'oneshot-office-type-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.55,
    prompt:
      'brief natural burst of typing on a vintage 1980s mechanical computer keyboard in a quiet carpeted office, a few unhurried keystrokes ending with a return key click, realistic foley, no music, no voice',
  },
  {
    id: 'officeType2',
    file: 'oneshot-office-type-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.55,
    prompt:
      'short casual burst of retro tactile keyboard typing followed by a quick pause and two soft key taps in a quiet corporate office, realistic dry foley, no music, no voice',
  },
  {
    id: 'officePhone1',
    file: 'oneshot-office-phone-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.55,
    prompt:
      'single soft muted 1980s corporate desk telephone electronic chirp chime, polite low-volume office intercom ring once, realistic indoor foley, no music, no voice',
  },
  {
    id: 'officePhone2',
    file: 'oneshot-office-phone-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.6,
    promptInfluence: 0.55,
    prompt:
      'quiet two-pulse retro office desk phone alert chime heard across a carpeted room, understated corporate telephone tone, no music, no voice',
  },
  {
    id: 'officePrinter',
    file: 'oneshot-office-printer.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.2,
    promptInfluence: 0.55,
    prompt:
      'short mechanical cycle of a vintage 1980s office printer or photocopier feeding a single paper sheet with soft roller whirr and quiet paper slide, realistic office foley, no music, no voice',
  },
  {
    id: 'officeChair1',
    file: 'oneshot-office-chair-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.55,
    prompt:
      'subtle realistic squeak and creak of someone leaning back in an office swivel chair in a quiet corporate room, brief natural chair spring sound, no music, no voice',
  },
  {
    id: 'officeChair2',
    file: 'oneshot-office-chair-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.3,
    promptInfluence: 0.55,
    prompt:
      'brief soft shift of a padded leather conference room chair creaking gently as someone adjusts posture, realistic indoor foley, no music, no voice',
  },
  {
    id: 'paperRustle1',
    file: 'oneshot-paper-rustle-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.55,
    prompt:
      'crisp subtle sound of a person turning a page and shuffling a manila file folder on a wooden conference table, quiet office foley, no music, no voice',
  },
  {
    id: 'paperRustle2',
    file: 'oneshot-paper-rustle-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.55,
    prompt:
      'soft tap of squaring a small stack of printed papers neatly on an office desk, quiet realistic indoor foley, no music, no voice',
  },
  {
    id: 'relayClick1',
    file: 'oneshot-relay-click-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.0,
    promptInfluence: 0.55,
    prompt:
      'crisp mechanical click of an industrial electrical relay switch or CCTV monitor channel switcher snapping once inside a metal console, dry foley, no music, no voice',
  },
  {
    id: 'relayClick2',
    file: 'oneshot-relay-click-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.55,
    prompt:
      'double electrical contactor relay click with a tiny faint static tick inside an aging retro security console or departure board, realistic foley, no music, no voice',
  },
  {
    id: 'airlockHiss',
    file: 'oneshot-airlock-hiss.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.55,
    prompt:
      'brief pneumatic pressure equalization hiss from an underwater airlock valve or steel pressure manifold venting for two seconds then sealing shut with a soft clunk, realistic industrial foley, no music, no voice',
  },
  {
    id: 'gantryCreak',
    file: 'oneshot-gantry-creak.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.2,
    promptInfluence: 0.5,
    prompt:
      'slow heavy overhead steel gantry crane or high vaulted truss beam settling and creaking subtly inside a cavernous industrial hall, realistic structural metal groan, no music, no voice',
  },
  {
    id: 'railCreak',
    file: 'oneshot-rail-creak.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.8,
    promptInfluence: 0.5,
    prompt:
      'hollow metallic thermal contraction tick and distant steel rail groan echoing down an empty underground transit tunnel, eerie industrial foley, no music, no voice',
  },
  {
    id: 'surgicalPulse',
    file: 'oneshot-surgical-pulse.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.55,
    prompt:
      'very quiet soft pneumatic medical ventilator cycle breath hiss in an empty sterile hospital operating room, subtle clinical exhale sound, no music, no voice',
  },
  // ---- Episode 2 Port Wing Freight Storage (openspec ep02-freight-storage) ----
  {
    id: 'freightHallBed',
    file: 'bed-freight-hall.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.55,
    prompt:
      'seamless ambient room tone inside a large clean deep-sea industrial freight storage warehouse: steady cavernous ventilation airflow, subtle low electrical transformer hum, faint distant subsea hull pressure vibration, clean realistic atmosphere, no music, no voices, no sudden hits',
  },
  {
    id: 'freightFanLoop',
    file: 'emitter-freight-fan.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of a giant slow industrial ceiling fan turning high overhead in a big steel warehouse: a deep rhythmic whoomp of air at every broad blade pass, a steady low drone from its electric motor, a faint regular bearing tick, airy hall reverb, no music, no voice',
  },
  {
    id: 'freightHoistMotor',
    file: 'emitter-freight-hoist.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 6,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of a heavy overhead industrial gantry crane hoist travelling smoothly along steel I-beam rails: steady electric winch motor whirr, steel roller wheels rumbling lightly, subtle cable tension hum, no music, no voice',
  },
  {
    id: 'freightBoothHum',
    file: 'emitter-freight-booth.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.55,
    prompt:
      'seamless loop inside a clean industrial motor-control mezzanine booth: quiet steady electrical control panel hum, soft cooling fan air, subtle high-tech relay rack buzz, no music, no voice, no alarms',
  },
  {
    id: 'freightChuteHum',
    file: 'emitter-freight-chute.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.55,
    prompt:
      'seamless loop of hollow pneumatic air draft rushing gently inside a tall vertical steel reject chute and metal catch hopper, subtle sheet-metal vibration, realistic industrial foley, no music, no voice',
  },
  {
    id: 'freightEngineLoop',
    file: 'emitter-freight-engines.mp3',
    mono: true,
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.55,
    prompt:
      'seamless loop of heavy industrial machinery running steadily in a large warehouse plant room: big electric compressors and pump engines thrumming, belt drives whirring, a slow rhythmic mechanical chug, deep steady sub hum, busy and alive but even, no music, no voices, no alarms',
  },
  {
    id: 'freightGrilleDenied',
    file: 'oneshot-freight-grille-denied.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.2,
    promptInfluence: 0.7,
    prompt:
      'a heavy industrial security grille motor is commanded to open: a loud relay clack, the gear motor strains and grinds against a locked steel shutter, stalls with a hard thunk, then a harsh electronic access-denied buzzer, big warehouse reverb, no music, no voice',
  },
  {
    id: 'freightBackupOn',
    file: 'oneshot-freight-backup-on.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.4,
    promptInfluence: 0.6,
    prompt:
      'emergency backup power cutting in after a blackout in a large dark warehouse: a heavy relay clunk, a battery inverter whine rising and settling into a low steady hum, a single emergency lamp ballast buzzing on, hall reverb, no music, no voice',
  },
  {
    id: 'freightMachineLife1',
    file: 'oneshot-freight-machine-hiss.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.6,
    prompt:
      'a pneumatic valve on warehouse machinery venting a sharp hiss of air then a soft metallic clack, echoing in a big steel hall, realistic industrial foley, no music, no voice',
  },
  {
    id: 'freightMachineLife2',
    file: 'oneshot-freight-machine-clank.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.6,
    prompt:
      'a distant conveyor or roller line in a large warehouse clanking as a heavy steel tote drops onto it and rolls a short way, echoing hall, realistic industrial foley, no music, no voice',
  },
  {
    id: 'freightMachineLife3',
    file: 'oneshot-freight-machine-cycle.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.6,
    prompt:
      'a big compressor in a warehouse plant room cycling on: a contactor click, the motor spinning up with a rising hum and settling, echoing steel hall, realistic industrial foley, no music, no voice',
  },
  {
    id: 'freightRevealHit',
    file: 'oneshot-freight-reveal-hit.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.75,
    prompt:
      'a single horror film jump scare hit: a deep sub bass boom with a short harsh dissonant string scrape on top, cut sharp, decaying to silence in about one and a half seconds, no melody, no voice',
  },
  {
    id: 'freightShutterRoll',
    file: 'oneshot-freight-shutter-roll.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.7,
    prompt:
      'a steel roller shutter over a control room window rolling up on its electric motor: a motor whir, the slats rattling and clacking as they coil into the drum, ending with a soft clunk at the top, close and dry, no music, no voice',
  },
  {
    id: 'freightLampChainSnap',
    file: 'oneshot-freight-lamp-chain-snap.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.75,
    prompt:
      'a heavy steel chain holding a hanging industrial lamp snaps high up under a warehouse ceiling: a sharp metallic ping and twang of breaking links, a short electrical spark crackle, big hall echo, no music, no voice',
  },
  {
    id: 'freightLampCrash',
    file: 'oneshot-freight-lamp-crash.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.7,
    prompt:
      'a heavy enamel steel lamp falls and smashes onto a concrete warehouse floor: a loud metal clang and crunch, its glass bulb guard shattering, the chain rattling down after it, an electrical spark fizz and buzz, echoing hall, no music, no voice',
  },
  {
    id: 'freightDarkTension',
    file: 'bed-freight-dark-tension.mp3',
    category: 'bed',
    loop: true,
    duration: 16,
    promptInfluence: 0.55,
    prompt:
      'seamless loop of quiet eerie minimalist sci-fi horror tension music for searching a dark warehouse with a flashlight: very soft haunting low sub-bass synth drone, sparse subtle dark bowed metallic shimmer, uneasy suspenseful silence between swells, quiet and restrained, no percussion, no vocals',
  },
  {
    id: 'freightHullCreak1',
    file: 'oneshot-freight-hull-creak-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.0,
    promptInfluence: 0.55,
    prompt:
      'distant deep-sea structural steel warehouse roof truss slowly groaning and settling under ocean pressure overhead, subtle echoing industrial metal creak, no music, no voice',
  },
  {
    id: 'freightHullCreak2',
    file: 'oneshot-freight-hull-creak-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.8,
    promptInfluence: 0.55,
    prompt:
      'low hollow steel girder stress pop and short metallic resonance echoing from high overhead in a large underwater cargo warehouse, realistic structural foley, no music, no voice',
  },
  {
    id: 'freightGrilleRaise',
    file: 'oneshot-freight-grille-raise.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.65,
    prompt:
      'heavy industrial steel rolling security grille motor engaging and rattling loudly upward on steel chains, clattering metal slats rolling into overhead housing and locking open with a crisp mechanical clunk, no music, no voice',
  },
  {
    id: 'freightChuteWarn',
    file: 'oneshot-freight-chute-warn.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.65,
    prompt:
      'clean industrial freight chute warning signal: three crisp electronic two-tone alert chirps echoing lightly in a large warehouse before a drop gate releases, no voice, no music',
  },
  {
    id: 'freightBinCrash',
    file: 'oneshot-freight-bin-crash.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.6,
    promptInfluence: 0.7,
    prompt:
      'heavy empty steel freight bin dropping hard into a hollow steel catch hopper: loud echoing metallic bang and brief steel clatter that settles cleanly within one second, sharp punchy impact, no voice, no music',
  },
  {
    id: 'stalkerBodyCrunch1',
    file: 'oneshot-stalker-body-crunch-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'horrifying wet bone crunching and heavy skeletal snapping sound as a large predator bites and drags a body across a concrete warehouse floor, visceral horror foley echoing slightly, no music, no human speech',
  },
  {
    id: 'stalkerBodyCrunch2',
    file: 'oneshot-stalker-body-crunch-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'visceral sharp wet rib-crack and snapping bone fracture followed by a heavy damp dragging scrape on concrete, dark sci-fi horror creature foley, no music, no human voice',
  },
  {
    id: 'stalkerLowGrowl1',
    file: 'oneshot-stalker-low-growl-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.65,
    prompt:
      'deep sub-bass menacing blind alien predator throat growl, very low rumbling wet guttural exhale resonating quietly across a dark steel warehouse, terrifying horror monster sound, no music, no human voice',
  },
  {
    id: 'stalkerLowGrowl2',
    file: 'oneshot-stalker-low-growl-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'dark low-pitched subterranean monster growl with subtle wet rattling throat clicks, deep ominous lurking predator warning echoing faintly in a warehouse, no music, no speech',
  },
  {
    id: 'stalkerCatchRoar1',
    file: 'oneshot-stalker-catch-roar-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.7,
    prompt:
      'terrifying close-range guttural monster lunge roar: explosive deep sub-bass animalistic shriek and wet rasping beast bellow right in the listener face during a deadly attack, intense sci-fi horror creature vocal, no music, no human speech',
  },
  {
    id: 'stalkerCatchRoar2',
    file: 'oneshot-stalker-catch-roar-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.7,
    prompt:
      'ferocious close-up guttural alien predator kill roar: violent low throaty snarl erupting into a deafening ragged monster bellow as it strikes, visceral horror creature audio, no music, no human voice',
  },
  {
    id: 'freightBodyDrag',
    file: 'oneshot-freight-body-drag.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.4,
    promptInfluence: 0.72,
    prompt:
      'a heavy limp human body in a lab coat being dragged quickly across a concrete warehouse floor, wet fabric sliding through thick blood, boots scraping and knocking across concrete, tense gritty horror foley, no music, no voice',
  },
  {
    id: 'freightHopperScrape',
    file: 'oneshot-freight-hopper-scrape.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.8,
    promptInfluence: 0.72,
    prompt:
      'a heavy body and scratching hands dragged violently up a hollow sheet-metal industrial chute wall and tumbling down inside a deep metal hopper, echoing resonant steel bangs, wet thud and metallic clatter, horror foley, no music, no voice',
  },
  {
    id: 'freightCageSmash',
    file: 'oneshot-freight-cage-smash.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.74,
    prompt:
      'a heavy industrial steel wire-mesh rolling cargo cage violently smashed and shoved sideways across a concrete warehouse floor by a monster, loud metallic bang, rattling wire mesh, caster wheels screeching and slamming into steel racks, heavy bass impact, no music, no voice',
  },
  {
    id: 'freightRackCollapse1',
    file: 'oneshot-freight-rack-collapse-1.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.6,
    promptInfluence: 0.75,
    prompt:
      'a towering 5-meter steel industrial warehouse storage rack collapsing and crashing down violently onto a concrete floor, deafening shrieking twisted steel, massive sub-bass floor impact, dozens of heavy crates and metal drums cascading and clattering out across concrete, cinematic destruction foley, no music, no voice',
  },
  {
    id: 'freightRackCollapse2',
    file: 'oneshot-freight-rack-collapse-2.mp3',
    mono: true,
    category: 'oneshot',
    loop: false,
    duration: 3.6,
    promptInfluence: 0.75,
    prompt:
      'a huge heavy metal pallet shelving rack knocked over by a massive beast in an echoing warehouse, thunderous metallic crash, booming concrete floor slam, heavy plastic totes and steel drums tumbling and rolling loudly everywhere, heavy bass impact, no music, no voice',
  },
  {
    id: 'freightJumpScareStinger',
    file: 'oneshot-freight-jumpscare-stinger.mp3',
    mono: false,
    category: 'oneshot',
    loop: false,
    duration: 4.0,
    promptInfluence: 0.72,
    prompt:
      'terrifying survival horror jump scare music stinger, explosive sub-bass brass slam and violent dissonant screeching strings hitting instantly with a metallic industrial boom, pulsing frantic low tension tail fading into dread, Alien Isolation style horror cue, no voice, no speech',
  },

  // ---- Episode 2's Sub Descent (openspec ep02-sub-descent-cinematic D5, D9, D12): Josh's personnel sub descending to
  // the station. Registered in src/audio/sounds/cinematic.ts, so a play session never loads them. ----
  {
    // The deep sea heard through the hull, under the motor and the water (ep02-sub-descent-cinematic D9, task 13.8).
    id: 'subDeepAmbience',
    file: 'bed-sub-deep-sea.mp3',
    category: 'bed',
    loop: true,
    duration: 26,
    promptInfluence: 0.5,
    loopCrossfade: 2,
    prompt:
      'seamless loop of the deep ocean heard from inside a small submersible far below the surface: a vast low subsonic pressure drone, slow distant whale-like groans and far-off resonant tones very faint and far away, soft deep water rumble, dark and enormous and calm, constant, no motor, no clicks, no beeps, no sonar ping, no bubbles, no music, no voice',
  },
  {
    id: 'subMotorHum',
    file: 'bed-sub-motor-hum.mp3',
    category: 'bed',
    loop: true,
    duration: 24,
    promptInfluence: 0.5,
    loopCrossfade: 1.5,
    prompt:
      'seamless loop inside the small cramped steel cabin of a deep-sea personnel submersible: the steady electric hum of its thruster motors through the hull, an audible low mechanical drone with a soft electric motor whine on top, a very slow subtle swell in pitch, gentle cabin air fan hiss, constant and even, no clicks, no beeps, no sonar, no music, no voice',
  },
  {
    id: 'subHullWater',
    file: 'bed-sub-hull-water.mp3',
    category: 'bed',
    loop: true,
    duration: 24,
    promptInfluence: 0.45,
    prompt:
      'seamless loop of ocean water streaming and rushing over the outside of a small submersible hull as it descends, heard from inside the cabin: a steady muffled whooshing flow of water against steel, soft swirling turbulence and gentle gurgling wash, continuous, no bubbles popping, no clicks, no motor, no music, no voice',
  },
  {
    id: 'subHullCreak1',
    file: 'oneshot-sub-hull-creak-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.2,
    promptInfluence: 0.65,
    prompt:
      'a short sharp creak of a steel hatch frame flexing under deep-sea pressure inside a small submarine, a high tense metallic squeal and groan of metal grinding on metal, close, dry, no low rumble, no bass, no impact, no music, no voice',
    mono: true,
  },
  {
    id: 'subHullCreak2',
    file: 'oneshot-sub-hull-creak-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'short tense creak and tick of steel hull plates flexing under deep ocean pressure inside a small submersible, a dry metallic stress pop and a brief strained squeak, close, no music, no voice',
    mono: true,
    trim: { maxSeconds: 1.75, fadeOut: 0.35 },
  },
  {
    id: 'subHullCreak3',
    file: 'oneshot-sub-hull-creak-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.65,
    prompt:
      'long low metallic creaking of a submarine pressure hull settling as it sinks deeper, a slow rising steel groan with a faint ringing resonance, heard from inside a small cabin, no bang, no music, no voice',
    mono: true,
  },
  {
    id: 'subPressureGroan1',
    file: 'oneshot-sub-pressure-groan-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.2,
    promptInfluence: 0.6,
    prompt:
      'a deep long low-frequency groan of a steel submarine hull under immense deep-sea pressure, a slow heavy bending moan of thick metal, sub-bass rumble, heard from inside, ominous, no impact, no music, no voice',
    mono: true,
  },
  {
    id: 'subPressureGroan2',
    file: 'oneshot-sub-pressure-groan-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.8,
    promptInfluence: 0.6,
    prompt:
      'very low drawn-out pressure groan of a deep-diving submersible hull, massive slow straining steel with a dark resonant rumble that swells and fades, deep underwater, no bang, no music, no voice',
    mono: true,
    trim: { maxSeconds: 4.75, fadeOut: 0.9 },
  },
  {
    id: 'subSonarPing',
    file: 'oneshot-sub-sonar-ping.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.7,
    prompt:
      'a single active sonar ping from a submarine heard through the hull: one clean soft sine ping with a long underwater ring, then its faint distant echo returning, deep ocean, only one ping, no music, no voice',
    mono: true,
  },
  {
    id: 'subBallastHiss',
    file: 'oneshot-sub-ballast-hiss.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.6,
    promptInfluence: 0.65,
    prompt:
      'a small submersible trimming its ballast tanks: a pressurized air hiss through a valve and a burst of muffled bubbling water outside the hull, heard from inside the cabin, fading out, no music, no voice',
    mono: true,
  },
  {
    id: 'subFlickerBuzz',
    file: 'oneshot-sub-flicker-buzz.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'a short electrical buzz and crackle as cabin lights brown out and flicker for a moment, a stuttering mains hum with a couple of small relay ticks, close, dry, very short, no beeps, no music, no voice',
    mono: true,
  },
  {
    id: 'subShapeMoan',
    file: 'oneshot-sub-shape-moan.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.6,
    promptInfluence: 0.6,
    prompt:
      'a vast distant whale-like animal moan heard far away through deep ocean water, very low and soft, a slow deep mournful call muffled by the water, eerie and huge, not a scream, not a roar, no music, no voice',
  },
  {
    id: 'subCallDropout',
    file: 'oneshot-sub-call-dropout.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a mobile phone call breaking up and dropping: harsh digital crackle, garbled stuttering compressed audio artifacts and glitches, then the line suddenly going dead into silence, heard from a phone earpiece, no words, no beeps, no music',
    mono: true,
  },
  {
    id: 'subSurfacing',
    file: 'oneshot-sub-surfacing.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.6,
    promptInfluence: 0.6,
    prompt:
      'a small submarine breaking the surface of an indoor moon pool: bright splashing water, a loud rush of seawater cascading and pouring off a steel hull, splashes slapping the water and the concrete edges, then water streaming and dripping off, echoing enclosed concrete hall, no rumble, no music, no voice',
  },
  {
    id: 'subDockingClamps',
    file: 'oneshot-sub-docking-clamps.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'one heavy hydraulic docking clamp slamming shut on a submarine hull: a single deep metallic clunk with an instant sharp attack, then a short reverberant steel ring decaying in an enclosed concrete chamber, only one hit, no second impact, no music, no voice',
    // The picture cuts to black on its first transient, and its tail is over within 4 s (spec sub-descent-scene).
    trim: { startThresholdDb: -28, maxSeconds: 3.5, fadeOut: 0.5 },
    bassBoostDb: 8,
  },
  // ---- Episode 2's research wing: the lobby fire seen through the fire door (openspec ep02-wing-breach D11) ----
  {
    id: 'wingFireRoar',
    file: 'emitter-wing-fire-roar.mp3',
    category: 'emitter',
    loop: true,
    duration: 10,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of a large indoor fire burning steadily on the other side of a heavy steel door: a deep constant roar of flames, crackling and popping, occasional soft whooshes as it breathes, low rumble, muffled through the door, no alarm, no music, no voice, constant texture',
    mono: true,
    loopCrossfade: 0.6,
  },
  {
    id: 'wingFireIgnite',
    file: 'oneshot-wing-fire-ignite.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.65,
    prompt:
      'a sudden flashover in a small room behind a doorway: a deep violent whoosh of flames catching all at once with a low thump, then loud crackling fire roaring up, close, enclosed room, no explosion debris, no alarm, no music, no voice',
    trim: { startThresholdDb: -36, maxSeconds: 3.4, fadeOut: 0.6 },
    mono: true,
  },
  // ---- The breach heard through the walls of the synthesis lab (openspec ep02-wing-pacing D8, D9) ----
  {
    id: 'wingOfficeThrash',
    file: 'oneshot-wing-office-thrash.mp3',
    category: 'oneshot',
    loop: false,
    duration: 8,
    promptInfluence: 0.6,
    prompt:
      "a violent creature tearing apart a small office: steel desks slammed and overturned, chairs hurled into walls, monitors and glass shattering, metal shelving collapsing, wet heavy impacts, a large predator's snarls and a roar, chaotic and continuous for eight seconds, no human voices, no screaming, no music",
    trim: { startThresholdDb: -38, maxSeconds: 8, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'wingLobbyDeskSmash',
    file: 'oneshot-wing-lobby-desk-smash.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.65,
    prompt:
      'a huge creature crushing a steel security desk with one heavy blow, monitors exploding, live wiring arcing and crackling with a buzzing short that fizzes out, close and loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 4, fadeOut: 0.5 },
    mono: true,
  },
  // ---- The office kill torn apart in layers, each placed in the offices (openspec ep02-breach-hide-polish D5) ----
  {
    id: 'wingKillDeskFlip',
    file: 'oneshot-wing-kill-desk-flip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.7,
    prompt:
      'a heavy steel office desk violently flipped over and dragged screeching across a hard floor, drawers spilling, a loud crashing metal impact, close and loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  {
    id: 'wingKillMonitorBurst',
    file: 'oneshot-wing-kill-monitor-burst.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.7,
    prompt:
      'two computer monitors smashed off a desk and bursting on a hard floor, cracking plastic, popping screens, glass and electronics scattering, sharp and loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  {
    id: 'wingKillShelfTopple',
    file: 'oneshot-wing-kill-shelf-topple.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'a tall metal shelving rack toppling over and crashing to the floor, steel frame clanging, boxes of hardware and binders spilling and clattering everywhere, huge and loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  {
    id: 'wingKillGlassShatter',
    file: 'oneshot-wing-kill-glass-shatter.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.7,
    prompt:
      'a large interior glass partition window smashed in by a heavy body, a loud violent shatter and sheets of glass falling and tinkling onto a hard floor, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  {
    id: 'wingKillChairHurl',
    file: 'oneshot-wing-kill-chair-hurl.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.7,
    prompt:
      'office chairs hurled hard into a wall one after another, heavy metal and plastic impacts, a chair breaking, wheels clattering across the floor, loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  {
    id: 'wingKillBodySlam',
    file: 'oneshot-wing-kill-body-slam.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.7,
    prompt:
      'a heavy human body slammed down hard onto a steel desk, a deep metallic boom and a desk buckling, items bouncing off, brutal and loud, no voice, no scream, no music',
    trim: { startThresholdDb: -36, maxSeconds: 1.8, fadeOut: 0.3 },
    mono: true,
    bassBoostDb: 6,
    compress: true,
  },
  // ---- The station radio Hale hands Josh: it chirps as it comes on in his hand ----
  {
    id: 'wingRadioBlip',
    file: 'oneshot-wing-radio-blip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'a handheld two-way walkie-talkie radio being switched on in the hand: one short bright electronic chirp beep, then a very brief crackle of squelch static that cuts off clean, close and dry, small plastic radio speaker, no voice, no music',
    trim: { startThresholdDb: -34, maxSeconds: 0.7, fadeOut: 0.1 },
    mono: true,
  },
  // ---- Jay cut off from the squad, heard in the black (openspec ep02-jay-cut-off D3) ----
  {
    id: 'jayRunCutOff',
    file: 'oneshot-jay-run-cut-off.mp3',
    category: 'oneshot',
    loop: false,
    duration: 16,
    promptInfluence: 0.6,
    prompt:
      'one man in heavy boots sprinting flat out across a big echoing concrete concourse, breathing hard, gear rattling, for about ten seconds, then his steps change to hollow steel deck plating, a heavy steel sliding door rushes open and slams shut with a huge boom, a deadbolt lock clunks home, then the room goes quiet except for his ragged panting leaning against the door, no voice, no words, no gunshots, no music',
    trim: { startThresholdDb: -38, maxSeconds: 16, fadeOut: 0.5 },
  },
  {
    id: 'concourseMetalTear',
    file: 'oneshot-concourse-metal-tear.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.65,
    prompt:
      'a huge creature smashing through a steel railing and ripping wall cladding off a concrete pillar in a large echoing hall: one violent heavy crash, then a long shriek of metal tearing and bending, panels clattering to the floor, one low rumbling impact, no voice, no roar, no gunshots, no music',
    trim: { startThresholdDb: -34, maxSeconds: 3.8, fadeOut: 0.4 },
  },
  {
    id: 'doorHeavyBlow',
    file: 'oneshot-door-heavy-blow.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'one single enormous blow slamming into a closed heavy steel door from the far side, a deep booming thud with a metal clang that rings and dies away, the door buckling slightly in its frame, only one hit, then silence, muffled, no voice, no roar, no music',
    trim: { startThresholdDb: -32, maxSeconds: 2.8, fadeOut: 0.4 },
    bassBoostDb: 6,
  },
  // ---- The dock decontamination room's cycle: lockdown, then the overhead spray bars ----
  {
    id: 'wingDeconLock',
    file: 'oneshot-wing-decon-lock.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.7,
    prompt:
      'a small sealed decontamination airlock locking down: two heavy magnetic door bolts slamming home in quick succession with deep metallic clunks, then one short electronic warning buzz, enclosed tiled steel room, no voice, no music',
    trim: { startThresholdDb: -32, maxSeconds: 2.4, fadeOut: 0.3 },
    mono: true,
  },
  {
    id: 'wingDeconSpray',
    file: 'oneshot-wing-decon-spray.mp3',
    category: 'oneshot',
    loop: false,
    duration: 6.5,
    promptInfluence: 0.65,
    prompt:
      'loud high pressure decontamination shower in a small sealed steel room: a sharp solenoid valve thunk, then a powerful roaring hiss of disinfectant mist blasting down from overhead nozzle bars all around the listener, steady and intense, then the valves cut off and the hiss dies away with a few drips, no voice, no music',
    trim: { startThresholdDb: -34, maxSeconds: 6.3, fadeOut: 0.8 },
    mono: true,
  },
  // ---- Episode 2 audit notes (openspec ep02-audit-audio-vo D4, D5) ----
  {
    id: 'wingLobbyExplosion',
    file: 'oneshot-wing-lobby-explosion.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.6,
    prompt:
      'a violent gas line explosion in a small security lobby heard from just outside its open doorway: one huge deep concussive boom, a blast of air, glass and debris clattering and showering out onto a steel floor, a low rumble rolling away, close and loud, no voice, no music, no alarm',
    trim: { startThresholdDb: -36, maxSeconds: 4, fadeOut: 0.6 },
    bassBoostDb: 4,
    mono: true,
  },
  {
    id: 'freightHoistLurch',
    file: 'oneshot-freight-hoist-lurch.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4.5,
    promptInfluence: 0.6,
    prompt:
      'a huge industrial cargo hoist in a cavernous steel warehouse lurching into motion: a heavy relay clunk, a big electric motor spinning up with a rising whine, a gearbox grinding, steel chain rattling taut, loud screeching metal-on-metal grind and a deep clank as the load jerks, echoing off concrete walls, very loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 4.5, fadeOut: 0.6 },
    mono: true,
  },
  // ---- Episode 3's Conservatory encounter (openspec ep03-conservatory-overhaul task 6.5): src/audio/sounds/conservatory.ts ----
  {
    id: 'consShaftBang1',
    file: 'oneshot-cons-shaft-bang-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'one huge heavy impact deep inside a tall empty steel lift shaft, something massive slamming against the shaft wall and lift doors from inside, a deep metallic boom with a long hollow ringing echo rolling up the shaft, heard from a room outside the closed lift doors, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.6 },
    bassBoostDb: 3,
    mono: true,
  },
  {
    id: 'consShaftBang2',
    file: 'oneshot-cons-shaft-bang-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'a violent clang of a heavy body hitting a steel lift door frame inside an elevator shaft, sheet metal buckling with a dull crunch, a deep hollow boom and metallic reverberation up the shaft, muffled through closed doors, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.6 },
    bassBoostDb: 3,
    mono: true,
  },
  {
    id: 'consShaftBang3',
    file: 'oneshot-cons-shaft-bang-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'two quick heavy thuds of claws striking steel girders inside a dark elevator shaft, a deep resonant metallic bang, steel cables rattling, a long hollow shaft echo, heard from outside the closed lift doors, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.6 },
    bassBoostDb: 3,
    mono: true,
  },
  {
    id: 'consCableTwang',
    file: 'oneshot-cons-cable-twang.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.6,
    prompt:
      'a thick taut steel elevator cable twanging under sudden weight inside a lift shaft: a low metallic thrum and wobbling ring, the cable creaking and groaning against a pulley, hollow shaft reverb, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 3, fadeOut: 0.7 },
    mono: true,
  },
  {
    id: 'consLiftPry',
    file: 'oneshot-cons-lift-pry.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.6,
    prompt:
      'heavy steel elevator doors being forced apart from inside by something strong: claws scraping, metal screeching and grinding as the door track bends, a bolt snapping, the doors juddering open and banging against their stops, close, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 4, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'consValveHiss',
    file: 'oneshot-cons-valve-hiss.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'an irrigation water valve on a greenhouse pipe opening: a metal handwheel squeak, a sharp burst of pressurized hiss, water rushing through a pipe, then the hiss easing off, in a large humid glass dome, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 2.5, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'consO2Purge',
    file: 'oneshot-cons-o2-purge.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.6,
    prompt:
      'a high pressure oxygen tank purge valve blowing open: a sharp metallic clack then a loud violent roaring gas hiss that screams out of a manifold, rattling the pipework, steady and very loud, no fire, no explosion, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 4, fadeOut: 0.6 },
    mono: true,
  },
  {
    id: 'consTankExplosion',
    file: 'oneshot-cons-tank-explosion.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.6,
    prompt:
      'a pressurized oxygen tank exploding in a large glass dome full of trees: one huge deep concussive blast, a fireball whoosh, torn steel shrapnel clanging, leaves and branches thrashing, glass rattling in its frames, a long low rumble rolling around the dome, very loud, no voice, no music, no alarm',
    trim: { startThresholdDb: -36, maxSeconds: 5, fadeOut: 0.8 },
    bassBoostDb: 4,
    mono: true,
  },
  // The blackout (openspec ep03-conservatory-blackout task 6.4).
  {
    id: 'consConsoleCut',
    file: 'oneshot-cons-console-cut.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'one big industrial push button pressed on a steel control console, a solid mechanical clunk, then several heavy electrical contactors dropping out one after another with deep clacks and a transformer hum winding down to silence, no voice, no music, no alarm',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.7 },
    mono: true,
  },
  {
    id: 'consLampDie1',
    file: 'oneshot-cons-lamp-die-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'a large overhead greenhouse grow light bank switching off in a big glass dome: one loud relay clunk, then the electric ballast hum falling in pitch and dying, hot metal ticking once, distant and roomy, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 1.8, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'consLampDie2',
    file: 'oneshot-cons-lamp-die-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'a heavy stadium floodlight being cut off: a deep electrical thunk echoing in a large hall, a short buzzing hum sagging downward into silence, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 1.8, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'consSpotStrike',
    file: 'oneshot-cons-spot-strike.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.6,
    prompt:
      'an old emergency spotlight striking on in the dark: a relay snap, two quick stuttering electrical buzzes as the arc lamp catches, then a steady low lamp hum settling, close, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.8 },
    mono: true,
  },
  {
    id: 'consBoxSpark',
    file: 'oneshot-cons-box-spark.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.65,
    prompt:
      'an industrial electrical cabinet overloading: a hard breaker slam, a loud rising mains buzz, crackling electric arcs and a shower of sparks spitting and snapping on metal, violent and unstable, no explosion, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 4, fadeOut: 0.7 },
    mono: true,
  },
  {
    id: 'consBoxShock',
    file: 'oneshot-cons-box-shock.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'a huge high voltage electrocution: one violent electric arc crack, then an intense sputtering buzz of current running through something heavy and wet, sizzling, ending in a sharp pop and fizzing sparks, no voice, no scream, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.6 },
    mono: true,
  },
  {
    id: 'consPipeBurst',
    file: 'oneshot-cons-pipe-burst.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.65,
    prompt:
      'a pressurized water main bursting in a greenhouse: a metal wheel wrenched, a pipe joint snapping with a loud bang, then water roaring and spraying hard onto leaves and wet soil at full force, steady and very loud, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 5, fadeOut: 1 },
    mono: true,
  },
  {
    id: 'consBreakerThrow',
    file: 'oneshot-cons-breaker-throw.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'one massive knife switch breaker lever slammed home: heavy steel clunk with a deep electrical thud and a surge of mains hum starting, very solid and final, close, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2, fadeOut: 0.5 },
    bassBoostDb: 3,
    mono: true,
  },
  {
    id: 'consBreakerTrip',
    file: 'oneshot-cons-breaker-trip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.8,
    promptInfluence: 0.65,
    prompt:
      'a large industrial circuit breaker lever pulled and instantly tripping back: a clunk, a short angry electrical buzz, then the spring-loaded lever snapping back with a hard metallic clack, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 1.8, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'consArc',
    file: 'oneshot-cons-arc.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.4,
    promptInfluence: 0.7,
    prompt:
      'high voltage electric arcs racing along a metal conduit pipe, rapid bright crackling snaps rising in pitch and speed, getting closer, sharp and dangerous, no explosion, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 1.4, fadeOut: 0.12 },
    mono: true,
  },
  {
    id: 'consRadioStatic',
    file: 'oneshot-cons-radio-static.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.6,
    promptInfluence: 0.65,
    prompt:
      'a short burst of harsh handheld walkie-talkie static from a small radio speaker: a squelch click, a loud crackling hiss of dead air with nobody answering, then cutting off, lo-fi, no voice, no speech, no music, no beeps',
    trim: { startThresholdDb: -38, maxSeconds: 1.6, fadeOut: 0.12 },
    mono: true,
  },
  {
    id: 'conservatoryWarmAirHiss',
    file: 'emitter-cons-warm-air-hiss.mp3',
    category: 'emitter',
    loop: true,
    duration: 12,
    promptInfluence: 0.45,
    prompt:
      'seamless loop of warm humid air hissing steadily through the seals of a heavy pressure door, a soft constant airflow whistle with faint dripping condensation and a low ventilation rumble, close, no voice, no music, no tones',
    mono: true,
    loopCrossfade: 0.5,
  },
  // The dome's nature speakers (D15): recorded birdsong and woodland played through small PA boxes until the first bang.
  {
    id: 'consSpeakerBirdsA',
    file: 'emitter-cons-speaker-birds-1.mp3',
    category: 'emitter',
    loop: true,
    duration: 22,
    promptInfluence: 0.5,
    prompt:
      'seamless loop of gentle woodland songbirds on a calm spring morning, a few different small birds chirping and whistling one after another with quiet pauses between phrases, close and clear nature field recording, no wind, no water, no insects, no music, no voices, no traffic',
    mono: true,
    loopCrossfade: 1,
  },
  {
    id: 'consSpeakerBirdsB',
    file: 'emitter-cons-speaker-birds-2.mp3',
    category: 'emitter',
    loop: true,
    duration: 22,
    promptInfluence: 0.5,
    prompt:
      'seamless loop of a single blackbird singing a slow melodic fluted song in a quiet garden, answered now and then by a distant warbler, long pauses, close and clear nature field recording, no wind, no water, no music, no voices, no traffic',
    mono: true,
    loopCrossfade: 1,
  },
  {
    id: 'consSpeakerWoodland',
    file: 'emitter-cons-speaker-woodland.mp3',
    category: 'emitter',
    loop: true,
    duration: 22,
    promptInfluence: 0.45,
    prompt:
      'seamless loop of a soft woodland background, a light breeze moving through leaves and a small brook trickling over stones, very gentle and even, calm nature field recording, no birds, no footsteps, no music, no voices, no thunder, constant texture',
    mono: true,
    loopCrossfade: 1,
  },
  // ---- Episode 3's Main Stairwell, the Deck 1 bulkhead countdown (openspec ep03-stairwell-overhaul D7): src/audio/sounds/stairwell.ts ----
  {
    id: 'stairBulkheadHit1',
    file: 'oneshot-stair-bulkhead-hit-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'one colossal impact of a huge creature slamming its whole body into a thick armoured steel blast door from the other side, a deep bassy sub boom that shakes the walls, heavy steel plate flexing with a dull groan, concrete dust and grit trickling down, long low rumble tail in a tall concrete stairwell, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.8 },
    bassBoostDb: 5,
    compress: true,
    mono: true,
  },
  {
    id: 'stairBulkheadHit2',
    file: 'oneshot-stair-bulkhead-hit-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'a massive body blow against a reinforced steel bulkhead door, a thunderous deep low-frequency thud and metallic bang, the door frame creaking and bolts rattling, plaster and concrete crumbling from the wall, booming reverberation up a tall concrete stair shaft, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.8 },
    bassBoostDb: 5,
    compress: true,
    mono: true,
  },
  {
    id: 'stairBulkheadHit3',
    file: 'oneshot-stair-bulkhead-hit-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'a monstrous force ramming a heavy armoured door, a gut-punch deep boom with sub-bass, steel buckling and screeching briefly, chunks of concrete cracking off the door frame and pattering on a metal grate floor, long echo in a vertical stairwell, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.8 },
    bassBoostDb: 5,
    compress: true,
    mono: true,
  },
  {
    id: 'stairBreachBoom',
    file: 'oneshot-stair-breach-boom.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.7,
    prompt:
      'an enormous explosive breach as a thick armoured steel blast door is torn off its hinges by a giant creature, a huge deep cinematic sub-bass boom, shrieking tearing steel, the heavy door crashing to the floor, concrete wall collapsing in chunks and dust, a long rumbling echo up a tall concrete stairwell, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 5, fadeOut: 1.2 },
    bassBoostDb: 6,
    compress: true,
    mono: true,
  },
  {
    // The Deck 1 bulkhead's leaf wrenched off its hinges at the breach (ep03-stairwell-overhaul D10), at the door.
    id: 'stairDoorRip',
    file: 'oneshot-stair-door-rip.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.75,
    prompt:
      'a massive thick steel blast door violently ripped off its hinges in one wrench, bolts snapping like gunshots, a screaming metal shear and groan, sudden and close, heavy and metallic, no explosion, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 2.5, fadeOut: 0.5 },
    bassBoostDb: 4,
    compress: true,
    mono: true,
  },
  {
    // The torn-off leaf slamming into the far side of Deck 1 and clattering down (D10), where it lands.
    id: 'stairDoorSlam',
    file: 'oneshot-stair-door-slam.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.75,
    prompt:
      'a huge heavy steel door slab thrown through the air smashing into a steel wall with a deafening deep metallic clang, then crashing down onto a concrete floor, bouncing and clattering to rest with ringing metal reverberation, no voice, no music',
    trim: { startThresholdDb: -36, maxSeconds: 3, fadeOut: 0.8 },
    bassBoostDb: 5,
    compress: true,
    mono: true,
  },
  {
    id: 'stairSpanSnap',
    file: 'oneshot-stair-span-snap.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.4,
    promptInfluence: 0.8,
    prompt:
      'A single startlingly loud sharp SNAP of a heavy steel stair bracket shearing under load, immediately followed by a sustained low tortured metallic creak of bending steel, groaning and rattling to a stop. Close dry industrial foley, instant attack, no voices, no music.',
    trim: { startThresholdDb: -40, maxSeconds: 2.4, fadeOut: 0.24 },
    compress: true,
    mono: true,
  },
  {
    id: 'stairDebrisCrumble1',
    file: 'oneshot-stair-debris-crumble-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'small chunks of concrete and grit crumbling off a cracked wall and falling, bouncing and pattering onto a steel grate floor, fine dust sliding down, close and dry, no impact boom, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 3, fadeOut: 0.8 },
    mono: true,
  },
  {
    id: 'stairDebrisCrumble2',
    file: 'oneshot-stair-debris-crumble-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'loose plaster and concrete pieces breaking away from a damaged door frame, a few heavier chunks thudding onto metal, then a trickle of gravel and dust rattling through grating, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 3, fadeOut: 0.8 },
    mono: true,
  },
  {
    id: 'stairAlarmLoop',
    file: 'emitter-stair-alarm.mp3',
    category: 'emitter',
    loop: true,
    duration: 8,
    promptInfluence: 0.6,
    prompt:
      'seamless loop of an industrial station emergency alarm in a tall concrete stairwell: a harsh low two-tone electronic klaxon repeating steadily, slightly distorted through an old wall speaker, echoing up the shaft, urgent but mechanical, constant rhythm, no voice, no music',
    loopCrossfade: 0.4,
    mono: true,
  },
  {
    // A riser box faulting as the power reroutes to it (ep03-stairwell-overhaul D9): what the blind Stalker hunts.
    id: 'stairBreakerFault',
    file: 'emitter-stair-breaker-fault.mp3',
    category: 'emitter',
    loop: true,
    duration: 6,
    promptInfluence: 0.65,
    prompt:
      'seamless loop of an overloaded electrical breaker box faulting: a loud pulsing high-pitched fault buzzer beeping in a fast steady rhythm over a harsh crackling electrical arc and an angry 50 Hz transformer buzz, close and metallic, constant, no voice, no music',
    loopCrossfade: 0.3,
    mono: true,
  },
  // ---- Episode 3's Signals wing (openspec ep03-left-outside D3, D6, D8, D9). Registered in src/audio/sounds/signals.ts. ----
  {
    id: 'signalsKnock1',
    file: 'oneshot-signals-knock-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.65,
    prompt:
      'a polite knock on a heavy steel office door heard from the other side, three light even knuckle taps, hollow metal door, quiet empty room, close, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 2, fadeOut: 0.4 },
    mono: true,
  },
  {
    id: 'signalsKnock2',
    file: 'oneshot-signals-knock-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'two slow weak knuckle taps on a heavy steel door heard from the other side, then one more softer, tired, hollow metal door, quiet room, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 2.4, fadeOut: 0.4 },
    mono: true,
  },
  {
    id: 'signalsPatchIn',
    file: 'oneshot-signals-patch-in.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1,
    promptInfluence: 0.65,
    prompt:
      'a quarter inch telephone switchboard plug pushed into its brass jack: one crisp metallic click and a short crackle of line noise, very close, dry, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 0.9, fadeOut: 0.2 },
    mono: true,
  },
  {
    id: 'signalsPatchOut',
    file: 'oneshot-signals-patch-out.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1,
    promptInfluence: 0.65,
    prompt:
      'a telephone line cut off: a switchboard plug pulled from its brass jack with a small metallic pop and a click of dead line, very close, dry, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 0.8, fadeOut: 0.2 },
    mono: true,
  },
  {
    id: 'signalsDeadButton',
    file: 'oneshot-signals-dead-button.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.6,
    promptInfluence: 0.65,
    prompt:
      'a single old brass push button pressed and released: two small dry mechanical clicks and nothing else, very close, no beep, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 0.6, fadeOut: 0.15 },
    mono: true,
  },
  {
    id: 'signalsPowerUp',
    file: 'oneshot-signals-power-up.mp3',
    category: 'oneshot',
    loop: false,
    duration: 6,
    promptInfluence: 0.65,
    prompt:
      'electric power returning to a steel deck: three heavy relays clunking in one after another, transformers humming up, ventilation fans spinning up in ducts, settling to a low steady hum, large metal interior, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 6, fadeOut: 1.5 },
    mono: true,
  },
  {
    id: 'signalsChairCreak',
    file: 'oneshot-signals-chair-creak.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2.5,
    promptInfluence: 0.65,
    prompt:
      'an upholstered office chair creaking slowly as a heavy body gets up out of it: one long leather and wood creak, then a shoe scuffing on carpet, quiet room, close, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 2.5, fadeOut: 0.5 },
    mono: true,
  },
  {
    id: 'signalsEliasCough',
    file: 'oneshot-signals-elias-cough.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.7,
    prompt:
      'a tired middle-aged man coughs twice, wet and weak, mouth closed, sitting still in a quiet carpeted room, close and dry, no speech, no music',
    trim: { startThresholdDb: -42, maxSeconds: 1.9, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsEliasBreath1',
    file: 'oneshot-signals-elias-breath-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.7,
    prompt:
      'a tired man breathing quietly through his nose, one breath in that catches halfway and then goes on, sitting still in a quiet room, close and dry, no speech, no music',
    trim: { startThresholdDb: -42, maxSeconds: 2.8, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsEliasBreath2',
    file: 'oneshot-signals-elias-breath-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3.5,
    promptInfluence: 0.7,
    prompt:
      'a badly hurt man breathing slowly, a soft wet rattle low in the chest on each breath, two breaths, very quiet room, close and dry, no speech, no music',
    trim: { startThresholdDb: -42, maxSeconds: 3.3, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsEliasBreath3',
    file: 'oneshot-signals-elias-breath-3.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.7,
    prompt:
      'a dying man, two shallow weak breaths far apart with a faint rattle, very quiet room, close and dry, no speech, no music',
    trim: { startThresholdDb: -42, maxSeconds: 3.8, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsEliasExhale',
    file: 'oneshot-signals-elias-exhale.mp3',
    category: 'oneshot',
    loop: false,
    duration: 4,
    promptInfluence: 0.7,
    prompt:
      'one very long slow breath out of a man, fading away to nothing, then silence, very quiet room, close and dry, no speech, no music',
    trim: { startThresholdDb: -42, maxSeconds: 3.8, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsDuctDrag1',
    file: 'oneshot-signals-duct-drag-1.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.65,
    prompt:
      'something very heavy dragging itself slowly through a steel ventilation duct overhead: long scraping slide, sheet metal buckling and popping under the weight, then a pause, heard from below, deep, no voice, no growl, no music',
    trim: { startThresholdDb: -40, maxSeconds: 5, fadeOut: 0.8 },
    bassBoostDb: 4,
    mono: true,
  },
  {
    id: 'signalsDuctDrag2',
    file: 'oneshot-signals-duct-drag-2.mp3',
    category: 'oneshot',
    loop: false,
    duration: 5,
    promptInfluence: 0.65,
    prompt:
      'a huge wounded body hauling itself along inside a metal air duct above: two slow heavy thuds, a long wet scrape over sheet steel, the duct groaning, dust trickling, heard from below, deep, no voice, no growl, no music',
    trim: { startThresholdDb: -40, maxSeconds: 5, fadeOut: 0.8 },
    bassBoostDb: 4,
    mono: true,
  },
  {
    id: 'signalsHaleLock',
    file: 'oneshot-signals-hale-lock.mp3',
    category: 'oneshot',
    loop: false,
    duration: 3,
    promptInfluence: 0.65,
    prompt:
      'a heavy electronic blast door lock being defeated: a motor whirring briefly, three thick steel bolts withdrawing one after another with deep clunks, then a long hiss of air, close, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 3, fadeOut: 0.6 },
    bassBoostDb: 3,
    mono: true,
  },
  {
    id: 'signalsDrawer',
    file: 'oneshot-signals-drawer.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.65,
    prompt:
      'a wooden desk drawer pushed gently shut: a short smooth slide and a soft wooden click, quiet office, very close, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 1.2, fadeOut: 0.3 },
    mono: true,
  },
  {
    id: 'signalsPapers',
    file: 'oneshot-signals-papers.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.5,
    promptInfluence: 0.65,
    prompt:
      'a small stack of paper picked up and tapped square on a desk top, two soft taps and a rustle, quiet office, very close, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 1.5, fadeOut: 0.3 },
    mono: true,
  },
  // Okafor's flashlight dead after the hall breaker, struck and shaken back to life (ep03-left-outside D8 revised).
  {
    id: 'signalsTorchSmack',
    file: 'oneshot-signals-torch-smack.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'one sharp smack of the heel of a hand against a small metal flashlight held in the other hand: a hard dull slap on an aluminium tube and a tiny rattle of the batteries inside, very close, dry, quiet room, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 0.8, fadeOut: 0.2 },
    mono: true,
  },
  {
    id: 'signalsTorchRattle',
    file: 'oneshot-signals-torch-rattle.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.7,
    prompt:
      'a small metal flashlight shaken hard in a fist three or four times: loose batteries knocking and rattling inside the aluminium tube, very close, dry, quiet room, no voice, no music',
    trim: { startThresholdDb: -38, maxSeconds: 1.2, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsTorchBuzz',
    file: 'oneshot-signals-torch-buzz.mp3',
    category: 'oneshot',
    loop: false,
    duration: 2,
    promptInfluence: 0.7,
    prompt:
      'the tiny bulb of a handheld flashlight with a bad contact sputtering back to life: a faint fizzing electrical buzz that crackles and cuts in and out for a second, then settles to a thin steady whine and fades, very close, dry, quiet room, no voice, no music',
    trim: { startThresholdDb: -42, maxSeconds: 2, fadeOut: 0.5 },
    mono: true,
  },
  // The stitching's success cues (ep03-left-outside D16), heard in the player's own ear: a small step done, and a stitch pulled tight.
  {
    id: 'signalsStitchTick',
    file: 'oneshot-signals-stitch-tick.mp3',
    category: 'oneshot',
    loop: false,
    duration: 0.8,
    promptInfluence: 0.7,
    prompt:
      'a single soft clean confirmation tick, like a small glass bead tapped once on a metal surgical tray, one gentle tone with a short clean decay, clinical and calm, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 0.8, fadeOut: 0.25 },
    mono: true,
  },
  {
    id: 'signalsStitchPull',
    file: 'oneshot-signals-stitch-pull.mp3',
    category: 'oneshot',
    loop: false,
    duration: 1.2,
    promptInfluence: 0.7,
    prompt:
      'a short quiet tug of silk thread pulled taut, one soft sliding zip and a tiny clean tick at the end, clinical sewing sound, close, no voice, no music',
    trim: { startThresholdDb: -40, maxSeconds: 1.2, fadeOut: 0.3 },
    mono: true,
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

function probeAudio(filePath: string): string {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=channels,sample_rate', '-of', 'json', filePath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const info = JSON.parse(out) as {
      format?: { duration?: string; bit_rate?: string };
      streams?: Array<{ channels?: number; sample_rate?: string }>;
    };
    const st = info.streams?.[0];
    const dur = info.format?.duration ? `${Number(info.format.duration).toFixed(2)}s` : '?s';
    const ch = st?.channels === 2 ? 'stereo' : st?.channels === 1 ? 'mono' : `${st?.channels ?? '?'}ch`;
    const sr = st?.sample_rate ? `${st.sample_rate}Hz` : '?Hz';
    const kb = (statSync(filePath).size / 1024).toFixed(1);
    return `${dur} ${ch} ${sr} ${kb}KB`;
  } catch {
    const kb = (statSync(filePath).size / 1024).toFixed(1);
    return `${kb}KB`;
  }
}

function detectVolume(filePath: string): { mean: number; max: number } | null {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-i', filePath, '-af', 'volumedetect', '-f', 'null', '-'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  const mean = combined.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const max = combined.match(/max_volume:\s*([-\d.]+)\s*dB/);
  if (mean?.[1] && max?.[1]) return { mean: Number(mean[1]), max: Number(max[1]) };
  return null;
}

/**
 * Apply pure linear gain via ffmpeg (no dynamic compression, so seamless loop seams stay intact).
 * Beds and emitters target -24 dB mean (capped at -3 dB peak); one-shots target -6 dB peak.
 */
function normalizeLinear(filePath: string, category: AmbienceAssetSpec['category']): string | null {
  const vol = detectVolume(filePath);
  if (!vol) return null;
  let gainDb: number;
  if (category === 'oneshot') {
    gainDb = -6 - vol.max;
  } else {
    const want = -24 - vol.mean;
    const maxAllowed = -3 - vol.max;
    gainDb = Math.min(want, maxAllowed);
  }
  if (Math.abs(gainDb) < 1.5) return `unchanged (mean=${vol.mean.toFixed(1)}dB max=${vol.max.toFixed(1)}dB)`;
  const tmpPath = `${filePath}.norm.mp3`;
  execFileSync(
    'ffmpeg',
    ['-y', '-hide_banner', '-loglevel', 'error', '-i', filePath, '-af', `volume=${gainDb.toFixed(2)}dB`, '-c:a', 'libmp3lame', '-b:a', '128k', tmpPath],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  renameSync(tmpPath, filePath);
  const after = detectVolume(filePath);
  return `gain=${gainDb >= 0 ? '+' : ''}${gainDb.toFixed(1)}dB -> mean=${after?.mean.toFixed(1) ?? '?'}dB max=${after?.max.toFixed(1) ?? '?'}dB`;
}

/** A one-shot's `trim` and `bassBoostDb`: start it on its first transient, deepen it, and cap it with a fade. */
function polishOneShot(filePath: string, spec: AmbienceAssetSpec): void {
  const filters: string[] = [];
  if (spec.trim) {
    // The 2 ms fade-in keeps a cut that lands on a rising wave from clicking.
    filters.push(`silenceremove=start_periods=1:start_duration=0:start_threshold=${spec.trim.startThresholdDb ?? -42}dB`, 'afade=t=in:d=0.002');
  }
  if (spec.bassBoostDb) filters.push(`bass=g=${spec.bassBoostDb}:f=90:w=0.6`);
  if (spec.compress) filters.push('acompressor=threshold=-30dB:ratio=6:attack=2:release=150:makeup=8', 'alimiter=limit=0.9:attack=2:release=60:level=false');
  if (spec.trim?.maxSeconds) {
    const { maxSeconds } = spec.trim;
    const fade = spec.trim.fadeOut ?? 0.25;
    filters.push(`atrim=0:${maxSeconds.toFixed(3)}`, `afade=t=out:st=${(maxSeconds - fade).toFixed(3)}:d=${fade.toFixed(3)}`);
  }
  if (filters.length === 0) return;
  const tmpPath = `${filePath}.polish.mp3`;
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', filePath, '-af', filters.join(','), '-c:a', 'libmp3lame', '-b:a', '128k', tmpPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  renameSync(tmpPath, filePath);
}

/** Crossfade a loop's last `seconds` into its start with equal-power curves and drop them, so its seam can't click. */
function crossfadeLoop(filePath: string, seconds: number): void {
  const duration = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', filePath], { encoding: 'utf8' }).trim(),
  );
  const body = (duration - seconds).toFixed(3);
  const f = seconds.toFixed(3);
  const graph =
    `[0:a]asplit[a][b];[a]atrim=0:${body},asetpts=PTS-STARTPTS,afade=t=in:d=${f}:curve=qsin[head];` +
    `[b]atrim=${body},asetpts=PTS-STARTPTS,afade=t=out:d=${f}:curve=qsin[tail];[head][tail]amix=inputs=2:duration=first:normalize=0`;
  const tmpPath = `${filePath}.loop.mp3`;
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', filePath, '-filter_complex', graph, '-c:a', 'libmp3lame', '-b:a', '128k', tmpPath], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  renameSync(tmpPath, filePath);
}

function downmix(filePath: string): void {
  const tmpPath = `${filePath}.mono.mp3`;
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', filePath, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '96k', tmpPath], { stdio: ['ignore', 'pipe', 'pipe'] });
  renameSync(tmpPath, filePath);
}

async function generateOne(spec: AmbienceAssetSpec, apiKey: string, force: boolean): Promise<'generated' | 'skipped'> {
  const outPath = join(OUT_DIR, spec.file);
  if (existsSync(outPath) && !force) {
    console.log(`[skip] ${spec.id} -> ${spec.file} (${probeAudio(outPath)})`);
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
    const detail = await res.text();
    throw new Error(`HTTP ${res.status} generating "${spec.id}": ${detail}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(outPath, buf);
  if (spec.loop && spec.loopCrossfade) crossfadeLoop(outPath, spec.loopCrossfade);
  if (!spec.loop) polishOneShot(outPath, spec);
  const norm = normalizeLinear(outPath, spec.category);
  if (spec.mono) downmix(outPath);
  const cost = res.headers.get('character-cost') ?? res.headers.get('x-character-count');
  console.log(`[ok]   ${spec.id} -> ${spec.file} (${probeAudio(outPath)}${norm ? `, ${norm}` : ''}${cost ? `, cost=${cost}` : ''})`);
  return 'generated';
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const listOnly = args.includes('--list');
  const force = args.includes('--force');
  const all = args.includes('--all');
  const dryRun = args.includes('--dry-run');
  const normalizeOnly = args.includes('--normalize');
  const ids: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--id' && args[i + 1]) {
      ids.push(args[++i]!);
    }
  }

  if (normalizeOnly) {
    for (const spec of AMBIENCE_MANIFEST) {
      const outPath = join(OUT_DIR, spec.file);
      if (!existsSync(outPath)) continue;
      const msg = normalizeLinear(outPath, spec.category);
      console.log(`[norm] ${spec.id.padEnd(16)} ${spec.file.padEnd(28)} ${msg ?? 'skipped'}`);
    }
    return;
  }

  if (listOnly || (!all && ids.length === 0)) {
    console.log(`Ambience manifest (${AMBIENCE_MANIFEST.length} assets -> public/assets/audio/ambience/):\n`);
    for (const s of AMBIENCE_MANIFEST) {
      const exists = existsSync(join(OUT_DIR, s.file)) ? 'YES' : '---';
      console.log(`  [${exists}] ${s.id.padEnd(16)} ${s.category.padEnd(8)} ${s.loop ? 'loop' : 'shot'} ${String(s.duration).padStart(4)}s  ${s.file}`);
    }
    return;
  }

  const targets = all
    ? [...AMBIENCE_MANIFEST]
    : ids.map((id) => {
        const found = AMBIENCE_MANIFEST.find((s) => s.id === id);
        if (!found) throw new Error(`Unknown asset id "${id}". Run with --list to see available ids.`);
        return found;
      });

  if (dryRun) {
    console.log(`[dry-run] Would generate ${targets.length} asset(s): ${targets.map((t) => t.id).join(', ')}`);
    return;
  }

  const apiKey = loadApiKey();
  let generated = 0;
  let skipped = 0;
  for (const spec of targets) {
    const status = await generateOne(spec, apiKey, force);
    if (status === 'generated') generated++;
    else skipped++;
  }
  console.log(`\nDone: ${generated} generated, ${skipped} skipped.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
