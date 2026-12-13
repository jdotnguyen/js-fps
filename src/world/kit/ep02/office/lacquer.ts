import * as THREE from 'three';
import { variedSurface } from '../../../../render/surfaceVariation.ts';

// Use the office study's offset sampling for each set of PBR maps before
// applying the local paint wear. Only static tiling finishes use this hook.
const variation = variedSurface(new THREE.MeshStandardMaterial()).onBeforeCompile;

// The material survives cloning for baked vertex AO. Grain is anchored to
// the station, so neighbouring doors and drawer fronts never repeat wear.
const grain = /* glsl */ `
varying vec3 vOfficePoint;
float officeHash(vec2 cell) {
  vec3 r = fract(cell.xyx * vec3(.1071, .0973, .1137));
  r += dot(r, r.yzx + 23.31);
  return fract((r.x + r.y) * r.z);
}
float officeNoise(vec2 uv) {
  vec2 c = floor(uv), f = fract(uv);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(officeHash(c), officeHash(c + vec2(1,0)), f.x),
             mix(officeHash(c + vec2(0,1)), officeHash(c + 1.0), f.x), f.y);
}
`;

const repaint = /* glsl */ `
{
  vec3 n = abs(inverseTransformDirection(normal, viewMatrix));
  vec2 p = n.y > .72 ? vOfficePoint.xz : vec2(vOfficePoint.x + vOfficePoint.z, vOfficePoint.y);
  float cloud = officeNoise(p * 3.32);
  float streak = officeNoise(p * vec2(59., 3.58) + .6 * cloud);
  float dust = officeNoise(p * 137.);
  float craters = officeNoise(p * 36.4);
  float paintLoss = smoothstep(.71, .88, .44*craters + .32*dust + .24*cloud);
  float bloom = smoothstep(.63, .83, .34*streak + .25*dust + .41*cloud);
  diffuseColor.rgb *= (.69 + .22*cloud + .26*dust + .17*streak);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.67,.42,.27), bloom);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45,.24,.094), paintLoss);
  // Warm bounce under the two lighting runs. Keep it on the overhead
  // facing and upper panels, leaving floor shadows and printed matter alone.
  vec2 delta = abs(vOfficePoint.xz - vec2(94.95, 70.)) - vec2(1.295, 1.48);
  float ceiling = smoothstep(1.8, 3.42, vOfficePoint.y);
  float bounce = ceiling * (.116 + .32 / (1. + dot(delta,delta)));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.,.75,.52) * bounce;
  roughnessFactor = clamp(roughnessFactor * (.72 + .36*cloud + .29*dust) + .16*bloom, .19, .96);
  metalnessFactor = mix(metalnessFactor, .58, paintLoss);
}
`;

export class Lacquer extends THREE.MeshStandardMaterial {
  override customProgramCacheKey() { return 'ep02-w4-lacquer'; }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) {
    variation(shader, renderer);
    shader.vertexShader = 'varying vec3 vOfficePoint;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nvOfficePoint = (modelMatrix * vec4(transformed,1.)).xyz;');
    shader.fragmentShader = grain + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + repaint);
  }
}
