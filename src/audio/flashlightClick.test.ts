import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playFlashlightClick } from './flashlightClick.ts';

function fake(loaded: boolean): { played: string[]; engine: Parameters<typeof playFlashlightClick>[0] } {
  const played: string[] = [];
  const engine = { hasSound: () => loaded, play: (name: string) => (played.push(name), undefined as never) };
  return { played, engine: engine as never };
}

test('the sampled on and off clicks play once decoded, the synthesized click until then', () => {
  const a = fake(true);
  playFlashlightClick(a.engine, true);
  playFlashlightClick(a.engine, false);
  assert.deepEqual(a.played, ['flashlightOn', 'flashlightOff']);
  const b = fake(false);
  playFlashlightClick(b.engine, true);
  assert.deepEqual(b.played, ['click']);
});
