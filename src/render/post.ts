import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  Effect,
  EffectComposer,
  EffectPass,
  Pass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import type { Settings } from '../core/settings.ts';
import { BLOOD_GLSL } from '../actors/bloodPalette.ts';
import { CLEAR_RADIUS, MARK_SLOTS, markRect, markState, type HitMarks } from './hitMarks.ts';
import { VISOR_CLEAR_RADIUS, VISOR_SLOTS } from './visorBlood.ts';
import { isSharedHitMarkAtlas } from './hitMarkAtlas.ts';
import { RENDER_TIERS } from './tiers.ts';
import { WeaponFocusPass } from './weaponFocus.ts';
import type { WeaponId } from './viewmodel/rig.ts';
import { createAdaptUniforms, EyeAdaptationPass, roomWarmth, type AdaptUniforms } from './eyeAdaptation.ts';
import { VolumetricFogPass, type VolumetricFogQuality } from './volumetricFog.ts';
import { SharpenEffect } from './sharpen.ts';

/** Final grade (ADR-0002): eye adaptation, chromatic aberration, lift/gain, vignette, film grain, damage tint, claw marks, paused look. */
export interface GradeUniforms extends AdaptUniforms {
  uTime: THREE.Uniform<number>;
  uResolution: THREE.Uniform<THREE.Vector2>;
  uGrain: THREE.Uniform<number>;
  uVignette: THREE.Uniform<number>;
  uAberration: THREE.Uniform<number>;
  uLift: THREE.Uniform<THREE.Vector3>;
  uGain: THREE.Uniform<THREE.Vector3>;
  uDamage: THREE.Uniform<number>;
  uVisorBlood: THREE.Uniform<THREE.Vector4[]>;
  uVisorDark: THREE.Uniform<number>;
  uHitFlash: THREE.Uniform<number>;
  uHitDir: THREE.Uniform<THREE.Vector2>;
  /** The claw mark atlas (scripts/hit-marks): R the cut, G wet, B height for the warp, A draw-on order. */
  uMarks: THREE.Uniform<THREE.Texture>;
  /** Per slot: the atlas rectangle; centre UV, size (screen heights) and turn; drawn and opacity. */
  uMarkRect: THREE.Uniform<THREE.Vector4[]>;
  uMarkPlace: THREE.Uniform<THREE.Vector4[]>;
  uMarkState: THREE.Uniform<THREE.Vector2[]>;
  /** The paused world's look and its brief colour fringe, 0..1 (pause-transitions; driven by `ui/pauseLook.ts`). */
  uPause: THREE.Uniform<number>;
  uPauseFringe: THREE.Uniform<number>;
}

/**
 * The grade as a postprocessing `Effect`, run on linear HDR before tone mapping. It reads `inputBuffer` (the
 * frame before this pass's effects) at offsets for the aberration and adds back what earlier effects in the
 * pass (bloom) added, so the glow is graded but not split into colours.
 */
