/**
 * The post-credits scene ("topside call") inside the end credits after the slice (openspec post-credits-topside-call). One
 * lazily loaded module that owns its renderer, assets, timeline and audio from start to dispose (D1): the shell calls
 * `prepare()` while the headline cards play, `play(signal)` when they end, and `dispose()` if the credits close first.
 * The caller loads ui/styles/topsideCall.css beside the module.
 */
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS, TOPSIDE_CROWD, type SampleName } from '../audio/sounds.ts';
import type { Settings } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep01/cinematic/topside_call.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep01/dialogue/topside_call.json' with { type: 'json' };
import speakersJson from '../data/dialogue/speakers.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateCinematic, type CinematicScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter, validateSpeakers, type DialogueLine } from '../data/types/dialogue.ts';
import { subtitleDuration } from '../dialogue/library.ts';
import { createGltfLoader } from '../render/gltf.ts';
import { FEED_URLS, freeVideo, loadSceneAssets, type SceneAssets, type SceneFiles, type SceneSources, type SceneVideo } from './topsideCallAssets.ts';
import { SceneAudio, type SceneAudioOutput } from './topsideCallAudio.ts';
import { createPicture, type Picture } from './topsideCallPicture.ts';
import { TopsideCallStage } from './topsideCallStage.ts';
import { sampleTimeline, timelineSchedule, type TimelineSample } from './topsideCallTimeline.ts';

export type { SceneAudioOutput };

/** `prepare()` gives up after this long, and the scene is skipped (D3). */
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

export interface TopsideCallDeps {
  win: SceneWindow;
  loadAssets: (files: SceneFiles, signal: AbortSignal) => Promise<SceneAssets>;
  createPicture: typeof createPicture;
}

export interface TopsideCallOptions {
  /** Resolves with the `#game` canvas once the session has released it: two WebGL contexts must not overlap. */
  canvas: () => Promise<HTMLCanvasElement>;
  audio: SceneAudioOutput;
  quality: Settings['quality'];
  reducedMotion: () => boolean;
  subtitles: () => boolean;
  /** Where the scene's overlay goes (default `document.body`). */
  parent?: HTMLElement;
  deps?: Partial<TopsideCallDeps>;
}

/** The scene's data, validated (data/episodes/ep01/cinematic and dialogue). */
function loadData(): { scene: CinematicScene; lines: ReadonlyMap<string, DialogueLine>; names: Readonly<Record<string, string>> } {
  const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep01/dialogue/topside_call.json');
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  const check = validateCinematic({ lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])), poses: new Set(Object.keys(posesJson.poses)), sounds: new Set(Object.keys(SAMPLE_URLS)) });
  const scene = validate(check, sceneJson, 'data/episodes/ep01/cinematic/topside_call.json');
  const speakers = validate(validateSpeakers, speakersJson, 'data/dialogue/speakers.json');
  const names = Object.fromEntries(Object.entries(speakers).map(([id, s]) => [id, s.name]));
  return { scene, lines, names };
}

/** The first recording of a registered sound. */
function sampleUrl(name: string): string {
  const url: string | readonly string[] = SAMPLE_URLS[name as SampleName];
  return typeof url === 'string' ? url : url[0]!;
}

/** The game's loaders: the project's glTF loader, a clip library, and `fetch` decoded on the scene's audio context. */
function sources(ctx: BaseAudioContext): SceneSources {
  return {
    baseUrl: import.meta.env.BASE_URL,
    gltf: createGltfLoader,
    // Not the shared library: the title screen may be filling that one, and this one goes with the scene.
    mocap: async () => {
      const core = await import('../data/mocapCore.ts');
      return new MocapLibrary(core.default as unknown as RawMocapFile);
    },
    audio: async (url, signal) => {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return ctx.decodeAudioData(await res.arrayBuffer());
    },
    video: loadVideo,
  };
}

/** The MIME type a clip's extension stands for. */
const videoType = (url: string): string => (url.endsWith('.webm') ? 'video/webm; codecs="vp9"' : 'video/mp4; codecs="avc1.64001e"');

/**
 * A muted, inline video of the first clip this browser can play (open-source Chromium has no H.264), resolved once it
 * can play through. A failure or an abort frees it and rejects.
 */
