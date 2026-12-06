import * as THREE from 'three';
import { Pass } from 'postprocessing';

const FULLSCREEN_VERT = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Maximum active dynamic lights evaluated per volumetric floor-mist volume. */
export const MAX_FOG_LIGHTS = 8;
/** Henyey-Greenstein anisotropy of room lights in the mist. */
export const ROOM_FOG_G = 0.22;
/**
 * How the player's flashlight lights the mist (volumetric-fog "Live room lights and flashlight illuminate the mist";
 * ep01-playthrough-audit D18): a forward lobe no stronger than a room light's, a scatter scale, and a clear zone that
 * fades the beam's mist in between `clearStart` and `clearEnd` metres from the camera, so it reads as a cone rather
 * than a haze over the view.
 */
export const FLASHLIGHT_FOG = { g: 0.12, scatter: 0.6, clearStart: 1.0, clearEnd: 3.0 } as const;
/** GLSL float literal. */
const glslFloat = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));
/** Maximum wake/impact impulses stamped into the 2D floor wake field in a single frame. */
export const MAX_WAKE_STAMPS = 8;
/** Default 2D floor wake texture dimensions (width x height, mapped over volume XZ). */
export const WAKE_RES_X = 128;
export const WAKE_RES_Z = 96;

export type VolumetricFogQuality = 'off' | 'medium' | 'high';

export interface FogVolumeSpec {
  readonly room: string;
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
  /** Base optical density (extinction coefficient, m^-1). */
  readonly density: number;
  /** Exponential vertical decay rate across the volume's height. */
  readonly heightFalloff: number;
  /** Subtle ambient scatter floor so shadowed mist keeps depth without washing out darkness. */
  readonly ambient: number;
  /** Neutral scatter albedo tint (default white so live dynamic lights set the hue; smoke defaults dark). */
  readonly color?: string;
  /** `mist` (default) hugs the floor; `smoke` banks down from the top (openspec ep02-lobby-fire-redo D1). */
  readonly profile?: FogProfile;
  /** Smoke: metres below the box's top where the dense layer ends (default 2.4). */
  readonly bank?: number;
  /** Smoke: fraction of the density left below the bank (default 0.15). */
  readonly haze?: number;
  /** Density scale the volume starts and resets to (default 1; ep02-lobby-fire-redo D2). */
  readonly startScale?: number;
  /** Opacity cap of the composited volume (default 0.92 mist, 0.97 smoke). */
  readonly maxOpacity?: number;
}

export type FogProfile = 'mist' | 'smoke';

/** Dark, absorbing albedo of smoke (D1): it takes its colour from the lights and hides what lies behind it. */
export const SMOKE_ALBEDO = '#2a2622';
export const DEFAULT_SMOKE_BANK = 2.4;
export const DEFAULT_SMOKE_HAZE = 0.15;

const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * The density profile of a volume at height `y` (world), before wisps and the density scale: 0..1. The shader computes
 * the same (`profileAt` in FOG_MARCH_FRAG); this copy is what the tests pin.
 */
export function fogProfileAt(vol: Pick<FogVolumeState, 'min' | 'max' | 'profile' | 'bank' | 'haze' | 'heightFalloff'>, y: number): number {
  const height = Math.max(0.05, vol.max.y - vol.min.y);
  if (vol.profile === 'smoke') {
    const bankBottom = vol.max.y - vol.bank;
    return vol.haze + (1 - vol.haze) * smoothstep(bankBottom - 0.5, bankBottom + 0.3, y);
  }
  const h = Math.max(0, Math.min(1, (y - vol.min.y) / height));
  return Math.exp(-h * vol.heightFalloff) * (1 - smoothstep(0.62, 1, h));
}

export interface FogLightInput {
  readonly position: THREE.Vector3;
  /** Linear RGB already multiplied by intensity. */
  readonly color: THREE.Color;
  readonly range: number;
  /** Unit spot direction when directional; omit for omni point lights. */
  readonly spotDir?: THREE.Vector3;
  /** Cosine of outer spot half-angle when directional. */
  readonly cosOuter?: number;
  /** Cosine of inner spot half-angle when directional. */
  readonly cosInner?: number;
  /** True for the player's chest flashlight (near-camera clear zone and its own phase: `FLASHLIGHT_FOG`). */
  readonly isFlashlight?: boolean;
}

export interface WakeStamp {
  x: number;
  z: number;
  radius: number;
  /** Density carve strength (0..1). */
  carve: number;
  /** Horizontal push velocity (world m/s, scaled into wake UV space). */
  vx: number;
  vz: number;
  /** Radial outward burst strength (0 for trailing wake, >0 for impact/landing puff). */
  radial: number;
}

