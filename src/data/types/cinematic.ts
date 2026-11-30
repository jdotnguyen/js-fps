import { arr, nullable, num, numRange, obj, oneOf, optional, record, str, vec3, type Infer, type Validator, ValidationError } from '../../core/validate.ts';

/**
 * data/cinematic/<scene>.json: a scene outside the play session, written as data so it can be retimed without code
 * (openspec post-credits-two-weeks-before D5, D6).
 *
 * Times are in seconds. A shot's `start`, and `bassHit.at`, count from the start of the scene; everything inside a shot
 * (camera keys, focus keys, lines, the head tilt) counts from that shot's start, except a set movement's `at`, which
 * counts from its line's. A shot lasts until the next one starts, and the last one until the bass hit, which is also the
 * cut to black. Positions are metres in the room's own coordinates, yaws are the body group's rotation about +y in
 * degrees.
 */

export const EASES = ['linear', 'out', 'inOut'] as const;
export type Ease = (typeof EASES)[number];

const seconds = numRange(0, 600);
const positive = numRange(0.001, 1000);

const markShape = { position: vec3, yaw: num };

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

/** What a set movement moves: Topside's head (degrees) or his left hand (metres). */
export const MOVE_KINDS = ['turn', 'tilt', 'nod', 'lift'] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];

/**
 * A small movement of Topside's, placed by hand on a line (D7). It eases in over the first half of its duration and back
 * out over the second, on top of his pose and look. Exactly one of `turn`, `tilt`, `nod` and `lift`.
 */
const moveShape = {
  /** The line it is timed from: one of the shot's own. */
  line: str,
  /** Seconds into that line that it starts. */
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
  card: obj({ text: str, fadeIn: seconds, hold: seconds, fadeOut: seconds }),
  staging: obj({
    topside: obj(markShape),
    hale: obj(markShape),
    /** Named points that focus keys and look targets use. */
    marks: record(vec3),
  }),
  shots: arr(obj(shotShape)),
  /** The bass hit, the cut to black and the end of the room's sound. */
  bassHit: obj({ at: seconds }),
  /** Black held after the bass hit before the scene ends. */
  blackSeconds: seconds,
  /** Sound names (`audio/sounds/cinematic.ts`). */
  sounds: obj({ music: str, bassHit: str }),
};
export type CinematicScene = Infer<typeof sceneShape>;

/** What a scene file may name, from the data that defines it. */
export interface CinematicNames {
  lines: ReadonlySet<string>;
  poses: ReadonlySet<string>;
  sounds: ReadonlySet<string>;
}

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
    const known = (set: ReadonlySet<string>, name: string, at: string, what: string): void => {
      if (!set.has(name)) throw new ValidationError(at, `unknown ${what} "${name}"`);
    };
    const marks = new Set(Object.keys(scene.staging.marks));
    const { shots, card } = scene;

    if (shots.length === 0) throw new ValidationError(`${p} > shots`, 'a scene needs at least one shot');
    if (card.fadeIn + card.hold + card.fadeOut > shots[0]!.start + EPSILON) {
      throw new ValidationError(`${p} > card`, 'the card must be over before the first shot starts');
    }
    for (const [key, name] of Object.entries(scene.sounds)) known(names.sounds, name, `${p} > sounds > ${key}`, 'sound');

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
        const cue = shot.lines.find((l) => l.id === move.line);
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
    return scene;
  };
}
