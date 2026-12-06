/** Episode 2's research wing: the lobby fire seen through the fire door (openspec ep02-wing-breach D11), the dock decontamination room's cycle, and the station radio Hale hands Josh. Part of the sound registry (./index.ts). */

export const samples = {
  // ElevenLabs (scripts/ambience-generate.ts). Recorded only, no procedural fallback.
  /** The lobby fire's roar, a mono loop played low-passed from each `fire` prop while it burns. */
  wingFireRoar: 'assets/audio/ambience/emitter-wing-fire-roar.mp3',
  /** The blast in the lobby as the fire starts, before the fire door seals (openspec ep02-audit-audio-vo D4). */
  wingLobbyExplosion: 'assets/audio/ambience/oneshot-wing-lobby-explosion.mp3',
  /** The flashover as the lobby catches. */
  wingFireIgnite: 'assets/audio/ambience/oneshot-wing-fire-ignite.mp3',
  /** The creature tearing the offices apart: desks, chairs, glass, shelving, a snarl; about 8 s, heard through the lab's wall (openspec ep02-wing-pacing D8). */
  wingOfficeThrash: 'assets/audio/ambience/oneshot-wing-office-thrash.mp3',
  /** The juggernaut crushing the security desk as it forces the lobby door: a smash and shorting electrics (openspec ep02-wing-pacing D9). */
  wingLobbyDeskSmash: 'assets/audio/ambience/oneshot-wing-lobby-desk-smash.mp3',
  // The office kill torn apart in layers, each from its own place in the offices and heard through the lab's wall
  // (openspec ep02-breach-hide-polish D5).
  /** A steel desk flipped and dragged. */
  wingKillDeskFlip: 'assets/audio/ambience/oneshot-wing-kill-desk-flip.mp3',
  /** Monitors smashed off a desk, bursting on the floor. */
  wingKillMonitorBurst: 'assets/audio/ambience/oneshot-wing-kill-monitor-burst.mp3',
  /** A metal shelving rack toppling, its hardware spilling. */
  wingKillShelfTopple: 'assets/audio/ambience/oneshot-wing-kill-shelf-topple.mp3',
  /** A glass partition smashed in. */
  wingKillGlassShatter: 'assets/audio/ambience/oneshot-wing-kill-glass-shatter.mp3',
  /** Chairs hurled into a wall. */
  wingKillChairHurl: 'assets/audio/ambience/oneshot-wing-kill-chair-hurl.mp3',
  /** A body slammed onto a steel desk. */
  wingKillBodySlam: 'assets/audio/ambience/oneshot-wing-kill-body-slam.mp3',
  /** The dock decontamination room locking down: two bolts and a buzz. */
  wingDeconLock: 'assets/audio/ambience/oneshot-wing-decon-lock.mp3',
  /** The dock decontamination room's spray bars: a valve, about 5 s of loud mist, the valves cutting off. */
  wingDeconSpray: 'assets/audio/ambience/oneshot-wing-decon-spray.mp3',
  /** The station radio coming on as Josh takes it from Hale: a chirp and a crackle of squelch. */
  wingRadioBlip: 'assets/audio/ambience/oneshot-wing-radio-blip.mp3',
  // Jay cut off from the squad, heard in the black (openspec ep02-jay-cut-off D3; ElevenLabs, scripts/ambience-generate.ts).
  /** Jay's run from the platform to the Dispatch door: concrete steps, then plating, the door sliding and slamming, the lock, his panting. */
  jayRunCutOff: 'assets/audio/ambience/oneshot-jay-run-cut-off.mp3',
  /** The juggernaut tearing a railing and pillar cladding on the concourse as it comes between Jay and the others. */
  concourseMetalTear: 'assets/audio/ambience/oneshot-concourse-metal-tear.mp3',
  /** One heavy blow on a closed steel door from the far side. */
  doorHeavyBlow: 'assets/audio/ambience/oneshot-door-heavy-blow.mp3',
};
