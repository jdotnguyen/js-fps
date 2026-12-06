import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareBodyModel } from './bodyModel.ts';
import { prepareOptionsFor, validateBodyModelTable } from './bodyModelLibrary.ts';
import { loadWithoutTextures, makeLib } from './castModelTestKit.ts';
import { Humanoid } from './humanoid.ts';
import { ctx } from '../ai/enemyTestKit.ts';
import { validate } from '../core/validate.ts';
import table from '../data/body-models.json' with { type: 'json' };

// ep02-audit-fixes D8: a body model can leave out meshes drawn with named materials (Petrakis's syringe). Every named
// material must be one the model has, and a body of that model must draw none of them.

const models = validate(validateBodyModelTable, table, 'body-models.json');

test('every dropped material is one its model has, and no body of the model draws it', async () => {
  const dropping = Object.entries(models).filter(([, def]) => def.dropMaterials?.length);
  assert.ok(dropping.length > 0, 'some model drops a material');
  for (const [id, def] of dropping) {
    const url = new URL(`../../public/${def.url}`, import.meta.url);
    const all = new Set<string>();
    (await loadWithoutTextures(url)).traverse((o) => {
      const m = (o as { material?: { name: string } | Array<{ name: string }> }).material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) all.add(x.name);
    });
    for (const name of def.dropMaterials!) assert.ok(all.has(name), `${id}: no material "${name}"`);
    const lib = makeLib({ [id]: prepareBodyModel(await loadWithoutTextures(url), prepareOptionsFor(def)) });
    const body = new Humanoid({ seed: `drop-${id}`, outfit: 'lab', role: 'npc', model: id }, { ...ctx(), bodyModels: lib });
    const drawn = body.surfaceMaterials().map((m) => m.name.replace(/^humanoid-surface:/, ''));
    for (const name of def.dropMaterials!) assert.ok(!drawn.includes(name), `${id} still draws "${name}"`);
    assert.ok(drawn.length > 0, `${id} draws its other surfaces`);
    body.dispose();
  }
});
