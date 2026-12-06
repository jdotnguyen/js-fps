/**
 * How a Freight Storage sound cue is played (openspec ep02-freight-followups D4, D6): the direct sound at its place and its
 * echo copies off the hall's own walls. Pure, so a test can check where every copy lands; `app/session.ts` turns each play
 * into an `audio.play` call.
 */
import { STATION_WIDE_SOUNDS } from '../../../audio/sounds.ts';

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
  const wantsEcho = !away && !step && (cue.echo ?? (stalker || ECHO_SOUNDS.has(cue.sound)));
  const reach = placed ? stalkerReach(cue.listener!, cue.hall!) : 1;
  if (reach <= 0) return [];
  const gain = (cue.gain ?? 1) * reach;
  const occlude = away ? true : cue.occlude;
  const direct: CuePlay = { gain, reverb: cue.reverb ?? (wantsEcho || (step && !away) ? 0.86 : 0.42), ...(cue.at ? { at: cue.at } : {}), ...(occlude !== undefined ? { occlude } : {}) };
  // A station-wide sound is heard at the player, so it has no walls to echo off.
  if (!wantsEcho || !cue.at || !cue.hall || STATION_WIDE_SOUNDS.has(cue.sound)) return [direct];
  const { at, hall } = cue;
  const wallX = nearestWall(at.x, hall.x0, hall.x1);
  const wallZ = nearestWall(at.z, hall.z0, hall.z1);
  return [
    direct,
    { at: { x: wallX, y: Math.max(2.2, at.y + 1.5), z: at.z }, gain: gain * 0.44, reverb: 0.94, cutoff: 2400, delay: 0.115, occlude: false, rateScale: 0.985 },
    { at: { x: at.x, y: Math.max(2.6, at.y + 2.0), z: wallZ }, gain: gain * 0.28, reverb: 0.98, cutoff: 1650, delay: 0.235, occlude: false, rateScale: 0.97 },
  ];
}
