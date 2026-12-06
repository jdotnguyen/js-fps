/**
 * The Security Room's shots as functions of time (openspec ep02-ending-and-credits D8):
 *
 * - **Prelude:** a list of shots, each a hard cut from the last, then a blackout before the first card. As authored: a
 *   shallow-focus move low along the bloodied desk, past the keyboard and the dead guard's hand, that rises to the
 *   monitor where Priya walks the hallway; then the monitor square to the lens and filling the frame, its camera zooming
 *   in on her as she comes. Under reduced motion each shot holds its last framing and the feed its last zoom.
 * - **Mid-roll:** the locked-off wide shot from the office's high corner, the hallway feed empty. Priya comes in through
 *   the office door, stops, turns her head to the lens and then her shoulders, and the shot holds about a second.
 *
 * Pure: the stage and the view read a sample each frame, so tests can check every beat without a renderer.
 */
import { midRollSeconds, preludeSeconds as preludeLength, shotSeconds, type SecurityRoomData, type SecurityRoomShot, type SecurityRoomWalk } from './securityRoomData.ts';

type V3 = [number, number, number];

export interface PriyaSample {
  /** Where she stands: on the feed (the hallway set) or in the office. */
  where: 'hall' | 'office';
  at: V3;
  /** Body heading, radians (Humanoid convention: forward is (-sin h, 0, -cos h)). */
  heading: number;
  /** Walking speed now, m/s (0 when standing). */
  speed: number;
  /** Her head turned to the lens. */
  look: boolean;
}

/** The depth of field: the distance in focus (m), the depth around it that stays sharp, and the blur (0: none). */
export interface FocusSample {
  distance: number;
  range: number;
  bokeh: number;
}

export interface ShotSample {
  /**
   * The lens. With `screen` set, the stage puts it that far (m) in front of the desk monitor's screen, square to it and
   * looking at its middle; `from` and `lookAt` are then unused.
   */
  camera: { from: V3; lookAt: V3; fov: number; screen?: number };
  focus: FocusSample;
  /** The monitor's camera: its field of view, and whether it keeps Priya in the middle of its frame. */
  feed: { fov: number; track: boolean };
  /** Nothing drawn: the blackout before the cards. */
  black: boolean;
  /** Seen through the office's security camera (`midRoll.cctv`): the stage's CCTV feed drawn over the whole view. */
  cctv?: true;
  priya: PriyaSample;
  /** The shot has run its length. */
  done: boolean;
}

/** Everything sharp, as the corner camera of the mid-roll sees the room. */
export const NO_FOCUS: FocusSample = { distance: 3, range: 1, bokeh: 0 };

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;
const lerp3 = (a: readonly number[], b: readonly number[], u: number): V3 => [lerp(a[0]!, b[0]!, u), lerp(a[1]!, b[1]!, u), lerp(a[2]!, b[2]!, u)];

/** A uniform Catmull-Rom point between `p1` and `p2`, `u` of the way, so a move flows through its keys without stopping. */
function catmull(p0: readonly number[], p1: readonly number[], p2: readonly number[], p3: readonly number[], u: number): V3 {
  const u2 = u * u;
  const u3 = u2 * u;
  const out: number[] = [];
  for (let i = 0; i < 3; i++) {
    out.push(0.5 * (2 * p1[i]! + (-p0[i]! + p2[i]!) * u + (2 * p0[i]! - 5 * p1[i]! + 4 * p2[i]! - p3[i]!) * u2 + (-p0[i]! + 3 * p1[i]! - 3 * p2[i]! + p3[i]!) * u3));
  }
  return out as V3;
}

/** The heading that faces from `a` toward `b`. */
export function headingToward(a: readonly number[], b: readonly number[]): number {
  return Math.atan2(-(b[0]! - a[0]!), -(b[2]! - a[2]!));
}

/** Turn from `a` to `b` by the short way round, `u` of the way. */
function lerpAngle(a: number, b: number, u: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * u;
}

/** Where a walk has her `t` s into the shot, her heading, and whether she is still walking. */
export function walkAt(w: SecurityRoomWalk, t: number): { at: V3; heading: number; speed: number; arrived: boolean } {
  const length = Math.hypot(w.to[0] - w.from[0], w.to[2] - w.from[2]);
  const gone = Math.max(0, t - w.start) * w.speed;
  const arrived = gone >= length;
  const u = length > 0 ? Math.min(1, gone / length) : 1;
  return { at: lerp3(w.from, w.to, u), heading: headingToward(w.from, w.to), speed: t >= w.start && !arrived ? w.speed : 0, arrived };
}

export const preludeSeconds = (d: Pick<SecurityRoomData, 'prelude'>): number => preludeLength(d.prelude);

/** A track's bar lines: the first, and the bar's length, in seconds of the track. */
export interface Bars {
  first: number;
  bar: number;
}

/** A shot played over `seconds` instead of its authored length: a move's keys spread or squeezed, a screen push retimed. */
function retimed(s: SecurityRoomShot, seconds: number): SecurityRoomShot {
  if (s.screen) return { ...s, screen: { ...s.screen, seconds } };
  const scale = seconds / shotSeconds(s);
  return { ...s, keys: s.keys!.map((k) => ({ ...k, at: k.at * scale })) };
}

