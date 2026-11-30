import { arr, nullable, num, numRange, obj, oneOf, optional, record, str, vec3, type Infer, type Validator, ValidationError } from '../../core/validate.ts';

/**
 * data/episodes/ep01/cinematic/<scene>.json: a scene outside the play session, written as data so it can be retimed without code
 * (openspec post-credits-two-weeks-before D5, D6; post-credits-topside-call D7).
 *
 * Times are in seconds. A shot's `start`, `bassHit.at`, the phone's cues and the feed's `start` count from the start of
 * the scene; everything inside a shot (camera keys, focus keys, lines, the head tilt) counts from that shot's start,
 * except a set movement's `at`, which counts from its line's when it names one. The feed's `faceAt` and `staticAt` are
 * times in its video clip. A shot lasts until the next one starts, and the last one until the bass hit, which is also
 * the cut to black. Positions are metres in the room's own coordinates, yaws are rotations about +y in degrees.
 */

export const EASES = ['linear', 'out', 'inOut'] as const;
export type Ease = (typeof EASES)[number];

const seconds = numRange(0, 600);
const positive = numRange(0.001, 1000);

const markShape = { position: vec3, yaw: num };

/**
 * Where one of Topside's hands rests in a pose (fix-topside-body D2): its wrist, a point its elbow bends toward, and
 * optionally a point its fingers reach toward, with the palm facing `palm` (a direction; straight down without one), as
 * a hand laid on a sloping surface.
 */
const handPlaceShape = { at: vec3, pole: vec3, aim: optional(vec3), palm: optional(vec3) };

/** How Topside's body meets the room (fix-topside-body D2, D3). */
const bodyShape = {
  /** His look tips his head down at most this many degrees toward a low mark; his pose may lower it further. */
  lookDown: numRange(0, 34),
  /** Per pose name, the hands placed on what they rest on; a hand left out stays where its pose holds it. */
  hands: record(obj({ L: optional(obj(handPlaceShape)), R: optional(obj(handPlaceShape)) })),
};
export type CinematicBody = Infer<typeof bodyShape>;

const cameraKeyShape = { t: seconds, position: vec3, target: vec3 };
const cameraShape = {
  /** Lens as a 35 mm equivalent, mm (vertical angle = 2·atan(12 / lens)). */
  lens: numRange(10, 200),
  /** Applied once over the whole track, first key to last; before and after, the end keys hold. */
  ease: optional(oneOf(EASES)),
  keys: arr(obj(cameraKeyShape)),
};

const focusKeyShape = {
  t: seconds,
  /** Focus on a named point, at its distance from the camera at that moment. Exactly one of `on` and `distance`. */
  on: optional(str),
  /** Or a fixed focus distance, metres. */
  distance: optional(positive),
  /** `DepthOfFieldEffect.worldFocusRange`, metres: how far from the focus distance the blur is full. */
  range: positive,
  /** `DepthOfFieldEffect.bokehScale`. */
  bokeh: numRange(0, 20),
};
export type FocusKey = Infer<typeof focusKeyShape>;
const focusShape = { ease: optional(oneOf(EASES)), keys: arr(obj(focusKeyShape)) };

const lineCueShape = { id: str, at: seconds };

