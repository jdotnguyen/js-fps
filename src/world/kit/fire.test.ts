import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIRE_PIECES } from './fire.ts';

// level-kit spec "A fire prop" (openspec ep02-wing-breach D7).

const piece = (id: string) => FIRE_PIECES.find((p) => p.id === id)!;
const build = (id: string, params: Record<string, string | number | boolean> = {}) => piece(id).generate(params, undefined as never, undefined as never);

test('a fire is flames, smoke and a glow, with no collider, roaring muffled unless told not to', () => {
  const out = build('fire', { width: 1.4, height: 1.6, ceiling: 3.6, seed: 'a' });
  assert.equal(out.colliders.length, 0);
  const names: string[] = [];
  out.object.traverse((o) => names.push(o.name));
  for (const n of ['fire-flames', 'fire-smoke', 'fire-glow']) assert.ok(names.includes(n), n);
  const flames = out.object.getObjectByName('fire-flames') as THREE.Points;
  // Drawn over the pale fog, not added to it (it would vanish).
  assert.equal((flames.material as THREE.ShaderMaterial).blending, THREE.NormalBlending);
  assert.equal((flames.material as THREE.ShaderMaterial).transparent, true);
  assert.ok(flames.geometry.getAttribute('position').count >= 24);
  assert.equal(out.soundLoops?.length, 1);
  assert.equal(out.soundLoops![0]!.sound, 'wingFireRoar');
  assert.ok(out.soundLoops![0]!.cutoff! < 2000, 'muffled');
  // Animated from the time uniform.
  out.tick?.(2.5, 0.016);
  assert.equal((flames.material as THREE.ShaderMaterial).uniforms['uTime']!.value, 2.5);
  assert.equal(build('fire', { roar: false }).soundLoops?.length ?? 0, 0);
  assert.equal(build('fire', { smoke: false }).object.getObjectByName('fire-smoke'), undefined);
});

test('the same seed builds the same fire', () => {
  const pos = (seed: string) => Array.from(((build('fire', { seed }).object.getObjectByName('fire-flames') as THREE.Points).geometry.getAttribute('position').array as Float32Array));
  assert.deepEqual(pos('x'), pos('x'));
  assert.notDeepEqual(pos('x'), pos('y'));
});

test('a scorch mark lies on the floor or stands on a wall, with no collider', () => {
  for (const surface of ['floor', 'wall']) {
    const out = build('scorch_mark', { surface, width: 2, seed: 's' });
    assert.equal(out.colliders.length, 0);
    const mark = out.object.getObjectByName('scorch-mark') as THREE.Mesh;
    mark.geometry.computeBoundingBox();
    const b = mark.geometry.boundingBox!;
    if (surface === 'floor') assert.ok(b.max.y - b.min.y < 0.02, 'flat on the floor');
    else assert.ok(b.max.z - b.min.z < 0.02 && b.max.y > 1, 'flat on the wall');
  }
});

// level-kit "A smouldering fire" (openspec ep02-jay-pass D10): the lobby after the fire.
test('a fire without flames is smoke and embers only', () => {
  const out = build('fire', { flames: false, roar: false, ceiling: 3.6, seed: 'smoulder' });
  assert.equal(out.object.getObjectByName('fire-flames'), undefined);
  assert.ok(out.object.getObjectByName('fire-smoke'));
  assert.ok(out.object.getObjectByName('fire-glow'));
  assert.equal(out.colliders.length, 0);
  assert.equal(out.soundLoops?.length ?? 0, 0);
});
