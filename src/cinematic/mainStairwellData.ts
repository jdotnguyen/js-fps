import { arr, bool, num, numRange, obj, oneOf, optional, record, str, vec3, ValidationError, type Infer, type Validator } from '../core/validate.ts';
import {
  checkShots,
  CUT_CLEAR,
  EASES,
  MOVE_KINDS,
  TAIL_MAX,
  type CinematicNames,
  type CinematicShots,
} from '../data/types/cinematic.ts';

/**
 * Validator and schema for Episode 3's opening cinematic (`data/episodes/ep03/cinematic/main_stairwell.json`,
 * openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec). Shares the shot/focus/camera checks with
 * `src/data/types/cinematic.ts` (`checkShots`), while owning Main Stairwell's own cues (radio overlap, rumble,
 * terminal motion alert + integrity drop, live Stalker CCTV feed, pressure-door impacts, and PA chime).
 */

const seconds = numRange(0, 600);
const positive = numRange(0.001, 1000);

const handPlaceShape = { at: vec3, pole: vec3, aim: optional(vec3), palm: optional(vec3) };
const bodyShape = {
  lookDown: numRange(0, 34),
  hands: record(obj({ L: optional(obj(handPlaceShape)), R: optional(obj(handPlaceShape)) })),
};
const actorMarkShape = { position: vec3, yaw: num, body: optional(obj(bodyShape)) };
const cameraKeyShape = { t: seconds, position: vec3, target: vec3 };
const cameraShape = { lens: numRange(10, 200), ease: optional(oneOf(EASES)), keys: arr(obj(cameraKeyShape)) };
const focusKeyShape = { t: seconds, on: optional(str), distance: optional(positive), range: positive, bokeh: numRange(0, 20) };
const focusShape = { ease: optional(oneOf(EASES)), keys: arr(obj(focusKeyShape)) };
const lineCueShape = { id: str, at: seconds };
const moveShape = {
  line: optional(str),
  at: seconds,
  duration: positive,
  turn: optional(numRange(-45, 45)),
  tilt: optional(numRange(-45, 45)),
  nod: optional(numRange(-45, 45)),
  lift: optional(numRange(0, 0.3)),
  tap: optional(numRange(0, 90)),
};
const actorShotShape = {
  pose: str,
  look: (v: unknown, p: string): string | null => (v === null ? null : str(v, p)),
  lookTo: optional(obj({ mark: str, at: seconds, duration: positive })),
};
const shotShape = {
  id: str,
  start: seconds,
  fadeIn: optional(seconds),
  set: optional(str),
  cast: record(obj(actorShotShape)),
  camera: obj(cameraShape),
  focus: obj(focusShape),
  lines: arr(obj(lineCueShape)),
  headTilt: optional(obj({ at: seconds, duration: positive, degrees: numRange(-45, 45) })),
  moves: optional(arr(obj(moveShape))),
};

const soundsShape = {
  ambience: str,
  deep: str,
  groan: str,
  drip: str,
  rumble: str,
  static: str,
  chirp: str,
  stinger: str,
  slam: str,
  heavySlam: str,
  roar: str,
  paChime: str,
  beacon: str,
};

const mainStairwellShape = {
  staging: obj({
    cast: record(obj(actorMarkShape)),
    marks: record(vec3),
  }),
  radio: obj({
    lines: arr(str),
    degradeFrom: seconds,
    offAt: seconds,
  }),
  rumble: obj({
    at: seconds,
    duration: positive,
    amplitude: numRange(0, 0.1),
  }),
  terminal: obj({
    alertAt: seconds,
    integrityDropAt: seconds,
    integrityAfter: numRange(0, 100),
  }),
  stalkerFeed: obj({
    start: seconds,
    end: seconds,
    from: vec3,
    to: vec3,
    camera: obj({
      from: vec3,
      lookAt: vec3,
      fov: numRange(15, 110),
      label: str,
    }),
  }),
  impacts: arr(obj({ at: seconds, strength: numRange(0.1, 2), roar: bool })),
  pa: obj({
    chimeAt: seconds,
    line: str,
  }),
  stingerAt: seconds,
  sounds: obj(soundsShape),
  shots: arr(obj(shotShape)),
  cut: positive,
  blackSeconds: numRange(0, TAIL_MAX),
};