/** What a set movement moves: Topside's head (degrees), his left hand (metres) or his right index finger (degrees). */
export const MOVE_KINDS = ['turn', 'tilt', 'nod', 'lift', 'tap'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/**
 * A small movement of Topside's, placed by hand on a line or in a shot (two-weeks D7, topside-call D7). It eases in over
 * the first half of its duration and back out over the second, on top of his pose and look. Exactly one of `turn`,
 * `tilt`, `nod`, `lift` and `tap`.
 */
const moveShape = {
  /** The line it is timed from: one of the shot's own. Without one, `at` counts from the shot's start. */
  line: optional(str),
  /** Seconds into that line, or into the shot, that it starts. */
  at: seconds,
  duration: positive,
  /** The head turns, degrees: + toward his left (where Hale stands). */
  turn: optional(numRange(-45, 45)),
  /** The head cocks toward a shoulder, degrees: + toward his left. */
  tilt: optional(numRange(-45, 45)),
  /** The head nods, degrees: + forward, toward the lens, - the chin lifts. */
  nod: optional(numRange(-45, 45)),
  /** His left hand lifts off the armrest by this much, metres, the fingers spreading. */
  lift: optional(numRange(0, 0.3)),
  /** His right index finger curls down by this many degrees at each joint and back: a tap on the phone. */
  tap: optional(numRange(0, 90)),
};

const shotShape = {
  id: str,
  start: seconds,
  /** The picture comes up from black over this long. */
  fadeIn: optional(seconds),
  /** Topside's body in this shot, switched on the cut with no blend. `look` is a mark his head turns to, or null. */
  topside: obj({ pose: str, look: nullable(str) }),
  camera: obj(cameraShape),
  focus: obj(focusShape),
  lines: arr(obj(lineCueShape)),
  /** Topside's head leans forward, toward the lens. */
  headTilt: optional(obj({ at: seconds, duration: positive, degrees: numRange(-45, 45) })),
  moves: optional(arr(obj(moveShape))),
};
export type CinematicShot = Infer<typeof shotShape>;

const sceneShape = {
  /** The opening card on black, over before the first shot starts. */
  card: obj({ text: str, subtext: optional(str), fadeIn: seconds, hold: seconds, fadeOut: seconds }),
  staging: obj({
    topside: obj(markShape),
    /** His look's limit and his hands' places. Without it, his poses and look act alone. */
    body: optional(obj(bodyShape)),
    /** Where the phone (lying flat) and the tablet (on its stand) stand on the coffee table: their base, and their yaw. */
    props: obj({ phone: obj(markShape), tablet: obj(markShape) }),
    /** Named points that focus keys and look targets use; `phone`, `tablet` and `hand` among them. */
    marks: record(vec3),
  }),
  /**
   * The call: the phone rings (buzzes on the table) from `ring`, Topside's finger answers it at `answer` and ends it at
   * `end`. `caller` is the speaker heard through it.
   */
  phone: obj({ caller: str, ring: seconds, answer: seconds, end: seconds }),
  /**
   * The CAM 04 clip on the tablet: it plays from scene time `start`. Priya turns her face to the camera `faceAt` seconds
   * into the clip, and the feed cuts to static at `staticAt`.
   */
  feed: obj({ start: seconds, faceAt: seconds, staticAt: seconds }),
  shots: arr(obj(shotShape)),
  /** The bass hit, the cut to black and the end of the room's sound. */
  bassHit: obj({ at: seconds }),
  /** The lounge track fades out over this long, reaching silence on the cut to the last shot. */
  musicFadeOut: positive,
  /** Black held after the bass hit before the scene ends. */
  blackSeconds: seconds,
  /** Sound names (`audio/sounds/cinematic.ts`): the lounge track, the bass hit, and the phone's buzz, speaker click and call-end tone. */
  sounds: obj({ music: str, bassHit: str, buzz: str, speaker: str, hangUp: str }),
};
export type CinematicScene = Infer<typeof sceneShape>;

/** What a scene file may name, from the data that defines it. */
export interface CinematicNames {
  /** Each line id, with its speaker. */
  lines: ReadonlyMap<string, string>;
  poses: ReadonlySet<string>;
  sounds: ReadonlySet<string>;
  /** Each line's length in seconds (its recording). When given, the checks that need it run too. */
  lineSeconds?: (id: string) => number;
}

/** The mark a hand close-up focuses on: the phone is answered and hung up only in a shot whose focus is all on it. */
export const HAND_MARK = 'hand';
/** The marks a scene with the phone and the tablet must have. */
const PROP_MARKS = ['phone', 'tablet', HAND_MARK] as const;
/** The call ends in the last this-many seconds of the last line. */
export const HANG_UP_WINDOW = 0.3;
/** The bass hit lands within this long of the feed's cut to static. */
export const STATIC_SLACK = 0.2;

/** Seconds shot `i` lasts. */
export function shotLength(scene: Pick<CinematicScene, 'shots' | 'bassHit'>, i: number): number {
  return (scene.shots[i + 1]?.start ?? scene.bassHit.at) - scene.shots[i]!.start;
}

/** Slack for times that are differences of decimals (a key on the cut itself). */
const EPSILON = 1e-6;

/** Whether two shots have a framing in common: one lens, and a key at the same place looking at the same point. */
function sameCamera(a: CinematicShot['camera'], b: CinematicShot['camera']): boolean {
  const same = (x: readonly number[], y: readonly number[]): boolean => x.every((v, i) => v === y[i]);
  return a.lens === b.lens && a.keys.some((k) => b.keys.some((m) => same(k.position, m.position) && same(k.target, m.target)));
}

export function validateCinematic(names: CinematicNames): Validator<CinematicScene> {
  const shape = obj(sceneShape);
  return (v, p) => {
    const scene = shape(v, p);
    const known = (set: { has(name: string): boolean }, name: string, at: string, what: string): void => {
      if (!set.has(name)) throw new ValidationError(at, `unknown ${what} "${name}"`);
    };
    const marks = new Set(Object.keys(scene.staging.marks));
    for (const mark of PROP_MARKS) {
      if (!marks.has(mark)) throw new ValidationError(`${p} > staging > marks`, `needs a "${mark}" mark`);
    }
    const { shots, card } = scene;

    if (shots.length === 0) throw new ValidationError(`${p} > shots`, 'a scene needs at least one shot');
    if (card.fadeIn + card.hold + card.fadeOut > shots[0]!.start + EPSILON) {
      throw new ValidationError(`${p} > card`, 'the card must be over before the first shot starts');
    }
    if (shots.at(-1)!.start - scene.musicFadeOut < shots[0]!.start + (shots[0]!.fadeIn ?? 0) - EPSILON) {
      throw new ValidationError(`${p} > musicFadeOut`, 'the music must have faded in before it starts to fade out');
    }
    for (const [key, name] of Object.entries(scene.sounds)) known(names.sounds, name, `${p} > sounds > ${key}`, 'sound');
    for (const pose of Object.keys(scene.staging.body?.hands ?? {})) known(names.poses, pose, `${p} > staging > body > hands`, 'pose');

    const ids = new Set<string>();
    const cued = new Set<string>();
    shots.forEach((shot, i) => {
      const at = `${p} > shots[${i}]`;
      if (ids.has(shot.id)) throw new ValidationError(`${at} > id`, `duplicate shot id "${shot.id}"`);
      ids.add(shot.id);
      const length = shotLength(scene, i);
      if (length <= 0) {
        const next = i + 1 < shots.length ? 'the next shot' : 'the bass hit';
        throw new ValidationError(`${at} > start`, `shot "${shot.id}" must start before ${next}`);
      }
      const within = (t: number, path: string): void => {
        if (t > length + EPSILON) throw new ValidationError(path, `${+t.toFixed(3)} s is past the end of the ${+length.toFixed(3)} s shot`);
      };
      const inOrder = (times: readonly number[], path: string, field: string): void => {
        times.forEach((t, k) => {
          if (k > 0 && t <= times[k - 1]!) throw new ValidationError(`${path}[${k}] > ${field}`, `out of order: ${t} s after ${times[k - 1]} s`);
          within(t, `${path}[${k}] > ${field}`);
        });
      };

      for (const track of ['camera', 'focus'] as const) {
        const keys = shot[track].keys;
        if (keys.length === 0) throw new ValidationError(`${at} > ${track} > keys`, 'a track needs at least one key');
        inOrder(keys.map((k) => k.t), `${at} > ${track} > keys`, 't');
      }
      shot.focus.keys.forEach((key, k) => {
        const path = `${at} > focus > keys[${k}]`;
        if ((key.on === undefined) === (key.distance === undefined)) throw new ValidationError(path, 'needs exactly one of "on" and "distance"');
        if (key.on !== undefined) known(marks, key.on, `${path} > on`, 'mark');
      });
      inOrder(shot.lines.map((l) => l.at), `${at} > lines`, 'at');
      shot.lines.forEach((line, k) => {
        const path = `${at} > lines[${k}] > id`;
        known(names.lines, line.id, path, 'line id');
        if (cued.has(line.id)) throw new ValidationError(path, `line "${line.id}" is cued twice`);
        cued.add(line.id);
      });
      known(names.poses, shot.topside.pose, `${at} > topside > pose`, 'pose');
      if (shot.topside.look !== null) known(marks, shot.topside.look, `${at} > topside > look`, 'mark');
      if (shot.fadeIn !== undefined) within(shot.fadeIn, `${at} > fadeIn`);
      if (shot.headTilt) within(shot.headTilt.at + shot.headTilt.duration, `${at} > headTilt`);
      shot.moves?.forEach((move, k) => {
        const path = `${at} > moves[${k}]`;
        const cue = move.line === undefined ? { at: 0 } : shot.lines.find((l) => l.id === move.line);
        if (!cue) throw new ValidationError(`${path} > line`, `shot "${shot.id}" has no line "${move.line}"`);
        if (MOVE_KINDS.filter((kind) => move[kind] !== undefined).length !== 1) {
          throw new ValidationError(path, `needs exactly one of "${MOVE_KINDS.join('", "')}"`);
        }
        within(cue.at + move.at + move.duration, path);
      });
      const before = shots[i - 1];
      if (before && sameCamera(before.camera, shot.camera)) {
        throw new ValidationError(`${at} > camera`, `shot "${shot.id}" cuts to the same camera as shot "${before.id}"`);
      }
    });
    checkProps(scene, names, p);
    return scene;
  };
}

/** The index of the shot on screen at scene time `t`: the last one that has started (the first, before any has). */
export function shotIndexAt(scene: Pick<CinematicScene, 'shots'>, t: number): number {
  let i = 0;
  while (i < scene.shots.length - 1 && t >= scene.shots[i + 1]!.start) i++;
  return i;
}

/** The phone's cues against the shots and the lines, and the feed's against the ending (topside-call D7). */
function checkProps(scene: CinematicScene, names: CinematicNames, p: string): void {
  const { phone, feed, shots } = scene;
  const fmt = (t: number): string => `${+t.toFixed(3)} s`;

  if (phone.ring >= shots[0]!.start) throw new ValidationError(`${p} > phone > ring`, `the phone must ring before the first shot (${fmt(shots[0]!.start)})`);
  if (!(phone.ring < phone.answer && phone.answer < phone.end)) throw new ValidationError(`${p} > phone`, 'needs ring < answer < end');
  if (phone.end >= scene.bassHit.at) throw new ValidationError(`${p} > phone > end`, 'the call must end before the bass hit');
  for (const cue of ['answer', 'end'] as const) {
    const shot = shots[shotIndexAt(scene, phone[cue])]!;
    if (!shot.focus.keys.every((k) => k.on === HAND_MARK)) {
      throw new ValidationError(`${p} > phone > ${cue}`, `${fmt(phone[cue])} falls in shot "${shot.id}", which is not a hand close-up (focus all on "${HAND_MARK}")`);
    }
  }

  const cues = shots.flatMap((s) => s.lines.map((l) => ({ id: l.id, at: s.start + l.at })));
  for (const cue of cues) {
    if (names.lines.get(cue.id) !== phone.caller) continue;
    if (cue.at < phone.answer) throw new ValidationError(`${p} > phone > answer`, `"${cue.id}" starts at ${fmt(cue.at)}, before the call is answered`);
    if (cue.at >= phone.end) throw new ValidationError(`${p} > phone > end`, `"${cue.id}" starts at ${fmt(cue.at)}, after the call has ended`);
  }
  const last = cues.at(-1);
  if (last) {
    if (phone.end <= last.at) throw new ValidationError(`${p} > phone > end`, `the call must end after the last line ("${last.id}") starts`);
    const length = names.lineSeconds?.(last.id);
    if (length !== undefined) {
      const ends = last.at + length;
      if (phone.end < ends - HANG_UP_WINDOW - EPSILON || phone.end > ends + EPSILON) {
        throw new ValidationError(`${p} > phone > end`, `the call ends at ${fmt(phone.end)}, not in the last ${HANG_UP_WINDOW} s of "${last.id}" (${fmt(ends - HANG_UP_WINDOW)} to ${fmt(ends)})`);
      }
    }
  }

  if (feed.faceAt >= feed.staticAt) throw new ValidationError(`${p} > feed`, 'the face turn must come before the cut to static');
  const end = shots.length - 1;
  const lastShot = shots[end]!;
  if (!lastShot.headTilt) throw new ValidationError(`${p} > shots[${end}]`, 'the last shot needs the head tilt the feed is timed against');
  const face = feed.start + feed.faceAt;
  const tilt = lastShot.start + lastShot.headTilt.at;
  if (face < lastShot.start || face >= tilt) {
    throw new ValidationError(`${p} > feed > faceAt`, `the face turn (${fmt(face)}) must fall in the last shot, before its head tilt (${fmt(lastShot.start)} to ${fmt(tilt)})`);
  }
  const cut = feed.start + feed.staticAt;
  if (Math.abs(cut - scene.bassHit.at) > STATIC_SLACK + EPSILON) {
    throw new ValidationError(`${p} > feed > staticAt`, `the cut to static (${fmt(cut)}) must be within ${STATIC_SLACK} s of the bass hit (${fmt(scene.bassHit.at)})`);
  }
}
