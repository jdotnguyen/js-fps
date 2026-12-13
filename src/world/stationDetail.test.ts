import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../core/rng.ts';
import { detailStream, FixtureSources } from './stationDetail.ts';

test('shared detail is independent of visit order and leaves legacy forks intact', () => {
  const a = new Rng(1), b = new Rng(2), legacy = new Rng(1);
  b.next();
  assert.equal(detailStream(a, 'one', 'hall:desk').next(), detailStream(b, 'two', 'hall:desk').next());
  legacy.fork('one');
  assert.equal(detailStream(a, 'legacy').next(), legacy.fork('legacy').next());
});

test('mounts follow their own source after reordering and reject invalid claims', () => {
  const mount = { source: 'car', emitter: 0, kind: 'ceiling' } as const;
  for (const position of [0, 2]) {
    const sources = new FixtureSources();
    const slots = [{ kind: 'ceiling' }, { kind: 'wall' }, { kind: 'ceiling' }];
    sources.add('car', position, position + 1);
    assert.equal(sources.resolve(mount, slots, new Set()), position);
    assert.throws(() => sources.resolve(mount, slots, new Set([position])));
    assert.throws(() => sources.resolve({ ...mount, emitter: 1 }, slots, new Set()));
    assert.throws(() => sources.resolve({ ...mount, kind: 'wall' }, slots, new Set()));
    assert.throws(() => sources.resolve({ ...mount, source: 'platform' }, slots, new Set()));
  }
});
