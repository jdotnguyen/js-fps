import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

/** Headless canvases: every drawing call is a no-op; the created canvases are kept to check they are freed. */
const canvases: { width: number; height: number }[] = [];
const g = globalThis as Record<string, unknown>;
g.document ??= {
  createElement: () => {
    const canvas = {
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
    };
    canvases.push(canvas);
    return canvas;
  },
};

const { buildExamineObject } = await import('./build.ts');
const { EXAMINE_OBJECTS } = await import('../../data/examine/index.ts');
const { ExamineLogic } = await import('../../game/examine/logic.ts');

/** Take parts whose model stays on the object once taken. */
const KEPT_WHEN_TAKEN = new Set(['padlock3.shackle']);
const TEXTURE_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap'] as const;

for (const [id, def] of Object.entries(EXAMINE_OBJECTS)) {
  test(`${id}: one named node per part, and its notice faces`, () => {
    const model = buildExamineObject(id);
    for (const part of def.parts) {
      const named: THREE.Object3D[] = [];
      model.object.traverse((o) => {
        if (o.name === part.id) named.push(o);
      });
      if (part.kind === 'notice') {
        assert.equal(named.length, 0, `notice "${part.id}" has no mesh`);
        const face = model.notices.find((n) => n.part === part.id);
        assert.ok(face !== undefined, `notice "${part.id}" is exposed`);
        assert.ok(Math.abs(face.normal.length() - 1) < 1e-6);
      } else {
        assert.equal(named.length, 1, `part "${part.id}" has exactly one node`);
        assert.equal(model.parts.get(part.id), named[0]);
        assert.ok(model.meshesOf(part.id).length > 0, `part "${part.id}" has meshes`);
        for (const m of model.meshesOf(part.id)) assert.equal(model.partOf(m), part.id);
      }
    }
    assert.ok(model.group.children.includes(model.light));
    assert.ok(model.triangles() < 15_000, `${id} draws ${model.triangles()} triangles`);
    model.dispose();
  });

  test(`${id}: solving it moves every part and takes the take parts away`, () => {
    const model = buildExamineObject(id);
    const logic = new ExamineLogic(def);
    model.snap(logic);
    const rest = new Map([...model.parts].map(([pid, node]) => [pid, { pos: node.position.clone(), quat: node.quaternion.clone() }]));
    for (const step of logic.solvePath() ?? []) logic.act(step.part, step.dir);
    assert.equal(logic.solved(), !def.keepsake);
    for (let k = 0; k < 120; k++) model.animate(logic, 1 / 60);
    for (const part of def.parts) {
      if (part.kind === 'notice') continue;
      const node = model.parts.get(part.id) as THREE.Object3D;
      const was = rest.get(part.id) as { pos: THREE.Vector3; quat: THREE.Quaternion };
      const moved = node.position.distanceTo(was.pos) > 1e-5 || node.quaternion.angleTo(was.quat) > 1e-4;
      const startState = part.kind === 'twist' ? (part.start ?? 0) : 0;
      if (logic.state(part.id) !== startState) assert.ok(moved, `part "${part.id}" moved`);
      if (part.kind === 'slide') assert.ok(Math.abs(node.position.distanceTo(was.pos) - (part.travel as number)) < 1e-4);
      if (part.kind === 'hinge') assert.ok(Math.abs(THREE.MathUtils.radToDeg(node.quaternion.angleTo(was.quat)) - (part.angle as number)) < 0.1);
    }
    for (const p of def.parts.filter((q) => q.kind === 'take')) {
      const kept = KEPT_WHEN_TAKEN.has(`${id}.${p.id}`);
      assert.equal((model.parts.get(p.id) as THREE.Object3D).visible, kept, `taken "${p.id}" is ${kept ? 'kept' : 'gone'}`);
    }
    model.dispose();
  });

  test(`${id}: dispose frees every geometry, material, texture and canvas`, () => {
    const before = canvases.length;
    const model = buildExamineObject(id);
    const made = canvases.slice(before);
    assert.ok(made.some((c) => c.width > 0 && c.height > 0), 'the model keeps canvases until disposed');
    const disposed = new Set<unknown>();
    const watch = (o: THREE.EventDispatcher<{ dispose: object }>): void => o.addEventListener('dispose', () => disposed.add(o));
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    model.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      geometries.add(o.geometry as THREE.BufferGeometry);
      for (const m of [o.material].flat() as THREE.Material[]) {
        materials.add(m);
        for (const slot of TEXTURE_SLOTS) {
          const t = (m as unknown as Record<string, unknown>)[slot];
          if (t instanceof THREE.Texture) textures.add(t);
        }
      }
    });
    assert.ok(geometries.size > 0 && materials.size > 0 && textures.size > 0);
    for (const o of [...geometries, ...materials, ...textures]) watch(o as never);
    model.dispose();
    for (const o of geometries) assert.ok(disposed.has(o), `geometry ${o.type} freed`);
    for (const o of materials) assert.ok(disposed.has(o), `material ${o.type} freed`);
    for (const o of textures) assert.ok(disposed.has(o), `texture ${o.name || o.uuid} freed`);
    for (const c of made) assert.ok(c.width === 0 && c.height === 0, 'canvas freed');
  });
}
