import * as THREE from 'three';
import { Pass } from 'postprocessing';
import type { WeaponId } from './viewmodel/rig.ts';

const FULLSCREEN_VERT = 'void main() { gl_Position = vec4(position.xy, 0., 1.); }';

/** Shared elliptical clear zone: middle half of the viewport at sight height stays sharp; sides and edges soften. */
const PERIPHERAL_FN = /* glsl */ `
float peripheralWeight(vec2 fullCoord, vec2 fullSize) {
  vec2 fromCenter = fullCoord / fullSize * 2.0 - 1.0;
  float eccentricity = length(fromCenter * vec2(1.0, 0.72));
  return smoothstep(0.50, 0.95, eccentricity);
}`;

/**
 * How one weapon softens at ADS: the blur fades from full to none along the model's bind-space Z (the gun's own axis in its
 * skin's bind pose, +Z toward the muzzle), and the near blur's kernel is scaled for the size the weapon fills on screen.
 */
export interface FocusProfile {
  /** Bind-space Z at and behind which the weapon is fully blurred (both gloves end below 4 in both models). */
  blurFull: number;
  /** Bind-space Z from which the weapon is sharp. Greater than `blurFull`. */
  blurZero: number;
  /** Scale on the near blur's sample spacing. */
  nearRadius: number;
  /**
   * Foreground spread (shotgun-ads-alignment-and-focus D4): the blurred parts also bleed over the world around them, by this
   * radius as a fraction of the screen height, so a near outline reads as a soft halo instead of a hard edge. 0 skips it.
   */
  spread: number;
}

/**
 * Measured on the shipped models (shotgun-ads-alignment-and-focus D3). The Colt's rear slide starts at 7.9 and its front sight
 * sits near 17. The shotgun's ghost ring is at 7.5-7.7, its forend 17-25 and its front post 31.4-31.8: full blur through the
 * ring, sharpening along the barrel, sharp from well before the post. The ring sits close to the eye and large on screen, so
 * its kernel is wider so it reads soft rather than grainy.
 */
export const FOCUS_PROFILES: Record<WeaponId, FocusProfile> = {
  pistol: { blurFull: 8, blurZero: 15, nearRadius: 1, spread: 0 },
  shotgun: { blurFull: 9, blurZero: 28, nearRadius: 1.6, spread: 0.012 },
  // The SCAR (ep04-scar-rifle D9), set by eye: soft through the rear drum, sharp from the handguard to the front post.
  rifle: { blurFull: 4, blurZero: 14, nearRadius: 1.4, spread: 0.01 },
};

/**
 * ADS softens the near parts of the current weapon by its profile and progressively blurs the peripheral view
 * (pistol-ads-depth-of-field, generalised to every weapon by shotgun-ads-alignment-and-focus D3).
 */
