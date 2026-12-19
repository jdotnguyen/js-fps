import assert from 'node:assert/strict';
import test from 'node:test';
import { commitTransfer, powerState, switchCircuit } from './upperPower.ts';
import { objectivePosition, seedVisit, type Flags } from './upperDeck.ts';

const live = { ud_lock: true, ud_motor: true, ud_card: true };

test('all gallery switch positions survive save, are reversible and respect available supply', () => {
  const circuits = ['ud_reserve', 'ud_sump', 'ud_transfer', 'ud_lights'] as const;
  for (let mask = 0; mask < 32; mask++) {
    const f: Flags = { ...live, ud_override: !!(mask & 16) };
    for (const [i, id] of circuits.entries()) if (mask & (1 << i)) assert.ok(switchCircuit(f, id));
    const state = powerState(f);
    const ready = !!(mask & 1) && !!(mask & 4) && (!(mask & 2) || !!(mask & 8) || !!(mask & 16));
    assert.equal(state.ready, ready, 'mask ' + mask);
    for (const id of circuits) {
      const save = { ...f };
      assert.ok(switchCircuit(save, id));
      assert.notDeepEqual(powerState(save), state);
      assert.ok(switchCircuit(save, id));
      assert.deepEqual(powerState(save), state);
    }
    assert.equal(commitTransfer(f), ready);
    assert.equal(commitTransfer(f), false);
    if (ready) assert.equal(switchCircuit(f, 'ud_transfer'), false);
  }
});

test('even a balanced board needs the drive, lock and full-access card', () => {
  for (const id of Object.keys(live)) {
    assert.ok(!commitTransfer({ ...live, ud_transfer: true, ud_reserve: true, [id]: false }));
  }
});

test('a live marker follows the reversible gallery task and falls back to the desk when ready', () => {
  const f: Flags = {};
  seedVisit('ud_lock', f);
  const marker = () => objectivePosition('obj_ud_power', { ...f });
  const north = marker();
  assert.ok(north);
  switchCircuit(f, 'ud_reserve');
  const south = marker();
  assert.ok(south);
  assert.notDeepEqual(north, south);
  switchCircuit(f, 'ud_transfer');
  assert.deepEqual(marker(), south);
  switchCircuit(f, 'ud_lights');
  assert.equal(marker(), null);
  switchCircuit(f, 'ud_reserve');
  assert.deepEqual(marker(), north);
  switchCircuit(f, 'ud_lights');
  switchCircuit(f, 'ud_reserve');
  assert.deepEqual(marker(), north, 'an overload in the north office can be resolved there');
  switchCircuit(f, 'ud_sump');
  assert.equal(marker(), null);
});