function loadVideo(urls: readonly string[], signal: AbortSignal): Promise<SceneVideo> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const url = urls.find((u) => video.canPlayType(videoType(u)) !== '');
    const done = (): void => {
      video.removeEventListener('canplaythrough', ready);
      video.removeEventListener('error', failed);
      signal.removeEventListener('abort', failed);
    };
    const ready = (): void => {
      done();
      resolve(video);
    };
    const failed = (): void => {
      done();
      freeVideo(video);
      reject(signal.aborted ? signal.reason : new Error(`topside call: the feed would not load (${url ?? 'no playable format'})`));
    };
    if (!url) return failed();
    video.addEventListener('canplaythrough', ready);
    video.addEventListener('error', failed);
    signal.addEventListener('abort', failed, { once: true });
    video.src = url;
    video.load();
  });
}

interface Overlay {
  root: HTMLElement;
  show(black: number, card: number): void;
  say(line: { id: string; name: string; text: string } | null): void;
}

/** The black layer, the opening card and the subtitles, over the picture (and over the credits underneath). */
function createOverlay(parent: HTMLElement, card: CinematicScene['card']): Overlay {
  const el = (tag: string, className: string, text = ''): HTMLElement => {
    const node = parent.ownerDocument.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const root = el('div', 'topside-call');
  const black = el('div', 'topside-call-black');
  const title = el('div', 'topside-call-card');
  title.append(el('div', 'topside-call-card-text', card.text));
  if (card.subtext) title.append(el('div', 'topside-call-card-subtext', card.subtext));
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
      row.append(el('span', 'subtitle-name', `${line.name}: `), el('span', '', line.text));
      subtitles.replaceChildren(row);
    },
  };
}

export class TopsideCall {
  private readonly opts: TopsideCallOptions;
  private readonly win: SceneWindow;
  private readonly deps: Omit<TopsideCallDeps, 'win'>;
  private readonly data = loadData();
  private readonly plan = timelineSchedule(this.data.scene);
  /** What happens to the bodies, in scene time: the later cuts and every line. */
  private readonly events: ReadonlyArray<{ at: number; run: (late: number) => void }>;
  private readonly abort = new AbortController();
  private preparing: Promise<void> | null = null;
  private assets: SceneAssets | null = null;
  private stage: TopsideCallStage | null = null;
  private picture: Picture | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private overlay: Overlay | null = null;
  private audio: SceneAudio | null = null;
  private frameId: number | null = null;
  private endRun: (() => void) | null = null;
  private played = false;
  private disposed = false;
  /** Scene time the bodies have been advanced to, and the next event they have not reached. */
  private simTime = 0;
  private nextEvent = 0;
  private lastFrame = 0;

  constructor(opts: TopsideCallOptions) {
    this.opts = opts;
    this.win = opts.deps?.win ?? window;
    this.deps = {
      loadAssets: opts.deps?.loadAssets ?? ((files, signal) => loadSceneAssets(sources(opts.audio.ctx), files, signal)),
      createPicture: opts.deps?.createPicture ?? createPicture,
    };
    const { scene, lines } = this.data;
    const cuts = scene.shots.slice(1).map((shot) => ({
      at: shot.start,
      run: () => this.stage!.cut({ pose: shot.topside.pose, look: shot.topside.look === null ? null : scene.staging.marks[shot.topside.look]! }),
    }));
    const speech = this.plan.lines.map(({ id, at }) => ({
      at,
      run: (late: number) => {
        const line = lines.get(id)!;
        if (late <= LATE) this.stage!.speak(line.speaker, line.text, line.emote, this.assets!.clips.lines.get(id)!.duration + JAW_TAIL, id);
      },
    }));
    this.events = [...cuts, ...speech].sort((a, b) => a.at - b.at);
    this.simTime = this.plan.pictureAt;
  }

  /**
   * Load the scene's assets and compile its shaders. Rejects, with everything freed, when an asset fails, when it takes
   * longer than the ceiling, or when the scene is disposed first. Later calls share the first.
   */
  prepare(): Promise<void> {
    if (this.preparing) return this.preparing;
    if (this.disposed) return Promise.reject(new Error('topside call: already disposed'));
    this.preparing = this.runPrepare();
    // Whoever plays the scene hears of a failure; a prepare nobody plays must not go unhandled.
    this.preparing.catch(() => undefined);
    return this.preparing;
  }

