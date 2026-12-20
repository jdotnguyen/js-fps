import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { isFlatColor, takesWorldUvs, withVertexColors } from './merge.ts';
import { floorPolish, patina, wipedGlass, wornPaint, wornWax } from './wornFinish.ts';

test('wear is local to the selected finish and shared across its room batches', () => {
  const original = new THREE.MeshStandardMaterial({ map: new THREE.Texture(), roughnessMap: new THREE.Texture() });
  original.map!.wrapS = THREE.RepeatWrapping;
  const map = original.map, roughness = original.roughnessMap;
  const wall = wornPaint(original), floor = wornWax(original);
  assert.equal(wall, wornPaint(original));
  assert.equal(floor, wornWax(original));
  assert.notEqual(wall.map, map);
  assert.notEqual(floor.roughnessMap, roughness);
  assert.equal(original.map, map);
  assert.equal(original.roughnessMap, roughness);
  assert.equal(floor.map, map);
  assert.ok(takesWorldUvs(wall) && takesWorldUvs(floor));

  const glass = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false });
  const pane = wipedGlass(glass);
  assert.equal(glass.alphaMap, null);
  assert.equal(pane, wipedGlass(glass));
  assert.equal(pane.depthWrite, false);
  assert.equal(takesWorldUvs(pane), false);
});

test('fine relief shares maps across batches, survives AO merging and leaves other finishes alone', () => {
  const source = new THREE.MeshStandardMaterial();
  source.userData.flat = true;
  const vinyl = patina(source, 'vinyl');
  const trim = patina(source, 'trim');
  assert.equal(vinyl, patina(source, 'vinyl'));
  assert.notEqual(vinyl, trim);
  assert.equal(isFlatColor(source), true);
  assert.equal(isFlatColor(vinyl), false);
  assert.ok(vinyl.normalMap && vinyl.roughnessMap);
  assert.equal(vinyl.normalMap, trim.normalMap);
  assert.equal(vinyl.roughnessMap, trim.roughnessMap);
  const floor = patina(source, 'floor'), ceiling = patina(source, 'ceiling');
  assert.equal(floor.roughnessMap, floorPolish(), 'reflected light samples the same scuffs as the floor');
  assert.notEqual(vinyl.normalMap, floor.normalMap);
  assert.equal(floor.normalMap!.source, ceiling.normalMap!.source);
  assert.notEqual(floor.normalMap!.repeat, ceiling.normalMap!.repeat);
  const merged = withVertexColors(vinyl);
  assert.ok(merged instanceof THREE.MeshStandardMaterial && takesWorldUvs(merged));
  assert.equal(merged.normalMap, vinyl.normalMap);
  assert.notEqual(merged.customProgramCacheKey(), source.customProgramCacheKey());
  assert.equal(merged.customProgramCacheKey(), vinyl.customProgramCacheKey());
});

test('the room merge preserves the finish parameters and both shader stages use the bevel mask', () => {
  function compile(material: THREE.Material) {
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} as Record<string, THREE.IUniform> };
    material.onBeforeCompile(shader as never, {} as never);
    assert.match(shader.vertexShader, /vBevel\s*=/);
    assert.match(shader.fragmentShader, /smoothstep\([^)]*vBevel/);
    const response = shader.uniforms.uFinish?.value;
    assert.ok(response instanceof THREE.Vector3 && response.toArray().every(Number.isFinite));
    return response;
  }
  const source = new THREE.MeshStandardMaterial();
  for (const kind of ['vinyl', 'wood', 'wall', 'trim', 'floor', 'ceiling'] as const) {
    const material = patina(source, kind);
    assert.deepEqual(compile(withVertexColors(material)), compile(material));
  }
});
