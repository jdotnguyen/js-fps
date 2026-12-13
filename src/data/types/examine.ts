import { ValidationError, arr, bool, numRange, obj, oneOf, optional, str, tuple3, type Infer, type Validator } from '../../core/validate.ts';

/**
 * Examinable objects (change `examine-objects` D2): an object the player holds in the live world, made of parts that
 * press, twist, slide, open, give something up or are noticed. One JSON file per object in `data/examine/`. The shapes
 * are built in code per object id; this file holds only each part's logic and motion.
 *
 * A part's state is a whole number, by kind:
 * - `press`: 0 up, 1 latched down. A press without `latch` springs back and stays 0 (it has no state 1 to require).
 * - `twist`: the notch, 0 .. notches-1, starting at `start` (default 0). Turns one notch either way, wrapping.
 * - `slide`, `hinge`: 0 closed, 1 open. Opening is one way.
 * - `take`: 0 present, 1 taken (gone from the object).
 * - `notice`: no state, never acted on; the player only turns its face toward the camera.
 *
 * Axes are unit-ish vectors in the object's own space (+z points at the camera when the object is first raised, +y is up,
 * +x is to the player's right); distances are metres, angles degrees. The builder decides each part's pivot and origin.
 */
export const PART_KINDS = ['press', 'twist', 'slide', 'hinge', 'take', 'notice'] as const;
export type PartKind = (typeof PART_KINDS)[number];

const stateField = numRange(0, 1000);
const whole: Validator<number> = (v, p) => {
  const n = stateField(v, p);
  if (!Number.isInteger(n)) throw new ValidationError(p, `expected a whole number, got ${n}`);
  return n;
};

/** "Part `part` reads `state`". */
const partRefShape = { part: str, state: whole };
export type PartRef = Infer<typeof partRefShape>;
const validatePartRef = obj(partRefShape);

const resultShape = {
  /** A key item id in `data/items.json`. */
  item: optional(str),
  /** A save flag set to true. */
  flag: optional(str),
};
export type TakeResult = Infer<typeof resultShape>;

const partShape = {
  /** lower_snake_case, unique in the object; the builder names the part's mesh after it. */
  id: str,
  kind: oneOf(PART_KINDS),
  /** Parts that must read these states before this one can act. */
  requires: optional(arr(validatePartRef)),
  /** The part is not shown (and cannot act) until the parts read these states. */
  hiddenUntil: optional(arr(validatePartRef)),
  /** press, slide and take: the direction it moves in; twist: the axis it turns about; hinge: the hinge axis. */
  axis: optional(tuple3()),
  /** press (depth), slide and take (run out), metres. */
  travel: optional(numRange(0.001, 0.5)),
  /** hinge: how far it swings open, degrees. */
  angle: optional(numRange(5, 180)),
  /** twist: the number of notches. */
  notches: optional(numRange(2, 36)),
  /** twist: the notch it starts at. */
  start: optional(numRange(0, 35)),
  /** press: stays down (state 1) instead of springing back. */
  latch: optional(bool),
  /** take: what the player gets. */
  result: optional(obj(resultShape)),
  /** notice: the dialogue line (speaker `player`) said once when the face is turned toward the camera. */
  line: optional(str),
  /** notice: how far off the camera axis the face may be, degrees. */
  cone: optional(numRange(5, 90)),
  /** notice: the face's outward normal in object space. */
  face: optional(tuple3()),
};
export type ExaminePart = Infer<typeof partShape>;

const objectShape = {
  /** lower_snake_case; the file is `<id>.json`. */
  id: str,
  /** Shown to the player. */
  name: str,
  /** A keepsake can be rotated and put back indefinitely. It has no puzzle or reward. */
  keepsake: optional(bool),
  parts: arr(obj(partShape)),
};
export type ExamineObjectDef = Infer<typeof objectShape>;

const validateShape = obj(objectShape);

const ID = /^[a-z0-9_]+$/;

/** Fields each kind may carry (besides id, kind, requires, hiddenUntil). */
const KIND_FIELDS: Record<PartKind, readonly (keyof ExaminePart)[]> = {
  press: ['axis', 'travel', 'latch'],
  twist: ['axis', 'notches', 'start'],
  slide: ['axis', 'travel'],
  hinge: ['axis', 'angle'],
  take: ['axis', 'travel', 'result'],
  notice: ['line', 'cone', 'face'],
};
const KIND_REQUIRED: Record<PartKind, readonly (keyof ExaminePart)[]> = {
  press: [],
  twist: ['notches'],
  slide: ['axis', 'travel'],
  hinge: ['axis', 'angle'],
  take: ['result'],
  notice: ['line', 'cone', 'face'],
};
const COMMON = new Set(['id', 'kind', 'requires', 'hiddenUntil']);

/** How many states a part has (state `0 .. count-1`); a notice has none. */
export function stateCount(part: ExaminePart): number {
  switch (part.kind) {
    case 'press': return part.latch === true ? 2 : 1;
    case 'twist': return part.notches ?? 0;
    case 'slide':
    case 'hinge':
    case 'take': return 2;
    case 'notice': return 0;
  }
}

