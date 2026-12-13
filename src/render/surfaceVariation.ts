import * as THREE from 'three';

// Each vertex of a triangular lattice chooses an independent sample offset. Neighbouring
// triangles share both edge samples. Texture gradients come from the continuous metre UVs.
// Offsets only, so brushed finishes retain their grain direction and physical scale.
export const surfaceSampling = /* glsl */ `
  vec2 sampleOffset(vec2 cell) {
    vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.xx + p.yz) * p.zy);
  }

  vec4 surfaceSample(sampler2D tex, vec2 uv) {
    vec2 lattice = vec2(uv.x - .57735 * uv.y, 1.1547 * uv.y) * 1.95;
    vec2 cell = floor(lattice);
    vec2 f = fract(lattice);
    float side = step(1., f.x + f.y);
    vec2 bary = mix(f, 1. - f, side);
    vec3 weights = vec3(1. - bary.x - bary.y, bary);
    weights *= weights;
    weights /= dot(weights, vec3(1.));
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    return weights.x * textureGrad(tex, uv + sampleOffset(cell + side), dx, dy)
         + weights.y * textureGrad(tex, uv + sampleOffset(cell + vec2(1.-side, side)), dx, dy)
         + weights.z * textureGrad(tex, uv + sampleOffset(cell + vec2(side, 1.-side)), dx, dy);
  }
`;

const chunks = ['map_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment',
  'normal_fragment_maps', 'aomap_fragment'] as const;

/** Opt-in for merged static surfaces only. Never patch the library material or a graphic. */
export function variedSurface(source: THREE.MeshStandardMaterial) {
  const mat = source.clone();
  mat.customProgramCacheKey = () => 'surface-variation-v1';
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = surfaceSampling + shader.fragmentShader;
    // All maps of a PBR set have the same scale. Sample them with the same offsets so
    // the colour, raised grain, occlusion and roughness of each mark stay registered.
    for (const chunk of chunks) {
      const code = THREE.ShaderChunk[chunk].replaceAll('texture2D(', 'surfaceSample(');
      shader.fragmentShader = shader.fragmentShader.replace('#include <' + chunk + '>', code);
    }
  };
  return mat;
}
