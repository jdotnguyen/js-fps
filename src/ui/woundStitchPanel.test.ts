import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STITCH_COUNT } from '../game/woundStitch.ts';
import { nextDevice, stitchPanel, type PanelState, type StitchDevice } from './woundStitchPanel.ts';

const base: PanelState = { step: 'stitch', phase: 'pull', stitches: 2, breathingOut: false, breath: 0.6, started: true, flinched: false, reducedGore: false };

test('a stitch waiting to be pulled shows its count and the breath bar on Wait, then Pull now', () => {
  const waiting = stitchPanel(base, 'mouse');
  assert.equal(waiting.title, `Stitch 3 of ${STITCH_COUNT}`);
  assert.equal(waiting.breath?.label, 'Wait');
  assert.equal(waiting.breath?.out, false);
  const now = stitchPanel({ ...base, breathingOut: true }, 'mouse');
  assert.equal(now.title, waiting.title);
  assert.equal(now.breath?.label, 'Pull now');
  assert.equal(now.breath?.out, true);
});

test('the breath bar shows only while a stitch waits to be pulled', () => {
  for (const phase of ['in', 'out'] as const) assert.equal(stitchPanel({ ...base, phase }, 'mouse').breath, null);
  for (const step of ['wipe', 'pinch', 'tie', 'done'] as const) assert.equal(stitchPanel({ ...base, step }, 'mouse').breath, null);
});

test('the count never reads past the last stitch', () => {
  assert.equal(stitchPanel({ ...base, stitches: STITCH_COUNT, phase: 'in' }, 'mouse').title, `Stitch ${STITCH_COUNT} of ${STITCH_COUNT}`);
  assert.equal(stitchPanel({ ...base, phase: 'in', stitches: 0 }, 'mouse').title, `Stitch 1 of ${STITCH_COUNT}`);
});

test('after a flinch it says why and to place the stitch again, until it is placed', () => {
  const view = stitchPanel({ ...base, phase: 'in', flinched: true }, 'mouse');
  assert.match(view.text, /flinched/);
  assert.match(view.text, /breathed in/);
  assert.match(view.text, /again/);
  assert.doesNotMatch(stitchPanel({ ...base, phase: 'in', flinched: false }, 'mouse').text, /flinched/);
});

test('the start says how the hand moves, worded for the input in use', () => {
  const start: PanelState = { ...base, step: 'wipe', phase: 'in', stitches: 0, started: false };
  assert.match(stitchPanel(start, 'mouse').text, /Move the mouse to the circle/);
  assert.match(stitchPanel(start, 'keyboard').text, /W, A, S, D/);
  const pad = stitchPanel(start, 'controller').text;
  assert.match(pad, /left stick/);
  assert.match(pad, /RT/);
  assert.doesNotMatch(pad, /mouse|Click/i);
});

test('the mouse is worded as a mouse, never as a key called Click', () => {
  const states: PanelState[] = [
    { ...base, step: 'wipe', started: false },
    { ...base, step: 'wipe', started: true },
    { ...base, step: 'pinch' },
    { ...base, step: 'tie' },
    { ...base, phase: 'in', stitches: 0 },
    { ...base, phase: 'in' },
    { ...base, phase: 'out' },
    { ...base, phase: 'in', flinched: true },
    base,
    { ...base, breathingOut: true },
  ];
  for (const s of states) assert.doesNotMatch(stitchPanel(s, 'mouse').text, /(?:hold|holding|press) click/i);
  assert.equal(stitchPanel({ ...base, breathingOut: true }, 'mouse').text, 'Hold the mouse button to pull the thread tight.');
  assert.match(stitchPanel({ ...base, phase: 'in', flinched: true }, 'mouse').text, /Place the stitch again: click the circle\./);
  assert.match(stitchPanel({ ...base, step: 'wipe', started: true }, 'mouse').text, /Keep holding the mouse button/);
});

test('the keys and the controller are named as the rest of the game names them', () => {
  assert.equal(stitchPanel({ ...base, breathingOut: true }, 'keyboard').text, 'Hold E to pull the thread tight.');
  assert.equal(stitchPanel({ ...base, breathingOut: true }, 'controller').text, 'Hold RT to pull the thread tight.');
  assert.match(stitchPanel({ ...base, phase: 'in', flinched: true }, 'keyboard').text, /Place the stitch again: press E on the circle\./);
  assert.match(stitchPanel({ ...base, phase: 'in', flinched: true }, 'controller').text, /Place the stitch again: press RT on the circle\./);
});

test('the pull words fit one line either side of her breath, so the panel does not change height as she breathes', () => {
  for (const device of ['mouse', 'keyboard', 'controller'] as const) {
    for (const breathingOut of [false, true]) assert.ok(stitchPanel({ ...base, breathingOut }, device).text.length <= 56, `${device} ${breathingOut}`);
  }
});

test('no device is named in another one\'s words', () => {
  const devices: StitchDevice[] = ['mouse', 'keyboard', 'controller'];
  const states: PanelState[] = [
    { ...base, step: 'wipe', started: false },
    { ...base, step: 'wipe', started: true },
    { ...base, step: 'pinch' },
    { ...base, step: 'tie' },
    { ...base, phase: 'in', stitches: 0 },
    { ...base, phase: 'in' },
    { ...base, phase: 'out' },
    { ...base, phase: 'in', flinched: true },
    base,
    { ...base, breathingOut: true },
  ];
  for (const s of states) {
    assert.doesNotMatch(stitchPanel(s, 'controller').text, /mouse|Click|\bE\b/);
    assert.doesNotMatch(stitchPanel(s, 'keyboard').text, /mouse|Click|RT|stick/);
    assert.doesNotMatch(stitchPanel(s, 'mouse').text, /\bE\b|RT|stick|W, A/);
    for (const d of devices) assert.ok(stitchPanel(s, d).text.length > 10);
  }
});

test('reduced gore never speaks of blood', () => {
  for (const step of ['wipe', 'pinch'] as const) {
    const view = stitchPanel({ ...base, step, started: false, reducedGore: true }, 'mouse');
    assert.doesNotMatch(`${view.title} ${view.text}`, /blood|bleed/i);
  }
});

test('the device follows the last hand used, and the controller wins', () => {
  assert.equal(nextDevice('mouse', false, { mouse: false, keys: true }), 'keyboard');
  assert.equal(nextDevice('keyboard', false, { mouse: true, keys: false }), 'mouse');
  assert.equal(nextDevice('keyboard', false, { mouse: false, keys: false }), 'keyboard');
  assert.equal(nextDevice('mouse', true, { mouse: true, keys: true }), 'controller');
  assert.equal(nextDevice('controller', false, { mouse: false, keys: false }), 'mouse');
});
