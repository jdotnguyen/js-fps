/** The sound of collecting a supply (in-world-audio: Each supply has its own pickup sound; add-pickup-sounds D1, D4). */

import type { EventBus } from '../core/events.ts';
import type { SupplyKind } from '../data/types/level.ts';
import type { AudioEngine } from './engine.ts';
import type { SoundName } from './sounds.ts';

/** `null`: no pickup sound. Taking the shotgun or the rifle is heard as its draw. */
export const PICKUP_SOUNDS: Readonly<Record<SupplyKind, SoundName | null>> = {
  ammo_pistol: 'pickupPistolAmmo',
  ammo_shotgun: 'pickupShells',
  medkit: 'pickupMedkit',
  weapon_shotgun: null,
  // A box of rifle rounds sounds like the pistol's: loose rounds in cardboard (ep04-scar-rifle).
  ammo_rifle: 'pickupPistolAmmo',
  weapon_rifle: null,
};

export const PICKUP_GAIN = 1;
export const PICKUP_REVERB = 0.1;
export const PICKUP_RATE_MIN = 0.96;
export const PICKUP_RATE_MAX = 1.04;

/**
 * Plays the player's own sound for each supply collected: no position, so no panning or occlusion. A recording still
 * loading, or missing, leaves the pickup silent. Returns the unsubscribe function.
 */
export function playPickupSounds(
  events: EventBus,
  audio: Pick<AudioEngine, 'hasSound' | 'play'>,
  random: () => number = Math.random,
): () => void {
  return events.on('pickup:taken', ({ kind }) => {
    const name = PICKUP_SOUNDS[kind];
    if (!name || !audio.hasSound(name)) return;
    const rate = PICKUP_RATE_MIN + random() * (PICKUP_RATE_MAX - PICKUP_RATE_MIN);
    audio.play(name, { bus: 'sfx', gain: PICKUP_GAIN, reverb: PICKUP_REVERB, rate });
  });
}
