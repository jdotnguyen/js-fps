import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FIRE_PIECES, firePiece, tongueCount } from './fire.ts';

// level-kit spec "A fire prop" (openspec ep02-wing-breach D7, ep02-lobby-fire-redo D6-D8).

const piece = (id: string) => FIRE_PIECES.find((p) => p.id === id)!;
const build = (id: string, params: Record<string, string | number | boolean> = {}) => piece(id).generate(params, undefined as never, undefined as never);
const tongueQuads = (o: THREE.Object3D) => (o.getObjectByName('fire-flames') as THREE.Mesh).geometry.getAttribute('position').count / 4;

test('a fire is flame tongues, embers, smoke and a glow, with no collider, roaring muffled unless told not to', () => {
  const out = build('fire', { width: 1.4, height: 1.6, ceiling: 3.6, seed: 'a' });
  assert.equal(out.colliders.length, 0);
  const names: string[] = [];
  out.object.traverse((o) => names.push(o.name));
  for (const n of ['fire-flames', 'fire-embers', 'fire-smoke', 'fire-glow']) assert.ok(names.includes(n), n);
  const flames = out.object.getObjectByName('fire-flames') as THREE.Mesh;
  // Tongues are camera-facing quads, not round point sprites.
  assert.ok(flames instanceof THREE.Mesh && !(flames instanceof THREE.Points));
  assert.ok(flames.geometry.getAttribute('aCorner'), 'billboard corners');
  // Drawn over the pale fog, not added to it (it would vanish).
  assert.equal((flames.material as THREE.ShaderMaterial).blending, THREE.NormalBlending);
  assert.equal((flames.material as THREE.ShaderMaterial).transparent, true);
  assert.equal(out.soundLoops?.length, 1);
  assert.equal(out.soundLoops![0]!.sound, 'wingFireRoar');
  assert.ok(out.soundLoops![0]!.cutoff! < 2000, 'muffled');
  // Animated from the time uniform.
  out.tick?.(2.5, 0.016);
  assert.equal((flames.material as THREE.ShaderMaterial).uniforms['uTime']!.value, 2.5);
  assert.equal(build('fire', { roar: false }).soundLoops?.length ?? 0, 0);
  assert.equal(build('fire', { smoke: false }).object.getObjectByName('fire-smoke'), undefined);
});

test('a bigger fire has more tongues, 4 to 7', () => {
  assert.equal(tongueCount(0.4, 0.4), 4);
  assert.equal(tongueCount(3, 2), 7);
  const small = tongueQuads(build('fire', { width: 0.7, depth: 0.6, seed: 's' }).object);
  const big = tongueQuads(build('fire', { width: 1.8, depth: 1.2, seed: 's' }).object);
  assert.ok(small >= 4 && big <= 7 && big > small, `${small} < ${big}`);
});

test('the same seed builds the same fire', () => {
  const pos = (seed: string) => Array.from(((build('fire', { seed }).object.getObjectByName('fire-flames') as THREE.Mesh).geometry.getAttribute('position').array as Float32Array));
  assert.deepEqual(pos('x'), pos('x'));
  assert.notDeepEqual(pos('x'), pos('y'));
});

test('a burning fire has embers; a smouldering one only a few', () => {
  const count = (o: THREE.Object3D) => (o.getObjectByName('fire-embers') as THREE.Points).geometry.getAttribute('position').count;
  const burning = count(build('fire', { width: 1.2, seed: 'e' }).object);
  const smoulder = count(build('fire', { flames: false, seed: 'e' }).object);
  assert.ok(burning >= 18, `burning ${burning}`);
  assert.ok(smoulder <= 6, `smoulder ${smoulder}`);
});

// volumetric-fog "Fires light smoke from below" (D3).
test('a fire lights the smoke from flame height, flickering on its time base; a smouldering one faintly', () => {
  const out = build('fire', { width: 1.2, height: 1.5, seed: 'l' });
  assert.equal(out.fogEmitters?.length, 1);
  const e = out.fogEmitters![0]!;
  assert.ok(Math.abs(e.pos[1] - 0.9) < 1e-9, 'at about 0.6 x flame height');
  assert.ok(e.range >= 2.5);
  const samples = [0, 0.1, 0.2, 0.3, 0.45].map((t) => e.intensity(t));
  assert.ok(new Set(samples.map((v) => v.toFixed(3))).size > 2, 'flickers');
  assert.ok(samples.every((v) => v > 0));
  const dim = build('fire', { flames: false, seed: 'l' }).fogEmitters![0]!;
  assert.ok(dim.intensity(0.3) < e.intensity(0.3) * 0.25, 'smouldering glow is faint');
});

