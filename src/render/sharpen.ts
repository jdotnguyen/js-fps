import * as THREE from 'three';
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';

/**
 * Contrast-adaptive sharpening for a frame rendered below the tier's pixel ratio (render-quality spec "Sharpening while
 * scaled"; mac-gpu-performance D5). Five taps: the centre is pushed away from its cross's mean, less where the local
 * contrast is already high, and the result is clamped to the cross's min and max so an edge never gains a bright or
 * dark rim. It samples its neighbours, so it is a convolution effect in its own pass.
 */
const FRAGMENT = /* glsl */ `
uniform float strength;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  vec3 n = texture2D(inputBuffer, uv + vec2(0.0, texelSize.y)).rgb;
  vec3 s = texture2D(inputBuffer, uv - vec2(0.0, texelSize.y)).rgb;
  vec3 e = texture2D(inputBuffer, uv + vec2(texelSize.x, 0.0)).rgb;
  vec3 w = texture2D(inputBuffer, uv - vec2(texelSize.x, 0.0)).rgb;
  vec3 lo = min(c, min(min(n, s), min(e, w)));
  vec3 hi = max(c, max(max(n, s), max(e, w)));
  // CAS's adaptive amount on the tone-mapped image: full in flat areas, less where contrast already reads sharp.
  vec3 amount = sqrt(clamp(min(lo, 1.0 - hi) / max(hi, vec3(1e-4)), 0.0, 1.0));
  vec3 detail = c - 0.25 * (n + s + e + w);
  outputColor = vec4(clamp(c + detail * amount * strength * 2.0, lo, hi), inputColor.a);
}
`;

export class SharpenEffect extends Effect {
  constructor() {
    super('SharpenEffect', FRAGMENT, {
      attributes: EffectAttribute.CONVOLUTION,
      blendFunction: BlendFunction.SRC,
      uniforms: new Map<string, THREE.Uniform>([['strength', new THREE.Uniform(0)]]),
    });
  }

  get strength(): number {
    return this.uniforms.get('strength')!.value as number;
  }

  set strength(v: number) {
    this.uniforms.get('strength')!.value = v;
  }
}
