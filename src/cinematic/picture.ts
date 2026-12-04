import * as THREE from 'three';
import {
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import type { Settings } from '../core/settings.ts';
import { applyQuality, createRenderer } from '../render/renderer.ts';
import { RENDER_TIERS } from '../render/tiers.ts';
import { compileForPlay } from '../render/warm.ts';
import type { FocusSample } from './timeline.ts';

/**
 * A cutscene's picture (openspec post-credits-two-weeks-before D1, D6; ep02-sub-descent-cinematic D2): depth of field,
 * then ACES tone mapping and a vignette, and SMAA on the tiers that have it. Not the game's post chain, which is built
 * around the station's grade.
 *
 * It draws on one of two surfaces. Given a canvas, it makes a renderer of its own and, when it ends, frees it with its
 * context and puts a fresh `#game` canvas in its place (the post-credits scene, once the session is gone). Given a
 * renderer, it borrows it (an opening cinematic, on the session's own) and, when it ends, frees only its own passes and
 * gives the renderer back as it found it (`keepRendererState`).
 */

/** Depth-of-field resolution per tier: Low runs the blur at half resolution, and the look is kept. */
export const FOCUS_RESOLUTION: Readonly<Record<Settings['quality'], number>> = { low: 0.5, medium: 0.75, high: 1 };
/**
 * `DepthOfFieldEffect` blurs by texels of its own buffer, so the same `bokehScale` looks different on every screen and
 * tier. The scenes' bokeh values are for a buffer this many rows tall (1080p at half resolution), and are scaled to it.
 */
export const BOKEH_ROWS = 540;

/** The effect's `bokehScale` that blurs a drawing buffer of `height` px, at `quality`, as `bokeh` is written. */
export function bokehScaleFor(bokeh: number, height: number, quality: Settings['quality']): number {
  return (bokeh * height * FOCUS_RESOLUTION[quality]) / BOKEH_ROWS;
}

/**
 * The focus range for a shot with no depth of field (`bokeh` 0): the circle of confusion is then all but 0 at every
 * depth, so the effect hands the frame through sharp, without mixing in its lower-resolution blur buffer (on Medium and
 * Low that buffer alone softens what it touches).
 */
export const NO_FOCUS_RANGE = 1e5;

/** The focus range the effect is given: the shot's, or none at all when it has no bokeh. */
export const focusRangeFor = (range: number, bokeh: number): number => (bokeh > 0 ? range : NO_FOCUS_RANGE);

/** Where the picture draws: a canvas it makes a renderer for and owns, or a renderer it borrows. */
export type PictureSurface = { canvas: HTMLCanvasElement } | { renderer: THREE.WebGLRenderer };

export interface Picture {
  /** For a stage's own bakes (the loft's lattice maps). */
  readonly renderer: Pick<THREE.WebGLRenderer, 'setRenderTarget' | 'render'>;
  /** Upload the scene's textures and compile its materials, so no shot stalls. */
  compile(): Promise<void>;
  render(focus: FocusSample, dt: number): void;
  setSize(width: number, height: number, devicePixelRatio: number): void;
  /** Free the chain. An owned renderer goes with its context and canvas; a borrowed one is given back as it was. */
  dispose(): void;
}

/** What of a renderer's state a picture changes and gives back (`keepRendererState`). */
export type KeptRenderer = Pick<
  THREE.WebGLRenderer,
  | 'toneMapping'
  | 'toneMappingExposure'
  | 'outputColorSpace'
  | 'autoClear'
  | 'shadowMap'
  | 'getSize'
  | 'setSize'
  | 'getPixelRatio'
  | 'setPixelRatio'
  | 'getClearColor'
  | 'setClearColor'
  | 'getClearAlpha'
  | 'getRenderTarget'
  | 'setRenderTarget'
>;

/**
 * Note what a picture may change on a borrowed renderer (tone mapping and its exposure, output colour space, auto-clear,
 * size and pixel ratio, clear colour and alpha, the shadow map's settings and the render target), and return what puts
 * it all back (ep02-sub-descent-cinematic D2).
 */
export function keepRendererState(renderer: KeptRenderer): () => void {
  const size = renderer.getSize(new THREE.Vector2());
  const pixelRatio = renderer.getPixelRatio();
  const clear = renderer.getClearColor(new THREE.Color());
  const clearAlpha = renderer.getClearAlpha();
  const { toneMapping, toneMappingExposure, outputColorSpace, autoClear } = renderer;
  const { enabled, type, autoUpdate } = renderer.shadowMap;
  const target = renderer.getRenderTarget();
  return () => {
    renderer.toneMapping = toneMapping;
    renderer.toneMappingExposure = toneMappingExposure;
    renderer.outputColorSpace = outputColorSpace;
    renderer.autoClear = autoClear;
    renderer.shadowMap.enabled = enabled;
    renderer.shadowMap.type = type;
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.shadowMap.needsUpdate = true;
    renderer.setClearColor(clear, clearAlpha);
    renderer.setRenderTarget(target);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(size.x, size.y);
  };
}

export function createPicture(surface: PictureSurface, quality: Settings['quality'], scene: THREE.Scene, camera: THREE.PerspectiveCamera): Picture {
  const owned = 'canvas' in surface;
  const renderer = owned ? createRenderer(surface.canvas, { quality } as Settings) : surface.renderer;
  const restore = owned ? null : keepRendererState(renderer);
  // The composer tone-maps (ToneMappingEffect, which applies the exposure).
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  const focus = new DepthOfFieldEffect(camera, { focusDistance: 1, focusRange: 1, bokehScale: 0, resolutionScale: FOCUS_RESOLUTION[quality] });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera, focus, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ offset: 0.3, darkness: 0.5 })));
  if (RENDER_TIERS[quality].smaa) composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM })));
  let disposed = false;
  const buffer = new THREE.Vector2();

  return {
    renderer,
    async compile() {
      scene.traverse((o) => {
        const material = (o as THREE.Mesh).material;
        for (const m of material ? (Array.isArray(material) ? material : [material]) : []) {
          for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) renderer.initTexture(v as THREE.Texture);
        }
      });
      await compileForPlay(renderer, scene, camera);
    },
    render(sample, dt) {
      focus.cocMaterial.focusDistance = sample.distance;
      focus.cocMaterial.focusRange = focusRangeFor(sample.range, sample.bokeh);
      focus.bokehScale = bokehScaleFor(sample.bokeh, renderer.getDrawingBufferSize(buffer).y, quality);
      composer.render(dt);
    },
    setSize(width, height, devicePixelRatio) {
      applyQuality(renderer, quality, devicePixelRatio);
      composer.setSize(width, height);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // The composer frees its own buffers and passes; it leaves the renderer alone.
      composer.dispose();
      if (restore) return restore();
      renderer.dispose();
      renderer.forceContextLoss();
      // A lost context stays lost: the next session needs a new canvas (as session.ts does when it lets its own go).
      const canvas = renderer.domElement;
      const fresh = canvas.ownerDocument.createElement('canvas');
      fresh.id = 'game';
      canvas.replaceWith(fresh);
    },
  };
}
