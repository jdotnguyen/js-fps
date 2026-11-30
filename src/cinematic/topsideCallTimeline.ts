import { MOVE_KINDS, shotIndexAt, shotLength, type CinematicScene, type CinematicShot, type Ease, type FocusKey, type MoveKind } from '../data/types/cinematic.ts';

/**
 * The post-credits scene's timeline (openspec post-credits-two-weeks-before D6, D9; post-credits-topside-call D4, D7):
 * what the picture, the props and the sound are doing at any moment of the scene, from its data
 * (data/episodes/ep01/cinematic/topside_call.json). Pure maths, no three.js and no clock of its own: the scene module samples it with
 * the audio clock's time, and a test can sample any instant.
 */

export type Vec3 = readonly [number, number, number];

export interface CameraSample {
  position: Vec3;
  target: Vec3;
  /** Vertical field of view in degrees. */
  fov: number;
}

/** `DepthOfFieldEffect`'s `worldFocusDistance`, `worldFocusRange` and `bokehScale`. */
export interface FocusSample {
  distance: number;
  range: number;
  bokeh: number;
}

/**
 * Topside's set movements at one moment, summed: the head's `turn`, `tilt` and `nod` in degrees, the left hand's `lift`
 * in metres, and the right index finger's `tap` in degrees.
 */
export type TopsideMove = Record<MoveKind, number>;

export interface ShotView {
  id: string;
  /** Seconds since this shot's cut. */
  time: number;
  camera: CameraSample;
  focus: FocusSample;
  /** `look` is the point Topside's head turns to, or null for no look target. */
  topside: { pose: string; look: Vec3 | null };
  /** Degrees Topside's head leans forward, toward the lens, on top of his pose. */
  headTilt: number;
  move: TopsideMove;
}

export interface ActiveLine {
  id: string;
  /** Seconds since the line started. */
  elapsed: number;
  duration: number;
}

/**
 * The phone on the table: `dark` before it rings, `ringing` until it is answered (buzzing, and shaking, in bursts while
 * `buzzing`), `answered` with the call's running time, and `ended` once the masked man hangs up.
 */
export interface PhoneSample {
  state: 'dark' | 'ringing' | 'answered' | 'ended';
  buzzing: boolean;
  /** Seconds the call has run: 0 until it is answered, and its whole length once it has ended. */
  seconds: number;
}

/** The tablet's feed: where in its clip it should be now (D4: the timeline owns the clock). */
export interface FeedSample {
  time: number;
}

export interface TimelineSample {
  /** `card`: before the first shot. `black`: from the bass hit. `done`: the scene is over. */
  phase: 'card' | 'shot' | 'black' | 'done';
  /** Opacity of the black layer over the picture, 0..1. */
  black: number;
  /** Opacity of the card's text on that black, 0..1. */
  card: number;
  /** Level of the room's sound (lounge track and crowd), 0..1: up with the picture, cut at the bass hit. */
  room: number;
  /** The picture, in the `shot` phase only. */
  view: ShotView | null;
  line: ActiveLine | null;
  phone: PhoneSample;
  /** Null while the tablet is dark: before the feed starts, and from the bass hit. */
  feed: FeedSample | null;
}

/** Everything the scene schedules on the audio clock, in scene seconds. */
export interface TimelineSchedule {
  /** The first picture: the room's sound starts here and fades up over `fadeIn`. */
  pictureAt: number;
  fadeIn: number;
  lines: ReadonlyArray<{ id: string; at: number }>;
  /** The phone: its caller, each burst of its buzz, the speaker's click as it is answered and the tone as it hangs up. */
  phone: { caller: string; buzzes: ReadonlyArray<{ at: number; until: number }>; answer: number; end: number };
  /** The tablet's clip starts here. */
  feedAt: number;
  /** The lounge track falls from its full level to silence between these, ahead of the last shot. */
  musicFade: { from: number; to: number };
  /** The bass hit, the cut to black and the end of the room's sound. */
  bassHitAt: number;
  endAt: number;
}

export interface SampleOptions {
  /**
   * Each shot holds its last camera key; focus, the head tilt, the set movements, the phone and the feed still run (spec
   * "Reduced motion").
   */
  reducedMotion: boolean;
  /** How long a line is on (the recording's length, or longer for its subtitle). */
  lineSeconds: (id: string) => number;
}

