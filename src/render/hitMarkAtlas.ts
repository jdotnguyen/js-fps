/**
 * The claw mark atlas (`scripts/hit-marks-build.ts`), loaded once and shared: the grade draws Jay's hit marks from it
 * (player-hit-feedback D4) and the body shader draws wound slots from it (squad-hit-reactions D8).
 *
 * Channels are data, not colour: R the cut, G wet blood, B height, A draw-on order. It is read as stored.
 */
import * as THREE from 'three';

let shared: Promise<THREE.Texture> | null = null;
let loaded: THREE.Texture | null = null;

/** Vite's base path, or '/' outside a Vite build (node tests). */
function defaultBase(): string {
  return (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
}

/**
 * The atlas, loaded on first call and cached for every later one (the base of the first call wins). Mipmapped so a
 * mark on a distant body does not sparkle; the grade draws it magnified, so it still reads the full-size level.
 */
export function loadHitMarkAtlas(base: string = defaultBase()): Promise<THREE.Texture> {
  shared ??= new THREE.TextureLoader().loadAsync(`${base}assets/textures/fx/hit-marks.webp`).then(
    (t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.name = 'hit-marks';
      loaded = t;
      return t;
    },
    (error: unknown) => {
      shared = null; // a later call may try again
      throw error;
    },
  );
  return shared;
}

/** True for the shared atlas: its owners never dispose it, since others still sample it. */
export function isSharedHitMarkAtlas(t: THREE.Texture): boolean {
  return t === loaded;
}
