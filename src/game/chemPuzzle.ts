/**
 * Pure, data-driven 3-vial liquid-equalization puzzle for Josh Burrill's TAG benchtop synthesizer.
 *
 * Three graduated vials have distinct capacities and distinct starting liquid levels.
 * Liquid can only be transferred between adjacent vials (0 <-> 1 and 1 <-> 2), pouring until
 * either the source vial empties or the destination vial reaches capacity.
 * The puzzle is solved when all three vials hold the exact same volume (total / 3).
 */

export type VialIndex = 0 | 1 | 2;

export interface ChemPuzzleDef {
  readonly id: string;
  readonly variantLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly compoundName: string;
  readonly unit: string;
  /** Volume per integer tick for display (e.g. 10 -> capacities [3,5,8] display as 30 / 50 / 80 mL). */
  readonly stepUnit: number;
  readonly capacities: readonly [number, number, number];
  readonly initial: readonly [number, number, number];
  readonly vialLabels: readonly [string, string, string];
}

export interface ChemPourResult {
  readonly moved: number;
  readonly from: VialIndex;
  readonly to: VialIndex;
  readonly levels: readonly [number, number, number];
  readonly solved: boolean;
}

export interface ChemMove {
  readonly from: VialIndex;
  readonly to: VialIndex;
  readonly levels: readonly [number, number, number];
}

const ADJACENT_MOVES: readonly (readonly [VialIndex, VialIndex])[] = [
  [0, 1],
  [1, 0],
  [1, 2],
  [2, 1],
];

/** Compute the equalized per-vial target in integer ticks (throws if total isn't divisible by 3). */
export function targetTicks(def: ChemPuzzleDef): number {
  const total = def.initial[0] + def.initial[1] + def.initial[2];
  if (total % 3 !== 0) {
    throw new Error(`Chem puzzle "${def.id}" total volume (${total}) is not divisible by 3`);
  }
  return total / 3;
}

/** Whether `from` -> `to` is an adjacent transfer. */
export function isAdjacentVial(from: VialIndex, to: VialIndex): boolean {
  return Math.abs(from - to) === 1;
}

export class ChemPuzzleState {
  readonly def: ChemPuzzleDef;
  readonly target: number;
  private levels: [number, number, number];
  private moveCount = 0;

  constructor(def: ChemPuzzleDef, initialLevels?: readonly [number, number, number]) {
    this.def = def;
    this.target = targetTicks(def);
    const src = initialLevels ?? def.initial;
    this.levels = [src[0], src[1], src[2]];
  }

  getLevels(): readonly [number, number, number] {
    return [this.levels[0], this.levels[1], this.levels[2]];
  }

  getMoves(): number {
    return this.moveCount;
  }

  /** Format a tick value in display units (e.g. `30 mL`). */
  formatVolume(ticks: number): string {
    return `${ticks * this.def.stepUnit} ${this.def.unit}`;
  }

  /** Amount (in ticks) that would move if pouring from `from` into `to`. Returns 0 if not allowed. */
  pourAmount(from: VialIndex, to: VialIndex): number {
    if (!isAdjacentVial(from, to)) return 0;
    const avail = this.levels[from];
    const space = this.def.capacities[to] - this.levels[to];
    if (avail <= 0 || space <= 0) return 0;
    return Math.min(avail, space);
  }

  canPour(from: VialIndex, to: VialIndex): boolean {
    return this.pourAmount(from, to) > 0;
  }

  isSolved(): boolean {
    return (
      this.levels[0] === this.target &&
      this.levels[1] === this.target &&
      this.levels[2] === this.target
    );
  }

  pour(from: VialIndex, to: VialIndex): ChemPourResult {
    const moved = this.pourAmount(from, to);
    if (moved > 0) {
      this.levels[from] -= moved;
      this.levels[to] += moved;
      this.moveCount++;
    }
    return {
      moved,
      from,
      to,
      levels: this.getLevels(),
      solved: this.isSolved(),
    };
  }

  reset(): void {
    this.levels = [this.def.initial[0], this.def.initial[1], this.def.initial[2]];
    this.moveCount = 0;
  }
}

/** Shortest-path BFS solver for adjacent-only pours. Returns null if unsolvable. */
export function solveChemPuzzle(
  def: ChemPuzzleDef,
  from: readonly [number, number, number] = def.initial,
): ChemMove[] | null {
  const target = targetTicks(def);
  const key = (s: readonly [number, number, number]): string => `${s[0]},${s[1]},${s[2]}`;
  const start: [number, number, number] = [from[0], from[1], from[2]];
  if (start[0] === target && start[1] === target && start[2] === target) return [];

  const queue: Array<{ state: [number, number, number]; path: ChemMove[] }> = [{ state: start, path: [] }];
  const seen = new Set<string>([key(start)]);
  let head = 0;
  while (head < queue.length) {
    const { state, path } = queue[head++]!;
    for (const [i, j] of ADJACENT_MOVES) {
      const avail = state[i];
      const space = def.capacities[j] - state[j];
      if (avail <= 0 || space <= 0) continue;
      const amt = Math.min(avail, space);
      const next: [number, number, number] = [state[0], state[1], state[2]];
      next[i] -= amt;
      next[j] += amt;
      const k = key(next);
      if (seen.has(k)) continue;
      seen.add(k);
      const nextPath: ChemMove[] = [...path, { from: i, to: j, levels: [next[0], next[1], next[2]] }];
      if (next[0] === target && next[1] === target && next[2] === target) {
        return nextPath;
      }
      queue.push({ state: next, path: nextPath });
    }
  }
  return null;
}

