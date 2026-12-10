import * as THREE from 'three';
import { addMurk } from '../render/water/murk.ts';
import { loadHitMarkAtlas } from '../render/hitMarkAtlas.ts';
import { MARK_ATLAS } from '../render/hitMarks.ts';
import { BLOOD_GLSL as B } from './bloodPalette.ts';
import { createWoundUniforms, DRENCH_DRY, DRENCH_SLOTS, WOUND_DRAW_ON, WOUND_DRY, WOUND_SLOTS, type WoundUniforms } from './bodyWounds.ts';

/** Upper bound on bones per humanoid (21 joints + detail hand/twist bones + growths, ribs, tendrils, stumps). */
export const MAX_BONES = 96;

/** Lumps that can crawl under the skin at once (infection-kills spec: something moving under the skin). */
export const MAX_BULGES = 4;

export interface BodyUniforms extends WoundUniforms {
  /** 0 = human skin, 1 = fully infected (stage 3). */
  uInfect: THREE.IUniform<number>;
  /** Bioluminescence of eyes, pustules and tendril tips (0 on a healthy body). */
  uGlow: THREE.IUniform<number>;
  /** 1: milky, dead white eyes on a body that is otherwise not far gone (a risen crewman, enemy-encounters); 0 follows infection. */
  uWhiteEyes: THREE.IUniform<number>;
  /** Per-bone darkening (Reduced gore marks dead limbs this way). */
  uDark: THREE.IUniform<Float32Array>;
  /**
   * Lumps under the skin, in bind-pose body space: xyz centre, w radius (0 = off). Displaced before skinning, so they ride
   * the bones of any body, procedural or imported.
   */
  uBulge: THREE.IUniform<THREE.Vector4[]>;
  /** Outward push of each lump (m). */
  uBulgeAmp: THREE.IUniform<Float32Array>;
  /** A torn-open wound on the front of the body, in bind-pose body space: xyz centre, w radius (0 = none). */
  uTear: THREE.IUniform<THREE.Vector4>;
  /** World height below which the body is wet from standing water (standing-water spec: Bodies stay wet); DRY when dry. */
  uWetLine: THREE.IUniform<number>;
  /** The hit-mark atlas the wound slots draw from (one uniform shared by every body; blank until it is in). */
  uWoundAtlas: THREE.IUniform<THREE.Texture>;
}

/** An imported body's dead, clouded eyeball (linear): dull and rough, since a glossy one blazes white in the flashlight. */
export const WHITE_EYE = { color: [0.5, 0.52, 0.48], roughness: 0.85 } as const;

/** Whether an imported surface is an eyeball, of either side or of one (`eyeball_l`, `Std_Eye_R`), and not its lashes, brow or lid. */
export function isEyeSurface(key: string, side?: 'L' | 'R'): boolean {
  return (side ? new RegExp(`eye.*_${side}$`, 'i') : /eye/i).test(key) && !/lash|brow|lid/i.test(key);
}

/** A textured material for imported body models (one per model material). Textures are shared between bodies. */
export interface SurfaceDef {
  map: THREE.Texture | null;
  normalMap: THREE.Texture | null;
  /** Tint multiplied with the map (the model's base colour factor). */
  color: THREE.Color;
  /** 0 = opaque; otherwise cut-out alpha (hair cards). */
  alphaTest: number;
  doubleSided: boolean;
  roughness: number;
}

export interface BodyMaterials {
  body: THREE.MeshStandardMaterial;
  wet: THREE.MeshStandardMaterial;
  /** Imported-model surfaces by key (empty for procedural bodies). */
  surfaces: Record<string, THREE.MeshStandardMaterial>;
  /** How far each imported surface has clouded over to `WHITE_EYE` (0..1): an eye turning while it is watched (openspec ep04-priya-head D6). */
  cloud: Record<string, THREE.IUniform<number>>;
  uniforms: BodyUniforms;
}

