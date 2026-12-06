/** Episode 2 Port Wing Freight Storage ambience, machinery, and Stalker horror cues (openspec ep02-freight-storage). Part of the sound registry (./index.ts). */

/** Station-wide sounds (spec audio-mix): the backup power coming on is heard at the player, not at a lamp. */
export const stationWide = ['freightBackupOn'] as const;

export const samples = {
  // Lively warehouse room bed & spatial machine emitters (ElevenLabs, scripts/ambience-generate.ts).
  freightHallBed: 'assets/audio/ambience/bed-freight-hall.mp3',
  freightFanLoop: 'assets/audio/ambience/emitter-freight-fan.mp3',
  freightHoistMotor: 'assets/audio/ambience/emitter-freight-hoist.mp3',
  freightBoothHum: 'assets/audio/ambience/emitter-freight-booth.mp3',
  freightChuteHum: 'assets/audio/ambience/emitter-freight-chute.mp3',
  // The plant's engines (two loops in the east corners, mains only) and timed machine life under the bed.
  freightEngineLoop: 'assets/audio/ambience/emitter-freight-engines.mp3',
  freightMachineLife: [
    'assets/audio/ambience/oneshot-freight-machine-hiss.mp3',
    'assets/audio/ambience/oneshot-freight-machine-clank.mp3',
    'assets/audio/ambience/oneshot-freight-machine-cycle.mp3',
  ],
  // The locked grille refusing Josh and the backup relay (Cutscene 1). The blackout itself is the station's `powerDown`.
  freightGrilleDenied: 'assets/audio/ambience/oneshot-freight-grille-denied.mp3',
  freightBackupOn: 'assets/audio/ambience/oneshot-freight-backup-on.mp3',
  // Cutscene 2's cabin reveal (the shutters, the one hit) and the north stair's falling lamp (design 16).
  freightShutterRoll: 'assets/audio/ambience/oneshot-freight-shutter-roll.mp3',
  freightRevealHit: 'assets/audio/ambience/oneshot-freight-reveal-hit.mp3',
  // The hoist lurching into motion at the end of the stare, loud enough to draw the Stalker (openspec ep02-audit-audio-vo D5).
  freightHoistLurch: 'assets/audio/ambience/oneshot-freight-hoist-lurch.mp3',
  freightLampChainSnap: 'assets/audio/ambience/oneshot-freight-lamp-chain-snap.mp3',
  freightLampCrash: 'assets/audio/ambience/oneshot-freight-lamp-crash.mp3',
  // Quiet eerie horror music loop played during Act 2 safe dark flashlight search.
  freightDarkTension: 'assets/audio/ambience/bed-freight-dark-tension.mp3',
  // Timed overhead deep-sea warehouse steel truss creaks (pure atmosphere).
  freightHullCreak: [
    'assets/audio/ambience/oneshot-freight-hull-creak-1.mp3',
    'assets/audio/ambience/oneshot-freight-hull-creak-2.mp3',
  ],
  // Dedicated freight hall machinery & destruction impacts.
  freightGrilleRaise: 'assets/audio/ambience/oneshot-freight-grille-raise.mp3',
  freightChuteWarn: 'assets/audio/ambience/oneshot-freight-chute-warn.mp3',
  freightBinCrash: 'assets/audio/ambience/oneshot-freight-bin-crash.mp3',
  freightBodyDrag: 'assets/audio/ambience/oneshot-freight-body-drag.mp3',
  freightHopperScrape: 'assets/audio/ambience/oneshot-freight-hopper-scrape.mp3',
  freightCageSmash: 'assets/audio/ambience/oneshot-freight-cage-smash.mp3',
  freightRackCollapse: [
    'assets/audio/ambience/oneshot-freight-rack-collapse-1.mp3',
    'assets/audio/ambience/oneshot-freight-rack-collapse-2.mp3',
  ],
  freightJumpScareStinger: 'assets/audio/ambience/oneshot-freight-jumpscare-stinger.mp3',
  // Stalker cutscene & kill horror cues (body drag crunches, deep lurking growls, catch kill roar).
  stalkerBodyCrunch: [
    'assets/audio/ambience/oneshot-stalker-body-crunch-1.mp3',
    'assets/audio/ambience/oneshot-stalker-body-crunch-2.mp3',
  ],
  stalkerLowGrowl: [
    'assets/audio/ambience/oneshot-stalker-low-growl-1.mp3',
    'assets/audio/ambience/oneshot-stalker-low-growl-2.mp3',
  ],
  stalkerCatchRoar: [
    'assets/audio/ambience/oneshot-stalker-catch-roar-1.mp3',
    'assets/audio/ambience/oneshot-stalker-catch-roar-2.mp3',
  ],
} as const satisfies Record<string, string | readonly string[]>;
