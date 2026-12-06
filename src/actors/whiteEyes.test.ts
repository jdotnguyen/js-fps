import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareBodyModel } from './bodyModel.ts';
import { loadWithoutTextures, makeLib } from './castModelTestKit.ts';
import { Humanoid } from './humanoid.ts';
import { ctx } from '../ai/enemyTestKit.ts';
import { bloodPicks, stainsSurface, type BloodAmount } from './bodyBlood.ts';

const crew = async (file: string) => prepareBodyModel(await loadWithoutTextures(new URL(`../../public/assets/models/crew/${file}.glb`, import.meta.url)));

test('whiteEyes: a procedural body turns its eyes pale in the shader, and back', () => {
  const body = new Humanoid({ seed: 'w', outfit: 'engineer', role: 'enemy' }, ctx());
  const u = (body as unknown as { materials: { uniforms: { uWhiteEyes: { value: number } } } }).materials.uniforms.uWhiteEyes;
  assert.equal(u.value, 0, 'ordinary bodies keep their eyes');
  assert.equal(body.setWhiteEyes(true), true);
  assert.equal(u.value, 1);
  body.setWhiteEyes(false);
  assert.equal(u.value, 0);
  body.dispose();
});

test('whiteEyes: the maintenance bodies whiten their own eyeball surfaces on this body only', async () => {
  const lib = makeLib({ botanist1: await crew('botanist_1'), botanist2: await crew('botanist_2'), botanist3: await crew('botanist_3') });
  for (const model of ['botanist1', 'botanist2', 'botanist3']) {
    const c = { ...ctx(), bodyModels: lib };
    const risen = new Humanoid({ seed: `r-${model}`, outfit: 'engineer', role: 'enemy', model }, c);
    const healthy = new Humanoid({ seed: `h-${model}`, outfit: 'engineer', role: 'npc', model }, c);
    const eyes = (b: Humanoid) => b.surfaceMaterials().filter((m) => /eyeball/.test(m.name));
    assert.ok(eyes(risen).length >= 1, `${model} has eyeball surfaces`);
    const before = eyes(healthy).map((m) => m.color.getHex());
    assert.equal(risen.setWhiteEyes(true), true, model);
    for (const m of eyes(risen)) {
      assert.equal(m.map, null, 'no iris');
      assert.ok(m.color.r > 0.4 && Math.abs(m.color.r - m.color.g) < 0.1 && Math.abs(m.color.g - m.color.b) < 0.1, `${model} eyes are a clouded grey-white`);
      assert.ok(m.roughness >= 0.7, 'no wet glint');
    }
    assert.deepEqual(eyes(healthy).map((m) => m.color.getHex()), before, 'a healthy body of the same model keeps its eyes');
    // A light coat of blood leaves the eyes and mouth alone; a heavy coat stains every surface, as corpses always did, unless
    // the body's eyes are white: then it leaves those clean too.
    for (const m of eyes(risen)) {
      assert.equal(risen.isWhiteEye(m), true, 'the whitened eyeball surfaces are reported');
      assert.equal(stainsSurface(m, 'light', risen.isWhiteEye(m)), false);
      assert.equal(stainsSurface(m, 'heavy', risen.isWhiteEye(m)), false, 'a heavy coat leaves white eyes clean');
    }
    for (const m of eyes(healthy)) {
      assert.equal(healthy.isWhiteEye(m), false);
      assert.equal(stainsSurface(m, 'light', healthy.isWhiteEye(m)), false);
      assert.equal(stainsSurface(m, 'heavy', healthy.isWhiteEye(m)), true, 'without white eyes a heavy coat still stains the eyes');
    }
    // The rest of a white-eyed body is still stained.
    const cloth = risen.surfaceMaterials().filter((m) => !/eye/i.test(m.name) && m.alphaTest <= 0);
    assert.ok(cloth.length > 0);
    for (const m of cloth) assert.equal(stainsSurface(m, 'heavy', risen.isWhiteEye(m)), true);
    // Turning the white eyes off puts them back in the coat's reach.
    risen.setWhiteEyes(false);
    for (const m of eyes(risen)) assert.equal(risen.isWhiteEye(m), false);
    risen.dispose();
    healthy.dispose();
  }
});

test('whiteEyes: a model with its eyes painted into the face reports it cannot change them', async () => {
  const lib = makeLib({ office1: await crew('office_1') });
  const body = new Humanoid({ seed: 'o', outfit: 'crew', role: 'enemy', model: 'office1' }, { ...ctx(), bodyModels: lib });
  assert.equal(body.setWhiteEyes(true), false);
  body.dispose();
});

test('bodyBlood: no coat, on any body, picks a round drop texture', () => {
  for (const amount of ['light', 'heavy'] as BloodAmount[]) {
    const seen = new Set<string>();
    for (let n = 0; n < 400; n++) {
      for (const tex of bloodPicks(`seed-${n}`, amount)) {
        assert.ok(!tex.startsWith('drop_'), `${amount} coat, seed-${n}: ${tex}`);
        seen.add(tex);
      }
    }
    assert.ok(seen.size >= (amount === 'heavy' ? 14 : 10), `${amount} coats use the whole table (${seen.size} textures)`);
    assert.ok(![...seen].some((t) => t.startsWith('pool_')) === (amount === 'light'), 'only a heavy coat has fabric soaks');
  }
});
