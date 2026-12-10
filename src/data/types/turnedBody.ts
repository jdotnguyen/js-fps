import { arr, num, numRange, obj, optional, record, str, validate, ValidationError, vec3, type Infer, type Validator } from '../../core/validate.ts';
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
  /** The body the result is, apart from what this entry adds: a body model, or another turned body (ep04-priya-torn-chest D2). */
  base: str,
  /** The body model the joints and ribs below come from. */
  donor: str,
  /** The joints taken from the donor, each with everything below it; may be empty when the entry has an `opening`. */
  joints: arr(jointName),
  /** The base's sleeve, torn off over the join: the tear's mean distance below the joint and how far it strays (m), seeded. */
  sleeve: optional(obj({ line: numRange(0.03, 0.2), jag: numRange(0, 0.08), seed: num })),
  /** The donor's left arm moves as a blade (actors/blade/armLayer.ts): the pose it hangs in, its slash, a pose sequence, and how far a jaw of the donor's hangs and gapes (degrees). */
  arm: optional(obj({ stance: str, slash: str, jaw: optional(obj({ hang: numRange(0, 45), gape: numRange(0, 60) })) })),
  /** The eye turned the clouded white of the infected. */
  whiteEye: optional(side),
  /** One hand's fingers, `length` times as long and thinned to `tip` of their width at the ends (actors/longFingers.ts). */
  fingers: optional(obj({ side, length: numRange(1, 3), tip: numRange(0.3, 1) })),
  /** Stab wounds through the trunk (actors/stabWounds.ts): where each came out in front (m, at the reference height), and its lean. */
  wounds: optional(obj({ stabs: arr(obj({ x: num, y: num, tilt: num })), seed: num })),
  /**
   * The shirt torn open over the left chest with the donor's ribs inside (actors/chestOpening.ts): its middle (degrees round
   * from her front, and m up), half its width and height (m), how far its middle falls per metre toward her side, how far the
   * edge strays (m), seeded, and how far the ribs are moved to fit in it (m).
   */
  opening: optional(obj({ angle: numRange(0, 120), y: num, wide: numRange(0.02, 0.2), high: numRange(0.02, 0.2), fall: num, jag: numRange(0, 0.05), seed: num, ribs: vec3 })),
  /**
   * The donor's neck, skull, jaw and hump under the base's own hair (actors/headSwap.ts); `joints` are then neck, head and jaw.
   * `keep` names the base's surfaces that stay there; `shift` moves the donor's pieces (m); `hump` is the farthest to her right
   * the hump is used (m, x), and how much of its height over a level (m, y) is left; `tear` is the patch torn from the back of her shirt: its middle (degrees round from her front toward
   * her left, and up, from inside her upper trunk), half its width and height (m), its lean (degrees), how far its edge strays (m),
   * seeded; `hair` is the size of her hair beside her own, how far it moves on the skull (m) and its tip forward (degrees).
   */
  head: optional(obj({
    keep: arr(str),
    shift: vec3,
    hump: obj({ right: numRange(-0.1, 0.1), over: num, press: numRange(0, 1) }),
    tear: obj({ turn: numRange(100, 260), up: numRange(-30, 80), lean: num, wide: numRange(0.02, 0.2), high: numRange(0.02, 0.2), jag: numRange(0, 0.05), seed: num }),
    hair: obj({ size: numRange(0.5, 1.5), move: vec3, tip: numRange(-45, 45) }),
  })),
};

/** What a `head` replaces. */
const HEAD: readonly JointName[] = ['neck', 'head', 'jaw'];

export type TurnedBody = Infer<typeof shape>;
export type TurnedBodyTable = Record<string, TurnedBody>;

/** The turned body `id` and those it is built on, nearest first; empty for an ordinary body model. */
export function turnedChain(table: Readonly<TurnedBodyTable> | undefined, id: string | undefined): TurnedBody[] {
  const out: TurnedBody[] = [];
  for (let t = table?.[id ?? '']; t; t = table![t.base]) out.push(t);
  return out;
}

/** Validate a turned-body file against the body models it may name. */
export function loadTurnedBodies(raw: unknown, models: Readonly<Record<string, unknown>>, source: string): TurnedBodyTable {
  const table = validate(record(obj(shape)), raw, source) as TurnedBodyTable;
  for (const [id, body] of Object.entries(table)) {
    if (id in models) throw new ValidationError(`${source} > ${id}`, `"${id}" is already a body model`);
    if (!(body.donor in models)) throw new ValidationError(`${source} > ${id} > donor`, `unknown body model "${body.donor}"`);
    const below = [id];
    for (let at = body.base; !(at in models); at = table[at]!.base) {
      if (!table[at]) throw new ValidationError(`${source} > ${below.at(-1)} > base`, `unknown body model "${at}"`);
      if (below.includes(at)) throw new ValidationError(`${source} > ${id} > base`, `is built on itself: ${[...below, at].join(' > ')}`);
      below.push(at);
    }
    if (body.joints.length === 0 && !body.opening) throw new ValidationError(`${source} > ${id}`, 'adds nothing to its base: names no joint and no opening');
    if (body.head && (body.joints.length !== HEAD.length || HEAD.some((j) => !body.joints.includes(j)))) {
      throw new ValidationError(`${source} > ${id} > joints`, `a body with a "head" takes exactly ${HEAD.join(', ')}`);
    }
    for (const j of JOINTS) {
      if (j.parent && body.joints.includes(j.parent) && !body.joints.includes(j.name)) {
        throw new ValidationError(`${source} > ${id} > joints`, `"${j.parent}" is taken without "${j.name}" below it`);
      }
    }
  }
  return table;
}
