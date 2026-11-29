import type * as THREE from 'three';
import type { BodyModelState } from '../actors/bodyModelLibrary.ts';

/**
 * Loads streamed body models as they come into range and releases them once they have been out of it for a while
 * (body-model-streaming, openspec stream-cast-body-models D3). The fetch is async; the heavy parts (prepare, texture
 * upload, the sample compile, building the bodies) run as steps, at most one per frame.
 */

/** The library calls the streamer makes (`BodyModelLibrary`, or a stub in tests). */
export interface StreamerLibrary {
  state(id: string): BodyModelState;
  ensure(id: string): Promise<void>;
  release(id: string): void;
}

export interface BodyModelStreamerDeps {
  library: StreamerLibrary;
  /** The streamed model ids. Resident models are never touched. */
  streamed: Iterable<string>;
  /** The streamed models in range now: rooms within reach of the player, running scenes, NPCs where they are (D2). */
  inRange(out: Set<string>): Set<string>;
  /** A body using the model carries state a rebuild cannot restore (D4): the model is never released while it does. */
  pinned(id: string): boolean;
  /**
   * The heavy steps that make a prepared model safe to show: texture upload, the sample compile, the bodies' build.
   * Each `next()` is one step, run on a frame of its own.
   */
  warm(id: string): Iterator<unknown>;
  /** Before a release: drop the bodies using the model (their actors keep their state). */
  drop(id: string): void;
  /** A model finished warming: bodies may show it, doors behind it may open. */
  onReady?(id: string): void;
  /** Seconds out of range before a release (default 30). */
  releaseAfter?: number;
  /** Seconds between range checks (default 0.5); a room change checks at once. */
  checkEvery?: number;
}

export class BodyModelStreamer {
  private readonly deps: BodyModelStreamerDeps;
  private readonly streamed: ReadonlySet<string>;
  private readonly releaseAfter: number;
  private readonly checkEvery: number;
  private t = 0;
  private sinceCheck = Infinity;
  private dirty = true;
  private readonly range = new Set<string>();
  /** Model -> when it left range, while it is loaded or loading out of range. */
  private readonly outSince = new Map<string, number>();
  /** Prepared models whose warm steps are running, in arrival order. */
  private readonly warming = new Map<string, Iterator<unknown>>();
  /** Models that finished warming. */
  private readonly warmed = new Set<string>();
  /** Prepares waiting for a frame (`gate`). */
  private readonly turns: Array<() => void> = [];
  private stopped = false;

  constructor(deps: BodyModelStreamerDeps) {
    this.deps = deps;
    this.streamed = new Set(deps.streamed);
    this.releaseAfter = deps.releaseAfter ?? 30;
    this.checkEvery = deps.checkEvery ?? 0.5;
  }

  /** The library's `yieldTo` during play: a prepare waits here for a frame of its own. */
  readonly gate = (): Promise<void> =>
    new Promise<void>((resolve) => {
      if (this.stopped) resolve();
      else this.turns.push(resolve);
    });

  /** The player entered another room: check the range on the next tick. */
  roomChanged(): void {
    this.dirty = true;
  }

  /** Streamed and in range now (as of the last check). */
  inRange(id: string): boolean {
    return this.range.has(id);
  }

  /** May a body show this model: resident, warmed, or failed (a procedural body, nothing to wait for). */
  isReady(id: string): boolean {
    if (!this.streamed.has(id)) return true;
    return this.warmed.has(id) || this.deps.library.state(id) === 'failed';
  }

  /** Is `id` a streamed model. */
  isStreamed(id: string): boolean {
    return this.streamed.has(id);
  }

  /**
   * Models already prepared (the loading screen's start set, warmed there): take them as ready, with no warm steps.
   */
  adoptWarmed(ids: Iterable<string>): void {
    for (const id of ids) if (this.streamed.has(id) && this.deps.library.state(id) === 'ready') this.warmed.add(id);
  }

