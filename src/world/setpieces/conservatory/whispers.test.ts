import assert from 'node:assert/strict';
import test from 'node:test';
import { WHISPERS, Whispers, type WhisperInput } from './whispers.ts';

// ep03-conservatory-overhaul D10, spec conservatory "Giles whispers hints": the Stalker turning toward the player close
// by, its warning at a noise, and the player on the walkway near it each draw a whisper, never more often than a minimum
// interval.

const STALKER = { x: 0, y: 30.8, z: 0 };
/** The Stalker faces +z (yaw 0); `away` faces -z. */
const base = (over: Partial<WhisperInput> = {}): WhisperInput => ({
  stalker: STALKER,
  stalkerYaw: Math.PI,
  player: { x: 0, y: 30.8, z: 8 },
  playerOnWalkway: false,
  warning: false,
  hunting: false,
  ...over,
});

/** Run `seconds` of frames and collect what fired. */
function run(w: Whispers, seconds: number, input: (t: number) => WhisperInput): string[] {
  const out: string[] = [];
  for (let t = 0; t < seconds; t += 0.1) {
    const r = w.update(0.1, input(t));
    if (r) out.push(r);
  }
  return out;
}

test('the Stalker turning to face the player within 10 m draws one "turn", not one per frame; beyond 10 m nothing', () => {
  const w = new Whispers();
  assert.deepEqual(run(w, 2, () => base()), [], 'facing away: nothing');
  assert.deepEqual(run(w, 3, () => base({ stalkerYaw: 0 })), ['turn'], 'it turns his way: one whisper while it keeps facing him');
  const far = new Whispers();
  assert.deepEqual(run(far, 3, (t) => base({ stalkerYaw: t < 1 ? Math.PI : 0, player: { x: 0, y: 30.8, z: 10.5 } })), []);
});

test('its warning draws "still" once, at once, even inside the gap after another whisper', () => {
  const w = new Whispers();
  w.said();
  assert.deepEqual(run(w, 2.5, () => base({ warning: true, hunting: true })), ['still']);
});

test('the player on the walkway within 12 m of the Stalker draws "walkway", gated by its interval', () => {
  const w = new Whispers();
  const on = (z: number) => () => base({ player: { x: 0, y: 32, z }, playerOnWalkway: true, stalkerYaw: Math.PI });
  assert.deepEqual(run(w, 3, on(13)), [], 'farther than 12 m: nothing');
  assert.deepEqual(run(w, WHISPERS.interval.walkway - 0.5, on(11)), ['walkway'], 'then once inside 12 m, not again within its interval');
  assert.deepEqual(run(w, 1, on(11)), ['walkway'], 'and again after it');
});

test('every whisper keeps the shared gap: rules firing together come out one at a time', () => {
  const w = new Whispers();
  w.said(); // the split line at stealth start
  const fired = run(w, WHISPERS.gap - 0.5, () => base({ stalkerYaw: 0, playerOnWalkway: true, player: { x: 0, y: 32, z: 6 } }));
  assert.deepEqual(fired, [], 'nothing inside the gap after the split');
  const later = run(w, WHISPERS.gap * 2 + 0.5, (t) => base({ stalkerYaw: t < 0.2 ? Math.PI : 0, playerOnWalkway: true, player: { x: 0, y: 32, z: 6 } }));
  assert.ok(later.length >= 1 && later.length <= 3);
});

test('"clear" follows a close call once the Stalker is well off and not hunting', () => {
  const w = new Whispers();
  const fired = run(w, 12, (t) => (t < 3 ? base({ hunting: true, player: { x: 0, y: 30.8, z: 6 } }) : base({ player: { x: 0, y: 30.8, z: 6 + (t - 3) * 3 } })));
  assert.ok(fired.includes('clear'), fired.join());
  assert.equal(fired.filter((r) => r === 'clear').length, 1);
});

// Playtest bug 10: a whisper that waited behind a story line is asked again before it is said.
test('a whisper still holds only while what it warns of is so', () => {
  const base: WhisperInput = { stalker: { x: 0, y: 0, z: 0 }, stalkerYaw: 0, player: { x: 0, y: 0, z: 5 }, playerOnWalkway: false, warning: true, hunting: false };
  assert.equal(Whispers.holds('still', base), true);
  assert.equal(Whispers.holds('still', { ...base, warning: false }), false, 'it has gone back to its loop');
  assert.equal(Whispers.holds('turn', base), true, 'facing him at 5 m');
  assert.equal(Whispers.holds('turn', { ...base, stalkerYaw: Math.PI }), false, 'turned away');
  assert.equal(Whispers.holds('walkway', { ...base, playerOnWalkway: true }), true);
  assert.equal(Whispers.holds('walkway', base), false, 'off the grating');
  assert.equal(Whispers.holds('clear', { ...base, player: { x: 0, y: 0, z: 20 } }), true);
  assert.equal(Whispers.holds('clear', { ...base, player: { x: 0, y: 0, z: 20 }, hunting: true }), false, 'hunting again');
});