/**
 * Pure runtime state for one room's bounded volumetric floor mist (volumetric-fog spec).
 * Tracks scriptable smooth density fades, visibility, and moving-actor / impact wake stamps.
 */
export class FogVolumeState {
  readonly room: string;
  readonly min: THREE.Vector3;
  readonly max: THREE.Vector3;
  readonly box: THREE.Box3;
  readonly density: number;
  readonly heightFalloff: number;
  readonly ambient: number;
  readonly albedo: THREE.Color;
  readonly profile: FogProfile;
  readonly bank: number;
  readonly haze: number;
  readonly startScale: number;
  readonly maxOpacity: number;
  visible = false;
  densityScale: number;
  private fadeFrom: number;
  private fadeTo: number;
  private fadeElapsed = 0;
  private fadeDuration = 0;
  private readonly actors = new Map<string, { x: number; z: number }>();
  private readonly pendingStamps: WakeStamp[] = [];
  needsClear = true;

  constructor(spec: FogVolumeSpec) {
    this.room = spec.room;
    this.min = new THREE.Vector3(spec.min[0], spec.min[1], spec.min[2]);
    this.max = new THREE.Vector3(spec.max[0], spec.max[1], spec.max[2]);
    this.box = new THREE.Box3(this.min.clone(), this.max.clone());
    this.density = spec.density;
    this.heightFalloff = spec.heightFalloff;
    this.ambient = spec.ambient;
    this.profile = spec.profile ?? 'mist';
    const smoke = this.profile === 'smoke';
    this.albedo = new THREE.Color(spec.color ?? (smoke ? SMOKE_ALBEDO : '#ffffff'));
    this.bank = spec.bank ?? DEFAULT_SMOKE_BANK;
    this.haze = spec.haze ?? DEFAULT_SMOKE_HAZE;
    this.startScale = spec.startScale ?? 1;
    this.maxOpacity = spec.maxOpacity ?? (smoke ? 0.97 : 0.92);
    this.densityScale = this.startScale;
    this.fadeFrom = this.startScale;
    this.fadeTo = this.startScale;
  }

  /** Set density scale immediately (`seconds <= 0`) or smoothly ease over `seconds`. */
  setDensity(scale: number, seconds = 0): void {
    const target = Math.max(0, Math.min(2, scale));
    if (seconds <= 0) {
      this.densityScale = target;
      this.fadeFrom = target;
      this.fadeTo = target;
      this.fadeElapsed = 0;
      this.fadeDuration = 0;
      return;
    }
    this.fadeFrom = this.densityScale;
    this.fadeTo = target;
    this.fadeElapsed = 0;
    this.fadeDuration = seconds;
  }

  /** Advance active density fade by `dt` seconds. */
  advance(dt: number): void {
    if (this.fadeDuration <= 0 || dt <= 0) return;
    this.fadeElapsed = Math.min(this.fadeDuration, this.fadeElapsed + dt);
    const t = this.fadeElapsed / this.fadeDuration;
    // Smoothstep ease so thinning starts gently and settles naturally.
    const smooth = t * t * (3 - 2 * t);
    this.densityScale = this.fadeFrom + (this.fadeTo - this.fadeFrom) * smooth;
    if (this.fadeElapsed >= this.fadeDuration) {
      this.densityScale = this.fadeTo;
      this.fadeDuration = 0;
    }
  }

  /** Effective extinction coefficient right now. */
  effectiveDensity(): number {
    return this.density * this.densityScale;
  }

  /** True when (x, z) lies inside the volume's XZ footprint (padded by `margin` m). */
  containsXZ(x: number, z: number, margin = 0): boolean {
    return x >= this.min.x - margin && x <= this.max.x + margin && z >= this.min.z - margin && z <= this.max.z + margin;
  }

