/**
 * The post-credits scene ("topside call") inside the end credits after the slice (openspec post-credits-topside-call), on
 * the shared cutscene player (player.ts; ep02-sub-descent-cinematic D2). One lazily loaded module that owns its renderer,
 * assets, timeline and audio from start to dispose (post-credits-two-weeks-before D1): the shell calls `prepare()` while
 * the headline cards play, `play(signal)` when they end, and `dispose()` if the credits close first. The caller loads
 * ui/styles/cinematic.css beside the module.
 */
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS, TOPSIDE_CROWD, type SampleName } from '../audio/sounds.ts';
import type { Settings } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep01/cinematic/topside_call.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep01/dialogue/topside_call.json' with { type: 'json' };
import speakersJson from '../data/dialogue/speakers.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateTopsideCall, type TopsideCallScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter, validateSpeakers } from '../data/types/dialogue.ts';
import { createGltfLoader } from '../render/gltf.ts';
import type { createPicture } from './picture.ts';
import { CinematicPlayer, type CutView, type SceneData, type SceneWindow } from './player.ts';
import type { SceneAudioOutput, SceneSound } from './sceneAudio.ts';
import { FEED_URLS, freeVideo, loadSceneAssets, type SceneAssets, type SceneFiles, type SceneSources, type SceneVideo } from './topsideCallAssets.ts';
import { startTopsideCallAudio } from './topsideCallAudio.ts';
import { TopsideCallStage } from './topsideCallStage.ts';
import type { SampleOptions } from './timeline.ts';
import { sampleTimeline, sceneEnds, timelineSchedule, type TimelineSample, type TimelineSchedule } from './topsideCallTimeline.ts';

export type { SceneAudioOutput, SceneWindow };
export { PREPARE_CEILING_MS } from './player.ts';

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

/** The masked man: the scene's one actor (Hale is a voice on the phone, topside-call D2). */
const TOPSIDE = 'topside';

/** The scene's data, validated (data/episodes/ep01/cinematic and dialogue). */
function loadData(): SceneData & { scene: TopsideCallScene } {
  const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep01/dialogue/topside_call.json');
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  const check = validateTopsideCall({ lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])), poses: new Set(Object.keys(posesJson.poses)), sounds: new Set(Object.keys(SAMPLE_URLS)) });
  const scene = validate(check, sceneJson, 'data/episodes/ep01/cinematic/topside_call.json');
  const speakers = validate(validateSpeakers, speakersJson, 'data/dialogue/speakers.json');
  const names = Object.fromEntries(Object.entries(speakers).map(([id, s]) => [id, s.name]));
  return { label: 'topside call', scene, ends: sceneEnds(scene), lines, names };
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

export class TopsideCall extends CinematicPlayer<SceneAssets, TopsideCallStage, TimelineSample> {
  private readonly topside: TopsideCallScene;
  private readonly plan: TimelineSchedule;
  private readonly loadAssets: TopsideCallDeps['loadAssets'];

  constructor(opts: TopsideCallOptions) {
    const data = loadData();
    super(
      {
        surface: () => opts.canvas().then((canvas) => ({ canvas })),
        audio: opts.audio,
        quality: opts.quality,
        reducedMotion: opts.reducedMotion,
        subtitles: opts.subtitles,
        parent: opts.parent,
        win: opts.deps?.win,
        createPicture: opts.deps?.createPicture,
      },
      data,
    );
    this.topside = data.scene;
    this.plan = timelineSchedule(data.scene);
    this.loadAssets = opts.deps?.loadAssets ?? ((files, signal) => loadSceneAssets(sources(opts.audio.ctx), files, signal));
  }

  protected load(signal: AbortSignal): Promise<SceneAssets> {
    const { sounds } = this.topside;
    const files: SceneFiles = {
      music: sampleUrl(sounds.music),
      crowd: sampleUrl(TOPSIDE_CROWD),
      bassHit: sampleUrl(sounds.bassHit),
      buzz: sampleUrl(sounds.buzz),
      speaker: sampleUrl(sounds.speaker),
      hangUp: sampleUrl(sounds.hangUp),
      lines: new Map(this.plan.lines.map(({ id }) => [id, audioUrls(this.data.lines.get(id)!.audio)[0]!])),
      feed: FEED_URLS,
    };
    return this.loadAssets(files, signal);
  }

  protected lineClip(id: string): AudioBuffer {
    return this.assets!.clips.lines.get(id)!;
  }

  protected makeStage(assets: SceneAssets, first: TimelineSample): TopsideCallStage {
    return new TopsideCallStage(assets, this.topside.staging, first.view!.cast[TOPSIDE]!.pose);
  }

  protected override prepareStage(stage: TopsideCallStage, renderer: Parameters<TopsideCallStage['bakeLattice']>[0]): void {
    stage.bakeLattice(renderer);
  }

  protected sample(t: number, options: SampleOptions): TimelineSample {
    return sampleTimeline(this.topside, t, options);
  }

  protected cut(stage: TopsideCallStage, view: CutView): void {
    stage.cut(view.cast[TOPSIDE]!);
  }

  protected frame(stage: TopsideCallStage, sample: TimelineSample, t: number): void {
    const { view } = sample;
    if (view) {
      stage.headTilt = view.headTilt;
      stage.move = view.move;
    }
    stage.props(sample.phone, sample.feed, t);
  }

  protected startSound(t0: number): SceneSound {
    // Hale is heard through the phone (design D2).
    const onPhone = new Set(this.plan.lines.filter(({ id }) => this.data.lines.get(id)!.speaker === this.plan.phone.caller).map(({ id }) => id));
    return startTopsideCallAudio(this.opts.audio, this.assets!.clips, this.after, t0, this.plan, onPhone);
  }
}
