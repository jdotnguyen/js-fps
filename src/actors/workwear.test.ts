import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ctx } from '../ai/enemyTestKit.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { prepareBodyModel } from './bodyModel.ts';
import { prepareOptionsFor, validateBodyModelTable } from './bodyModelLibrary.ts';
import { castSpec } from './castLooks.ts';
import { loadWithoutTextures, makeLib } from './castModelTestKit.ts';
import { Humanoid } from './humanoid.ts';

const models = validateBodyModelTable(bodyModelsJson, 'body models');
for (const name of ['mina', 'elias']) {
  test(`${name}'s sculpt keeps valid skinning and leaves the source model untouched`, async () => {
    const spec = castSpec(name, name);
    const id = spec.model!;
    const def = models[id]!;
    const model = prepareBodyModel(await loadWithoutTextures(new URL(`../../public/${def.url}`, import.meta.url)), prepareOptionsFor(def));
    const source = () => model.parts.map(({ geometry }) => [
      geometry.index?.array, ...Object.values(geometry.attributes).map(a => a.array),
    ]);
    const pristine = structuredClone(source());
    const actor = new Humanoid({ ...spec, role: 'npc' }, { ...ctx(), bodyModels: makeLib({ [id]: model }) });
    try {
      actor.update(0);
      const shapes = new Map<string, (() => number)[]>();
      actor.group.traverse(mesh => {
        if (!(mesh instanceof THREE.SkinnedMesh)) return;
        const g: THREE.BufferGeometry = mesh.geometry;
        const pos = g.getAttribute('position'), joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
        for (const attr of Object.values(g.attributes)) {
          assert.equal(attr.count, pos.count, mesh.name);
          assert.ok(attr.array.every(Number.isFinite), mesh.name);
        }
        const targets = g.morphAttributes.position ?? [];
        if (targets.length) {
          assert.equal(g.morphTargetsRelative, true);
          assert.equal(g.morphAttributes.normal?.length, targets.length);
          for (const attr of [...targets, ...g.morphAttributes.normal!]) {
            assert.equal(attr.count, pos.count);
            assert.ok(attr.array.every(Number.isFinite));
          }
          targets.forEach((attr, i) => {
            if (attr.name === 'brace') {
              // Mina's hands share a material with the face and clothing.
              const affected = new Set<string>();
              for (let v = 0; v < pos.count; v++) {
                if (!attr.getX(v) && !attr.getY(v) && !attr.getZ(v)) continue;
                affected.add(mesh.skeleton.bones[joints.getX(v)]!.name);
              }
              assert.deepEqual(affected, new Set(['hand_L', 'hand_R', 'foreArm_L']));
            }
            if (attr.name === 'sit' || attr.name.startsWith('sleeve_')) {
              // The trench uses one material for cloth and skin. Do not
              // let a change to the atlas or joint masks deform the head.
              assert.ok(attr.array.some(v => v !== 0), attr.name);
              for (let v = 0; v < pos.count; v++) {
                if (!attr.getX(v) && !attr.getY(v) && !attr.getZ(v)) continue;
                for (let k = 0; k < 4; k++) {
                  if (weights.getComponent(v, k) === 0) continue;
                  const joint = mesh.skeleton.bones[joints.getComponent(v, k)]!.name;
                  assert.doesNotMatch(joint, /^(head|jaw|neck)$/);
                }
              }
            }
            const read = shapes.get(attr.name) ?? [];
            read.push(() => mesh.morphTargetInfluences![i]!);
            shapes.set(attr.name, read);
          });
        }
        assert.ok(g.index?.array.every((i: number) => i < pos.count), mesh.name);
        for (let i = 0; i < pos.count; i++) {
          let total = 0;
          for (let k = 0; k < 4; k++) {
            const w = weights.getComponent(i, k);
            if (w) assert.ok(mesh.skeleton.bones[joints.getComponent(i, k)], mesh.name);
            total += w;
          }
          assert.ok(Math.abs(total - 1) < 1e-5, mesh.name);
        }
      });
      // The two scans group face, inner mouth and clothing differently.
      // All mouth surfaces must follow the same live jaw and release together.
      const mouths = shapes.get('articulate')!;
      assert.ok(mouths?.length && shapes.has('sit') && shapes.has('blink'));
      assert.ok(shapes.has('sleeve_L') && shapes.has('sleeve_R'));
      actor.speak('You can open the door.', 'neutral', 1.5);
      let moved = false;
      for (let frame = 0; frame < 90; frame++) {
        actor.update(1 / 30);
        const jaw = mouths[0]!();
        moved ||= jaw > 0;
        for (const read of mouths) assert.equal(read(), jaw);
        for (const reads of shapes.values()) {
          for (const read of reads) assert.ok(read() >= 0 && read() <= 1);
        }
      }
      assert.ok(moved);
      assert.ok(mouths[0]!() < 0.01);
      if (name === 'mina') {
        const brace = shapes.get('brace')![0]!;
        const settle = (pose: string) => {
          actor.setPose(pose, 0.2);
          for (let i = 0; i < 30; i++) actor.update(1 / 30);
        };
        settle('sit_mina_hurt');
        assert.ok(brace() > 0.99);
        settle('mina_hand_glass');
        assert.ok(brace() < 0.01);
        actor.setBandage(true);
        assert.ok(actor.group.getObjectByName(actor.group.name + ':bandage'));
        settle('sit_mina_still');
        assert.ok(brace() > 0.99);
        settle('sit_mina_write');
        assert.ok(brace() < 0.01);
        actor.setBandage(false);
      } else {
        assert.ok(!shapes.has('brace'));
      }
    } finally {
      actor.dispose();
    }
    assert.deepEqual(source(), pristine);
  });
}