/** The phone buzzes for `on` seconds of every `period`, from the ring until it is answered. */
export const BUZZ = { on: 0.8, period: 2 } as const;

/** Each burst of the buzz, the last cut short by the answer. */
function buzzes(phone: CinematicScene['phone']): Array<{ at: number; until: number }> {
  const out: Array<{ at: number; until: number }> = [];
  for (let at = phone.ring; at < phone.answer; at += BUZZ.period) out.push({ at, until: Math.min(at + BUZZ.on, phone.answer) });
  return out;
}

export function phoneAt(phone: CinematicScene['phone'], t: number): PhoneSample {
  if (t < phone.ring) return { state: 'dark', buzzing: false, seconds: 0 };
  if (t < phone.answer) return { state: 'ringing', buzzing: (t - phone.ring) % BUZZ.period < BUZZ.on, seconds: 0 };
  if (t < phone.end) return { state: 'answered', buzzing: false, seconds: t - phone.answer };
  return { state: 'ended', buzzing: false, seconds: phone.end - phone.answer };
}

export function timelineSchedule(scene: CinematicScene): TimelineSchedule {
  const first = scene.shots[0]!;
  return {
    pictureAt: first.start,
    fadeIn: first.fadeIn ?? 0,
    lines: scene.shots.flatMap((s) => s.lines.map((l) => ({ id: l.id, at: s.start + l.at }))),
    phone: { caller: scene.phone.caller, buzzes: buzzes(scene.phone), answer: scene.phone.answer, end: scene.phone.end },
    feedAt: scene.feed.start,
    musicFade: { from: scene.shots.at(-1)!.start - scene.musicFadeOut, to: scene.shots.at(-1)!.start },
    bassHitAt: scene.bassHit.at,
    endAt: scene.bassHit.at + scene.blackSeconds,
  };
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

const EASE: Record<Ease, (u: number) => number> = {
  linear: (u) => u,
  out: (u) => 1 - (1 - u) ** 3,
  inOut: (u) => u * u * (3 - 2 * u),
};

/**
 * Where a track is at `time`: its ease runs once from the first key to the last (so a many-keyed arc slows only at its
 * end), then `i` and `u` place that eased time between key `i` and the next. Outside the keys the end keys hold.
 */
function trackAt(keys: ReadonlyArray<{ t: number }>, ease: Ease | undefined, time: number): { i: number; u: number } {
  const from = keys[0]!.t;
  const to = keys[keys.length - 1]!.t;
  if (keys.length === 1 || time <= from) return { i: 0, u: 0 };
  const eased = from + (to - from) * EASE[ease ?? 'linear'](clamp01((time - from) / (to - from)));
  let i = 0;
  while (i < keys.length - 2 && eased > keys[i + 1]!.t) i++;
  return { i, u: clamp01((eased - keys[i]!.t) / (keys[i + 1]!.t - keys[i]!.t)) };
}

/** A smooth curve through the keys' points (cubic Hermite, finite-difference tangents); a straight line for two keys. */
function curve(keys: ReadonlyArray<{ t: number }>, points: readonly Vec3[], i: number, u: number): Vec3 {
  if (points.length === 1) return points[0]!;
  const last = points.length - 1;
  const span = keys[i + 1]!.t - keys[i]!.t;
  const slope = (k: number, axis: 0 | 1 | 2): number => {
    const a = Math.max(0, k - 1);
    const b = Math.min(last, k + 1);
    return (points[b]![axis] - points[a]![axis]) / (keys[b]!.t - keys[a]!.t);
  };
  const u2 = u * u;
  const u3 = u2 * u;
  const at = (axis: 0 | 1 | 2): number =>
    (2 * u3 - 3 * u2 + 1) * points[i]![axis] +
    (u3 - 2 * u2 + u) * span * slope(i, axis) +
    (-2 * u3 + 3 * u2) * points[i + 1]![axis] +
    (u3 - u2) * span * slope(i + 1, axis);
  return [at(0), at(1), at(2)];
}

/** Vertical angle of a 35 mm equivalent lens: a 24 mm tall frame. */
export const lensFov = (lens: number): number => (2 * Math.atan(12 / lens) * 180) / Math.PI;

function cameraAt(shot: CinematicShot, time: number, reducedMotion: boolean): CameraSample {
  const { keys, ease, lens } = shot.camera;
  const { i, u } = reducedMotion ? trackAt(keys, ease, keys[keys.length - 1]!.t) : trackAt(keys, ease, time);
  return {
    position: curve(keys, keys.map((k) => k.position), i, u),
    target: curve(keys, keys.map((k) => k.target), i, u),
    fov: lensFov(lens),
  };
}

/** A focus key on a mark follows it: its distance is measured from where the camera is now to the mark. */
function focusAt(scene: CinematicScene, shot: CinematicShot, time: number, camera: Vec3): FocusSample {
  const { keys, ease } = shot.focus;
  const { i, u } = trackAt(keys, ease, time);
  const resolve = (key: FocusKey): FocusSample => {
    const mark = key.on === undefined ? null : scene.staging.marks[key.on]!;
    const distance = mark ? Math.hypot(mark[0] - camera[0], mark[1] - camera[1], mark[2] - camera[2]) : key.distance!;
    return { distance, range: key.range, bokeh: key.bokeh };
  };
  const a = resolve(keys[i]!);
  const b = resolve(keys[i + 1] ?? keys[i]!);
  return { distance: lerp(a.distance, b.distance, u), range: lerp(a.range, b.range, u), bokeh: lerp(a.bokeh, b.bokeh, u) };
}

/** A set movement's share of its full reach, `u` of the way through it: eased in to the middle and back out. */
const swell = (u: number): number => EASE.inOut(clamp01(1 - Math.abs(2 * u - 1)));

function moveAt(shot: CinematicShot, time: number): TopsideMove {
  const sum: TopsideMove = { turn: 0, tilt: 0, nod: 0, lift: 0, tap: 0 };
  for (const move of shot.moves ?? []) {
    // Timed from its line, or from the cut.
    const from = (move.line === undefined ? 0 : shot.lines.find((l) => l.id === move.line)!.at) + move.at;
    const share = swell((time - from) / move.duration);
    for (const kind of MOVE_KINDS) sum[kind] += (move[kind] ?? 0) * share;
  }
  return sum;
}

function viewAt(scene: CinematicScene, shot: CinematicShot, time: number, options: SampleOptions): ShotView {
  const camera = cameraAt(shot, time, options.reducedMotion);
  const tilt = shot.headTilt;
  const { pose, look } = shot.topside;
  return {
    id: shot.id,
    time,
    camera,
    focus: focusAt(scene, shot, time, camera.position),
    topside: { pose, look: look === null ? null : scene.staging.marks[look]! },
    headTilt: tilt ? tilt.degrees * EASE.inOut(clamp01((time - tilt.at) / tilt.duration)) : 0,
    move: moveAt(shot, time),
  };
}

function cardAt({ fadeIn, hold, fadeOut }: CinematicScene['card'], t: number): number {
  if (t < 0 || t >= fadeIn + hold + fadeOut) return 0;
  if (t < fadeIn) return t / fadeIn;
  if (t < fadeIn + hold) return 1;
  return clamp01((fadeIn + hold + fadeOut - t) / fadeOut);
}

export function sampleTimeline(scene: CinematicScene, t: number, options: SampleOptions): TimelineSample {
  const { pictureAt, fadeIn, bassHitAt, endAt } = timelineSchedule(scene);
  const phone = phoneAt(scene.phone, t);
  const silent = { card: 0, room: 0, view: null, line: null, phone };
  if (t >= bassHitAt) return { phase: t >= endAt ? 'done' : 'black', black: 1, ...silent, feed: null };
  const feed = t >= scene.feed.start ? { time: t - scene.feed.start } : null;
  if (t < pictureAt) return { ...silent, phase: 'card', black: 1, card: cardAt(scene.card, t), feed };

  const i = shotIndexAt(scene, t);
  const shot = scene.shots[i]!;
  const time = Math.min(t - shot.start, shotLength(scene, i));
  const up = shot.fadeIn ? clamp01(time / shot.fadeIn) : 1;

  let line: ActiveLine | null = null;
  for (const cue of shot.lines) {
    const elapsed = time - cue.at;
    if (elapsed < 0) break;
    const duration = options.lineSeconds(cue.id);
    line = elapsed < duration ? { id: cue.id, elapsed, duration } : null;
  }

  return {
    phase: 'shot',
    black: 1 - up,
    card: 0,
    room: fadeIn > 0 ? clamp01((t - pictureAt) / fadeIn) : 1,
    view: viewAt(scene, shot, time, options),
    line,
    phone,
    feed,
  };
}
