import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';

// body-model-streaming "A holding door says it is authenticating" (openspec stream-cast-body-models D6).

// Headless canvas that records the text drawn and the colours it is drawn in.
const drawn: Array<{ text: string; color: string }> = [];
const noop = (): void => undefined;
const ctx = new Proxy({ fillStyle: '' } as Record<string | symbol, unknown>, {
  get: (t, k) => {
    if (k === 'fillText') return (text: string) => drawn.push({ text, color: String(t['fillStyle']) });
    if (k === 'measureText') return () => ({ width: 10 });
    return k in t ? t[k] : noop;
  },
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document = { createElement: () => ({ width: 160, height: 200, getContext: () => ctx, style: {} }) };

const { buildDoor, DOOR_COLORS, DOOR_HOLD_TEXT } = await import('./doors.ts');

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

test('a holding door reads AUTHENTICATING… in amber, and its usual state again once the hold lifts', () => {
  let holding = false;
  const door = buildDoor('pressure_slide', 3.2, () => 'closed', new Rng(1), mats, undefined, { holding: () => holding });
  const texts = (): string[] => drawn.map((d) => d.text);
  assert.ok(texts().includes('CLOSED'), 'the first draw shows the state');
  drawn.length = 0;
  holding = true;
  door.tick(1);
  const hold = drawn.find((d) => d.text === DOOR_HOLD_TEXT);
  assert.ok(hold, 'the hold redrew the screen');
  assert.equal(hold.color, DOOR_COLORS.jammed, 'in amber');
  assert.ok(!texts().includes('CLOSED'), 'in place of the state name');
  drawn.length = 0;
  holding = false;
  door.tick(2);
  assert.ok(texts().includes('CLOSED'), 'the usual state is back');
  assert.ok(!texts().includes(DOOR_HOLD_TEXT));
});
