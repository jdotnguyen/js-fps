import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawSpecimenTelemetry, resetSpecimenScreenStates, setSpecimenScreenState, specimenScreenState, SPECIMENS } from './specimenScreen.ts';

// research-wing spec "The readings go wrong at the vaults" (openspec ep02-wing-pacing D5): the telemetry screen's fault
// state draws the trace flat and the readout red with a lost-signal warning.

/** A canvas context that records the colours and texts it was given and the heights of the trace's points. */
function recorder() {
  const log = { fills: [] as string[], strokes: [] as string[], texts: [] as string[], traceY: [] as number[] };
  let tracing = false;
  const target: Record<string, unknown> = {
    fillText: (s: string) => void log.texts.push(s),
    beginPath: () => (tracing = false),
    moveTo: (_x: number, y: number) => {
      tracing = true;
      log.traceY.push(y);
    },
    lineTo: (_x: number, y: number) => {
      if (tracing) log.traceY.push(y);
    },
    createLinearGradient: () => ({ addColorStop: () => {} }),
    measureText: () => ({ width: 10 }),
  };
  const ctx = new Proxy(target, {
    get: (t, k: string) => t[k] ?? (() => {}),
    set: (_t, k: string, v: unknown) => {
      if (k === 'fillStyle') log.fills.push(String(v));
      if (k === 'strokeStyle') log.strokes.push(String(v));
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, log };
}

const jugg = SPECIMENS['juggernaut']!;

test('a normal telemetry page has a live trace and green readout', () => {
  const { ctx, log } = recorder();
  drawSpecimenTelemetry(ctx, 3.3, 1024, 576, jugg);
  assert.ok(new Set(log.traceY).size > 5, 'the trace moves');
  assert.ok(log.fills.includes('#7dffb0'));
  assert.ok(!log.fills.includes('#ff5a4a'));
  assert.ok(!log.texts.includes('SIGNAL LOST'));
});

test('the fault state draws the trace flat, the page red and "SIGNAL LOST" blinking', () => {
  const { ctx, log } = recorder();
  drawSpecimenTelemetry(ctx, 0, 1024, 576, jugg, true);
  // The trace is a single height (the ECG box's centre line).
  const trace = log.traceY.slice(-(1024 - 430 - 28) / 2 - 1);
  assert.equal(new Set(trace).size, 1, 'flat');
  assert.ok(log.fills.includes('#ff5a4a'));
  assert.ok(!log.fills.includes('#7dffb0'), 'nothing is left green');
  assert.ok(log.strokes.includes('#ff5a4a'), 'red frame and trace');
  assert.ok(log.texts.includes('SIGNAL LOST'));
  // Blinking: absent on the other half of the cycle.
  const off = recorder();
  drawSpecimenTelemetry(off.ctx, 0.6, 1024, 576, jugg, true);
  assert.ok(!off.log.texts.includes('SIGNAL LOST'));
});

test('screen states are set by id and cleared by "normal" or a reset', () => {
  assert.equal(specimenScreenState('w2_jugg_tele'), 'normal');
  setSpecimenScreenState('w2_jugg_tele', 'fault');
  assert.equal(specimenScreenState('w2_jugg_tele'), 'fault');
  assert.equal(specimenScreenState('other'), 'normal');
  setSpecimenScreenState('w2_jugg_tele', 'normal');
  assert.equal(specimenScreenState('w2_jugg_tele'), 'normal');
  setSpecimenScreenState('w2_jugg_tele', 'fault');
  resetSpecimenScreenStates();
  assert.equal(specimenScreenState('w2_jugg_tele'), 'normal');
});
