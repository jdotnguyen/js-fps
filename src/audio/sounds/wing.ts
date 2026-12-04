/** Episode 2's research wing: the lobby fire seen through the fire door (openspec ep02-wing-breach D11) and the dock decontamination room's cycle. Part of the sound registry (./index.ts). */

export const samples = {
  // ElevenLabs (scripts/ambience-generate.ts). Recorded only, no procedural fallback.
  /** The lobby fire's roar, a mono loop played low-passed from each `fire` prop while it burns. */
  wingFireRoar: 'assets/audio/ambience/emitter-wing-fire-roar.mp3',
  /** The flashover as the lobby catches. */
  wingFireIgnite: 'assets/audio/ambience/oneshot-wing-fire-ignite.mp3',
  /** The dock decontamination room locking down: two bolts and a buzz. */
  wingDeconLock: 'assets/audio/ambience/oneshot-wing-decon-lock.mp3',
  /** The dock decontamination room's spray bars: a valve, about 5 s of loud mist, the valves cutting off. */
  wingDeconSpray: 'assets/audio/ambience/oneshot-wing-decon-spray.mp3',
};
