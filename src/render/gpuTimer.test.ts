import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GpuTimer, type TimerGl } from './gpuTimer.ts';

/** A fake context: each query's result (ns) is ready `delay` polls after it ends. */
function fakeGl(opts: { ext: boolean; ns?: number; delay?: number }): TimerGl & { created: number; deleted: number; disjoint: boolean; open: number } {
  const delay = opts.delay ?? 1;
  let polls = 0;
  const ended = new Map<object, number>();
  let active: object | null = null;
  const gl = {
    created: 0,
    deleted: 0,
    disjoint: false,
    open: 0,
    getExtension: (name: string) => (opts.ext && name === 'EXT_disjoint_timer_query_webgl2' ? {} : null),
    getParameter: (p: number) => {
      if (p === 0x8fbb) {
        polls++;
        return gl.disjoint;
      }
      return 0;
    },
    createQuery: () => {
      gl.created++;
      return {} as WebGLQuery;
    },
    deleteQuery: () => {
      gl.deleted++;
    },
    beginQuery: (_t: number, q: WebGLQuery) => {
      assert.equal(active, null, 'queries never nest');
      active = q;
      gl.open++;
    },
    endQuery: () => {
      ended.set(active!, polls);
      active = null;
      gl.open--;
    },
    getQueryParameter: (q: WebGLQuery, p: number) => {
      if (p === 0x8867) return polls - (ended.get(q) ?? Infinity) >= delay;
      return opts.ns ?? 2e6;
    },
  };
  return gl;
}

test('without the extension the timer is unavailable and every call is a no-op', () => {
  const gl = fakeGl({ ext: false });
  const t = new GpuTimer(gl);
  assert.equal(t.available, false);
  t.begin('fog');
  t.end();
  t.poll();
  assert.equal(t.read().size, 0);
  assert.equal(gl.created, 0);
});

test('sections are read back after their results arrive, and queries are reused', () => {
  const gl = fakeGl({ ext: true, ns: 3e6, delay: 2 });
  const t = new GpuTimer(gl);
  assert.equal(t.available, true);
  for (let frame = 0; frame < 20; frame++) {
    t.begin('ao');
    t.begin('fog'); // ends 'ao' first: sections never nest
    t.end();
    t.poll();
  }
  assert.ok(Math.abs(t.read().get('ao')! - 3) < 1e-9);
  assert.ok(Math.abs(t.read().get('fog')! - 3) < 1e-9);
  assert.ok(gl.created <= 8, `pool reuses queries (created ${gl.created})`);
  t.dispose();
  assert.equal(gl.deleted, gl.created, 'dispose frees every query');
});

test('a disjoint frame drops its results', () => {
  const gl = fakeGl({ ext: true, ns: 5e6, delay: 1 });
  const t = new GpuTimer(gl);
  gl.disjoint = true;
  t.begin('bloom');
  t.end();
  t.poll();
  t.poll();
  assert.equal(t.read().has('bloom'), false);
});
