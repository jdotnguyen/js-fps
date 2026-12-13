/**
 * How a Freight Storage sound cue is played (openspec ep02-freight-followups D4, D6): the direct sound at its place and its
 * echo copies off the hall's own walls. Pure, so a test can check where every copy lands; `app/session.ts` turns each play
 * into an `audio.play` call.
 *
 * ep02-freight-sound-and-escape D4: the direct sound and its copies are one take (`variant`), each cue carries its own
 * distance (`refDistance`), and steps and intimate breathing never get slapback copies.
 */
import { STATION_WIDE_SOUNDS, type SoundName } from '../../../audio/sounds.ts';
import { STALKER_REF_DISTANCE } from '../../../audio/stalkerAudio.ts';

/** Leave the PA to the scripted denial and power failure, including while Josh is free to move. */
export function freightOwnsPa(room: string | null | undefined): boolean {
  return room === 'freight_entry_hall' || room === 'freight_hall' || room === 'freight_exit_vestibule';
}

export interface CuePoint {
  x: number;
  y: number;
  z: number;
}

/** The hall's walls in world metres (the floor-plan box of its cells). */
export interface HallBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** How far inside a wall an echo copy plays from. */
export const ECHO_WALL_INSET = 0.5;

export interface CuePlay {
  /** Where it plays; left out, it plays at the player (a station-wide sound). */
  at?: CuePoint;
  gain: number;
  reverb: number;
  /** Seconds after the cue. */
  delay?: number;
  cutoff?: number;
  occlude?: boolean;
  /** Multiplies the cue's rate. */
  rateScale?: number;
  /** With `at`: full level out to this distance (m), then falling off. Left out, the engine's default (1.2 m). */
  refDistance?: number;
  /** The take to play. Every play of one cue carries the same one, so an echo is a copy of the hit it follows. */
  variant?: number;
}

export interface CueInput {
  sound: string;
  at?: CuePoint;
  gain?: number;
  reverb?: number;
  occlude?: boolean;
  echo?: boolean;
  hall?: HallBounds;
  /** Where the player hears from. With the hall known, the Stalker fades out as they get away from it (`stalkerReach`). */
  listener?: CuePoint;
  /**
   * This cue's distance (m): full level out to it, then falling off. Overrides the sound's entry in
   * `FREIGHT_REF_DISTANCES` and the Stalker's `STALKER_REF_DISTANCE`. Use it where one sound name serves two jobs (the
   * reveal's body landing shares `stalkerHandSlamConcrete` with the gait's hand touchdowns).
   */
  refDistance?: number;
  /** The take every play of this cue uses (the session picks one per cue). Left out, the engine picks one per play. */
  variant?: number;
}

/**
 * Freight machinery and impacts that must carry across the hall from where they are made, as distances (m) out to which
 * each plays at full level (ep02-freight-sound-and-escape D4). Anything not listed keeps the engine's 1.2 m, and the
 * Stalker its `STALKER_REF_DISTANCE`. These are starting points from the isolated source measurements (the grille raise
 * about -22 LUFS, the hoist lurch about -17 LUFS). Tune them at the listener positions in D6, at `freight_booth` and
 * `freight_cover`, and lower the cue's own gain if one is too loud close up. A sound's direct play and its echo copies
 * share the distance.
 */
export const FREIGHT_REF_DISTANCES: Partial<Record<SoundName, number>> = {
  // Quiet at the source and thin in the low end; it has to reach the booth and the mezzanine.
  freightGrilleRaise: 8,
  // Loud at the source; it has to be located from the cabin before the Stalker's roar answers it.
  freightHoistLurch: 6,
  freightRackCollapse: 5,
  // The hopper and its reject bin: the chute lure, heard from cover at dispatch.
  freightHopperScrape: 5,
  freightBinCrash: 5,
};

/**
 * The distance a cue plays at: its own, else its sound's, else the Stalker's. A value that is not a positive finite
 * number is ignored, since a panner throws on it and a throw inside a frame stops the game loop.
 */
export function cueRefDistance(cue: Pick<CueInput, 'sound' | 'refDistance'>): number | undefined {
  const valid = (v: number | undefined): v is number => v !== undefined && Number.isFinite(v) && v > 0;
  if (valid(cue.refDistance)) return cue.refDistance;
  const listed = FREIGHT_REF_DISTANCES[cue.sound as SoundName];
  if (valid(listed)) return listed;
  return cue.sound.startsWith('stalker') ? STALKER_REF_DISTANCE : undefined;
}

/**
 * Sounds heard dry in the hall, as one clean play with no echo copies, whatever the cue asks: the Stalker's steps
 * (ep02-stalker-sharp-steps D3), and close breathing, sniffs and purrs (ep02-freight-sound-and-escape D4). They keep
 * the room's reverb. Hand slams, landings, roars, calls and impacts keep their copies.
 */
export function isDryCue(sound: string): boolean {
  if (sound.startsWith('stalkerStep')) return true;
  return sound.startsWith('stalker') && /Breath|Sniff|Purr|Inhale|Exhale|IdleBed/.test(sound);
}

