import assert from 'node:assert/strict';
import test from 'node:test';
import { getSignalLock, SignalLockState } from './signalLock.ts';

test('tuning within tolerance locks the carrier and leaving tolerance drops lock', () => {
  const def = getSignalLock('relay_tokyo_hold');
  const state = new SignalLockState(def);

  assert.equal(state.locked, false, 'starts unlocked');
  assert.equal(state.flushNextPacket(), false, 'rejects flush while unlocked');
  assert.equal(state.flushedPackets, 0);

  // Only frequency inside tolerance is not enough
  state.setFrequency(def.targetFreq);
  assert.equal(state.locked, false);
  assert.equal(state.flushNextPacket(), false);

  // Bringing phase into tolerance engages carrier lock
  state.setPhase(def.targetPhase - def.tolerance);
  assert.equal(state.locked, true);
  assert.ok(state.alignment >= 90);

  // Stepping just outside tolerance drops lock cleanly
  state.setPhase(def.targetPhase - def.tolerance - 1);
  assert.equal(state.locked, false);
  assert.equal(state.flushNextPacket(), false);
});

test('locked carrier severs hold and flushes all 7 queued distress packets sequentially', () => {
  const def = getSignalLock('relay_tokyo_hold');
  const state = new SignalLockState(def);
  state.setFrequency(def.targetFreq + 2);
  state.setPhase(def.targetPhase - 2);
  assert.equal(state.locked, true);

  for (let i = 1; i <= def.packets; i++) {
    assert.equal(state.flushNextPacket(), true, `packet ${i} transmits`);
    assert.equal(state.flushedPackets, i);
    assert.equal(state.severed, true);
    assert.equal(state.complete, i === def.packets);
  }
  assert.equal(state.flushedPackets, 7);
  assert.equal(state.flushNextPacket(), false, 'extra flush rejected after 7/7');
  assert.equal(state.setFrequency(10), false, 'tuning locks once hold is severed');
});