test('a fire without flames is smoke and embers only', () => {
  const out = build('fire', { flames: false, roar: false, ceiling: 3.6, seed: 'smoulder' });
  assert.equal(out.object.getObjectByName('fire-flames'), undefined);
  assert.ok(out.object.getObjectByName('fire-smoke'));
  assert.ok(out.object.getObjectByName('fire-glow'));
  assert.ok(out.object.getObjectByName('fire-embers'));
  assert.equal(out.colliders.length, 0);
  assert.equal(out.soundLoops?.length ?? 0, 0);
});

// level-kit "A fire prop" (D8): the lobby fire spreads by events; a load shows it at full.
test('fire:ignite keeps a fire dark for its delay and grows it; without the event it is at full', () => {
  const plain = firePiece({ id: 'desk', seed: 'g' });
  const plainOut = plain.build();
  plainOut.tick?.(10, 0.016);
  assert.equal(plain.ignition.level(10), 1, 'shown without the event: full');
  assert.equal(plainOut.object.getObjectByName('fire-flames')!.visible, true);

  const fire = firePiece({ id: 'bin', seed: 'g' });
  const out = fire.build();
  const ignite = out.listeners!.find((l) => l.event === 'fire:ignite')!;
  ignite.fn({ id: 'sofa', delay: 0, grow: 1 });
  out.tick?.(20, 0.016);
  assert.equal(fire.ignition.level(20), 1, 'another fire\'s event leaves it alone');

  ignite.fn({ id: 'bin', delay: 1.5, grow: 4 });
  assert.equal(fire.ignition.level(20), 0, 'dark as soon as the event arrives');
  out.tick?.(20, 0.016);
  out.tick?.(21, 0.016);
  assert.equal(fire.ignition.level(21), 0, 'dark during its delay');
  assert.equal(out.object.getObjectByName('fire-flames')!.visible, false);
  assert.equal(out.fogEmitters![0]!.intensity(21), 0, 'no light on the smoke yet');
  out.tick?.(23.5, 0.016);
  const mid = fire.ignition.level(23.5);
  assert.ok(mid > 0 && mid < 1, `growing (${mid})`);
  const flames = out.object.getObjectByName('fire-flames') as THREE.Mesh;
  assert.equal(flames.visible, true);
  assert.ok(Math.abs((flames.material as THREE.ShaderMaterial).uniforms['uGrow']!.value - mid) < 1e-9);
  out.tick?.(26, 0.016);
  assert.equal(fire.ignition.level(26), 1, 'full once grown');

  // A load (level reset) puts it back at full.
  ignite.fn({ id: 'bin', delay: 5, grow: 5 });
  out.listeners!.find((l) => l.event === 'level:reset')!.fn(undefined);
  out.tick?.(30, 0.016);
  assert.equal(fire.ignition.level(30), 1);
});

test('a fire with lit: false is dormant until fire:ignite and dormant again after a level reset', () => {
  const fire = firePiece({ id: 'tank', seed: 'g', lit: false });
  const out = fire.build();
  const ignite = out.listeners!.find((l) => l.event === 'fire:ignite')!;
  const reset = out.listeners!.find((l) => l.event === 'level:reset')!;
  out.tick?.(10, 0.016);
  assert.equal(fire.ignition.level(10), 0, 'dormant at load');
  assert.equal(out.object.getObjectByName('fire-flames')!.visible, false);
  assert.equal(out.fogEmitters![0]!.intensity(10), 0, 'no light on the smoke');

  ignite.fn({ id: 'other', delay: 0, grow: 0 });
  out.tick?.(11, 0.016);
  assert.equal(fire.ignition.level(11), 0, 'another fire\'s event leaves it dormant');

  ignite.fn({ id: 'tank', delay: 0, grow: 0 });
  out.tick?.(12, 0.016);
  assert.equal(fire.ignition.level(12), 1, 'lit once ignited');
  assert.equal(out.object.getObjectByName('fire-flames')!.visible, true);

  reset.fn(undefined);
  out.tick?.(13, 0.016);
  assert.equal(fire.ignition.level(13), 0, 'dormant again after a reset');
  assert.equal(out.object.getObjectByName('fire-flames')!.visible, false);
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