const VERT_PARS = /* glsl */ `
attribute float aSkin;
attribute float aGlow;
attribute float aRot;
varying float vSkin;
varying float vGlow;
varying float vRot;
varying float vDark;
varying vec3 vBodyPos;
varying float vBulge;
varying float vTear;
uniform float uDark[${MAX_BONES}];
uniform vec4 uBulge[${MAX_BULGES}];
uniform float uBulgeAmp[${MAX_BULGES}];
uniform vec4 uTear;
varying float vWetY;
varying vec3 vBodyNormal;
`;

const VERT_MAIN = /* glsl */ `
vSkin = aSkin;
vGlow = aGlow;
vRot = aRot;
vBodyPos = position;
vBodyNormal = normal;
// Lumps under the skin swell the surface along its rest normal; the bones then carry them (infection-kills spec).
vBulge = 0.0;
for (int i = 0; i < ${MAX_BULGES}; i++) {
  vec4 b = uBulge[i];
  if (b.w <= 0.0) continue;
  float d = length(position - b.xyz) / b.w;
  float f = exp(-d * d * 2.5);
  vBulge += f;
  transformed += normal * (uBulgeAmp[i] * f);
}
// A torn chest: the front caves in and turns to wet meat (the shader cannot open a hole without showing the inside).
vTear = 0.0;
if (uTear.w > 0.0) {
  // A ragged edge: the distance wobbles with the surface position.
  float rag = sin(position.x * 57.0 + sin(position.y * 43.0) * 2.0) * sin(position.y * 39.0 + position.z * 23.0);
  float d = length(position - uTear.xyz) / uTear.w * (1.0 + 0.16 * rag);
  float front = smoothstep(0.0, 0.35, -normal.z) * (1.0 - smoothstep(0.08, 0.13, abs(position.x - uTear.x)));
  vTear = (1.0 - smoothstep(0.6, 1.0, d)) * front;
  transformed -= normal * (0.045 * vTear * (1.0 - d * 0.6));
}
#ifdef USE_SKINNING
  vDark = uDark[int(skinIndex.x + 0.5)];
#else
  vDark = 0.0;
#endif
`;

const FRAG_PARS = /* glsl */ `
uniform float uWetLine;
varying float vWetY;
varying float vSkin;
varying float vGlow;
varying float vRot;
varying float vDark;
varying vec3 vBodyPos;
varying float vBulge;
varying float vTear;
uniform float uInfect;
uniform float uGlow;
uniform float uWhiteEyes;
float gRot;
float inner;
uniform vec4 uWound[${WOUND_SLOTS}];
uniform vec4 uWoundAxis[${WOUND_SLOTS}];
uniform vec4 uWoundNormal[${WOUND_SLOTS}];
uniform float uWoundAge[${WOUND_SLOTS}];
uniform float uWoundDark;
uniform sampler2D uWoundAtlas;
uniform vec4 uDrenchDir[${DRENCH_SLOTS}];
uniform vec4 uDrenchBand[${DRENCH_SLOTS}];
uniform float uDrenchAge[${DRENCH_SLOTS}];
varying vec3 vBodyNormal;
float gWoundWet;
float gWoundCrust;
`;