  /**
   * Track a moving actor (Priya, creature, player) inside the volume. When its feet are in the
   * mist band and it moved meaningfully, enqueue a wake stamp that parts and eddies the mist.
   */
  trackActor(id: string, x: number, y: number, z: number, dt: number, radius = 0.55, weight = 1): void {
    const inBand = this.containsXZ(x, z, radius) && y <= this.max.y + 0.35 && y >= this.min.y - 0.5;
    if (!inBand) {
      this.actors.delete(id);
      return;
    }
    const prev = this.actors.get(id);
    this.actors.set(id, { x, z });
    if (!prev || dt <= 1e-4) return;
    const dx = x - prev.x;
    const dz = z - prev.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.015 || dist > 3.5) return; // ignore teleports / idle jitter
    const speed = Math.min(6, dist / dt);
    const norm = Math.min(1, speed / 3.2) * Math.max(0.2, Math.min(2, weight));
    const ux = dx / dist;
    const uz = dz / dist;
    this.pushStamp({
      x,
      z,
      radius: radius * (0.85 + 0.3 * norm),
      carve: Math.min(1, 0.35 + 0.55 * norm),
      vx: ux * speed * 0.45 * weight,
      vz: uz * speed * 0.45 * weight,
      radial: 0.18 * norm,
    });
  }

  /** Enqueue a radial impact burst (cart shove, body landing) that puffs the mist outward. */
  impulse(x: number, z: number, radius = 1.0, strength = 1.0): void {
    if (!this.containsXZ(x, z, radius)) return;
    const s = Math.max(0.05, Math.min(2, strength));
    this.pushStamp({
      x,
      z,
      radius: Math.max(0.25, radius),
      carve: Math.min(1, 0.75 * s),
      vx: 0,
      vz: 0,
      radial: 0.9 * s,
    });
  }

  private pushStamp(stamp: WakeStamp): void {
    if (this.pendingStamps.length >= MAX_WAKE_STAMPS) this.pendingStamps.shift();
    this.pendingStamps.push(stamp);
  }

  /** Read and clear pending wake stamps for this frame. */
  drainStamps(): WakeStamp[] {
    if (this.pendingStamps.length === 0) return [];
    return this.pendingStamps.splice(0, this.pendingStamps.length);
  }

  /** Reset fades, actor tracking, and wake field (checkpoint restore / restart). */
  reset(): void {
    this.densityScale = this.startScale;
    this.fadeFrom = this.startScale;
    this.fadeTo = this.startScale;
    this.fadeElapsed = 0;
    this.fadeDuration = 0;
    this.actors.clear();
    this.pendingStamps.length = 0;
    this.needsClear = true;
  }
}

/**
 * Rank and pack up to `MAX_FOG_LIGHTS` active lights overlapping `volume`'s padded bounding box.
 * Pure helper so unit tests can verify light prioritization and flashlight flags without WebGL.
 */
