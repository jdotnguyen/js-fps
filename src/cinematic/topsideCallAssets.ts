import * as THREE from 'three';
import { BodyModelLibrary, validateBodyModelTable, type BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { disposeTexture } from '../render/materials.ts';

/**
 * Everything the post-credits scene loads (openspec post-credits-two-weeks-before D3; post-credits-topside-call D4): the
 * loft, the masked man's body, a mocap library of its own, the tablet's video and the sound clips. The session is gone
 * when it plays, so none of it is shared with the game, and `dispose` frees all of it. A failed or aborted load frees
 * whatever arrived, and whatever arrives later.
 */

export const LOFT_URL = 'assets/cinematic/loft16.glb';
/** Body models (data/bodyModelFiles.ts) the scene builds: only the masked man; Hale is a voice (topside-call D2). */
export const SCENE_BODIES = ['topside'] as const;
/** The CAM 04 clip on the tablet (scripts/capture-cam04.mjs): H.264 first, VP9 for browsers without it. */
export const FEED_URLS = ['assets/cinematic/cam04-feed.mp4', 'assets/cinematic/cam04-feed.webm'] as const;

/** The video calls the scene makes (an `HTMLVideoElement`, or a stand-in in tests). */
export type SceneVideo = Pick<HTMLVideoElement, 'play' | 'pause' | 'load' | 'removeAttribute' | 'currentTime' | 'paused' | 'duration'>;

/** Stop a video and let its decoder and buffered media go: pause, drop the source, and load the empty element. */
export function freeVideo(video: SceneVideo): void {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

/** Clip URLs under the public root, by role. */
export interface SceneFiles {
  music: string;
  crowd: string;
  bassHit: string;
  /** The phone: a burst of its buzz, the speaker coming on, the call-end tone. */
  buzz: string;
  speaker: string;
  hangUp: string;
  /** Voice clips by line id. */
  lines: ReadonlyMap<string, string>;
  /** The tablet's clip, each a version of it in another format, in order of preference. */
  feed: readonly string[];
}

export interface SceneClips {
  music: AudioBuffer;
  crowd: AudioBuffer;
  bassHit: AudioBuffer;
  buzz: AudioBuffer;
  speaker: AudioBuffer;
  hangUp: AudioBuffer;
  lines: ReadonlyMap<string, AudioBuffer>;
}

export interface SceneAssets {
  loft: THREE.Object3D;
  bodies: BodyModelLibrary;
  mocap: MocapLibrary;
  clips: SceneClips;
  /** The tablet's clip, ready to play from its start. */
  video: SceneVideo;
  /** Free every model, texture, clip and the video. Bodies built from them must be disposed first. */
  dispose(): void;
}

export interface SceneSources {
  /** Path the public files are under (`import.meta.env.BASE_URL` in the game). */
  baseUrl: string;
  /** A glTF loader that decodes the project's compressed GLBs. */
  gltf: () => Promise<BodyModelLoader>;
  /** A clip library of the scene's own (the core clips; no character pack). */
  mocap: () => Promise<MocapLibrary>;
  /** Fetch and decode one sound; rejects when it cannot. */
  audio: (url: string, signal: AbortSignal) => Promise<AudioBuffer>;
  /**
   * A muted video of the first of `urls` the browser can play, resolved once it can play through; rejects (having freed
   * it) when it cannot.
   */
  video: (urls: readonly string[], signal: AbortSignal) => Promise<SceneVideo>;
}

/** Free a loaded glTF scene: every geometry, material and texture under `root`, with the textures' image data. */
export function disposeTree(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
    m.dispose();
  }
  for (const t of textures) {
    disposeTexture(t);
    t.source.data = null;
  }
  root.removeFromParent();
}

export async function loadSceneAssets(sources: SceneSources, files: SceneFiles, signal: AbortSignal): Promise<SceneAssets> {
  signal.throwIfAborted();
  const frees: Array<() => void> = [];
  let freed = false;
  /** Register what to free; a load that finishes after the rest was freed is freed at once. */
  const own = (free: () => void): void => {
    if (freed) free();
    else frees.push(free);
  };
  const dispose = (): void => {
    if (freed) return;
    freed = true;
    for (const free of frees.splice(0).reverse()) free();
  };

  const quiet = (): void => undefined;
  const bodies = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'), { loader: sources.gltf, info: quiet });
  bodies.baseUrl = sources.baseUrl;
  own(() => bodies.dispose());
  const lines = new Map<string, AudioBuffer>();
  own(() => lines.clear());

  const loft = async (): Promise<THREE.Object3D> => {
    const loader = await sources.gltf();
    const { scene } = await loader.loadAsync(sources.baseUrl + LOFT_URL);
    own(() => disposeTree(scene));
    return scene;
  };
  const cast = async (): Promise<void> => {
    await bodies.loadSet(SCENE_BODIES);
    const missing = SCENE_BODIES.filter((id) => bodies.state(id) !== 'ready');
    if (missing.length > 0) throw new Error(`topside call: body model not loaded: ${missing.join(', ')}`);
  };
  const clip = (url: string): Promise<AudioBuffer> => sources.audio(sources.baseUrl + url, signal);
  const feed = async (): Promise<SceneVideo> => {
    const video = await sources.video(files.feed.map((url) => sources.baseUrl + url), signal);
    own(() => freeVideo(video));
    return video;
  };
  const voice = async (): Promise<void> => {
    await Promise.all(
      [...files.lines].map(async ([id, url]) => {
        const buffer = await clip(url);
        if (!freed) lines.set(id, buffer);
      }),
    );
  };

  let onAbort: () => void = quiet;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    const [room, , library, music, crowd, bassHit, , video, buzz, speaker, hangUp] = await Promise.race([
      Promise.all([loft(), cast(), sources.mocap(), clip(files.music), clip(files.crowd), clip(files.bassHit), voice(), feed(), clip(files.buzz), clip(files.speaker), clip(files.hangUp)]),
      aborted,
    ]);
    signal.throwIfAborted();
    return { loft: room, bodies, mocap: library, clips: { music, crowd, bassHit, buzz, speaker, hangUp, lines }, video, dispose };
  } catch (err) {
    dispose();
    throw err;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
