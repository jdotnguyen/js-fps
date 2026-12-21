import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SkinnedMesh, Vector3 } from 'three';
import { ctx } from '../ai/enemyTestKit.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { prepareBodyModel } from './bodyModel.ts';
import { prepareOptionsFor, validateBodyModelTable } from './bodyModelLibrary.ts';
import { loadWithoutTextures, makeLib } from './castModelTestKit.ts';
import { MUG_RIM, TOAST_BITE, TOAST_EDGE } from './heldProps.ts';
import { Humanoid } from './humanoid.ts';
import { BoxColliders, type Aabb } from './motor.ts';
import type { Side } from './skeleton.ts';

const models = validateBodyModelTable(bodyModelsJson, 'body models');

async function seated(model: string, pose: string, boxes: Aabb[], height = 1.78): Promise<Humanoid> {
  const def = models[model]!;
  const glb = await loadWithoutTextures(new URL(`../../public/${def.url}`, import.meta.url));
  const bodyModels = makeLib({ [model]: prepareBodyModel(glb, prepareOptionsFor(def)) });
  return new Humanoid({ seed: 'seated', model, pose, height, outfit: 'crew', role: 'npc' },
    { ...ctx(), bodyModels, colliders: new BoxColliders(boxes) });
}

/** Check the deformed skin, since a wrist on target can still leave the whole hand in mid-air. */
function lowestHand(h: Humanoid, side: Side, height: (point: Vector3) => number): number {
  h.group.updateMatrixWorld(true);
  let min = Infinity;
  const point = new Vector3();
  h.group.traverse(mesh => {
    if (!(mesh instanceof SkinnedMesh)) return;
    const index = mesh.geometry.getAttribute('skinIndex');
    for (let i = 0; i < index.count; i++) {
      if (mesh.skeleton.bones[index.getX(i)] !== h.bones[`hand_${side}`]) continue;
      mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
      min = Math.min(min, height(point));
    }
  });
  return min;
}

test('both palms reach the surface through breathing and glances at chair and counter heights', async () => {
  for (const [pose, top] of [['sit_chair', 0.765], ['sit_stool', 1.06]] as const) {
    const h = await seated('npc02', pose, [{ min: [3.34, 1, 1], max: [4.5, 1 + top, 3] }]);
    try {
      h.group.position.set(3, 1, 2);
      h.group.rotation.y = -Math.PI / 2;
      for (let frame = 0; frame < 50; frame++) {
        if (frame === 20) h.setPose(pose + '_glance');
        h.update(1 / 30);
        if (frame % 8 !== 0) continue;
        for (const side of ['L', 'R'] as const) {
          assert.equal(h.handContactKind(side), 'world');
          const gap = lowestHand(h, side, p => p.x >= 3.34 ? p.y - (1 + top) : Infinity);
          assert.ok(Math.abs(gap) < 0.01, `${pose} ${side} gap ${gap}`);
        }
      }
      h.handTargets.R = h.jointWorld('hand_R').add(new Vector3(-0.1, 0.12, 0));
      h.update(1 / 30);
      assert.equal(h.handContactKind('R'), 'none');
      assert.equal(h.handContactKind('L'), 'world');
    } finally {
      h.dispose();
    }
  }
});

test('a short reach stays on the lap through a lean instead of jumping to a distant table', async () => {
  const h = await seated('npc08', 'sit_chair', [{ min: [-1, 0, -1], max: [1, 0.75, -0.43] }], 1.66);
  try {
    for (let i = 0; i < 45; i++) {
      if (i === 10) h.setPose('sit_chair_lean');
      h.update(1 / 30);
      for (const side of ['L', 'R'] as const) assert.equal(h.handContactKind(side), 'body');
    }
  } finally {
    h.dispose();
  }
});

