import * as THREE from 'three';

/**
 * Custom PBR-integrated liquid and fluid-conduit shaders (shader-cookbook.md `onBeforeCompile` patterns).
 * Every injected material sets a unique `customProgramCacheKey` and stashes its uniform handle cleanly.
 */

export interface LiquidUniforms {
  uTime: { value: number };
  uSlosh: { value: number };
  uSloshDir: { value: number };
  uSwirl: { value: number };
  uColorBottom: { value: THREE.Color };
  uColorTop: { value: THREE.Color };
  uEmissiveColor: { value: THREE.Color };
  uEmissiveStrength: { value: number };
}

export interface LiquidMaterialHandle {
  material: THREE.MeshPhysicalMaterial;
  uniforms: LiquidUniforms;
}

/**
 * Volumetric-feeling glowing laboratory fluid for cylinder columns and the lower synthesis flask.
 * Assumes cylinder geometry spans local Y in [-0.5, +0.5] (unit height scaled on Y).
 */
export function createLiquidMaterial(opts: {
  bottomHex?: number;
  topHex?: number;
  emissiveHex?: number;
  emissiveStrength?: number;
} = {}): LiquidMaterialHandle {
  const uniforms: LiquidUniforms = {
    uTime: { value: 0 },
    uSlosh: { value: 0 },
    uSloshDir: { value: 1 },
    uSwirl: { value: 0 },
    uColorBottom: { value: new THREE.Color(opts.bottomHex ?? 0x9c4d10) },
    uColorTop: { value: new THREE.Color(opts.topHex ?? 0xf7b952) },
    uEmissiveColor: { value: new THREE.Color(opts.emissiveHex ?? 0xe8902e) },
    uEmissiveStrength: { value: opts.emissiveStrength ?? 0.9 },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.2,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `uniform float uTime;
       uniform float uSlosh;
       uniform float uSloshDir;
       varying vec3 vLiqLocal;
       varying vec2 vLiqUv;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vLiqLocal = position;
         vLiqUv = uv;
         float topMask = smoothstep(0.15, 0.5, position.y);
         float wave = sin(position.x * 16.0 + uTime * 9.5 * uSloshDir) * 0.028 * uSlosh
                    + cos(position.z * 14.0 - uTime * 7.2) * 0.014 * (uSlosh + 0.15);
         transformed.y += wave * topMask;`,
      );

    shader.fragmentShader =
      `uniform float uTime;
       uniform float uSwirl;
       uniform vec3 uColorBottom;
       uniform vec3 uColorTop;
       uniform vec3 uEmissiveColor;
       uniform float uEmissiveStrength;
       varying vec3 vLiqLocal;
       varying vec2 vLiqUv;\n` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float hNorm = clamp(vLiqLocal.y + 0.5, 0.0, 1.0);
           vec3 depthCol = mix(uColorBottom, uColorTop, pow(hNorm, 0.72));
           float swirlBand = sin(vLiqUv.x * 18.8495 + vLiqLocal.y * 10.0 - uTime * 5.2) * 0.5 + 0.5;
           depthCol = mix(depthCol, uColorTop * 1.25, swirlBand * uSwirl * 0.45);
           diffuseColor.rgb *= depthCol;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float meniscus = smoothstep(0.42, 0.5, vLiqLocal.y);
           float fres = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
           float shimmer = 0.88 + 0.12 * sin(vLiqLocal.y * 14.0 - uTime * 2.8 + vLiqUv.x * 6.2831);
           totalEmissiveRadiance += uEmissiveColor * (uEmissiveStrength * shimmer * (0.45 + 0.55 * fres) + meniscus * 1.15);`,
        );
  };
  material.customProgramCacheKey = () => 'chem-liquid-v1';

  return { material, uniforms };
}

export interface PipeFlowUniforms {
  uTime: { value: number };
  uFlowActive: { value: number };
  uFlowDir: { value: number };
  uFlowColor: { value: THREE.Color };
}

export interface PipeFlowMaterialHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: PipeFlowUniforms;
}

/**
 * Translucent glass conduit material that illuminates with directional glowing fluid pulses
 * along `TubeGeometry`'s UV.x axis whenever a transfer or synthesis drain is active.
 */
export function createPipeFlowMaterial(colorHex = 0xf4ae44): PipeFlowMaterialHandle {
  const uniforms: PipeFlowUniforms = {
    uTime: { value: 0 },
    uFlowActive: { value: 0 },
    uFlowDir: { value: 1 },
    uFlowColor: { value: new THREE.Color(colorHex) },
  };

  const material = new THREE.MeshStandardMaterial({
    color: 0xaad4e2,
    metalness: 0.08,
    roughness: 0.14,
    transparent: true,
    opacity: 0.44,
    envMapIntensity: 1.3,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      'varying vec2 vPipeUv;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPipeUv = uv;');

    shader.fragmentShader =
      `uniform float uTime;
       uniform float uFlowActive;
       uniform float uFlowDir;
       uniform vec3 uFlowColor;
       varying vec2 vPipeUv;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float pulse = fract(vPipeUv.x * 4.0 - uTime * 3.2 * uFlowDir);
         float slug = smoothstep(0.15, 0.5, pulse) * smoothstep(0.88, 0.5, pulse);
         float baseGlow = 0.35 + 0.95 * slug;
         totalEmissiveRadiance += uFlowColor * baseGlow * uFlowActive * 2.2;`,
      );
  };
  material.customProgramCacheKey = () => 'chem-pipe-flow-v1';

  return { material, uniforms };
}
