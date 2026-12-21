/** Garden ambience and shared industrial cues for Episode 3. */

// Short, since every area's paths are in the startup bundle, which has a hard budget (startup-bundle spec).
const oneshot = (name: string): string => `assets/audio/ambience/oneshot-cons-${name}.mp3`;
const emitter = (name: string): string => `assets/audio/ambience/emitter-cons-${name}.mp3`;
const music = (name: string): string => `assets/audio/music/conservatory-${name}.mp3`;

export const samples = {
  gardenLeaves: 'assets/audio/ambience/emitter-garden-leaves.mp3',
  liftTravel: 'assets/audio/ambience/emitter-lift-travel.mp3',
  crewLocker: 'assets/audio/ambience/oneshot-crew-locker.mp3',
  coatShift: 'assets/audio/ambience/oneshot-coat-shift.mp3',
  // ElevenLabs (scripts/ambience-generate.ts, `cons*` entries). Recorded only, no procedural fallback.
  /** Something heavy striking the inside of the `LIFT 01` shaft, one per deck of the climb; three variants. */
  conservatoryShaftBang: [
    oneshot('shaft-bang-1'),
    oneshot('shaft-bang-2'),
    oneshot('shaft-bang-3'),
  ],
  /** The pressure valve's handwheel turning: a squeak and the first burst of hiss, under the purge. */
  conservatoryValveHiss: oneshot('valve-hiss'),
  /** The breaker thrown for good, and tripping back when it is thrown too early. */
  conservatoryBreakerThrow: oneshot('breaker-throw'),
  conservatoryBreakerTrip: oneshot('breaker-trip'),
  /** A burst of dead-air static from Giles's handheld radio: the hail's only answer. Positional, from the radio. */
  conservatoryRadioStatic: oneshot('radio-static'),
  /** Warm humid air hissing through the dome door's seals, a mono loop for the `S02_vestibule` emitter. */
  conservatoryWarmAirHiss: emitter('warm-air-hiss'),
  /** The dome's nature speakers (`nature_speaker`, D15): two birdsong tracks and a woodland bed, mono loops. */
  conservatorySpeakerBirdsA: emitter('speaker-birds-1'),
  conservatorySpeakerBirdsB: emitter('speaker-birds-2'),
  // Raised after generation to sit under the birds: volume=13dB,alimiter=limit=-4dB:attack=5:release=80:level=false
  conservatorySpeakerWoodland: emitter('speaker-woodland'),
  /** The breather's calm music, a 61 s stereo loop (ElevenLabs music, tail crossfaded into its head). */
  conservatoryCalmMusic: music('calm-loop'),
  /** The low swell under the Signals telephone. */
  conservatoryDread: music('dread-loop'),
};
