import * as THREE from 'three';
import type { Settings } from '../core/settings.ts';
import { RENDER_TIERS } from './tiers.ts';
import { installShadowAtlas } from './shadowAtlas.ts';

/**
 * Baseline renderer. The post chain, light pools and atmosphere are added by their own modules;
 * every per-tier budget comes from RENDER_TIERS (render-quality spec).
 */
/** r183 deprecates `PCFSoftShadowMap`; its `PCFShadowMap` is soft, with the width set per light by `shadow.radius`. */
export const SHADOW_MAP_TYPE: THREE.ShadowMapType = THREE.PCFShadowMap;

export function createRenderer(canvas: HTMLCanvasElement, settings: Readonly<Settings>): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = SHADOW_MAP_TYPE;
  // Before any material compiles: every lit shader gets the shadow atlas loop (render-lighting, High).
  installShadowAtlas(renderer);
  applyQuality(renderer, settings.quality);
  renderer.setSize(window.innerWidth, window.innerHeight);
  return renderer;
}

/** The pixel ratio a tier renders at on a display with `devicePixelRatio`. */
export function tierPixelRatio(quality: Settings['quality'], devicePixelRatio: number): number {
  return Math.min(devicePixelRatio, RENDER_TIERS[quality].pixelRatioCap);
}

export function applyQuality(renderer: Pick<THREE.WebGLRenderer, 'setPixelRatio'>, quality: Settings['quality'], devicePixelRatio = window.devicePixelRatio): void {
  renderer.setPixelRatio(tierPixelRatio(quality, devicePixelRatio));
}
