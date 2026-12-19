import { arr, nullable, num, numRange, obj, oneOf, optional, record, str, vec3, type Infer, type Validator, ValidationError } from '../../core/validate.ts';

/**
 * data/episodes/<episode>/cinematic/<scene>.json: a cutscene, written as data so it can be retimed without code (openspec
 * post-credits-two-weeks-before D5, D6; post-credits-topside-call D7). Its shots, its cast and its staging marks are the
 * same in every scene (ep02-sub-descent-cinematic D2), and `checkShots` checks them; the rest of a file is its scene's own
 * (`TopsideCallScene` for the post-credits scene).
 *
 * Times are in seconds. A shot's `start`, `bassHit.at`, the phone's cues and the feed's `start` count from the start of
 * the scene; everything inside a shot (camera keys, focus keys, lines, the head tilt) counts from that shot's start,
 * except a set movement's `at`, which counts from its line's when it names one. The feed's `faceAt` and `staticAt` are
 * times in its video clip. A shot lasts until the next one starts, and the last one until the scene's cut to black (the
 * bass hit, in the post-credits scene). Positions are metres in the room's own coordinates, yaws are rotations about +y
 * in degrees.
 */

export const EASES = ['linear', 'out', 'inOut'] as const;
export type Ease = (typeof EASES)[number];

const seconds = numRange(0, 600);
const positive = numRange(0.001, 1000);

const markShape = { position: vec3, yaw: num };

/**
 * Where one of an actor's hands rests in a pose (fix-topside-body D2): its wrist, a point its elbow bends toward, and
 * optionally a point its fingers reach toward, with the palm facing `palm` (a direction; straight down without one), as
 * a hand laid on a sloping surface.
 */
const handPlaceShape = { at: vec3, pole: vec3, aim: optional(vec3), palm: optional(vec3) };

/** How an actor's body meets the room (fix-topside-body D2, D3). */
const bodyShape = {
  /** The look tips the head down at most this many degrees toward a low mark; the pose may lower it further. */
  lookDown: numRange(0, 34),
  /** Per pose name, the hands placed on what they rest on; a hand left out stays where its pose holds it. */
  hands: record(obj({ L: optional(obj(handPlaceShape)), R: optional(obj(handPlaceShape)) })),
};
export type CinematicBody = Infer<typeof bodyShape>;

/**
 * An actor's place in the staging (ep02-sub-descent-cinematic D2): where it sits or stands and the way it faces, and
 * optionally its look's limit and its hands' places. Without a body, its poses and look act alone.
 */
const actorMarkShape = { ...markShape, body: optional(obj(bodyShape)) };
export type CinematicActorMark = Infer<typeof actorMarkShape>;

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