  private async runPrepare(): Promise<void> {
    const { signal } = this.abort;
    const ceiling = this.win.setTimeout(() => this.abort.abort(new Error(`topside call: not ready after ${PREPARE_CEILING_MS / 1000} s`)), PREPARE_CEILING_MS);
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
    const { scene, lines } = this.data;
    const files: SceneFiles = {
      music: sampleUrl(scene.sounds.music),
      crowd: sampleUrl(TOPSIDE_CROWD),
      bassHit: sampleUrl(scene.sounds.bassHit),
      buzz: sampleUrl(scene.sounds.buzz),
      speaker: sampleUrl(scene.sounds.speaker),
      hangUp: sampleUrl(scene.sounds.hangUp),
      lines: new Map(this.plan.lines.map(({ id }) => [id, audioUrls(lines.get(id)!.audio)[0]!])),
      feed: FEED_URLS,
    };
    const loading = this.deps.loadAssets(files, signal).then((assets) => {
      if (signal.aborted) {
        assets.dispose();
        throw signal.reason;
      }
      this.assets = assets;
    });
    const [canvas] = await Promise.all([this.opts.canvas(), loading]);
    signal.throwIfAborted();
    const first = sampleTimeline(scene, this.plan.pictureAt, this.sampling()).view!;
    this.stage = new TopsideCallStage(this.assets!, scene.staging, first.topside.pose);
    this.canvas = canvas;
    this.picture = this.deps.createPicture(canvas, this.opts.quality, this.stage.scene, this.stage.camera);
    this.resize();
    this.stage.bakeLattice(this.picture.renderer);
    this.stage.setCamera(first.camera, this.aspect());
    this.stage.cut(first.topside);
    const firstSample = sampleTimeline(scene, this.plan.pictureAt, this.sampling());
    this.stage.props(firstSample.phone, firstSample.feed, this.plan.pictureAt);
    this.stage.settle();
    await this.picture.compile();
    signal.throwIfAborted();
    // One frame under the credits: the passes' own shaders, the shadow programs and the shadow maps are made now.
    this.picture.render(first.focus, 0);
  }

  /**
   * Play the scene over the credits: black until it is ready, then the card and the shots, and resolve 2 s after the bass
   * hit. Aborting `signal` stops it and frees everything, and it resolves. Rejects, freed, when it cannot play.
   */
  async play(signal: AbortSignal): Promise<void> {
    if (this.played) throw new Error('topside call: already played');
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
    this.abort.abort(new Error('topside call: disposed'));
    this.release();
    this.endRun?.();
    this.endRun = null;
  }

  /** The end of the scene: free the picture and the assets, and let the bass hit ring on into the scroll. */
  private finish(): void {
    this.disposed = true;
    this.release();
    // Kept, so closing the credits during the ring-out still silences it.
    this.audio?.end();
  }

  private release(): void {
    if (this.frameId !== null) this.win.cancelAnimationFrame(this.frameId);
    this.frameId = null;
    this.win.removeEventListener('resize', this.resize);
    this.overlay?.root.remove();
    this.overlay = null;
    // The stage first: its bodies are built from the assets' models. The renderer last, so it sees every disposal.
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
    if ((ctx.state as AudioContextState) !== 'running') throw new Error('topside call: audio would not start');
  }

  /** Start the sound and draw each frame at the audio clock's time, until the scene is over. */
  private run(): Promise<void> {
    const { ctx } = this.opts.audio;
    this.audio = new SceneAudio(this.opts.audio, this.assets!.clips, (ms, fn) => void this.win.setTimeout(fn, ms));
    const t0 = ctx.currentTime + LEAD;
    // Hale is heard through the phone (design D2).
    const onPhone = new Set(this.plan.lines.filter(({ id }) => this.data.lines.get(id)!.speaker === this.plan.phone.caller).map(({ id }) => id));
    this.audio.start(t0, this.plan, onPhone);
    this.canvas!.classList.add('topside-call-picture');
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

  private sampling(): Parameters<typeof sampleTimeline>[2] {
    return {
      reducedMotion: this.opts.reducedMotion(),
      lineSeconds: (id) => {
        const line = this.data.lines.get(id)!;
        return Math.max(this.assets!.clips.lines.get(id)!.duration, subtitleDuration(line.text, line.minDuration));
      },
    };
  }

  private draw(t: number): TimelineSample {
    const sample = sampleTimeline(this.data.scene, t, this.sampling());
    const dt = Math.max(0, t - this.lastFrame);
    this.lastFrame = t;
    const { view } = sample;
    if (view) {
      this.stage!.headTilt = view.headTilt;
      this.stage!.move = view.move;
      this.stage!.props(sample.phone, sample.feed, t);
    }
    this.advance(Math.min(t, this.plan.bassHitAt));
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
