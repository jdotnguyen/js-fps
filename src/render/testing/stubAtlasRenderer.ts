import type * as THREE from 'three';
import { installShadowAtlas } from '../shadowAtlas.ts';

/** What a stub renderer saw while the shadow atlas drew its tiles. */
export interface AtlasRenderLog {
  /** One entry per `shadowMap.render` call: the light drawn and the scissor rect its clear was limited to. */
  passes: Array<{ light: THREE.Light; scissor: [number, number, number, number] | null }>;
  /** `clear` calls made outside a shadow pass. */
  clears: number;
}

/**
 * A headless stand-in for the WebGLRenderer calls the shadow atlas makes (install, tile passes). Node tests use it to
 * install the atlas loop and to check which tiles a frame draws; nothing touches a GPU.
 */
export function stubAtlasRenderer(): { renderer: THREE.WebGLRenderer; log: AtlasRenderLog } {
  const log: AtlasRenderLog = { passes: [], clears: 0 };
  let scissor: [number, number, number, number] | null = null;
  let scissorTest = false;
  let lastClearScissor: [number, number, number, number] | null = null;
  let target: unknown = null;
  const renderer = {
    initRenderTarget: (): void => undefined,
    getRenderTarget: () => target,
    setRenderTarget: (t: unknown): void => void (target = t),
    clear(): void {
      lastClearScissor = scissorTest ? scissor : null;
      log.clears++;
    },
    state: {
      setScissorTest: (on: boolean): void => void (scissorTest = on),
      scissor: (v: THREE.Vector4): void => void (scissor = [v.x, v.y, v.z, v.w]),
    },
    shadowMap: {
      enabled: true,
      autoUpdate: false,
      needsUpdate: false,
      render(lights: THREE.Light[]): void {
        // Three clears the light's map once before drawing it (WebGLShadowMap.render).
        log.clears--;
        renderer.clear();
        for (const l of lights) {
          log.passes.push({ light: l, scissor: lastClearScissor });
          const shadow = (l as THREE.SpotLight).shadow;
          if (shadow) shadow.needsUpdate = false;
        }
        this.needsUpdate = false;
      },
    },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, log };
}

/** Install the shadow atlas loop for a node test process (idempotent). */
export function installAtlasForTests(): void {
  installShadowAtlas(stubAtlasRenderer().renderer);
}
