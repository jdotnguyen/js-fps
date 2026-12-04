import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FogVolumeState, fogProfileAt, MAX_FOG_LIGHTS, MAX_WAKE_STAMPS, selectFogLights, VolumetricFogPass, type FogLightInput } from './volumetricFog.ts';

const R08_SPEC = {
  room: 'R08',
  min: [-5.8, 0, 45.8] as const,
  max: [5.8, 0.55, 53.8] as const,
  density: 0.42,
  heightFalloff: 2.4,
  ambient: 0.012,
};

test('FogVolumeState fades density smoothly over time and snaps immediately on 0 s or reset', () => {
  const v = new FogVolumeState(R08_SPEC);
  assert.equal(v.densityScale, 1);
  assert.ok(Math.abs(v.effectiveDensity() - 0.42) < 1e-9);

  v.setDensity(0.38, 20);
  v.advance(10);
  assert.ok(Math.abs(v.densityScale - 0.69) < 1e-6, `midpoint smoothstep = 0.69 (got ${v.densityScale})`);
  v.advance(10);
  assert.equal(v.densityScale, 0.38);

  // Instant restore snap
  v.setDensity(0.38, 0);
  assert.equal(v.densityScale, 0.38);

  v.reset();
  assert.equal(v.densityScale, 1);
  assert.equal(v.needsClear, true);
});

test('FogVolumeState tracks moving actors inside bounds, ignores actors outside R08, and queues impact impulses', () => {
  const v = new FogVolumeState(R08_SPEC);
  // Actor in R07 (z = 44) outside R08 bounds creates no wake.
  v.trackActor('jay', 0, 0, 44, 0.1);
  v.trackActor('jay', 0.5, 0, 44, 0.1);
  assert.equal(v.drainStamps().length, 0);

  // Priya sprints through R08 -> creates wake stamp with direction & carve.
  v.trackActor('priya', 4.0, 0, 46.5, 0.1);
  v.trackActor('priya', 3.4, 0, 47.2, 0.1);
  const stamps = v.drainStamps();
  assert.equal(stamps.length, 1);
  assert.ok(stamps[0]!.carve > 0.3);
  assert.ok(stamps[0]!.vx < 0 && stamps[0]!.vz > 0, 'wake velocity follows Priya direction');

  // Heavy landing / cart shove impulse creates radial burst.
  v.impulse(1.0, 46.33, 1.1, 1.0);
  const burst = v.drainStamps();
  assert.equal(burst.length, 1);
  assert.ok(burst[0]!.radial > 0.5);

  // Bounded queue never exceeds MAX_WAKE_STAMPS.
  for (let i = 0; i < MAX_WAKE_STAMPS + 5; i++) v.impulse(0, 48, 0.8, 1);
  assert.equal(v.drainStamps().length, MAX_WAKE_STAMPS);
});

test('selectFogLights keeps active flashlight first, filters out-of-range lights, and caps at MAX_FOG_LIGHTS', () => {
  const v = new FogVolumeState(R08_SPEC);
  const makeLight = (x: number, y: number, z: number, intensity: number, range: number, isFlashlight = false): FogLightInput => ({
    position: new THREE.Vector3(x, y, z),
    color: new THREE.Color(intensity, intensity, intensity),
    range,
    isFlashlight,
  });
  const lights: FogLightInput[] = [
    makeLight(0, 2.5, 50, 10, 10),
    makeLight(-3, 2.5, 50, 8, 10),
    makeLight(3, 2.5, 50, 7, 10),
    makeLight(-1.5, 1.5, 53.3, 2, 5),
    makeLight(0.5, 1.5, 53.3, 2, 5),
    makeLight(0, 2.5, 48, 6, 10),
    makeLight(2, 2.5, 48, 5, 10),
    makeLight(-2, 2.5, 48, 4, 10),
    makeLight(1, 2.5, 52, 3, 10),
    // Out of range light in another wing
    makeLight(40, 2, 40, 50, 10),
    // Off light
    makeLight(0, 2, 50, 0, 10),
    // Flashlight in R07 reaching into R08
    makeLight(0, 1.4, 44.5, 12, 24, true),
  ];
  const picked = selectFogLights(lights, v);
  assert.equal(picked.length, MAX_FOG_LIGHTS);
  assert.equal(picked[0]!.isFlashlight, true, 'flashlight takes priority slot');
  assert.ok(picked.every((l) => l.position.x < 20), 'far light excluded');
});

// volumetric-fog "Smoke banked down from the ceiling" (openspec ep02-lobby-fire-redo D1, D2).
const W1_SMOKE = { room: 'W1', min: [74, 0, 46] as const, max: [82, 3.6, 54] as const, density: 1.2, heightFalloff: 2.4, ambient: 0.004, profile: 'smoke' as const, bank: 2.4, haze: 0.15, startScale: 0 };

test('a smoke volume is densest under the ceiling and thins to its haze below the bank', () => {
  const v = new FogVolumeState(W1_SMOKE);
  assert.equal(v.profile, 'smoke');
  assert.ok(Math.abs(fogProfileAt(v, 3.5) - 1) < 1e-9, 'full under the ceiling');
  assert.ok(Math.abs(fogProfileAt(v, 0.3) - 0.15) < 1e-9, 'haze over the floor');
  assert.ok(fogProfileAt(v, 3.5) > fogProfileAt(v, 1.2) && fogProfileAt(v, 1.2) > fogProfileAt(v, 0.2) - 1e-9, 'rises toward the ceiling');
  // Dark, absorbing, and allowed nearer full opacity than mist.
  assert.ok(v.albedo.r < 0.1 && v.albedo.g < 0.1 && v.albedo.b < 0.1);
  assert.ok(v.maxOpacity > 0.92);
});

test('a mist volume keeps its floor profile, white albedo and opacity cap', () => {
  const v = new FogVolumeState(R08_SPEC);
  assert.equal(v.profile, 'mist');
  assert.equal(v.maxOpacity, 0.92);
  assert.equal(v.albedo.getHexString(), 'ffffff');
  // exp(-h * falloff) * (1 - smoothstep(0.62, 1, h)) over the box's height, as before.
  assert.equal(fogProfileAt(v, 0), 1);
  const h = 0.2 / 0.55;
  assert.ok(Math.abs(fogProfileAt(v, 0.2) - Math.exp(-h * 2.4)) < 1e-9);
  assert.equal(fogProfileAt(v, 0.55), 0);
});

test('a volume starts and resets to its startScale', () => {
  const v = new FogVolumeState(W1_SMOKE);
  assert.equal(v.densityScale, 0);
  assert.equal(v.effectiveDensity(), 0);
  v.setDensity(1, 20);
  v.advance(20);
  assert.equal(v.densityScale, 1);
  v.reset();
  assert.equal(v.densityScale, 0);
  v.advance(5);
  assert.equal(v.densityScale, 0, 'no fade left running after reset');
});

test('VolumetricFogPass follows tier quality and reports active volume state cleanly', () => {
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
  const pass = new VolumetricFogPass(cam, 'high');
  const vol = new FogVolumeState(R08_SPEC);
  pass.setVolumes([vol]);

  assert.equal(pass.enabled, true);
  assert.equal(pass.hasActiveVolume(), false, 'hidden volume is inactive');
  vol.visible = true;
  assert.equal(pass.hasActiveVolume(), true);

  pass.setQuality('medium');
  assert.equal(pass.enabled, true);
  assert.equal(pass.hasActiveVolume(), true);

  pass.setQuality('off');
  assert.equal(pass.enabled, false);
  assert.equal(pass.hasActiveVolume(), false);

  pass.dispose();
});