/** Return all reachable states from `def.initial` that cannot reach the equalized target. */
export function findChemDeadEnds(def: ChemPuzzleDef): Array<readonly [number, number, number]> {
  const key = (s: readonly [number, number, number]): string => `${s[0]},${s[1]},${s[2]}`;
  const start: [number, number, number] = [def.initial[0], def.initial[1], def.initial[2]];
  const reachable = new Map<string, [number, number, number]>([[key(start), start]]);
  const queue: Array<[number, number, number]> = [start];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    for (const [i, j] of ADJACENT_MOVES) {
      const amt = Math.min(cur[i], def.capacities[j] - cur[j]);
      if (amt <= 0) continue;
      const next: [number, number, number] = [cur[0], cur[1], cur[2]];
      next[i] -= amt;
      next[j] += amt;
      const k = key(next);
      if (!reachable.has(k)) {
        reachable.set(k, next);
        queue.push(next);
      }
    }
  }
  const deadEnds: Array<readonly [number, number, number]> = [];
  for (const state of reachable.values()) {
    if (solveChemPuzzle(def, state) === null) deadEnds.push(state);
  }
  return deadEnds;
}

/**
 * Three distinct 5-move, zero-dead-end calibration presets (one selected per playthrough):
 * - Batch A: ascending cylinders  (30 / 50 / 80 mL), start 20 / 10 / 60 -> 30 mL each
 * - Batch B: descending cylinders (90 / 50 / 40 mL), start 60 / 20 / 40 -> 40 mL each
 * - Batch C: bottleneck center    (50 / 30 / 70 mL), start 10 / 30 / 50 -> 30 mL each
 */
export const CHEM_PUZZLES: Record<string, ChemPuzzleDef> = {
  ep02_josh_synth_a: {
    id: 'ep02_josh_synth_a',
    variantLabel: 'BATCH 47-A // ASCENDING MANIFOLD',
    title: 'TAG BIO-SYNTH // VENT-ENZYME CATALYST [47-A]',
    subtitle: 'EQUALIZE ALL THREE CHAMBERS TO 30 mL TO SYNTHESIZE',
    compoundName: 'VENT-ENZYME CATALYST (BATCH 47-A)',
    unit: 'mL',
    stepUnit: 10,
    capacities: [3, 5, 8],
    initial: [2, 1, 6],
    vialLabels: ['CHAMBER 01', 'CHAMBER 02', 'CHAMBER 03'],
  },
  ep02_josh_synth_b: {
    id: 'ep02_josh_synth_b',
    variantLabel: 'BATCH 47-B // DESCENDING MANIFOLD',
    title: 'TAG BIO-SYNTH // VENT-ENZYME CATALYST [47-B]',
    subtitle: 'EQUALIZE ALL THREE CHAMBERS TO 40 mL TO SYNTHESIZE',
    compoundName: 'VENT-ENZYME CATALYST (BATCH 47-B)',
    unit: 'mL',
    stepUnit: 10,
    capacities: [9, 5, 4],
    initial: [6, 2, 4],
    vialLabels: ['CHAMBER 01', 'CHAMBER 02', 'CHAMBER 03'],
  },
  ep02_josh_synth_c: {
    id: 'ep02_josh_synth_c',
    variantLabel: 'BATCH 47-C // CENTER METERING COLUMN',
    title: 'TAG BIO-SYNTH // VENT-ENZYME CATALYST [47-C]',
    subtitle: 'EQUALIZE ALL THREE CHAMBERS TO 30 mL TO SYNTHESIZE',
    compoundName: 'VENT-ENZYME CATALYST (BATCH 47-C)',
    unit: 'mL',
    stepUnit: 10,
    capacities: [5, 3, 7],
    initial: [1, 3, 5],
    vialLabels: ['CHAMBER 01', 'CHAMBER 02', 'CHAMBER 03'],
  },
};

export const CHEM_PUZZLE_POOLS: Record<string, readonly string[]> = {
  ep02_josh_synth: ['ep02_josh_synth_a', 'ep02_josh_synth_b', 'ep02_josh_synth_c'],
};

/**
 * Resolve a chemical puzzle by exact id or multi-variant pool id.
 * Pass `variantIndex` for deterministic selection or omit for random selection.
 */
export function getChemPuzzle(id: string, variantIndex?: number): ChemPuzzleDef {
  const pool = CHEM_PUZZLE_POOLS[id];
  if (pool && pool.length > 0) {
    const pick =
      variantIndex !== undefined
        ? ((variantIndex % pool.length) + pool.length) % pool.length
        : Math.floor(Math.random() * pool.length);
    const chosen = CHEM_PUZZLES[pool[pick]!];
    if (chosen) return chosen;
  }
  const def = CHEM_PUZZLES[id];
  if (!def) throw new Error(`Unknown chemical puzzle "${id}"`);
  return def;
}
