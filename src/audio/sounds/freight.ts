/** Episode 2 Port Wing Freight Storage ambience, machinery, and Stalker horror cues (openspec ep02-freight-storage). Part of the sound registry (./index.ts). */

/** Station-wide sounds (spec audio-mix): the backup power coming on is heard at the player, not at a lamp. */
export const stationWide = ['freightBackupOn'] as const;

// Short, since every area's paths are in the startup bundle, which has a hard budget (startup-bundle spec).
const ambience = (name: string): string => `assets/audio/ambience/${name}.mp3`;

export const samples = {
  freightGlassIn: 'assets/audio/creatures/freight-glass-in.mp3',
  freightGlassOut: 'assets/audio/creatures/freight-glass-out.mp3',
  freightTaste: 'assets/audio/creatures/freight-taste.mp3',
  freightThroat: 'assets/audio/creatures/freight-throat.mp3',
  freightListen: 'assets/audio/creatures/freight-listen.mp3',
  freightCoil: 'assets/audio/creatures/freight-coil.mp3',
  freightWithdraw: 'assets/audio/creatures/freight-withdraw.mp3',
  freightLanding: 'assets/audio/creatures/freight-landing.mp3',
  freightLift: ambience('oneshot-freight-lift'),
  freightDescent: ambience('oneshot-freight-descent'),
  freightLock: ambience('oneshot-freight-lock'),
  freightBars: ambience('oneshot-freight-bars'),
  freightCable: ambience('oneshot-freight-cable'),
  freightLoad: ambience('oneshot-freight-load'),
  freightClamp: ambience('oneshot-freight-clamp'),
  freightBuckle: ambience('oneshot-freight-buckle'),
  freightSettle: ambience('oneshot-freight-settle'),
  freightShelf: ambience('oneshot-freight-shelf'),
  freightShift: ambience('oneshot-freight-shift'),
  freightDrop: ambience('oneshot-freight-drop'),
  freightStrain: ambience('oneshot-freight-strain'),
  freightHousing: ambience('oneshot-freight-housing'),
  freightVent: ambience('oneshot-freight-vent'),
  freightBin: ambience('oneshot-freight-bin'),
  freightStatic: ambience('oneshot-freight-static'),
  freightJoshSteady: 'assets/vo/react_josh_steady.mp3',
  freightJoshRun: 'assets/vo/react_josh_run.mp3',
  freightJoshRelief: 'assets/vo/react_josh_relief.mp3',
  // Lively warehouse room bed & spatial machine emitters (ElevenLabs, scripts/ambience-generate.ts).
  freightHallBed: ambience('bed-freight-hall'),
  freightFanLoop: ambience('emitter-freight-fan'),
  freightHoistMotor: ambience('emitter-freight-hoist'),
  freightBoothHum: ambience('emitter-freight-booth'),
  freightChuteHum: ambience('emitter-freight-chute'),
  // The plant's engines (two loops in the east corners, mains only) and timed machine life under the bed.
  freightEngineLoop: ambience('emitter-freight-engines'),
  freightMachineLife: [
    ambience('oneshot-freight-machine-hiss'),
    ambience('oneshot-freight-machine-clank'),
    ambience('oneshot-freight-machine-cycle'),
  ],
  // The locked grille refusing Josh and the backup relay (Cutscene 1). The blackout itself is the station's `powerDown`.
  freightGrilleDenied: ambience('oneshot-freight-grille-denied'),
  freightBackupOn: ambience('oneshot-freight-backup-on'),
  // Cutscene 2's cabin reveal (the shutters, the one hit) and the north stair's falling lamp (design 16).
  freightShutterRoll: ambience('oneshot-freight-shutter-roll'),
  freightRevealHit: ambience('oneshot-freight-reveal-hit'),
  // The hoist lurching into motion at the end of the stare, loud enough to draw the Stalker (openspec ep02-audit-audio-vo D5).
  freightHoistLurch: ambience('oneshot-freight-hoist-lurch'),
  freightLampChainSnap: ambience('oneshot-freight-lamp-chain-snap'),
  freightLampCrash: ambience('oneshot-freight-lamp-crash'),
  // Quiet eerie horror music loop played during Act 2 safe dark flashlight search.
  freightDarkTension: ambience('bed-freight-dark-tension'),
  // Timed overhead deep-sea warehouse steel truss creaks (pure atmosphere).
  freightHullCreak: [
    ambience('oneshot-freight-hull-creak-1'),
    ambience('oneshot-freight-hull-creak-2'),
  ],
  // Dedicated freight hall machinery & destruction impacts.
  freightGrilleRaise: ambience('oneshot-freight-grille-raise'),
  freightChuteWarn: ambience('oneshot-freight-chute-warn'),
  freightBinCrash: ambience('oneshot-freight-bin-crash'),
  freightBodyDrag: ambience('oneshot-freight-body-drag'),
  freightHopperScrape: ambience('oneshot-freight-hopper-scrape'),
  freightCageSmash: ambience('oneshot-freight-cage-smash'),
  freightRackCollapse: [
    ambience('oneshot-freight-rack-collapse-1'),
    ambience('oneshot-freight-rack-collapse-2'),
  ],
  freightJumpScareStinger: ambience('oneshot-freight-jumpscare-stinger'),
  // Stalker cutscene & kill horror cues (body drag crunches, deep lurking growls, catch kill roar).
  stalkerBodyCrunch: [
    ambience('oneshot-stalker-body-crunch-1'),
    ambience('oneshot-stalker-body-crunch-2'),
  ],
  stalkerLowGrowl: [
    ambience('oneshot-stalker-low-growl-1'),
    ambience('oneshot-stalker-low-growl-2'),
  ],
  stalkerCatchRoar: [
    ambience('oneshot-stalker-catch-roar-1'),
    ambience('oneshot-stalker-catch-roar-2'),
  ],
} as const satisfies Record<string, string | readonly string[]>;
