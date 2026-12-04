import { MOVE_KINDS, shotIndexAt, shotLength, type CinematicCard, type CinematicShot, type CinematicShots, type Ease, type FocusKey, type MoveKind } from '../data/types/cinematic.ts';

/**
 * A cutscene's shots over time (openspec post-credits-two-weeks-before D6, D9; post-credits-topside-call D4, D7;
 * ep02-sub-descent-cinematic D2): where the camera is and what it focuses on, each actor's pose and look, the set
 * movements, the lines, and the card and the black around the shots, at any moment of the scene. Pure maths, no three.js
 * and no clock of its own: the player samples it with the audio clock's time, and a test can sample any instant. A scene's
 * own timeline (its props, its sound) is laid over this one (topsideCallTimeline.ts).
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
 * How blurred a point `distance` metres from the camera is, from 0 (sharp) to 1 (the shot's full bokeh), as
 * `CircleOfConfusionMaterial` draws it: `smoothstep(0, range, |distance - focus|)`. `range` is where the blur is full,
 * not the depth that stays sharp: half of it is already half blurred (ep02-sub-descent-cinematic D12, the third watch).
 * A shot with no bokeh has no depth of field: everything in it is sharp.
 */
export function blurAt(focus: FocusSample, distance: number): number {
  if (focus.bokeh <= 0) return 0;
  const x = Math.min(1, Math.abs(distance - focus.distance) / focus.range);
  return x * x * (3 - 2 * x);
}
/** The most blur that still reads as sharp: about a tenth of a shot's full bokeh. */
export const SHARP = 0.1;

/**
 * The set movements at one moment, summed: the head's `turn`, `tilt` and `nod` in degrees, the left hand's `lift` in
 * metres, and the right index finger's `tap` in degrees.
 */
export type ActorMove = Record<MoveKind, number>;

/**
 * An actor's body in a shot: its pose, and the point its head turns to, or null for no look target. When the shot turns
 * the look (`lookTo`), the point it turns to and how far it has gone, 0..1, eased; the stage blends the look between them.
 */
export interface ActorView {
  pose: string;
  look: Vec3 | null;
  lookTo?: Vec3;
  lookBlend?: number;
}

export interface ShotView {
  id: string;
  /** Seconds since this shot's cut. */
  time: number;
  /** The set the shot is in, or null for a scene of one set. */
  set: string | null;
  camera: CameraSample;
  focus: FocusSample;
  /** Every actor in the staging, by id, as this shot has them (or the last shot that named them). */
  cast: Readonly<Record<string, ActorView>>;
  /** Degrees the actor's head leans forward, toward the lens, on top of its pose. */
  headTilt: number;
  move: ActorMove;
}

export interface ActiveLine {
  id: string;
  /** Seconds since the line started. */
  elapsed: number;
  duration: number;
}

export interface ShotsSample {
  /** `card`: before the first shot. `black`: from the cut to black. `done`: the scene is over. */
  phase: 'card' | 'shot' | 'black' | 'done';
  /** Opacity of the black layer over the picture, 0..1. */
  black: number;
  /** Opacity of the card's text on that black, 0..1. */
  card: number;
  /** The picture, in the `shot` phase only. */
  view: ShotView | null;
  line: ActiveLine | null;
}

/** The ends of a scene: its cut to black, and the end of the black after it. */
export interface SceneEnds {
  cut: number;
  end: number;
}

export interface SampleOptions {
  /**
   * Each shot holds its last camera key; focus, the head tilt, the set movements and everything else still run (spec
   * "Reduced motion").
   */
  reducedMotion: boolean;
  /** How long a line is on (the recording's length, or longer for its subtitle). */
  lineSeconds: (id: string) => number;
}

