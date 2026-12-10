import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadMainCast } from './castModelTestKit.ts';
import { stretchFingers } from './longFingers.ts';
import { JOINTS } from './skeleton.ts';

/** openspec ep04-priya-blade-arm task 5.2 (design D8): the bones and the skin of a stretched hand stay together. */

const DEF = { side: 'R', length: 2, tip: 0.5 } as const;

/** Each finger bone's place in its hand's rest space, by skin index. */
function places(bones: Awaited<ReturnType<typeof loadMainCast>>['handBones']): Map<number, THREE.Vector3> {
  const at = new Map<string, THREE.Vector3>();
  const out = new Map<number, THREE.Vector3>();
  for (let pass = 0; pass < 3; pass++) {
    bones.forEach((b, i) => {
      if (b.kind !== 'finger' || b.side !== 'R' || at.has(b.name)) return;
      const offset = new THREE.Vector3(...b.offset);
      const parent = at.get(b.parent);
      if (!parent && b.phalanx !== 1) return;
      const p = parent ? offset.add(parent) : offset;
      at.set(b.name, p);
      out.set(JOINTS.length + i, p);
    });
  }
  return out;
}

test('the fingers grow by what was asked, the skin moves with its bone, and the palm and the other hand do not move', async () => {
  const priya = await loadMainCast('priya');
  const long = stretchFingers(priya.parts, priya.handBones, DEF);
  assert.deepEqual(long.handBones.map((b) => b.name), priya.handBones.map((b) => b.name), 'no bone index moves');
  const before = places(priya.handBones);
  const after = places(long.handBones);
  assert.equal(after.size, 15);

  let own = 0;
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  priya.parts.forEach((part, i) => {
    const grown = long.parts[i]!;
    if (part.joint !== 'hand_R') {
      assert.equal(grown, part);
      return;
    }
    const si = part.geometry.getAttribute('skinIndex');
    const sw = part.geometry.getAttribute('skinWeight');
    for (let v = 0; v < si.count; v++) {
      p.fromBufferAttribute(part.geometry.getAttribute('position'), v);
      q.fromBufferAttribute(grown.geometry.getAttribute('position'), v);
      const slots = [0, 1, 2, 3].filter((k) => sw.getComponent(v, k) > 0).map((k) => si.getComponent(v, k));
      if (slots.every((s) => !before.has(s))) assert.ok(p.distanceTo(q) < 1e-6, 'the palm stays');
      if (slots.length !== 1 || !before.has(slots[0]!)) continue;
      own++;
      // Skin on one bone alone: never farther from it than it was, drawn out by the most a finger's end grows.
      const was = p.distanceTo(before.get(slots[0]!)!);
      const is = q.distanceTo(after.get(slots[0]!)!);
      assert.ok(is <= was * DEF.length * 1.2 + 1e-6, `vertex ${v}: ${is.toFixed(4)} m from its bone, was ${was.toFixed(4)}`);
    }
  });
  assert.ok(own > 50, `${own} vertices follow one finger bone`);

  for (const [i, b] of long.handBones.entries()) {
    const old = priya.handBones[i]!;
    if (b.kind !== 'finger' || old.kind !== 'finger') continue;
    const ratio = Math.hypot(...b.offset) / Math.hypot(...old.offset);
    const wanted = b.side !== 'R' || b.phalanx === 1 ? 1 : b.finger === 'thumb' ? 1.6 : DEF.length;
    assert.ok(Math.abs(ratio - wanted) < 1e-6, `${b.name} is ${ratio.toFixed(2)} times as far out`);
  }
});
