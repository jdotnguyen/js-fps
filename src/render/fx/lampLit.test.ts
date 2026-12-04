import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lampLitFragment, lampLitOnly } from './lampLit.ts';

// spec scenery-creatures "A scenery creature is lit only by lamps" and "A dark vault is lit only by its own lamps".

const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
const standardFrag = (THREE.ShaderLib as unknown as Record<string, { fragmentShader: string }>)['physical']!.fragmentShader;
const begin = chunks['lights_fragment_begin']!;

test("three's own standard shader takes the patch: no directional light, no indirect light, point and spot lights kept", () => {
  const out = lampLitFragment(standardFrag, begin);
  assert.ok(out, 'the anchors are still in three.js');
  assert.ok(!out.includes('#include <lights_fragment_begin>'), 'the begin chunk is inlined');
  assert.match(out, /bool lampHere = true;/);
  assert.match(out, /getDirectionalLightInfo\( directionalLight, directLight \);\s*if \( lampHere \) directLight\.color = vec3\( 0\.0 \);/);
  assert.ok(out.includes('getPointLightInfo'), 'point lights still light it');
  assert.ok(out.includes('getSpotLightInfo'), 'spot lights still light it');
  assert.ok(!out.includes('lampOutside'), 'no box, no box test');
  const end = out.indexOf('#include <lights_fragment_end>');
  const zero = out.lastIndexOf('irradiance = vec3( 0.0 );', end);
  assert.ok(zero > 0 && zero > out.lastIndexOf('#include <lights_fragment_maps>', end), 'indirect light is zeroed after the env maps, just before it resolves');
});

test('with a box, a point or spot lamp outside it lights nothing', () => {
  const out = lampLitFragment(standardFrag, begin, 'box')!;
  assert.ok(out);
  assert.ok(out.indexOf('bool lampOutside') < out.indexOf('void main() {'), 'the box test is declared before main');
  assert.match(out, /getPointLightInfo\( pointLight, geometryPosition, directLight \);\s*if \( lampHere && lampShut\( pointLight\.position \) \)/);
  assert.match(out, /getSpotLightInfo\( spotLight, geometryPosition, directLight \);\s*if \( lampHere && lampShut\( spotLight\.position \) \)/);
  // The flashlight, carried at the eye, still lights the vault from outside it (its doorway, the hallway).
  assert.match(out, /bool lampShut\( const in vec3 viewPos \) \{\s*return length\( viewPos \) > 0\.80 && lampOutside\( viewPos \);/);
  assert.match(out, /bool lampHere = true;/, 'every fragment');
});

test('inside mode treats only the surface inside the box, so a door keeps its lit face in the next room', () => {
  const out = lampLitFragment(standardFrag, begin, 'inside')!;
  assert.ok(out);
  assert.match(out, /bool lampHere = ! lampOutside\( - vViewPosition \);/);
  assert.ok(standardFrag.includes('varying vec3 vViewPosition;'), 'three still gives the fragment its view position');
});

test('a shader without the anchors is left alone', () => {
  assert.equal(lampLitFragment('void main() {}', begin), null);
  assert.equal(lampLitFragment(standardFrag, 'no directional loop here'), null);
  assert.equal(lampLitFragment(standardFrag, begin.replace('getPointLightInfo', 'pointInfo'), 'box'), null);
});

test('every standard material under the root gets its own lamp-lit copy with no environment; others stay', () => {
  const shared = new THREE.MeshStandardMaterial({ envMapIntensity: 1 });
  const basic = new THREE.MeshBasicMaterial();
  const root = new THREE.Group();
  const a = new THREE.Mesh(new THREE.BoxGeometry(), shared);
  const b = new THREE.Mesh(new THREE.BoxGeometry(), [shared, basic]);
  root.add(a, b);
  lampLitOnly(root);
  const copy = a.material as THREE.MeshStandardMaterial;
  assert.notEqual(copy, shared);
  assert.equal(copy.envMapIntensity, 0);
  assert.match(copy.customProgramCacheKey(), /\|lamp-lit-all$/);
  const mats = b.material as THREE.Material[];
  assert.equal(mats[0], copy, 'one copy per original');
  assert.equal(mats[1], basic, 'an unlit material is untouched');
});

test("a room's copies keep the level's shared originals, and carry the box to the shader", () => {
  const shared = new THREE.MeshStandardMaterial();
  let disposed = false;
  shared.addEventListener('dispose', () => (disposed = true));
  const room = new THREE.Group();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(), shared));
  const box = new THREE.Box3(new THREE.Vector3(90, -0.5, 54), new THREE.Vector3(102, 8, 66));
  lampLitOnly(room, box, true);
  assert.equal(disposed, false, 'other rooms still draw with it');
  const copy = (room.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
  assert.match(copy.customProgramCacheKey(), /\|lamp-lit-box$/);
  const shader = { fragmentShader: standardFrag, vertexShader: '', uniforms: {} as Record<string, { value: unknown }> };
  copy.onBeforeCompile(shader as never, {} as never);
  assert.equal(shader.uniforms['lampBoxMin']!.value, box.min);
  assert.equal(shader.uniforms['lampBoxMax']!.value, box.max);
  assert.ok(shader.fragmentShader.includes('lampShut( pointLight.position )'));
});
