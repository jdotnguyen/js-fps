import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../../../core/rng.ts';
import { at, boxUv, cylinderBetween, pipe, rounded } from '../../geom.ts';
import { piece } from '../../researchBay.ts';
import { lathe, plate } from '../../shapes.ts';
import { boolParam, numParam } from '../../types.ts';
import { brass, cream, finishes, LabFinish, paint } from './workshop.ts';

// The illuminated culture tank of the approved breach art (holding-breath.png): a 2.4 x 1.0 x 1.3 m
// enamelled cabinet with a bolted glass vessel, a luminous fronded specimen, rising bubbles and the
// caustics it throws over the casework and floor. Every glow is the piece's own material, never a
// light slot, so a power cut or alarm tint leaves it shining. The front (+Z) and west (-X) faces
// are dressed for the hide beside it.

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const TX = -0.32;           // tank axis
const TZ = 0;
const YB = 1.442;           // water floor
const YT = 2.235;           // waterline
const RW = 0.421;           // water radius
const RG = 0.425;           // glass radius
const PLANT = 1.47;         // root crown
const PT = 0.022;           // panel thickness
const CX = -0.98;           // sight-glass column
const CZ = 0.14;

const ink = paint(0x1a1b19, 0.5);
const wheel = paint(0x8e1f17, 0.4);
const CYAN = [0.25, 2.0, 2.2];
const FLUID = [0.12, 1.25, 1.3];
const AMBER = [3.2, 1.15, 0.18];
const GREEN = [0.35, 2.1, 0.55];

// Shared by every tank shader; the piece's tick advances it.
const clock = { value: 0 };

const n4 = (v: number) => v.toFixed(4);
const COMMON = /* glsl */ `
#define TANK_C vec2(${n4(TX)}, ${n4(TZ)})
#define TANK_R ${n4(RW)}
#define TANK_YB ${n4(YB)}
#define TANK_YT ${n4(YT)}
vec2 tankHash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
// Light focused by a rippled surface: bright filaments where drifting cells meet.
float tankWeb(vec2 p, float t) {
  p += .16 * vec2(sin(p.y * 2.3 + t * .7), sin(p.x * 2.1 - t * .6));
  vec2 g = floor(p);
  vec2 f = fract(p);
  float d1 = 8.;
  float d2 = 8.;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = tankHash(g + o);
      vec2 r = o + .5 + .38 * sin(t * (.55 + .5 * h.yx) + 6.2831 * h) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  float l = 1. - smoothstep(0., .24, sqrt(d2) - sqrt(d1));
  return l * l * l;
}
float tankCaustic(vec2 p, float t) {
  float a = tankWeb(p, t);
  float b = tankWeb(p * 1.71 + vec2(3.1, 7.7), t * 1.31);
  return (a * (.45 + .8 * b) + .17 * b) * (.58 + .42 * sin(p.x * 2. + cos(p.y + t)));
}
// Distance along a view ray to where it enters the water column.
float tankEntry(vec3 e, vec3 d) {
  vec2 o = e.xz - TANK_C;
  float a = max(dot(d.xz, d.xz), 1e-6);
  float b = dot(o, d.xz);
  float c = dot(o, o) - TANK_R * TANK_R;
  float disc = b * b - a * c;
  float side = disc > 0. ? (-b - sqrt(disc)) / a : 0.;
  float cap = e.y < TANK_YB ? (TANK_YB - e.y) / d.y : e.y > TANK_YT ? (TANK_YT - e.y) / d.y : -1e9;
  return max(max(side, cap), 0.);
}
`;

