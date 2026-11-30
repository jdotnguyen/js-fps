import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ShadowAtlas, TEXELS_PER_LIGHT, atlasShadow, atlasSide, installShadowAtlas, shadowAtlasInstalled, tileCell, MAX_ATLAS_TILES } from './shadowAtlas.ts';
import { stubAtlasRenderer } from './testing/stubAtlasRenderer.ts';

// render-lighting spec "Shadow lights on High are not capped": one depth atlas and one light-data texture shared by
// every lit material, so the number of shadowed lights costs no texture units and changes no program.

test('installing patches the lit shaders once, after three\'s spot lights, and shares one atlas uniform', () => {
  const { renderer } = stubAtlasRenderer();
  assert.ok(installShadowAtlas(renderer));
  assert.ok(installShadowAtlas(stubAtlasRenderer().renderer), 'a second renderer only prepares its placeholder');
  assert.ok(shadowAtlasInstalled());
  const frag = THREE.ShaderChunk.lights_fragment_begin;
  assert.equal(frag.split('// shadow-atlas lights').length, 2, 'the loop is inserted exactly once');
  assert.ok(frag.indexOf('// shadow-atlas lights') > frag.indexOf('spotLights[ i ]'), 'after the spot-light loop');
  assert.ok(frag.indexOf('// shadow-atlas lights') < frag.indexOf('NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )'), 'before the sun lights');
  assert.match(THREE.ShaderChunk.lights_pars_begin, /uniform AtlasShadow atlasShadow;/);
  assert.match(THREE.ShaderChunk.lights_pars_begin, /defined\( STANDARD \) \|\| defined\( LAMBERT \) \|\| defined\( PHONG \) \|\| defined\( TOON \)/, 'only the built-in lit materials');
  const libs = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>;
  for (const lib of ['standard', 'physical', 'lambert', 'phong', 'toon']) {
    const uniforms = libs[lib]!.uniforms;
    assert.equal(uniforms['atlasShadow']?.value, atlasShadow, `${lib} carries the shared atlas`);
    // Every program clones its lib's uniforms; the atlas struct is a plain object, so each clone keeps the same one.
    assert.equal(THREE.UniformsUtils.clone(uniforms)['atlasShadow']?.value, atlasShadow, `${lib} clones share it`);
  }
  assert.ok((atlasShadow.map as THREE.DepthTexture).isDepthTexture, 'a real depth texture is bound before any atlas exists');
  assert.equal((atlasShadow.map as THREE.DepthTexture).compareFunction, THREE.LessEqualCompare, 'with a hardware compare, as a shadow sampler needs');
});

test('the atlas lays tiles on the smallest square grid and caps it', () => {
  assert.equal(atlasSide(1), 1);
  assert.equal(atlasSide(4), 2);
  assert.equal(atlasSide(5), 3);
  assert.equal(atlasSide(1000), Math.ceil(Math.sqrt(MAX_ATLAS_TILES)));
  assert.deepEqual(tileCell(4, 3), { col: 1, row: 1 });
  const atlas = new ShadowAtlas(1024, 5);
  assert.equal(atlas.capacity, 9);
  assert.equal(atlas.size, 3072);
  assert.equal(atlas.grow(4), false, 'never shrinks');
  assert.equal(atlas.grow(10), true);
  assert.equal(atlas.capacity, 16);
  atlas.dispose();
});

