import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ctx as enemyCtx } from '../ai/enemyTestKit.ts';
import { prepareBodyModel, type PreparedBodyModel } from '../actors/bodyModel.ts';
import { BodyModelLibrary, type BodyModelDef } from '../actors/bodyModelLibrary.ts';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { Humanoid } from '../actors/humanoid.ts';
import { WarmBodies } from '../actors/warmBodies.ts';
import { warmSteps } from './bodyModelStreamer.ts';

/**
 * Warming a streamed model as it arrives (openspec stream-cast-body-models D5): its programs are built from a sample, one
 * set of the sample's materials is kept, so a release and a reload compile nothing new; a released model holds no pixels.
 */

/** three.js keeps a program while any material that was compiled with it is alive. A stand-in for that bookkeeping. */
class Programs {
  private readonly users = new Map<string, Set<THREE.Material>>();
  private readonly keyOf = new WeakMap<THREE.Material, string>();
  built = 0;

  compile(root: THREE.Object3D): void {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) this.use(m);
    });
  }

  private use(m: THREE.Material): void {
    if (this.keyOf.has(m)) return;
    const key = `${m.type}|${m.customProgramCacheKey()}|${JSON.stringify(m.defines ?? {})}|${(m as THREE.MeshStandardMaterial).map ? 'map' : ''}`;
    this.keyOf.set(m, key);
    let set = this.users.get(key);
    if (!set) {
      this.users.set(key, (set = new Set()));
      this.built++;
    }
    set.add(m);
    m.addEventListener('dispose', () => {
      set.delete(m);
      if (set.size === 0) this.users.delete(key);
    });
  }

  keys(): string[] {
    return [...this.users.keys()].sort();
  }
}

const DEF: BodyModelDef = { url: 'office_3.glb', variants: [], share: 0, gender: 'f', handRig: true, credit: { title: '', author: '', source: '', license: '' } };

async function prepared(): Promise<PreparedBodyModel> {
  const scene = await loadWithoutTextures(new URL('../../public/assets/models/crew/office_3.glb', import.meta.url));
  const model = prepareBodyModel(scene, { detailHands: true });
  // Node decodes no images: give the first surface a texture, so its upload and its release can be seen.
  const first = Object.values(model.surfaces)[0]!;
  first.map = new THREE.Texture({ width: 4, height: 4 } as unknown as HTMLImageElement);
  return model;
}

test('body model warm: a released and reloaded model builds no new program, and the released one holds no image data', async () => {
  const models = [await prepared(), await prepared()];
  const library = new BodyModelLibrary({ office3: DEF }, { loader: async () => ({ loadAsync: async () => ({ scene: new THREE.Group() }) }), prepare: () => models.shift()!, info: () => undefined });
  const ctx = { ...enemyCtx(), bodyModels: library };
  const programs = new Programs();
  const uploaded: THREE.Texture[] = [];
  const warm = new WarmBodies(ctx, library, []);
  const inPlay: Humanoid[] = [];
  let waiting = 0;
  const steps = (id: string): Generator<void, void, unknown> =>
    warmSteps(id, {
      renderer: { initTexture: (t) => uploaded.push(t) },
      textures: (m) => Object.values(library.get(m)!.surfaces).flatMap((s) => [s.map, s.normalMap].filter((t): t is THREE.Texture => !!t)),
      sample: (m) => {
        warm.addModel(m);
        return warm.group;
      },
      compile: async (root) => programs.compile(root),
      releaseSample: () => warm.release(),
      buildOne: () => {
        if (waiting === 0) return false;
        waiting--;
        const body = new Humanoid({ seed: 'voss', outfit: 'lab', role: 'npc', pose: 'idle', model: 'office3' }, ctx);
        inPlay.push(body);
        programs.compile(body.group); // drawn in play: its programs must exist already
        return true;
      },
    });
  const run = async (gen: Generator<void, void, unknown>): Promise<number> => {
    let n = 0;
    while (!gen.next().done) {
      if (++n > 200) throw new Error('warm steps never end');
      await Promise.resolve(); // a frame: the compile settles meanwhile
    }
    return n;
  };

  await library.ensure('office3');
  waiting = 1;
  const firstSteps = await run(steps('office3'));
  assert.ok(firstSteps >= 3, 'the warm runs as several steps');
  assert.equal(uploaded.length, 1, 'the texture was uploaded');
  assert.equal(inPlay.length, 1, 'the waiting body was built');
  const builtFirst = programs.built;
  const keysFirst = programs.keys();
  assert.ok(builtFirst > 0);
  assert.equal(warm.keptMaterials > 0, true, 'the sample kept its materials');
  const firstTexture = uploaded[0]!;

  // Out of range: the body goes, then the model.
  for (const b of inPlay.splice(0)) b.dispose();
  library.release('office3');
  assert.equal(library.state('office3'), 'absent');
  assert.equal(firstTexture.image, null, 'a released model holds no image data');
  assert.deepEqual(programs.keys(), keysFirst, 'the kept materials hold every program through the release');

  // Back in range.
  await library.ensure('office3');
  const kept = warm.keptMaterials;
  waiting = 1;
  await run(steps('office3'));
  assert.equal(inPlay.length, 1);
  assert.equal(programs.built, builtFirst, 'no program was built for the reloaded model');
  assert.deepEqual(programs.keys(), keysFirst, 'the same program keys as before');
  assert.equal(warm.keptMaterials, kept, 'a model sampled again keeps no second set of materials');
  for (const b of inPlay) b.dispose();
  warm.dispose();
  library.dispose();
});
