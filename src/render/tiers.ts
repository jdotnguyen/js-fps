import type { Settings } from '../core/settings.ts';
import type { VolumetricFogQuality } from './volumetricFog.ts';

/** Texture units the shadow atlas takes in every lit material, on every tier: its depth atlas and its light data. */
export const ATLAS_UNITS = 2;

export type Quality = Settings['quality'];

/** Every rendering budget one quality tier sets (render-quality spec). One edit here changes what a tier means. */
export interface RenderTier {
  /** Real fill point lights in each world's pool (render-lighting spec). With `fillToPeak`, the least it holds. */
  fillLights: number;
  /** High: a world sizes its fill pool to the most pooled lights its rooms can show at once, never below `fillLights`. */
  fillToPeak: boolean;
  /** Most fill lights this GPU's fragment uniforms allow (set by `clampTier`; Infinity in the table). */
  fillLightsMax: number;
  /** Native shadow-casting room spot lights (each with its own map and texture unit), on top of the flashlight. */
  shadowLights: number;
  /**
   * Tile edge (texels) of the shadow atlas, or 0 for none. With an atlas, every opted-in visible light casts shadows
   * through it, on top of the native spots and with no fixed count (render-lighting spec, High).
   */
  shadowAtlasTile: number;
  /** Of those, how many can project a light pattern (a cookie; shadow-rich-rooms D7). Each takes one more texture unit. */
  cookieSpots: number;
  shadowMapSize: number;
  /** Highest device pixel ratio rendered; Infinity renders at the display's own ratio. */
  pixelRatioCap: number;
  smaa: boolean;
  gtao: boolean;
  bloom: boolean;
  /** Room-bounded volumetric floor mist (volumetric-fog spec). */
  volumetricFog: VolumetricFogQuality;
  /** Texture anisotropy, or 'max' for the GPU's maximum. */
  anisotropy: number | 'max';
  /** Characters cast shadows up to this far from the camera (m). */
  characterShadowDistance: number;
}

export const RENDER_TIERS: Readonly<Record<Quality, Readonly<RenderTier>>> = Object.freeze({
  low: Object.freeze({ fillLights: 12, fillToPeak: false, fillLightsMax: Infinity, shadowLights: 0, shadowAtlasTile: 0, cookieSpots: 0, shadowMapSize: 512, pixelRatioCap: 1, smaa: false, gtao: false, bloom: false, volumetricFog: 'off', anisotropy: 8, characterShadowDistance: 15 }),
  medium: Object.freeze({ fillLights: 16, fillToPeak: false, fillLightsMax: Infinity, shadowLights: 2, shadowAtlasTile: 0, cookieSpots: 1, shadowMapSize: 1024, pixelRatioCap: 1.25, smaa: true, gtao: false, bloom: true, volumetricFog: 'medium', anisotropy: 8, characterShadowDistance: 15 }),
  // High: 2 native spots carry the light patterns at 2048; every other shadowed light goes to the atlas, uncapped.
  high: Object.freeze({ fillLights: 32, fillToPeak: true, fillLightsMax: Infinity, shadowLights: 2, shadowAtlasTile: 1024, cookieSpots: 2, shadowMapSize: 2048, pixelRatioCap: Infinity, smaa: true, gtao: true, bloom: true, volumetricFog: 'high', anisotropy: 'max', characterShadowDistance: 40 }),
});

/** What the GPU allows, read once at startup. */
export interface GpuLimits {
  /** MAX_TEXTURE_IMAGE_UNITS (fragment samplers). */
  maxTextures: number;
  /** MAX_FRAGMENT_UNIFORM_VECTORS. */
  maxFragmentUniforms: number;
  /** Samplers the heaviest lit material uses itself (maps plus environment). */
  materialUnits: number;
}

