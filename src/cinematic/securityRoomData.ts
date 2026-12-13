/**
 * The Security Room's staging (openspec ep02-ending-and-credits D1, D8): the office and the hallway set the monitor
 * watches, both built from the level kit's cells and pieces, the dressing, the lights, the feed camera and the shot
 * camera, Priya's marks, and the timings of the prelude and the mid-roll shot. The two connected rooms use the
 * station's cell layout with the dispatch kit from R07.
 */
import { arr, bool, num, numRange, obj, optional, str, tuple3, ValidationError, validate, type Infer, type Validator } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep02/cinematic/security_room.json' with { type: 'json' };
import hailsJson from '../data/episodes/ep02/dialogue/security_room.json' with { type: 'json' };
import speakersJson from '../data/dialogue/speakers.json' with { type: 'json' };
import { validateChapter, validateSpeakers, type DialogueLine, type VoiceProfile } from '../data/types/dialogue.ts';
import { layoutValidator, params } from '../data/types/layout.ts';
import { PHOTO_SLOT_KEYS, type PhotoSlotKey } from '../render/tex/manifest.ts';
import { AREA_PALETTES } from '../world/kit/palettes.ts';
import { CELL, DOOR_W, WALL_T } from '../world/kit/types.ts';

export const SECURITY_ROOM_FILE = 'data/episodes/ep02/cinematic/security_room.json';
export const SECURITY_ROOM_HAILS_FILE = 'data/episodes/ep02/dialogue/security_room.json';
/** U04's west pressure slide in stage metres (Upper Deck minus [48, 4, 8]). */
export const OFFICE_DOOR = { x: 1.5 * CELL, z: 0, halfWidth: DOOR_W / 2 } as const;

/** The prelude's length with its blackout, s. */
export const PRELUDE_SECONDS = { min: 7, max: 30 } as const;
/** The mid-roll shot's length, s: entering, stopping, turning, and the hold (about 4-12 s). */
export const MID_ROLL_SECONDS = { min: 4, max: 12 } as const;

