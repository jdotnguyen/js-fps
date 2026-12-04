import { BodyModelLibrary, validateBodyModelTable, type BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import type { SubDescentClips } from './subDescentAudio.ts';

/**
 * Everything the Sub Descent loads (openspec ep02-sub-descent-cinematic D3): Josh's body, a clip library of its own, and
 * the sound: the sub's beds and one-shots and the lines. Its set is built in code (subDescentCabin.ts,
 * subDescentOcean.ts), so there is no room model to fetch. It loads during the session's load, beside the session's
 * own assets, and shares none of them: `dispose` frees all of it, and nothing the session holds. A failed or aborted
 * load frees whatever arrived, and whatever arrives later.
 */

/** Body models (data/bodyModelFiles.ts) the scene builds: only Josh; the caller is a murmur in his phone (D10). */
export const SUB_DESCENT_BODIES = ['josh'] as const;

/** Clip URLs under the public root, by role (a role with takes lists them all). */
export interface SubDescentFiles {
  ambience: string;
  motor: string;
  water: string;
  creak: readonly string[];
  groan: readonly string[];
  ping: string;
  ballast: string;
  flicker: string;
  moan: string;
  dropout: string;
  surfacing: string;
  clamps: string;
  /** His own phone buzzing on the table. */
  buzz: string;
  lines: ReadonlyMap<string, string>;
}

export interface SubDescentAssets {
  bodies: BodyModelLibrary;
  mocap: MocapLibrary;
  clips: SubDescentClips;
  /** Free every model and clip. Bodies built from them must be disposed first. */
  dispose(): void;
}

export interface SubDescentSources {
  baseUrl: string;
  gltf: () => Promise<BodyModelLoader>;
  mocap: () => Promise<MocapLibrary>;
  audio: (url: string, signal: AbortSignal) => Promise<AudioBuffer>;
}

export async function loadSubDescentAssets(sources: SubDescentSources, files: SubDescentFiles, signal: AbortSignal): Promise<SubDescentAssets> {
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
    await bodies.loadSet(SUB_DESCENT_BODIES);
    const missing = SUB_DESCENT_BODIES.filter((id) => bodies.state(id) !== 'ready');
    if (missing.length > 0) throw new Error(`sub descent: body model not loaded: ${missing.join(', ')}`);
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
    const [, library, ambience, motor, water, creak, groan, ping, ballast, flicker, moan, dropout, surfacing, clamps, buzz] = await Promise.race([
      Promise.all([
        cast(),
        sources.mocap(),
        clip(files.ambience),
        clip(files.motor),
        clip(files.water),
        takes(files.creak),
        takes(files.groan),
        clip(files.ping),
        clip(files.ballast),
        clip(files.flicker),
        clip(files.moan),
        clip(files.dropout),
        clip(files.surfacing),
        clip(files.clamps),
        clip(files.buzz),
        voice(),
      ]),
      aborted,
    ]);
    signal.throwIfAborted();
    return { bodies, mocap: library, clips: { ambience, motor, water, creak, groan, ping, ballast, flicker, moan, dropout, surfacing, clamps, buzz, lines }, dispose };
  } catch (err) {
    dispose();
    throw err;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