export class WeaponFocusPass extends Pass {
  strength = 0;
  private readonly lens: THREE.Camera;
  private readonly models: Partial<Record<WeaponId, THREE.Object3D>>;
  private current: WeaponId | null = null;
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
  /** Spread scratch target (the spread is built in halfB once the world blur no longer needs it). */
  private readonly nearA = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false,
  });
  private spread = 0;
  private readonly clearColor = new THREE.Color();
  private readonly fullSize = new THREE.Vector2(1, 1);
  private readonly weights = new THREE.ShaderMaterial({
    uniforms: { visibleDepth: new THREE.Uniform(null), blurFull: new THREE.Uniform(8), blurZero: new THREE.Uniform(15) },
    depthWrite: false, depthTest: false,
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      varying float restZ;
      void main() {
        // Both weapons point along +Z in bind space (FOCUS_PROFILES).
        restZ = position.z;
        #include <begin_vertex>
        #include <skinbase_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
      }`,
    fragmentShader: `
      varying float restZ;
      uniform highp sampler2D visibleDepth;
      uniform float blurFull, blurZero;
      void main() {
        float depth = texelFetch(visibleDepth, ivec2(gl_FragCoord.xy), 0).r;
        if (gl_FragCoord.z > depth + 0.000001) discard;
        // Reserve zero for the world. The front sight still has weapon coverage at zero blur.
        gl_FragColor = vec4(mix(1.0, 0.2, smoothstep(blurFull, blurZero, restZ)), 0., 0., 1.);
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
  /** Half-res premultiplied weapon downsample, each pixel weighted by its near blur, so only the soft parts spread. */
  private readonly nearDownMat = new THREE.ShaderMaterial({
    uniforms: { colorBuffer: new THREE.Uniform(null), mask: new THREE.Uniform(this.mask.texture) },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D colorBuffer, mask;
      void main() {
        ivec2 fullSize = textureSize(colorBuffer, 0);
        ivec2 base = ivec2(gl_FragCoord.xy) * 2;
        vec4 sum = vec4(0.0);
        for (int dy = 0; dy < 2; ++dy) {
          for (int dx = 0; dx < 2; ++dx) {
            ivec2 fp = min(base + ivec2(dx, dy), fullSize - 1);
            float w = clamp((texelFetch(mask, fp, 0).r - 0.2) / 0.8, 0.0, 1.0);
            sum += vec4(texelFetch(colorBuffer, fp, 0).rgb * w, w);
          }
        }
        gl_FragColor = sum * 0.25;
      }`,
  });
  /** Fixed-radius separable Gaussian on a premultiplied half-res target. */
  private readonly spreadBlurMat = new THREE.ShaderMaterial({
    uniforms: { src: new THREE.Uniform(null), step: new THREE.Uniform(new THREE.Vector2()) },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D src;
      uniform vec2 step;
      void main() {
        vec2 halfSize = vec2(textureSize(src, 0));
        vec2 uv = gl_FragCoord.xy / halfSize;
        vec2 halfTexel = 0.5 / halfSize;
        vec4 sum = vec4(0.0);
        float total = 0.0;
        for (int i = -6; i <= 6; ++i) {
          float t = float(i) / 6.0;
          float gw = exp(-2.8 * t * t);
          sum += texture2D(src, clamp(uv + step * float(i), halfTexel, 1.0 - halfTexel)) * gw;
          total += gw;
        }
        gl_FragColor = sum / total;
      }`,
  });
  private readonly compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      colorBuffer: new THREE.Uniform(null),
      mask: new THREE.Uniform(this.mask.texture),
      blurredWorld: new THREE.Uniform(this.halfA.texture),
      strength: new THREE.Uniform(0),
      nearRadius: new THREE.Uniform(1),
      nearSpread: new THREE.Uniform(this.halfB.texture),
      spreadOn: new THREE.Uniform(0),
    },
    depthWrite: false, depthTest: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: /* glsl */ `
      uniform sampler2D colorBuffer, mask, blurredWorld, nearSpread;
      uniform float strength, nearRadius, spreadOn;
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
          float spacing = clamp(float(size.y) / 360.0, 1.0, 6.0) * nearRadius;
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
        vec2 halfUv = gl_FragCoord.xy / vec2(textureSize(blurredWorld, 0) * 2);
        if (amount > 0.0) {
          vec4 b = texture2D(blurredWorld, halfUv);
          vec3 worldBlur = b.a > 0.00001 ? b.rgb / b.a : original.rgb;
          float blend = smoothstep(0.0, 0.20, amount);
          gl_FragColor.rgb = mix(original.rgb, worldBlur, blend);
        }
        // The soft weapon parts bleed over the world beside them (a defocused near edge), never over sharp weapon parts.
        if (spreadOn > 0.5) {
          vec4 s = texture2D(nearSpread, halfUv);
          if (s.a > 0.0001) gl_FragColor.rgb = mix(gl_FragColor.rgb, s.rgb / s.a, clamp(s.a * strength, 0.0, 1.0));
        }
      }`,
  });

  constructor(camera: THREE.Camera, models: Partial<Record<WeaponId, THREE.Object3D>>) {
    super('WeaponFocusPass');
    this.lens = camera;
    this.models = models;
    this.enabled = false;
    this.needsDepthTexture = true;
    this.maskScene.matrixWorldAutoUpdate = false;
    this.maskScene.overrideMaterial = this.weights;
    this.fullscreenMaterial = this.compositeMat;
  }

  /** The weapon whose model and profile the next frame uses. A weapon without a model leaves the mask empty. */
  setWeapon(id: WeaponId): void {
    if (id === this.current) return;
    this.current = id;
    // Share the already-posed model for a second draw (pushed, not added: its parent and world transforms belong to the viewmodel).
    this.maskScene.children.length = 0;
    const model = this.models[id];
    if (model) this.maskScene.children.push(model);
    const profile = FOCUS_PROFILES[id];
    this.weights.uniforms['blurFull']!.value = profile.blurFull;
    this.weights.uniforms['blurZero']!.value = profile.blurZero;
    this.compositeMat.uniforms['nearRadius']!.value = profile.nearRadius;
    this.spread = profile.spread;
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
    this.nearA.setSize(hw, hh);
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

    const spreading = this.spread > 0;
    if (spreading) {
      // halfB is free once the world blur has landed in halfA: weapon downsample -> halfB, blur across -> nearA, down -> halfB.
      this.nearDownMat.uniforms['colorBuffer']!.value = input.texture;
      this.fullscreenMaterial = this.nearDownMat;
      renderer.setRenderTarget(this.halfB);
      renderer.render(this.scene, this.camera);
      const radiusHalf = this.spread * this.fullSize.y * 0.5 * this.strength;
      const stepUniform = this.spreadBlurMat.uniforms['step']!.value as THREE.Vector2;
      this.fullscreenMaterial = this.spreadBlurMat;
      this.spreadBlurMat.uniforms['src']!.value = this.halfB.texture;
      stepUniform.set(radiusHalf / 6 / this.halfB.width, 0);
      renderer.setRenderTarget(this.nearA);
      renderer.render(this.scene, this.camera);
      this.spreadBlurMat.uniforms['src']!.value = this.nearA.texture;
      stepUniform.set(0, radiusHalf / 6 / this.halfB.height);
      renderer.setRenderTarget(this.halfB);
      renderer.render(this.scene, this.camera);
    }

    const compUniforms = this.compositeMat.uniforms;
    compUniforms['spreadOn']!.value = spreading ? 1 : 0;
    compUniforms['colorBuffer']!.value = input.texture;
    compUniforms['strength']!.value = this.strength;
    this.fullscreenMaterial = this.compositeMat;
    renderer.setRenderTarget(output);
    renderer.render(this.scene, this.camera);
  }

  override dispose(): void {
    this.maskScene.children.length = 0;
    this.mask.dispose();
    this.halfA.dispose();
    this.halfB.dispose();
    this.nearA.dispose();
    this.weights.dispose();
    this.nearDownMat.dispose();
    this.spreadBlurMat.dispose();
    this.downsampleMat.dispose();
    this.blurMat.dispose();
    this.compositeMat.dispose();
    super.dispose();
  }
}
