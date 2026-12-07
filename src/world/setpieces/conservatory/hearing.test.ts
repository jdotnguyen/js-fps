import assert from 'node:assert/strict';
import test from 'node:test';
import type { Surface } from '../../../actors/player.ts';
import { HEARING_RADII, hearingRadius, hearsFootstep, type HearingGait } from './hearing.ts';

// conservatory spec "Footstep loudness depends on the floor surface" and "Sprinting beside it in the mist is still heard".
// Only the orderings are the rule; the radii themselves are tuned in the browser (ep03-conservatory-overhaul D6).

const SURFACES = Object.keys(HEARING_RADII) as Surface[];
const GAITS: HearingGait[] = ['crouch', 'walk', 'sprint'];

test('the walkway is louder than the forest soil at every gait', () => {
  for (const walkway of ['grate', 'metal'] as const) {
    for (const gait of GAITS) {
      assert.ok(hearingRadius(walkway, gait, false) > hearingRadius('soil', gait, false), `${walkway} ${gait} vs soil`);
    }
  }
});

test('crouching is quieter than walking, and walking than sprinting, on every surface', () => {
  for (const s of SURFACES) {
    assert.ok(hearingRadius(s, 'crouch', false) < hearingRadius(s, 'walk', false), `${s}: crouch < walk`);
    assert.ok(hearingRadius(s, 'walk', false) < hearingRadius(s, 'sprint', false), `${s}: walk < sprint`);
  }
});

test('the mist masks walking and crouching, but a sprint within 2 m is still heard', () => {
  const at = (surface: Surface, dist: number, gait: HearingGait) => ({
    surface,
    x: dist,
    y: 0,
    z: 0,
    sprint: gait === 'sprint',
    ...(gait === 'crouch' ? { crouch: true } : {}),
  });
  const stalker = { x: 0, y: 0, z: 0 };
  for (const s of SURFACES) {
    assert.equal(hearsFootstep(at(s, 1.9, 'sprint'), stalker, true), true, `${s}: sprint at 1.9 m in mist`);
    assert.equal(hearsFootstep(at(s, 1, 'walk'), stalker, true), false, `${s}: walk in mist`);
    assert.equal(hearsFootstep(at(s, 0.5, 'crouch'), stalker, true), false, `${s}: crouch in mist`);
    // Out of the mist the same close sprint is heard too, and the mist never makes a step louder.
    for (const g of GAITS) assert.ok(hearingRadius(s, g, true) <= hearingRadius(s, g, false), `${s} ${g}`);
  }
  assert.equal(hearsFootstep(at('grate', 6, 'sprint'), stalker, true), false, 'a far sprint is masked');
  assert.equal(hearsFootstep({ ...at('soil', 1.5, 'walk'), landing: true }, stalker, true), true, 'a landing counts as a sprint');
});