const GRADE_FRAG = /* glsl */ `
uniform float uTime;
uniform vec2 uResolution;
uniform float uGrain;
uniform float uVignette;
uniform float uAberration;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uDamage;
uniform vec4 uVisorBlood[${VISOR_SLOTS}];
uniform float uVisorDark;
uniform float uHitFlash;
uniform vec2 uHitDir;
uniform sampler2D uMarks;
uniform vec4 uMarkRect[${MARK_SLOTS}];
uniform vec4 uMarkPlace[${MARK_SLOTS}];
uniform vec2 uMarkState[${MARK_SLOTS}];
uniform float uPause;
uniform float uPauseFringe;
uniform sampler2D uAdaptState;
uniform float uAdaptKey;
uniform float uAdaptOn;

float gradeHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// The claw marks over this pixel: the cut (cover.x) and wet (cover.y) coverage, and how far to bend the frame.
void gradeMarks(const in vec2 uv, out vec2 cover, out vec2 warp) {
  cover = vec2(0.0);
  warp = vec2(0.0);
  vec2 shape = vec2(uResolution.x / uResolution.y, 1.0);
  float open = smoothstep(${(CLEAR_RADIUS - 0.04).toFixed(3)}, ${CLEAR_RADIUS.toFixed(3)}, length((uv - 0.5) * shape));
  if (open <= 0.0) return;
  for (int i = 0; i < ${MARK_SLOTS}; i++) {
    vec2 state = uMarkState[i];
    if (state.y <= 0.0) continue;
    vec4 place = uMarkPlace[i];
    float cs = cos(place.w);
    float sn = sin(place.w);
    mat2 turn = mat2(cs, sn, -sn, cs);
    vec2 q = (((uv - place.xy) * shape) * turn) / place.z + 0.5; // vector * matrix turns it back
    if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(1.0)))) continue;
    vec4 rect = uMarkRect[i];
    vec4 mark = texture2D(uMarks, rect.xy + q * rect.zw);
    // Drawn along the swing: a texel shows once the stroke has reached it.
    float reached = clamp((state.x * 1.12 - mark.a) / 0.12, 0.0, 1.0);
    float k = reached * state.y * open;
    if (k <= 0.0) continue;
    cover = max(cover, mark.rg * k);
    const float STEP = 0.012;
    vec2 slope = vec2(
      texture2D(uMarks, rect.xy + (q + vec2(STEP, 0.0)) * rect.zw).b - mark.b,
      texture2D(uMarks, rect.xy + (q + vec2(0.0, STEP)) * rect.zw).b - mark.b
    );
    warp += ((turn * slope) / shape) * k * 0.05;
  }
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 c = uv - 0.5;
  vec2 off = c * (uAberration + uPauseFringe * 0.012) * length(c) * 2.0;
  vec2 cover;
  vec2 warp;
  gradeMarks(uv, cover, warp);
  vec2 shape = vec2(uResolution.x / uResolution.y, 1.0);
  vec2 screen = c * shape;
  float visor = 0.0;
  float glint = 0.0;
  if (length(screen) > ${VISOR_CLEAR_RADIUS}) {
    for (int i = 0; i < ${VISOR_SLOTS}; i++) {
      vec4 slot = uVisorBlood[i];
      if (slot.w <= 0.0) continue;
      vec2 offset = screen - slot.xy + vec2(0.0, slot.z * 0.008);
      float envelope = 1.0 - smoothstep(0.055, 0.16, length(offset));
      if (envelope <= 0.0) continue;
      vec2 grid = offset * vec2(55.0, 46.0);
      float seed = gradeHash(floor(grid) + slot.xy);
      vec2 bead = fract(grid) - vec2(0.25 + 0.5 * seed, 0.25 + 0.5 * fract(seed * 11.7));
      float radius = 0.04 + 0.25 * seed * seed;
      float coverBead = 1.0 - smoothstep(radius * 0.68, radius, length(bead));
      float alpha = coverBead * envelope * slot.w * smoothstep(0.0, 0.05, slot.z) * (1.0 - smoothstep(3.0, 4.5, slot.z));
      warp += alpha * bead * 0.018 / shape;
      glint = max(glint, alpha * smoothstep(0.2, 0.8, bead.y / radius));
      visor = max(visor, alpha);
    }
  }
  vec2 at = uv + warp; // a mark bends what is seen through it
  vec3 base = texture2D(inputBuffer, uv).rgb;
  vec3 seen = texture2D(inputBuffer, at).rgb;
  vec3 col = vec3(texture2D(inputBuffer, at + off).r, seen.g, texture2D(inputBuffer, at - off).b);
  col += inputColor.rgb - base;

  // Eye adaptation (post-processing spec, room-light-response D6): exposure follows the adapted luminance, capped.
  float adaptMul = clamp(uAdaptKey / exp2(texture2D(uAdaptState, vec2(0.5)).r), 0.7, 1.6);
  col *= mix(1.0, adaptMul, uAdaptOn);

  col = col * uGain + uLift;

  // Low health: desaturate and push red at the edges.
  float edge = smoothstep(0.25, 0.75, length(c) * 1.5);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(luma), uDamage * 0.6);
  col = mix(col, vec3(luma * 1.2, luma * 0.1, luma * 0.08) + vec3(0.02, 0.0, 0.0), uDamage * edge);

  // A hit: a short red flash at the edges, leaning towards the side it came from; no loss of colour in the middle.
  float lean = min(length(uHitDir), 1.0);
  float facing = dot(c, uHitDir / max(length(uHitDir), 1e-3)) * 2.0;
  float flash = clamp(uHitFlash * smoothstep(0.18, 0.68, length(c) * 1.48) * mix(1.0, 0.72 + smoothstep(-0.5, 0.9, facing) * 0.85, lean) * 1.35, 0.0, 1.0);
  col = mix(col, vec3(luma * 1.15 + 0.34, luma * 0.04, luma * 0.03), flash);

  // Claw marks: dark red over the exposed frame, so they dim with it; a faint red of their own keeps them readable
  // against black.
  float shown = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(shown * 0.75 + 0.085, shown * 0.03, shown * 0.025), cover.y * 0.7);
  col = mix(col, vec3(shown * 0.22 + 0.032, shown * 0.012, shown * 0.01), cover.x);

  col = mix(col, mix(${BLOOD_GLSL.FRESH}, vec3(0.027), uVisorDark), visor * 0.88) + glint * 0.14;

  // Paused: the frozen world drains towards a cold grey, then dims towards a lifted floor rather than being multiplied
  // down, so a dark room or a low-health frame is not crushed to black.
  float grey = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, grey * vec3(0.82, 1.04, 1.12), uPause * 0.75);
  col = mix(col, vec3(0.004, 0.009, 0.012), uPause * 0.35);

  col *= 1.0 - uVignette * smoothstep(0.2, 0.85, length(c) * 1.45);

  float n = gradeHash(uv * uResolution + fract(uTime) * 100.0) - 0.5;
  col += n * uGrain * (0.25 + luma);
  outputColor = vec4(max(col, 0.0), inputColor.a);
}`;