test('a packed light carries its position, cone, colour, shadow matrix and tile', () => {
  const atlas = new ShadowAtlas(512, 4);
  const light = new THREE.SpotLight(0xff8040, 3, 9, Math.PI / 4, 0.5, 2);
  light.position.set(2, 3.5, -4);
  light.target.position.set(2, -0.5, -4);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 2;
  light.shadow.intensity = 0.75;
  atlas.bindLight(light, 3);
  atlas.beginPack();
  atlas.pack(light, 3);
  atlas.endPack();
  assert.equal(atlasShadow.count, 1, 'the lit shaders loop over one light');
  assert.equal(atlasShadow.tileTexel, 1 / 512);
  const d = atlasShadow.data.image.data as Float32Array;
  assert.equal(atlasShadow.data.image.width, TEXELS_PER_LIGHT);
  const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-5;
  assert.deepEqual([...d.slice(0, 4)], [2, 3.5, -4, 9], 'world position and range');
  assert.ok(near(d[4]!, 0) && near(d[5]!, 1) && near(d[6]!, 0), 'direction from the target to the light, as three passes it');
  assert.ok(near(d[8]!, light.color.r * 3) && near(d[9]!, light.color.g * 3) && near(d[10]!, light.color.b * 3), 'colour times intensity');
  assert.ok(near(d[11]!, Math.cos(Math.PI / 4)), 'cone cosine');
  assert.ok(near(d[12]!, Math.cos((Math.PI / 4) * 0.5)), 'penumbra cosine');
  assert.ok(near(d[13]!, -0.0005) && near(d[14]!, 0.03) && near(d[15]!, 0.75), 'bias, normal bias, shadow fade');
  assert.deepEqual([...d.slice(16, 20)], [0.5, 0.5, 0.5, 2], 'tile 3 of a 2 x 2 grid: offset, scale, PCF radius');
  // The shadow matrix maps the point under the light to the middle of its tile's depth range.
  const m = new THREE.Matrix4().fromArray(d, 20);
  const p = new THREE.Vector4(2, 0, -4, 1).applyMatrix4(m);
  // (Three nudges a straight-down shadow camera's look direction by 1e-4, so allow for it.)
  assert.ok(Math.abs(p.x / p.w - 0.5) < 1e-3 && Math.abs(p.y / p.w - 0.5) < 1e-3, 'straight below the light is the tile centre');
  atlas.hide();
  assert.equal(atlasShadow.count, 0, 'a side view lights nothing from the atlas');
  atlas.dispose();
});

test('a frame draws only the tiles that asked for a pass, each clearing only its own tile', () => {
  const { renderer, log } = stubAtlasRenderer();
  const atlas = new ShadowAtlas(256, 4);
  const lights = [0, 1, 2].map((tile) => {
    const light = new THREE.SpotLight(0xffffff, 1, 8, 1, 0.5, 2);
    atlas.bindLight(light, tile);
    return { light, tile };
  });
  lights[0]!.light.shadow.needsUpdate = true;
  lights[2]!.light.shadow.needsUpdate = true;
  const clear = renderer.clear;
  renderer.shadowMap.needsUpdate = true;
  atlas.render(renderer, new THREE.Scene(), new THREE.PerspectiveCamera(), lights);
  assert.equal(atlas.redraws, 2);
  assert.deepEqual(log.passes.map((p) => p.light), [lights[0]!.light, lights[2]!.light]);
  assert.deepEqual(log.passes.map((p) => p.scissor), [[0, 0, 256, 256], [0, 256, 256, 256]], 'tiles 0 and 2 of a 2 x 2 grid');
  for (const i of [0, 2]) assert.equal(lights[i]!.light.shadow.map?.width, 512, 'each drawn tile light draws into the one atlas');
  assert.equal(renderer.clear, clear, 'the renderer gets its own clear back');
  assert.equal(renderer.shadowMap.needsUpdate, true, "the frame's own shadow pass is still due");
  // Three sizes the map to mapSize x frame extents and draws the tile's viewport.
  const shadow = lights[2]!.light.shadow;
  assert.deepEqual(shadow.mapSize.toArray(), [256, 256]);
  assert.deepEqual(shadow.getFrameExtents().toArray(), [2, 2]);
  assert.deepEqual(shadow.getViewport(0).toArray(), [0, 1, 1, 1]);
  log.passes.length = 0;
  atlas.render(renderer, new THREE.Scene(), new THREE.PerspectiveCamera(), lights);
  assert.equal(log.passes.length, 0, 'nothing due, nothing drawn');
  atlas.dispose();
});
