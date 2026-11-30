import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { RENDER_TIERS, anisotropyFor, clampTier, materialTextureUnits } from './tiers.ts';
import { tierPixelRatio, applyQuality } from './renderer.ts';
import { applyPostTier } from './post.ts';
import type { Effect } from 'postprocessing';

// render-quality spec (openspec fidelity-first-rendering): one table owns every tier's budget.

test('each tier holds the render-quality spec values', () => {
  const row = (q: keyof typeof RENDER_TIERS) => {
    const t = RENDER_TIERS[q];
    return [t.fillLights, t.shadowLights, t.shadowMapSize, t.pixelRatioCap, t.smaa, t.anisotropy, t.characterShadowDistance];
  };
  assert.deepEqual(row('low'), [12, 0, 512, 1, false, 8, 15]);
  assert.deepEqual(row('medium'), [16, 2, 1024, 1.25, true, 8, 15]);
  assert.deepEqual(row('high'), [32, 2, 2048, Infinity, true, 'max', 40]);
  // High: no fixed shadow-light count. Two native spots carry light patterns; the atlas shadows every other opted-in
  // visible light, and the fill pool grows to the level's peak (render-lighting spec).
  assert.deepEqual([RENDER_TIERS.low.shadowAtlasTile, RENDER_TIERS.medium.shadowAtlasTile, RENDER_TIERS.high.shadowAtlasTile], [0, 0, 1024]);
  assert.deepEqual([RENDER_TIERS.low.fillToPeak, RENDER_TIERS.medium.fillToPeak, RENDER_TIERS.high.fillToPeak], [false, false, true]);
  assert.deepEqual([RENDER_TIERS.low.gtao, RENDER_TIERS.medium.gtao, RENDER_TIERS.high.gtao], [false, false, true], 'GTAO stays High only');
  assert.deepEqual([RENDER_TIERS.low.bloom, RENDER_TIERS.medium.bloom, RENDER_TIERS.high.bloom], [false, true, true], 'bloom stays Medium and High');
});

test('High renders at the display pixel ratio uncapped; Low and Medium keep their caps', () => {
  assert.equal(tierPixelRatio('high', 2), 2, 'High on a DPR 2 display renders at 2');
  assert.equal(tierPixelRatio('high', 3), 3);
  assert.equal(tierPixelRatio('medium', 2), 1.25);
  assert.equal(tierPixelRatio('low', 2), 1);
  let set = 0;
  applyQuality({ setPixelRatio: (r: number) => void (set = r) }, 'high', 2);
  assert.equal(set, 2, 'applyQuality uses the device pixel ratio uncapped on High');
});

test('anisotropy is the GPU maximum on High and at most 8 elsewhere', () => {
  assert.equal(anisotropyFor(RENDER_TIERS.high, 16), 16);
  assert.equal(anisotropyFor(RENDER_TIERS.medium, 16), 8);
  assert.equal(anisotropyFor(RENDER_TIERS.low, 4), 4, 'never above what the GPU offers');
});

test('a roomy GPU keeps the tier as written, with no warnings', () => {
  const { tier, warnings } = clampTier(RENDER_TIERS.high, { maxTextures: 16, maxFragmentUniforms: 1024, materialUnits: 6 });
  assert.equal(tier.shadowLights, 2);
  assert.equal(tier.cookieSpots, 2);
  assert.equal(tier.fillLights, 32);
  assert.equal(tier.shadowAtlasTile, 1024);
  // 1024 - 128 reserved - (2 + 1) spots x 7 = 875 vectors -> up to 291 fill lights when a level needs them.
  assert.equal(tier.fillLightsMax, 291);
  assert.deepEqual(warnings, []);
});

test('low GPU limits cut the patterns, shadow and fill pools and warn about each', () => {
  const { tier, warnings } = clampTier(RENDER_TIERS.high, { maxTextures: 10, maxFragmentUniforms: 224, materialUnits: 5 });
  assert.equal(tier.shadowLights, 1, '10 units - 5 for materials - 2 for the flashlight (shadow and lens) - 2 for the shadow atlas');
  assert.equal(tier.cookieSpots, 0, 'patterns go first');
  assert.equal(tier.shadowAtlasTile, 1024, 'the atlas stays: its lights cost no texture units');
  // 224 - 128 reserved - (1 + 1) spots x 7 = 82 vectors -> 27 point lights.
  assert.equal(tier.fillLights, 27);
  assert.equal(tier.fillLightsMax, 27);
  assert.equal(warnings.length, 3);
  assert.match(warnings[0]!, /light patterns 2 -> 0/);
  assert.match(warnings[1]!, /shadow lights 2 -> 1/);
  assert.match(warnings[2]!, /fill lights 32 -> 27/);
  assert.equal(RENDER_TIERS.high.shadowLights, 2, 'the table itself is untouched');
});

test('light patterns are cut before shadow lights when texture units run short', () => {
  // 16 units, 9 for the heaviest material, 2 for the flashlight, 2 for the atlas: 3 left for 2 shadow lights and their patterns.
  const { tier, warnings } = clampTier(RENDER_TIERS.high, { maxTextures: 16, maxFragmentUniforms: 1024, materialUnits: 9 });
  assert.equal(tier.shadowLights, 2);
  assert.equal(tier.cookieSpots, 1);
  assert.deepEqual(warnings.map((w) => w.split(':')[0]), ['light patterns 2 -> 1']);
  assert.equal(RENDER_TIERS.medium.cookieSpots, 1);
  assert.equal(RENDER_TIERS.low.cookieSpots, 0);
});

