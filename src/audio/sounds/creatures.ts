/** Creature voices, gaits and movement. Part of the sound registry (./index.ts). */

export const samples = {
  // Zombie voices (Dragon Studio, see CREDITS.md). Variant order is [sound-2, call, sfx]; src/audio/zombieVoices.ts
  // plays them in turn and the boot splash uses ZOMBIE_SPLASH_VARIANT.
  zombieVoice: [
    'assets/audio/zombies/zombie-sound-2.mp3',
    'assets/audio/zombies/zombie-call.mp3',
    'assets/audio/zombies/zombie-sfx.mp3',
  ],
  // The Juggernaut's gait touchdowns (openspec juggernaut-walk-and-roar D8; ElevenLabs, scripts/footsteps-generate.ts).
  juggernautStep: [1, 2, 3, 4].map((i) => `assets/audio/footsteps/foot-juggernaut-step-${i}.mp3`),
  juggernautKnuckle: [1, 2, 3].map((i) => `assets/audio/footsteps/foot-juggernaut-knuckle-${i}.mp3`),
  // The Stalker's floor locomotion, cover strikes, arm swings, blind vocalisations, and passive loop (openspec stalker-audio;
  // ElevenLabs, scripts/creatures-generate.ts).
  stalkerStepProwlMetal: [1, 2, 3, 4].map((i) => `assets/audio/creatures/stalker-step-prowl-metal-${i}.mp3`),
  stalkerStepBoundMetal: [1, 2, 3, 4].map((i) => `assets/audio/creatures/stalker-step-bound-metal-${i}.mp3`),
  stalkerHandSlamMetal: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-hand-slam-metal-${i}.mp3`),
  stalkerStepGrate: [1, 2, 3, 4].map((i) => `assets/audio/creatures/stalker-step-grate-${i}.mp3`),
  // Derived from four sources by `creatures-generate.ts --derive` (ep02-stalker-sharp-steps D1): a walk is the run, a little slower and softer.
  stalkerStepProwlConcrete: ['prowl', 'prowl-sharp'].flatMap((kind) => [1, 2, 3, 4].map((i) => `assets/audio/creatures/stalker-step-${kind}-${i}.mp3`)),
  stalkerStepBoundConcrete: ['punch', 'tight', 'sharp'].flatMap((kind) => [1, 2, 3, 4].map((i) => `assets/audio/creatures/stalker-step-bound-${kind}-${i}.mp3`)),
  // A claw drag on concrete, played now and then under a step (ep02-freight-followups D7).
  stalkerHandSlamConcrete: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-hand-slam-concrete-${i}.mp3`),
  stalkerHitMetalRack: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-hit-metal-rack-${i}.mp3`),
  stalkerScrapeMetal: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-scrape-metal-${i}.mp3`),
  stalkerHitWoodCrate: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-hit-wood-crate-${i}.mp3`),
  stalkerArmSwing: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-arm-swing-${i}.mp3`),
  stalkerCoilChitter: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-coil-chitter-${i}.mp3`),
  stalkerSnarl: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-snarl-${i}.mp3`),
  stalkerDistractRoar: [1, 2].map((i) => `assets/audio/creatures/stalker-distract-roar-${i}.mp3`),
  // Its shriek as it locks onto a sound (stalker-weight-and-clearance D9).
  stalkerAlertShriek: [1, 2, 3].map((i) => `assets/audio/creatures/stalker-alert-shriek-${i}.mp3`),
  stalkerIdleBed: 'assets/audio/creatures/stalker-idle-bed.mp3',
  stalkerIdlePurr: 'assets/audio/creatures/stalker-idle-purr.mp3',
  // Snuffling at the lab's glass door from the spine in the hide scene (ep02-breach-hide-polish D3).
  stalkerSniff: [1, 2].map((i) => `assets/audio/creatures/stalker-sniff-${i}.mp3`),
  // The R06 blade hunter's one shriek as it rises into its first burst (ep01-playthrough-audit D11; ElevenLabs,
  // scripts/creatures-generate.ts). src/ai/huntShrieks.ts picks it.
  bladeShriekBurst: [1, 2, 3].map((i) => `assets/audio/creatures/blade-shriek-burst-${i}.mp3`),
  // The Lab B creature's escape through the vents (trim-lab-wing-encounters; ElevenLabs, scripts/ambience-generate.ts).
  ventCoverRip: 'assets/audio/ambience/oneshot-vent-cover-rip.mp3',
  ventCoverBurst: 'assets/audio/ambience/oneshot-vent-cover-burst.mp3',
  ductBang: [1, 2, 3, 4].map((i) => `assets/audio/ambience/oneshot-duct-bang-${i}.mp3`),
  ductScrape: [1, 2].map((i) => `assets/audio/ambience/oneshot-duct-scrape-${i}.mp3`),
  creatureLand: [1, 2].map((i) => `assets/audio/ambience/oneshot-creature-land-${i}.mp3`),
  grateClatter: 'assets/audio/ambience/oneshot-grate-clatter.mp3',
  // The maimed R10 elite crawling away through the R09 ducts (ep01-playthrough-audit D12; ElevenLabs, scripts/creatures-generate.ts).
  ventCrawl: [1, 2, 3].map((i) => `assets/audio/creatures/vent-crawl-${i}.mp3`),
} as const satisfies Record<string, string | readonly string[]>;

/** The `zombieVoice` clip the boot splash plays while the logo shambles in. */
export const ZOMBIE_SPLASH_VARIANT = 2;
