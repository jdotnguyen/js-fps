import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHEM_PUZZLES,
  CHEM_PUZZLE_POOLS,
  ChemPuzzleState,
  findChemDeadEnds,
  getChemPuzzle,
  solveChemPuzzle,
  targetTicks,
} from './chemPuzzle.ts';

test('every ep02_josh_synth variant has distinct capacities, distinct non-zero starts, 5-move optimum, and zero dead ends', () => {
  const pool = CHEM_PUZZLE_POOLS['ep02_josh_synth'];
  assert.ok(pool && pool.length === 3, 'expected 3 playthrough variants');

  for (const id of pool) {
    const def = CHEM_PUZZLES[id];
    assert.ok(def, `missing puzzle ${id}`);

    // All three vial capacities are distinct
    const capSet = new Set(def.capacities);
    assert.equal(capSet.size, 3, `${id}: capacities must be distinct`);

    // All three starting volumes are non-zero and distinct
    for (const v of def.initial) assert.ok(v > 0, `${id}: initial volumes must be > 0`);
    const initSet = new Set(def.initial);
    assert.equal(initSet.size, 3, `${id}: initial volumes must be distinct`);

    // Optimal solve is exactly 5 moves
    const sol = solveChemPuzzle(def);
    assert.ok(sol, `${id}: must be solvable`);
    assert.equal(sol.length, 5, `${id}: expected 5-move optimal solution, got ${sol.length}`);

    // No reachable dead-end states (player can never softlock)
    const deadEnds = findChemDeadEnds(def);
    assert.deepEqual(deadEnds, [], `${id}: unexpected dead ends`);

    // Executing the BFS solution reaches the equalized target
    const state = new ChemPuzzleState(def);
    const target = targetTicks(def);
    for (const move of sol) {
      assert.equal(state.isSolved(), false);
      const res = state.pour(move.from, move.to);
      assert.ok(res.moved > 0);
      assert.deepEqual(res.levels, move.levels);
    }
    assert.equal(state.isSolved(), true);
    assert.deepEqual(state.getLevels(), [target, target, target]);
    assert.equal(state.getMoves(), 5);
  }
});

test('ChemPuzzleState blocks non-adjacent pours and empty/full no-ops, and resets cleanly', () => {
  const def = getChemPuzzle('ep02_josh_synth', 0);
  const state = new ChemPuzzleState(def);

  // Non-adjacent transfers (0 <-> 2) are disallowed
  assert.equal(state.canPour(0, 2), false);
  assert.equal(state.canPour(2, 0), false);
  assert.equal(state.pour(0, 2).moved, 0);
  assert.equal(state.getMoves(), 0);

  // Pouring 0 -> 1 moves 2 ticks: [2,1,6] -> [0,3,6]
  const r1 = state.pour(0, 1);
  assert.equal(r1.moved, 2);
  assert.deepEqual(r1.levels, [0, 3, 6]);
  assert.equal(state.canPour(0, 1), false, 'empty vial 0 cannot pour');

  // Pouring 1 -> 2 tops up vial 2 (cap 8): moves 2 ticks -> [0,1,8]
  const r2 = state.pour(1, 2);
  assert.equal(r2.moved, 2);
  assert.deepEqual(r2.levels, [0, 1, 8]);
  assert.equal(state.canPour(1, 2), false, 'full vial 2 cannot receive');

  // Reset restores initial volumes and move count
  state.reset();
  assert.deepEqual(state.getLevels(), def.initial);
  assert.equal(state.getMoves(), 0);
});

test('getChemPuzzle resolves pool variants deterministically by variantIndex', () => {
  const a = getChemPuzzle('ep02_josh_synth', 0);
  const b = getChemPuzzle('ep02_josh_synth', 1);
  const c = getChemPuzzle('ep02_josh_synth', 2);
  assert.equal(a.id, 'ep02_josh_synth_a');
  assert.equal(b.id, 'ep02_josh_synth_b');
  assert.equal(c.id, 'ep02_josh_synth_c');
  assert.equal(getChemPuzzle('ep02_josh_synth', 3).id, 'ep02_josh_synth_a');
});
