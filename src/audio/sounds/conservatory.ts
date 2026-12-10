/** Episode 3's Conservatory: the lift climb, the dome machinery, the tank blast and the breather's music (openspec ep03-conservatory-overhaul task 6.5). Part of the sound registry (./index.ts). */

export const samples = {
  // ElevenLabs (scripts/ambience-generate.ts, `cons*` entries). Recorded only, no procedural fallback.
  /** Something heavy striking the inside of the `LIFT 01` shaft, one per deck of the climb; three variants. */
  conservatoryShaftBang: [
    'assets/audio/ambience/oneshot-cons-shaft-bang-1.mp3',
    'assets/audio/ambience/oneshot-cons-shaft-bang-2.mp3',
    'assets/audio/ambience/oneshot-cons-shaft-bang-3.mp3',
  ],
  /** A hoist cable twanging and groaning under the climber's weight, between bangs. */
  conservatoryCableTwang: 'assets/audio/ambience/oneshot-cons-cable-twang.mp3',
  /** The lobby's lift doors forced apart from inside at Deck 9. */
  conservatoryLiftPry: 'assets/audio/ambience/oneshot-cons-lift-pry.mp3',
  /** The irrigation valve opening: a handwheel squeak and a burst of hiss. */
  conservatoryValveHiss: 'assets/audio/ambience/oneshot-cons-valve-hiss.mp3',
  /** The Skybridge bulkhead pressurizing from the climate console: relay, compressor, air in the pipes, a valve seating. */
  conservatoryBulkheadPressurize: 'assets/audio/ambience/oneshot-cons-bulkhead-pressurize.mp3',
  /** The O2 manifold's purge valve blowing open, the lure before the blast. */
  conservatoryO2Purge: 'assets/audio/ambience/oneshot-cons-o2-purge.mp3',
  /** The pressurized O2 tank exploding in the dome. */
  conservatoryTankExplosion: 'assets/audio/ambience/oneshot-cons-tank-explosion.mp3',
  /** A burst of dead-air static from Giles's handheld radio: the hail's only answer, and the walk-past's lure. Positional, from the radio. */
  conservatoryRadioStatic: 'assets/audio/ambience/oneshot-cons-radio-static.mp3',
  /** Warm humid air hissing through the dome door's seals, a mono loop for the `S02_vestibule` emitter. */
  conservatoryWarmAirHiss: 'assets/audio/ambience/emitter-cons-warm-air-hiss.mp3',
  /** The dome's nature speakers (`nature_speaker`, D15): two birdsong tracks and a woodland bed, mono loops cut off at the first bang. */
  conservatorySpeakerBirdsA: 'assets/audio/ambience/emitter-cons-speaker-birds-1.mp3',
  conservatorySpeakerBirdsB: 'assets/audio/ambience/emitter-cons-speaker-birds-2.mp3',
  // Raised after generation to sit under the birds: volume=13dB,alimiter=limit=-4dB:attack=5:release=80:level=false
  conservatorySpeakerWoodland: 'assets/audio/ambience/emitter-cons-speaker-woodland.mp3',
  /** The breather's calm music, a 61 s stereo loop (ElevenLabs music, tail crossfaded into its head); fades out at the first bang. */
  conservatoryCalmMusic: 'assets/audio/music/conservatory-calm-loop.mp3',
};
