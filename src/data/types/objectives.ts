import { arr, bool, obj, optional, record, scalar, str, ValidationError, type Infer, type Validator } from '../../core/validate.ts';

/**
 * Objectives (ADR-0024; hints in dialogue/hints.ts): `data/episodes/ep01/objectives.json` maps an objective id to its
 * title, whether it is required, the map area it lives in and the hint ladder a squadmate
 * walks down when the player is stuck on it. Sequences start and finish objectives with
 * `setObjective` / `completeObjective`; `startOn` / `completeOn` do it from game events
 * (e.g. the first `access:denied` that needs a Level 2 Card starts the storeroom optional).
 */

/** An event to wait for: name plus payload fields that must match, e.g. `{ "requires": "card_l2" }`. */
const eventMatchShape = {
  event: str,
  match: optional(record(scalar)),
};
export type EventMatch = Infer<typeof eventMatchShape>;

/** One hint tier: a line id, or variants used in turn on repeat visits. */
const tier: Validator<string[]> = (v, p) => (typeof v === 'string' ? [str(v, p)] : arr(str)(v, p));

const heldTargetShape = {
  item: str,
  target: str,
  /** Object to glow once the item is held (replaces the objective's own `highlight`). */
  highlight: optional(str),
};

const objectiveShape = {
  title: str,
  required: bool,
  /** Map area (a room `area`); the hint distance and nav pulse aim at its nearest room. */
  area: optional(str),
  /** Explicit target instead of the area: "room:<id>", "door:<id>" or "anchor:<id>". */
  target: optional(str),
  /** The object to glow while Jay is in its room: "prop:<id>" (a room prop's `id`) or "pickup:<id>" (a level pickup id). */
  highlight: optional(str),
  /**
   * Several objects that glow together, alongside `highlight` (a search with more than one find, such as the three
   * archive files in Episode 2's research offices). A readable `document` among them stops glowing once it is read.
   */
  highlights: optional(arr(str)),
  /** Alternate target once the player holds `item` (e.g. dive sample case -> airlock locker). */
  targetWhenHeld: optional(obj(heldTargetShape)),
  /** Hint tiers, vague to explicit. The last tier also fires the nav pulse. */
  hints: optional(arr(tier)),
  startOn: optional(obj(eventMatchShape)),
  completeOn: optional(obj(eventMatchShape)),
  /** Takes an objective still active off the list without a word: an optional one whose moment has passed. */
  dropOn: optional(obj(eventMatchShape)),
};
export type ObjectiveDef = Infer<typeof objectiveShape> & { id: string };
export type ObjectiveTable = Record<string, ObjectiveDef>;

/** A `highlight` reference: a prop, a pickup or a wall map station (`map:<stationId>`). */
export const HIGHLIGHT_REF = /^(prop|pickup|map):[A-Za-z0-9_-]+$/;

/** An objective `target` reference. `map:<stationId>` aims at a wall map station. */
export const TARGET_REF = /^(room|door|anchor|map):[A-Za-z0-9_-]+$/;
const TARGET_EXPECTED = 'expected "room:<id>", "door:<id>", "anchor:<id>" or "map:<stationId>"';

/** Validate the table; with `lineIds`, every hint line must exist in the dialogue library. */
export function objectivesValidator(lineIds?: ReadonlySet<string>): Validator<ObjectiveTable> {
  const shape = record(obj(objectiveShape));
  return (v, p) => {
    const raw = shape(v, p);
    const out: ObjectiveTable = {};
    for (const [id, def] of Object.entries(raw)) {
      const ip = `${p} > ${id}`;
      if (!/^[a-z0-9_]+$/.test(id)) throw new ValidationError(ip, `objective ids are lower_snake_case, got "${id}"`);
      if (def.target !== undefined && !TARGET_REF.test(def.target)) throw new ValidationError(`${ip} > target`, TARGET_EXPECTED);
      if (def.targetWhenHeld !== undefined && !TARGET_REF.test(def.targetWhenHeld.target)) {
        throw new ValidationError(`${ip} > targetWhenHeld > target`, TARGET_EXPECTED);
      }
      const refs: Array<[string | undefined, string]> = [[def.highlight, `${ip} > highlight`], [def.targetWhenHeld?.highlight, `${ip} > targetWhenHeld > highlight`]];
      (def.highlights ?? []).forEach((h, i) => refs.push([h, `${ip} > highlights[${i}]`]));
      for (const [h, hp] of refs) {
        if (h !== undefined && !HIGHLIGHT_REF.test(h)) throw new ValidationError(hp, 'expected "prop:<id>", "pickup:<id>" or "map:<stationId>"');
      }
      (def.hints ?? []).forEach((t, i) => {
        if (t.length === 0) throw new ValidationError(`${ip} > hints[${i}]`, 'empty hint tier');
        for (const line of t) if (lineIds && !lineIds.has(line)) throw new ValidationError(`${ip} > hints[${i}]`, `unknown dialogue line "${line}"`);
      });
      out[id] = { ...def, id };
    }
    return out;
  };
}

/**
 * Objective ids are unique across every episode's `objectives.json` (episode-content-folders D3). Throws naming both
 * files when two define the same id.
 */
export function checkObjectiveIdsUnique(files: Readonly<Record<string, Record<string, unknown>>>): void {
  const seen = new Map<string, string>();
  for (const [file, table] of Object.entries(files)) {
    for (const id of Object.keys(table)) {
      const first = seen.get(id);
      if (first !== undefined) throw new ValidationError(`${file} > ${id}`, `duplicate objective id "${id}" (also in ${first})`);
      seen.set(id, file);
    }
  }
}
