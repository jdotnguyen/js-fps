import { ValidationError, arr, num, numRange, obj, oneOf, optional, str, type Infer, type Validator } from '../core/validate.ts';
import { REGIONS, type Region } from '../actors/skeleton.ts';

/**
 * Enemy variants (ADR-0007 `data/enemies.json`). Numbers are [Assumed] first guesses; HP is scaled by
 * the difficulty preset's `enemyHp` and lurch intervals by `enemyLurchInterval` (ADR-0008) at spawn.
 * `bladeHunter` is the R06 creature's hunt (openspec blade-creature-aggression): only it has `hunt` and `body` blocks.
 * `priyaArm` is turned Priya in her Episode 4 arm fight (ep04-priya-arm-fight D2): sturdy, the blade only.
 */

export const ENEMY_VARIANT_IDS = ['shambler', 'hero', 'playDead', 'rusher', 'bladeHunter', 'priyaArm'] as const;
export type EnemyVariantId = (typeof ENEMY_VARIANT_IDS)[number];

const pair: Validator<[number, number]> = (v, p) => {
  const a = arr(num)(v, p);
  if (a.length !== 2 || a[0]! > a[1]!) throw new ValidationError(p, 'expected [min, max] with min <= max');
  return [a[0]!, a[1]!];
};

/** A [min, max] pair inside [lo, hi]. */
const span =
  (lo: number, hi: number): Validator<[number, number]> =>
  (v, p) => {
    const r = pair(v, p);
    if (r[0] < lo || r[1] > hi) throw new ValidationError(p, `expected values within ${lo}..${hi}`);
    return r;
  };

/** Per-region multipliers (a body's damage taken or part health share). */
const regionTable: Validator<Partial<Record<Region, number>>> = (v, p) => {
  const o = obj(Object.fromEntries(REGIONS.map((r) => [r, optional(numRange(0, 5))])) as Record<Region, ReturnType<typeof optional<number>>>)(v, p);
  return o as Partial<Record<Region, number>>;
};

/** A variant's own damage profile (design D10): replaces the default crowd profile on its bodies. */
const bodyShape = obj({
  taken: optional(regionTable),
  partHp: optional(regionTable),
  /** Damage within the poise window that staggers the body by itself (0: every leg hit does). */
  poise: numRange(0, 100000),
});

/** The hunting style the body's motion layer plays (blade-creature-aggression D5). */
const styleShape = obj({
  spasmInterval: span(0.05, 10),
  spasmDeg: span(0, 40),
  snapInterval: span(0.05, 10),
  snapScale: numRange(0, 3),
  overshoot: numRange(0.05, 1),
  hitBoost: numRange(0, 5),
  hitDecay: numRange(0.05, 10),
  bladeRaise: numRange(0, 1),
  settleRate: numRange(0.5, 10),
  hitchJolt: numRange(0, 20),
});

/** The hunt inside `chase` (blade-creature-aggression D3, D4, D6, D7). */
const huntShape = obj({
  weave: obj({ amplitude: numRange(0, 3), period: span(0.1, 5), minDist: numRange(0, 20) }),
  freeze: obj({ chance: numRange(0, 1), seconds: span(0, 3) }),
  burst: obj({ speed: span(0.5, 8), seconds: span(0.1, 5), interval: span(0.1, 20), minDist: numRange(0, 20), maxDist: numRange(0, 40) }),
  hitch: obj({ chance: numRange(0, 1), seconds: span(0, 1), speedMul: numRange(0, 1) }),
  lunge: obj({
    minDist: numRange(0.5, 5),
    maxDist: numRange(0.5, 5),
    coil: numRange(0.35, 2),
    flight: numRange(0.1, 0.5),
    chance: numRange(0, 1),
    cooldown: span(0, 30),
    damage: numRange(0, 500),
    hitRadius: numRange(0.1, 3),
  }),
  flinch: obj({ seconds: numRange(0, 0.2), speedMul: numRange(0, 1), heavyDamage: numRange(1, 1000), window: numRange(0.05, 2), staggerCooldown: numRange(0, 10) }),
  landing: optional(obj({ fall: str, sequence: str })),
  style: styleShape,
});

const variantShape = {
  baseHp: numRange(1, 5000),
  walk: numRange(0.1, 5),
  /** [speed m/s, seconds, min interval s, max interval s]. */
  lurch: (v: unknown, p: string): [number, number, number, number] => {
    const a = arr(num)(v, p);
    if (a.length !== 4 || a[2]! > a[3]!) throw new ValidationError(p, 'expected [speed, seconds, minInterval, maxInterval]');
    return [a[0]!, a[1]!, a[2]!, a[3]!];
  },
  attack: obj({
    range: numRange(0.3, 5),
    windup: numRange(0, 5),
    recover: numRange(0, 5),
    cooldown: numRange(0, 20),
    damage: numRange(0, 500),
    biteDamage: numRange(0, 500),
    grabChance: numRange(0, 1),
    grabDps: numRange(0, 100),
    /** Strike with this side's arm only (turned Priya's blade is her left); default: either free hand. */
    side: optional(oneOf(['L', 'R'] as const)),
  }),
  stagger: numRange(0, 5),
  alertDelay: pair,
  wanderRadius: numRange(0, 30),
  knockback: optional(numRange(0, 20)),
  wakeRadius: optional(numRange(0.5, 20)),
  wakeBehind: optional(numRange(0, 30)),
  getUp: optional(numRange(0, 10)),
  hunt: optional(huntShape),
  body: optional(bodyShape),
};

export type EnemyVariant = Infer<typeof variantShape>;
export type EnemyHunt = NonNullable<EnemyVariant['hunt']>;
export type BladeHuntTuning = EnemyHunt['style'];
export type EnemyTable = Record<EnemyVariantId, EnemyVariant>;

const variant: Validator<EnemyVariant> = (v, p) => {
  const row = obj(variantShape)(v, p);
  const l = row.hunt?.lunge;
  if (l && l.minDist > l.maxDist) throw new ValidationError(`${p} > hunt > lunge`, 'minDist must not exceed maxDist');
  const b = row.hunt?.burst;
  if (b && b.minDist > b.maxDist) throw new ValidationError(`${p} > hunt > burst`, 'minDist must not exceed maxDist');
  // A windup is the fight's fairness promise (blade-creature spec): never under 0.45 s for a hunter.
  if (row.hunt && row.attack.windup < 0.45) throw new ValidationError(`${p} > attack > windup`, 'a hunter winds up for at least 0.45 s');
  return row;
};

export const validateEnemyTable: Validator<EnemyTable> = (v, p) =>
  obj({ shambler: variant, hero: variant, playDead: variant, rusher: variant, bladeHunter: variant, priyaArm: variant })(v, p);
