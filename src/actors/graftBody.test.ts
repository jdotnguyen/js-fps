import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PreparedBodyModel } from './bodyModel.ts';
import { necromorphModel } from './blade/bladeTestKit.ts';
import { loadMainCast } from './castModelTestKit.ts';
import { graftBody } from './graftBody.ts';
import { turnedBodies } from '../data/turnedBodies.ts';
import { JOINTS, type JointName } from './skeleton.ts';

/** openspec ep04-priya-blade-arm task 1.1 (design D1, D2): Priya's body with the blade creature's left arm. */

const ARM: readonly JointName[] = ['upperArm_L', 'foreArm_L', 'hand_L'];

/** Everything a join could have written to, copied out. */
function snapshot(m: PreparedBodyModel): unknown {
  return structuredClone({
    parts: m.parts.map((p) => ({ joint: p.joint, surface: p.surface, index: p.geometry.getIndex()!.array, attributes: Object.entries(p.geometry.attributes).map(([name, a]) => [name, a.array]) })),
    jointOffsets: m.jointOffsets,
    stumpRadius: m.stumpRadius,
    capsules: m.capsules,
    bladeTips: m.bladeTips,
    surfaces: Object.entries(m.surfaces).map(([key, d]) => [key, d.map?.uuid, d.color?.getHex(), d.alphaTest, d.roughness]),
    surfaceSick: m.surfaceSick,
    handBones: m.handBones,
    creatureBones: m.creatureBones,
    triangles: m.triangles,
  });
}

test('the left arm comes from the creature and everything else from Priya', async () => {
  const priya = await loadMainCast('priya');
  const creature = await necromorphModel();
  const body = graftBody(priya, creature, { joints: ARM });
  for (const p of body.parts) {
    const source = ARM.includes(p.joint) ? creature : priya;
    assert.ok(source.parts.some((q) => q.joint === p.joint && q.geometry === p.geometry), `${p.joint} (${p.surface}) is ${source === creature ? "the creature's" : "Priya's"}`);
    assert.ok(body.surfaces[p.surface], `${p.surface} has its material`);
  }
  for (const j of JOINTS) {
    const source = ARM.includes(j.name) ? creature : priya;
    assert.equal(body.parts.filter((p) => p.joint === j.name).length, source.parts.filter((p) => p.joint === j.name).length, `every ${j.name} piece is there`);
    // The arm hangs from her shoulder; below that its bones are the creature's.
    assert.deepEqual(body.jointOffsets[j.name], (j.name === 'foreArm_L' || j.name === 'hand_L' ? creature : priya).jointOffsets[j.name], `${j.name} offset`);
    assert.deepEqual(body.capsules?.[j.name], ARM.includes(j.name) ? creature.capsules![j.name] : undefined, `${j.name} capsule`);
  }
  assert.deepEqual(body.bladeTips, { L: creature.bladeTips!.L });
  assert.equal(body.stumpRadius.upperArm_L, Math.max(priya.stumpRadius.upperArm_L!, creature.stumpRadius.upperArm_L!));
  assert.equal(body.handBones, priya.handBones, 'no bone index moves');
});

test('every skin index of the joined body names one of its bones', async () => {
  const body = graftBody(await loadMainCast('priya'), await necromorphModel(), turnedBodies['priya_arm']!);
  const bones = JOINTS.length + body.handBones.length + body.creatureBones.length;
  assert.ok(body.flesh!.length > 0);
  const flesh = body.flesh!.map((p) => ({ joint: p.bone, surface: 'flesh', geometry: p.geometry }));
  for (const p of [...body.parts, ...flesh]) {
    const si = p.geometry.getAttribute('skinIndex');
    const sw = p.geometry.getAttribute('skinWeight');
    const top = Math.max(...Array.from(si.array));
    assert.ok(top < bones, `${p.joint} (${p.surface}): skin index ${top} of ${bones} bones`);
    for (let v = 0; v < sw.count; v++) {
      const sum = sw.getX(v) + sw.getY(v) + sw.getZ(v) + sw.getW(v);
      assert.ok(Math.abs(sum - 1) < 0.02, `${p.joint} (${p.surface}): vertex ${v} weighs ${sum}`);
    }
  }
});

test('joining changes neither source body', async () => {
  const priya = await loadMainCast('priya');
  const creature = await necromorphModel();
  const before = [snapshot(priya), snapshot(creature)];
  graftBody(priya, creature, turnedBodies['priya_arm']!);
  assert.deepEqual([snapshot(priya), snapshot(creature)], before);
});

test('a donor piece that follows a detail bone the base lacks is refused', async () => {
  const creature = await necromorphModel();
  const priya = await loadMainCast('priya');
  assert.throws(() => graftBody(creature, priya, { joints: ARM }), /hand_L piece follows a detail bone|foreArm_L piece follows a detail bone/);
});

test('only her left eye is white, and only on the joined body', async () => {
  const priya = await loadMainCast('priya');
  const body = graftBody(priya, await necromorphModel(), turnedBodies['priya_arm']!);
  const changed = Object.keys(priya.surfaces).filter((key) => /eye/i.test(key) && body.surfaces[key] !== priya.surfaces[key]);
  assert.deepEqual(changed, ['Std_Eye_L']);
  assert.equal(body.surfaces['Std_Eye_L']!.map, null, 'no iris is drawn');
});

test('each stab wound goes right through: flesh in front and behind', async () => {
  const graft = turnedBodies['priya_arm']!;
  const priya = await loadMainCast('priya');
  const creature = await necromorphModel();
  const { wounds, ...rest } = graft;
  const added = graftBody(priya, creature, graft).flesh!.length - graftBody(priya, creature, rest).flesh!.length;
  assert.equal(added, wounds!.stabs.length * 2);
});
