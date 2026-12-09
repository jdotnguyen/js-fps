/**
 * Episode 3's opening cinematic, Main Stairwell (openspec ep03-opening-and-cold-open; specs opening-cinematic and
 * main-stairwell-scene), on the shared cutscene player (`player.ts`). Overlaps the tail of Episode 2's R16a radio call
 * from Giles and Okafor's stairwell perspective, reveals the Vault A Stalker on the wall surveillance terminal, and
 * launches into play as the PA announces 80% bulkhead integrity.
 */
import type * as THREE from 'three';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS, type SampleName } from '../audio/sounds.ts';
import type { Settings } from '../core/settings.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep03/cinematic/main_stairwell.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep03/dialogue/main_stairwell.json' with { type: 'json' };
import speakersJson from '../data/dialogue/speakers.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { audioUrls, validateChapter, validateSpeakers } from '../data/types/dialogue.ts';
import { currentAnisotropy } from '../render/anisotropy.ts';
import { createGltfLoader } from '../render/gltf.ts';
import { createMaterialsAsync, textureSizeFor } from '../render/materials.ts';
import { STAIRWELL_TOWER_PHOTO_SLOTS } from '../world/stairwellTower.ts';
import { loadMainStairwellAssets, type MainStairwellAssets, type MainStairwellFiles, type MainStairwellSources } from './mainStairwellAssets.ts';
import { startMainStairwellAudio } from './mainStairwellAudio.ts';
import { validateMainStairwell, type MainStairwellScene } from './mainStairwellData.ts';
import { MainStairwellStage } from './mainStairwellStage.ts';
import {
  mainStairwellEnds,
  mainStairwellSchedule,
  sampleMainStairwell,
  type MainStairwellSample,
  type MainStairwellSchedule,
} from './mainStairwellTimeline.ts';
import type { createPicture, Picture } from './picture.ts';
import { CinematicPlayer, type CutView, type SceneData, type SceneWindow } from './player.ts';
import type { SceneAudioOutput, SceneSound } from './sceneAudio.ts';
import type { SampleOptions } from './timeline.ts';

export interface MainStairwellOptions {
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
    loadAssets?: (files: MainStairwellFiles, signal: AbortSignal) => Promise<MainStairwellAssets>;
    createPicture?: typeof createPicture;
  };
}

const SCENE_FILE = 'data/episodes/ep03/cinematic/main_stairwell.json';

/** The scene's data, validated (`data/episodes/ep03/cinematic` and `dialogue`). */
export function loadMainStairwellData(): SceneData & { scene: MainStairwellScene } {
  const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep03/dialogue/main_stairwell.json');
  const lines = new Map(chapter.lines.map((l) => [l.id, l]));
  const check = validateMainStairwell({
    lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
    poses: new Set(Object.keys(posesJson.poses)),
    sounds: new Set(Object.keys(SAMPLE_URLS)),
  });
  const scene = validate(check, sceneJson, SCENE_FILE);
  const speakers = validate(validateSpeakers, speakersJson, 'data/dialogue/speakers.json');
  const names = Object.fromEntries(Object.entries(speakers).map(([id, s]) => [id, s.name]));
  // Distinguish radio-filtered overlap lines from live stairwell speech in subtitles.
  const radioSet = new Set(scene.radio.lines);
  for (const [id, line] of lines) {
    if (radioSet.has(id)) {
      const base = names[line.speaker] ?? line.speaker;
      lines.set(id, { ...line, speaker: `${line.speaker}_radio` });
      names[`${line.speaker}_radio`] = `${base} [radio]`;
    }
  }
  return { label: 'main stairwell', scene, ends: mainStairwellEnds(scene), lines, names };
}

function sampleUrls(name: string): readonly string[] {
  const url: string | readonly string[] = SAMPLE_URLS[name as SampleName];
  return typeof url === 'string' ? [url] : url;
}

export function mainStairwellFiles(scene: MainStairwellScene, data: SceneData): MainStairwellFiles {
  const one = (name: string): string => sampleUrls(name)[0]!;
  const { sounds } = scene;
  return {
    ambience: one(sounds.ambience),
    deep: one(sounds.deep),
    groan: sampleUrls(sounds.groan),
    drip: sampleUrls(sounds.drip),
    rumble: one(sounds.rumble),
    static: one(sounds.static),
    chirp: one(sounds.chirp),
    stinger: one(sounds.stinger),
    slam: sampleUrls(sounds.slam),
    heavySlam: one(sounds.heavySlam),
    roar: sampleUrls(sounds.roar),
    paChime: one(sounds.paChime),
    beacon: one(sounds.beacon),
    lines: new Map(mainStairwellSchedule(scene).lines.map(({ id }) => [id, audioUrls(data.lines.get(id)!.audio)[0]!])),
  };
}

function sources(ctx: BaseAudioContext, quality: Settings['quality']): MainStairwellSources {
  const baseUrl = import.meta.env.BASE_URL;
  return {
    baseUrl,
    gltf: createGltfLoader,
    // The playable stairwell's finishes, so the tower looks the same when the scene hands over to play.
    materials: () => createMaterialsAsync(textureSizeFor(quality), currentAnisotropy(), baseUrl, STAIRWELL_TOWER_PHOTO_SLOTS),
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

export class MainStairwell extends CinematicPlayer<MainStairwellAssets, MainStairwellStage, MainStairwellSample> {
  private readonly cfg: MainStairwellScene;
  private readonly plan: MainStairwellSchedule;
  private readonly loadAssets: (files: MainStairwellFiles, signal: AbortSignal) => Promise<MainStairwellAssets>;
  private readonly reducedFlashing: () => boolean;

  constructor(opts: MainStairwellOptions) {
    const data = loadMainStairwellData();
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
    this.cfg = data.scene;
    this.plan = mainStairwellSchedule(data.scene);
    this.reducedFlashing = opts.reducedFlashing;
    this.loadAssets = opts.deps?.loadAssets ?? ((files, signal) => loadMainStairwellAssets(sources(opts.audio.ctx, opts.quality), files, signal));
  }

  protected load(signal: AbortSignal): Promise<MainStairwellAssets> {
    return this.loadAssets(mainStairwellFiles(this.cfg, this.data), signal);
  }

  protected lineClip(id: string): AudioBuffer {
    return this.assets!.clips.lines.get(id)!;
  }

  protected makeStage(assets: MainStairwellAssets): MainStairwellStage {
    return new MainStairwellStage(assets, this.cfg);
  }

  protected override prepareStage(stage: MainStairwellStage, renderer: Picture['renderer']): void {
    stage.bindFeedRenderer(renderer as THREE.WebGLRenderer);
  }

  protected sample(t: number, options: SampleOptions): MainStairwellSample {
    return sampleMainStairwell(this.cfg, t, { ...options, reducedFlashing: this.reducedFlashing() });
  }

  protected cut(stage: MainStairwellStage, view: CutView): void {
    stage.cut(view);
  }

  protected frame(stage: MainStairwellStage, sample: MainStairwellSample, t: number): void {
    stage.frame(sample, t);
  }

  protected startSound(t0: number): SceneSound {
    return startMainStairwellAudio(this.opts.audio, this.assets!.clips, this.after, t0, this.plan);
  }
}