test('seated bites and sips keep the same prop, bring its edge to the lips and leave the free hand supported', async () => {
  for (const [model, base, action, item] of [
    ['npc02', 'sit_chair_toast', 'bite', 'toast'],
    ['office1', 'sit_chair_toast', 'bite', 'toast'],
    ['assistant', 'sit_chair_mug', 'drink', 'mug'],
    ['npc01', 'sit_sofa_mug', 'drink', 'mug'],
  ] as const) {
    const sofa = base === 'sit_sofa_mug';
    const h = await seated(model, base, sofa ? [] : [{ min: [-1, 0, -1], max: [1, 0.765, -0.34] }]);
    try {
      h.update(1 / 60);
      const prop = h.group.getObjectByName('held_' + item)!;
      assert.ok(prop?.visible);
      const mouth = new Vector3();
      const edge = new Vector3();
      const prev = prop.getWorldPosition(new Vector3());
      for (let i = 0; i < 125; i++) {
        if (i === 0 || i === 40) h.setPose(base + '_' + action, 0.5);
        if (i === 12 || i === 85) h.setPose(base, 0.5); // First lift interrupted by speech.
        h.update(1 / 60);
        assert.equal(h.holding, item);
        assert.ok(prop.visible);
        assert.equal(h.handContactKind('L'), sofa ? 'body' : 'world');
        const centre = prop.getWorldPosition(edge);
        assert.ok(prev.distanceTo(centre) < 0.055, `${base} jumped at frame ${i}`);
        prev.copy(centre);
        if (item === 'toast') {
          // The crust can reach the lips even with the hand folded back over the cuff.
          const forearm = h.jointWorld('hand_R').sub(h.jointWorld('foreArm_R'));
          const palm = new Vector3(0, -1, 0).transformDirection(h.bones.hand_R.matrixWorld);
          assert.ok(forearm.angleTo(palm) < Math.PI / 5, `${model} wrist folded at frame ${i}`);
        }
        if (i === 80) {
          h.bones.head.localToWorld(h.mouthInHead(mouth));
          if (item === 'mug') {
            prop.localToWorld(edge.set(0, MUG_RIM.y, 0)).addScaledVector(new Vector3(0, -1, 1).normalize(), MUG_RIM.r);
            assert.ok(edge.distanceTo(mouth) < 0.04, `${base} missed the mouth`);
          } else {
            prop.localToWorld(edge.copy(TOAST_BITE));
            assert.ok(edge.distanceTo(mouth) < 0.012, `${model} crust missed the lips`);
            const inv = prop.matrixWorld.clone().invert();
            // A single contact can leave the slice balanced on an open palm.
            for (const face of [-1, 1]) {
              const gap = lowestHand(h, 'R', p => {
                p.applyMatrix4(inv);
                if (p.z * face < 0) return Infinity;
                return Math.max(Math.abs(p.x) - 0.038, Math.abs(p.z) - 0.01, -0.05 - p.y, p.y - TOAST_EDGE);
              });
              assert.ok(gap > -0.003 && gap < 0.005, `${model} toast face ${face} grip gap ${gap}`);
            }
          }
        }
      }
      h.setPose('idle');
      h.update(1 / 60);
      assert.equal(h.holding, null);
    } finally {
      h.dispose();
    }
  }
});

test('releasing toast restores the original fingers, including after repeated handoffs', async () => {
  for (const model of ['npc02', 'office1']) {
    const h = await seated(model, 'sit_chair', []);
    try {
      h.update(1 / 60);
      const fingers = () => {
        const points: number[] = [];
        lowestHand(h, 'R', p => { points.push(p.x, p.y, p.z); return p.y; });
        return points;
      };
      const open = fingers();
      for (let i = 0; i < 2; i++) {
        h.setHeldItem('toast');
        assert.notDeepEqual(fingers(), open);
        h.setHeldItem(null);
        assert.deepEqual(fingers(), open);
      }
    } finally {
      h.dispose();
    }
  }
});

test('a low coffee table leaves both hands on the thighs and standing releases them', async () => {
  const h = await seated('npc01', 'sit_sofa', [{ min: [-1, 0, -1], max: [1, 0.45, -0.4] }]);
  try {
    for (let i = 0; i < 20; i++) h.update(1 / 30);
    for (const side of ['L', 'R'] as const) {
      assert.equal(h.handContactKind(side), 'body');
      const thigh = h.bones[`thigh_${side}`];
      const inv = thigh.matrixWorld.clone().invert();
      const depth = lowestHand(h, side, p => {
        p.applyMatrix4(inv);
        return Math.abs(p.x) < 0.045 && p.y < -0.15 && p.y > -0.32 ? -p.z : Infinity;
      });
      assert.ok(depth > 0.09 && depth < 0.14, `${side} palm depth ${depth}`);
    }
    h.setPose('idle');
    for (let i = 0; i < 30; i++) h.update(1 / 30);
    for (const side of ['L', 'R'] as const) {
      assert.ok(h.jointWorld(`hand_${side}`).distanceTo(h.jointWorld(`shin_${side}`)) > 0.2);
    }
  } finally {
    h.dispose();
  }
});