test('material units count the maps a material binds, plus the scene environment', () => {
  const tex = {};
  assert.equal(materialTextureUnits({ map: tex, normalMap: tex, roughnessMap: tex, metalnessMap: tex, envMapIntensity: 1 }, true), 5);
  assert.equal(materialTextureUnits({ map: tex, envMapIntensity: 1 }, false), 1);
  assert.equal(materialTextureUnits({ map: tex }, true), 1, 'an unlit material samples no environment');
});

test('clearcoat maps count: the Juggernaut\'s face material needs 8 units, like the heaviest materials, so High is unchanged', () => {
  // The face material as GLTFLoader builds it from the shipped GLB (headless tests cannot decode its images).
  const buf = readFileSync(new URL('../../public/assets/models/infected/monster_juggernaut.glb', import.meta.url));
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')) as {
    materials: Array<{ name: string; pbrMetallicRoughness?: Record<string, unknown>; normalTexture?: unknown; occlusionTexture?: unknown; emissiveTexture?: unknown; extensions?: Record<string, Record<string, unknown>> }>;
  };
  const details = json.materials.find((m) => m.name === 'details')!;
  const tex = new THREE.Texture();
  const m = new THREE.MeshPhysicalMaterial({ clearcoat: 1 });
  if (details.pbrMetallicRoughness?.baseColorTexture) m.map = tex;
  if (details.pbrMetallicRoughness?.metallicRoughnessTexture) m.roughnessMap = m.metalnessMap = tex;
  if (details.normalTexture) m.normalMap = tex;
  if (details.occlusionTexture) m.aoMap = tex;
  if (details.emissiveTexture) m.emissiveMap = tex;
  const cc = details.extensions?.['KHR_materials_clearcoat'] ?? {};
  if (cc.clearcoatTexture) m.clearcoatMap = tex;
  if (cc.clearcoatNormalTexture) m.clearcoatNormalMap = tex;
  if (cc.clearcoatRoughnessTexture) m.clearcoatRoughnessMap = tex;
  assert.ok(m.clearcoatNormalMap, 'the face material binds a clearcoat normal map');
  // map, normal, roughness, metalness, ao, clearcoat normal, the scene environment and dfgLUT.
  assert.equal(materialTextureUnits(m, true), 8);
  const high = clampTier(RENDER_TIERS.high, { maxTextures: 16, maxFragmentUniforms: 1024, materialUnits: 8 }).tier;
  assert.equal(high.shadowLights, 2, 'High keeps its 2 native shadow lights');
  assert.equal(high.cookieSpots, 2, 'and both light patterns');
});

test('a standard material also binds the DFG lookup table (r187), as the linked program shows', () => {
  const m = new THREE.MeshStandardMaterial({ map: new THREE.Texture(), normalMap: new THREE.Texture(), roughnessMap: new THREE.Texture(), metalnessMap: new THREE.Texture(), aoMap: new THREE.Texture() });
  // map, aoMap, normal, roughness, metalness, the scene environment and dfgLUT: 7, as steelBrushed links in the game.
  assert.equal(materialTextureUnits(m, true), 7);
  assert.equal(materialTextureUnits(new THREE.MeshBasicMaterial({ map: new THREE.Texture() }), true), 1);
  // The game's heaviest materials (hull plates, lab decals) then reach 8: High on a 16-unit GPU fits 2 native shadow
  // lights with both patterns, 2 units for the flashlight and 2 for the shadow atlas, exactly.
  const { tier, warnings } = clampTier(RENDER_TIERS.high, { maxTextures: 16, maxFragmentUniforms: 1024, materialUnits: 8 });
  assert.equal(tier.shadowLights + tier.cookieSpots + 8 + 2 + 2, 16);
  assert.equal(tier.shadowLights, 2);
  assert.equal(tier.cookieSpots, 2);
  assert.equal(warnings.length, 0);
});

test('post passes follow the tier: AO on High, volumetric fog, bloom and SMAA on Medium and High, off on Low', () => {
  const bloom = { name: 'bloom' } as unknown as Effect;
  const grade = { name: 'grade' } as unknown as Effect;
  const toneMapping = { name: 'toneMapping' } as unknown as Effect;
  const builds: string[][] = [];
  let fogQuality = 'high';
  const t = {
    ao: { enabled: true },
    volumetricFog: { setQuality(q: string) { fogQuality = q; } },
    smaa: { enabled: true, renderToScreen: true },
    main: {
      renderToScreen: false,
      bloomOn: true as boolean | null,
      setEffectList(effects: Effect[]) {
        builds.push(effects.map((e) => e.name));
      },
    },
    effects: { bloom, grade, toneMapping },
  };
  const state = () => [t.ao.enabled, fogQuality, t.main.bloomOn, t.smaa.enabled, t.main.renderToScreen];

  applyPostTier(t, 'low');
  assert.deepEqual(state(), [false, 'off', false, false, true], 'Low: no AO, volumetric fog, bloom or SMAA, and the merged pass draws to the screen');
  assert.deepEqual(builds, [['grade', 'toneMapping']], 'Low builds the merged pass without bloom');
  applyPostTier(t, 'medium');
  assert.deepEqual(state(), [false, 'medium', true, true, false]);
  assert.deepEqual(builds.at(-1), ['bloom', 'grade', 'toneMapping'], 'bloom comes back first, so the grade covers the glow');
  applyPostTier(t, 'high');
  assert.deepEqual(state(), [true, 'high', true, true, false]);
  assert.equal(builds.length, 2, 'Medium to High keeps bloom, so the pass is not rebuilt (no recompile)');
});