/** What the grade samples until the atlas is in: nothing. */
function noMarks(): THREE.Texture {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** The claw mark atlas, shared with the body shader's wound slots: cached, so every call gets the same texture. */
export { loadHitMarkAtlas } from './hitMarkAtlas.ts';

/** Hand the live marks to the grade; an empty slot has no opacity. */
export function setHitMarks(grade: GradeUniforms, marks: HitMarks | null): void {
  for (let i = 0; i < MARK_SLOTS; i++) {
    const mark = marks?.slots[i];
    const state = grade.uMarkState.value[i]!;
    if (!mark) {
      state.set(0, 0);
      continue;
    }
    const { drawn, opacity } = markState(mark);
    state.set(drawn, opacity);
    grade.uMarkRect.value[i]!.set(...markRect(mark));
    grade.uMarkPlace.value[i]!.set(mark.x, mark.y, mark.size, mark.turn);
  }
}

const coolLift = new THREE.Vector3(0.002, 0.004, 0.006);
const coolGain = new THREE.Vector3(0.98, 1.0, 1.04);
// Open up the near-blacks and compress the blue end of the highlights before ACES.
const warmLift = new THREE.Vector3(0.022, 0.019, 0.016);
const warmGain = new THREE.Vector3(0.92, 0.90, 0.88);

/**
 * Build the grade effect. The uniforms `post.grade` hands out are the effect's own objects, so setting
 * `post.grade.uGrain.value` changes the effect. It is not flagged as a convolution: `EffectPass` sorts
 * convolution effects first, which would put the grade before bloom.
 */
export function createGradeEffect(adapt: AdaptUniforms = createAdaptUniforms()): { effect: Effect; grade: GradeUniforms } {
  const grade: GradeUniforms = {
    ...adapt,
    uTime: new THREE.Uniform(0),
    uResolution: new THREE.Uniform(new THREE.Vector2(1, 1)),
    uGrain: new THREE.Uniform(0.035),
    uVignette: new THREE.Uniform(0.45),
    uAberration: new THREE.Uniform(0.004),
    uLift: new THREE.Uniform(coolLift.clone()),
    uGain: new THREE.Uniform(coolGain.clone()),
    uDamage: new THREE.Uniform(0),
    uVisorBlood: new THREE.Uniform(Array.from({ length: VISOR_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0))),
    uVisorDark: new THREE.Uniform(0),
    uHitFlash: new THREE.Uniform(0),
    uHitDir: new THREE.Uniform(new THREE.Vector2()),
    uMarks: new THREE.Uniform<THREE.Texture>(noMarks()),
    uMarkRect: new THREE.Uniform(Array.from({ length: MARK_SLOTS }, () => new THREE.Vector4())),
    uMarkPlace: new THREE.Uniform(Array.from({ length: MARK_SLOTS }, () => new THREE.Vector4(0.5, 0.5, 1, 0))),
    uMarkState: new THREE.Uniform(Array.from({ length: MARK_SLOTS }, () => new THREE.Vector2())),
    uPause: new THREE.Uniform(0),
    uPauseFringe: new THREE.Uniform(0),
  };
  const effect = new Effect('GradeEffect', GRADE_FRAG, {
    blendFunction: BlendFunction.SRC,
    uniforms: new Map<string, THREE.Uniform>(Object.entries(grade)),
  });
  return { effect, grade };
}

/**
 * Ambient occlusion skips see-through and effect surfaces (post-processing spec): transparent meshes,
 * meshes that do not write depth (light shafts, decals, glass) and meshes flagged `userData.skipGtao`.
 */
export function skipsAo(obj: THREE.Object3D): boolean {
  if (!(obj instanceof THREE.Mesh)) return false;
  if (obj.userData['skipGtao']) return true;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  return !!mat && (mat.transparent || !mat.depthWrite);
}

/** Points, lines and sprites (dust, debug lines) never feed the AO depth either, as with GTAO. */
function drawnAfterAo(obj: THREE.Object3D): boolean {
  return skipsAo(obj) || (obj as THREE.Points).isPoints === true || (obj as THREE.Line).isLine === true || (obj as THREE.Sprite).isSprite === true;
}

function isDrawable(obj: THREE.Object3D): boolean {
  return (obj as THREE.Mesh).isMesh === true || (obj as THREE.Points).isPoints === true || (obj as THREE.Line).isLine === true || (obj as THREE.Sprite).isSprite === true;
}

/** Surface decals (e.g. floor/wall blood) that skip AO depth but must render before volumetric fog so mist veils them. */
function drawnBeforeFog(obj: THREE.Object3D): boolean {
  if (!(obj instanceof THREE.Mesh)) return false;
  if (obj.userData['beforeFog']) return true;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  return !!mat?.userData?.['beforeFog'];
}

/**
 * Splits the frame into the AO scene (solid geometry, drawn first so `n8ao` reads only its depth), surface decals
 * drawn after AO but before volumetric fog, and the remaining see-through meshes drawn after fog (glass, particles,
 * viewmodels). An object leaves a render by clearing its layer mask rather than `visible`, so its children keep
 * their own pass and lights stay in every render. One walk per frame; masks are restored.
 */
export class AoSplit {
  private readonly solid: THREE.Object3D[] = [];
  private readonly solidMasks: number[] = [];
  private readonly preFog: THREE.Object3D[] = [];
  private readonly preFogMasks: number[] = [];
  private readonly after: THREE.Object3D[] = [];
  private readonly afterMasks: number[] = [];

  /** Collect the visible drawables and leave only the AO scene drawable. */
  beginAoScene(scene: THREE.Object3D): void {
    this.end();
    const walk = (obj: THREE.Object3D): void => {
      if (!obj.visible) return;
      if (isDrawable(obj)) {
        if (drawnAfterAo(obj)) {
          if (drawnBeforeFog(obj)) {
            this.preFog.push(obj);
            this.preFogMasks.push(obj.layers.mask);
          } else {
            this.after.push(obj);
            this.afterMasks.push(obj.layers.mask);
          }
          obj.layers.mask = 0;
        } else {
          this.solid.push(obj);
          this.solidMasks.push(obj.layers.mask);
        }
      }
      for (const child of obj.children) walk(child);
    };
    walk(scene);
  }

  /** Whether any surface decals are waiting to render between AO and volumetric fog. */
  hasBeforeFog(): boolean {
    return this.preFog.length > 0;
  }

  /** Swap to surface decals drawn after AO / depth copy and before volumetric fog. */
  beginBeforeFog(): void {
    for (let i = 0; i < this.preFog.length; i++) this.preFog[i]!.layers.mask = this.preFogMasks[i]!;
    for (const obj of this.solid) obj.layers.mask = 0;
    for (const obj of this.after) obj.layers.mask = 0;
  }

  /** Swap to the meshes drawn after volumetric fog (glass, particles, light shafts, viewmodels). */
  beginAfterAo(): void {
    for (let i = 0; i < this.after.length; i++) this.after[i]!.layers.mask = this.afterMasks[i]!;
    for (const obj of this.solid) obj.layers.mask = 0;
    for (const obj of this.preFog) obj.layers.mask = 0;
  }

  /** Restore every mask. Safe to call more than once. */
  end(): void {
    for (let i = 0; i < this.solid.length; i++) this.solid[i]!.layers.mask = this.solidMasks[i]!;
    for (let i = 0; i < this.preFog.length; i++) this.preFog[i]!.layers.mask = this.preFogMasks[i]!;
    for (let i = 0; i < this.after.length; i++) this.after[i]!.layers.mask = this.afterMasks[i]!;
    this.solid.length = 0;
    this.solidMasks.length = 0;
    this.preFog.length = 0;
    this.preFogMasks.length = 0;
    this.after.length = 0;
    this.afterMasks.length = 0;
  }
}

/** Renders the scene without the after-AO meshes while AO or volumetric fog runs, and remembers the target holding its depth. */
class AoScenePass extends RenderPass {
  target: THREE.WebGLRenderTarget | null = null;
  /** Whether this frame was split (AO or active volumetric fog); the depth copy and after-AO passes do nothing otherwise. */
  splitting = false;
  private readonly split: AoSplit;
  private readonly ao: Pass;
  private readonly fog: VolumetricFogPass;
  constructor(scene: THREE.Scene, camera: THREE.Camera, split: AoSplit, ao: Pass, fog: VolumetricFogPass) {
    super(scene, camera);
    this.split = split;
    this.ao = ao;
    this.fog = fog;
  }
  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget, deltaTime?: number, stencilTest?: boolean): void {
    this.target = inputBuffer;
    // Split while AO runs or an active volumetric floor-mist volume needs solid depth behind glass/decals.
    this.splitting = this.ao.enabled || this.fog.hasActiveVolume();
    if (this.splitting) this.split.beginAoScene(this.scene);
    super.render(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
  }
}

/**
 * Copies the AO scene's depth into the buffer `n8ao` wrote, which has its own (stale) depth after the swap,
 * so the after-AO meshes are hidden behind walls. Same blit as postprocessing's own stable-depth copy.
 */
class DepthCopyPass extends Pass {
  private readonly source: AoScenePass;
  constructor(source: AoScenePass) {
    super('DepthCopyPass');
    this.source = source;
    this.needsSwap = false;
  }
  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget): void {
    const src = this.source.target;
    if (!this.source.splitting || src === null || src === inputBuffer) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    renderer.setRenderTarget(inputBuffer);
    const props = renderer.properties;
    const srcFbo = (props.get(src) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    const dstFbo = (props.get(inputBuffer) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, srcFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstFbo);
    gl.blitFramebuffer(0, 0, src.width, src.height, 0, 0, inputBuffer.width, inputBuffer.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    renderer.setRenderTarget(null);
  }
}

/** Draws surface decals (e.g. floor/wall blood) after AO and depth copy, before volumetric fog so mist veils them. */
class BeforeFogPass extends RenderPass {
  private readonly split: AoSplit;
  private readonly source: AoScenePass;
  constructor(scene: THREE.Scene, camera: THREE.Camera, split: AoSplit, source: AoScenePass) {
    super(scene, camera);
    this.split = split;
    this.source = source;
    this.clear = false;
    this.ignoreBackground = true;
    this.skipShadowMapUpdate = true;
    this.needsDepthBlit = false;
  }
  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget, deltaTime?: number, stencilTest?: boolean): void {
    if (!this.source.splitting || !this.split.hasBeforeFog()) return;
    this.split.beginBeforeFog();
    super.render(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
  }
}

/** Draws only the after-AO meshes over the AO'd frame, depth-tested against the AO scene, then restores the split. */
class AfterAoPass extends RenderPass {
  private readonly split: AoSplit;
  private readonly source: AoScenePass;
  constructor(scene: THREE.Scene, camera: THREE.Camera, split: AoSplit, source: AoScenePass) {
    super(scene, camera);
    this.split = split;
    this.source = source;
    this.clear = false;
    this.ignoreBackground = true;
    this.skipShadowMapUpdate = true;
    this.needsDepthBlit = false;
  }
  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget, deltaTime?: number, stencilTest?: boolean): void {
    if (!this.source.splitting) return;
    this.split.beginAfterAo();
    try {
      super.render(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
    } finally {
      this.split.end();
    }
  }
}

/** The merged bloom + grade + tone mapping pass. Its effect list is rebuilt when bloom turns on or off. */
class GradePass extends EffectPass {
  bloomOn: boolean | null = null;
  setEffectList(effects: Effect[]): void {
    this.setEffects(effects);
    this.recompile();
  }
}

/** A post pass the performance overlay can switch off for the session (performance-overlay spec). */
export type PostSwitch = 'ao' | 'fog' | 'bloom' | 'smaa';

const NONE_OFF: ReadonlySet<PostSwitch> = new Set();

export interface Post {
  composer: EffectComposer;
  /** Ambient occlusion, High only. */
  ao: N8AOPostPass;
  /** Bounded volumetric floor mist, Medium and High (volumetric-fog spec). */
  volumetricFog: VolumetricFogPass;
  bloom: BloomEffect;
  smaa: EffectPass;
  /** Sharpening while the scene renders below the tier's pixel ratio (render-quality spec); off at full scale. */
  sharpen: EffectPass;
  grade: GradeUniforms;
  /** Eye adaptation's measurement (room-light-response D6). */
  adaptation: EyeAdaptationPass;
  /** Settings "Eye adaptation": off forces the multiplier to 1.0 through the uniform alone, never rebuilding the chain. */
  setEyeAdaptation(on: boolean): void;
  /**
   * Size the chain for a canvas of `width` x `height` CSS pixels at `pixelRatio`. `tierRatio` (the tier's own ratio,
   * before dynamic resolution) decides half-resolution AO, so a scale change never rebuilds the AO programs.
   */
  setSize(width: number, height: number, pixelRatio: number, tierRatio?: number): void;
  setQuality(quality: Settings['quality']): void;
  /** Sharpen the final image by `strength` (0 turns the pass off; dynamic resolution sets it). */
  setSharpen(strength: number): void;
  /** Passes switched off for the session by the performance overlay; a tier switch keeps them off. */
  setOff(off: ReadonlySet<PostSwitch>): void;
  /** Every pass of the chain with a readable name, for the performance overlay's GPU timings. */
  readonly labelled: ReadonlyArray<{ readonly pass: Pass; readonly label: string }>;
  /** `focus`: the ADS focus for the current weapon (Viewmodel.aimFocus); none or a zero amount bypasses the pass. */
  render(time: number, focus?: { readonly weapon: WeaponId; readonly amount: number }): void;
  /** Free the chain's render targets and materials (session teardown). */
  dispose(): void;
}

export function createPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  quality: Settings['quality'],
  /** Each weapon's posed model, for its ADS focus mask (WeaponFocusPass). */
  weapons?: Partial<Record<WeaponId, THREE.Object3D>>,
): Post {
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const split = new AoSplit();

  const ao = new N8AOPostPass(scene, camera, size.x, size.y);
  ao.setQualityMode('Medium');
  ao.autoDetectTransparency = false; // our split already keeps see-through meshes out of its depth
  ao.configuration.transparencyAware = false;
  // Tuned against the r187 GTAOPass frames (design.md, 3.6).
  ao.configuration.aoRadius = 1;
  ao.configuration.distanceFalloff = 1;
  ao.configuration.intensity = 1;

  const volumetricFog = new VolumetricFogPass(camera, RENDER_TIERS[quality].volumetricFog);
  const aoScene = new AoScenePass(scene, camera, split, ao, volumetricFog);
  const depthCopy = new DepthCopyPass(aoScene);
  const beforeFog = new BeforeFogPass(scene, camera, split, aoScene);
  const afterAo = new AfterAoPass(scene, camera, split, aoScene);

  // Matched to UnrealBloomPass (strength 0.55, radius 0.45, threshold 0.85) by frame comparison (design.md, 3.6).
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.85, intensity: 4, radius: 0.85 });
  const { effect: gradeEffect, grade } = createGradeEffect();
  const adaptation = new EyeAdaptationPass(grade);
  const weaponFocus = weapons ? new WeaponFocusPass(camera, weapons) : null;
  let lastTime: number | null = null;
  const toneMapping = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const main = new GradePass(camera, bloom, gradeEffect, toneMapping);
  main.bloomOn = true;
  // Edge anti-aliasing on the tone-mapped image (render-quality spec); Low skips it.
  const smaa = new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.MEDIUM }));

  composer.addPass(aoScene);
  composer.addPass(ao);
  composer.addPass(depthCopy);
  composer.addPass(beforeFog);
  composer.addPass(volumetricFog);
  composer.addPass(afterAo);
  composer.addPass(adaptation);
  if (weaponFocus) composer.addPass(weaponFocus);
  composer.addPass(main);
  composer.addPass(smaa);
  // Last, and only while dynamic resolution renders below the tier's ratio (mac-gpu-performance D5).
  const sharpenEffect = new SharpenEffect();
  const sharpen = new EffectPass(camera, sharpenEffect);
  sharpen.enabled = false;
  composer.addPass(sharpen);

  let currentQuality = quality;
  let off: ReadonlySet<PostSwitch> = NONE_OFF;
  const tierTargets = (): PostTierTargets => ({ ao, volumetricFog, smaa, sharpen, main, effects: { bloom, grade: gradeEffect, toneMapping } });
  const labelled: Array<{ pass: Pass; label: string }> = [
    { pass: aoScene, label: 'scene + shadows' },
    { pass: ao, label: 'ambient occlusion' },
    { pass: depthCopy, label: 'depth copy' },
    { pass: beforeFog, label: 'decals' },
    { pass: volumetricFog, label: 'volumetric fog' },
    { pass: afterAo, label: 'see-through' },
    { pass: adaptation, label: 'eye adaptation' },
    ...(weaponFocus ? [{ pass: weaponFocus as Pass, label: 'aim focus' }] : []),
    { pass: main, label: 'bloom + grade' },
    { pass: smaa, label: 'anti-aliasing' },
    { pass: sharpen, label: 'sharpen' },
  ];

  const post: Post = {
    composer,
    ao,
    volumetricFog,
    bloom,
    smaa,
    sharpen,
    grade,
    adaptation,
    setEyeAdaptation(on) {
      if (on && grade.uAdaptOn.value === 0) adaptation.reset();
      grade.uAdaptOn.value = on ? 1 : 0;
    },
    setSize(width, height, pixelRatio, tierRatio = pixelRatio) {
      ao.configuration.halfRes = aoHalfRes(tierRatio);
      composer.setSize(width, height);
      grade.uResolution.value.set(width * pixelRatio, height * pixelRatio);
    },
    setQuality(q) {
      currentQuality = q;
      applyPostTier(tierTargets(), q, off);
    },
    setSharpen(strength) {
      sharpenEffect.strength = strength;
      sharpen.enabled = strength > 0;
      routeToScreen([main, smaa, sharpen]);
    },
    setOff(next) {
      off = new Set(next);
      applyPostTier(tierTargets(), currentQuality, off);
    },
    labelled,
    render(time, focus) {
      if (weaponFocus) {
        const amount = focus?.amount ?? 0;
        if (focus) weaponFocus.setWeapon(focus.weapon);
        weaponFocus.strength = amount;
        weaponFocus.enabled = amount > 0;
      }
      const dt = lastTime === null ? 1 / 60 : Math.max(0, time - lastTime);
      grade.uTime.value = time;
      grade.uLift.value.lerpVectors(coolLift, warmLift, roomWarmth.value);
      grade.uGain.value.lerpVectors(coolGain, warmGain, roomWarmth.value);
      volumetricFog.time = time;
      volumetricFog.dt = dt;
      adaptation.dt = dt;
      lastTime = time;
      // The chain tone-maps in ToneMappingEffect (which still applies renderer.toneMappingExposure), so the
      // renderer must not tone-map the final draw too. Other screen renders (camera feeds) keep ACES.
      const toneMappingMode = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      try {
        composer.render();
      } finally {
        split.end();
        renderer.toneMapping = toneMappingMode;
      }
    },
    dispose() {
      split.end();
      composer.dispose(); // every pass, and each EffectPass's current effects
      // The shared atlas stays: body shaders still sample it.
      if (!isSharedHitMarkAtlas(grade.uMarks.value)) grade.uMarks.value.dispose();
      bloom.dispose(); // not in the merged pass's list on Low
    },
  };
  // The composer sized its buffers from the renderer; only the grain's resolution needs setting here.
  grade.uResolution.value.copy(size);
  post.setQuality(quality);
  return post;
}

