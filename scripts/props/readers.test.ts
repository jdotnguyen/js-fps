import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Document } from '@gltf-transform/core';
import { KHRMaterialsPBRSpecularGlossiness } from '@gltf-transform/extensions';
import { Float32BufferAttribute } from 'three';
import { fbxTexcoords, findMaps, readSource } from './readers.ts';
import { addBox, fbxFixture, tempDir, writeGlb, writePng } from './testFixtures.ts';

test('reads a GLB and maps its metal-rough and occlusion channels', async () => {
  const doc = new Document();
  doc.createBuffer();
  const tex = doc.createTexture('mr').setImage(new Uint8Array([1, 2, 3])).setMimeType('image/png');
  const m = doc.createMaterial('paint').setMetallicRoughnessTexture(tex).setOcclusionTexture(tex);
  doc.createScene().addChild(doc.createNode('box').setMesh(addBox(doc, 'box', [0, 0, 0], [1, 1, 1], m)));
  const path = await writeGlb(doc, tempDir(), 'box.glb');
  const { doc: read, maps } = await readSource(path);
  const mat = read.getRoot().listMaterials()[0]!;
  const set = maps.get(mat)!;
  assert.equal(set.roughness?.channel, 'G');
  assert.equal(set.metalness?.channel, 'B');
  assert.equal(set.ao?.channel, 'R');
  assert.equal(set.normalDx, false);
});

test('a spec-gloss material is read as metal-rough: its diffuse is the colour, not metal, rough as 1 - gloss', async () => {
  const doc = new Document();
  doc.createBuffer();
  const diffuse = doc.createTexture('diffuse').setImage(new Uint8Array([1, 2, 3])).setMimeType('image/png');
  const ext = doc.createExtension(KHRMaterialsPBRSpecularGlossiness);
  const sg = ext.createPBRSpecularGlossiness().setDiffuseFactor([0.5, 0.6, 0.7, 1]).setDiffuseTexture(diffuse).setGlossinessFactor(0.3);
  const m = doc.createMaterial('phone').setExtension('KHR_materials_pbrSpecularGlossiness', sg);
  doc.createScene().addChild(doc.createNode('box').setMesh(addBox(doc, 'box', [0, 0, 0], [1, 1, 1], m)));
  const { doc: read, maps } = await readSource(await writeGlb(doc, tempDir(), 'phone.glb'));
  const mat = read.getRoot().listMaterials()[0]!;
  assert.equal(mat.getExtension('KHR_materials_pbrSpecularGlossiness'), null);
  assert.deepEqual(mat.getBaseColorFactor(), [0.5, 0.6, 0.7, 1]);
  assert.equal(mat.getMetallicFactor(), 0);
  assert.ok(Math.abs(mat.getRoughnessFactor() - 0.7) < 1e-6);
  assert.ok(maps.get(mat)!.color, 'the diffuse map becomes the colour map');
});

test('FBX UVs change vertical origin once and preserve tiling outside the unit square', () => {
  const uv = new Float32BufferAttribute([0.25, 0, 0.5, 0.75, 1, 1.5], 2);
  assert.deepEqual([...fbxTexcoords(uv)], [0.25, 1, 0.5, 0.25, 1, -0.5]);
  assert.equal(uv.getY(0), 0);
});

test('finds FBX maps by suffix, including a DirectX normal', () => {
  const dir = tempDir();
  for (const f of ['Thing_Base_Color.png', 'Thing_Normal_DirectX.png', 'Thing_Roughness.png', 'Thing_Metallic.png', 'Thing_Height.png']) writePng(dir, f);
  assert.deepEqual(findMaps(dir), {
    color: 'Thing_Base_Color.png',
    normal: 'Thing_Normal_DirectX.png',
    normalDx: true,
    roughness: 'Thing_Roughness.png',
    metalness: 'Thing_Metallic.png',
  });
  const gl = tempDir();
  writePng(gl, 'Can_Normal.png');
  assert.deepEqual(findMaps(gl), { normal: 'Can_Normal.png', normalDx: false });
});

test('reads the CC0 water barrel FBX without a DOM, with its maps from the folder', async () => {
  const [dir, path] = fbxFixture();
  for (const f of ['Water_Barrel_Base_Color.png', 'Water_Barrel_Normal_DirectX.png', 'Water_Barrel_Roughness.png', 'Water_Barrel_Metallic.png']) writePng(dir, f);
  const { doc, maps } = await readSource(path);
  const root = doc.getRoot();
  const tris = root.listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices()!.getCount() / 3, 0);
  assert.equal(tris, 384);
  assert.ok(root.listNodes().some((n) => n.getName() === 'Water_Barrel'), root.listNodes().map((n) => n.getName()).join(','));
  const set = maps.get(root.listMaterials()[0]!)!;
  assert.equal(set.color?.getURI(), 'Water_Barrel_Base_Color.png');
  assert.equal(set.normalDx, true);
  assert.equal(set.roughness?.texture.getURI(), 'Water_Barrel_Roughness.png');
  assert.equal(set.ao, null);
});

test('an unsupported source type is an error', async () => {
  await assert.rejects(readSource('thing.obj'), /unsupported source type/);
});
