/**
 * Episode 2's opening cinematic, the Sub Descent (openspec ep02-sub-descent-cinematic; specs opening-cinematic and
 * sub-descent-scene), on the shared cutscene player (player.ts). Josh Burrill, alone in TAG's personnel sub on the way
 * down to Thalassa, takes a call the player hears only his side of. The session makes it during its load
 * (app/openingCinematic.ts), on the session's own renderer, and plays it after the cold open; it frees what it loaded
 * when it ends, is skipped or fails. The caller loads ui/styles/cinematic.css beside the module.
 */
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS, type SampleName } from '../audio/sounds.ts';
import type { Settings } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep02/cinematic/sub_descent.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep02/dialogue/sub_descent.json' with { type: 'json' };
import speakersJson from '../data/dialogue/speakers.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateSubDescent, type SubDescentScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter, validateSpeakers } from '../data/types/dialogue.ts';
import { createGltfLoader } from '../render/gltf.ts';
import type * as THREE from 'three';
import type { createPicture } from './picture.ts';
import { CinematicPlayer, type CutView, type SceneData, type SceneWindow } from './player.ts';
import type { SceneAudioOutput, SceneSound } from './sceneAudio.ts';
import { loadSubDescentAssets, type SubDescentAssets, type SubDescentFiles, type SubDescentSources } from './subDescentAssets.ts';
import { startSubDescentAudio } from './subDescentAudio.ts';
import { JOSH, SubDescentStage } from './subDescentStage.ts';
import { sampleSubDescent, subDescentEnds, subDescentSchedule, type SubDescentSample, type SubDescentSchedule } from './subDescentTimeline.ts';
import type { SampleOptions } from './timeline.ts';

export interface SubDescentOptions {
  /** The session's renderer, borrowed: the picture gives its state back when it ends. */
  renderer: THREE.WebGLRenderer;
  audio: SceneAudioOutput;
  quality: Settings['quality'];
  reducedMotion: () => boolean;
  reducedFlashing: () => boolean;
  subtitles: () => boolean;
  parent?: HTMLElement;
  deps?: {
    win?: SceneWindow;
    loadAssets?: (files: SubDescentFiles, signal: AbortSignal) => Promise<SubDescentAssets>;
    createPicture?: typeof createPicture;
  };
}

const SCENE_FILE = 'data/episodes/ep02/cinematic/sub_descent.json';

/** The scene's data, validated (data/episodes/ep02/cinematic and dialogue). */
export function loadSubDescentData(): SceneData & { scene: SubDescentScene } {
  const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep02/dialogue/sub_descent.json');
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  const check = validateSubDescent({
    lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
    poses: new Set(Object.keys(posesJson.poses)),
    sounds: new Set(Object.keys(SAMPLE_URLS)),
  });
  const scene = validate(check, sceneJson, SCENE_FILE);
  const speakers = validate(validateSpeakers, speakersJson, 'data/dialogue/speakers.json');
  const names = Object.fromEntries(Object.entries(speakers).map(([id, s]) => [id, s.name]));
  return { label: 'sub descent', scene, ends: subDescentEnds(scene), lines, names };
}

/** Every recording of a registered sound. */
function sampleUrls(name: string): readonly string[] {
  const url: string | readonly string[] = SAMPLE_URLS[name as SampleName];
  return typeof url === 'string' ? [url] : url;
}

/** What the scene loads, by role, from its data. */
export function subDescentFiles(scene: SubDescentScene, data: SceneData): SubDescentFiles {
  const one = (name: string): string => sampleUrls(name)[0]!;
  const { sounds } = scene;
  return {
    ambience: one(sounds.ambience),
    motor: one(sounds.motor),
    water: one(sounds.water),
    creak: sampleUrls(sounds.creak),
    groan: sampleUrls(sounds.groan),
    ping: one(sounds.ping),
    ballast: one(sounds.ballast),
    flicker: one(sounds.flicker),
    moan: one(sounds.moan),
    dropout: one(sounds.dropout),
    surfacing: one(sounds.surfacing),
    buzz: one(sounds.buzz),
    clamps: one(sounds.clamps),
    lines: new Map(subDescentSchedule(scene).lines.map(({ id }) => [id, audioUrls(data.lines.get(id)!.audio)[0]!])),
  };
}

function sources(ctx: BaseAudioContext): SubDescentSources {
  return {
    baseUrl: import.meta.env.BASE_URL,
    gltf: createGltfLoader,
    mocap: async () => {
      const core = await import('../data/mocapCore.ts');
      return new MocapLibrary(core.default as unknown as RawMocapFile);
    },
    audio: async (url, signal) => {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return ctx.decodeAudioData(await res.arrayBuffer());
    },
  };
}

export class SubDescent extends CinematicPlayer<SubDescentAssets, SubDescentStage, SubDescentSample> {
  private readonly sub: SubDescentScene;
  private readonly plan: SubDescentSchedule;
  private readonly loadAssets: (files: SubDescentFiles, signal: AbortSignal) => Promise<SubDescentAssets>;
  private readonly reducedFlashing: () => boolean;

  constructor(opts: SubDescentOptions) {
    const data = loadSubDescentData();
    super(
      {
        surface: () => Promise.resolve({ renderer: opts.renderer }),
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
    this.sub = data.scene;
    this.plan = subDescentSchedule(data.scene);
    this.reducedFlashing = opts.reducedFlashing;
    this.loadAssets = opts.deps?.loadAssets ?? ((files, signal) => loadSubDescentAssets(sources(opts.audio.ctx), files, signal));
  }

  protected load(signal: AbortSignal): Promise<SubDescentAssets> {
    return this.loadAssets(subDescentFiles(this.sub, this.data), signal);
  }

  protected lineClip(id: string): AudioBuffer {
    return this.assets!.clips.lines.get(id)!;
  }

  protected makeStage(assets: SubDescentAssets, first: SubDescentSample): SubDescentStage {
    return new SubDescentStage(assets, this.sub, first.view!.cast[JOSH]!.pose);
  }

  protected sample(t: number, options: SampleOptions): SubDescentSample {
    return sampleSubDescent(this.sub, t, { ...options, reducedFlashing: this.reducedFlashing() });
  }

  protected cut(stage: SubDescentStage, view: CutView): void {
    stage.cut(view);
  }

  protected frame(stage: SubDescentStage, sample: SubDescentSample, t: number): void {
    stage.frame(sample, t);
  }

  protected startSound(t0: number): SceneSound {
    // The caller is heard only as the murmur bleeding from his earbud (D10).
    const fromEarbud = new Set(this.plan.lines.filter(({ id }) => this.data.lines.get(id)!.speaker === this.sub.call.caller).map(({ id }) => id));
    return startSubDescentAudio(this.opts.audio, this.assets!.clips, this.after, t0, this.plan, fromEarbud);
  }
}
