import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posesJson } from '../data/poseFiles.ts';
import { HELD_SWAP_AT, heldDuringBlend, heldItemFor } from './heldProps.ts';
import { AIM_CLAMP, aimSwing } from './squadPistol.ts';

/** The pistol as a held item (squad-sidearms tasks 2.1, 2.2): which poses hold it and when it shows during a blend. */

const POSES = Object.keys((posesJson as { poses: Record<string, unknown> }).poses);

test('aim_pistol holds the pistol; mug, drink and wand poses never do', () => {
  assert.equal(heldItemFor('aim_pistol'), 'pistol');
  const mugs = POSES.filter((p) => /(^|_)(mug|drink)(_|$)/.test(p));
  const wands = POSES.filter((p) => /(^|_)wand(_|$)/.test(p));
  assert.ok(mugs.length > 5);
  for (const p of mugs) assert.equal(heldItemFor(p), 'mug', p);
  for (const p of wands) assert.equal(heldItemFor(p), 'wand', p);
  for (const p of ['idle', 'typing', 'lean_back', 'squad_downed', 'pistolero', 'spistol']) assert.equal(heldItemFor(p), null, p);
});

test('visibility rule (task 2.2): the pistol appears at half the blend in and goes at half the blend out; never two items', () => {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    assert.equal(heldDuringBlend(null, 'pistol', t), t >= HELD_SWAP_AT ? 'pistol' : null, `in at ${t}`);
    assert.equal(heldDuringBlend('pistol', null, t), t >= HELD_SWAP_AT ? null : 'pistol', `out at ${t}`);
    assert.equal(heldDuringBlend('mug', 'pistol', t), t >= HELD_SWAP_AT ? 'pistol' : 'mug', `mug to pistol at ${t}`);
    // The mug and the wand still change with the pose.
    assert.equal(heldDuringBlend(null, 'mug', t), 'mug');
    assert.equal(heldDuringBlend('wand', null, t), null);
  }
  assert.equal(HELD_SWAP_AT, 0.5);
});

test('aim swing never exceeds its clamp', () => {
  const q = new THREE.Quaternion();
  for (let deg = 0; deg <= 180; deg += 5) {
    const a = THREE.MathUtils.degToRad(deg);
    const got = aimSwing(new THREE.Vector3(0, 0, -1), new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), AIM_CLAMP, q);
    assert.ok(got <= AIM_CLAMP + 1e-9);
    assert.ok(Math.abs(2 * Math.acos(Math.min(1, Math.abs(q.w))) - got) < 1e-6, 'the rotation is the reported angle');
    if (a <= AIM_CLAMP) assert.ok(Math.abs(got - a) < 1e-6, 'small errors are taken out entirely');
  }
});