export function selectFogLights(
  lights: readonly FogLightInput[],
  volume: Pick<FogVolumeState, 'min' | 'max'>,
  maxCount = MAX_FOG_LIGHTS,
): FogLightInput[] {
  const cx = (volume.min.x + volume.max.x) * 0.5;
  const cy = (volume.min.y + volume.max.y) * 0.5;
  const cz = (volume.min.z + volume.max.z) * 0.5;
  const ranked: Array<{ light: FogLightInput; score: number }> = [];
  for (const l of lights) {
    const lum = l.color.r * 0.2126 + l.color.g * 0.7152 + l.color.b * 0.0722;
    if (lum <= 1e-4 || l.range <= 0.05) continue;
    const dx = Math.max(volume.min.x - l.position.x, 0, l.position.x - volume.max.x);
    const dy = Math.max(volume.min.y - l.position.y, 0, l.position.y - volume.max.y);
    const dz = Math.max(volume.min.z - l.position.z, 0, l.position.z - volume.max.z);
    if (dx * dx + dy * dy + dz * dz > l.range * l.range) continue;
    const distSq = (l.position.x - cx) ** 2 + (l.position.y - cy) ** 2 + (l.position.z - cz) ** 2;
    // Always keep the player's active flashlight first, then brightest/closest room lights.
    const score = l.isFlashlight ? 1e9 : lum / (1 + distSq * 0.15);
    ranked.push({ light: l, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, maxCount).map((r) => r.light);
}

const WAKE_UPDATE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uBoxMinXZ;
uniform vec2 uBoxSizeXZ;
uniform float uDt;
uniform int uStampCount;
uniform vec4 uStampPos[${MAX_WAKE_STAMPS}]; // xy = world xz, z = radius, w = carve
uniform vec4 uStampVel[${MAX_WAKE_STAMPS}]; // xy = push vx/vz, z = radial burst

void main() {
  vec2 size = vec2(textureSize(uPrev, 0));
  vec2 uv = gl_FragCoord.xy / size;
  vec2 texel = 1.0 / size;

  // Mild semi-Lagrangian advection + diffusion + exponential decay (~2.6 s recovery).
  vec4 cur = texture2D(uPrev, uv);
  vec2 velUv = (cur.gb / max(uBoxSizeXZ, vec2(0.1))) * uDt * 0.85;
  vec2 prevUv = clamp(uv - velUv, texel * 0.5, 1.0 - texel * 0.5);
  vec4 adv = texture2D(uPrev, prevUv);
  vec4 blur = (
    adv * 4.0 +
    texture2D(uPrev, clamp(prevUv + vec2(texel.x, 0.0), vec2(0.0), vec2(1.0))) +
    texture2D(uPrev, clamp(prevUv - vec2(texel.x, 0.0), vec2(0.0), vec2(1.0))) +
    texture2D(uPrev, clamp(prevUv + vec2(0.0, texel.y), vec2(0.0), vec2(1.0))) +
    texture2D(uPrev, clamp(prevUv - vec2(0.0, texel.y), vec2(0.0), vec2(1.0)))
  ) * 0.125;

  float carveDecay = exp(-uDt * 0.72);
  float velDecay = exp(-uDt * 1.15);
  float carve = blur.r * carveDecay;
  vec2 vel = blur.gb * velDecay;

  vec2 worldXZ = uBoxMinXZ + uv * uBoxSizeXZ;
  for (int i = 0; i < ${MAX_WAKE_STAMPS}; i++) {
    if (i >= uStampCount) break;
    vec2 diff = worldXZ - uStampPos[i].xy;
    float r = max(0.05, uStampPos[i].z);
    float d = length(diff);
    if (d < r * 1.6) {
      float fall = exp(-(d * d) / (r * r * 0.55));
      carve = min(1.0, max(carve, uStampPos[i].w * fall));
      vec2 radialDir = d > 1e-4 ? diff / d : vec2(0.0);
      vel += (uStampVel[i].xy + radialDir * uStampVel[i].z * (d / r)) * fall;
    }
  }
  vel = clamp(vel, vec2(-3.5), vec2(3.5));
  gl_FragColor = vec4(clamp(carve, 0.0, 1.0), vel.x, vel.y, 1.0);
}`;

const FOG_MARCH_FRAG = /* glsl */ `
precision highp float;
uniform highp sampler2D uDepth;
uniform sampler2D uWake;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uBoxMin;
uniform vec3 uBoxMax;
uniform vec3 uAlbedo;
uniform float uDensity;
uniform float uHeightFalloff;
uniform float uAmbient;
uniform float uTime;
uniform float uMaxDist;
uniform int uSmoke;          // 1 = smoke banked from the top (ep02-lobby-fire-redo D1), 0 = floor mist
uniform float uBankBottom;   // smoke: world y where the dense layer ends
uniform float uHaze;         // smoke: fraction of density below the bank
uniform float uMaxOpacity;
uniform int uSteps;
uniform int uUseWake;
uniform int uLightCount;
uniform vec4 uLightPos[${MAX_FOG_LIGHTS}];  // xyz = pos, w = range
uniform vec4 uLightCol[${MAX_FOG_LIGHTS}];  // rgb = color * intensity, w = isFlashlight
uniform vec4 uLightDir[${MAX_FOG_LIGHTS}];  // xyz = spotDir, w = cosOuter (< -1.5 => omni)
uniform float uLightInner[${MAX_FOG_LIGHTS}];

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
        mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
        mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.55;
  v += a * noise3(p);
  p = p * 2.07 + vec3(13.1, 7.4, 5.2);
  a *= 0.45;
  v += a * noise3(p);
  return v;
}

float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.05, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
}

vec2 intersectBox(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax) {
  vec3 safe = vec3(
    abs(rd.x) < 1e-6 ? 1e-6 : rd.x,
    abs(rd.y) < 1e-6 ? 1e-6 : rd.y,
    abs(rd.z) < 1e-6 ? 1e-6 : rd.z
  );
  vec3 invD = 1.0 / safe;
  vec3 t0 = (bmin - ro) * invD;
  vec3 t1 = (bmax - ro) * invD;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tNear = max(max(tmin.x, tmin.y), tmin.z);
  float tFar = min(min(tmax.x, tmax.y), tmax.z);
  return vec2(tNear, tFar);
}

