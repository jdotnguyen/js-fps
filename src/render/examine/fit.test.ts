import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// openspec examine-objects task 5.1 (D1): the held view fits a radius that keeps the whole object in frame in every
// state, not only at rest (the release capsule's handle slides 6 cm out of its foot).

const g = globalThis as Record<string, unknown>;
g.document ??= {
  createElement: () => ({
    width: 0,
    height: 0,
    getContext: () =>
      new Proxy(
        {},
        {
          get: (_t, k) =>
            k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern'
              ? () => ({ addColorStop() {}, setTransform() {} })
              : k === 'getImageData'
                ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(4 * w * h) })
                : k === 'measureText'
                  ? () => ({ width: 10 })
                  : () => undefined,
          set: () => true,
        },
      ),
  }),
};

const { buildExamineObject } = await import('./build.ts');
const { examineFit } = await import('./fit.ts');
const { EXAMINE_OBJECTS } = await import('../../data/examine/index.ts');
const { ExamineLogic } = await import('../../game/examine/logic.ts');

/** The farthest shown vertex from the object's centre. */
function reach(object: THREE.Object3D): number {
  object.updateWorldMatrix(true, true);
  const inv = object.matrixWorld.clone().invert();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  let r = 0;
  object.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (let p: THREE.Object3D | null = o; p !== null && p !== object; p = p.parent) if (!p.visible) return;
    const pos = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) r = Math.max(r, v.fromBufferAttribute(pos, i).applyMatrix4(m).length());
  });
  return r;
}

for (const id of Object.keys(EXAMINE_OBJECTS)) {
  test(`${id}: the fit's reach holds every state on the way to solving it`, () => {
    const model = buildExamineObject(id);
    const { rest: restFit, reach: fit } = examineFit(model);
    const logic = new ExamineLogic(EXAMINE_OBJECTS[id]!);
    model.snap(logic);
    const rest = reach(model.object);
    assert.ok(Math.abs(restFit - rest) < 1e-6, `the rest reach ${restFit} is the rest pose's ${rest}`);
    assert.ok(fit >= rest - 1e-6, `the reach ${fit} covers the rest pose ${rest}`);
    let steps = 0;
    for (let next = logic.nextAction(); next !== null && steps < 60; next = logic.nextAction(), steps++) {
      logic.act(next.part, next.dir);
      model.snap(logic);
      // A taken part lifts its full travel before it hides: check it at the top of its lift too.
      for (const [part, node] of model.parts) if (logic.state(part) === 1) node.visible = true;
      const r = reach(model.object);
      assert.ok(r <= fit + 1e-6, `after ${next.part}: reach ${r.toFixed(4)} m is inside the fit ${fit.toFixed(4)} m`);
    }
    assert.ok(logic.solved());
    model.dispose();
  });
}
