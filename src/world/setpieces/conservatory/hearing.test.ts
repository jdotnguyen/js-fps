import assert from 'node:assert/strict';
import test from 'node:test';
import type { Surface } from '../../../actors/player.ts';
import difficultyJson from '../../../data/difficulty.json' with { type: 'json' };
import { validateDifficultyTable, type DifficultyId } from '../../../data/types/difficulty.ts';
import { validate } from '../../../core/validate.ts';
import { HEARING_RADII, hearingRadius, hearsFootstep, type HearingGait } from './hearing.ts';

// conservatory spec "Footstep loudness depends on the floor surface" and "The Stalker's hearing follows the difficulty".
// Only the orderings are the rule; the radii themselves are tuned in the browser.

const SURFACES = Object.keys(HEARING_RADII) as Surface[];
const GAITS: HearingGait[] = ['crouch', 'walk', 'sprint'];

test('the walkway is louder than the forest soil at every gait', () => {
  for (const walkway of ['grate', 'metal'] as const) {
    for (const gait of GAITS) assert.ok(hearingRadius(walkway, gait) > hearingRadius('soil', gait), `${walkway} ${gait} vs soil`);
  }
});

test('crouching is quieter than walking, and walking than sprinting, on every surface', () => {
  for (const s of SURFACES) {
    assert.ok(hearingRadius(s, 'crouch') < hearingRadius(s, 'walk'), `${s}: crouch < walk`);
    assert.ok(hearingRadius(s, 'walk') < hearingRadius(s, 'sprint'), `${s}: walk < sprint`);
  }
});

test('the same step carries least on Story and farthest on Survival', () => {
  const table = validate(validateDifficultyTable, difficultyJson, 'difficulty.json');
  const scale = (id: DifficultyId): number => table[id].stalkerHearing;
  assert.ok(scale('story') < scale('standard') && scale('standard') < scale('survival'));
  for (const s of SURFACES) {
    for (const g of ['walk', 'sprint'] as const) {
      assert.ok(hearingRadius(s, g, scale('story')) < hearingRadius(s, g, scale('standard')), `${s} ${g}`);
      assert.ok(hearingRadius(s, g, scale('standard')) < hearingRadius(s, g, scale('survival')), `${s} ${g}`);
    }
  }
});

test('a step is heard inside the scaled radius only, and a landing counts as a sprint', () => {
  const stalker = { x: 0, y: 0, z: 0 };
  const walk = { surface: 'grate' as const, x: 6, y: 0, z: 0, sprint: false };
  assert.equal(hearsFootstep(walk, stalker), true);
  assert.equal(hearsFootstep(walk, stalker, 0.5), false, 'covered by a louder noise');
  assert.equal(hearsFootstep({ ...walk, surface: 'soil' }, stalker), false);
  assert.equal(hearsFootstep({ ...walk, surface: 'soil', landing: true }, stalker), true);
});
