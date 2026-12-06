import type * as THREE from 'three';
import { arr, bool, numRange, obj, oneOf, optional, record, str, type Infer, type Validator } from '../core/validate.ts';
import type { Rng } from '../core/rng.ts';
import { disposeTexture } from '../render/materials.ts';
import { prepareBodyModelSteps, type PrepareOptions, type PrepareSlices, type PreparedBodyModel } from './bodyModel.ts';
import bladeCreatureJson from '../data/creatures/blade/creature.json' with { type: 'json' };
import { loadBladeCreature, type BladeCreatureProfile } from '../data/types/bladeCreature.ts';

/**
 * Imported body models (ADR-0026, `data/bodyModelFiles.ts`), shared by every body that uses them. Resident models load with
 * the session and stay; streamed ones load and release as the player moves (body-model-streaming, openspec
 * stream-cast-body-models D1, D3). A model that fails to load is logged and skipped; those bodies stay procedural.
 */

const modelShape = {
  /** Path under public/. */
  url: str,
  /** Enemy variants (data/enemies.json ids) that may use this body. */
  variants: arr(str),
  /** Chance (0..1) that a spawn of one of those variants uses it instead of a procedural body. */
  share: numRange(0, 1),
  /** The body's gender: picks the masculine or feminine crew motion profile (character-motion spec). */
  gender: oneOf(['m', 'f'] as const),
  /** How much the infection shader tints the model's opaque surfaces (default 0.3). */
  sickTint: optional(numRange(0, 1)),
  /** Preserve individual finger and forearm-twist bones for biomechanical hand physics (main cast). */
  handRig: optional(bool),
  /** Blend the skin weights across seams that tear in floor poses (infected crowd bodies, infected-floor-mocap D6). */
  smoothSeams: optional(bool),
  /** A creature profile the body is prepared and driven with (`blade`: data/creatures/blade/creature.json, openspec rig-necromorph). */
  rig: optional(oneOf(['blade'] as const)),
  /** Stays loaded for the whole session (the squad). Models with `variants` or a `rig` are resident without it; the rest stream. */
  resident: optional(bool),
  /** Material names of meshes not to draw: a prop baked into the model (botanist2's syringe; ep02-audit-fixes D8). */
  dropMaterials: optional(arr(str)),
  /** Attribution for CREDITS.md and the credits screen (CC-BY and friends require it). */
  credit: obj({ title: str, author: str, source: str, license: str }),
};

export type BodyModelDef = Infer<typeof modelShape>;
export type BodyModelTable = Record<string, BodyModelDef>;
export const validateBodyModelTable: Validator<BodyModelTable> = record(obj(modelShape));

/** Resident or streamed (stream-cast-body-models D1): enemy and creature bodies and those marked `resident` stay loaded. */
export function isResidentModel(def: BodyModelDef): boolean {
  return def.resident === true || def.variants.length > 0 || def.rig !== undefined;
}

/** The ids of a table's resident models, in table order. */
export function residentModelIds(table: Readonly<BodyModelTable>): string[] {
  return Object.entries(table)
    .filter(([, def]) => isResidentModel(def))
    .map(([id]) => id);
}

/** The ids of a table's streamed models, in table order. */
export function streamedModelIds(table: Readonly<BodyModelTable>): string[] {
  return Object.entries(table)
    .filter(([, def]) => !isResidentModel(def))
    .map(([id]) => id);
}

let blade: BladeCreatureProfile | null = null;
/** The blade creature's profile (data/creatures/blade/creature.json), validated once. */
export function bladeCreatureProfile(): BladeCreatureProfile {
  blade ??= loadBladeCreature(bladeCreatureJson);
  return blade;
}

/** How a model is prepared: its tint, its hand rig, and its creature profile's extra bones. */
export function prepareOptionsFor(def: BodyModelDef): PrepareOptions {
  const out: PrepareOptions = {};
  if (def.sickTint !== undefined) out.sickTint = def.sickTint;
  if (def.handRig) out.detailHands = true;
  if (def.smoothSeams) out.smoothSeams = true;
  if (def.dropMaterials?.length) out.dropMaterials = def.dropMaterials;
  if (def.rig === 'blade') {
    const p = bladeCreatureProfile();
    out.creature = { segments: p.segments, limbs: p.limbs, hits: p.hits };
  }
  return out;
}

/** Where a model is: not loaded, being fetched or prepared, ready for bodies, or failed (stream-cast-body-models D3). */
export type BodyModelState = 'absent' | 'loading' | 'ready' | 'failed';

