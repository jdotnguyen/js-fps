import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareBodyModel, prepareBodyModelSteps, type PreparedBodyModel } from './bodyModel.ts';
import { loadWithoutTextures } from './castModelTestKit.ts';

/**
 * A streamed model is prepared in steps during play (openspec stream-cast-body-models task 2.4): however it is sliced, the
 * result is the one-step result. A clock that moves on every read makes the slicing as fine as it gets.
 */

function same(a: PreparedBodyModel, b: PreparedBodyModel): void {
  assert.equal(a.parts.length, b.parts.length);
  a.parts.forEach((p, i) => {
    const q = b.parts[i]!;
    assert.equal(`${p.joint}|${p.surface}`, `${q.joint}|${q.surface}`);
    for (const name of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) assert.deepEqual(p.geometry.getAttribute(name).array, q.geometry.getAttribute(name).array, `${p.joint} ${name}`);
    assert.deepEqual(p.geometry.getIndex()!.array, q.geometry.getIndex()!.array);
  });
  const rest = (m: PreparedBodyModel) => JSON.stringify({ ...m, parts: undefined, surfaces: Object.keys(m.surfaces) });
  assert.equal(rest(a), rest(b));
}

for (const [label, path, detailHands] of [
  ['office3 (detail hands)', 'crew/office_3.glb', true],
  ['mechanic (auto-skinned hands)', 'squad/mechanic.glb', true],
] as const) {
  test(`stepped prepare: ${label} comes out the same in many steps as in one`, async () => {
    const url = new URL(`../../public/assets/models/${path}`, import.meta.url);
    const whole = prepareBodyModel(await loadWithoutTextures(url), { detailHands });
    let t = 0;
    const steps = prepareBodyModelSteps(await loadWithoutTextures(url), { detailHands }, { sliceMs: 1, now: () => t++ });
    let n = 0;
    let r = steps.next();
    while (!r.done) {
      n++;
      r = steps.next();
    }
    assert.ok(n > 20, `it handed back (${n} times)`);
    same(r.value, whole);
  });
}

test('stepped prepare: with no slice it is one step', async () => {
  const scene = await loadWithoutTextures(new URL('../../public/assets/models/crew/office_3.glb', import.meta.url));
  const r = prepareBodyModelSteps(scene, { detailHands: true }).next();
  assert.equal(r.done, true);
});