export type MainStairwellScene = Infer<typeof mainStairwellShape>;

export const MAIN_STAIRWELL_LENGTH = { min: 48, max: 58 } as const;
export const STAIRWELL_CAST = ['giles', 'okafor'] as const;
export const STAIRWELL_MARKS = ['gilesHead', 'okaforHead', 'radio', 'lift', 'stairsUp', 'door', 'terminal', 'beacon'] as const;

const rawScene = obj(mainStairwellShape);

export function validateMainStairwell(names: CinematicNames): Validator<MainStairwellScene> {
  return (v, p) => {
    const s = rawScene(v, p);
    for (const actor of STAIRWELL_CAST) {
      if (!s.staging.cast[actor]) throw new ValidationError(`${p} > staging > cast`, `missing required actor "${actor}"`);
    }
    for (const mark of STAIRWELL_MARKS) {
      if (!s.staging.marks[mark]) throw new ValidationError(`${p} > staging > marks`, `missing required mark "${mark}"`);
    }
    for (const [role, key] of Object.entries(s.sounds)) {
      if (!names.sounds.has(key)) throw new ValidationError(`${p} > sounds > ${role}`, `unknown sound "${key}"`);
    }
    for (const id of s.radio.lines) {
      if (!names.lines.has(id)) throw new ValidationError(`${p} > radio > lines`, `unknown line "${id}"`);
    }
    if (!names.lines.has(s.pa.line)) throw new ValidationError(`${p} > pa > line`, `unknown line "${s.pa.line}"`);
    if (s.radio.offAt <= s.radio.degradeFrom) throw new ValidationError(`${p} > radio > offAt`, 'must be after degradeFrom');
    if (s.stalkerFeed.end <= s.stalkerFeed.start) throw new ValidationError(`${p} > stalkerFeed > end`, 'must be after start');
    if (s.terminal.integrityDropAt <= s.terminal.alertAt) throw new ValidationError(`${p} > terminal > integrityDropAt`, 'must be after alertAt');
    if (s.impacts.length < 2) throw new ValidationError(`${p} > impacts`, 'needs at least two pressure-door impacts');
    for (let i = 1; i < s.impacts.length; i++) {
      if (s.impacts[i]!.at <= s.impacts[i - 1]!.at) throw new ValidationError(`${p} > impacts[${i}] > at`, 'impacts must be in rising time order');
    }
    const picture = s.cut - (s.shots[0]?.start ?? 0);
    if (picture < MAIN_STAIRWELL_LENGTH.min || picture > MAIN_STAIRWELL_LENGTH.max) {
      throw new ValidationError(`${p} > cut`, `picture length ${picture.toFixed(2)} s outside ${MAIN_STAIRWELL_LENGTH.min}-${MAIN_STAIRWELL_LENGTH.max} s`);
    }
    // Check shared shots, cast, poses, marks, camera/focus tracks, no repeated framings.
    checkShots(s as unknown as CinematicShots, names, p, s.cut, 'cut');
    // No cut within CUT_CLEAR (0.6 s) before any spoken line starts.
    s.shots.forEach((shot, i) => {
      for (const cue of shot.lines) {
        if (cue.at < CUT_CLEAR) {
          throw new ValidationError(`${p} > shots[${i}] > lines`, `line "${cue.id}" starts at ${cue.at} s, within ${CUT_CLEAR} s of the cut`);
        }
      }
      // Keep MOVE_KINDS referenced so unused-import lint stays clean if moves are added.
      for (const move of shot.moves ?? []) {
        const count = MOVE_KINDS.filter((k) => move[k] !== undefined).length;
        if (count !== 1) throw new ValidationError(`${p} > shots[${i}] > moves`, 'each move sets exactly one kind');
      }
    });
    return s;
  };
}