const LOCAL_VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vEye;
void main() {
  vLocal = position;
  vNormal = normal;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;

const HEAD = /* glsl */ `
uniform float uTime;
uniform float uGlow;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vEye;
${COMMON}`;

// The water seen through the glass: absorption by the true path length, brighter low down
// by the lamp ring and around the plant, with the underside of the surface shimmering.
const WATER_FRAG = /* glsl */ `${HEAD}
void main() {
  vec3 ray = vLocal - vEye;
  float far = length(ray);
  vec3 d = ray / far;
  float near = tankEntry(vEye, d);
  float thick = max(far - near, 0.);
  float h = clamp((vLocal.y - TANK_YB) / (TANK_YT - TANK_YB), 0., 1.);
  vec3 mid = vEye + d * (near + far) * .5;
  vec2 m = mid.xz - TANK_C;
  float core = exp(-dot(m, m) * 16.);
  vec3 col = mix(vec3(.09, .78, .84), vec3(.012, .27, .33), smoothstep(0., 1., h) * .75);
  col += vec3(.22, 1., .88) * core * (.6 - .3 * h);
  col += vec3(.3, 1., .95) * tankCaustic(vec2(vLocal.x - vLocal.z, vLocal.y) * vec2(5.5, 8.), uTime * .7) * .22 * (1. - .5 * h);
  float surface = smoothstep(TANK_YT - .004, TANK_YT - .0005, vLocal.y);
  col += vec3(.5, 1., 1.) * (tankCaustic((vLocal.xz - TANK_C) * 15., uTime * 1.5) * .9 + .25) * surface;
  float a = clamp(1. - exp(-thick * 3.4) + surface * .35, 0., .93);
  gl_FragColor = vec4(col * uGlow * vec3(.18, .26, .29), a);
}`;

// Thin glass: rim fresnel, two reflected ceiling strips and the meniscus line.
const GLASS_FRAG = /* glsl */ `${HEAD}
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vEye - vLocal);
  float fres = pow(1. - abs(dot(n, v)), 3.);
  vec2 nh = normalize(n.xz + vec2(1e-5));
  vec2 vh = normalize(v.xz + vec2(1e-5));
  float s1 = pow(max(dot(nh, normalize(vh + vec2(-.84, -.54))), 0.), 220.);
  float s2 = pow(max(dot(nh, normalize(vh + vec2(.92, -.39))), 0.), 160.);
  float line = exp(-pow((vLocal.y - TANK_YT) * 300., 2.));
  vec3 col = vec3(.75, .95, 1.) * (s1 * .55 + s2 * .35) + vec3(.3, 1., .95) * (fres * .3 + line * .7);
  float a = clamp(.02 + fres * .35 + (s1 + s2) * .3 + line * .45, 0., .8);
  gl_FragColor = vec4(col * mix(.6, 1., min(uGlow, 1.)), a);
}`;

// Caustics thrown on the floor round the cabinet, fading with distance from its sides.
const FLOOR_FRAG = /* glsl */ `${HEAD}
void main() {
  vec2 q = vLocal.xz;
  vec2 dd = abs(q) - vec2(1.2, .5);
  float gap = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.);
  if (gap <= 0.) discard;
  float fall = smoothstep(0., .14, gap) * exp(-gap * 1.45) * exp(-max(length(q - TANK_C) - 1.1, 0.) * .55);
  float c = tankCaustic(q * 2.4, uTime * .85);
  gl_FragColor = vec4(vec3(.05, .62, .7) * (c * .78 + .046) * fall * uGlow, 1.);
}`;

// Fronds sway and their margins ripple; leaves are veined and lit from within, fogged by the
// water between them and the eye. info.x: 0 blade, 1 stem or tendril, 2 rock and fittings.
const KELP_VERT = /* glsl */ `
attribute vec2 info;
uniform float uTime;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vEye;
varying vec2 vUv;
varying vec2 vInfo;
void main() {
  vec3 p = position;
  if (info.x < 1.5) {
    float h = clamp((p.y - ${n4(PLANT)}) / .7, 0., 1.);
    float ph = info.y;
    p.x += sin(uTime * .52 + ph + h * 2.2) * .02 * h * h;
    p.z += cos(uTime * .41 + ph * 1.7 + h * 1.9) * .02 * h * h;
    p += normal * sin(uTime * 1.5 + uv.y * 15. + ph) * .0045 * uv.x * uv.x;
  }
  vLocal = p;
  vNormal = normal;
  vUv = uv;
  vInfo = info;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;

const KELP_FRAG = /* glsl */ `${HEAD}
varying vec2 vUv;
varying vec2 vInfo;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 ray = vLocal - vEye;
  float far = length(ray);
  vec3 d = ray / far;
  vec3 v = -d;
  float facing = abs(dot(n, v));
  float kind = vInfo.x;
  vec3 col;
  if (kind < .5) {
    float u = vUv.x;
    float s = vUv.y;
    float au = abs(u);
    float mid = exp(-u * u * 160.);
    float lat = fract(s * 23. - au * 2.4 + vInfo.y);
    float vein = (1. - smoothstep(0., .1, min(lat, 1. - lat))) * smoothstep(.06, .2, au) * (1. - smoothstep(.8, .97, au));
    float fl = fract(s * 61. - au * 5.2 + vInfo.y * 3.);
    float fine = (1. - smoothstep(0., .12, min(fl, 1. - fl))) * smoothstep(.15, .4, au);
    float edge = smoothstep(.8, 1., au);
    float pulse = .5 + .5 * sin(uTime * 1.1 - s * 6.5 + vInfo.y * 4.);
    float lum = .32 + .8 * mid + .55 * vein + .18 * fine + .7 * edge;
    col = mix(vec3(.05, .34, .33), vec3(.5, 1., .86), clamp(lum * .7, 0., 1.)) * lum;
    col *= (.85 + .2 * pulse) * (1.08 - .2 * s);
    col += vec3(.2, .7, .6) * (1. - facing) * .5;
  } else if (kind < 1.5) {
    col = vec3(.35, 1., .85) * (.9 + .4 * sin(uTime * 1.3 - vUv.y * 9. + vInfo.y)) * (.7 + .5 * (1. - facing));
  } else {
    col = vec3(.01, .06, .065) + vec3(.03, .3, .3) * max(n.y, 0.);
    float speck = step(.985, fract(sin(dot(floor(vLocal * 220.), vec3(12.9, 78.2, 37.7))) * 43758.5));
    col += vec3(.3, 1., .9) * speck * .6;
  }
  vec3 hv = normalize(v + normalize(vec3(.25, 1., .35)));
  col += vec3(.6, 1., .95) * pow(max(dot(n, hv), 0.), 40.) * .35 * step(kind, 1.5);
  float depth = max(far - tankEntry(vEye, d), 0.);
  col = mix(col, vec3(.05, .55, .6), (1. - exp(-depth * 2.)) * .45);
  gl_FragColor = vec4(col * uGlow, 1.);
}`;

// aMotion: speed, phase, size (m), kind (0 rising, 1 clinging to the glass, 2 drifting mote).
const BUBBLE_VERT = /* glsl */ `
attribute vec4 aMotion;
uniform float uTime;
uniform float uViewport;
varying float vKind;
varying float vFade;
void main() {
  vec3 p = position;
  float size = aMotion.z;
  float t = uTime;
  vFade = 1.;
  if (aMotion.w < .5) {
    float H = ${n4(YT - YB - 0.02)};
    float y = mod(aMotion.y * H + t * aMotion.x, H);
    float k = y / H;
    p.y = ${n4(YB + 0.01)} + y;
    p.x += sin(t * 5.1 + aMotion.y * 40.) * .004 * (.3 + k);
    p.z += cos(t * 4.3 + aMotion.y * 31.) * .004 * (.3 + k);
    vFade = smoothstep(0., .06, k) * (1. - smoothstep(.93, 1., k));
    size *= .7 + .6 * k;
  } else if (aMotion.w < 1.5) {
    vFade = .75 + .25 * sin(t * 2.3 + aMotion.y * 17.);
  } else {
    float a = t * aMotion.x + aMotion.y * 6.2831;
    p.x += sin(a) * .03;
    p.z += cos(a * 1.3) * .03;
    p.y += sin(t * .21 + aMotion.y * 9.) * .05;
    vFade = .5 + .5 * sin(t * 1.7 + aMotion.y * 20.);
  }
  vKind = aMotion.w;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(size * projectionMatrix[1][1] * uViewport / max(-mv.z, .05), 1., 48.);
}`;

const BUBBLE_FRAG = /* glsl */ `
uniform float uGlow;
varying float vKind;
varying float vFade;
void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  float r = length(c);
  if (r > 1.) discard;
  vec3 col;
  if (vKind < 1.5) {
    float rim = smoothstep(.55, .9, r) * (1. - smoothstep(.9, 1., r));
    vec2 o = c - vec2(-.35, -.35);
    float spot = exp(-dot(o, o) * 18.);
    col = vec3(.55, 1., .97) * (rim * .9 + spot * 1.6 + .05);
  } else {
    col = vec3(.4, 1., .8) * exp(-r * r * 3.) * 1.4;
  }
  gl_FragColor = vec4(col * vFade * uGlow, 1.);
}`;

// The cabinet's enamel and steel catch moving caustics from the vessel above them.
const SPILL = /* glsl */ `
{
  vec3 tn = normalize(tankNormal);
  vec2 rel = tankLocal.xz - TANK_C;
  float tr = length(rel);
  float reach = 0.;
  vec2 tp = vec2(0.);
  if (tn.y > .6) {
    reach = exp(-max(tr - .47, 0.) * 2.3);
    tp = tankLocal.xz * 3.1;
  } else if (tn.y > -.4) {
    reach = (.3 + .7 * smoothstep(.15, 1.3, tankLocal.y)) * exp(-max(tr - .5, 0.) * .85) * .6;
    tp = (abs(tn.x) > abs(tn.z) ? tankLocal.zy : tankLocal.xy) * vec2(3.1, 2.4);
  }
  if (reach > .01) {
    totalEmissiveRadiance += vec3(.06, .72, .78) * (tankCaustic(tp, tankTime) * .85 + .07) * reach * tankStrength * tankGlow;
  }
}
`;

class TankFinish extends LabFinish {
  tankGlow = { value: 1 };
  readonly tankStrength = { value: 1 };

  override customProgramCacheKey() { return 'ep02-w3-tank'; }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms, renderer: THREE.WebGLRenderer) {
    super.onBeforeCompile(shader, renderer);
    shader.uniforms['tankTime'] = clock;
    shader.uniforms['tankGlow'] = this.tankGlow;
    shader.uniforms['tankStrength'] = this.tankStrength;
    shader.vertexShader = 'varying vec3 tankLocal;\nvarying vec3 tankNormal;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\ntankLocal = transformed;\ntankNormal = objectNormal;');
    shader.fragmentShader = 'uniform float tankTime;\nuniform float tankGlow;\nuniform float tankStrength;\n'
      + 'varying vec3 tankLocal;\nvarying vec3 tankNormal;\n' + COMMON
      + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + SPILL);
  }
}

const KEEP = new Set(['position', 'normal', 'uv']);

// Geometry for one dynamic mesh, in piece space, with optional constant per-part attributes.
class Batch {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, matrix?: THREE.Matrix4, extra: Record<string, readonly number[]> = {}) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    for (const name of Object.keys(flat.attributes)) if (!KEEP.has(name)) flat.deleteAttribute(name);
    flat.clearGroups();
    if (matrix) flat.applyMatrix4(matrix);
    const count = flat.getAttribute('position').count;
    for (const [name, value] of Object.entries(extra)) {
      const data = new Float32Array(count * value.length);
      for (let i = 0; i < count; i++) data.set(value, i * value.length);
      flat.setAttribute(name, new THREE.BufferAttribute(data, value.length));
    }
    this.parts.push(flat);
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts, false)!;
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return merged;
  }
}

function setUv(g: THREE.BufferGeometry, fn: (u: number, v: number) => [number, number]) {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const [a, b] = fn(uv.getX(i), uv.getY(i));
    uv.setXY(i, a, b);
  }
  return g;
}

// Map a geometry's 0..1 UVs onto one cell of the 1024 x 512 label sheet.
function region(g: THREE.BufferGeometry, x0: number, y0: number, w: number, h: number) {
  return setUv(g, (u, v) => [(x0 + u * w) / 1024, 1 - (y0 + (1 - v) * h) / 512]);
}

function dial(ctx: CanvasRenderingContext2D, cx: number, cy: number, unit: string, max: number, red: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#e8e0c8';
  ctx.beginPath();
  ctx.arc(0, 0, 124, 0, 2 * PI);
  ctx.fill();
  const a0 = 0.75 * PI;
  const sweep = 1.5 * PI;
  ctx.strokeStyle = '#b3261e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(0, 0, 97, a0 + sweep * red, a0 + sweep);
  ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = '#1b1c1a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 40; i++) {
    const a = a0 + (sweep * i) / 40;
    const major = i % 10 === 0;
    const r0 = major ? 84 : i % 5 === 0 ? 90 : 95;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
    ctx.stroke();
    if (major) {
      ctx.font = 'bold 20px Arial';
      ctx.fillText(String((max * i) / 40), Math.cos(a) * 66, Math.sin(a) * 66);
    }
  }
  ctx.font = 'bold 22px Arial';
  ctx.fillText(unit, 0, 44);
  ctx.font = '15px monospace';
  ctx.fillText('CT-2', 0, 72);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 121, 0, 2 * PI);
  ctx.stroke();
  ctx.restore();
}

// Two dial faces, the vessel's data plate and the loop caution strip on one sheet.
function labelSheet(): THREE.MeshStandardMaterial | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1d2422';
  ctx.fillRect(0, 0, 1024, 512);
  dial(ctx, 128, 128, 'kPa', 400, 0.82);
  dial(ctx, 384, 128, '°C', 40, 0.7);
  ctx.fillStyle = '#c9c6b8';
  ctx.fillRect(516, 6, 504, 244);
  ctx.strokeStyle = '#2a2b28';
  ctx.lineWidth = 4;
  ctx.strokeRect(532, 22, 472, 212);
  ctx.fillStyle = '#20211f';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 42px Arial';
  ctx.fillText('CULTURE TANK  CT-2', 556, 80);
  ctx.font = '24px monospace';
  ctx.fillText('SEAWATER  14 °C  110 kPa', 556, 124);
  ctx.font = 'bold 27px Arial';
  ctx.fillText('LIVE SPECIMEN — KEEP SEALED', 556, 172);
  ctx.font = '20px monospace';
  ctx.fillText('SERIAL 0714-B   SERVICE: BIO LAB 3', 556, 212);
  for (const [x, y] of [[546, 36], [990, 36], [546, 220], [990, 220]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, 2 * PI);
    ctx.fill();
  }
  ctx.fillStyle = '#d9a520';
  ctx.fillRect(0, 256, 1024, 256);
  ctx.fillStyle = '#151412';
  for (const [x0, x1] of [[0, 176], [848, 1024]] as const) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 256, x1 - x0, 256);
    ctx.clip();
    for (let x = x0 - 256; x < x1; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 512);
      ctx.lineTo(x + 32, 512);
      ctx.lineTo(x + 288, 256);
      ctx.lineTo(x + 256, 256);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 54px Arial';
  ctx.fillText('CHILLED SEAWATER LOOP', 512, 368);
  ctx.font = 'bold 30px Arial';
  ctx.fillText('DO NOT ISOLATE — LIVE CULTURE', 512, 424);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.15 });
}

interface Frond { a: number; reach: number; h: number; w: number; droop: number; twist: number; cup: number }

// Azimuth in degrees (90 faces the front). Broad fronds splay left and right of a tall centre,
// as in the art; the outer ones arch over and droop.
const FRONDS: readonly Frond[] = [
  { a: 180, reach: 0.3, h: 0.5, w: 0.105, droop: 0.2, twist: 0.5, cup: 0.32 },
  { a: 2, reach: 0.29, h: 0.54, w: 0.105, droop: 0.17, twist: -0.45, cup: 0.3 },
  { a: 98, reach: 0.15, h: 0.67, w: 0.09, droop: 0.04, twist: 0.3, cup: 0.36 },
  { a: 268, reach: 0.17, h: 0.68, w: 0.095, droop: 0.05, twist: -0.35, cup: 0.34 },
  { a: 142, reach: 0.27, h: 0.4, w: 0.095, droop: 0.15, twist: 0.6, cup: 0.3 },
  { a: 38, reach: 0.27, h: 0.43, w: 0.09, droop: 0.13, twist: -0.6, cup: 0.3 },
  { a: 218, reach: 0.25, h: 0.6, w: 0.088, droop: 0.12, twist: 0.4, cup: 0.32 },
  { a: 322, reach: 0.25, h: 0.61, w: 0.088, droop: 0.12, twist: -0.4, cup: 0.32 },
  { a: 122, reach: 0.2, h: 0.6, w: 0.082, droop: 0.08, twist: 0.25, cup: 0.35 },
  { a: 62, reach: 0.22, h: 0.3, w: 0.078, droop: 0.12, twist: -0.3, cup: 0.3 },
  { a: 250, reach: 0.21, h: 0.31, w: 0.078, droop: 0.12, twist: 0.3, cup: 0.3 },
  { a: 168, reach: 0.12, h: 0.64, w: 0.08, droop: 0.03, twist: -0.2, cup: 0.36 },
];

const TENDRILS = [
  { a: 196, reach: 0.3, h: 0.16, coil: 1 },
  { a: 24, reach: 0.27, h: 0.22, coil: -1 },
  { a: 150, reach: 0.22, h: 0.34, coil: 1 },
  { a: 300, reach: 0.26, h: 0.26, coil: -1 },
  { a: 78, reach: 0.2, h: 0.45, coil: 1 },
];

// Narrow stalk, then a lanceolate blade to a fine tip.
function bladeWidth(s: number) {
  const s0 = 0.12;
  if (s < s0) return 0.05;
  const q = (s - s0) / (1 - s0);
  return 0.05 + 0.95 * Math.pow(Math.max(Math.sin(PI * Math.pow(q, 0.8)), 0), 0.85);
}

function frond(batch: Batch, f: Frond, phase: number) {
  const a = (f.a * PI) / 180;
  const dir = V(Math.cos(a), 0, Math.sin(a));
  const up = V(0, 1, 0);
  const base = V(TX, PLANT, TZ);
  const curve = new THREE.CubicBezierCurve3(
    base.clone().addScaledVector(dir, 0.02),
    base.clone().addScaledVector(dir, f.reach * 0.12).addScaledVector(up, f.h * 0.55),
    base.clone().addScaledVector(dir, f.reach * 0.8).addScaledVector(up, f.h),
    base.clone().addScaledVector(dir, f.reach).addScaledVector(up, f.h * (1 - f.droop)),
  );
  const side = V(-dir.z, 0, dir.x);
  const along = 30;
  const across = 12;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const S = new THREE.Vector3();
  const N = new THREE.Vector3();
  for (let j = 0; j <= along; j++) {
    const s = j / along;
    curve.getPoint(s, P);
    curve.getTangent(Math.min(Math.max(s, 0.001), 0.999), T);
    S.copy(side).applyAxisAngle(T, f.twist * s);
    S.addScaledVector(T, -S.dot(T)).normalize();
    N.crossVectors(S, T).normalize();
    const w = f.w * bladeWidth(s);
    for (let k = 0; k <= across; k++) {
      const u = -1 + (2 * k) / across;
      const au = Math.abs(u);
      // Crinkled margins: two wavelengths, strongest at the edge of the widest part.
      const ruffle = 0.017 * (w / f.w) * au ** 3
        * (Math.sin(s * 37 + Math.sign(u) * 1.9 + phase * 2.3) + 0.45 * Math.sin(s * 83 + u * 5 + phase));
      const lift = f.cup * u * u * w + ruffle;
      pos.push(P.x + S.x * u * w + N.x * lift, P.y + S.y * u * w + N.y * lift, P.z + S.z * u * w + N.z * lift);
      uv.push(u, s);
    }
  }
  for (let j = 0; j < along; j++) {
    for (let k = 0; k < across; k++) {
      const i = j * (across + 1) + k;
      index.push(i, i + across + 1, i + 1, i + 1, i + across + 1, i + across + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  batch.add(g, undefined, { info: [0, phase] });
  const stalk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.04, 0.08, 0.12, 0.16].map(s => curve.getPoint(s))), 8, 0.0065, 6);
  batch.add(setUv(stalk, u => [0, u * 0.16]), undefined, { info: [1, phase] });
}

function tendril(batch: Batch, deg: number, reach: number, h: number, coil: number, phase: number) {
  const a = (deg * PI) / 180;
  const dir = V(Math.cos(a), 0, Math.sin(a));
  const side = V(-dir.z, 0, dir.x);
  const points: THREE.Vector3[] = [];
  for (let j = 0; j <= 28; j++) {
    const s = j / 28;
    let r = reach * (1 - (1 - s) ** 2) * 0.82;
    let y = h * Math.sin((Math.min(s * 1.25, 1) * PI) / 2);
    if (s > 0.6) {
      const q = (s - 0.6) / 0.4;
      const turn = q * 2.3 * PI;
      const rad = 0.045 * (1 - 0.55 * q);
      r += rad * Math.sin(turn) * coil;
      y += rad * (1 - Math.cos(turn));
    }
    points.push(V(TX, PLANT - 0.01, TZ).addScaledVector(dir, r).addScaledVector(side, 0.012 * Math.sin(s * 9 + phase)).setY(PLANT - 0.01 + y));
  }
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, 0.0032, 5);
  batch.add(setUv(tube, u => [0, u]), undefined, { info: [1, phase] });
}

function bubbles(glow: { value: number }) {
  const rng = new Rng('synthesis-culture-tank-bubbles');
  const pos: number[] = [];
  const motion: number[] = [];
  const push = (x: number, y: number, z: number, speed: number, phase: number, size: number, kind: number) => {
    pos.push(x, y, z);
    motion.push(speed, phase, size, kind);
  };
  // Nine streams from the sparge ring, three slower ones from the root crown.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI + 0.3;
    const x = TX + Math.cos(a) * 0.28;
    const z = TZ + Math.sin(a) * 0.28;
    const speed = rng.range(0.16, 0.24);
    for (let j = 0; j < 14; j++) {
      push(x + rng.range(-0.004, 0.004), 0, z + rng.range(-0.004, 0.004), speed * rng.range(0.92, 1.08), j / 14 + rng.range(0, 0.03), rng.range(0.004, 0.009), 0);
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1;
    for (let j = 0; j < 10; j++) {
      push(TX + Math.cos(a) * 0.035, 0, TZ + Math.sin(a) * 0.035, rng.range(0.08, 0.12), j / 10 + rng.range(0, 0.05), rng.range(0.003, 0.006), 0);
    }
  }
  for (let i = 0; i < 50; i++) {
    const r = Math.sqrt(rng.next()) * 0.36;
    const a = rng.next() * 2 * PI;
    push(TX + Math.cos(a) * r, 0, TZ + Math.sin(a) * r, rng.range(0.08, 0.2), rng.next(), rng.range(0.002, 0.005), 0);
  }
  for (let i = 0; i < 70; i++) {
    const a = rng.next() * 2 * PI;
    const r = RW - 0.003;
    push(TX + Math.cos(a) * r, rng.range(YB + 0.03, YT - 0.03), TZ + Math.sin(a) * r, 0, rng.next(), rng.range(0.003, 0.007), 1);
  }
  for (let i = 0; i < 90; i++) {
    const r = Math.sqrt(rng.next()) * 0.34;
    const a = rng.next() * 2 * PI;
    push(TX + Math.cos(a) * r, rng.range(YB + 0.08, YT - 0.08), TZ + Math.sin(a) * r, rng.range(0.2, 0.5), rng.next(), rng.range(0.0025, 0.004), 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('aMotion', new THREE.Float32BufferAttribute(motion, 4));
  geometry.boundingSphere = new THREE.Sphere(V(TX, (YB + YT) / 2, TZ), 0.6);
  const viewport = { value: 540 };
  const material = new THREE.ShaderMaterial({
    name: 'culture_tank_bubbles',
    uniforms: { uTime: clock, uGlow: glow, uViewport: viewport },
    vertexShader: BUBBLE_VERT, fragmentShader: BUBBLE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'culture_tank:bubbles';
  points.renderOrder = 2;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget();
    viewport.value = 0.5 * (target ? target.height : renderer.getDrawingBufferSize(size).y);
  };
  return points;
}

// Face frames: local x runs left to right as seen from outside, local z points out of the core.
const FRONT = at(0, 0, 0.44);
const BACK = at(0, 0, -0.44, 0, PI);
const WEST = at(-1.15, 0, 0, 0, -PI / 2);
const EAST = at(1.15, 0, 0, 0, PI / 2);
const TOP = new THREE.Matrix4();
const on = (face: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  face.clone().multiply(at(x, y, z, rx, ry, rz));

export const cultureTank = piece('synthesis_culture_tank', (pb, m, p) => {
  const { nickel } = finishes(m);
  const glow = { value: Math.max(0, numParam(p, 'glow', 1)) };
  const initial = glow.value;
  const riser = boolParam(p, 'riser', true);
  const labels = labelSheet();

  const enamelMat = new TankFinish().copy(m.cleanWall);
  enamelMat.color.set(0x3d4c46);
  enamelMat.roughness = 0.45;
  enamelMat.metalness = 0.22;
  enamelMat.tankGlow = glow;
  enamelMat.tankStrength.value = 0.26;
  const steelMat = new TankFinish().copy(m.steelBrushed);
  steelMat.metalness = 0.45;
  steelMat.roughness = 0.3;
  steelMat.color.multiplyScalar(1.6);
  steelMat.tankGlow = glow;
  steelMat.tankStrength.value = 0.44;

  const enamel = new Batch();
  const steel = new Batch();
  const organic = new Batch();
  const lamps = new Batch();

  const bolt = (face: THREE.Matrix4, x: number, y: number, z: number) =>
    pb.add(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6), m.steelBrushed, on(face, x, y, z + 0.003, PI / 2));

  function panel(face: THREE.Matrix4, x0: number, x1: number, y0: number, y1: number, raised = false) {
    const w = x1 - x0;
    const h = y1 - y0;
    const x = (x0 + x1) / 2;
    const y = (y0 + y1) / 2;
    enamel.add(rounded(w, h, PT, 0.008, 1), on(face, x, y, PT / 2));
    if (raised) enamel.add(rounded(w - 0.07, h - 0.07, 0.012, 0.005, 1), on(face, x, y, PT + 0.001));
  }

  // A recessed pull: polished frame, dark well and a grab lip.
  function pull(face: THREE.Matrix4, x: number, y: number, w: number, z: number) {
    pb.add(boxUv(w, 0.05, 0.012), nickel, on(face, x, y, z + 0.006));
    pb.add(boxUv(w - 0.022, 0.032, 0.004), m.steelDark, on(face, x, y + 0.003, z + 0.0125));
    pb.add(boxUv(w - 0.03, 0.011, 0.014), nickel, on(face, x, y - 0.011, z + 0.014));
  }

  function louvre(face: THREE.Matrix4, cx: number, cy: number, w: number, h: number, n: number, z: number) {
    pb.add(rounded(w, h, 0.014, 0.008, 1), m.steelDark, on(face, cx, cy, z + 0.007));
    pb.add(boxUv(w - 0.03, h - 0.03, 0.002), m.black, on(face, cx, cy, z + 0.0145));
    const pitch = (h - 0.04) / n;
    for (let i = 0; i < n; i++) {
      pb.add(boxUv(w - 0.034, pitch * 0.95, 0.003), m.steel, on(face, cx, cy - (h - 0.04) / 2 + pitch * (i + 0.5), z + 0.017, -0.6));
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) bolt(face, cx + sx * (w / 2 - 0.012), cy + sy * (h / 2 - 0.012), z + 0.014);
  }

  // Bezel, printed dial, needle at `value` of full scale, brass boss and cover glass.
  function gauge(face: THREE.Matrix4, x: number, y: number, z: number, r: number, dialIndex: number, value: number) {
    const k = r / 0.072;
    pb.add(lathe([[0.058 * k, 0], [0.07 * k, 0], [0.072 * k, 0.006], [0.072 * k, 0.026], [0.068 * k, 0.031],
      [0.061 * k, 0.031], [0.059 * k, 0.026], [0.059 * k, 0.012], [0, 0.012]], 32), nickel, on(face, x, y, z, PI / 2));
    if (labels) pb.add(region(new THREE.CircleGeometry(0.059 * k, 40), dialIndex * 256, 0, 256, 256), labels, on(face, x, y, z + 0.0125));
    const needle = new THREE.BoxGeometry(0.0032, 0.056 * k, 0.0015).translate(0, 0.018 * k, 0);
    pb.add(needle, ink, on(face, x, y, z + 0.015, 0, 0, -(0.75 * PI + 1.5 * PI * value) - PI / 2));
    pb.add(new THREE.CylinderGeometry(0.0065 * k, 0.0065 * k, 0.004, 12), brass, on(face, x, y, z + 0.0165, PI / 2));
    pb.add(new THREE.CylinderGeometry(0.06 * k, 0.06 * k, 0.0015, 32), m.glass, on(face, x, y, z + 0.027, PI / 2));
  }

  function switches(face: THREE.Matrix4, cx: number, cy: number, z: number) {
    pb.add(plate(0.42, 0.12, 0.008, 0.012, 0.002), nickel, on(face, cx, cy, z + 0.004));
    const raised = [true, true, false, true, false];
    for (let i = 0; i < 5; i++) {
      const x = cx + (i - 2) * 0.075;
      const y = cy + 0.008;
      pb.add(new THREE.CylinderGeometry(0.011, 0.013, 0.012, 12), m.steelDark, on(face, x, y, z + 0.014, PI / 2));
      const tip = V(x, y + (raised[i] ? 0.02 : -0.02), z + 0.03);
      pb.add(cylinderBetween(V(x, y, z + 0.016), tip, 0.0035, 8), nickel, face);
      pb.add(new THREE.SphereGeometry(0.0055, 10, 8), m.rubber, on(face, tip.x, tip.y, tip.z));
      pb.add(boxUv(0.052, 0.014, 0.002), cream, on(face, x, cy - 0.038, z + 0.009));
    }
    // The pilot lamp over the first switch.
    pb.add(new THREE.TorusGeometry(0.013, 0.0035, 6, 18), nickel, on(face, cx - 0.15, cy + 0.115, z + 0.003));
    lamps.add(new THREE.SphereGeometry(0.0105, 14, 8, 0, 2 * PI, 0, PI / 2), on(face, cx - 0.15, cy + 0.115, z + 0.001, PI / 2), { color: AMBER });
  }

  function handwheel(x: number, y: number, z: number, r: number) {
    pb.add(new THREE.TorusGeometry(r, r * 0.13, 6, 22), wheel, at(x, y, z, PI / 2));
    for (let i = 0; i < 3; i++) {
      pb.add(boxUv(r * 2, r * 0.12, r * 0.12), wheel, at(x, y, z, 0, (i * PI) / 3));
    }
    pb.add(new THREE.CylinderGeometry(r * 0.25, r * 0.25, r * 0.3, 10), m.steelDark, at(x, y, z));
  }

  // ---- Cabinet: steel core and toe kick, enamel posts and panels, a steel worktop.
  pb.add(boxUv(2.3, 1.155, 0.88), m.steelDark, at(0, 0.6675, 0));
  pb.add(boxUv(2.26, 0.1, 0.84), m.rubber, at(0, 0.05, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    enamel.add(rounded(0.05, 1.233, 0.06, 0.012, 2), at(sx * 1.175, 0.6285, sz * 0.47));
    pb.add(boxUv(0.05, 0.012, 0.06), m.rubber, at(sx * 1.175, 0.006, sz * 0.47));
  }
  steel.add(plate(2.38, 0.98, 0.055, 0.03, 0.01), at(0, 1.2725, 0, PI / 2));

  // Front: tall door, instrument column, drawers (the art's arrangement).
  const ZR = PT + 0.007;
  panel(FRONT, -1.142, -0.262, 0.1, 1.225, true);
  panel(FRONT, -0.254, 0.334, 0.62, 1.225);
  panel(FRONT, -0.254, 0.334, 0.1, 0.612);
  panel(FRONT, 0.342, 0.738, 1.012, 1.225);
  panel(FRONT, 0.746, 1.142, 1.012, 1.225);
  panel(FRONT, 0.342, 1.142, 0.704, 1.004);
  panel(FRONT, 0.342, 1.142, 0.1, 0.696, true);
  pull(FRONT, -0.975, 1.12, 0.16, ZR);
  pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 14), nickel, on(FRONT, -0.975, 1.045, ZR + 0.005, PI / 2));
  pb.add(boxUv(0.003, 0.012, 0.002), m.black, on(FRONT, -0.975, 1.045, ZR + 0.0105));
  pull(FRONT, 0.54, 1.16, 0.16, PT);
  pull(FRONT, 0.944, 1.16, 0.16, PT);
  pull(FRONT, 0.742, 0.9, 0.22, PT);
  pull(FRONT, 0.742, 0.6, 0.22, ZR);
  gauge(FRONT, -0.08, 1.105, PT, 0.07, 0, 0.62);
  gauge(FRONT, 0.15, 1.105, PT, 0.07, 1, 0.38);
  switches(FRONT, 0.04, 0.84, PT);
  louvre(FRONT, 0.04, 0.355, 0.46, 0.4, 12, PT);
  for (const x of [-0.232, 0.312]) for (const y of [0.64, 1.205]) bolt(FRONT, x, y, PT);

  // West end, beside the hide: bolted access panel, data plate, status lamps, intake.
  panel(WEST, -0.432, 0.432, 0.1, 1.225, true);
  for (const x of [-0.414, 0.414]) for (const y of [0.118, 0.66, 1.207]) bolt(WEST, x, y, PT);
  pb.add(plate(0.272, 0.142, 0.003, 0.008, 0.001), nickel, on(WEST, 0, 0.96, ZR + 0.0015));
  if (labels) pb.add(region(new THREE.PlaneGeometry(0.26, 0.13), 512, 0, 512, 256), labels, on(WEST, 0, 0.96, ZR + 0.0035));
  pull(WEST, 0, 1.13, 0.2, ZR);
  for (const [x, color] of [[0.29, GREEN], [0.33, CYAN]] as const) {
    pb.add(new THREE.TorusGeometry(0.009, 0.0025, 6, 14), nickel, on(WEST, x, 1.13, ZR + 0.002));
    lamps.add(new THREE.SphereGeometry(0.0065, 10, 6, 0, 2 * PI, 0, PI / 2), on(WEST, x, 1.13, ZR, PI / 2), { color });
  }
  louvre(WEST, 0, 0.27, 0.34, 0.17, 5, ZR);

  // Back, on Neil's aisle, and the east end.
  for (const [x0, x1] of [[-1.142, -0.392], [-0.384, 0.384], [0.392, 1.142]] as const) {
    panel(BACK, x0, x1, 0.1, 1.225, true);
    pull(BACK, (x0 + x1) / 2, 1.13, 0.2, ZR);
  }
  pb.add(plate(0.372, 0.102, 0.003, 0.008, 0.001), nickel, on(BACK, 0, 0.92, ZR + 0.0015));
  if (labels) pb.add(region(new THREE.PlaneGeometry(0.36, 0.09), 0, 256, 1024, 256), labels, on(BACK, 0, 0.92, ZR + 0.0035));
  panel(EAST, -0.432, 0.432, 0.1, 1.225, true);
  pull(EAST, 0, 1.13, 0.2, ZR);
  louvre(EAST, 0, 0.27, 0.34, 0.17, 5, ZR);
  for (const x of [-0.414, 0.414]) for (const y of [0.118, 1.207]) bolt(EAST, x, y, PT);

  // ---- Vessel: stepped base flange, glass, bolted lid and turret.
  steel.add(lathe([[0, 1.3], [0.48, 1.3], [0.48, 1.355], [0.452, 1.36], [0.452, 1.4], [0.44, 1.405], [0.44, 1.452],
    [0.426, 1.452], [0.426, 1.44], [0, 1.44]], 48), at(TX, 0, TZ));
  steel.add(lathe([[0, 2.272], [0.425, 2.272], [0.425, 2.262], [0.446, 2.262], [0.446, 2.3], [0.476, 2.305],
    [0.476, 2.352], [0.432, 2.355], [0.432, 2.392], [0.405, 2.41], [0.34, 2.468], [0.25, 2.512], [0.205, 2.518],
    [0.205, 2.552], [0.13, 2.556], [0.13, 2.66], [0.09, 2.664], [0, 2.664]], 48), at(TX, 0, TZ));
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * 2 * PI;
    pb.add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.012, 6), m.steelBrushed, at(TX + Math.cos(a) * 0.466, 1.366, TZ + Math.sin(a) * 0.466));
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 2 * PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    pb.add(new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 6), m.steelBrushed, at(TX + c * 0.454, 2.359, TZ + s * 0.454));
    pb.add(cylinderBetween(V(TX + c * 0.474, 2.328, TZ + s * 0.474), V(TX + c * 0.486, 2.328, TZ + s * 0.486), 0.011, 6), m.steelBrushed);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 2 * PI;
    pb.add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 6), m.steelBrushed, at(TX + Math.cos(a) * 0.168, 2.562, TZ + Math.sin(a) * 0.168));
  }
  // Lid ports and a brass relief valve.
  for (const [deg, tall] of [[30, false], [110, true], [240, false]] as const) {
    const a = (deg * PI) / 180;
    const x = TX + Math.cos(a) * 0.3;
    const z = TZ + Math.sin(a) * 0.3;
    pb.add(new THREE.CylinderGeometry(0.022, 0.024, 0.05, 12), nickel, at(x, 2.505, z));
    pb.add(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 6), m.steelBrushed, at(x, 2.532, z));
    if (tall) {
      pb.add(lathe([[0, 0], [0.018, 0], [0.018, 0.05], [0.026, 0.058], [0.026, 0.07], [0.008, 0.08], [0, 0.08]], 14), brass, at(x, 2.538, z));
    } else pb.add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10), brass, at(x, 2.548, z));
  }
  const top = riser ? 3.6 : 2.86;
  pb.add(cylinderBetween(V(TX, 2.66, TZ), V(TX, top, TZ), 0.07, 20), nickel);
  for (const y of riser ? [2.95, 3.4] : [2.8]) pb.add(new THREE.CylinderGeometry(0.092, 0.092, 0.035, 20), nickel, at(TX, y, TZ));
  if (riser) pb.add(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 24), m.steelDark, at(TX, 3.594, TZ));
  else pb.add(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20), m.steelDark, at(TX, top, TZ));
  // A thin vent line off the lid with its own small wheel.
  const vx = TX + 0.17;
  const vz = TZ - 0.21;
  pb.add(cylinderBetween(V(vx, 2.48, vz), V(vx, riser ? 3.6 : 2.84, vz), 0.016, 10), nickel);
  pb.add(new THREE.SphereGeometry(0.024, 12, 8), nickel, at(vx, 2.75, vz));
  handwheel(vx, 2.79, vz, 0.03);

  // ---- Sight-glass column with its gooseneck to the lid and line to the ceiling.
  pb.add(rounded(0.13, 0.04, 0.13, 0.008, 1), nickel, at(CX, 1.32, CZ));
  pb.add(cylinderBetween(V(CX, 1.34, CZ), V(CX, 1.4, CZ), 0.034, 16), nickel);
  const cap = lathe([[0, 0], [0.068, 0], [0.068, 0.024], [0.06, 0.03], [0.058, 0.03], [0, 0.03]], 24);
  pb.add(cap, nickel, at(CX, 1.4, CZ));
  pb.add(cap.clone(), nickel, at(CX, 1.84, CZ, PI));
  pb.add(new THREE.CylinderGeometry(0.056, 0.056, 0.37, 24, 1, true), m.glass, at(CX, 1.615, CZ));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * PI + PI / 6;
    const x = CX + Math.cos(a) * 0.066;
    const z = CZ + Math.sin(a) * 0.066;
    pb.add(cylinderBetween(V(x, 1.4, z), V(x, 1.845, z), 0.005, 8), m.steelBrushed);
    pb.add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6), m.steelBrushed, at(x, 1.85, z));
  }
  pb.add(cylinderBetween(V(CX, 1.84, CZ), V(CX, 1.944, CZ), 0.02, 12), nickel);
  const small = lathe([[0, 0], [0.046, 0], [0.046, 0.016], [0, 0.016]], 20);
  pb.add(small, nickel, at(CX, 1.944, CZ));
  pb.add(small.clone(), nickel, at(CX, 2.136, CZ, PI));
  pb.add(new THREE.CylinderGeometry(0.038, 0.038, 0.16, 20, 1, true), m.glass, at(CX, 2.04, CZ));
  lamps.add(new THREE.CylinderGeometry(0.047, 0.047, 0.31, 20), at(CX, 1.587, CZ), { color: FLUID });
  lamps.add(new THREE.CylinderGeometry(0.031, 0.031, 0.09, 16), at(CX, 2.01, CZ), { color: FLUID });
  pb.add(cylinderBetween(V(CX, 2.136, CZ), V(CX, riser ? 3.6 : 2.5, CZ), 0.018, 10), nickel);
  if (riser) for (const y of [3.0, 3.585]) pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), m.steelDark, at(CX, y, CZ));
  else pb.add(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10), brass, at(CX, 2.51, CZ));
  pb.add(boxUv(0.05, 0.05, 0.05), nickel, at(CX, 2.42, CZ));
  pb.add(pipe([V(CX, 2.42, CZ), V(CX + 0.1, 2.47, CZ - 0.02), V(CX + 0.26, 2.52, CZ - 0.05), V(TX - 0.3, 2.5, TZ + 0.02)], 0.015, 1, 10), nickel);
  pb.add(cylinderBetween(V(TX - 0.31, 2.5, TZ + 0.02), V(TX - 0.27, 2.49, TZ + 0.02), 0.026, 12), m.steelBrushed);
  // Return line from the column foot to the base flange, through a hand valve.
  pb.add(cylinderBetween(V(CX + 0.05, 1.335, CZ), V(TX - 0.47, 1.335, TZ + 0.08), 0.015, 10), nickel);
  pb.add(new THREE.SphereGeometry(0.026, 12, 8), nickel, at(-0.86, 1.335, 0.11));
  pb.add(cylinderBetween(V(-0.86, 1.335, 0.11), V(-0.86, 1.39, 0.11), 0.006, 8), m.steelBrushed);
  handwheel(-0.86, 1.39, 0.11, 0.032);

  // Feed line east along the top into a gland, with a valve and a small gauge.
  const fz = 0.12;
  pb.add(cylinderBetween(V(TX + 0.47, 1.335, fz), V(0.645, 1.335, fz), 0.016, 12), nickel);
  pb.add(new THREE.SphereGeometry(0.018, 12, 8), nickel, at(0.645, 1.335, fz));
  pb.add(cylinderBetween(V(0.645, 1.3, fz), V(0.645, 1.335, fz), 0.016, 12), nickel);
  pb.add(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 16), m.steelBrushed, at(0.645, 1.306, fz));
  pb.add(cylinderBetween(V(0.325, 1.335, fz), V(0.395, 1.335, fz), 0.03, 14), nickel);
  pb.add(cylinderBetween(V(0.36, 1.335, fz), V(0.36, 1.43, fz), 0.012, 10), m.steelBrushed);
  handwheel(0.36, 1.44, fz, 0.045);
  pb.add(cylinderBetween(V(0.52, 1.335, fz), V(0.52, 1.47, fz), 0.006, 8), nickel);
  gauge(TOP, 0.52, 1.51, fz - 0.004, 0.045, 0, 0.55);
  for (const x of [0.25, 0.55]) pb.add(boxUv(0.03, 0.04, 0.05), m.steelDark, at(x, 1.32, fz));

  // ---- Inside: sparge ring, lamp ring, stones and the plant.
  lamps.add(new THREE.TorusGeometry(0.405, 0.006, 6, 64), at(TX, 1.449, TZ, PI / 2), { color: CYAN });
  organic.add(new THREE.TorusGeometry(0.28, 0.008, 6, 48), at(TX, 1.455, TZ, PI / 2), { info: [2, 0] });
  const rng = new Rng('synthesis-culture-tank');
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const d = rng.range(0.03, 0.13);
    const r = rng.range(0.028, 0.06);
    const stone = new THREE.IcosahedronGeometry(r, 1).scale(1, rng.range(0.5, 0.75), 1);
    organic.add(stone, at(TX + Math.cos(a) * d, YB + r * 0.3, TZ + Math.sin(a) * d, rng.range(0, 0.4), rng.range(0, PI)), { info: [2, 0] });
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    organic.add(new THREE.SphereGeometry(rng.range(0.018, 0.03), 10, 8), at(TX + Math.cos(a) * 0.02, PLANT - 0.012, TZ + Math.sin(a) * 0.02), { info: [1, i] });
  }
  FRONDS.forEach((f, i) => frond(organic, f, i * 1.7));
  TENDRILS.forEach((t, i) => tendril(organic, t.a, t.reach, t.h, t.coil, i * 2.1));

  // ---- Dynamic meshes.
  const mesh = (g: THREE.BufferGeometry, material: THREE.Material, name: string, order = 0, shadow = false) => {
    const object = new THREE.Mesh(g, material);
    object.name = `culture_tank:${name}`;
    object.renderOrder = order;
    if (!shadow) object.userData['noShadow'] = true;
    return pb.dynamic(object);
  };
  const shader = (name: string, vertexShader: string, fragmentShader: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
    new THREE.ShaderMaterial({ name: `culture_tank_${name}`, uniforms: { uTime: clock, uGlow: glow }, vertexShader, fragmentShader, ...extra });

  mesh(enamel.build(), enamelMat, 'enamel', 0, true);
  mesh(steel.build(), steelMat, 'steel', 0, true);
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  lampMat.color.setScalar(glow.value);
  mesh(lamps.build(), lampMat, 'lamps');
  mesh(organic.build(), shader('kelp', KELP_VERT, KELP_FRAG, { side: THREE.DoubleSide }), 'kelp');
  mesh(new THREE.CylinderGeometry(RW, RW, YT - YB, 48, 1, false).translate(TX, (YB + YT) / 2, TZ),
    shader('water', LOCAL_VERT, WATER_FRAG, { side: THREE.BackSide, transparent: true, depthWrite: false }), 'water', 1);
  pb.dynamic(bubbles(glow));
  mesh(glassTube(RG, 1.445, 2.268),
    shader('glass', LOCAL_VERT, GLASS_FRAG, { transparent: true, depthWrite: false }), 'glass', 3);
  mesh(new THREE.PlaneGeometry(6, 4.6).rotateX(-PI / 2).translate(0, 0.004, 0),
    shader('floor', LOCAL_VERT, FLOOR_FRAG, {
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), 'floor_caustics');

  // ---- Colliders: cabinet, vessel, column.
  pb.solidC(0, 0.65, 0, 2.4, 1.3, 1, 'metal');
  pb.solidC(TX, 1.86, TZ, 0.96, 1.12, 0.96, 'metal');
  pb.solidC(CX, 1.75, CZ, 0.15, 0.9, 0.15, 'metal');
  pb.soundLoop({ sound: 'cultureBubble', pos: [TX, YB, TZ], gain: 0.105, maxDist: 5, reverb: 0.18 });

  // ---- Glow level: `culture_tank:glow` with a number or { level, seconds }; a reset restores it.
  let target = glow.value;
  let rate = Infinity;
  pb.on('culture_tank:glow', (payload) => {
    const raw: { level?: unknown; seconds?: unknown } | null = typeof payload === 'number'
      ? { level: payload }
      : typeof payload === 'object' ? payload as { level?: unknown; seconds?: unknown } | null : null;
    if (!raw || typeof raw.level !== 'number' || !Number.isFinite(raw.level)) return;
    target = Math.max(0, raw.level);
    const seconds = typeof raw.seconds === 'number' ? raw.seconds : 0;
    rate = seconds > 0 ? Math.abs(target - glow.value) / seconds : Infinity;
  });
  pb.on('level:reset', () => {
    target = glow.value = initial;
    rate = Infinity;
    lampMat.color.setScalar(initial);
  });
  pb.tick((t, dt) => {
    clock.value = t;
    if (glow.value === target) return;
    const step = rate * dt;
    if (!Number.isFinite(step) || Math.abs(target - glow.value) <= step) glow.value = target;
    else glow.value += Math.sign(target - glow.value) * step;
    lampMat.color.setScalar(glow.value);
  });
});

function glassTube(r: number, y0: number, y1: number) {
  return new THREE.CylinderGeometry(r, r, y1 - y0, 64, 1, true).translate(TX, (y0 + y1) / 2, TZ);
}
