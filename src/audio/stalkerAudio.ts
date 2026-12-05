import type { LimbKind } from '../actors/creature/gait.ts';
import type { HybridMode, StalkerCue } from '../actors/creature/hybridGait.ts';

/**
 * Surface-aware sound name lookup for the blind Stalker creature (openspec stalker-audio D2).
 * Maps gait touchdowns, cover strikes/scrapes, action cues, and passive presence to registered IDs in
 * `src/audio/sounds/creatures.ts`.
 */

export type StalkerSurface = 'plate' | 'grate' | 'concrete';
export type StalkerCover = 'metalRack' | 'metalScrape' | 'woodCrate';

export type StalkerSoundId =
  | 'stalkerStepProwlMetal'
  | 'stalkerStepBoundMetal'
  | 'stalkerHandSlamMetal'
  | 'stalkerStepGrate'
  | 'stalkerStepProwlConcrete'
  | 'stalkerStepBoundConcrete'
  | 'stalkerHandSlamConcrete'
  | 'stalkerClawScrape'
  | 'stalkerHitMetalRack'
  | 'stalkerScrapeMetal'
  | 'stalkerHitWoodCrate'
  | 'stalkerArmSwing'
  | 'stalkerCoilChitter'
  | 'stalkerSnarl'
  | 'stalkerDistractRoar'
  | 'stalkerAlertShriek'
  | 'stalkerIdleBed'
  | 'stalkerIdlePurr';

/** Seamless passive close-mic body loops (gross wet oozing + deep Jurassic-Park raptor purr). */
export const STALKER_IDLE_SOUND: StalkerSoundId = 'stalkerIdleBed';
export const STALKER_PURR_SOUND: StalkerSoundId = 'stalkerIdlePurr';
/** Its shriek as it locks onto a sound it heard (stalker-weight-and-clearance D9). */
export const STALKER_ALERT_SOUND: StalkerSoundId = 'stalkerAlertShriek';
/**
 * Every Stalker sound is heard at full level out to this distance (m) and falls off beyond it: louder over a big hall
 * than the default, so its steps and swings carry (D9).
 */
export const STALKER_REF_DISTANCE = 4.5;

/** Foot or oversized right-hand touchdown sound ID for a gait mode and floor surface. */
export function stalkerTouchdownSound(mode: HybridMode, kind: LimbKind, surface: StalkerSurface): StalkerSoundId {
  if (kind === 'hand') {
    return surface === 'concrete' ? 'stalkerHandSlamConcrete' : 'stalkerHandSlamMetal';
  }
  if (surface === 'grate') return 'stalkerStepGrate';
  const fast = mode === 'bound' || mode === 'charge';
  if (surface === 'concrete') return fast ? 'stalkerStepBoundConcrete' : 'stalkerStepProwlConcrete';
  return fast ? 'stalkerStepBoundMetal' : 'stalkerStepProwlMetal';
}

/** Sound ID when the Stalker strikes or scrapes against cover. */
export function stalkerCoverSound(cover: StalkerCover): StalkerSoundId {
  switch (cover) {
    case 'metalRack':
      return 'stalkerHitMetalRack';
    case 'metalScrape':
      return 'stalkerScrapeMetal';
    case 'woodCrate':
      return 'stalkerHitWoodCrate';
  }
}

/** Sound ID for a `HybridGait` action/vocal cue. */
export function stalkerCueSound(cue: StalkerCue): StalkerSoundId {
  switch (cue) {
    case 'coil':
    case 'snap':
    case 'search':
      return 'stalkerCoilChitter';
    case 'bound':
    case 'sweep':
    case 'charge':
    case 'lunge':
      return 'stalkerSnarl';
    case 'armSwing':
    case 'strike':
      return 'stalkerArmSwing';
  }
}

/**
 * The gains the Freight Storage set piece and the session play the Stalker's own sounds at (ep02-freight-followups D7).
 * Kept here so `stalkerAudio.test.ts` can hold the idle bed under the steps at the levels they are actually heard at.
 */
export const STALKER_STEP_GAIN = { prowl: 4.5, bound: 5.6, hand: 4.4, scrape: 3.4 } as const;
export const STALKER_IDLE_BED_GAIN = 2.0;
export const STALKER_PURR_GAIN = 2.65;

/** The claw scrape plays on about 1 in 4 prowl steps and 1 in 3 bound steps, and at most once per this many seconds. */
export const SCRAPE_CHANCE = { prowl: 1 / 4, bound: 1 / 3 } as const;
export const SCRAPE_MIN_INTERVAL = 1.2;

/**
 * Decides which touchdowns carry a claw scrape: a chance by gait, never twice within `SCRAPE_MIN_INTERVAL` seconds, so
 * it reads as an occasional layer over the thud and never as a run of ticks. `now` is any steady clock in seconds.
 */
export class StalkerScrapePicker {
  private last = -Infinity;

  private readonly rand: () => number;

  constructor(rand: () => number = Math.random) {
    this.rand = rand;
  }

  /** True when this touchdown should also scrape. */
  shouldScrape(mode: 'prowl' | 'bound', now: number): boolean {
    if (now - this.last < SCRAPE_MIN_INTERVAL) return false;
    if (this.rand() >= SCRAPE_CHANCE[mode]) return false;
    this.last = now;
    return true;
  }

  reset(): void {
    this.last = -Infinity;
  }
}
