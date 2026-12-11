/** Episode 3's Conservatory: the lift climb, the dome machinery, the blackout, the tank blast and the music (openspec ep03-conservatory-overhaul task 6.5, ep03-conservatory-blackout task 6.4). Part of the sound registry (./index.ts). */

// Short, since every area's paths are in the startup bundle, which has a hard budget (startup-bundle spec).
const oneshot = (name: string): string => `assets/audio/ambience/oneshot-cons-${name}.mp3`;
const emitter = (name: string): string => `assets/audio/ambience/emitter-cons-${name}.mp3`;
const music = (name: string): string => `assets/audio/music/conservatory-${name}.mp3`;

export const samples = {
  // ElevenLabs (scripts/ambience-generate.ts, `cons*` entries). Recorded only, no procedural fallback.
  /** Something heavy striking the inside of the `LIFT 01` shaft, one per deck of the climb; three variants. */
  conservatoryShaftBang: [
    oneshot('shaft-bang-1'),
    oneshot('shaft-bang-2'),
    oneshot('shaft-bang-3'),
  ],
  /** A hoist cable twanging and groaning under the climber's weight, between bangs. */
  conservatoryCableTwang: oneshot('cable-twang'),
  /** The lobby's lift doors forced apart from inside at Deck 9. */
  conservatoryLiftPry: oneshot('lift-pry'),
  /** The oxygen tank's handwheel turning: a squeak and the first burst of hiss, under the purge. */
  conservatoryValveHiss: oneshot('valve-hiss'),
  /** The console's button: a heavy switch, the grow lights' contactors dropping out. */
  conservatoryConsoleCut: oneshot('console-cut'),
  /** One bank of grow lights dying: a clunk and a falling hum; nine of them go round the dome. */
  conservatoryLampDie: [oneshot('lamp-die-1'), oneshot('lamp-die-2')],
  /** An emergency spotlight striking: a relay, a buzz and the lamp settling. */
  conservatorySpotStrike: oneshot('spot-strike'),
  /** The overloaded electrical box sparking and buzzing, then what it does to the Stalker. */
  conservatoryBoxSpark: oneshot('box-spark'),
  conservatoryBoxShock: oneshot('box-shock'),
  /** The irrigation valve bursting: a pipe joint letting go and water roaring into the bed. */
  conservatoryPipeBurst: oneshot('pipe-burst'),
  /** The breaker thrown for good, and tripping back when it is thrown too early. */
  conservatoryBreakerThrow: oneshot('breaker-throw'),
  conservatoryBreakerTrip: oneshot('breaker-trip'),
  /** Arcs running along the conduit from the breaker to the tank, the 0.8 s before the blast. */
  conservatoryArc: oneshot('arc'),
  /** The O2 manifold's purge valve blowing open, the lure before the blast. */
  conservatoryO2Purge: oneshot('o2-purge'),
  /** The pressurized O2 tank exploding in the dome. */
  conservatoryTankExplosion: oneshot('tank-explosion'),
  /** A burst of dead-air static from Giles's handheld radio: the hail's only answer, and the walk-past's lure. Positional, from the radio. */
  conservatoryRadioStatic: oneshot('radio-static'),
  /** Warm humid air hissing through the dome door's seals, a mono loop for the `S02_vestibule` emitter. */
  conservatoryWarmAirHiss: emitter('warm-air-hiss'),
  /** The dome's nature speakers (`nature_speaker`, D15): two birdsong tracks and a woodland bed, mono loops cut off at the first bang. */
  conservatorySpeakerBirdsA: emitter('speaker-birds-1'),
  conservatorySpeakerBirdsB: emitter('speaker-birds-2'),
  // Raised after generation to sit under the birds: volume=13dB,alimiter=limit=-4dB:attack=5:release=80:level=false
  conservatorySpeakerWoodland: emitter('speaker-woodland'),
  /** The breather's calm music, a 61 s stereo loop (ElevenLabs music, tail crossfaded into its head); fades out at the first bang. */
  conservatoryCalmMusic: music('calm-loop'),
  /**
   * The stealth's two layers (ep03-conservatory-blackout D12), 54 s stereo loops at 80 BPM, started together. ElevenLabs
   * music (`POST /v1/music`, 64 s, `force_instrumental`), the end crossfaded into what came before the head. Dread: "dark
   * minimal sci-fi horror stealth underscore for hiding from a blind creature in a pitch black forest dome, 80 BPM, D minor,
   * very low sustained sub drone and bowed double bass, sparse distant struck metal and bowed cymbal, slow breathing swells,
   * no melody, no drums". Hunt: "tense sci-fi horror hunt layer, a creature closing in on someone hiding, 80 BPM, D minor, a
   * steady low heartbeat-like drum pulse, urgent tremolo and staccato low strings ostinato, rising dissonant violins held
   * high, ticking metallic percussion, no melody, no brass stabs".
   */
  conservatoryDread: music('dread-loop'),
  conservatoryHunt: music('hunt-loop'),
  /** The low tail left after the blast has cut them both (ElevenLabs music: one deep hit decaying into a hollow drone). */
  conservatoryBlastTail: music('blast-tail'),
};
