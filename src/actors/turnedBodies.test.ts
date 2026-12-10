import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import priyaTurned from '../data/cast/priya/turned.json' with { type: 'json' };
import { loadTurnedBodies, turnedChain } from '../data/types/turnedBody.ts';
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

// --- a stage built on a stage (openspec ep04-priya-torn-chest tasks 1.2 and 1.3, design D2)

/** Stand-ins for the textures a browser paints: `mark` puts one on a surface, and `freed` lists each as it is disposed. */
function paintedTextures(): { freed: string[]; mark: (body: PreparedBodyModel, surface: string, name: string) => void } {
  const freed: string[] = [];
  return {
    freed,
    mark: (body, surface, name) => {
      const t = new THREE.Texture();
      t.userData['joined'] = true;
      t.addEventListener('dispose', () => freed.push(name));
      body.surfaces[surface] = { ...body.surfaces[surface]!, map: t };
    },
  };
}

const [SHIRT, LEGS] = ['Rolled_sleeves_shirt', 'Std_Skin_Leg'] as const;

/** Both stages joined, the first with a painted shirt and legs, the second with a shirt of its own. */
async function bothStages(): Promise<{ lib: BodyModelLibrary; freed: string[] }> {
  const { lib } = await library();
  const { freed, mark } = paintedTextures();
  await lib.ensure('priya_arm');
  const arm = lib.get('priya_arm')!;
  mark(arm, SHIRT, 'arm shirt');
  mark(arm, LEGS, 'arm legs');
  await lib.ensure('priya_chest');
  const chest = lib.get('priya_chest')!;
  assert.equal(chest.surfaces[LEGS], arm.surfaces[LEGS], 'the second stage wears the first one\'s legs, not a copy');
  mark(chest, SHIRT, 'chest shirt');
  return { lib, freed };
}

test('priya_chest is built on priya_arm, and moves and fights as the body it all started from', async () => {
  const { lib, warns } = await library();
  assert.equal(lib.state('priya_chest'), 'absent');
  await lib.ensure('priya_chest');
  assert.equal(lib.state('priya_chest'), 'ready');
  const chest = lib.get('priya_chest')!;
  const arm = lib.get('priya_arm')!;
  assert.equal(lib.get('priya_chest'), chest, 'made once');
  assert.notEqual(chest, arm);
  assert.equal(chest.bladeTips?.L, arm.bladeTips?.L);
  assert.equal(chest.handBones, arm.handBones, 'the same long fingers');
  assert.equal(bodyModelDef(lib, 'priya_chest'), TABLE['priya']);
  assert.ok(turnedChain(lib.turned, 'priya_chest').find((t) => t.arm)?.arm, 'it has a blade arm to move');
  assert.deepEqual(warns, []);
});

test('freeing the second stage leaves the first its textures', async () => {
  const { lib, freed } = await bothStages();
  const arm = lib.get('priya_arm');
  lib.release('priya_chest');
  assert.deepEqual(freed, ['chest shirt']);
  assert.equal(lib.get('priya_arm'), arm);
});

test('freeing the first stage, a source or the whole library takes the second with it, and frees nothing twice', async () => {
  for (const free of [(l: BodyModelLibrary) => l.release('priya_arm'), (l: BodyModelLibrary) => l.release('necromorph'), (l: BodyModelLibrary) => l.release('priya'), (l: BodyModelLibrary) => l.dispose()]) {
    const { lib, freed } = await bothStages();
    free(lib);
    assert.deepEqual(freed.sort(), ['arm legs', 'arm shirt', 'chest shirt'], String(free));
  }
});

test('without the creature the second stage is her normal body too, and only one warning is given', async () => {
  const { lib, warns } = await library(['necromorph']);
  await lib.ensure('priya_chest');
  warns.length = 0; // the load's own report
  assert.equal(lib.state('priya_chest'), 'ready');
  assert.equal(lib.get('priya_chest'), lib.get('priya'));
  lib.get('priya_chest');
  assert.equal(warns.length, 1);
  assert.match(warns[0]!, /necromorph/);
});

// --- three stages (openspec ep04-priya-head task 5.4)

/** All three stages joined, each with a shirt of its own, the first with painted legs the others wear too. */
async function threeStages(): Promise<{ lib: BodyModelLibrary; freed: string[] }> {
  const { lib } = await library();
  const { freed, mark } = paintedTextures();
  await lib.ensure('priya_arm');
  mark(lib.get('priya_arm')!, SHIRT, 'arm shirt');
  mark(lib.get('priya_arm')!, LEGS, 'arm legs');
  await lib.ensure('priya_chest');
  mark(lib.get('priya_chest')!, SHIRT, 'chest shirt');
  await lib.ensure('priya_head');
  const head = lib.get('priya_head')!;
  assert.equal(head.surfaces[LEGS], lib.get('priya_arm')!.surfaces[LEGS], 'the third stage wears the first one\'s legs, not a copy');
  mark(head, SHIRT, 'head shirt');
  return { lib, freed };
}

test('freeing the third stage leaves the second its textures', async () => {
  const { lib, freed } = await threeStages();
  const chest = lib.get('priya_chest');
  lib.release('priya_head');
  assert.deepEqual(freed, ['head shirt']);
  assert.equal(lib.get('priya_chest'), chest);
});

test('freeing the first stage, a source or the whole library takes all three, and frees nothing twice', async () => {
  for (const free of [(l: BodyModelLibrary) => l.release('priya_arm'), (l: BodyModelLibrary) => l.release('necromorph'), (l: BodyModelLibrary) => l.release('priya'), (l: BodyModelLibrary) => l.dispose()]) {
    const { lib, freed } = await threeStages();
    free(lib);
    assert.deepEqual(freed.sort(), ['arm legs', 'arm shirt', 'chest shirt', 'head shirt'], String(free));
  }
});

test('without the creature the third stage is her normal body too, and only one warning is given', async () => {
  const { lib, warns } = await library(['necromorph']);
  await lib.ensure('priya_head');
  warns.length = 0; // the load's own report
  assert.equal(lib.state('priya_head'), 'ready');
  assert.equal(lib.get('priya_head'), lib.get('priya'));
  lib.get('priya_head');
  assert.equal(warns.length, 1);
  assert.match(warns[0]!, /necromorph/);
});

test('a stage with an unknown base, built on itself or adding nothing fails loading, naming it', () => {
  const load = (chest: object, arm: object = {}): unknown => loadTurnedBodies({ priya_arm: { ...priyaTurned.priya_arm, ...arm }, priya_chest: { ...priyaTurned.priya_chest, ...chest } }, bodyModelsJson, 'turned.json');
  assert.doesNotThrow(() => load({}));
  assert.throws(() => load({ base: 'priya_leg' }), /priya_chest > base: unknown body model "priya_leg"/);
  assert.throws(() => load({ donor: 'priya_arm' }), /priya_chest > donor: unknown body model "priya_arm"/);
  assert.throws(() => load({}, { base: 'priya_chest' }), /priya_arm > base: is built on itself: priya_arm > priya_chest > priya_arm/);
  assert.throws(() => load({ opening: undefined }), /priya_chest: adds nothing to its base/);
});