/** Fragment uniform vectors per point light (position, colour, distance and decay) in three's lights struct. */
const VECTORS_PER_POINT_LIGHT = 3;
/** Fragment uniform vectors per shadowed spot light (light struct plus shadow params). */
const VECTORS_PER_SHADOW_SPOT = 7;
/** Vectors left for the material, the hemisphere and key lights, fog and the flashlight. */
const RESERVED_FRAGMENT_VECTORS = 128;

/** Texture units the flashlight takes on every tier: its shadow map and its lens pattern (player-flashlight spec). */
export const FLASHLIGHT_UNITS = 2;

/**
 * A tier fitted to the GPU: native shadow lights and their patterns to the samplers left after the heaviest material,
 * the flashlight and the shadow atlas (patterns are cut first), fill lights to the fragment uniforms left after
 * those. The atlas's units are taken on every tier, since its loop is in every lit shader; its own light count has
 * no texture-unit or uniform cost (render/shadowAtlas.ts). Each cut is a warning.
 */
export function clampTier(tier: Readonly<RenderTier>, gpu: GpuLimits): { tier: RenderTier; warnings: string[] } {
  const out: RenderTier = { ...tier };
  const warnings: string[] = [];
  const unitsLeft = Math.max(0, gpu.maxTextures - gpu.materialUnits - FLASHLIGHT_UNITS - ATLAS_UNITS);
  const used = `${gpu.maxTextures} texture units, ${gpu.materialUnits} used by materials, ${FLASHLIGHT_UNITS} by the flashlight, ${ATLAS_UNITS} by the shadow atlas`;
  out.cookieSpots = Math.min(out.cookieSpots, out.shadowLights);
  const cookieFit = Math.max(0, Math.min(out.cookieSpots, unitsLeft - out.shadowLights));
  if (cookieFit < out.cookieSpots) {
    warnings.push(`light patterns ${out.cookieSpots} -> ${cookieFit}: ${used}`);
    out.cookieSpots = cookieFit;
  }
  if (out.shadowLights > unitsLeft) {
    warnings.push(`shadow lights ${out.shadowLights} -> ${unitsLeft}: ${used}`);
    out.shadowLights = unitsLeft;
  }
  const vectorsLeft = gpu.maxFragmentUniforms - RESERVED_FRAGMENT_VECTORS - (out.shadowLights + 1) * VECTORS_PER_SHADOW_SPOT;
  const fillFit = Math.max(0, Math.floor(vectorsLeft / VECTORS_PER_POINT_LIGHT));
  if (out.fillLights > fillFit) {
    warnings.push(`fill lights ${out.fillLights} -> ${fillFit}: ${gpu.maxFragmentUniforms} fragment uniform vectors`);
    out.fillLights = fillFit;
  }
  out.fillLightsMax = Math.min(out.fillLightsMax, fillFit);
  return { tier: out, warnings };
}

/** The tier's anisotropy as a number for this GPU. */
export function anisotropyFor(tier: Readonly<RenderTier>, gpuMax: number): number {
  return tier.anisotropy === 'max' ? gpuMax : Math.min(tier.anisotropy, gpuMax);
}

const TEXTURE_SLOTS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap',
  // MeshPhysicalMaterial's clearcoat (the Juggernaut's eyes and teeth, openspec rig-juggernaut D11).
  'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap',
] as const;

/**
 * Samplers a material binds for its own maps (the shadow budget's "material units"). Since r187 every
 * MeshStandardMaterial (and MeshPhysicalMaterial) program also binds three's `dfgLUT`; leaving it out let the
 * heaviest materials exceed the GPU's units on High (hull plates, lab decals: shader validation failed).
 */
export function materialTextureUnits(material: object, sceneEnvironment: boolean): number {
  const rec = material as Record<string, unknown>;
  let n = 0;
  for (const k of TEXTURE_SLOTS) if (rec[k]) n++;
  if (sceneEnvironment && !rec['envMap'] && 'envMapIntensity' in rec) n++;
  if (rec['isMeshStandardMaterial'] === true) n++;
  return n;
}