void main() {
  ivec2 fullSize = textureSize(uDepth, 0);
  vec2 outSize = max(vec2(1.0), ceil(vec2(fullSize) * 0.5));
  vec2 uv = gl_FragCoord.xy / outSize;
  ivec2 dp = clamp(ivec2(uv * vec2(fullSize)), ivec2(0), fullSize - 1);
  float depth = texelFetch(uDepth, dp, 0).r;

  vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj * ndc;
  vec3 worldPos = wp.xyz / max(wp.w, 1e-5);
  vec3 toSurf = worldPos - uCamPos;
  float sceneDist = depth >= 0.99999 ? uMaxDist : length(toSurf);
  vec3 rayDir = toSurf / max(length(toSurf), 1e-5);

  vec2 hit = intersectBox(uCamPos, rayDir, uBoxMin, uBoxMax);
  float tStart = max(0.0, hit.x);
  float tEnd = min(min(hit.y, sceneDist), uMaxDist);
  if (tEnd <= tStart + 0.002 || uDensity <= 0.0001) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float stepsF = float(uSteps);
  float dt = (tEnd - tStart) / stepsF;
  // Static interleaved gradient noise breaks banding cleanly without temporal flicker.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

  vec3 boxSize = max(vec3(0.05), uBoxMax - uBoxMin);
  vec3 accum = vec3(0.0);
  float transmittance = 1.0;

  for (int i = 0; i < 16; i++) {
    if (i >= uSteps) break;
    float t = tStart + (float(i) + jitter) * dt;
    vec3 p = uCamPos + rayDir * t;

    // Density profile: mirrors fogProfileAt() in volumetricFog.ts.
    float hFade;
    if (uSmoke == 1) {
      hFade = uHaze + (1.0 - uHaze) * smoothstep(uBankBottom - 0.5, uBankBottom + 0.3, p.y);
    } else {
      float h = clamp((p.y - uBoxMin.y) / boxSize.y, 0.0, 1.0);
      hFade = exp(-h * uHeightFalloff) * (1.0 - smoothstep(0.62, 1.0, h));
    }

    // Soft horizontal taper right at the volume border so mist feathers against walls/glass.
    vec2 edge = min(p.xz - uBoxMin.xz, uBoxMax.xz - p.xz);
    float edgeFade = smoothstep(0.0, 0.28, min(edge.x, edge.y));

    float wakeCarve = 0.0;
    vec2 wakeVel = vec2(0.0);
    if (uUseWake == 1) {
      vec2 wuv = clamp((p.xz - uBoxMin.xz) / boxSize.xz, vec2(0.0), vec2(1.0));
      vec4 wk = textureLod(uWake, wuv, 0.0);
      wakeCarve = wk.r;
      wakeVel = wk.gb;
    }

    float wisps;
    float sigma;
    if (uSmoke == 1) {
      // Billows, scrolled slowly and upward (the sample point sinks, so the shapes rise).
      vec3 sp = vec3(p.x - wakeVel.x * 0.55, p.y * 1.2, p.z - wakeVel.y * 0.55) * 0.6
        + vec3(uTime * 0.025, -uTime * 0.09, uTime * 0.018);
      wisps = fbm3(sp);
      sigma = uDensity * hFade * edgeFade * (0.55 + 0.9 * wisps) * (1.0 - wakeCarve * 0.5);
    } else {
      vec3 noisePos = vec3(p.x - wakeVel.x * 0.55, p.y * 1.8, p.z - wakeVel.y * 0.55) * 0.85
        + vec3(uTime * 0.07, uTime * 0.025, -uTime * 0.05);
      wisps = fbm3(noisePos);
      sigma = uDensity * hFade * edgeFade * (0.38 + 1.05 * wisps) * (1.0 - wakeCarve * 0.85);
    }
    if (sigma <= 0.0005) continue;

    // Live lighting from active room lights + flashlight (volumetric-fog spec).
    vec3 lit = vec3(uAmbient);
    for (int j = 0; j < ${MAX_FOG_LIGHTS}; j++) {
      if (j >= uLightCount) break;
      vec3 lp = uLightPos[j].xyz;
      float range = uLightPos[j].w;
      vec3 toLight = lp - p;
      float d = length(toLight);
      if (d >= range) continue;
      vec3 ldir = toLight / max(d, 1e-4);
      float ratio = d / max(range, 0.01);
      float win = clamp(1.0 - ratio * ratio * ratio * ratio, 0.0, 1.0);
      float att = (win * win) / (0.65 + d * d);

      float spot = 1.0;
      if (uLightDir[j].w > -1.5) {
        float cd = dot(-ldir, uLightDir[j].xyz);
        spot = smoothstep(uLightDir[j].w, uLightInner[j], cd);
      }

      float isFlash = uLightCol[j].w;
      float nearClear = mix(1.0, smoothstep(${glslFloat(FLASHLIGHT_FOG.clearStart)}, ${glslFloat(FLASHLIGHT_FOG.clearEnd)}, t), isFlash);
      float phase = hgPhase(dot(rayDir, -ldir), mix(${glslFloat(ROOM_FOG_G)}, ${glslFloat(FLASHLIGHT_FOG.g)}, isFlash)) * 4.0 * 3.14159265;
      float scatter = mix(1.0, ${glslFloat(FLASHLIGHT_FOG.scatter)}, isFlash);
      lit += uLightCol[j].rgb * att * spot * nearClear * scatter * mix(1.0, phase, 0.55) * 0.30;
    }

    float stepAlpha = 1.0 - exp(-sigma * dt);
    accum += transmittance * lit * uAlbedo * stepAlpha;
    transmittance *= (1.0 - stepAlpha);
    if (transmittance < (uSmoke == 1 ? 0.02 : 0.04)) break;
  }

  gl_FragColor = vec4(accum, clamp(1.0 - transmittance, 0.0, uMaxOpacity));
}`;

const BILATERAL_COMPOSITE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFogHalf;
uniform highp sampler2D uDepth;
uniform float uNear;
uniform float uFar;

float linearDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / max(1e-4, uFar + uNear - z * (uFar - uNear));
}

void main() {
  ivec2 fullSize = textureSize(uDepth, 0);
  ivec2 fp = clamp(ivec2(gl_FragCoord.xy), ivec2(0), fullSize - 1);
  float centerD = linearDepth(texelFetch(uDepth, fp, 0).r);

  vec2 halfSize = vec2(textureSize(uFogHalf, 0));
  vec2 uv = gl_FragCoord.xy / vec2(fullSize);
  vec2 texel = 1.0 / halfSize;

  vec4 sum = vec4(0.0);
  float wSum = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      vec2 q = clamp(uv + vec2(float(dx), float(dy)) * texel, texel * 0.5, 1.0 - texel * 0.5);
      ivec2 qp = clamp(ivec2(q * vec2(fullSize)), ivec2(0), fullSize - 1);
      float sampleD = linearDepth(texelFetch(uDepth, qp, 0).r);
      float depthW = exp(-abs(centerD - sampleD) * 2.8);
      float spatialW = (dx == 0 && dy == 0) ? 1.0 : (dx == 0 || dy == 0 ? 0.6 : 0.35);
      float w = depthW * spatialW;
      sum += textureLod(uFogHalf, q, 0.0) * w;
      wSum += w;
    }
  }
  vec4 fog = wSum > 1e-5 ? sum / wSum : textureLod(uFogHalf, uv, 0.0);
  gl_FragColor = fog;
}`;

