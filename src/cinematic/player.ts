import type * as THREE from 'three';
import type { Settings } from '../core/settings.ts';
import type { CinematicCard, CinematicShots } from '../data/types/cinematic.ts';
import type { DialogueLine, Emote } from '../data/types/dialogue.ts';
import { subtitleDuration } from '../dialogue/library.ts';
import { parseClues } from '../ui/hud/subtitles.ts';
import { createPicture, type Picture, type PictureSurface } from './picture.ts';
import type { SceneAudioOutput, SceneSound } from './sceneAudio.ts';
import { castAt, lineCues, type ActorView, type CameraSample, type SampleOptions, type SceneEnds, type ShotsSample } from './timeline.ts';

/**
 * The shared cutscene player (openspec post-credits-two-weeks-before D1; ep02-sub-descent-cinematic D2): one lifecycle
 * that owns a scene's assets, stage, picture, overlay and sound from start to dispose. Its owner calls `prepare()` ahead
 * of time, `play(signal)` to show it, and `dispose()` to give up on it; aborting the play's signal is the skip. A scene
 * subclasses it with what is its own: what it loads, its stage, its timeline over the shared one, and its mix. The caller
 * loads ui/styles/cinematic.css beside the module.
 */

/** `prepare()` gives up after this long, and the scene is skipped (post-credits-two-weeks-before D3). */
export const PREPARE_CEILING_MS = 20_000;
/** Scene time 0 is this far ahead of now, so the first cue is never in the past when it is scheduled. */
const LEAD = 0.1;
/** How long a suspended audio context may take to start before the scene is skipped. */
const RESUME_MS = 500;
/** Longest step the bodies take, and the most they catch up after a stall (a hidden tab). */
const STEP = 1 / 30;
const CATCH_UP = 2;
/** A line that is this late when the bodies reach it is not acted. */
const LATE = 0.25;
/** The jaw closes this long after the recording ends. */
const JAW_TAIL = 0.08;

/** The class a picture on a canvas of its own takes, to sit over the page under it (the credits). */
export const PICTURE_CLASS = 'cinematic-picture';

/** The browser calls the scene makes (`window`, or a stub in tests). */
export interface SceneWindow {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly devicePixelRatio: number;
  requestAnimationFrame(fn: (time: number) => void): number;
  cancelAnimationFrame(id: number): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  addEventListener(type: 'resize', fn: () => void): void;
  removeEventListener(type: 'resize', fn: () => void): void;
}

export interface PlayerOptions {
  /**
   * Where the picture draws: a canvas it owns (once the session has released it: two WebGL contexts must not overlap),
   * or the session's renderer, borrowed.
   */
  surface: () => Promise<PictureSurface>;
  audio: SceneAudioOutput;
  quality: Settings['quality'];
  reducedMotion: () => boolean;
  subtitles: () => boolean;
  /** Where the scene's overlay goes (default `document.body`). */
  parent?: HTMLElement | undefined;
  win?: SceneWindow | undefined;
  createPicture?: typeof createPicture | undefined;
}

/** What a stage does for the player: its scene and camera, and its actors' lives between the cuts. */
export interface CinematicStage {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  setCamera(sample: CameraSample, aspect: number): void;
  /** A line starts: its speaker, if on stage, acts it for `seconds`. */
  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void;
  /** Advance the actors `dt` seconds (at most a frame's worth). */
  update(dt: number): void;
  /** The actors, settled into their first poses and looks before anything is seen. */
  settle(): void;
  /** Free what the stage made; what it was built from belongs to the assets. */
  dispose(): void;
  /**
   * Show everything any shot can show (every set, every cue's object) for the warm-up's compile and unseen frame, so no
   * program is first built while the scene plays; returns what puts the first shot's view back. A stage of one set
   * needs none.
   */
  reveal?(): () => void;
}

/** A cut, as the stage sees it: every actor's body and the set. */
export interface CutView {
  cast: Readonly<Record<string, ActorView>>;
  set: string | null;
}

/** A scene's data, as the player reads it. */
export interface SceneData {
  /** Names the scene in its errors ("topside call"). */
  label: string;
  scene: CinematicShots & { card?: CinematicCard };
  ends: SceneEnds;
  lines: ReadonlyMap<string, DialogueLine>;
  /** Subtitle names by speaker id. */
  names: Readonly<Record<string, string>>;
}

interface Overlay {
  root: HTMLElement;
  show(black: number, card: number): void;
  say(line: { id: string; name: string; text: string } | null): void;
}