/** Every line cue in scene time, in order. */
export function lineCues(scene: Pick<CinematicShots, 'shots'>): Array<{ id: string; at: number }> {
  return scene.shots.flatMap((s) => s.lines.map((l) => ({ id: l.id, at: s.start + l.at })));
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

export const EASE: Record<Ease, (u: number) => number> = {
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
function focusAt(scene: CinematicShots, shot: CinematicShot, time: number, camera: Vec3): FocusSample {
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

function moveAt(shot: CinematicShot, time: number): ActorMove {
  const sum: ActorMove = { turn: 0, tilt: 0, nod: 0, lift: 0, tap: 0 };
  for (const move of shot.moves ?? []) {
    // Timed from its line, or from the cut.
    const from = (move.line === undefined ? 0 : shot.lines.find((l) => l.id === move.line)!.at) + move.at;
    const share = swell((time - from) / move.duration);
    for (const kind of MOVE_KINDS) sum[kind] += (move[kind] ?? 0) * share;
  }
  return sum;
}

/**
 * Every actor's body in shot `i`, at its cut: as the shot names it, or as the last shot before it that did (where a turn
 * of its look has ended), or, before any has, as the first shot to name it does.
 */
export function castAt(scene: CinematicShots, i: number): Record<string, ActorView> {
  const out: Record<string, ActorView> = {};
  for (const actor of Object.keys(scene.staging.cast)) {
    let named: CinematicShot | undefined;
    let k = i;
    for (; k >= 0 && !named; k--) if (scene.shots[k]!.cast[actor]) named = scene.shots[k];
    const own = named === scene.shots[i];
    named ??= scene.shots.find((s) => s.cast[actor]);
    if (!named) continue;
    const { pose, look, lookTo } = named.cast[actor]!;
    const mark = (name: string | null): Vec3 | null => (name === null ? null : scene.staging.marks[name]!);
    if (!lookTo) out[actor] = { pose, look: mark(look) };
    else if (own) out[actor] = { pose, look: mark(look), lookTo: mark(lookTo.mark)!, lookBlend: 0 };
    else out[actor] = { pose, look: mark(lookTo.mark) };
  }
  return out;
}

/** Every actor's body at `time` into shot `i`: its cut's, with any turn of the look as far as it has gone. */
function castNow(scene: CinematicShots, i: number, time: number): Record<string, ActorView> {
  const cast = castAt(scene, i);
  const shot = scene.shots[i]!;
  for (const [actor, view] of Object.entries(cast)) {
    const turn = shot.cast[actor]?.lookTo;
    if (turn && view.lookTo) cast[actor] = { ...view, lookBlend: EASE.inOut(clamp01((time - turn.at) / turn.duration)) };
  }
  return cast;
}

function viewAt(scene: CinematicShots, i: number, time: number, options: SampleOptions): ShotView {
  const shot = scene.shots[i]!;
  const camera = cameraAt(shot, time, options.reducedMotion);
  const tilt = shot.headTilt;
  return {
    id: shot.id,
    time,
    set: shot.set ?? null,
    camera,
    focus: focusAt(scene, shot, time, camera.position),
    cast: castNow(scene, i, time),
    headTilt: tilt ? tilt.degrees * EASE.inOut(clamp01((time - tilt.at) / tilt.duration)) : 0,
    move: moveAt(shot, time),
  };
}

function cardAt({ fadeIn, hold, fadeOut }: CinematicCard, t: number): number {
  if (t < 0 || t >= fadeIn + hold + fadeOut) return 0;
  if (t < fadeIn) return t / fadeIn;
  if (t < fadeIn + hold) return 1;
  return clamp01((fadeIn + hold + fadeOut - t) / fadeOut);
}

/**
 * The scene at time `t`: the card on black before the first shot (when it has one), the shots, then black from `ends.cut`
 * until `ends.end`.
 */
export function sampleShots(scene: CinematicShots & { card?: CinematicCard }, t: number, ends: SceneEnds, options: SampleOptions): ShotsSample {
  const pictureAt = scene.shots[0]!.start;
  if (t >= ends.cut) return { phase: t >= ends.end ? 'done' : 'black', black: 1, card: 0, view: null, line: null };
  if (t < pictureAt) return { phase: 'card', black: 1, card: scene.card ? cardAt(scene.card, t) : 0, view: null, line: null };

  const i = shotIndexAt(scene, t);
  const shot = scene.shots[i]!;
  const time = Math.min(t - shot.start, shotLength(scene.shots, ends.cut, i));
  const up = shot.fadeIn ? clamp01(time / shot.fadeIn) : 1;

  // The line playing, whichever shot it started in: a line runs on across a cut, and so does its subtitle (the Sub
  // Descent's "Three years of grant rejections" lost its subtitle at the first cut of the papers, 2026-12-03). The
  // latest line started wins; once it ends, nothing shows until the next.
  let line: ActiveLine | null = null;
  for (let s = 0; s <= i; s++) {
    for (const cue of scene.shots[s]!.lines) {
      const elapsed = t - (scene.shots[s]!.start + cue.at);
      if (elapsed < 0) break;
      const duration = options.lineSeconds(cue.id);
      line = elapsed < duration ? { id: cue.id, elapsed, duration } : null;
    }
  }
  return { phase: 'shot', black: 1 - up, card: 0, view: viewAt(scene, i, time, options), line };
}
