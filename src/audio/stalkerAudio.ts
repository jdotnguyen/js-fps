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
export const STALKER_STEP_GAIN = { prowl: 4.5, bound: 5.6, hand: 4.4 } as const;
export const STALKER_IDLE_BED_GAIN = 2.0;
export const STALKER_PURR_GAIN = 2.65;
