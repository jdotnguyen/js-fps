import { BodyModelLibrary, validateBodyModelTable, type BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { castSpec } from '../actors/castLooks.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { loadStalker, type Stalker, type StalkerModelLoader } from '../render/fx/stalker.ts';
import { disposeMaterials, type Materials } from '../render/materials.ts';

/**
 * Everything Main Stairwell loads (openspec ep03-opening-and-cold-open D4): Giles and Okafor's cast bodies, a mocap
 * library, the Vault A Stalker rig for the live CCTV corridor feed, and all audio clips (3 reused Episode 2 R16a clips,
 * 7 new Main Stairwell lines, and stairwell ambience/SFX). Owns and disposes every asset it loaded on `dispose()`.
 */

export const MAIN_STAIRWELL_BODIES = [castSpec('giles', 'giles').model!, castSpec('okafor', 'okafor').model!] as const;

export interface MainStairwellFiles {
  ambience: string;
  deep: string;
  groan: readonly string[];
  drip: readonly string[];
  rumble: string;
  static: string;
  chirp: string;
  stinger: string;
  slam: readonly string[];
  heavySlam: string;
  roar: readonly string[];
  paChime: string;
  beacon: string;
  lines: ReadonlyMap<string, string>;
}

export interface MainStairwellClips {
  ambience: AudioBuffer;
  deep: AudioBuffer;
  groan: readonly AudioBuffer[];
  drip: readonly AudioBuffer[];
  rumble: AudioBuffer;
  static: AudioBuffer;
  chirp: AudioBuffer;
  stinger: AudioBuffer;
  slam: readonly AudioBuffer[];
  heavySlam: AudioBuffer;
  roar: readonly AudioBuffer[];
  paChime: AudioBuffer;
  beacon: AudioBuffer;
  lines: ReadonlyMap<string, AudioBuffer>;
}

export interface MainStairwellAssets {
  bodies: BodyModelLibrary;
  mocap: MocapLibrary;
  stalker: Stalker | null;
  /**
   * The station's finishes for the tower, the same the playable stairwell wears (ep03-stairwell-overhaul D1). Absent
   * (tests) the tower falls back to plain materials.
   */
  materials?: Materials | null;
  clips: MainStairwellClips;
  /** Free every model, rig and clip loaded for this scene. Stage bodies must be disposed first. */
  dispose(): void;
}

export interface MainStairwellSources {
  baseUrl: string;
  gltf: () => Promise<BodyModelLoader>;
  stalker?: () => Promise<Stalker | null>;
  /** The tower's photo-textured finishes (`STAIRWELL_TOWER_PHOTO_SLOTS`); none, and the tower uses plain materials. */
  materials?: () => Promise<Materials>;
  mocap: () => Promise<MocapLibrary>;
  audio: (url: string, signal: AbortSignal) => Promise<AudioBuffer>;
}

export async function loadMainStairwellAssets(
  sources: MainStairwellSources,
  files: MainStairwellFiles,
  signal: AbortSignal,
): Promise<MainStairwellAssets> {
  signal.throwIfAborted();
  const frees: Array<() => void> = [];
  let freed = false;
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

  const cast = async (): Promise<void> => {
    await bodies.loadSet(MAIN_STAIRWELL_BODIES);
    const missing = MAIN_STAIRWELL_BODIES.filter((id) => bodies.state(id) !== 'ready');
    if (missing.length > 0) throw new Error(`main stairwell: body model not loaded: ${missing.join(', ')}`);
  };

  const stalkerLoad = async (): Promise<Stalker | null> => {
    const loader: StalkerModelLoader = async (url) => (await sources.gltf()).loadAsync(url);
    const stalker = sources.stalker ? await sources.stalker() : await loadStalker(sources.baseUrl, loader);
    if (stalker) own(() => stalker.dispose());
    return stalker;
  };

  const finishes = async (): Promise<Materials | null> => {
    if (!sources.materials) return null;
    const m = await sources.materials();
    own(() => disposeMaterials(m));
    return m;
  };

  const clip = (url: string): Promise<AudioBuffer> => sources.audio(sources.baseUrl + url, signal);
  const takes = (urls: readonly string[]): Promise<AudioBuffer[]> => Promise.all(urls.map(clip));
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
    const [, library, stalker, materials, ambience, deep, groan, drip, rumble, radioStatic, chirp, stinger, slam, heavySlam, roar, paChime, beacon] = await Promise.race([
      Promise.all([
        cast(),
        sources.mocap(),
        stalkerLoad(),
        finishes(),
        clip(files.ambience),
        clip(files.deep),
        takes(files.groan),
        takes(files.drip),
        clip(files.rumble),
        clip(files.static),
        clip(files.chirp),
        clip(files.stinger),
        takes(files.slam),
        clip(files.heavySlam),
        takes(files.roar),
        clip(files.paChime),
        clip(files.beacon),
        voice(),
      ]),
      aborted,
    ]);
    signal.throwIfAborted();
    return {
      bodies,
      mocap: library,
      stalker,
      materials,
      clips: {
        ambience,
        deep,
        groan,
        drip,
        rumble,
        static: radioStatic,
        chirp,
        stinger,
        slam,
        heavySlam,
        roar,
        paChime,
        beacon,
        lines,
      },
      dispose,
    };
  } catch (err) {
    dispose();
    throw err;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