/** The state a part starts in. */
export function startState(part: ExaminePart): number {
  return part.kind === 'twist' ? (part.start ?? 0) : 0;
}

/** Every part a part depends on, through `requires` and `hiddenUntil`. */
export function dependencies(part: ExaminePart): string[] {
  return [...(part.requires ?? []), ...(part.hiddenUntil ?? [])].map((r) => r.part);
}

/**
 * Validates an object definition. Rejects duplicate part ids, unknown part ids and states out of range in `requires` and
 * `hiddenUntil`, fields a kind does not use, and requirement cycles; each error names the object and the parts.
 */
export const validateExamineObject: Validator<ExamineObjectDef> = (v, p) => {
  const def = validateShape(v, p);
  const who = `object "${def.id}"`;
  if (!ID.test(def.id)) throw new ValidationError(`${p} > id`, `${who}: ids are lower_snake_case, got "${def.id}"`);
  if (def.keepsake) {
    if (def.parts.length) throw new ValidationError(`${p} > parts`, `${who} keepsakes cannot have puzzle parts`);
    return def;
  }
  if (def.parts.length === 0) throw new ValidationError(`${p} > parts`, `${who} has no parts`);

  const byId = new Map<string, ExaminePart>();
  def.parts.forEach((part, i) => {
    const pp = `${p} > parts[${i}]`;
    if (!ID.test(part.id)) throw new ValidationError(`${pp} > id`, `${who}: part id "${part.id}" must be lower_snake_case`);
    if (byId.has(part.id)) throw new ValidationError(`${pp} > id`, `${who} has two parts called "${part.id}"`);
    byId.set(part.id, part);
  });

  def.parts.forEach((part, i) => {
    const pp = `${p} > parts[${i}]`;
    const label = `${who}, part "${part.id}" (${part.kind})`;
    const allowed = new Set<string>(KIND_FIELDS[part.kind]);
    for (const key of Object.keys(part)) {
      if (!COMMON.has(key) && !allowed.has(key)) throw new ValidationError(`${pp} > ${key}`, `${label}: a ${part.kind} part has no "${key}"`);
    }
    for (const key of KIND_REQUIRED[part.kind]) {
      if (part[key] === undefined) throw new ValidationError(`${pp} > ${key}`, `${label}: a ${part.kind} part needs "${key}"`);
    }
    if (part.axis !== undefined && Math.hypot(...part.axis) === 0) throw new ValidationError(`${pp} > axis`, `${label}: axis is the zero vector`);
    if (part.face !== undefined && Math.hypot(...part.face) === 0) throw new ValidationError(`${pp} > face`, `${label}: face is the zero vector`);
    if (part.kind === 'twist') {
      const notches = part.notches as number;
      if (!Number.isInteger(notches)) throw new ValidationError(`${pp} > notches`, `${label}: notches must be a whole number, got ${notches}`);
      const start = part.start ?? 0;
      if (!Number.isInteger(start) || start >= notches) {
        throw new ValidationError(`${pp} > start`, `${label}: start ${start} is not a notch of 0..${notches - 1}`);
      }
    }
    if (part.kind === 'take') {
      const result = part.result as TakeResult;
      if (result.item === undefined && result.flag === undefined) {
        throw new ValidationError(`${pp} > result`, `${label}: a take gives an item, a flag or both`);
      }
    }
    for (const field of ['requires', 'hiddenUntil'] as const) {
      (part[field] ?? []).forEach((ref, j) => {
        const rp = `${pp} > ${field}[${j}]`;
        const target = byId.get(ref.part);
        if (target === undefined) throw new ValidationError(rp, `${label} ${field} unknown part "${ref.part}"`);
        const count = stateCount(target);
        if (count === 0) throw new ValidationError(rp, `${label} ${field} part "${ref.part}", which is a notice and has no state`);
        if (ref.state >= count) {
          throw new ValidationError(rp, `${label} ${field} part "${ref.part}" in state ${ref.state}, but its states are 0..${count - 1}`);
        }
      });
    }
  });

  // Requirement cycles, through requires and hiddenUntil.
  const done = new Set<string>();
  const walk = (id: string, trail: string[]): void => {
    const at = trail.indexOf(id);
    if (at >= 0) {
      const cycle = [...trail.slice(at), id];
      throw new ValidationError(p, `${who} has a requirement cycle: ${cycle.map((c) => `"${c}"`).join(' -> ')}`);
    }
    if (done.has(id)) return;
    for (const dep of dependencies(byId.get(id) as ExaminePart)) walk(dep, [...trail, id]);
    done.add(id);
  };
  for (const part of def.parts) walk(part.id, []);

  if (!def.parts.some((part) => part.kind === 'take')) throw new ValidationError(`${p} > parts`, `${who} has no take part, so it gives nothing`);
  return def;
};