/** The black layer, the opening card and the subtitles, over the picture (and over whatever is under it). */
function createOverlay(parent: HTMLElement, card: CinematicCard | undefined): Overlay {
  const el = (tag: string, className: string, text = ''): HTMLElement => {
    const node = parent.ownerDocument.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const root = el('div', 'cinematic');
  const black = el('div', 'cinematic-black');
  const title = el('div', 'cinematic-card');
  if (card) {
    title.append(el('div', 'cinematic-card-text', card.text));
    if (card.subtext) title.append(el('div', 'cinematic-card-subtext', card.subtext));
  }
  const subtitles = el('div', 'subtitles');
  subtitles.setAttribute('aria-live', 'polite');
  black.style.opacity = '1';
  title.style.opacity = '0';
  root.append(black, title, subtitles);
  parent.append(root);
  let shown: string | null = null;
  return {
    root,
    show(b, c) {
      black.style.opacity = String(b);
      title.style.opacity = String(c);
    },
    say(line) {
      if ((line?.id ?? null) === shown) return;
      shown = line?.id ?? null;
      if (!line) return subtitles.replaceChildren();
      const row = el('p', 'subtitle');
      // A voice nobody can make out has no name (opening-cinematic spec, "Subtitles follow the setting").
      if (line.name) row.append(el('span', 'subtitle-name', `${line.name}: `));
      const words = el('span', '');
      // Clue words (examine-objects D11), built with the overlay's own document like the rest of it.
      words.append(...parseClues(line.text).map((r) => el('span', r.clue ? 'subtitle-clue' : '', r.text)));
      row.append(words);
      subtitles.replaceChildren(row);
    },
  };
}

export abstract class CinematicPlayer<Assets extends { dispose(): void }, Stage extends CinematicStage, Sample extends ShotsSample> {
  protected readonly opts: PlayerOptions;
  protected readonly win: SceneWindow;
  protected readonly data: SceneData;
  private readonly makePicture: typeof createPicture;
  /** What happens to the bodies, in scene time: the later cuts and every line. */
  private readonly events: ReadonlyArray<{ at: number; run: (late: number) => void }>;
  private readonly abort = new AbortController();
  private preparing: Promise<void> | null = null;
  protected assets: Assets | null = null;
  protected stage: Stage | null = null;
  private picture: Picture | null = null;
  private canvas: HTMLCanvasElement | null = null;
  /** A borrowed renderer's canvas, raised over the opening's black layer while the scene plays. */
  private borrowed: HTMLCanvasElement | null = null;
  private overlay: Overlay | null = null;
  private audio: SceneSound | null = null;
  private frameId: number | null = null;
  private endRun: (() => void) | null = null;
  private played = false;
  private disposed = false;
  /** Scene time the bodies have been advanced to, and the next event they have not reached. */
  private simTime = 0;
  private nextEvent = 0;
  private lastFrame = 0;

  constructor(opts: PlayerOptions, data: SceneData) {
    this.opts = opts;
    this.data = data;
    this.win = opts.win ?? window;
    this.makePicture = opts.createPicture ?? createPicture;
    const { scene, lines } = data;
    const cuts = scene.shots.slice(1).map((shot, i) => ({
      at: shot.start,
      run: () => this.cut(this.stage!, { cast: castAt(scene, i + 1), set: shot.set ?? null }),
    }));
    const speech = lineCues(scene).map(({ id, at }) => ({
      at,
      run: (late: number) => {
        const line = lines.get(id)!;
        if (late <= LATE) this.stage!.speak(line.speaker, line.text, line.emote, this.lineClip(id).duration + JAW_TAIL, id);
      },
    }));
    this.events = [...cuts, ...speech].sort((a, b) => a.at - b.at);
    this.simTime = scene.shots[0]!.start;
  }

  // ---------------------------------------------------------------- what each scene gives

  /** Load everything the scene needs; a failed or aborted load frees what arrived. */
  protected abstract load(signal: AbortSignal): Promise<Assets>;
  /** A loaded line's recording. */
  protected abstract lineClip(id: string): AudioBuffer;
  /** The stage, built from the assets, its actors in the first picture's poses. */
  protected abstract makeStage(assets: Assets, first: Sample): Stage;
  /** Work on the stage that needs the renderer (baked maps), once the picture exists. */
  protected prepareStage(_stage: Stage, _renderer: Picture['renderer']): void {}
  /** The scene at time `t`: the shared timeline, and what the scene lays over it. */
  protected abstract sample(t: number, options: SampleOptions): Sample;
  /** A cut: each actor's pose and look, and the set. */
  protected abstract cut(stage: Stage, view: CutView): void;
  /** The scene's own state each frame a shot is drawn (its props, the set movements). */
  protected abstract frame(stage: Stage, sample: Sample, t: number): void;
  /** Schedule the scene's sound, with scene time 0 at context time `t0`. */
  protected abstract startSound(t0: number): SceneSound;

  // ---------------------------------------------------------------- lifecycle

  /**
   * Load the scene's assets and compile its shaders. Rejects, with everything freed, when an asset fails, when it takes
   * longer than the ceiling, or when the scene is disposed first. Later calls share the first.
   */
  prepare(): Promise<void> {
    if (this.preparing) return this.preparing;
    if (this.disposed) return Promise.reject(new Error(`${this.data.label}: already disposed`));
    this.preparing = this.runPrepare();
    // Whoever plays the scene hears of a failure; a prepare nobody plays must not go unhandled.
    this.preparing.catch(() => undefined);
    return this.preparing;
  }

  private async runPrepare(): Promise<void> {
    const { signal } = this.abort;
    const ceiling = this.win.setTimeout(() => this.abort.abort(new Error(`${this.data.label}: not ready after ${PREPARE_CEILING_MS / 1000} s`)), PREPARE_CEILING_MS);
    let onAbort = (): void => undefined;
    const aborted = new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
    });
    try {
      await Promise.race([this.build(signal), aborted]);
    } catch (err) {
      this.dispose();
      throw err;
    } finally {
      this.win.clearTimeout(ceiling);
      signal.removeEventListener('abort', onAbort);
    }
  }

  /** Every step after an await checks the signal first, so nothing is made once the scene has been disposed. */
  private async build(signal: AbortSignal): Promise<void> {
    const loading = this.load(signal).then((assets) => {
      if (signal.aborted) {
        assets.dispose();
        throw signal.reason;
      }
      this.assets = assets;
    });
    const [surface] = await Promise.all([this.opts.surface(), loading]);
    signal.throwIfAborted();
    const pictureAt = this.data.scene.shots[0]!.start;
    const first = this.sample(pictureAt, this.sampling());
    const view = first.view!;
    this.stage = this.makeStage(this.assets!, first);
    // A canvas of its own sits over the page; a borrowed renderer's canvas is already where it belongs.
    this.canvas = 'canvas' in surface ? surface.canvas : null;
    this.borrowed = 'renderer' in surface ? (surface.renderer.domElement ?? null) : null;
    this.picture = this.makePicture(surface, this.opts.quality, this.stage.scene, this.stage.camera);
    this.resize();
    this.prepareStage(this.stage, this.picture.renderer);
    this.stage.setCamera(view.camera, this.aspect());
    this.cut(this.stage, view);
    this.frame(this.stage, first, pictureAt);
    this.stage.settle();
    const hide = this.stage.reveal?.();
    try {
      await this.picture.compile();
      signal.throwIfAborted();
      // One frame, unseen under the black: the passes' own shaders, the shadow programs and the shadow maps are made now.
      this.picture.render(view.focus, 0);
    } finally {
      hide?.();
    }
  }

  /**
   * Play the scene: black until it is ready, then the card and the shots, and resolve once the black after the cut is
   * over. Aborting `signal` (a skip) stops it and frees everything, and it resolves. Rejects, freed, when it cannot play.
   */
  async play(signal: AbortSignal): Promise<void> {
    if (this.played) throw new Error(`${this.data.label}: already played`);
    this.played = true;
    if (signal.aborted) return this.dispose();
    // A prepare that already failed has disposed the scene: report why.
    if (this.disposed) return this.preparing ?? undefined;
    const stop = (): void => this.dispose();
    signal.addEventListener('abort', stop, { once: true });
    try {
      this.overlay = createOverlay(this.opts.parent ?? document.body, this.data.scene.card);
      await this.prepare();
      if (this.disposed) return;
      await this.startAudioContext();
      if (this.disposed) return;
      await this.run();
      if (!this.disposed) this.finish();
    } catch (err) {
      const cancelled = signal.aborted;
      this.dispose();
      if (!cancelled) throw err;
    } finally {
      signal.removeEventListener('abort', stop);
    }
  }

  /** Stop and free everything. Safe to call at any time, and more than once. */
  dispose(): void {
    this.audio?.stop();
    this.audio = null;
    if (this.disposed) return;
    this.disposed = true;
    this.abort.abort(new Error(`${this.data.label}: disposed`));
    this.release();
    this.endRun?.();
    this.endRun = null;
  }

  /** The end of the scene: free the picture and the assets, and let the sound's tail ring on. */
  private finish(): void {
    this.disposed = true;
    this.release();
    // Kept, so a dispose during the ring-out still silences it.
    this.audio?.end();
  }

  private release(): void {
    if (this.frameId !== null) this.win.cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.win.removeEventListener('resize', this.resize);
    this.overlay?.root.remove();
    this.overlay = null;
    this.borrowed?.classList.remove(PICTURE_CLASS);
    this.borrowed = null;
    // The stage first: its bodies are built from the assets' models. The picture last, so its renderer sees every disposal.
    this.stage?.dispose();
    this.stage = null;
    this.assets?.dispose();
    this.assets = null;
    this.picture?.dispose();
    this.picture = null;
    this.canvas = null;
  }

  private async startAudioContext(): Promise<void> {
    const { ctx } = this.opts.audio;
    if (ctx.state === 'running') return;
    let timer = 0;
    const late = new Promise<void>((resolve) => (timer = this.win.setTimeout(resolve, RESUME_MS)));
    await Promise.race([ctx.resume(), late]);
    this.win.clearTimeout(timer);
    // A clock that stands still would hold the screen black for good.
    if ((ctx.state as AudioContextState) !== 'running') throw new Error(`${this.data.label}: audio would not start`);
  }

  /** `after(ms, fn)`: the window's timer, for the sound's own clean-up. */
  protected readonly after = (ms: number, fn: () => void): void => void this.win.setTimeout(fn, ms);

  /** Start the sound and draw each frame at the audio clock's time, until the scene is over. */
  private run(): Promise<void> {
    const { ctx } = this.opts.audio;
    const t0 = ctx.currentTime + LEAD;
    this.audio = this.startSound(t0);
    this.canvas?.classList.add(PICTURE_CLASS);
    this.borrowed?.classList.add(PICTURE_CLASS);
    // The window may have changed size since the scene was prepared.
    this.resize();
    this.win.addEventListener('resize', this.resize);
    return new Promise<void>((resolve, reject) => {
      this.endRun = resolve;
      const frame = (): void => {
        this.frameId = null;
        if (this.disposed) return;
        try {
          if (this.draw(ctx.currentTime - t0).phase === 'done') {
            this.endRun = null;
            resolve();
          } else this.frameId = this.win.requestAnimationFrame(frame);
        } catch (err) {
          this.endRun = null;
          reject(err);
        }
      };
      this.frameId = this.win.requestAnimationFrame(frame);
    });
  }

  protected sampling(): SampleOptions {
    return {
      reducedMotion: this.opts.reducedMotion(),
      lineSeconds: (id) => {
        const line = this.data.lines.get(id)!;
        return Math.max(this.lineClip(id).duration, subtitleDuration(line.text, line.minDuration));
      },
    };
  }

  private draw(t: number): Sample {
    const sample = this.sample(t, this.sampling());
    const dt = Math.max(0, t - this.lastFrame);
    this.lastFrame = t;
    const { view } = sample;
    if (view) this.frame(this.stage!, sample, t);
    this.advance(Math.min(t, this.data.ends.cut));
    const line = sample.line && this.opts.subtitles() ? this.data.lines.get(sample.line.id)! : null;
    this.overlay!.say(line && { id: line.id, name: this.data.names[line.speaker] ?? line.speaker, text: line.text });
    this.overlay!.show(sample.black, sample.card);
    if (view) {
      this.stage!.setCamera(view.camera, this.aspect());
      this.picture!.render(view.focus, dt);
    }
    return sample;
  }

  /** Bring the bodies to scene time `t` in short steps, applying each cut and line as they reach it. */
  private advance(t: number): void {
    this.simTime = Math.max(this.simTime, t - CATCH_UP);
    const stepTo = (to: number): void => {
      while (this.simTime < to - 1e-6) {
        const dt = Math.min(STEP, to - this.simTime);
        this.stage!.update(dt);
        this.simTime += dt;
      }
    };
    for (let event = this.events[this.nextEvent]; event && event.at <= t; event = this.events[++this.nextEvent]) {
      stepTo(event.at);
      event.run(this.simTime - event.at);
    }
    stepTo(t);
  }

  private aspect(): number {
    return this.win.innerWidth / Math.max(1, this.win.innerHeight);
  }

  private readonly resize = (): void => {
    this.picture?.setSize(this.win.innerWidth, this.win.innerHeight, this.win.devicePixelRatio);
  };
}