/**
 * The prelude fitted to the radio, which is `trackAt` s into its track as the prelude starts: the last shot is
 * stretched or squeezed by up to half a bar so that it ends, and the picture cuts to black, on a bar line, the downbeat.
 * The black holds whole bars (at least one), so the first card lands on a downbeat too.
 */
export function fitPrelude(p: SecurityRoomData['prelude'], trackAt: number, bars: Bars): SecurityRoomData['prelude'] {
  const last = p.shots.at(-1)!;
  const end = trackAt + preludeLength({ ...p, black: 0 });
  // The nearest bar line to where the shots would end (on a tie, the later one).
  const k = Math.floor((end - bars.first) / bars.bar + 0.5);
  const cut = bars.first + k * bars.bar;
  const black = Math.max(1, Math.round(p.black / bars.bar)) * bars.bar;
  return { ...p, shots: [...p.shots.slice(0, -1), retimed(last, shotSeconds(last) + (cut - end))], black };
}

/**
 * The snap-cut fitted to the radio, which is `trackAt` s into its track as the shot starts: its hold is stretched or
 * squeezed by up to half a bar so that the hard cut back to the roll lands on a bar line, the downbeat, as the prelude's
 * cut to black does (ep02-security-room-hails D8).
 */
export function fitMidRoll(m: SecurityRoomData['midRoll'], trackAt: number, bars: Bars): SecurityRoomData['midRoll'] {
  const end = trackAt + midRollSeconds(m);
  // The nearest bar line to where the shot would end (on a tie, the later one).
  const k = Math.floor((end - bars.first) / bars.bar + 0.5);
  return { ...m, hold: m.hold + (bars.first + k * bars.bar - end) };
}

/** The lens and focus of one shot, `t` s into it (eased over the shot; the last framing under reduced motion). */
function frame(s: SecurityRoomShot, t: number, reducedMotion: boolean): Pick<ShotSample, 'camera' | 'focus'> {
  const length = shotSeconds(s);
  const u = reducedMotion ? 1 : smooth(length > 0 ? t / length : 1);
  if (s.screen) {
    const distance = lerp(s.screen.distance[0], s.screen.distance[1], u);
    return { camera: { from: [0, 0, 0], lookAt: [0, 0, 0], fov: s.screen.fov, screen: distance }, focus: { distance, range: s.range, bokeh: s.bokeh } };
  }
  const keys = s.keys!;
  // Eased time along the keys: the move sets off and settles gently, and flows through the keys between.
  const at = u * length;
  let i = 0;
  while (i < keys.length - 2 && at > keys[i + 1]!.at) i++;
  const k1 = keys[i]!;
  const k2 = keys[i + 1]!;
  const k0 = keys[i - 1] ?? k1;
  const k3 = keys[i + 2] ?? k2;
  const v = clamp01((at - k1.at) / Math.max(1e-6, k2.at - k1.at));
  return {
    camera: { from: catmull(k0.from, k1.from, k2.from, k3.from, v), lookAt: catmull(k0.lookAt, k1.lookAt, k2.lookAt, k3.lookAt, v), fov: lerp(k1.fov, k2.fov, v) },
    focus: { distance: lerp(k1.focus, k2.focus, v), range: s.range, bokeh: s.bokeh },
  };
}

/** The prelude `t` s in: which shot, its framing, the feed's zoom, and Priya on the hallway feed. */
export function samplePrelude(d: Pick<SecurityRoomData, 'prelude' | 'feed'>, t: number, reducedMotion: boolean): ShotSample {
  const walk = walkAt(d.prelude.priya, t);
  const priya: PriyaSample = { where: 'hall', at: walk.at, heading: walk.heading, speed: walk.speed, look: false };
  let start = 0;
  for (const s of d.prelude.shots) {
    const length = shotSeconds(s);
    if (t < start + length) {
      const into = t - start;
      const u = reducedMotion ? 1 : smooth(into / length);
      const feed = s.feed ? { fov: lerp(s.feed.fov[0], s.feed.fov[1], u), track: s.feed.track } : { fov: d.feed.fov, track: false };
      return { ...frame(s, into, reducedMotion), feed, black: false, priya, done: false };
    }
    start += length;
  }
  // The blackout: the last shot's framing held, nothing drawn.
  const last = d.prelude.shots.at(-1)!;
  return { ...frame(last, shotSeconds(last), true), feed: { fov: d.feed.fov, track: false }, black: true, priya, done: t >= preludeSeconds(d) };
}

/** The mid-roll shot `t` s in: always the corner's framing, everything sharp, the feed at rest; through the CCTV with `cctv`. */
export function sampleMidRoll(d: Pick<SecurityRoomData, 'midRoll' | 'camera' | 'feed'>, t: number): ShotSample {
  const m = d.midRoll;
  const c = d.camera;
  const walk = walkAt(m.priya, t);
  const lens = headingToward(walk.at, c.from);
  const heading = lerpAngle(walk.heading, lens, smooth((t - m.turnAt) / m.turn));
  return {
    camera: { from: [...c.from], lookAt: [...c.lookAt], fov: c.fov },
    focus: NO_FOCUS,
    feed: { fov: d.feed.fov, track: false },
    black: false,
    ...(m.cctv ? { cctv: true as const } : {}),
    priya: { where: 'office', at: walk.at, heading, speed: walk.speed, look: t >= m.lookAt },
    done: t >= midRollSeconds(m),
  };
}
