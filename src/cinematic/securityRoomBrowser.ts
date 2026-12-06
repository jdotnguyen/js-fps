/**
 * The Security Room with the game's own loaders and renderer (openspec ep02-ending-and-credits D2): a renderer of its own
 * on the scene's canvas, the cutscene picture chain borrowing it, the camera feeds' CCTV pass, the project's glTF loader,
 * a clip library of its own with Priya's pack, and the station's finishes. The shell imports this lazily.
 */
import * as THREE from 'three';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { loadMocapPacks } from '../actors/mocapPacks.ts';
import type { Settings } from '../core/settings.ts';
import { currentAnisotropy } from '../render/anisotropy.ts';
import { createFeedGl } from '../render/cameraFeedGl.ts';
import { createGltfLoader } from '../render/gltf.ts';
import { createMaterialsAsync, textureSizeFor } from '../render/materials.ts';
import { applyQuality, createRenderer } from '../render/renderer.ts';
import { createPicture } from './picture.ts';
import { SecurityRoom, type SecurityRoomOptions, type SecurityRoomView } from './securityRoom.ts';
import { loadSecurityRoomAssets, type SecurityRoomSources } from './securityRoomAssets.ts';
import { fetchOfficeRadio } from './securityRoomAudio.ts';
import { fetchDoorSound } from './securityRoomDoor.ts';
import { SecurityRoomStage } from './securityRoomStage.ts';
import { createHailVoice } from './securityRoomVoice.ts';

/** The game's loaders for the scene (exported for the sandbox). */
export function sources(quality: Settings['quality']): SecurityRoomSources {
  const baseUrl = import.meta.env.BASE_URL;
  return {
    baseUrl,
    gltf: createGltfLoader,
    // Not the shared library: the session still uses it, and this one goes with the scene.
    mocap: async () => {
      const core = await import('../data/mocapCore.ts');
      const lib = new MocapLibrary(core.default as unknown as RawMocapFile);
      await loadMocapPacks(lib, ['priya']);
      return lib;
    },
    materials: (slots) => createMaterialsAsync(textureSizeFor(quality), currentAnisotropy(), baseUrl, slots),
  };
}

export function createView(canvas: HTMLCanvasElement, quality: Settings['quality'], scene: THREE.Scene, camera: THREE.PerspectiveCamera): SecurityRoomView {
  const renderer = createRenderer(canvas, { quality } as Settings);
  applyQuality(renderer, quality);
  // Borrowed, so the picture leaves the canvas alone when it goes: the scene's canvas is not `#game`.
  const picture = createPicture({ renderer }, quality, scene, camera);
  const feed = createFeedGl({ renderer, scene, warn: (m) => console.warn(m) });
  let disposed = false;
  return {
    draw: feed,
    async compile() {
      feed.warm();
      await picture.compile();
    },
    render(focus, dt) {
      picture.render(focus, dt);
    },
    overlay(f) {
      // Alone: the picture was not drawn this frame, the feed replaces it.
      feed.overlay(f, true);
    },
    setSize(width, height, devicePixelRatio) {
      picture.setSize(width, height, devicePixelRatio);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      feed.dispose();
      picture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export type SecurityRoomGameOptions = Omit<SecurityRoomOptions, 'deps' | 'data'>;

export function createSecurityRoom(opts: SecurityRoomGameOptions): SecurityRoom {
  const src = sources(opts.quality);
  return new SecurityRoom({
    ...opts,
    deps: {
      win: window,
      loadAssets: (data, signal) => loadSecurityRoomAssets(src, data, signal),
      createStage: (data, assets, draw) => new SecurityRoomStage(data, assets, draw),
      createView,
      loadRadio: fetchOfficeRadio(opts.audio.ctx, src.baseUrl),
      loadDoor: fetchDoorSound(opts.sfx.ctx, src.baseUrl),
      createVoice: (output) => createHailVoice(output, src.baseUrl),
      warn: (m) => console.warn(m),
    },
  });
}
