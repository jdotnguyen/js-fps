/**
 * Pure, data-driven circuit-routing grid puzzle (terminal-puzzle spec).
 *
 * Tiles expose 4-bit directional ports (N=1, E=2, S=4, W=8) rotated bitwise in 90-degree steps.
 * Power enters at `input` (default bottom-left West edge) and propagates via BFS across matching
 * adjacent ports; the circuit is solved when `output` (default top-right East edge) is energized
 * and exposes its `outputMask` port.
 */

export const DIR_N = 1;
export const DIR_E = 2;
export const DIR_S = 4;
export const DIR_W = 8;

export type TileKind = 'empty' | 'straight' | 'elbow' | 'tee' | 'cross';
export type TileRot = 0 | 1 | 2 | 3;

export interface CircuitTileDef {
  readonly kind: TileKind;
  readonly rot: TileRot;
  readonly locked?: boolean;
}

export interface CircuitEndpoint {
  readonly row: number;
  readonly col: number;
  /** Bitmask of port(s) on this tile that connect to the external bus lead (e.g. DIR_W or DIR_W | DIR_S). */
  readonly portMask: number;
}

export interface CircuitPuzzleDef {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly rows: number;
  readonly cols: number;
  readonly input: CircuitEndpoint;
  readonly output: CircuitEndpoint;
  readonly tiles: readonly CircuitTileDef[];
}

export interface CircuitEvaluation {
  readonly energized: readonly boolean[];
  readonly inputConnected: boolean;
  readonly outputReached: boolean;
  readonly hasLeak: boolean;
  readonly solved: boolean;
  readonly energizedCount: number;
  readonly activeCount: number;
}

const BASE_MASK: Record<TileKind, number> = {
  empty: 0,
  straight: DIR_N | DIR_S,
  elbow: DIR_N | DIR_E,
  tee: DIR_N | DIR_E | DIR_S,
  cross: DIR_N | DIR_E | DIR_S | DIR_W,
};

/** Rotate a 4-bit N/E/S/W port mask clockwise by `rot` quarter-turns. */
export function rotateMask(mask: number, rot: TileRot): number {
  const r = rot & 3;
  if (r === 0) return mask & 0xf;
  return ((mask << r) | (mask >> (4 - r))) & 0xf;
}

/** Return the 4-bit N/E/S/W port mask for a tile kind at a given rotation. */
export function tilePortMask(kind: TileKind, rot: TileRot): number {
  return rotateMask(BASE_MASK[kind], rot);
}

/** Normalize any integer turn count into a `TileRot` (0..3). */
export function normalizeRot(rot: number): TileRot {
  return (((rot % 4) + 4) % 4) as TileRot;
}

const NEIGHBORS: ReadonlyArray<{ dr: number; dc: number; outBit: number; inBit: number }> = [
  { dr: -1, dc: 0, outBit: DIR_N, inBit: DIR_S },
  { dr: 0, dc: 1, outBit: DIR_E, inBit: DIR_W },
  { dr: 1, dc: 0, outBit: DIR_S, inBit: DIR_N },
  { dr: 0, dc: -1, outBit: DIR_W, inBit: DIR_E },
];

/** Evaluate live BFS power propagation and solve status for a grid state. */
export function evaluateCircuit(def: CircuitPuzzleDef, rots: readonly TileRot[]): CircuitEvaluation {
  const n = def.rows * def.cols;
  const energized = new Array<boolean>(n).fill(false);
  const idx = (r: number, c: number): number => r * def.cols + c;
  let activeCount = 0;
  for (let i = 0; i < n; i++) {
    if (def.tiles[i] && def.tiles[i]!.kind !== 'empty') activeCount++;
  }

  const startIdx = idx(def.input.row, def.input.col);
  const startTile = def.tiles[startIdx];
  const startMask = startTile ? tilePortMask(startTile.kind, rots[startIdx] ?? startTile.rot) : 0;
  const inputConnected = (startMask & def.input.portMask) !== 0;

  let energizedCount = 0;
  if (inputConnected) {
    const queue: number[] = [startIdx];
    energized[startIdx] = true;
    energizedCount = 1;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++]!;
      const r = Math.floor(cur / def.cols);
      const c = cur % def.cols;
      const curTile = def.tiles[cur]!;
      const curMask = tilePortMask(curTile.kind, rots[cur] ?? curTile.rot);
      for (const { dr, dc, outBit, inBit } of NEIGHBORS) {
        if ((curMask & outBit) === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= def.rows || nc < 0 || nc >= def.cols) continue;
        const next = idx(nr, nc);
        if (energized[next]) continue;
        const nextTile = def.tiles[next]!;
        const nextMask = tilePortMask(nextTile.kind, rots[next] ?? nextTile.rot);
        if ((nextMask & inBit) === 0) continue;
        energized[next] = true;
        energizedCount++;
        queue.push(next);
      }
    }
  }

  const endIdx = idx(def.output.row, def.output.col);
  let hasLeak = false;
  if (inputConnected) {
    for (let cur = 0; cur < n; cur++) {
      if (!energized[cur]) continue;
      const r = Math.floor(cur / def.cols);
      const c = cur % def.cols;
      const curTile = def.tiles[cur]!;
      const curMask = tilePortMask(curTile.kind, rots[cur] ?? curTile.rot);
      for (const { dr, dc, outBit, inBit } of NEIGHBORS) {
        if ((curMask & outBit) === 0) continue;
        if (cur === startIdx && (outBit & def.input.portMask) !== 0) continue;
        if (cur === endIdx && (outBit & def.output.portMask) !== 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= def.rows || nc < 0 || nc >= def.cols) {
          hasLeak = true;
          break;
        }
        const next = idx(nr, nc);
        const nextTile = def.tiles[next]!;
        const nextMask = tilePortMask(nextTile.kind, rots[next] ?? nextTile.rot);
        if ((nextMask & inBit) === 0) {
          hasLeak = true;
          break;
        }
      }
      if (hasLeak) break;
    }
  }

  const endTile = def.tiles[endIdx];
  const endMask = endTile ? tilePortMask(endTile.kind, rots[endIdx] ?? endTile.rot) : 0;
  const outputReached = energized[endIdx] === true && (endMask & def.output.portMask) !== 0;
  const solved = outputReached && !hasLeak;

  return { energized, inputConnected, outputReached, hasLeak, solved, energizedCount, activeCount };
}