const color: Validator<string> = (v, p) => {
  const s = str(v, p);
  if (!/^#[0-9a-fA-F]{6}$/.test(s)) throw new ValidationError(p, `expected a colour like "#ff3b2f", got "${s}"`);
  return s;
};

const photoSlot: Validator<PhotoSlotKey> = (v, p) => {
  const s = str(v, p);
  if (!(PHOTO_SLOT_KEYS as readonly string[]).includes(s)) throw new ValidationError(p, `"${s}" is not a photo slot`);
  return s as PhotoSlotKey;
};

const palette: Validator<string> = (v, p) => {
  const s = str(v, p);
  if (!Object.hasOwn(AREA_PALETTES, s)) throw new ValidationError(p, `"${s}" is not an area palette`);
  return s;
};

/** A value at a shot's start and at its end. */
const tuple2 = (): Validator<[number, number]> => (v, p) => {
  if (!Array.isArray(v) || v.length !== 2) throw new ValidationError(p, `expected [from, to], got ${JSON.stringify(v)}`);
  return [num(v[0], `${p}[0]`), num(v[1], `${p}[1]`)];
};

/** The roll's cues start up to this long after the cut to black, s. */
export const ROLL_SECONDS = 20;

/**
 * A call over the desk radio, starting `at` s into its shot (the prelude after its card; the mid-roll from its cut; the roll
 * from the cut to black). Either a line (`id`, a dialogue line of the hails' chapter) or a key-up (`keyUp`: that many seconds
 * of squelch and static with no voice). `gain` scales the voice level for this call (default 1).
 */
const hailShape = { id: optional(str), keyUp: optional(numRange(0.1, 3)), at: numRange(0, 60), gain: optional(numRange(0, 1.5)) };
const hailCue = obj(hailShape);
export type SecurityRoomHailCue = Infer<typeof hailShape>;

const light = obj({ pos: tuple3(), color, candela: numRange(0, 100) });
/** A walk along a straight line at `speed` m/s, setting out `start` s into the shot. */
const walk = obj({ from: tuple3(), to: tuple3(), speed: numRange(0.2, 3), start: numRange(0, 20) });
const fov = numRange(10, 110);
/** One point on a camera move: where the lens is `at` s into the shot, what it looks at, and the distance it focuses at (m). */
const cameraKey = obj({ at: numRange(0, 20), from: tuple3(), lookAt: tuple3(), fov, focus: numRange(0.05, 30) });
/**
 * One shot of the prelude, a hard cut from the last: either a camera move through `keys` (a smooth curve, eased over the
 * shot), or `screen`, the desk monitor square to the lens and filling the frame, pushing in from one distance to another.
 * `bokeh` and `range` are the depth of field (bokeh 0: all sharp). `feed` zooms the monitor's camera over the shot, and
 * with `track` keeps it on Priya.
 */
const shotShape = {
  keys: optional(arr(cameraKey)),
  screen: optional(obj({ seconds: numRange(0.5, 10), distance: tuple2(), fov })),
  bokeh: numRange(0, 10),
  range: numRange(0.01, 10),
  feed: optional(obj({ fov: tuple2(), track: bool })),
};
const shot = obj(shotShape);
export type SecurityRoomShot = Infer<typeof shotShape>;

const sceneShape = {
  rooms: arr(obj({ id: str, palette, height: numRange(2.4, 6), layout: layoutValidator })),
  dressing: arr(obj({ kit: str, pos: tuple3(), rot: optional(num), params: optional(params) })),
  lights: obj({ desk: obj({ pos: tuple3(), aim: tuple3(), color, candela: numRange(0, 100) }),
    monitors: light, ambient: numRange(0, 1), hall: arr(light) }),
  /** The camera the office monitor shows, in the hallway set. */
  feed: obj({ monitor: str, label: str, from: tuple3(), lookAt: tuple3(), fov: numRange(20, 110) }),
  /** The mid-roll's locked-off wide shot from a high corner. */
  camera: obj({ from: tuple3(), lookAt: tuple3(), fov: numRange(20, 110) }),
  /** The man at the desk: a body model, slumped in `pose` where he died, his heading in degrees. */
  corpse: optional(obj({ model: str, at: tuple3(), yaw: num, pose: str })),
  /** The surface finishes the scene loads photo textures for; the rest use their procedural stand-ins. */
  photoSlots: arr(photoSlot),
  /** The pre-credits shots, then `black` s of black before the first card. Priya walks the hallway throughout. */
  prelude: obj({
    /** The picture fades from the game to black over this many seconds before the card (the end of the episode). */
    fadeIn: optional(numRange(0, 3)),
    /** Where we are, on black before the shots: it fades in and out over `fade` s, `seconds` in all. */
    card: optional(obj({ title: str, sub: optional(str), seconds: numRange(1, 8), fade: numRange(0, 2), before: optional(numRange(0, 8)) })),
    shots: arr(shot),
    black: numRange(0, 3),
    priya: walk,
    /** Heins's calls over the desk radio (ep02-security-room-hails D2). */
    lines: arr(hailCue),
  }),
  /** Calls over the credits' cards, timed from the cut to black (ep02-security-room-hails D2, D9). */
  roll: obj({ lines: arr(hailCue) }),
  midRoll: obj({
    /** Fraction of the roll's scroll where it pauses for the shot; 0 cuts in as the last headline card goes. */
    at: numRange(0, 0.95),
    /**
     * Seen through the office's own security camera, not the film's lens: the corner camera's picture drawn fullscreen
     * through the camera feeds' CCTV pass in its dark `surveillance` look, captioned `label`, at `fps` frames a second.
     */
    cctv: optional(obj({ label: str, fps: numRange(4, 30) })),
    priya: walk,
    /** When her head turns to the lens, then when her shoulders start to follow and how long they take; the hold after. */
    lookAt: numRange(0, 10),
    turnAt: numRange(0, 10),
    turn: numRange(0.1, 3),
    hold: numRange(0.5, 9),
    /** Heins's calls over the desk radio, from the cut. */
    lines: arr(hailCue),
  }),
};
const shape = obj(sceneShape);

export type SecurityRoomData = Infer<typeof sceneShape>;
export type SecurityRoomWalk = SecurityRoomData['prelude']['priya'];
type V3 = readonly [number, number, number];

/** Whether a point is on the floor inside a room's walls. */
export function insideRoom(room: SecurityRoomData['rooms'][number], at: V3): boolean {
  const cells = new Set(room.layout.cells.map(([x, z]) => `${x},${z}`));
  const cx = Math.round(at[0] / CELL);
  const cz = Math.round(at[2] / CELL);
  if (!cells.has(`${cx},${cz}`)) return false;
  // Clear of the walls on the room's outer sides; a seam between two of its cells has none.
  const dx = at[0] - cx * CELL;
  const dz = at[2] - cz * CELL;
  const edge = CELL / 2 - WALL_T + 1e-6;
  if (dx > edge && !cells.has(`${cx + 1},${cz}`)) return false;
  if (dx < -edge && !cells.has(`${cx - 1},${cz}`)) return false;
  if (dz > edge && !cells.has(`${cx},${cz + 1}`)) return false;
  if (dz < -edge && !cells.has(`${cx},${cz - 1}`)) return false;
  return true;
}

/** The room a point stands in, or null. */
export function roomAt(data: Pick<SecurityRoomData, 'rooms'>, at: V3): SecurityRoomData['rooms'][number] | null {
  return data.rooms.find((r) => insideRoom(r, at)) ?? null;
}

let hails: ReadonlyMap<string, DialogueLine> | null = null;

/** The hails' dialogue lines by id, validated once (data/episodes/ep02/dialogue/security_room.json). */
export function loadSecurityRoomHails(): ReadonlyMap<string, DialogueLine> {
  hails ??= new Map(validate(validateChapter, hailsJson, SECURITY_ROOM_HAILS_FILE).lines.map((l) => [l.id, l]));
  return hails;
}

let speakers: Readonly<Record<string, VoiceProfile>> | null = null;

/** A speaker's voice profile (its `name` is the subtitle name) from data/dialogue/speakers.json, validated once. */
export function hailSpeaker(id: string): VoiceProfile {
  speakers ??= validate(validateSpeakers, speakersJson, 'data/dialogue/speakers.json');
  const profile = speakers[id];
  if (!profile) throw new Error(`security room: no speaker "${id}"`);
  return profile;
}

/** The mid-roll shot's length, s. */
export const midRollSeconds = (m: SecurityRoomData['midRoll']): number => m.turnAt + m.turn + m.hold;

/** A prelude shot's length, s: its last key's time, or its screen push. */
export const shotSeconds = (s: SecurityRoomShot): number => (s.keys ? (s.keys.at(-1)?.at ?? 0) : (s.screen?.seconds ?? 0));

/** The prelude's length with its blackout, s. */
export const preludeSeconds = (p: SecurityRoomData['prelude']): number => p.shots.reduce((sum, s) => sum + shotSeconds(s), 0) + p.black;

/** Shape plus what the scene relies on: the feed has a monitor, the walks stay in their rooms, the beats are in order. */
export const validateSecurityRoom: Validator<SecurityRoomData> = (v, p) => {
  const d = shape(v, p);
  const ids = new Set<string>();
  d.rooms.forEach((r, i) => {
    if (ids.has(r.id)) throw new ValidationError(`${p} > rooms[${i}]`, `room "${r.id}" is listed twice`);
    ids.add(r.id);
  });
  const monitors = d.dressing.filter((x) => x.kit === 'security_monitor' && x.params?.['id'] === d.feed.monitor);
  if (monitors.length !== 1) throw new ValidationError(`${p} > feed > monitor`, `expected one security_monitor with id "${d.feed.monitor}", found ${monitors.length}`);
  const hall = roomAt(d, d.feed.from);
  if (!hall) throw new ValidationError(`${p} > feed > from`, 'the feed camera is not inside a room');
  for (const end of ['from', 'to'] as const) {
    if (roomAt(d, d.prelude.priya[end]) !== hall) throw new ValidationError(`${p} > prelude > priya > ${end}`, `the prelude walk must stay in the hallway the feed watches ("${hall.id}")`);
  }
  // The two cameras now share a single hall. The entrance begins on its side
  // of the slide and has to pass through the jambs before Priya turns.
  const { from, to } = d.midRoll.priya;
  const office = roomAt(d, to);
  const u = (OFFICE_DOOR.x - from[0]) / (to[0] - from[0]);
  const crossing = from[2] + u * (to[2] - from[2]);
  if (roomAt(d, from) !== hall || !office || office === hall || !(u > 0 && u < 1)
    || Math.abs(crossing - OFFICE_DOOR.z) > OFFICE_DOOR.halfWidth - 0.3) {
    throw new ValidationError(`${p} > midRoll > priya`, 'the mid-roll walk must cross the pressure door from the hall into the office');
  }
  if (!roomAt(d, d.camera.from) || roomAt(d, d.camera.from) === hall) throw new ValidationError(`${p} > camera > from`, 'the shot camera must be in the office');
  const card = d.prelude.card;
  if (card && (!card.title.trim() || 2 * card.fade >= card.seconds)) throw new ValidationError(`${p} > prelude > card`, 'a card needs a title, and time to read it between its fades');
  if (!d.prelude.shots.length) throw new ValidationError(`${p} > prelude > shots`, 'the prelude needs a shot');
  d.prelude.shots.forEach((s, i) => {
    const at = `${p} > prelude > shots[${i}]`;
    if ((s.keys ? 1 : 0) + (s.screen ? 1 : 0) !== 1) throw new ValidationError(at, 'give exactly one of "keys" or "screen"');
    if (!s.keys) return;
    if (s.keys.length < 2 || s.keys[0]!.at !== 0) throw new ValidationError(`${at} > keys`, 'a move needs two keys or more, the first at 0 s');
    s.keys.forEach((k, j) => {
      if (j > 0 && k.at <= s.keys![j - 1]!.at) throw new ValidationError(`${at} > keys[${j}] > at`, 'key times must rise');
      const room = roomAt(d, k.from);
      if (!room || room === hall) throw new ValidationError(`${at} > keys[${j}] > from`, 'the lens must be in the office');
    });
  });
  const prelude = preludeSeconds(d.prelude);
  if (prelude < PRELUDE_SECONDS.min || prelude > PRELUDE_SECONDS.max) {
    throw new ValidationError(`${p} > prelude`, `the prelude runs ${prelude.toFixed(2)} s; keep it ${PRELUDE_SECONDS.min}-${PRELUDE_SECONDS.max} s`);
  }
  const lines = loadSecurityRoomHails();
  const checkCues = (cues: readonly SecurityRoomHailCue[], within: number, at: string): void => {
    cues.forEach((c, i) => {
      if ((c.id !== undefined ? 1 : 0) + (c.keyUp !== undefined ? 1 : 0) !== 1) throw new ValidationError(`${at} > lines[${i}]`, 'give exactly one of "id" or "keyUp"');
      if (c.id !== undefined) {
        const line = lines.get(c.id);
        if (!line) throw new ValidationError(`${at} > lines[${i}] > id`, `"${c.id}" is not a line of ${SECURITY_ROOM_HAILS_FILE}`);
        if (line.speaker !== 'chief' || line.channel !== 'radio') throw new ValidationError(`${at} > lines[${i}] > id`, `"${c.id}" must be Heins (chief) on the radio channel`);
      }
      if (i > 0 && c.at <= cues[i - 1]!.at) throw new ValidationError(`${at} > lines[${i}] > at`, 'cue times must rise');
      if (c.at >= within) throw new ValidationError(`${at} > lines[${i}] > at`, `the call starts at ${c.at} s, after the shot ends (${within.toFixed(2)} s)`);
    });
  };
  checkCues(d.prelude.lines, d.prelude.shots.reduce((sum, s) => sum + shotSeconds(s), 0), `${p} > prelude`);
  // The roll's times run from the cut to black, within the first `ROLL_SECONDS` of the credits.
  checkCues(d.roll.lines, ROLL_SECONDS, `${p} > roll`);
  const m = d.midRoll;
  checkCues(m.lines, midRollSeconds(m), `${p} > midRoll`);
  const arrives = m.priya.start + Math.hypot(m.priya.to[0] - m.priya.from[0], m.priya.to[2] - m.priya.from[2]) / m.priya.speed;
  if (m.lookAt < arrives) throw new ValidationError(`${p} > midRoll > lookAt`, `she looks to the lens at ${m.lookAt} s, before she stops (${arrives.toFixed(2)} s)`);
  if (m.turnAt < m.lookAt) throw new ValidationError(`${p} > midRoll > turnAt`, 'her shoulders turn after her head');
  const total = midRollSeconds(m);
  if (total < MID_ROLL_SECONDS.min || total > MID_ROLL_SECONDS.max) {
    throw new ValidationError(`${p} > midRoll`, `the shot runs ${total.toFixed(2)} s; keep it ${MID_ROLL_SECONDS.min}-${MID_ROLL_SECONDS.max} s`);
  }
  return d;
};

let cached: SecurityRoomData | null = null;

/** The scene's staging, validated once. */
export function loadSecurityRoom(): SecurityRoomData {
  cached ??= validate(validateSecurityRoom, sceneJson, SECURITY_ROOM_FILE);
  return cached;
}