// As infection rises: skin goes grey-violet with dark veins, the bloom eats holes through
// cloth and skin (raw, wet flesh), blood runs from eyes and mouth, eyes turn milky.
const FRAG_COLOR = /* glsl */ `
{
  vec3 q = vBodyPos * 38.0;
  float m = sin(q.x + sin(q.y * 0.7)) * sin(q.y * 1.3 + 1.7) * sin(q.z * 0.9 + 2.3);
  vec3 sick = mix(vec3(0.34, 0.33, 0.32), vec3(0.24, 0.13, 0.18), 0.5 + 0.5 * m);
  vec3 w = vBodyPos * vec3(23.0, 31.0, 27.0);
  float v1 = abs(sin(w.y * 2.3 + sin(w.x * 1.7 + w.z * 1.3) * 2.6 + sin(w.z * 0.9) * 1.5));
  float v2 = abs(sin(w.x * 2.1 - w.z * 1.4 + sin(w.y * 1.1) * 2.2));
  float vein = max(smoothstep(0.93, 1.0, v1), smoothstep(0.94, 1.0, v2)) * smoothstep(-0.3, 0.5, m);
  sick = mix(sick, vec3(0.06, 0.02, 0.05), vein * 0.8);
  float k = vSkin * smoothstep(0.0, 1.0, uInfect);
  diffuseColor.rgb = mix(diffuseColor.rgb, sick * (0.6 + 0.6 * diffuseColor.rgb), k);
  float stain = (1.0 - vSkin) * uInfect * 0.45 * smoothstep(0.2, 0.9, 0.5 + 0.5 * m);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${B.DEEP}, stain);
  // Rot and blood, revealed progressively by infection: a dark crusted rim, glistening
  // meat inside, clotted streaks.
  float r = vRot * uInfect * 1.6;
  gRot = smoothstep(0.32, 0.6, r);
  inner = smoothstep(0.55, 0.95, r);
  float grain = 0.5 + 0.5 * sin(q.x * 2.3 + sin(q.y * 3.1) * 2.0) * sin(q.z * 2.7 + q.y);
  vec3 crust = ${B.DRIED};
  vec3 meat = mix(${B.DEEP}, ${B.MEAT}, grain);
  meat = mix(meat, vec3(0.42, 0.24, 0.2), smoothstep(0.85, 1.0, grain) * 0.6 * (1.0 - vSkin));
  vec3 raw = mix(crust, meat, inner);
  diffuseColor.rgb = mix(diffuseColor.rgb, raw, gRot);
  // Milky, sick eyes.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.47, 0.4), step(0.5, vGlow) * uInfect * 0.8);
  // Dead white eyes (enemy-encounters whiteEyes): a pale, clouded ball with no iris, whatever the infection.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.57, 0.53), step(0.5, vGlow) * uWhiteEyes);
  diffuseColor.rgb *= 1.0 - 0.82 * vDark;
  // Skin stretched over a lump: bruised, purple-dark, with a dark vein web round it.
  float lump = clamp(vBulge, 0.0, 1.0);
  float web = smoothstep(0.92, 1.0, v1) * smoothstep(0.05, 0.5, lump) * (1.0 - smoothstep(0.75, 1.0, lump));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.42, 0.55), lump * 0.75);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.02, 0.05), web * 0.85);
  // Torn open: a dark clotted rim round glistening meat.
  if (vTear > 0.01) {
    vec3 tq = vBodyPos * 70.0;
    float tg = 0.5 + 0.5 * sin(tq.x + sin(tq.y * 1.3) * 2.0) * sin(tq.z * 1.7 + tq.y);
    // Dark clotted rim, then wet meat that only goes bright deep inside, with darker pits.
    vec3 meat = mix(${B.DEEP}, ${B.MEAT}, tg * smoothstep(0.45, 0.9, vTear));
    vec3 wound = mix(${B.DEEP} * 0.7, meat, smoothstep(0.2, 0.55, vTear));
    diffuseColor.rgb = mix(diffuseColor.rgb, wound, smoothstep(0.02, 0.22, vTear));
  }
}
`;

const MARK_COLS = MARK_ATLAS.cols;
const MARK_ROWS = MARK_ATLAS.rows;