  /** One frame. */
  tick(dt: number): void {
    if (this.stopped) return;
    this.t += dt;
    this.sinceCheck += dt;
    if (this.dirty || this.sinceCheck >= this.checkEvery) {
      this.dirty = false;
      this.sinceCheck = 0;
      this.check();
    }
    this.step();
  }

  /** Check the range now: load what came in, count down what went out. */
  check(): void {
    this.range.clear();
    const want = this.deps.inRange(new Set());
    for (const id of want) if (this.streamed.has(id)) this.range.add(id);
    for (const id of this.streamed) {
      const state = this.deps.library.state(id);
      if (this.range.has(id)) {
        this.outSince.delete(id);
        if (state === 'absent') this.load(id);
        else if (state === 'ready' && !this.warmed.has(id) && !this.warming.has(id)) this.arrived(id);
        continue;
      }
      if (state !== 'ready' && state !== 'loading') {
        this.outSince.delete(id);
        continue;
      }
      const since = this.outSince.get(id);
      if (since === undefined) this.outSince.set(id, this.t);
      else if (this.t - since >= this.releaseAfter && !this.deps.pinned(id)) this.release(id);
    }
  }

  private load(id: string): void {
    void this.deps.library.ensure(id).then(() => {
      if (!this.stopped) this.arrived(id);
    });
  }

  private arrived(id: string): void {
    if (this.deps.library.state(id) !== 'ready' || this.warmed.has(id) || this.warming.has(id)) return;
    this.warming.set(id, this.deps.warm(id));
  }

  private release(id: string): void {
    this.outSince.delete(id);
    const job = this.warming.get(id);
    if (job) {
      job.return?.();
      this.warming.delete(id);
    }
    this.deps.drop(id);
    this.warmed.delete(id);
    this.deps.library.release(id);
  }

  /** At most one heavy step: a waiting prepare first, else the oldest warm job's next step. */
  private step(): void {
    const turn = this.turns.shift();
    if (turn) {
      turn();
      return;
    }
    for (const [id, job] of this.warming) {
      const r = job.next();
      if (r.done) {
        this.warming.delete(id);
        this.warmed.add(id);
        this.deps.onReady?.(id);
      }
      return;
    }
  }

  /** Session teardown: no more steps; waiting prepares go ahead so their loads settle (the library is disposed after). */
  dispose(): void {
    this.stopped = true;
    for (const job of this.warming.values()) job.return?.();
    this.warming.clear();
    for (const turn of this.turns.splice(0)) turn();
  }
}

/** The renderer calls the warm steps make (a `WebGLRenderer`, or a stub in tests). */
export interface WarmRenderer {
  initTexture(texture: THREE.Texture): void;
}

export interface WarmStepDeps {
  renderer: WarmRenderer;
  /** The model's textures, to upload. */
  textures(id: string): THREE.Texture[];
  /** Build the model's sample body (out of view); returns the root to compile. */
  sample(id: string): THREE.Object3D;
  /** Compile `root`'s programs (`compileForPlay` under the scene's lights). Resolves when they are linked. */
  compile(root: THREE.Object3D): Promise<void>;
  /** The compile is done: free the sample, keeping its materials (D5). */
  releaseSample(id: string): void;
  /** Build one waiting body using the model; false once none is left. */
  buildOne(id: string): boolean;
  /** Textures uploaded per step (default 2). */
  texturesPerStep?: number;
}

/**
 * The warm steps for one model (D3, D5): upload its textures a few per frame, build and compile a sample body, wait for
 * the link, free the sample, then build its waiting bodies one per frame.
 */
export function* warmSteps(id: string, d: WarmStepDeps): Generator<void, void, unknown> {
  const per = d.texturesPerStep ?? 2;
  const textures = d.textures(id);
  for (let i = 0; i < textures.length; i += per) {
    for (const t of textures.slice(i, i + per)) d.renderer.initTexture(t);
    yield;
  }
  const root = d.sample(id);
  let linked = false;
  try {
    yield;
    const done = (): void => {
      linked = true;
    };
    d.compile(root).then(done, done);
    yield;
    while (!linked) yield;
  } finally {
    d.releaseSample(id);
  }
  while (d.buildOne(id)) yield;
}
