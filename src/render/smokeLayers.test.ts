import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SmokeLayers, SMOKE_LAYER_ALPHA } from './smokeLayers.ts';
import { FogVolumeState } from './volumetricFog.ts';

// volumetric-fog "Smoke on Low quality" (openspec ep02-lobby-fire-redo D5).
const W1_SMOKE = { room: 'W1', min: [74, 0, 46] as const, max: [82, 3.6, 54] as const, density: 1.2, heightFalloff: 2.4, ambient: 0.004, profile: 'smoke' as const, bank: 2.4, startScale: 0 };
const uniform = (m: THREE.Mesh, name: string) => (m.material as THREE.ShaderMaterial).uniforms[name]!.value as number;

test('smoke layers hang under the ceiling, above head height, inside the volume', () => {
  const s = new SmokeLayers(new FogVolumeState(W1_SMOKE));
  assert.ok(s.layers.length >= 3 && s.layers.length <= 4);
  for (const m of s.layers) {
    assert.ok(m.position.y > 1.8 && m.position.y < 3.6, `layer at ${m.position.y}`);
    assert.equal(m.position.x, 78);
    assert.equal(m.position.z, 50);
  }
  s.dispose();
});

test('smoke layers show only as the Low stand-in, with no rebuild, and follow the density scale', () => {
  const vol = new FogVolumeState(W1_SMOKE);
  const s = new SmokeLayers(vol);
  const meshes = [...s.layers];
  const light = new THREE.Color(10, 6, 3);

  // Empty smoke: nothing, whatever the quality.
  s.update(0, true, light);
  assert.equal(s.group.visible, false);

  vol.setDensity(1);
  s.update(1, false, light);
  assert.equal(s.group.visible, false, 'the volumetric pass is on: no layers');
  s.update(2, true, light);
  assert.equal(s.group.visible, true, 'Low: the layers stand in');
  assert.ok(Math.abs(uniform(s.layers[0]!, 'uAlpha') - SMOKE_LAYER_ALPHA) < 1e-9);
  s.update(3, false, light);
  assert.equal(s.group.visible, false, 'back to High: hidden again');
  assert.deepEqual(s.layers, meshes, 'the same meshes: no rebuild');

  // Building: half the density, half the opacity.
  vol.setDensity(0.5);
  s.update(4, true, light);
  assert.ok(Math.abs(uniform(s.layers[0]!, 'uAlpha') - SMOKE_LAYER_ALPHA * 0.5) < 1e-9);
  // Tinted by the room's light.
  const tint = (s.layers[0]!.material as THREE.ShaderMaterial).uniforms['uTint']!.value as THREE.Color;
  assert.ok(tint.r > tint.g && tint.g > tint.b);
  s.dispose();
});