// Wound slots (squad-hit-reactions D8): claw streaks and bites from the hit-mark atlas (R cut, G wet blood, A draw-on
// order), placed in bind-pose body space so they ride the skin. Each live slot projects the body position onto its cell
// (u axis, normal x u), masked by facing and by depth along its normal, so a mark never shows on the far side of a limb.
// Fresh blood is wet red and glossy, dries to brown crust over WOUND_DRY; the strength (fading 60-90 s) comes from the
// CPU. Reduced gore turns it into dark scuffs and tears. Empty slots (strength 0) are skipped.
const FRAG_WOUND = /* glsl */ `
gWoundWet = 0.0;
gWoundCrust = 0.0;
{
  vec3 bn = normalize(vBodyNormal);
  // Gradients taken here, in uniform control flow: the atlas is mipmapped and sampled inside branches.
  vec3 pdx = dFdx(vBodyPos);
  vec3 pdy = dFdy(vBodyPos);
  for (int i = 0; i < ${WOUND_SLOTS}; i++) {
    float s = uWoundNormal[i].w;
    if (s <= 0.0) continue;
    vec3 n = uWoundNormal[i].xyz;
    float facing = smoothstep(0.2, 0.4, dot(bn, n));
    if (facing <= 0.0) continue;
    vec4 c = uWound[i];
    vec3 d = vBodyPos - c.xyz;
    float depthMask = 1.0 - smoothstep(0.45, 0.6, abs(dot(d, n)) / c.w);
    if (depthMask <= 0.0) continue;
    vec3 ax = uWoundAxis[i].xyz;
    vec3 bx = cross(n, ax);
    float inv = 0.5 / c.w;
    vec2 q = vec2(dot(d, ax), dot(d, bx)) * inv + 0.5;
    if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) continue;
    float code = uWoundAxis[i].w;
    float mirrored = step(7.5, code);
    float cell = code - 8.0 * mirrored;
    q.x = mix(q.x, 1.0 - q.x, mirrored);
    float col = mod(cell + 0.5, ${MARK_COLS}.0) - 0.5;
    float row = floor((cell + 0.5) / ${MARK_COLS}.0);
    vec2 cellSize = vec2(1.0 / ${MARK_COLS}.0, 1.0 / ${MARK_ROWS}.0);
    vec2 uv = vec2((col + q.x) * cellSize.x, 1.0 - (row + 1.0 - q.y) * cellSize.y);
    vec2 gx = vec2(dot(pdx, ax), dot(pdx, bx)) * inv * cellSize;
    vec2 gy = vec2(dot(pdy, ax), dot(pdy, bx)) * inv * cellSize;
    vec4 m = textureGrad(uWoundAtlas, uv, gx, gy);
    float age = uWoundAge[i];
    // The rake draws on along the swing, then holds.
    float drawn = age / ${WOUND_DRAW_ON};
    float on = 1.0 - smoothstep(drawn - 0.1, drawn, m.a);
    float k = s * facing * depthMask * on;
    float cut = m.r * k;
    float film = m.g * k;
    if (cut + film <= 0.002) continue;
    float wet = 1.0 - smoothstep(0.0, ${WOUND_DRY}.0, age);
    // Blood: bright wet red when fresh, a brown crust once dry. The opened skin goes near black at the deepest.
    vec3 blood = mix(${B.DRIED}, ${B.FRESH}, wet);
    vec3 gash = mix(${B.DRIED} * 0.4, ${B.DEEP} * 0.45, wet);
    // Reduced gore: grime and a dark torn line, no red.
    blood = mix(blood, diffuseColor.rgb * vec3(0.42, 0.4, 0.38), uWoundDark);
    gash = mix(gash, vec3(0.028, 0.026, 0.025), uWoundDark);
    diffuseColor.rgb = mix(diffuseColor.rgb, blood, film * mix(0.5, 0.82, wet));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(blood, gash, smoothstep(0.35, 0.95, m.r)), cut);
    gWoundWet = max(gWoundWet, max(cut, film * 0.8) * wet * (1.0 - uWoundDark));
    gWoundCrust = max(gWoundCrust, cut * (1.0 - wet));
  }
  // Secondary directional blood drenching (visceral-gore-overhaul D6): splashes across torso/shoulders & nearby bodies.
  float skipEye = step(0.5, vGlow) * step(0.5, uWhiteEyes);
  if (skipEye < 0.5) {
    for (int j = 0; j < ${DRENCH_SLOTS}; j++) {
      float ds = uDrenchDir[j].w;
      if (ds <= 0.0) continue;
      vec3 ddir = uDrenchDir[j].xyz;
      vec4 band = uDrenchBand[j];
      float dfacing = smoothstep(-0.18, 0.42, dot(bn, ddir));
      if (dfacing <= 0.0) continue;
      float dy = abs(vBodyPos.y - band.x) / max(0.18, band.y);
      float yMask = 1.0 - smoothstep(0.55, 1.15, dy);
      if (yMask <= 0.0) continue;
      vec3 dp = vBodyPos * vec3(29.0, 11.0, 29.0) + vec3(band.z, band.z * 0.37, -band.z);
      float streak = 0.5 + 0.5 * sin(dp.x + sin(dp.y * 0.9) * 1.6) * sin(dp.z * 1.1 + dp.y * 0.4);
      float flecks = 0.5 + 0.5 * sin(dp.x * 2.7 - dp.z * 2.3 + sin(dp.y * 3.1) * 1.8);
      float pattern = clamp(streak * 0.72 + flecks * 0.48, 0.0, 1.0);
      float threshold = mix(0.72, 0.16, clamp(ds * dfacing * yMask, 0.0, 1.0));
      float coat = smoothstep(threshold, threshold + 0.18, pattern) * ds * dfacing * yMask;
      if (coat <= 0.003) continue;
      float dwet = 1.0 - smoothstep(0.0, ${DRENCH_DRY}.0, uDrenchAge[j]);
      vec3 dBlood = mix(${B.DRIED}, ${B.FRESH}, dwet);
      dBlood = mix(dBlood, vec3(0.025), uWoundDark);
      diffuseColor.rgb = mix(diffuseColor.rgb, dBlood, coat * mix(0.65, 0.9, dwet));
      gWoundWet = max(gWoundWet, coat * dwet);
      gWoundCrust = max(gWoundCrust, coat * (1.0 - dwet));
    }
  }
}
`;