/** The GLB loader calls the library makes (a three.js `GLTFLoader`, or a stub in tests). */
export interface BodyModelLoader {
  loadAsync(url: string): Promise<{ scene: THREE.Object3D }>;
  /** Parse fetched GLB bytes (`GLTFLoader.parseAsync`): with it, a parse during play waits for a frame of its own. */
  parseAsync?(data: ArrayBuffer, path: string): Promise<{ scene: THREE.Object3D }>;
}

export interface BodyModelLibraryOptions {
  /** The loader to fetch GLBs with (default: the game's `createGltfLoader`). */
  loader?: () => Promise<BodyModelLoader>;
  /** Prepares a fetched scene in one step (tests). */
  prepare?: (root: THREE.Object3D, opts: PrepareOptions) => PreparedBodyModel;
  /** Prepares a fetched scene in steps (default `prepareBodyModelSteps`). */
  prepareSteps?: (root: THREE.Object3D, opts: PrepareOptions, slices: PrepareSlices) => Generator<void, PreparedBodyModel, void>;
  /** Milliseconds, for the prepare time the log reports (default `performance.now`). */
  now?: () => number;
  info?: (message: string) => void;
  warn?: (message: string, err?: unknown) => void;
}

interface Pending {
  promise: Promise<void>;
  /** Set by `release` while the load is in flight: the result is dropped. */
  cancelled: boolean;
}

export class BodyModelLibrary {
  readonly table: Readonly<BodyModelTable>;
  /** Debug (`?bodyModels=all|off`): overrides every model's share. */
  forceShare: number | null = null;
  /** Path the table's `url`s are under (`load` sets it). */
  baseUrl = '';
  /**
   * A hand-back before each step of a prepare. Preparing runs one model at a time, each step after this resolves, so a
   * page that is animating is not stalled by several finishing together. During play the streamer hands out one turn per
   * frame (D3).
   */
  yieldTo: (() => Promise<void>) | null = null;
  /**
   * How long one step of a prepare may run before it hands back and waits for `yieldTo` again (ms). Infinity (the
   * default) prepares each model in one step; during play the session sets a few milliseconds (task 2.4).
   */
  sliceMs = Infinity;
  private readonly loaded = new Map<string, PreparedBodyModel>();
  private readonly failed = new Set<string>();
  private readonly pending = new Map<string, Pending>();
  private readonly opts: BodyModelLibraryOptions;
  private loader: Promise<BodyModelLoader> | null = null;
  private turn: Promise<void> = Promise.resolve();

  constructor(table: Readonly<BodyModelTable>, opts: BodyModelLibraryOptions = {}) {
    this.table = table;
    this.opts = opts;
  }

  /**
   * Load and prepare every model (the sandboxes): `loadSet` of the whole table. Never throws: failures are warned about
   * and the model is left out. With `yieldTo`, preparing runs one model at a time with a hand-back before each.
   */
  async load(baseUrl: string, yieldTo?: () => Promise<void>): Promise<void> {
    this.baseUrl = baseUrl;
    if (yieldTo) this.yieldTo = yieldTo;
    await this.loadSet(Object.keys(this.table));
  }

  /** Load and prepare the given models. Resolves when each is ready or has failed; never rejects. */
  async loadSet(ids: Iterable<string>): Promise<void> {
    await Promise.all([...ids].map((id) => this.ensure(id)));
  }

  /** Where model `id` is now. An id the table does not have is `failed`. */
  state(id: string): BodyModelState {
    if (this.loaded.has(id)) return 'ready';
    if (this.failed.has(id) || !this.table[id]) return 'failed';
    return this.pending.has(id) ? 'loading' : 'absent';
  }

  /** Fetch and prepare model `id` unless it is ready, loading or failed. Resolves when it is ready or has failed; never rejects. */
  ensure(id: string): Promise<void> {
    const pending = this.pending.get(id);
    if (pending) return pending.promise;
    const def = this.table[id];
    if (!def || this.loaded.has(id) || this.failed.has(id)) return Promise.resolve();
    const job: Pending = { promise: Promise.resolve(), cancelled: false };
    this.pending.set(id, job);
    job.promise = this.fetchAndPrepare(id, def, job).finally(() => {
      if (this.pending.get(id) === job) this.pending.delete(id);
    });
    return job.promise;
  }

  /** Free model `id`'s geometry and textures, or drop its load in flight. Bodies using it must be gone first. */
  release(id: string): void {
    const job = this.pending.get(id);
    if (job) {
      job.cancelled = true;
      this.pending.delete(id);
    }
    const model = this.loaded.get(id);
    if (!model) return;
    this.loaded.delete(id);
    disposeModel(model);
  }