/** Stateful interactive session wrapper around a `CircuitPuzzleDef`. */
export class CircuitPuzzleState {
  readonly def: CircuitPuzzleDef;
  private readonly rots: TileRot[];
  private evalCache: CircuitEvaluation;

  constructor(def: CircuitPuzzleDef) {
    if (def.tiles.length !== def.rows * def.cols) {
      throw new Error(`CircuitPuzzle "${def.id}": expected ${def.rows * def.cols} tiles, got ${def.tiles.length}`);
    }
    this.def = def;
    this.rots = def.tiles.map((t) => normalizeRot(t.rot));
    this.evalCache = evaluateCircuit(def, this.rots);
  }

  get evaluation(): CircuitEvaluation {
    return this.evalCache;
  }

  get solved(): boolean {
    return this.evalCache.solved;
  }

  rotAt(index: number): TileRot {
    return this.rots[index] ?? 0;
  }

  maskAt(index: number): number {
    const tile = this.def.tiles[index];
    return tile ? tilePortMask(tile.kind, this.rots[index] ?? 0) : 0;
  }

  /** Rotate tile at `index` by `delta` quarter-turns (+1 CW, -1 CCW). Returns true if rotation changed. */
  rotate(index: number, delta: 1 | -1 = 1): boolean {
    const tile = this.def.tiles[index];
    if (!tile || tile.locked || tile.kind === 'empty') return false;
    this.rots[index] = normalizeRot(this.rots[index]! + delta);
    this.evalCache = evaluateCircuit(this.def, this.rots);
    return true;
  }

  reset(): void {
    for (let i = 0; i < this.def.tiles.length; i++) {
      this.rots[i] = normalizeRot(this.def.tiles[i]!.rot);
    }
    this.evalCache = evaluateCircuit(this.def, this.rots);
  }
}

const t = (kind: TileKind, rot: TileRot, locked?: boolean): CircuitTileDef => (locked ? { kind, rot, locked } : { kind, rot });

/**
 * Authored circuit-routing puzzles keyed by `puzzleId`.
 * Three distinct full 5x5 variants for `r11_phase1` (`_a`, `_b`, `_c`):
 * every cell holds a rotatable conduit tile (full grid of paths), while every tile along
 * each variant's canonical solution from bottom-left [IN] to top-right [OUT] is strictly
 * `straight` or `elbow` (zero dead-end stubs, and `evaluateCircuit` rejects open leaks).
 */