/**
 * Ambient occlusion at half resolution (depth-aware upsampling) from a tier pixel ratio of 1.5 (post-processing spec;
 * mac-gpu-performance D6): at a ratio of 2 that is still as many AO texels as a 1x display.
 */
export function aoHalfRes(pixelRatio: number): boolean {
  return pixelRatio >= 1.5;
}

/** The last enabled pass of the chain's tail draws to the screen; the others draw to the composer's buffers. */
export function routeToScreen(tail: ReadonlyArray<{ enabled?: boolean; renderToScreen: boolean }>): void {
  let last = -1;
  tail.forEach((p, i) => {
    if (p.enabled !== false) last = i;
  });
  tail.forEach((p, i) => {
    p.renderToScreen = i === last;
  });
}

/** What a tier switch touches: the AO pass, volumetric fog, the SMAA pass and the merged pass's effect list. */
export interface PostTierTargets {
  ao: { enabled: boolean };
  volumetricFog?: { setQuality(q: VolumetricFogQuality): void };
  smaa: { enabled: boolean; renderToScreen: boolean };
  /** The sharpen pass, last in the chain when enabled. */
  sharpen?: { enabled: boolean; renderToScreen: boolean };
  main: { renderToScreen: boolean; bloomOn: boolean | null; setEffectList(effects: Effect[]): void };
  effects: { bloom: Effect; grade: Effect; toneMapping: Effect };
}

/**
 * Follow the tier (render-quality / post-processing spec): AO on High, volumetric fog, bloom and SMAA on Medium and
 * High, less any pass the performance overlay switched off (`off`). Bloom lives in the merged pass, so turning it on or off rebuilds that pass's effects (one recompile, only when
 * it changes). The last enabled pass draws to the screen.
 */
export function applyPostTier(t: PostTierTargets, quality: Settings['quality'], off: ReadonlySet<PostSwitch> = NONE_OFF): void {
  const tier = RENDER_TIERS[quality];
  const bloomOn = tier.bloom && !off.has('bloom');
  t.ao.enabled = tier.gtao && !off.has('ao');
  t.volumetricFog?.setQuality(off.has('fog') ? 'off' : tier.volumetricFog);
  t.smaa.enabled = tier.smaa && !off.has('smaa');
  routeToScreen(t.sharpen ? [t.main, t.smaa, t.sharpen] : [t.main, t.smaa]);
  if (t.main.bloomOn !== bloomOn) {
    const { bloom, grade, toneMapping } = t.effects;
    t.main.setEffectList(bloomOn ? [bloom, grade, toneMapping] : [grade, toneMapping]);
    t.main.bloomOn = bloomOn;
  }
}
