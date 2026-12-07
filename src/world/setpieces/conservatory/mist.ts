import type { SetPieceLevel } from '../types.ts';

/**
 * The blinding mist's look (ep03-conservatory-overhaul D7): the room's volumetric fog volume and a `FogExp2` override
 * ramp together, so every quality tier, Low included, loses shapes beyond about 3-4 m while the sprinklers run.
 */
export const MIST_FOG = {
  /** The fog volume's density scale at full whiteout (its authored density times this). */
  volumeScale: 1,
  /** `FogExp2` density at full whiteout: at 0.3 a shape 4 m away is about 24% visible. */
  density: 0.3,
  /** `FogExp2` colour at full whiteout: pale, sunlit water droplets rather than a dark haze. */
  color: '#b4c2b8',
  /** Seconds from the sprinklers starting to whiteout. */
  rampIn: 1.5,
  /** Seconds from the sprinklers stopping to clear. */
  rampOut: 3,
} as const;

/**
 * Ramp a room's mist on (to whiteout) or off (to the authored fog), over the `MIST_FOG` times, or at once with
 * `instant` (a reset or restore). Handles without the fog hooks (tests) are left alone.
 */
export function rampMistFog(level: Pick<SetPieceLevel, 'setFogVolume' | 'setRoomFog'>, room: string, on: boolean, instant = false): void {
  const seconds = instant ? 0 : on ? MIST_FOG.rampIn : MIST_FOG.rampOut;
  level.setFogVolume?.(room, on ? MIST_FOG.volumeScale : 0, seconds);
  level.setRoomFog?.(room, on ? MIST_FOG.density : null, seconds, on ? MIST_FOG.color : null);
}
