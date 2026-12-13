import { BodyModelLibrary, validateBodyModelTable, type BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { castSpec } from '../actors/castLooks.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { disposeMaterials, type Materials } from '../render/materials.ts';

/** The film owns the two cast bodies, stairwell finishes and opening mix. */

export const MAIN_STAIRWELL_BODIES = [castSpec('giles', 'giles').model!, castSpec('okafor', 'okafor').model!] as const;

export interface MainStairwellFiles {
  ambience: string;
  deep: string;
  lift: string;
  groan: readonly string[];
  drip: readonly string[];
  static: string;
  panel: string;
  power: string;
  lines: ReadonlyMap<string, string>;
}

export interface MainStairwellClips {
  ambience: AudioBuffer;
  deep: AudioBuffer;
  lift: AudioBuffer;
  groan: readonly AudioBuffer[];
  drip: readonly AudioBuffer[];
  static: AudioBuffer;
  panel: AudioBuffer;
  power: AudioBuffer;
  lines: ReadonlyMap<string, AudioBuffer>;
}

export interface MainStairwellAssets {
  bodies: BodyModelLibrary;
  mocap: MocapLibrary;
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
    const [, library, materials, ambience, deep, lift, groan, drip, radioStatic, panel, power] = await Promise.race([
      Promise.all([
        cast(),
        sources.mocap(),
        finishes(),
        clip(files.ambience),
        clip(files.deep),
        clip(files.lift),
        takes(files.groan),
        takes(files.drip),
        clip(files.static),
        clip(files.panel),
        clip(files.power),
        voice(),
      ]),
      aborted,
    ]);
    signal.throwIfAborted();
    return {
      bodies,
      mocap: library,
      materials,
      clips: {
        ambience,
        deep,
        lift,
        groan,
        drip,
        static: radioStatic,
        panel,
        power,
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
