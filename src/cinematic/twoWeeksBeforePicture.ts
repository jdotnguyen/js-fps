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
import type { FocusSample } from './twoWeeksBeforeTimeline.ts';

/**
 * The post-credits scene's renderer on the `#game` canvas (openspec post-credits-two-weeks-before D1, D6): depth of field,
 * then ACES tone mapping and a vignette. Not the game's post chain, which is built around the station's grade.
 */

/** Depth-of-field resolution per tier: Low runs the blur at half resolution, and the look is kept. */
export const FOCUS_RESOLUTION: Readonly<Record<Settings['quality'], number>> = { low: 0.5, medium: 0.75, high: 1 };
/**
 * `DepthOfFieldEffect` blurs by texels of its own buffer, so the same `bokehScale` looks different on every screen and
 * tier. The scene's bokeh values are for a buffer this many rows tall (1080p at half resolution), and are scaled to it.
 */
export const BOKEH_ROWS = 540;

/** The effect's `bokehScale` that blurs a drawing buffer of `height` px, at `quality`, as `bokeh` is written. */
export function bokehScaleFor(bokeh: number, height: number, quality: Settings['quality']): number {
  return (bokeh * height * FOCUS_RESOLUTION[quality]) / BOKEH_ROWS;
}

export interface Picture {
  /** For the stage's lattice maps. */
  readonly renderer: Pick<THREE.WebGLRenderer, 'setRenderTarget' | 'render'>;
  /** Upload the scene's textures and compile its materials, so no shot stalls. */
  compile(): Promise<void>;
  render(focus: FocusSample, dt: number): void;
  setSize(width: number, height: number, devicePixelRatio: number): void;
  /** Free the chain and the context, and put a fresh `#game` canvas in place of the used one. */
  dispose(): void;
}

export function createPicture(canvas: HTMLCanvasElement, quality: Settings['quality'], scene: THREE.Scene, camera: THREE.PerspectiveCamera): Picture {
  const renderer = createRenderer(canvas, { quality } as Settings);
  // The composer tone-maps (ToneMappingEffect, which applies the exposure).
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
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
      focus.cocMaterial.focusRange = sample.range;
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
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      // A lost context stays lost: the next session needs a new canvas (as session.ts does when it lets its own go).
      const fresh = canvas.ownerDocument.createElement('canvas');
      fresh.id = 'game';
      canvas.replaceWith(fresh);
    },
  };
}