/** What a set movement moves: the actor's head (degrees), its left hand (metres) or its right index finger (degrees). */
export const MOVE_KINDS = ['turn', 'tilt', 'nod', 'lift', 'tap'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/**
 * A small movement of the actor's, placed by hand on a line or in a shot (two-weeks D7, topside-call D7). It eases in
 * over the first half of its duration and back out over the second, on top of the pose and look. Exactly one of `turn`,
 * `tilt`, `nod`, `lift` and `tap`.
 */
const moveShape = {
  /** The line it is timed from: one of the shot's own. Without one, `at` counts from the shot's start. */
  line: optional(str),
  /** Seconds into that line, or into the shot, that it starts. */
  at: seconds,
  duration: positive,
  /** The head turns, degrees: + toward the actor's left (where Hale stands, in the post-credits scene). */
  turn: optional(numRange(-45, 45)),
  /** The head cocks toward a shoulder, degrees: + toward the actor's left. */
  tilt: optional(numRange(-45, 45)),
  /** The head nods, degrees: + forward, toward the lens, - the chin lifts. */
  nod: optional(numRange(-45, 45)),
  /** The left hand lifts off what it rests on by this much, metres, the fingers spreading. */
  lift: optional(numRange(0, 0.3)),
  /** The right index finger curls down by this many degrees at each joint and back: a tap on the phone. */
  tap: optional(numRange(0, 90)),
};

/**
 * An actor's body in a shot: its pose, and a mark its head turns to, or null for none. `lookTo` turns the look within the
 * shot (ep02-sub-descent-cinematic D12, `glance`): from `at` seconds into the shot it moves from `look` to `mark` over
 * `duration`, eased in and out, and stays there; a later shot that leaves the actor out keeps it on `mark`.
 */
const actorShotShape = { pose: str, look: nullable(str), lookTo: optional(obj({ mark: str, at: seconds, duration: positive })) };

const shotShape = {
  id: str,
  start: seconds,
  /** The picture comes up from black over this long. */
  fadeIn: optional(seconds),
  /** Which of the scene's sets the shot is in, for a scene of more than one (ep02-sub-descent-cinematic D2, D5). */
  set: optional(str),
  /**
   * Each actor's body in this shot, by actor id, switched on the cut with no blend. An actor the shot leaves out keeps
   * the body the shot before gave it (and, before any shot has named it, the body the first shot to name it gives).
   */
  cast: record(obj(actorShotShape)),
  camera: obj(cameraShape),
  focus: obj(focusShape),
  lines: arr(obj(lineCueShape)),
  /** The actor's head leans forward, toward the lens. */
  headTilt: optional(obj({ at: seconds, duration: positive, degrees: numRange(-45, 45) })),
  moves: optional(arr(obj(moveShape))),
};
export type CinematicShot = Infer<typeof shotShape>;

/** A card on black: a heading, and optionally a smaller line under it. */
const cardShape = { text: str, subtext: optional(str), fadeIn: seconds, hold: seconds, fadeOut: seconds };
export type CinematicCard = Infer<typeof cardShape>;

/** The post-credits scene (post-credits-topside-call): the masked man takes Hale's call in the Tokyo loft. */
const sceneShape = {
  /** The opening card on black, over before the first shot starts. */
  card: obj(cardShape),
  staging: obj({
    /** Each actor's place, by actor id: here only `topside`, the masked man, with his look's limit and his hands' places. */
    cast: record(obj(actorMarkShape)),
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
export type TopsideCallScene = Infer<typeof sceneShape>;

/** What every scene has, which the shared timeline and checks read. */
export interface CinematicShots {
  shots: readonly CinematicShot[];
  staging: { cast: Readonly<Record<string, CinematicActorMark>>; marks: Readonly<Record<string, readonly [number, number, number]>> };
}

/** What a scene file may name, from the data that defines it. */
export interface CinematicNames {
  /** Each line id, with its speaker. */
  lines: ReadonlyMap<string, string>;
  poses: ReadonlySet<string>;
  sounds: ReadonlySet<string>;
  /** The sets the scene's stage builds. A shot may name only one of these, and a scene without any names none. */
  sets?: ReadonlySet<string>;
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

/** Seconds shot `i` lasts: until the next one starts, and the last one until `end`, the scene's cut to black. */
export function shotLength(shots: ReadonlyArray<Pick<CinematicShot, 'start'>>, end: number, i: number): number {
  return (shots[i + 1]?.start ?? end) - shots[i]!.start;
}

/** The pose an actor first takes: the one the first shot to name it gives. */
export function firstPose(scene: Pick<CinematicShots, 'shots'>, actor: string): string {
  const shot = scene.shots.find((s) => s.cast[actor]);
  if (!shot) throw new Error(`cinematic: no shot poses "${actor}"`);
  return shot.cast[actor]!.pose;
}

/** Slack for times that are differences of decimals (a key on the cut itself). */
const EPSILON = 1e-6;

/** Whether two shots have a framing in common: one lens, and a key at the same place looking at the same point. */
function sameCamera(a: CinematicShot['camera'], b: CinematicShot['camera']): boolean {
  const same = (x: readonly number[], y: readonly number[]): boolean => x.every((v, i) => v === y[i]);
  return a.lens === b.lens && a.keys.some((k) => b.keys.some((m) => same(k.position, m.position) && same(k.target, m.target)));
}

const known = (set: { has(name: string): boolean }, name: string, at: string, what: string): void => {
  if (!set.has(name)) throw new ValidationError(at, `unknown ${what} "${name}"`);
};

/**
 * The checks every scene's shots and cast must pass (ep02-sub-descent-cinematic D2): ids, order and lengths, the camera
 * and focus tracks, the lines, each shot's actors, poses, looks and set, the set movements, no cut to the same framing,
 * and the hands' poses. `end` is the scene's cut to black, which the last shot runs to; `endName` says what it is.
 */
export function checkShots(scene: CinematicShots, names: CinematicNames, p: string, end: number, endName: string): void {
  const marks = new Set(Object.keys(scene.staging.marks));
  const actors = new Set(Object.keys(scene.staging.cast));
  const sets = names.sets ?? new Set<string>();
  const { shots } = scene;
  if (shots.length === 0) throw new ValidationError(`${p} > shots`, 'a scene needs at least one shot');

  for (const [actor, mark] of Object.entries(scene.staging.cast)) {
    for (const pose of Object.keys(mark.body?.hands ?? {})) known(names.poses, pose, `${p} > staging > cast > ${actor} > body > hands`, 'pose');
    if (!shots.some((s) => s.cast[actor])) throw new ValidationError(`${p} > staging > cast > ${actor}`, `no shot poses "${actor}"`);
  }

  const ids = new Set<string>();
  const cued = new Set<string>();
  shots.forEach((shot, i) => {
    const at = `${p} > shots[${i}]`;
    if (ids.has(shot.id)) throw new ValidationError(`${at} > id`, `duplicate shot id "${shot.id}"`);
    ids.add(shot.id);
    const length = shotLength(shots, end, i);
    if (length <= 0) {
      const next = i + 1 < shots.length ? 'the next shot' : endName;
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
    if (shot.set !== undefined) known(sets, shot.set, `${at} > set`, 'set');
    for (const [actor, body] of Object.entries(shot.cast)) {
      known(actors, actor, `${at} > cast > ${actor}`, 'actor');
      known(names.poses, body.pose, `${at} > cast > ${actor} > pose`, 'pose');
      if (body.look !== null) known(marks, body.look, `${at} > cast > ${actor} > look`, 'mark');
      if (body.lookTo) {
        known(marks, body.lookTo.mark, `${at} > cast > ${actor} > lookTo > mark`, 'mark');
        within(body.lookTo.at + body.lookTo.duration, `${at} > cast > ${actor} > lookTo`);
      }
    }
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
}

export function validateTopsideCall(names: CinematicNames): Validator<TopsideCallScene> {
  return validateLoft(names, checkProps);
}

/** Recovery is already on the line when the tablet rings. The second channel stays open at the cut. */
export function validateKesslerCall(names: CinematicNames): Validator<TopsideCallScene> {
  return validateLoft(names, (scene, refs, p) => {
    const { shots, phone, bassHit } = scene;
    if (!(shots[0]!.start < phone.ring && phone.ring < phone.answer && phone.answer < phone.end && phone.end < bassHit.at)) {
      throw new ValidationError(p + ' > phone', 'the Kessler channel must ring and connect during the scene');
    }
    const cues = new Map(shots.flatMap(s => s.lines.map(l => [l.id, s.start + l.at] as const)));
    for (const id of refs.lines.keys()) {
      if (!cues.has(id)) throw new ValidationError(p + ' > shots', 'missing line ' + id);
    }
    if (!(cues.get('sl_tokyo_04')! < phone.ring && phone.answer <= cues.get('sl_tokyo_05')! && cues.get('sl_tokyo_07')! < phone.end)) {
      throw new ValidationError(p + ' > phone', 'Evan must interrupt after the order to secure the Halcyon');
    }
  });
}

function validateLoft(names: CinematicNames, validateProps: typeof checkProps): Validator<TopsideCallScene> {
  const shape = obj(sceneShape);
  return (v, p) => {
    const scene = shape(v, p);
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
    checkShots(scene, names, p, scene.bassHit.at, 'the bass hit');
    validateProps(scene, names, p);
    return scene;
  };
}

/** The index of the shot on screen at scene time `t`: the last one that has started (the first, before any has). */
export function shotIndexAt(scene: Pick<CinematicShots, 'shots'>, t: number): number {
  let i = 0;
  while (i < scene.shots.length - 1 && t >= scene.shots[i + 1]!.start) i++;
  return i;
}

/** The phone's cues against the shots and the lines, and the feed's against the ending (topside-call D7). */
function checkProps(scene: TopsideCallScene, names: CinematicNames, p: string): void {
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

// ---------------------------------------------------------------- Sub Descent (Episode 2's opening cinematic)

/** First picture to the cut to black (sub-descent-scene "It is Episode 2's opening cinematic"). */
export const SUB_DESCENT_LENGTH = { min: 45, max: 55 } as const;
/** The clamps' sound may ring on over black at most this long before the fade into play (opening-cinematic spec). */
export const TAIL_MAX = 4;
/** The sounds a one-shot cue may play, by role. */
export const SUB_ONE_SHOTS = ['creak', 'groan', 'ping', 'ballast'] as const;
/** The one actor of the Sub Descent; the caller is a murmur in his earbud (D10). */
export const SUB_DESCENT_ACTOR = 'josh';
/** The staging mark at his eyes, which the face rule measures from. */
export const EYES_MARK = 'eyes';
/** No cut falls this many seconds before one of his lines (sub-descent-scene "The pictures do not repeat the words"). */
export const CUT_CLEAR = 0.6;

const cueShape = { at: seconds, duration: positive };

/** Episode 2's opening cinematic (ep02-sub-descent-cinematic): Josh's call in the personnel sub, on the way down. */
const subDescentShape = {
  staging: obj({
    /** Josh's place in the front seat, facing the viewport. His hands rest as his pose holds them: no hand is placed (D8). */
    cast: record(obj(actorMarkShape)),
    /**
     * The sealed case on the seat beside him (its base centre, and its yaw: its front, with the seal, toward +z at 0), and
     * the phone lying face-up on the console (its centre, and its yaw: its top toward -z at 0), and his own phone face-up
     * on the table behind him (the same).
     */
    props: obj({ case: obj(markShape), phone: obj(markShape), personal: obj(markShape) }),
    /** Named points that focus keys and look targets use; `eyes` among them. */
    marks: record(vec3),
  }),
  /**
   * The call (D7, D9): `caller` is the speaker whose lines are the murmur in his earbud; the phone's timer shows `seconds`
   * at the first picture and runs until the dropout, where the signal goes and the timer stops.
   */
  call: obj({ caller: str, seconds: numRange(0, 3600), dropout: seconds }),
  /**
   * His own phone on the table, and the warning he never reads (the user's notes, 2026-12-03). Its lock screen lights at
   * `wake` on `contact`'s older messages and missed calls (`older`, each a text or a count of missed calls, with the time
   * it shows); `message` buzzes in at its time; `contact` calls at `call`, buzzing until the phone dies; the screen
   * flashes red at `low` with its battery at 1%, and goes black at `off`. `clock` is the lock screen's time.
   */
  personal: obj({
    contact: str,
    clock: str,
    older: arr(obj({ time: str, text: optional(str), missed: optional(numRange(2, 99)) })),
    wake: seconds,
    message: obj({ at: seconds, text: str }),
    call: seconds,
    low: seconds,
    off: seconds,
  }),
  /** The scene's moments (D5, D7, D12), in scene time. */
  cues: obj({
    /**
     * The ocean scrolling past (D5): it gathers to `speed` (metres a second) over the first `rampUp` seconds, cruises, and
     * from `slowFrom` slows to a stop at the docking.
     */
    scroll: obj({ speed: positive, rampUp: positive, slowFrom: seconds }),
    /** The shape's pass: up the portholes' side from behind, then across ahead through the beams (D5). */
    shape: obj(cueShape),
    /** The cabin's lights dip as the signal goes; skipped with reduced flashing on. */
    flicker: obj(cueShape),
    /** Thalassa is armed in the scroll, still beyond the water's visible distance, and rides in from there. */
    station: obj({ at: seconds }),
    /** The scroll has stopped under the moon pool: the sub rises `rise` metres into it by the cut, and the docking light comes up. */
    docking: obj({ at: seconds, rise: positive }),
  }),
  /** The clamps close: the cut to black, and the end of the sub's beds. */
  cut: seconds,
  /** Black after the cut, while the clamps ring out, before the fade into play. */
  blackSeconds: numRange(0, TAIL_MAX),
  /** Sound names (`audio/sounds/cinematic.ts`) by role. */
  sounds: obj({
    ambience: str,
    motor: str,
    water: str,
    creak: str,
    groan: str,
    ping: str,
    ballast: str,
    flicker: str,
    moan: str,
    dropout: str,
    surfacing: str,
    clamps: str,
    /** His own phone buzzing on the table. */
    buzz: str,
  }),
  /** The sub's own sounds under the call, each at its scene time: `variant` picks a recording where the sound has several. */
  oneShots: arr(obj({ at: seconds, sound: oneOf(SUB_ONE_SHOTS), variant: optional(numRange(0, 9)), gain: optional(numRange(0, 2)) })),
  shots: arr(obj(shotShape)),
};
export type SubDescentScene = Infer<typeof subDescentShape>;

/** Whether a shot pulls focus: its focus keys land on more than one subject. */
export function pullsFocus(shot: Pick<CinematicShot, 'focus'>): boolean {
  const subjects = new Set(shot.focus.keys.map((k) => k.on ?? `d${k.distance}`));
  return subjects.size > 1;
}

/** The widest picture the face rule allows for: a 21:9 screen, so a wide monitor never shows more than was checked. */
export const FACE_ASPECT = 21 / 9;
/** A face turned this far or less from the lens shows (at 90 degrees, a profile). */
export const FACE_ANGLE = 100;

type V3 = readonly [number, number, number];
const sub3 = (a: V3, b: V3): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const lerp3 = (a: V3, b: V3, u: number): [number, number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

/**
 * Whether a face at `eyes`, turned along `facing`, is in a camera's picture (sub-descent-scene "His face stays hidden
 * until the docking"): the eyes inside the frame (at `FACE_ASPECT`, with a little margin), and the face turned toward the
 * lens by at most `FACE_ANGLE` degrees.
 */
export function faceInFrame(camera: { position: V3; target: V3 }, lens: number, eyes: V3, facing: V3): boolean {
  const toEyes = sub3(eyes, camera.position);
  const view = sub3(camera.target, camera.position);
  const viewLength = len3(view);
  const depth = dot3(toEyes, view) / viewLength;
  if (depth <= 0.05) return false;
  const forward: V3 = [view[0] / viewLength, view[1] / viewLength, view[2] / viewLength];
  // The picture's right (forward x world up) and up (right x forward).
  const right: V3 = [-forward[2], 0, forward[0]];
  const rightLength = len3(right) || 1;
  const r: V3 = [right[0] / rightLength, 0, right[2] / rightLength];
  const up: V3 = [r[1] * forward[2] - r[2] * forward[1], r[2] * forward[0] - r[0] * forward[2], r[0] * forward[1] - r[1] * forward[0]];
  const tanV = (12 / lens) * 1.08;
  const tanH = (12 / lens) * FACE_ASPECT * 1.08;
  if (Math.abs(dot3(toEyes, r)) / depth > tanH || Math.abs(dot3(toEyes, up)) / depth > tanV) return false;
  const toLens = sub3(camera.position, eyes);
  const cos = dot3(facing, toLens) / (len3(facing) * len3(toLens));
  return cos > Math.cos((FACE_ANGLE * Math.PI) / 180);
}

/** The way an actor at `mark` faces: level, from its yaw (Humanoid.setHeading: yaw 0 faces -z, 90 faces -x). */
export function markFacing(yaw: number): [number, number, number] {
  const h = (yaw * Math.PI) / 180;
  return [-Math.sin(h), 0, -Math.cos(h)];
}

/**
 * Whether a shot ever has the actor's face in its picture: at each camera key and between them, with the face turned to
 * the shot's look (or ahead), through its turn to `lookTo` when it has one, and to each side by the shot's largest head
 * turn.
 */
export function shotShowsFace(shot: CinematicShot, eyes: V3, yaw: number, marks: Readonly<Record<string, V3>>, actor: string): boolean {
  const body = shot.cast[actor];
  const ahead = markFacing(yaw);
  const levelTo = (mark: string | null | undefined): V3 => {
    const d: V3 = mark && marks[mark] ? sub3(marks[mark]!, eyes) : ahead;
    const l = Math.hypot(d[0], d[2]) || 1;
    return [d[0] / l, 0, d[2] / l];
  };
  const from = levelTo(body?.look);
  // The look's turn within the shot, in eight steps from where it starts to where it ends.
  const bases: V3[] = [from];
  if (body?.lookTo) {
    const to = levelTo(body.lookTo.mark);
    for (let s = 1; s <= 8; s++) bases.push(lerp3(from, to, s / 8));
  }
  const turns = [0, ...(shot.moves ?? []).map((m) => m.turn ?? 0)];
  const reach = Math.max(...turns.map(Math.abs));
  const facings = bases.flatMap((level) =>
    [0, reach, -reach].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return [level[0] * Math.cos(a) + level[2] * Math.sin(a), 0, -level[0] * Math.sin(a) + level[2] * Math.cos(a)] as V3;
    }),
  );
  const keys = shot.camera.keys;
  const poses: Array<{ position: V3; target: V3 }> = [];
  keys.forEach((k, i) => {
    const next = keys[i + 1];
    for (let s = 0; s < (next ? 8 : 1); s++) {
      const u = s / 8;
      poses.push(next ? { position: lerp3(k.position, next.position, u), target: lerp3(k.target, next.target, u) } : k);
    }
  });
  return poses.some((p) => facings.some((f) => faceInFrame(p, shot.camera.lens, eyes, f)));
}

/**
 * Episode 2's opening cinematic, checked against what it may name (sub-descent-scene, opening-cinematic): the shared
 * checks, then one set (no shot names one: the scene never leaves the cabin), 45-55 s from the first picture to the cut,
 * fading in from black, no shot pulling focus, no cut in the `CUT_CLEAR` seconds before one of his lines, the shape's pass
 * during the call (over before the signal drops), the call's lines before the dropout and the flicker on it, the scroll's
 * ramp, slow and stop in order with Thalassa armed before the slow, the docking in the last shot, and his face: in no
 * shot until the last, which shows it.
 */
export function validateSubDescent(names: CinematicNames): Validator<SubDescentScene> {
  const shape = obj(subDescentShape);
  return (v, p) => {
    const scene = shape(v, p);
    const { shots, cues, call, cut } = scene;
    const fmt = (t: number): string => `${+t.toFixed(3)} s`;
    for (const [key, name] of Object.entries(scene.sounds)) known(names.sounds, name, `${p} > sounds > ${key}`, 'sound');
    shots.forEach((shot, i) => {
      if (shot.set !== undefined) throw new ValidationError(`${p} > shots[${i}] > set`, `shot "${shot.id}" names a set; the Sub Descent never leaves the cabin`);
    });
    checkShots(scene, names, p, cut, 'the cut to black');
    const length = cut - shots[0]!.start;
    if (length < SUB_DESCENT_LENGTH.min - EPSILON || length > SUB_DESCENT_LENGTH.max + EPSILON) {
      throw new ValidationError(`${p} > cut`, `the scene runs ${fmt(length)} from its first picture to the cut; it must be ${SUB_DESCENT_LENGTH.min}-${SUB_DESCENT_LENGTH.max} s`);
    }
    if (!shots[0]!.fadeIn) throw new ValidationError(`${p} > shots[0]`, 'the scene opens by fading in from black');
    // One subject sharp for the whole shot (revised after the second watch, D12): a pull read as pointing at a thing.
    shots.forEach((shot, i) => {
      if (pullsFocus(shot)) throw new ValidationError(`${p} > shots[${i}] > focus`, `shot "${shot.id}" pulls focus; every shot holds one subject`);
    });

    const lineCues = shots.flatMap((s) => s.lines.map((l) => ({ id: l.id, at: s.start + l.at })));
    for (const cue of lineCues) {
      if (cue.at >= call.dropout) throw new ValidationError(`${p} > call > dropout`, `"${cue.id}" starts at ${fmt(cue.at)}, after the call drops (${fmt(call.dropout)})`);
    }
    // A cut lands on a murmur or inside a line, never just ahead of one of his (D12): that read as cutting to what he names.
    const [actorId] = Object.keys(scene.staging.cast);
    shots.forEach((shot, i) => {
      if (i === 0) return;
      for (const cue of lineCues) {
        if (names.lines.get(cue.id) !== actorId) continue;
        if (shot.start < cue.at && cue.at - shot.start < CUT_CLEAR - EPSILON) {
          throw new ValidationError(`${p} > shots[${i}] > start`, `shot "${shot.id}" cuts in ${fmt(cue.at - shot.start)} before "${cue.id}"; no cut falls in the ${CUT_CLEAR} s before one of his lines`);
        }
      }
    });
    // Once, during the call: felt and heard first, then crossing the viewport (D5).
    if (cues.shape.at < shots[0]!.start || cues.shape.at + cues.shape.duration > call.dropout + EPSILON) {
      throw new ValidationError(`${p} > cues > shape`, `the shape's pass (${fmt(cues.shape.at)}, ${cues.shape.duration} s) must fall during the call, over before it drops (${fmt(call.dropout)})`);
    }

    if (Math.abs(cues.flicker.at - call.dropout) > 1 + EPSILON) throw new ValidationError(`${p} > cues > flicker`, 'the lights flicker as the signal goes (within 1 s of the dropout)');

    const { scroll, station, docking } = cues;
    if (!(shots[0]!.start + scroll.rampUp <= scroll.slowFrom && scroll.slowFrom < docking.at)) {
      throw new ValidationError(`${p} > cues > scroll`, `the scroll must gather speed, cruise and slow in order: ramp to ${fmt(shots[0]!.start + scroll.rampUp)}, slow from ${fmt(scroll.slowFrom)}, stop at the docking (${fmt(docking.at)})`);
    }
    if (station.at >= scroll.slowFrom) throw new ValidationError(`${p} > cues > station`, `Thalassa must be armed (${fmt(station.at)}) before the scroll slows (${fmt(scroll.slowFrom)})`);
    if (call.dropout >= docking.at) throw new ValidationError(`${p} > call > dropout`, 'the call drops before the sub docks');
    const last = shots.at(-1)!;
    if (docking.at < last.start || docking.at >= cut) {
      throw new ValidationError(`${p} > cues > docking`, `the docking (${fmt(docking.at)}) must fall in the last shot, before the cut`);
    }

    const [actor, mark] = Object.entries(scene.staging.cast)[0] ?? [];
    const eyes = scene.staging.marks[EYES_MARK];
    if (!actor || !mark) throw new ValidationError(`${p} > staging > cast`, 'the scene needs its actor');
    if (!eyes) throw new ValidationError(`${p} > staging > marks`, `needs an "${EYES_MARK}" mark`);
    shots.forEach((shot, i) => {
      const shows = shotShowsFace(shot, eyes, mark.yaw, scene.staging.marks, actor);
      if (i < shots.length - 1 && shows) throw new ValidationError(`${p} > shots[${i}] > camera`, `shot "${shot.id}" shows his face before the last shot`);
      if (i === shots.length - 1 && !shows) throw new ValidationError(`${p} > shots[${i}] > camera`, `the last shot ("${shot.id}") must show his face`);
    });
    scene.oneShots.forEach((o, i) => {
      if (o.at >= cut) throw new ValidationError(`${p} > oneShots[${i}]`, `${fmt(o.at)} is after the cut to black`);
    });
    // His own phone: the older messages, the new one, the call, the red flash and the end, in that order, before the
    // signal goes; each older entry a text or a count of missed calls.
    const own = scene.personal;
    scene.personal.older.forEach((o, i) => {
      if ((o.text === undefined) === (o.missed === undefined)) throw new ValidationError(`${p} > personal > older[${i}]`, 'is a text or a count of missed calls, one of the two');
    });
    const order = [own.wake, own.message.at, own.call, own.low, own.off, call.dropout];
    if (order.some((t, i) => i > 0 && t <= order[i - 1]!)) {
      throw new ValidationError(`${p} > personal`, `must wake (${fmt(own.wake)}), take the message (${fmt(own.message.at)}), ring (${fmt(own.call)}), flash red (${fmt(own.low)}) and die (${fmt(own.off)}) in that order, before the call drops (${fmt(call.dropout)})`);
    }
    return scene;
  };
}
