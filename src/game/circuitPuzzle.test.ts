import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CIRCUIT_PUZZLES,
  CIRCUIT_PUZZLE_POOLS,
  CircuitPuzzleState,
  DIR_E,
  DIR_N,
  DIR_S,
  DIR_W,
  evaluateCircuit,
  getCircuitPuzzle,
  normalizeRot,
  rotateMask,
  tilePortMask,
  type CircuitPuzzleDef,
  type TileRot,
} from './circuitPuzzle.ts';

test('rotateMask rotates 4-bit N/E/S/W masks cleanly clockwise', () => {
  assert.equal(rotateMask(DIR_N, 0), DIR_N);
  assert.equal(rotateMask(DIR_N, 1), DIR_E);
  assert.equal(rotateMask(DIR_N, 2), DIR_S);
  assert.equal(rotateMask(DIR_N, 3), DIR_W);
  assert.equal(rotateMask(DIR_N | DIR_E, 1), DIR_E | DIR_S);
  assert.equal(rotateMask(DIR_W, 1), DIR_N);
});

test('tilePortMask covers empty, straight, elbow, tee, and cross', () => {
  assert.equal(tilePortMask('empty', 2), 0);
  assert.equal(tilePortMask('straight', 0), DIR_N | DIR_S);
  assert.equal(tilePortMask('straight', 1), DIR_E | DIR_W);
  assert.equal(tilePortMask('elbow', 0), DIR_N | DIR_E);
  assert.equal(tilePortMask('elbow', 3), DIR_W | DIR_N);
  assert.equal(tilePortMask('tee', 0), DIR_N | DIR_E | DIR_S);
  assert.equal(tilePortMask('tee', 3), DIR_W | DIR_N | DIR_E);
  assert.equal(tilePortMask('cross', 0), DIR_N | DIR_E | DIR_S | DIR_W);
  assert.equal(tilePortMask('cross', 3), DIR_N | DIR_E | DIR_S | DIR_W);
});

test('CircuitPuzzleState propagates live power on rotation and detects solve', () => {
  const mini: CircuitPuzzleDef = {
    id: 'mini',
    title: 'MINI',
    subtitle: 'TEST',
    rows: 2,
    cols: 2,
    input: { row: 1, col: 0, portMask: DIR_W },
    output: { row: 0, col: 1, portMask: DIR_E },
    tiles: [
      { kind: 'empty', rot: 0 },
      { kind: 'elbow', rot: 0 }, // needs rot=1 (E|S)
      { kind: 'straight', rot: 0 }, // needs rot=1 (E|W)
      { kind: 'elbow', rot: 0 }, // needs rot=3 (W|N)
    ],
  };
  const s = new CircuitPuzzleState(mini);
  assert.equal(s.evaluation.inputConnected, false);
  assert.equal(s.solved, false);
  assert.equal(s.rotate(0, 1), false, 'empty tile does not rotate');

  assert.equal(s.rotate(2, 1), true);
  assert.equal(s.evaluation.inputConnected, true);
  assert.deepEqual(s.evaluation.energized, [false, false, true, false]);

  assert.equal(s.rotate(3, -1), true);
  assert.equal(s.rotAt(3), 3);
  assert.deepEqual(s.evaluation.energized, [false, false, true, true]);
  assert.equal(s.solved, false);

  assert.equal(s.rotate(1, 1), true);
  assert.deepEqual(s.evaluation.energized, [false, true, true, true]);
  assert.equal(s.solved, true);
});

const SOLUTIONS: Record<string, ReadonlyArray<[number, TileRot]>> = {
  // Variant A: (4,0)1, (4,1)3, (3,1)0, (2,1)1, (2,2)2, (3,2)0, (3,3)3, (2,3)0, (1,3)1, (1,4)3, (0,4)1
  r11_phase1_a: [
    [20, 1], [21, 3], [16, 0], [11, 1], [12, 2], [17, 0], [18, 3], [13, 0], [8, 1], [9, 3], [4, 1],
  ],
  // Variant B: (4,0)3, (3,0)0, (2,0)0, (1,0)1, (1,1)1, (1,2)2, (2,2)0, (2,3)1, (2,4)3, (1,4)0, (0,4)1
  r11_phase1_b: [
    [20, 3], [15, 0], [10, 0], [5, 1], [6, 1], [7, 2], [12, 0], [13, 1], [14, 3], [9, 0], [4, 1],
  ],
  // Variant C: (4,0)1, (4,1)1, (4,2)1, (4,3)3, (3,3)1, (3,4)3, (2,4)2, (2,3)0, (1,3)2, (1,2)0, (0,2)1, (0,3)1, (0,4)1
  r11_phase1_c: [
    [20, 1], [21, 1], [22, 1], [23, 3], [18, 1], [19, 3], [14, 2], [13, 0], [8, 2], [7, 0], [2, 1], [3, 1], [4, 1],
  ],
};

