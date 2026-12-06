import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLEAR_HEADROOM,
  DECK_COUNT,
  HALF_DECK_HEIGHT,
  STEP_RISE,
  STEPS_PER_FLIGHT,
  buildStairwellTower,
} from './stairwellTower.ts';

test('stairwell tower keeps player step-height and headroom clearance bounds', () => {
  assert.ok(STEP_RISE > 0 && STEP_RISE <= 0.35, `step rise ${STEP_RISE} m exceeds player stepHeight (0.35 m)`);
  assert.ok(CLEAR_HEADROOM >= 2.0, `clear headroom ${CLEAR_HEADROOM} m must clear player height`);
  assert.equal(STEPS_PER_FLIGHT * STEP_RISE, HALF_DECK_HEIGHT, 'steps must meet mid-landing with no vertical gap');
});

test('stairwell tower isolates per-deck power circuits and disposes cleanly', () => {
  const tower = buildStairwellTower({ shadowDecks: [1] });
  try {
    assert.equal(tower.decks.length, DECK_COUNT);
    assert.equal(tower.appliances.length, DECK_COUNT);

    // Cutting Deck 1 must drop Deck 1 lights & emissives to zero without cutting upper decks.
    tower.setDeckPower(1, 0);
    assert.equal(tower.getDeckPower(1), 0);
    assert.equal(tower.getDeckPower(2), 1);
    assert.ok(tower.decks[0]!.lights.every((l) => l.intensity === 0));
    assert.ok(tower.decks[0]!.emissiveMaterials.every((m) => m.emissiveIntensity === 0));
    assert.ok(tower.decks[1]!.lights.every((l) => l.intensity > 0));

    // Restoring Deck 1 returns lights to base intensity.
    tower.setDeckPower(1, 1);
    assert.ok(tower.decks[0]!.lights.every((l, i) => l.intensity === tower.decks[0]!.baseIntensities[i]));
  } finally {
    tower.dispose();
  }
  assert.equal(tower.root.children.length, 0);
});