  private async fetchAndPrepare(id: string, def: BodyModelDef, job: Pending): Promise<void> {
    const now = this.opts.now ?? (() => performance.now());
    try {
      this.loader ??= this.opts.loader ? this.opts.loader() : import('../render/gltf.ts').then(({ createGltfLoader }) => createGltfLoader());
      const loader = await this.loader;
      const url = this.baseUrl + def.url;
      let gltf: { scene: THREE.Object3D };
      if (this.yieldTo && loader.parseAsync) {
        // During play: the bytes come in off the main thread, then the parse (which builds every mesh at once) gets a
        // frame of its own, so ten models arriving together are not parsed in one frame (task 2.4).
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        const data = await res.arrayBuffer();
        if (job.cancelled) return;
        await this.yieldTo();
        if (job.cancelled) return;
        gltf = await loader.parseAsync(data, url.slice(0, url.lastIndexOf('/') + 1));
      } else {
        gltf = await loader.loadAsync(url);
      }
      if (job.cancelled) return dropScene(gltf.scene);
      // One prepare at a time, each after a hand-back.
      const mine = this.turn;
      let done!: () => void;
      this.turn = new Promise<void>((resolve) => (done = resolve));
      let model: PreparedBodyModel;
      // The prepare's own time, summed over its steps: the log reports the prepare, not the fetch or the waits (D8).
      let ms = 0;
      let longest = 0;
      let count = 0;
      try {
        await mine;
        const opts = prepareOptionsFor(def);
        const one = this.opts.prepare;
        const steps = one
          ? (function* (): Generator<void, PreparedBodyModel, void> {
              return one(gltf.scene, opts);
            })()
          : (this.opts.prepareSteps ?? prepareBodyModelSteps)(gltf.scene, opts, { sliceMs: this.sliceMs, now });
        for (;;) {
          if (this.yieldTo) await this.yieldTo();
          if (job.cancelled) return dropScene(gltf.scene);
          const t0 = now();
          const r = steps.next();
          const dt = now() - t0;
          ms += dt;
          longest = Math.max(longest, dt);
          count++;
          if (r.done) {
            model = r.value;
            break;
          }
        }
      } finally {
        done();
      }
      if (job.cancelled) return disposeModel(model);
      this.loaded.set(id, model);
      const kind = isResidentModel(def) ? 'resident' : 'streamed';
      (this.opts.info ?? console.info)(`[body-models] ${id} (${kind}): ${model.triangles} triangles, ${model.parts.length} pieces, prepared in ${ms.toFixed(0)} ms${count > 1 ? ` over ${count} steps, longest ${longest.toFixed(0)} ms` : ''}`);
    } catch (err) {
      if (job.cancelled) return;
      this.failed.add(id);
      (this.opts.warn ?? console.warn)(`[body-models] ${id} (${def.url}) not loaded, using procedural bodies:`, err);
    }
  }

  /** A ready model, or undefined (a procedural body). */
  get(id: string): PreparedBodyModel | undefined {
    return this.loaded.get(id);
  }

  /** A ready model for a spawn of `variant`, chosen by each model's share, or null for a procedural body. */
  pick(variant: string, rng: Rng): string | null {
    for (const [id, def] of Object.entries(this.table)) {
      if (!this.loaded.has(id) || !def.variants.includes(variant)) continue;
      if (rng.chance(this.forceShare ?? def.share)) return id;
    }
    return null;
  }

  /** Dispose all prepared body model geometries and shared surface textures (session teardown). */
  dispose(): void {
    for (const job of this.pending.values()) job.cancelled = true;
    this.pending.clear();
    for (const model of this.loaded.values()) disposeModel(model);
    this.loaded.clear();
  }
}

/** Free one prepared model: its geometry and its textures, with their image data. */
function disposeModel(model: PreparedBodyModel): void {
  const textures = new Set<THREE.Texture>();
  for (const part of model.parts) part.geometry.dispose();
  for (const s of Object.values(model.surfaces)) {
    if (s.map) textures.add(s.map);
    if (s.normalMap) textures.add(s.normalMap);
  }
  for (const t of textures) dropTexture(t);
}

/** Dispose a texture and drop its image, so a released model holds no pixels (stream-cast-body-models D5). */
function dropTexture(t: THREE.Texture): void {
  disposeTexture(t);
  if (t.source) t.source.data = null;
}

/** A fetched scene whose load was dropped before it was prepared: free its geometry and textures. */
function dropScene(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!m) continue;
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
      m.dispose();
    }
  });
  for (const t of textures) dropTexture(t);
}
