import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import priyaTurned from '../data/cast/priya/turned.json' with { type: 'json' };
import { loadTurnedBodies } from '../data/types/turnedBody.ts';
import type { PreparedBodyModel } from './bodyModel.ts';
import { bodyModelDef, BodyModelLibrary, validateBodyModelTable } from './bodyModelLibrary.ts';
import { necromorphModel } from './blade/bladeTestKit.ts';
import { loadMainCast } from './castModelTestKit.ts';

/** openspec ep04-priya-blade-arm task 1.2 (design D4): bodies joined from two models, as data and in the library. */

const TABLE = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');

/** The game's table with only Priya and the creature, whose fetches succeed unless `missing` names them. */
async function library(missing: string[] = []): Promise<{ lib: BodyModelLibrary; warns: string[] }> {
  const warns: string[] = [];
  const models: Record<string, PreparedBodyModel> = { priya: await loadMainCast('priya'), necromorph: await necromorphModel() };
  const lib = new BodyModelLibrary({ priya: TABLE['priya']!, necromorph: TABLE['necromorph']! }, {
    loader: async () => ({
      loadAsync: async (url) => {
        const id = url === TABLE['priya']!.url ? 'priya' : 'necromorph';
        if (missing.includes(id)) throw new Error('404');
        const scene = new THREE.Group();
        scene.name = id;
        return { scene };
      },
    }),
    prepare: (root) => models[root.name]!,
    info: () => undefined,
    warn: (m) => warns.push(m),
  });
  return { lib, warns };
}

test('priya_arm is there once both its models are, and is made once', async () => {
  const { lib, warns } = await library();
  assert.equal(lib.state('priya_arm'), 'absent');
  assert.equal(lib.get('priya_arm'), undefined);
  await lib.ensure('priya');
  assert.equal(lib.get('priya_arm'), undefined, 'not before the creature is ready');
  await lib.ensure('priya_arm');
  assert.equal(lib.state('priya_arm'), 'ready');
  const body = lib.get('priya_arm')!;
  assert.ok(body.bladeTips?.L);
  assert.equal(lib.get('priya_arm'), body);
  assert.notEqual(lib.get('priya'), body, "Priya's own body is still hers");
  assert.equal(bodyModelDef(lib, 'priya_arm')?.gender, 'f', 'it moves as its base does');
  assert.deepEqual(warns, []);
  lib.release('necromorph');
  assert.equal(lib.get('priya_arm'), undefined, 'it goes with its donor, whose textures are gone');
});

test('a joined body frees the textures painted for it, and none of its sources\'', async () => {
  const { lib } = await library();
  await lib.ensure('priya_arm');
  const body = lib.get('priya_arm')!;
  const freed: string[] = [];
  const texture = (name: string, joined: boolean): THREE.Texture => {
    const t = new THREE.Texture();
    t.userData['joined'] = joined;
    t.addEventListener('dispose', () => freed.push(name));
    return t;
  };
  // Blood is only painted in a browser: stand-ins for a painted copy and a shared texture.
  const [a, b] = Object.keys(body.surfaces) as [string, string];
  body.surfaces[a] = { ...body.surfaces[a]!, map: texture('painted', true) };
  body.surfaces[b] = { ...body.surfaces[b]!, map: texture('shared', false) };
  lib.release('priya_arm');
  assert.deepEqual(freed, ['painted']);
  assert.ok(lib.get('priya'), 'her own body stays');
});

test('without the creature the body is hers unchanged, with one warning that names it', async () => {
  const { lib, warns } = await library(['necromorph']);
  await lib.ensure('priya_arm');
  warns.length = 0; // the load's own report
  assert.equal(lib.state('priya_arm'), 'ready');
  assert.equal(lib.get('priya_arm'), lib.get('priya'));
  lib.get('priya_arm');
  assert.equal(warns.length, 1);
  assert.match(warns[0]!, /priya_arm.*necromorph/);
});

test('without her own model there is no body (her stand-in), with one warning that names it', async () => {
  const { lib, warns } = await library(['priya']);
  await lib.ensure('priya_arm');
  warns.length = 0;
  assert.equal(lib.state('priya_arm'), 'failed');
  assert.equal(lib.get('priya_arm'), undefined);
  lib.get('priya_arm');
  assert.equal(warns.length, 1);
  assert.match(warns[0]!, /priya_arm: priya /);
});

test('a turned-body file that names an unknown joint or model fails loading, naming it', () => {
  const load = (change: object): unknown => loadTurnedBodies({ priya_arm: { ...priyaTurned.priya_arm, ...change } }, bodyModelsJson, 'turned.json');
  assert.doesNotThrow(() => load({}));
  assert.throws(() => load({ joints: ['upperArm_L', 'elbow_L'] }), /priya_arm.*unknown joint "elbow_L"/);
  assert.throws(() => load({ donor: 'slasher' }), /priya_arm > donor: unknown body model "slasher"/);
  assert.throws(() => load({ base: 'pria' }), /priya_arm > base: unknown body model "pria"/);
  assert.throws(() => load({ joints: ['upperArm_L', 'foreArm_L'] }), /"foreArm_L" is taken without "hand_L"/);
  assert.throws(() => load({ whiteEye: 'left' }), /priya_arm > whiteEye: expected "L" or "R"/);
  assert.throws(() => loadTurnedBodies({ priya: priyaTurned.priya_arm }, bodyModelsJson, 'turned.json'), /"priya" is already a body model/);
});
