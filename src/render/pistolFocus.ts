import * as THREE from 'three';
import { Pass } from 'postprocessing';

const FULLSCREEN_VERT = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';

/** Shared elliptical clear zone: middle half of the viewport at sight height stays sharp; sides and edges soften. */
const PERIPHERAL_FN = /* glsl */ `
float peripheralWeight(vec2 fullCoord, vec2 fullSize) {
  vec2 fromCenter = fullCoord / fullSize * 2.0 - 1.0;
  float eccentricity = length(fromCenter * vec2(1.0, 0.72));
  return smoothstep(0.50, 0.95, eccentricity);
}`;

/** Pistol ADS softens the near parts of the rig and progressively blurs the peripheral view. */
export class PistolFocusPass extends Pass {
  strength = 0;
  private readonly lens: THREE.Camera;
  private readonly maskScene = new THREE.Scene();
  private readonly mask = new THREE.WebGLRenderTarget(1, 1, {
    format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
  });
  private readonly halfA = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false,
  });
  private readonly halfB = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false,
  });
  private readonly clearColor = new THREE.Color();
  private readonly fullSize = new THREE.Vector2(1, 1);
  private readonly weights = new THREE.ShaderMaterial({
    uniforms: { visibleDepth: new THREE.Uniform(null) },
    depthWrite: false, depthTest: false,
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying float restZ;
      void main() {
        // The shipped Colt points along +Z in bind space. Both gloves end below 4,
        // the rear slide starts at 7.9, and the front sight sits near 17.
        restZ = position.z;
        #include <begin_vertex>
        #include <skinbase_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
      }`,
    fragmentShader: `
      varying float restZ;
      uniform highp sampler2D visibleDepth;
      void main() {
        float depth = texelFetch(visibleDepth, ivec2(gl_FragCoord.xy), 0).r;
        if (gl_FragCoord.z > depth + 0.000001) discard;
        // Reserve zero for the world. The front sight still has weapon coverage at zero blur.
        gl_FragColor = vec4(mix(1.0, 0.2, smoothstep(8.0, 15.0, restZ)), 0., 0., 1.);
      }`,
  });
  /** Half-res premultiplied world downsample: averages only world pixels (mask == 0) so the weapon never bleeds out. */
  private readonly downsampleMat = new THREE.ShaderMaterial({
    uniforms: { colorBuffer: new THREE.Uniform(null), mask: new THREE.Uniform(this.mask.texture) },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D colorBuffer, mask;
      void main() {
        ivec2 fullSize = textureSize(colorBuffer, 0);
        ivec2 base = ivec2(gl_FragCoord.xy) * 2;
        vec3 sum = vec3(0.0);
        float count = 0.0;
        for (int dy = 0; dy < 2; ++dy) {
          for (int dx = 0; dx < 2; ++dx) {
            ivec2 fp = min(base + ivec2(dx, dy), fullSize - 1);
            if (texelFetch(mask, fp, 0).r == 0.0) {
              sum += texelFetch(colorBuffer, fp, 0).rgb;
              count += 1.0;
            }
          }
        }
        gl_FragColor = vec4(sum * 0.25, count * 0.25);
      }`,
  });
  /** Variable-radius separable Gaussian on the premultiplied half-res world target (keeps alpha invariant across passes). */
  private readonly blurMat = new THREE.ShaderMaterial({
    uniforms: {
      src: new THREE.Uniform(null),
      axis: new THREE.Uniform(new THREE.Vector2(1, 0)),
      fullSize: new THREE.Uniform(this.fullSize),
      strength: new THREE.Uniform(0),
    },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D src;
      uniform vec2 axis;
      uniform vec2 fullSize;
      uniform float strength;
      ${PERIPHERAL_FN}
      void main() {
        ivec2 hp = ivec2(gl_FragCoord.xy);
        vec4 center = texelFetch(src, hp, 0);
        if (center.a <= 0.0) {
          gl_FragColor = vec4(0.0);
          return;
        }
        float peripheral = peripheralWeight(gl_FragCoord.xy * 2.0, fullSize);
        float amount = peripheral * strength;
        if (amount <= 0.0) {
          gl_FragColor = center;
          return;
        }
        vec2 halfSize = vec2(textureSize(src, 0));
        vec2 uv = gl_FragCoord.xy / halfSize;
        vec2 halfTexel = 0.5 / halfSize;
        // Max half-res kernel half-width (~3.2% of screen height full-res diameter ~6.4%) gives unmistakable edge defocus.
        float radiusHalf = amount * fullSize.y * 0.016;
        vec2 stepUv = axis * (radiusHalf / 10.0) / halfSize;
        vec3 sumRgb = vec3(0.0);
        float sumA = 0.0;
        for (int i = -10; i <= 10; ++i) {
          float t = float(i) / 10.0;
          float gw = exp(-2.8 * t * t);
          vec2 q = clamp(uv + stepUv * float(i), halfTexel, 1.0 - halfTexel);
          vec4 s = texture2D(src, q);
          sumRgb += s.rgb * gw;
          sumA += s.a * gw;
        }
        vec3 blurred = sumRgb / max(sumA, 0.00001);
        gl_FragColor = vec4(blurred * center.a, center.a);
      }`,
  });
  private readonly compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      colorBuffer: new THREE.Uniform(null),
      mask: new THREE.Uniform(this.mask.texture),
      blurredWorld: new THREE.Uniform(this.halfA.texture),
      strength: new THREE.Uniform(0),
    },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D colorBuffer, mask, blurredWorld;
      uniform float strength;
      ${PERIPHERAL_FN}
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec4 original = texelFetch(colorBuffer, p, 0);
        ivec2 size = textureSize(mask, 0);
        float coverage = texelFetch(mask, p, 0).r;
        gl_FragColor = original;
        if (coverage > 0.0) {
          float weight = strength * clamp((coverage - 0.2) / 0.8, 0.0, 1.0);
          if (weight <= 0.0) return;
          float spacing = clamp(float(size.y) / 360.0, 1.0, 6.0);
          vec3 sum = vec3(0.0);
          float total = 0.0;
          for (int y = -2; y <= 2; ++y) {
            for (int x = -2; x <= 2; ++x) {
              int d2 = x * x + y * y;
              if (d2 > 4) continue;
              ivec2 q = clamp(p + ivec2(round(vec2(x, y) * spacing)), ivec2(0), size - 1);
              float m = texelFetch(mask, q, 0).r;
              float eligible = clamp((m - 0.2) / 0.8, 0.0, 1.0);
              float w = eligible / (1.0 + 0.45 * float(d2));
              sum += texelFetch(colorBuffer, q, 0).rgb * w;
              total += w;
            }
          }
          gl_FragColor.rgb = mix(original.rgb, sum / max(total, 0.00001), weight);
          return;
        }
        float amount = peripheralWeight(gl_FragCoord.xy, vec2(size)) * strength;
        if (amount <= 0.0) return;
        vec2 halfUv = gl_FragCoord.xy / vec2(textureSize(blurredWorld, 0) * 2);
        vec4 b = texture2D(blurredWorld, halfUv);
        vec3 worldBlur = b.a > 0.00001 ? b.rgb / b.a : original.rgb;
        float blend = smoothstep(0.0, 0.20, amount);
        gl_FragColor.rgb = mix(original.rgb, worldBlur, blend);
      }`,
  });

  constructor(camera: THREE.Camera, pistol: THREE.Object3D) {
    super('PistolFocusPass');
    this.lens = camera;
    this.enabled = false;
    this.needsDepthTexture = true;
    // Share the already-posed model for a second draw. Its parent and world transforms belong to the viewmodel.
    this.maskScene.children.push(pistol);
    this.maskScene.matrixWorldAutoUpdate = false;
    this.maskScene.overrideMaterial = this.weights;
    this.fullscreenMaterial = this.compositeMat;
  }

  override setSize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.fullSize.set(w, h);
    this.mask.setSize(w, h);
    const hw = Math.max(1, Math.ceil(w / 2));
    const hh = Math.max(1, Math.ceil(h / 2));
    this.halfA.setSize(hw, hh);
    this.halfB.setSize(hw, hh);
  }

  override render(renderer: THREE.WebGLRenderer, input: THREE.WebGLRenderTarget, output: THREE.WebGLRenderTarget): void {
    if (this.mask.width !== input.width || this.mask.height !== input.height) {
      this.setSize(input.width, input.height);
    }
    this.weights.uniforms['visibleDepth']!.value = input.depthTexture;
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    try {
      renderer.setRenderTarget(this.mask);
      renderer.setClearColor(0, 0);
      renderer.clear(true, false, false);
      renderer.render(this.maskScene, this.lens);
    } finally {
      renderer.setClearColor(this.clearColor, alpha);
    }

    this.downsampleMat.uniforms['colorBuffer']!.value = input.texture;
    this.fullscreenMaterial = this.downsampleMat;
    renderer.setRenderTarget(this.halfA);
    renderer.render(this.scene, this.camera);

    const blurUniforms = this.blurMat.uniforms;
    blurUniforms['strength']!.value = this.strength;
    this.fullscreenMaterial = this.blurMat;

    blurUniforms['src']!.value = this.halfA.texture;
    (blurUniforms['axis']!.value as THREE.Vector2).set(1, 0);
    renderer.setRenderTarget(this.halfB);
    renderer.render(this.scene, this.camera);

    blurUniforms['src']!.value = this.halfB.texture;
    (blurUniforms['axis']!.value as THREE.Vector2).set(0, 1);
    renderer.setRenderTarget(this.halfA);
    renderer.render(this.scene, this.camera);

    const compUniforms = this.compositeMat.uniforms;
    compUniforms['colorBuffer']!.value = input.texture;
    compUniforms['strength']!.value = this.strength;
    this.fullscreenMaterial = this.compositeMat;
    renderer.setRenderTarget(output);
    renderer.render(this.scene, this.camera);
  }

  override dispose(): void {
    this.mask.dispose();
    this.halfA.dispose();
    this.halfB.dispose();
    this.weights.dispose();
    this.downsampleMat.dispose();
    this.blurMat.dispose();
    this.compositeMat.dispose();
    super.dispose();
  }
}