interface VolumeGpu {
  wakeA: THREE.WebGLRenderTarget;
  wakeB: THREE.WebGLRenderTarget;
}

/**
 * Post-processing pass that renders room-bounded, dynamically lit volumetric floor mist with
 * 2D floor wake disturbances in linear HDR before transparent glass/decals (volumetric-fog spec).
 * Uses `needsSwap = false` and premultiplied-alpha compositing over `inputBuffer` so when no
 * volume is visible (or quality is Low) it is a zero-cost early return with no buffer swap.
 */
export class VolumetricFogPass extends Pass {
  private readonly viewCamera: THREE.PerspectiveCamera;
  private depthTexture: THREE.Texture | null = null;
  private quality: VolumetricFogQuality = 'high';
  private volumes: FogVolumeState[] = [];
  private lights: readonly FogLightInput[] = [];
  private readonly gpuByVolume = new Map<FogVolumeState, VolumeGpu>();
  private readonly halfFog: THREE.WebGLRenderTarget;
  private readonly wakeMat: THREE.ShaderMaterial;
  private readonly marchMat: THREE.ShaderMaterial;
  private readonly compositeMat: THREE.ShaderMaterial;
  private readonly invViewProj = new THREE.Matrix4();
  private readonly frustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  private readonly clearColor = new THREE.Color();
  time = 0;
  dt = 1 / 60;

