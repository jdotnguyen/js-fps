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
}

const ECHO_SOUNDS = new Set<string>(['freightRackCollapse', 'freightCageSmash', 'freightHopperScrape', 'freightBinCrash', 'freightGrilleRaise']);

/**
 * The nearest of the hall's two walls on one axis, `inset` m inside it. The Stalker's echoes use the nearest X wall and the
 * nearest Z wall to the cue.
 */
export function nearestWall(v: number, lo: number, hi: number, inset = ECHO_WALL_INSET): number {
  return v < (lo + hi) / 2 ? lo + inset : hi - inset;
}

/** The plays for one cue: the sound itself, then (with `echo` and a known hall) a copy off the nearest X wall and one off the nearest Z wall. */
export function freightCuePlays(cue: CueInput): CuePlay[] {
  const wantsEcho = cue.echo ?? (cue.sound.startsWith('stalker') || ECHO_SOUNDS.has(cue.sound));
  const gain = cue.gain ?? 1;
  const direct: CuePlay = { gain, reverb: cue.reverb ?? (wantsEcho ? 0.86 : 0.42), ...(cue.at ? { at: cue.at } : {}), ...(cue.occlude !== undefined ? { occlude: cue.occlude } : {}) };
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