test('evaluateCircuit rejects solutions with an open/leaking branch going to nothing', () => {
  const leaky: CircuitPuzzleDef = {
    id: 'leaky',
    title: 'LEAKY',
    subtitle: 'TEST',
    rows: 1,
    cols: 2,
    input: { row: 0, col: 0, portMask: DIR_W },
    output: { row: 0, col: 1, portMask: DIR_E },
    tiles: [
      { kind: 'tee', rot: 1 }, // E | S | W -> S port goes to nothing!
      { kind: 'straight', rot: 1 }, // E | W
    ],
  };
  const ev = evaluateCircuit(leaky, [1, 1]);
  assert.equal(ev.outputReached, true);
  assert.equal(ev.hasLeak, true);
  assert.equal(ev.solved, false, 'dangling 3-way branch going to nothing must not solve');
});

test('r11_phase1 pool has 3 distinct full-grid variants whose solutions have zero dead-end branches', () => {
  const pool = CIRCUIT_PUZZLE_POOLS['r11_phase1']!;
  assert.equal(pool.length, 3, 'exactly 3 Phase 1 variants');
  const signatures = new Set<string>();

  for (let v = 0; v < pool.length; v++) {
    const def = getCircuitPuzzle('r11_phase1', v);
    assert.equal(def.id, pool[v]);
    assert.equal(def.rows, 5);
    assert.equal(def.cols, 5);
    signatures.add(def.tiles.map((t) => t.kind[0]).join(''));

    // Full 5x5 grid: every cell has a rotatable conduit (zero empty cells).
    for (const tile of def.tiles) {
      assert.notEqual(tile.kind, 'empty', `${def.id}: full grid must have zero empty cells`);
    }

    const s = new CircuitPuzzleState(def);
    assert.equal(s.evaluation.activeCount, 25, `${def.id}: all 25 tiles are active conduits`);
    assert.equal(s.solved, false, `${def.id} starts unsolved`);
    assert.equal(s.evaluation.inputConnected, true, `${def.id} bottom-left tile starts lit to show IN flow`);

    const sol = SOLUTIONS[def.id]!;
    // Every tile on the canonical solution path is strictly straight or elbow (zero 3-way/4-way pieces going to nothing).
    for (const [idx] of sol) {
      const kind = def.tiles[idx]!.kind;
      assert.ok(kind === 'straight' || kind === 'elbow', `${def.id}: solution tile ${idx} must be straight/elbow, got ${kind}`);
    }

    // Apply solution rotations and verify clean closed solve with zero leaks and zero energized decoys.
    const solvedRots: TileRot[] = def.tiles.map((t) => t.rot);
    for (const [idx, targetRot] of sol) {
      solvedRots[idx] = targetRot;
      while (s.rotAt(idx) !== targetRot) s.rotate(idx, 1);
    }
    assert.equal(s.solved, true, `${def.id} solves cleanly`);
    assert.equal(s.evaluation.hasLeak, false, `${def.id} solved circuit has zero open ports`);
    assert.equal(s.evaluation.energizedCount, sol.length, `${def.id} energizes strictly the clean solution path`);

    // Rotating ANY single path tile by 1 quarter-turn must break the circuit (proving zero redundant branches).
    for (const [idx] of sol) {
      const broken = [...solvedRots];
      broken[idx] = normalizeRot(broken[idx]! + 1);
      const ev = evaluateCircuit(def, broken);
      assert.equal(ev.solved, false, `${def.id}: rotating tile ${idx} must break unique path`);
    }

    s.reset();
    assert.equal(s.solved, false);
  }

  assert.equal(signatures.size, 3, 'all 3 Phase 1 variants have distinct layouts');
  assert.ok(Object.keys(CIRCUIT_PUZZLES).length >= 3);
});