/** uWetLine when dry: far below anything. */
export const DRY = -1e4;

// World height of the skinned vertex, for the wet line (after skinning, so it follows the legs).
const VERT_WET = /* glsl */ `
vWetY = (modelMatrix * vec4(transformed, 1.0)).y;
`;

// Below the wet line: darker and glossier, with a soft 5 cm edge.
const FRAG_WET = /* glsl */ `
float wetK = 1.0 - smoothstep(uWetLine - 0.03, uWetLine + 0.02, vWetY);
diffuseColor.rgb *= mix(1.0, 0.55, wetK);
`;

const FRAG_ROUGH = /* glsl */ `
roughnessFactor = mix(roughnessFactor, 0.14, wetK);
roughnessFactor = mix(roughnessFactor, 0.32, vSkin * uInfect);
roughnessFactor = mix(roughnessFactor, mix(0.55, 0.12, inner), gRot);
roughnessFactor = mix(roughnessFactor, 0.1, clamp(-vRot, 0.0, 1.0));
roughnessFactor = mix(roughnessFactor, 0.12, smoothstep(0.02, 0.3, vTear));
roughnessFactor = mix(roughnessFactor, 0.1, gWoundWet);
roughnessFactor = mix(roughnessFactor, 0.8, gWoundCrust * 0.5);
`;

const FRAG_EMISSIVE = /* glsl */ `
totalEmissiveRadiance += vec3(0.22, 0.85, 0.62) * vGlow * uGlow * (1.0 - vDark);
`;

// An imported surface clouding over (Humanoid.cloudEye): its own colour and gloss give way to the white eye's, before anything
// else touches them, so at 1 it is drawn exactly as an eye made white from the start.
const glsl = (x: number): string => x.toFixed(4);
const FRAG_CLOUD = /* glsl */ `
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${WHITE_EYE.color.map(glsl).join(', ')}), uCloud);
`;
const FRAG_CLOUD_ROUGH = /* glsl */ `
roughnessFactor = mix(roughnessFactor, ${glsl(WHITE_EYE.roughness)}, uCloud);
`;

