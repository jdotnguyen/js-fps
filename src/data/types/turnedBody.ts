import { arr, num, numRange, obj, optional, record, str, validate, ValidationError, type Infer, type Validator } from '../../core/validate.ts';
import { JOINT_NAMES, JOINTS, type JointName } from '../../actors/skeleton.ts';

/**
 * data/cast/<name>/turned.json (openspec ep04-priya-blade-arm, design D4): bodies joined from two body models, one entry per
 * stage, keyed by the model id scenes ask for. The body model library joins them once both models are ready.
 */

const jointName: Validator<JointName> = (v, p) => {
  const s = str(v, p);
  if (!(JOINT_NAMES as readonly string[]).includes(s)) throw new ValidationError(p, `unknown joint "${s}", expected one of: ${JOINT_NAMES.join(', ')}`);
  return s as JointName;
};

const side: Validator<'L' | 'R'> = (v, p) => {
  if (v !== 'L' && v !== 'R') throw new ValidationError(p, `expected "L" or "R", got ${JSON.stringify(v)}`);
  return v;
};

const shape = {
  /** The body model the result is, apart from the joints below. */
  base: str,
  /** The body model the joints below come from. */
  donor: str,
  /** The joints taken from the donor, each with everything below it. */
  joints: arr(jointName),
  /** The base's sleeve, torn off over the join: the tear's mean distance below the joint and how far it strays (m), seeded. */
  sleeve: optional(obj({ line: numRange(0.03, 0.2), jag: numRange(0, 0.08), seed: num })),
  /** The donor's left arm moves as a blade (actors/blade/armLayer.ts): the pose it hangs in and its slash, a pose sequence. */
  arm: optional(obj({ stance: str, slash: str })),
  /** The eye turned the clouded white of the infected. */
  whiteEye: optional(side),
  /** One hand's fingers, `length` times as long and thinned to `tip` of their width at the ends (actors/longFingers.ts). */
  fingers: optional(obj({ side, length: numRange(1, 3), tip: numRange(0.3, 1) })),
  /** Stab wounds through the trunk (actors/stabWounds.ts): where each came out in front (m, at the reference height), and its lean. */
  wounds: optional(obj({ stabs: arr(obj({ x: num, y: num, tilt: num })), seed: num })),
};

export type TurnedBody = Infer<typeof shape>;
export type TurnedBodyTable = Record<string, TurnedBody>;

/** Validate a turned-body file against the body models it may name. */
export function loadTurnedBodies(raw: unknown, models: Readonly<Record<string, unknown>>, source: string): TurnedBodyTable {
  const table = validate(record(obj(shape)), raw, source) as TurnedBodyTable;
  for (const [id, body] of Object.entries(table)) {
    if (id in models) throw new ValidationError(`${source} > ${id}`, `"${id}" is already a body model`);
    for (const key of ['base', 'donor'] as const) {
      if (!(body[key] in models)) throw new ValidationError(`${source} > ${id} > ${key}`, `unknown body model "${body[key]}"`);
    }
    if (body.joints.length === 0) throw new ValidationError(`${source} > ${id} > joints`, 'names no joint');
    for (const j of JOINTS) {
      if (j.parent && body.joints.includes(j.parent) && !body.joints.includes(j.name)) {
        throw new ValidationError(`${source} > ${id} > joints`, `"${j.parent}" is taken without "${j.name}" below it`);
      }
    }
  }
  return table;
}
