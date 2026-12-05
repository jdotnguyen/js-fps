/**
 * Everything the Security Room loads (openspec ep02-ending-and-credits D1, D6, D8): the surface finishes it shows, the
 * kit registry it builds pieces with, Priya's body model, and a clip library of its own with her pack. It loads during
 * the platform reunion, while the session still runs, so nothing is shared with the game: the session is torn down
 * under the scene at the cut. `dispose` frees all of it; a failed or aborted load frees whatever arrived.
 */
import { BodyModelLibrary, validateBodyModelTable, type BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { disposeMaterials, type Materials } from '../render/materials.ts';
import type { PhotoSlotKey } from '../render/tex/manifest.ts';
import { KitRegistry } from '../world/registry.ts';
import type { SecurityRoomData } from './securityRoomData.ts';

/** Body models (data/bodyModelFiles.ts) the scene builds: Priya, and the guard dead at the desk (`corpse.model`). */
export const SCENE_BODIES = ['priya', 'guard1'] as const;

export interface SecurityRoomAssets {
  materials: Materials;
  registry: KitRegistry;
  bodies: BodyModelLibrary;
  mocap: MocapLibrary;
  /** Free the finishes, the body models and the clips. The stage built from them must be disposed first. */
  dispose(): void;
}

export interface SecurityRoomSources {
  baseUrl: string;
  /** A glTF loader that decodes the project's compressed GLBs. */
  gltf: () => Promise<BodyModelLoader>;
  /** A clip library of the scene's own, holding Priya's pack. */
  mocap: () => Promise<MocapLibrary>;
  /** The surface finishes, with photo textures for `slots` only. */
  materials: (slots: readonly PhotoSlotKey[]) => Promise<Materials>;
}

export async function loadSecurityRoomAssets(sources: SecurityRoomSources, data: Pick<SecurityRoomData, 'photoSlots'>, signal: AbortSignal): Promise<SecurityRoomAssets> {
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
  // Kit pieces the scene places are procedural: the registry loads no models.
  const registry = new KitRegistry({ glb: {} });
  own(() => registry.dispose());

  const finishes = async (): Promise<Materials> => {
    const m = await sources.materials(data.photoSlots);
    own(() => disposeMaterials(m));
    return m;
  };
  const cast = async (): Promise<void> => {
    await bodies.loadSet(SCENE_BODIES);
    const missing = SCENE_BODIES.filter((id) => bodies.state(id) !== 'ready');
    if (missing.length > 0) throw new Error(`security room: body model not loaded: ${missing.join(', ')}`);
  };

  let onAbort: () => void = quiet;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
  });
  try {
    const [materials, , mocap] = await Promise.race([Promise.all([finishes(), cast(), sources.mocap()]), aborted]);
    signal.throwIfAborted();
    return { materials, registry, bodies, mocap, dispose };
  } catch (err) {
    dispose();
    throw err;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