/** `cloud` is on every imported surface, not only eyes, so they all still share one program and none compiles in a scene. */
function hook(material: THREE.MeshStandardMaterial, uniforms: BodyUniforms, key: string, cloud?: THREE.IUniform<number>): void {
  material.onBeforeCompile = (shader) => {
    if (cloud) shader.uniforms.uCloud = cloud;
    shader.uniforms.uInfect = uniforms.uInfect;
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.uniforms.uWhiteEyes = uniforms.uWhiteEyes;
    shader.uniforms.uDark = uniforms.uDark;
    shader.uniforms.uBulge = uniforms.uBulge;
    shader.uniforms.uBulgeAmp = uniforms.uBulgeAmp;
    shader.uniforms.uTear = uniforms.uTear;
    shader.uniforms.uWetLine = uniforms.uWetLine;
    shader.uniforms.uWound = uniforms.uWound;
    shader.uniforms.uWoundAxis = uniforms.uWoundAxis;
    shader.uniforms.uWoundNormal = uniforms.uWoundNormal;
    shader.uniforms.uWoundAge = uniforms.uWoundAge;
    shader.uniforms.uWoundDark = uniforms.uWoundDark;
    shader.uniforms.uWoundAtlas = uniforms.uWoundAtlas;
    shader.uniforms.uDrenchDir = uniforms.uDrenchDir;
    shader.uniforms.uDrenchBand = uniforms.uDrenchBand;
    shader.uniforms.uDrenchAge = uniforms.uDrenchAge;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_MAIN}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_WET}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${cloud ? 'uniform float uCloud;\n' : ''}${FRAG_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${cloud ? FRAG_CLOUD : ''}${FRAG_COLOR}\n${FRAG_WOUND}\n${FRAG_WET}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${cloud ? FRAG_CLOUD_ROUGH : ''}${FRAG_ROUGH}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMISSIVE}`);
  };
  // Same source for every humanoid, so they share one compiled program per variant.
  material.customProgramCacheKey = () => key;
  // Legs under standing water fade into it (standing-water spec: Depth makes the water murky).
  addMurk(material);
}

/** What the wound slots sample until the atlas is in: nothing (a clear texel draws no mark). */
function blankAtlas(): THREE.Texture {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** One atlas uniform for every body: set once when the shared hit-mark atlas loads (squad-hit-reactions D8). */
const woundAtlas: THREE.IUniform<THREE.Texture> = { value: blankAtlas() };
let woundAtlasRequested = false;

function requestWoundAtlas(): void {
  // Browsers only (node tests stub a bare document).
  if (woundAtlasRequested || typeof document === 'undefined' || typeof document.createElementNS !== 'function') return;
  woundAtlasRequested = true;
  loadHitMarkAtlas().then(
    (atlas) => {
      woundAtlas.value.dispose();
      woundAtlas.value = atlas;
    },
    (error: unknown) => {
      woundAtlasRequested = false;
      console.warn('[body wounds] hit-mark atlas not loaded', error);
    },
  );
}

/** One set per humanoid: the uniforms (infection, glow, dark limbs) are per body. */
export function createBodyMaterials(surfaceDefs: Readonly<Record<string, SurfaceDef>> = {}): BodyMaterials {
  const uniforms: BodyUniforms = {
    uInfect: { value: 0 },
    uGlow: { value: 0 },
    uWhiteEyes: { value: 0 },
    uDark: { value: new Float32Array(MAX_BONES) },
    uBulge: { value: Array.from({ length: MAX_BULGES }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uBulgeAmp: { value: new Float32Array(MAX_BULGES) },
    uTear: { value: new THREE.Vector4(0, 0, 0, 0) },
    uWetLine: { value: DRY },
    ...createWoundUniforms(),
    uWoundAtlas: woundAtlas,
  };
  requestWoundAtlas();
  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  body.name = 'humanoid-body';
  const wet = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0, envMapIntensity: 1.8 });
  wet.name = 'humanoid-wet';
  hook(body, uniforms, 'tag-humanoid-body-v7');
  hook(wet, uniforms, 'tag-humanoid-wet-v7');
  const surfaces: Record<string, THREE.MeshStandardMaterial> = {};
  const cloud: Record<string, THREE.IUniform<number>> = {};
  for (const [key, def] of Object.entries(surfaceDefs)) {
    // Vertex colours stay on (white on imported pieces) so the infection shader reads the same inputs.
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: def.color,
      map: def.map,
      normalMap: def.normalMap,
      roughness: def.roughness,
      metalness: 0,
      alphaTest: def.alphaTest,
      side: def.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    m.name = `humanoid-surface:${key}`;
    hook(m, uniforms, 'tag-humanoid-surface-v6', (cloud[key] = { value: 0 }));
    surfaces[key] = m;
  }
  return { body, wet, surfaces, cloud, uniforms };
}