export const CIRCUIT_PUZZLES: Record<string, CircuitPuzzleDef> = {
  // Variant A (11-tile clean solution): (4,0)E->(4,1)N->(3,1)N->(2,1)E->(2,2)S->(3,2)E->(3,3)N->(2,3)N->(1,3)E->(1,4)N->(0,4)E
  r11_phase1_a: {
    id: 'r11_phase1_a',
    title: 'PHASE 01 // RELAY PATCH BOARD [BUS-A]',
    subtitle: 'ROUTE CLOSED CONDUIT PATH [IN] -> [OUT] (NO OPEN BRANCHES)',
    rows: 5,
    cols: 5,
    input: { row: 4, col: 0, portMask: DIR_W },
    output: { row: 0, col: 4, portMask: DIR_E },
    tiles: [
      // Row 0 (sol: 4)
      t('elbow', 1), t('straight', 1), t('tee', 2), t('elbow', 0), t('elbow', 3),
      // Row 1 (sol: 8, 9)
      t('straight', 0), t('tee', 1), t('cross', 0), t('elbow', 2), t('elbow', 1),
      // Row 2 (sol: 11, 12, 13)
      t('elbow', 0), t('elbow', 3), t('elbow', 0), t('straight', 1), t('tee', 3),
      // Row 3 (sol: 16, 17, 18)
      t('tee', 0), t('straight', 1), t('elbow', 2), t('elbow', 1), t('straight', 0),
      // Row 4 (sol: 20, 21)
      t('straight', 1), t('elbow', 1), t('tee', 3), t('straight', 1), t('elbow', 2),
    ],
  },
  // Variant B (11-tile clean solution): (4,0)N->(3,0)N->(2,0)N->(1,0)E->(1,1)E->(1,2)S->(2,2)E->(2,3)E->(2,4)N->(1,4)N->(0,4)E
  r11_phase1_b: {
    id: 'r11_phase1_b',
    title: 'PHASE 01 // RELAY PATCH BOARD [BUS-B]',
    subtitle: 'ROUTE CLOSED CONDUIT PATH [IN] -> [OUT] (NO OPEN BRANCHES)',
    rows: 5,
    cols: 5,
    input: { row: 4, col: 0, portMask: DIR_W },
    output: { row: 0, col: 4, portMask: DIR_E },
    tiles: [
      // Row 0 (sol: 4)
      t('elbow', 2), t('tee', 1), t('straight', 1), t('tee', 2), t('elbow', 2),
      // Row 1 (sol: 5, 6, 7, 9)
      t('elbow', 2), t('straight', 0), t('elbow', 0), t('cross', 0), t('straight', 1),
      // Row 2 (sol: 10, 12, 13, 14)
      t('straight', 1), t('tee', 0), t('elbow', 2), t('straight', 0), t('elbow', 1),
      // Row 3 (sol: 15)
      t('straight', 1), t('elbow', 3), t('tee', 3), t('straight', 0), t('tee', 2),
      // Row 4 (sol: 20)
      t('elbow', 3), t('straight', 1), t('elbow', 0), t('tee', 3), t('elbow', 1),
    ],
  },
  // Variant C (13-tile clean solution): (4,0)E->(4,1)E->(4,2)E->(4,3)N->(3,3)E->(3,4)N->(2,4)W->(2,3)N->(1,3)W->(1,2)N->(0,2)E->(0,3)E->(0,4)E
  r11_phase1_c: {
    id: 'r11_phase1_c',
    title: 'PHASE 01 // RELAY PATCH BOARD [BUS-C]',
    subtitle: 'ROUTE CLOSED CONDUIT PATH [IN] -> [OUT] (NO OPEN BRANCHES)',
    rows: 5,
    cols: 5,
    input: { row: 4, col: 0, portMask: DIR_W },
    output: { row: 0, col: 4, portMask: DIR_E },
    tiles: [
      // Row 0 (sol: 2, 3, 4)
      t('elbow', 1), t('tee', 1), t('elbow', 2), t('straight', 0), t('straight', 0),
      // Row 1 (sol: 7, 8)
      t('straight', 0), t('cross', 0), t('elbow', 3), t('elbow', 0), t('tee', 2),
      // Row 2 (sol: 13, 14)
      t('tee', 0), t('elbow', 2), t('tee', 1), t('elbow', 2), t('elbow', 1),
      // Row 3 (sol: 18, 19)
      t('elbow', 3), t('straight', 1), t('tee', 3), t('elbow', 3), t('elbow', 0),
      // Row 4 (sol: 20, 21, 22, 23)
      t('straight', 1), t('straight', 0), t('straight', 0), t('elbow', 1), t('tee', 2),
    ],
  },
};

/** Variant pools keyed by logical puzzle ID (e.g., `r11_phase1` picks among its 3 single-path variants). */
export const CIRCUIT_PUZZLE_POOLS: Record<string, readonly string[]> = {
  r11_phase1: ['r11_phase1_a', 'r11_phase1_b', 'r11_phase1_c'],
};

/**
 * Resolve a puzzle definition by exact id or pool id.
 * When `id` names a multi-variant pool, pass `variantIndex` for deterministic selection or omit for random selection.
 */
export function getCircuitPuzzle(id: string, variantIndex?: number): CircuitPuzzleDef {
  const pool = CIRCUIT_PUZZLE_POOLS[id];
  if (pool && pool.length > 0) {
    const pick =
      variantIndex !== undefined
        ? ((variantIndex % pool.length) + pool.length) % pool.length
        : Math.floor(Math.random() * pool.length);
    const chosen = CIRCUIT_PUZZLES[pool[pick]!];
    if (chosen) return chosen;
  }
  const def = CIRCUIT_PUZZLES[id];
  if (!def) throw new Error(`Unknown circuit puzzle "${id}"`);
  return def;
}