  constructor(camera: THREE.PerspectiveCamera, quality: VolumetricFogQuality = 'high') {
    super('VolumetricFogPass');
    this.viewCamera = camera;
    this.needsDepthTexture = true;
    this.needsSwap = false;
    this.setQuality(quality);

    this.halfFog = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });

    this.wakeMat = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uBoxMinXZ: { value: new THREE.Vector2() },
        uBoxSizeXZ: { value: new THREE.Vector2(1, 1) },
        uDt: { value: 1 / 60 },
        uStampCount: { value: 0 },
        uStampPos: { value: Array.from({ length: MAX_WAKE_STAMPS }, () => new THREE.Vector4()) },
        uStampVel: { value: Array.from({ length: MAX_WAKE_STAMPS }, () => new THREE.Vector4()) },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: WAKE_UPDATE_FRAG,
    });

    this.marchMat = new THREE.ShaderMaterial({
      uniforms: {
        uDepth: { value: null },
        uWake: { value: null },
        uInvViewProj: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uBoxMin: { value: new THREE.Vector3() },
        uBoxMax: { value: new THREE.Vector3() },
        uAlbedo: { value: new THREE.Color('#ffffff') },
        uDensity: { value: 0 },
        uHeightFalloff: { value: 2.2 },
        uAmbient: { value: 0.01 },
        uTime: { value: 0 },
        uMaxDist: { value: 18 },
        uSmoke: { value: 0 },
        uBankBottom: { value: 0 },
        uHaze: { value: DEFAULT_SMOKE_HAZE },
        uMaxOpacity: { value: 0.92 },
        uSteps: { value: 12 },
        uUseWake: { value: 1 },
        uLightCount: { value: 0 },
        uLightPos: { value: Array.from({ length: MAX_FOG_LIGHTS }, () => new THREE.Vector4()) },
        uLightCol: { value: Array.from({ length: MAX_FOG_LIGHTS }, () => new THREE.Vector4()) },
        uLightDir: { value: Array.from({ length: MAX_FOG_LIGHTS }, () => new THREE.Vector4(0, -1, 0, -2)) },
        uLightInner: { value: new Float32Array(MAX_FOG_LIGHTS) },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: FOG_MARCH_FRAG,
    });

    this.compositeMat = new THREE.ShaderMaterial({
      uniforms: {
        uFogHalf: { value: this.halfFog.texture },
        uDepth: { value: null },
        uNear: { value: camera.near },
        uFar: { value: camera.far },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendEquationAlpha: THREE.AddEquation,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BILATERAL_COMPOSITE_FRAG,
    });
    this.fullscreenMaterial = this.compositeMat;
  }

  /** Switch tier quality at runtime without reloading the level. */
  setQuality(q: VolumetricFogQuality): void {
    this.quality = q;
    this.enabled = q !== 'off';
  }

  getQuality(): VolumetricFogQuality {
    return this.quality;
  }

  /** Provide the level's fog volumes (called once per loaded level, or empty on teardown). */
  setVolumes(volumes: FogVolumeState[]): void {
    const keep = new Set(volumes);
    for (const [vol, gpu] of this.gpuByVolume) {
      if (keep.has(vol)) continue;
      gpu.wakeA.dispose();
      gpu.wakeB.dispose();
      this.gpuByVolume.delete(vol);
    }
    this.volumes = volumes;
  }

  /** Provide the current frame's active world lights + flashlight. */
  setLights(lights: readonly FogLightInput[]): void {
    this.lights = lights;
  }

  /** True when at least one volume is enabled, visible, and non-zero density (for AoSplit gating). */
  hasActiveVolume(): boolean {
    if (!this.enabled || this.volumes.length === 0) return false;
    for (const v of this.volumes) {
      if (v.visible && v.effectiveDensity() > 1e-4) return true;
    }
    return false;
  }

  override setDepthTexture(depthTexture: THREE.Texture | null): void {
    this.depthTexture = depthTexture;
  }

  override getDepthTexture(): THREE.Texture {
    return this.depthTexture as THREE.Texture;
  }

  override setSize(width: number, height: number): void {
    const hw = Math.max(1, Math.ceil(width / 2));
    const hh = Math.max(1, Math.ceil(height / 2));
    this.halfFog.setSize(hw, hh);
  }

  private ensureGpu(vol: FogVolumeState): VolumeGpu {
    let gpu = this.gpuByVolume.get(vol);
    if (!gpu) {
      const make = () =>
        new THREE.WebGLRenderTarget(WAKE_RES_X, WAKE_RES_Z, {
          type: THREE.HalfFloatType,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          depthBuffer: false,
          generateMipmaps: false,
        });
      gpu = { wakeA: make(), wakeB: make() };
      this.gpuByVolume.set(vol, gpu);
      vol.needsClear = true;
    }
    return gpu;
  }

  override render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget): void {
    const depthTex = this.depthTexture ?? inputBuffer.depthTexture;
    if (!this.enabled || !depthTex || this.volumes.length === 0) return;

    const hw = Math.max(1, Math.ceil(inputBuffer.width / 2));
    const hh = Math.max(1, Math.ceil(inputBuffer.height / 2));
    if (this.halfFog.width !== hw || this.halfFog.height !== hh) {
      this.halfFog.setSize(hw, hh);
    }

    this.viewCamera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(this.viewCamera.projectionMatrix, this.viewCamera.matrixWorldInverse);
    this.invViewProj.copy(this.viewProj).invert();
    this.frustum.setFromProjectionMatrix(this.viewProj);

    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clearColor);
    const prevAutoClear = renderer.autoClear;
    renderer.autoClear = false;

    try {
      for (const vol of this.volumes) {
        if (!vol.visible || vol.effectiveDensity() <= 1e-4) continue;
        if (!this.frustum.intersectsBox(vol.box)) continue;

        const useWake = this.quality === 'high';
        let wakeTex: THREE.Texture | null = null;
        if (useWake) {
          const gpu = this.ensureGpu(vol);
          if (vol.needsClear) {
            renderer.setClearColor(0x000000, 0);
            renderer.setRenderTarget(gpu.wakeA);
            renderer.clear(true, false, false);
            renderer.setRenderTarget(gpu.wakeB);
            renderer.clear(true, false, false);
            vol.needsClear = false;
          }
          const stamps = vol.drainStamps();
          const wu = this.wakeMat.uniforms;
          wu['uPrev']!.value = gpu.wakeA.texture;
          (wu['uBoxMinXZ']!.value as THREE.Vector2).set(vol.min.x, vol.min.z);
          (wu['uBoxSizeXZ']!.value as THREE.Vector2).set(vol.max.x - vol.min.x, vol.max.z - vol.min.z);
          wu['uDt']!.value = Math.min(this.dt, 0.05);
          wu['uStampCount']!.value = stamps.length;
          const posArr = wu['uStampPos']!.value as THREE.Vector4[];
          const velArr = wu['uStampVel']!.value as THREE.Vector4[];
          for (let i = 0; i < stamps.length; i++) {
            const st = stamps[i]!;
            posArr[i]!.set(st.x, st.z, st.radius, st.carve);
            velArr[i]!.set(st.vx, st.vz, st.radial, 0);
          }
          this.fullscreenMaterial = this.wakeMat;
          renderer.setRenderTarget(gpu.wakeB);
          renderer.render(this.scene, this.camera);
          const tmp = gpu.wakeA;
          gpu.wakeA = gpu.wakeB;
          gpu.wakeB = tmp;
          wakeTex = gpu.wakeA.texture;
        } else {
          vol.drainStamps();
        }

        // Pack live lights overlapping this volume.
        const picked = selectFogLights(this.lights, vol);
        const mu = this.marchMat.uniforms;
        mu['uDepth']!.value = depthTex;
        mu['uWake']!.value = wakeTex;
        (mu['uInvViewProj']!.value as THREE.Matrix4).copy(this.invViewProj);
        (mu['uCamPos']!.value as THREE.Vector3).copy(this.viewCamera.position);
        (mu['uBoxMin']!.value as THREE.Vector3).copy(vol.min);
        (mu['uBoxMax']!.value as THREE.Vector3).copy(vol.max);
        (mu['uAlbedo']!.value as THREE.Color).copy(vol.albedo);
        mu['uDensity']!.value = vol.effectiveDensity();
        mu['uHeightFalloff']!.value = vol.heightFalloff;
        mu['uAmbient']!.value = vol.ambient;
        mu['uTime']!.value = this.time;
        mu['uSmoke']!.value = vol.profile === 'smoke' ? 1 : 0;
        mu['uBankBottom']!.value = vol.max.y - vol.bank;
        mu['uHaze']!.value = vol.haze;
        mu['uMaxOpacity']!.value = vol.maxOpacity;
        mu['uSteps']!.value = this.quality === 'high' ? 12 : 8;
        mu['uUseWake']!.value = useWake ? 1 : 0;
        mu['uLightCount']!.value = picked.length;

        const lPos = mu['uLightPos']!.value as THREE.Vector4[];
        const lCol = mu['uLightCol']!.value as THREE.Vector4[];
        const lDir = mu['uLightDir']!.value as THREE.Vector4[];
        const lInner = mu['uLightInner']!.value as Float32Array;
        for (let i = 0; i < picked.length; i++) {
          const l = picked[i]!;
          lPos[i]!.set(l.position.x, l.position.y, l.position.z, l.range);
          lCol[i]!.set(l.color.r, l.color.g, l.color.b, l.isFlashlight ? 1 : 0);
          if (l.spotDir && l.cosOuter !== undefined) {
            lDir[i]!.set(l.spotDir.x, l.spotDir.y, l.spotDir.z, l.cosOuter);
            lInner[i] = l.cosInner ?? l.cosOuter;
          } else {
            lDir[i]!.set(0, -1, 0, -2);
            lInner[i] = -2;
          }
        }

        // Half-res raymarch.
        this.fullscreenMaterial = this.marchMat;
        renderer.setRenderTarget(this.halfFog);
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, false, false);
        renderer.render(this.scene, this.camera);

        // Depth-aware bilateral upsample + premultiplied composite directly over inputBuffer.
        const cu = this.compositeMat.uniforms;
        cu['uDepth']!.value = depthTex;
        cu['uNear']!.value = this.viewCamera.near;
        cu['uFar']!.value = this.viewCamera.far;
        this.fullscreenMaterial = this.compositeMat;
        renderer.setRenderTarget(inputBuffer);
        renderer.render(this.scene, this.camera);
      }
    } finally {
      renderer.autoClear = prevAutoClear;
      renderer.setClearColor(this.clearColor, alpha);
      renderer.setRenderTarget(null);
    }
  }

  override dispose(): void {
    this.halfFog.dispose();
    for (const gpu of this.gpuByVolume.values()) {
      gpu.wakeA.dispose();
      gpu.wakeB.dispose();
    }
    this.gpuByVolume.clear();
    this.wakeMat.dispose();
    this.marchMat.dispose();
    this.compositeMat.dispose();
    super.dispose();
  }
}
