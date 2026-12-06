import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedMocapLibrary } from './mocap.ts';
import {
  ACTIVITIES,
  NEUTRAL_CLIPS,
  postureFamily,
  resolveProfile,
  sharedMotionProfiles,
  validateMotionProfiles,
  type MotionProfileFile,
} from './motionProfiles.ts';
import priyaPack from '../data/cast/priya/mocap.json' with { type: 'json' };
import vossPack from '../data/cast/voss/mocap.json' with { type: 'json' };
import bramPack from '../data/cast/bram/mocap.json' with { type: 'json' };
import ruizPack from '../data/cast/ruiz/mocap.json' with { type: 'json' };
import heinsPack from '../data/cast/heins/mocap.json' with { type: 'json' };
import halePack from '../data/cast/hale/mocap.json' with { type: 'json' };
import sungPack from '../data/cast/sung/mocap.json' with { type: 'json' };

// Named characters with clip packs (Priya) need them loaded, as the game does at start (loadMocapPacks). Node needs the JSON
// import attribute, which the bundler's lazy pack import cannot carry, so tests add the pack directly.
sharedMocapLibrary().addPack('priya', priyaPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('voss', vossPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('bram', bramPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('ruiz', ruizPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('heins', heinsPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('hale', halePack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
sharedMocapLibrary().addPack('sung', sungPack as unknown as Parameters<ReturnType<typeof sharedMocapLibrary>['addPack']>[1]);
for (const p of ['priya', 'voss', 'bram', 'ruiz', 'heins', 'hale', 'sung']) sharedMocapLibrary().retainPack(p); // held for the whole file: test bodies come and go

const base = (): Record<string, unknown> => ({
  defaults: { m: 'crew_m', f: 'crew_f' },
  profiles: { crew_m: { gender: 'm' }, crew_f: { gender: 'f' } },
});

function rejects(file: unknown, re: RegExp): void {
  assert.throws(() => validateMotionProfiles(file, 'profiles'), re);
}

test('motion profile table: the game table validates', () => {
  const file = sharedMotionProfiles();
  assert.equal(file.profiles[file.defaults.m]!.gender, 'm');
  assert.equal(file.profiles[file.defaults.f]!.gender, 'f');
});

test('motion profile table: malformed profiles are rejected', () => {
  const unknownActivity = base();
  (unknownActivity['profiles'] as Record<string, unknown>)['x'] = { gender: 'm', clips: { moonwalk: 'walk' } };
  rejects(unknownActivity, /unknown activity "moonwalk"/);

  const unknownFamily = base();
  (unknownFamily['profiles'] as Record<string, unknown>)['x'] = { gender: 'm', holds: { hammock: 'idle' } };
  rejects(unknownFamily, /unknown posture family "hammock"/);

  const unknownParent = base();
  (unknownParent['profiles'] as Record<string, unknown>)['x'] = { gender: 'm', inherits: 'nobody' };
  rejects(unknownParent, /unknown profile "nobody"/);

  const missingGender = base();
  (missingGender['profiles'] as Record<string, unknown>)['x'] = { clips: { walk: 'walk' } };
  rejects(missingGender, /gender/);

  const loop = base();
  Object.assign(loop['profiles'] as Record<string, unknown>, { a: { gender: 'm', inherits: 'b' }, b: { gender: 'm', inherits: 'a' } });
  rejects(loop, /inheritance loop/);

  const wrongDefault = base();
  (wrongDefault['defaults'] as Record<string, unknown>)['f'] = 'crew_m';
  rejects(wrongDefault, /gender "m"/);
});

function table(): MotionProfileFile {
  return validateMotionProfiles(
    {
      defaults: { m: 'crew_m', f: 'crew_f' },
      profiles: {
        crew_m: { gender: 'm', clips: { idle: 'idle_talk' }, style: { tempo: 1.1 } },
        crew_f: { gender: 'f', clips: { walk: 'walk_formal' } },
        hero: { gender: 'f', inherits: 'crew_f', clips: { jog: 'zombie_walk', idle: 'no_such_clip_a' }, style: { fidgetRate: 2 } },
      },
    },
    'test',
  );
}

test('profile resolution: character, then gendered default, then neutral; one warning per missing clip', () => {
  const lib = sharedMocapLibrary();
  const warn = console.warn;
  const warnings: string[] = [];
  console.warn = (msg: string) => warnings.push(msg);
  try {
    const hero = resolveProfile(lib, table(), 'hero', 'm');
    assert.equal(hero.gender, 'f', "a named profile's own gender wins over the body's");
    assert.equal(hero.clips.jog, 'zombie_walk', 'own clip');
    assert.equal(hero.clips.walk, 'walk_formal', 'gendered default fills what the profile leaves out');
    assert.equal(hero.clips.idle, NEUTRAL_CLIPS.idle, 'a missing clip falls through to the neutral clip');
    assert.equal(hero.style.fidgetRate, 2);
    assert.equal(hero.style.tempo, 1, 'the masculine default does not leak into a feminine chain');
    assert.ok(hero.ownClips);
    resolveProfile(lib, table(), 'hero', 'm');
    assert.equal(warnings.filter((w) => w.includes('no_such_clip_a')).length, 1, 'one warning per missing clip');

    const crew = resolveProfile(lib, table(), undefined, 'm');
    assert.equal(crew.profile, 'crew_m');
    assert.equal(crew.clips.idle, 'idle_talk');
    assert.equal(crew.style.tempo, 1.1);
    assert.equal(crew.ownClips, false, 'defaults never count as own clips');

    const unknown = resolveProfile(lib, table(), 'ghost', 'f');
    assert.equal(unknown.profile, 'crew_f', 'an unknown profile falls back to the gendered default');
    assert.equal(warnings.filter((w) => w.includes('"ghost"')).length, 1);

    for (const a of ACTIVITIES) assert.ok(lib.has(hero.clips[a]), `${a} resolves to a clip the library has`);
  } finally {
    console.warn = warn;
  }
});

test('profile resolution: formal crew walk unless a profile names a walk (the default walk pools give way to it)', () => {
  const lib = sharedMocapLibrary();
  const file = sharedMotionProfiles();
  assert.equal(resolveProfile(lib, file, undefined, 'm', true).clips.walk, 'walk_formal');
  assert.equal(resolveProfile(lib, file, undefined, 'm', true, undefined, false, 0.9).clips.walk, 'walk_formal');
  assert.match(resolveProfile(lib, file, undefined, 'm', true).clips.jog, /^crew_m_jog_/, 'formal crew still run from the pool');
  assert.equal(resolveProfile(lib, file, undefined, 'm').clips.walk, 'crew_m_walk_a', 'no pick: the first take');
});

test('posture families group authored pose variants', () => {
  assert.equal(postureFamily('lean_back_mug_drink'), 'lean_back');
  assert.equal(postureFamily('sit_chair_glance_other'), 'sit_chair');
  assert.equal(postureFamily('sit_stool'), 'sit_stool');
  assert.equal(postureFamily('kneel_revive'), 'kneel');
  assert.equal(postureFamily('crouchWork'), 'crouch');
  assert.equal(postureFamily('typing'), null);
});

test('profile uniqueness: a named character with clips of its own shares its idle, talk and walk with no other named character', () => {
  const lib = sharedMocapLibrary();
  const file = sharedMotionProfiles();
  const defaults = new Set(Object.values(file.defaults));
  const named = Object.keys(file.profiles).filter((id) => !defaults.has(id));
  const resolved = new Map(named.map((id) => [id, resolveProfile(lib, file, id, file.profiles[id]!.gender)]));
  let landed = 0;
  for (const a of named) {
    for (const slot of ['idle', 'talk', 'walk'] as const) {
      // Own clip: a capture baked for this character (`giles_walk`) that the library has. Characters still on today's shared
      // clips (tasks 6.x) are skipped until theirs land.
      if (!resolved.get(a)!.clips[slot].startsWith(`${a}_`)) continue;
      landed++;
      for (const b of named) {
        if (b !== a) assert.notEqual(resolved.get(b)!.clips[slot], resolved.get(a)!.clips[slot], `${a} and ${b} share their ${slot} clip`);
      }
    }
  }
  assert.ok(landed >= 3, 'at least one character has an idle, talk and walk of its own');
});

test('a variant condition can list several tasks or sequences; an empty list is rejected', () => {
  const ok = validateMotionProfiles(
    {
      ...base(),
      profiles: { ...(base().profiles as object), p: { gender: 'm', variants: { v: { when: { task: ['a', 'b'], sequence: 's' } } } } },
    },
    'profiles',
  );
  assert.deepEqual(ok.profiles['p']!.variants!['v']!.when.task, ['a', 'b']);
  rejects({ ...base(), profiles: { ...(base().profiles as object), p: { gender: 'm', variants: { v: { when: { task: [] } } } } } }, /non-empty list/);
});

test('dock_guard standing on guard1 keeps pelvis upright without FootIK ankle-height knee collapse', async () => {
  const THREE = await import('three');
  const { castSpec } = await import('./castLooks.ts');
  const { Humanoid } = await import('./humanoid.ts');
  const { loadWithoutTextures, makeLib } = await import('./castModelTestKit.ts');
  const { prepareBodyModel } = await import('./bodyModel.ts');
  const { ctx } = await import('../ai/enemyTestKit.ts');

  const guard1 = prepareBodyModel(await loadWithoutTextures(new URL('../../public/assets/models/crew/guard_1.glb', import.meta.url)));
  const c = { ...ctx(), bodyModels: makeLib({ guard1 }) };

  const guardSpec = castSpec('security', 'dock_guard');
  const h = new Humanoid({ ...guardSpec, model: 'guard1', height: 1.78, role: 'npc', pose: 'idle_wand' }, c);
  for (let i = 0; i < 60; i++) h.update(1 / 60);

  const pelvisDrop = (h as unknown as { footIk: { pelvisDrop: number } }).footIk.pelvisDrop;
  assert.ok(pelvisDrop < 0.01, `expected negligible FootIK pelvisDrop on guard1, got ${pelvisDrop.toFixed(4)} m`);

  const e = new THREE.Euler();
  const kneeR = Math.abs(THREE.MathUtils.radToDeg(e.setFromQuaternion(h.bones.shin_R.quaternion, 'XYZ').x));
  assert.ok(kneeR < 15, `planted right knee bend should stay under 15 deg, got ${kneeR.toFixed(1)} deg`);
});