/**
 * How far outside the hall the Stalker is heard (ep02-ending-and-credits): at full strength up to `STALKER_HEARD_NEAR` m
 * out (the exit vestibule, looking back through the grille), gone by `STALKER_HEARD_FAR` m. Its cues skip occlusion and
 * carry far so they fill the hall; without this, its prowl after the escape thudded through the walls across the wing,
 * out to the R16a platform 20 m away.
 */
export const STALKER_HEARD_NEAR = 8;
export const STALKER_HEARD_FAR = 16;

/** How far a point is outside the hall's floor plan, m (0 inside it). */
export function outsideHall(p: CuePoint, hall: HallBounds): number {
  const dx = Math.max(hall.x0 - p.x, 0, p.x - hall.x1);
  const dz = Math.max(hall.z0 - p.z, 0, p.z - hall.z1);
  return Math.hypot(dx, dz);
}

/** The share of the Stalker's loudness a listener there hears: 1 in and near the hall, easing to 0 away from it. */
export function stalkerReach(listener: CuePoint, hall: HallBounds): number {
  const u = Math.min(1, Math.max(0, (outsideHall(listener, hall) - STALKER_HEARD_NEAR) / (STALKER_HEARD_FAR - STALKER_HEARD_NEAR)));
  return 1 - u * u * (3 - 2 * u);
}

const ECHO_SOUNDS = new Set<string>(['freightRackCollapse', 'freightCageSmash', 'freightHopperScrape', 'freightBinCrash', 'freightGrilleRaise']);

/**
 * The nearest of the hall's two walls on one axis, `inset` m inside it. The Stalker's echoes use the nearest X wall and the
 * nearest Z wall to the cue.
 */
export function nearestWall(v: number, lo: number, hi: number, inset = ECHO_WALL_INSET): number {
  return v < (lo + hi) / 2 ? lo + inset : hi - inset;
}

/**
 * The plays for one cue (none for the Stalker far from its hall): the sound itself, then (with `echo` and a known hall) a
 * copy off the nearest X wall and one off the nearest Z wall.
 *
 * The Stalker's cues skip occlusion and echo off the hall's walls so they fill the hall. Once the listener is outside
 * the hall, they are heard through the walls (occluded) with no echo copies, and fade out with `stalkerReach`
 * (ep02-breach-hide-polish D6).
 */
export function freightCuePlays(cue: CueInput): CuePlay[] {
  const stalker = cue.sound.startsWith('stalker');
  const placed = stalker && cue.hall && cue.listener && !STATION_WIDE_SOUNDS.has(cue.sound);
  const away = placed ? outsideHall(cue.listener!, cue.hall!) > 0 : false;
  // A step is heard clean in the hall: the copies are delayed, low-passed and detuned, and would smear each thud (ep02-stalker-sharp-steps D3).
  const step = cue.sound.startsWith('stalkerStep');
  const dry = isDryCue(cue.sound);
  const wantsEcho = !away && !dry && (cue.echo ?? (stalker || ECHO_SOUNDS.has(cue.sound)));
  const reach = placed ? stalkerReach(cue.listener!, cue.hall!) : 1;
  if (reach <= 0) return [];
  const gain = (cue.gain ?? 1) * reach;
  const occlude = away ? true : cue.occlude;
  // A station-wide sound plays at the player, so it has no distance or walls.
  const stationWide = STATION_WIDE_SOUNDS.has(cue.sound);
  const refDistance = cue.at && !stationWide ? cueRefDistance(cue) : undefined;
  // Every play of the cue is the same take at the same distance.
  const shared: Pick<CuePlay, 'refDistance' | 'variant'> = {
    ...(refDistance !== undefined ? { refDistance } : {}),
    ...(cue.variant !== undefined ? { variant: cue.variant } : {}),
  };
  const direct: CuePlay = {
    gain,
    reverb: cue.reverb ?? (wantsEcho || (step && !away) ? 0.86 : 0.42),
    ...(cue.at ? { at: cue.at } : {}),
    ...(occlude !== undefined ? { occlude } : {}),
    ...shared,
  };
  if (!wantsEcho || !cue.at || !cue.hall || stationWide) return [direct];
  const { at, hall } = cue;
  const wallX = nearestWall(at.x, hall.x0, hall.x1);
  const wallZ = nearestWall(at.z, hall.z0, hall.z1);
  return [
    direct,
    { at: { x: wallX, y: Math.max(2.2, at.y + 1.5), z: at.z }, gain: gain * 0.44, reverb: 0.94, cutoff: 2400, delay: 0.115, occlude: false, rateScale: 0.985, ...shared },
    { at: { x: at.x, y: Math.max(2.6, at.y + 2.0), z: wallZ }, gain: gain * 0.28, reverb: 0.98, cutoff: 1650, delay: 0.235, occlude: false, rateScale: 0.97, ...shared },
  ];
}
