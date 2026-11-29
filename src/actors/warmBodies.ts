import * as THREE from 'three';
import { Humanoid, type HumanoidContext } from './humanoid.ts';
import type { BodyModelLibrary } from './bodyModelLibrary.ts';
import { HELD_GRIP_RADIUS, makeHeld, type HeldItem } from './heldProps.ts';
import { releaseHeldPistol } from './squadPistol.ts';

/**
 * One sample of every body play can show, for the loading screen to build their shaders from (session-loading "No
 * shader program is first compiled during play", openspec stop-midgame-shader-stalls D3). Samples are real bodies, so
 * their programs cannot drift from the ones play uses. three.js destroys a program with the last material using it, so
 * after the warm-up the sample materials stay alive for the whole session: removing the last enemy or corpse of a kind
 * never costs a recompile. The held items are sampled too (a body makes its mug, wand or pistol, with its muzzle
 * flash, the first time it shows one); their materials are shared ones that outlive the session.
 *
 * A streamed model that arrives during play gets its own sample (`addModel`, openspec stream-cast-body-models D5). One
 * set of its materials is kept for the session, so releasing the model never frees a program and loading it again
 * compiles nothing new.
 */
export class WarmBodies {
  /** Add to the scene for the compile and the warm frames; `release` takes it out. */
  readonly group = new THREE.Group();
  private bodies: Array<{ body: Humanoid; model: string | null }> = [];
  private materials: THREE.Material[] = [];
  private held: THREE.Object3D[] = [];
  /** Models (null: the procedural body) whose sample materials are already kept. */
  private readonly kept = new Set<string | null>();
  private readonly ctx: HumanoidContext;

  /** With `ids`, only those models are sampled (and no procedural body or held items); by default every loaded model. */
  constructor(ctx: HumanoidContext, models: BodyModelLibrary, ids?: readonly string[]) {
    this.group.name = 'warm-bodies';
    this.ctx = ctx;
    if (ids) {
      for (const id of ids) if (models.get(id)) this.addModel(id);
      return;
    }
    // The procedural body, then every imported model that loaded.
    for (const id of [null, ...Object.keys(models.table).filter((id) => models.get(id))]) this.addModel(id);
    for (const item of Object.keys(HELD_GRIP_RADIUS) as HeldItem[]) {
      const object = makeHeld(item);
      this.group.add(object);
      this.held.push(object);
    }
  }

  /** Add a sample of model `id` (null: the procedural body). Compile `group`, then `release`. */
  addModel(id: string | null): Humanoid {
    const body = new Humanoid({ role: 'enemy', seed: `warm-${id ?? 'procedural'}`, outfit: 'crew', transformable: true, ...(id ? { model: id } : {}) }, this.ctx);
    body.toWarmSample();
    this.group.add(body.group);
    this.bodies.push({ body, model: id });
    return body;
  }

  /**
   * The warm-up is over: free the samples' geometry and take them out of the scene. One set of materials per model
   * stays; a model sampled again gives its new ones up, since the kept set already holds its programs.
   */
  release(): void {
    for (const { body, model } of this.bodies) {
      const mats = body.releaseAllButMaterials();
      if (this.kept.has(model)) {
        for (const m of mats) m.dispose();
      } else {
        this.kept.add(model);
        this.materials.push(...mats);
      }
    }
    this.bodies = [];
    for (const object of this.held) {
      releaseHeldPistol(object);
      object.removeFromParent();
    }
    this.held = [];
    this.group.removeFromParent();
  }

  /** How many materials are kept alive (a check for tests and the memory probe). */
  get keptMaterials(): number {
    return this.materials.length;
  }

  /** Session teardown: release the materials, and with them their programs. */
  dispose(): void {
    this.release();
    for (const m of this.materials) m.dispose();
    this.materials = [];
    this.kept.clear();
  }
}
