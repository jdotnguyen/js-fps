import * as THREE from 'three';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * Fire and soot (level-kit spec "A fire prop", openspec ep02-wing-breach D7, ep02-lobby-fire-redo D6-D8): the research
 * wing's lobby fires, seen through the fire door's wire glass and the service corridor's glass. Everything moves in the shader
 * from one time uniform, so a fire costs no per-frame work beyond setting it, and nothing while its room is not drawn
 * (room ticks only run for drawn rooms).
 */

declare module '../../core/events.ts' {
  interface EventMap {
    /** Light the fire prop whose `id` param is `id` (ep02-lobby-fire-redo D8): dark for `delay` s, then grows over `grow` s. */
    'fire:ignite': { id: string; delay?: number; grow?: number };
  }
}

/** A small seeded generator, so a prop looks the same on every machine and needs no level RNG. */
function seeded(seed: string): () => number {
  let s = Math.abs(seed.split('').reduce((h, c) => ((h * 31) ^ c.charCodeAt(0)) | 0, 7)) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const pixelRatio = (): number => (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);

/** How many flame tongues a fire of this footprint has (D6: 4-7, more for a bigger fire). */
export function tongueCount(width: number, depth: number): number {
  return Math.max(4, Math.min(7, Math.round(4 + (width * depth - 0.5) * 2.5)));
}

/** The flicker the flames and their fog light share (one time base). 0.62..1. */
export function fireFlicker(t: number, phase = 0): number {
  return 0.81 + 0.1 * Math.sin(t * 8.7 + phase) + 0.06 * Math.sin(t * 21.3 + phase * 2.1) + 0.03 * Math.sin(t * 43.1 + phase * 0.7);
}

/**
 * Flame tongues (D6): each is one quad that turns about the vertical axis to face the camera (a cylindrical billboard,
 * leaned a little toward a camera looking down), so no card is ever seen edge-on.
 */
const TONGUE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uGrow;
  attribute vec2 aCorner; // x: -0.5..0.5 across, y: 0..1 up
  attribute vec2 aSize;   // width, height (m)
  attribute vec2 aSeed;   // x: phase, y: speed
  varying vec2 vUv;
  varying vec2 vSeed;

  void main() {
    vec4 root = modelMatrix * vec4(position, 1.0);
    // Camera right is horizontal for an unrolled camera; up leans toward the camera's up so looking down still shows the tongue.
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-5, 0.0, 0.0));
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), camUp, 0.35));
    float lick = 0.86 + 0.14 * sin(uTime * aSeed.y * 5.3 + aSeed.x * 6.283);
    float h = aSize.y * lick * uGrow;
    float w = aSize.x * mix(0.45, 1.0, uGrow);
    vec3 p = root.xyz + right * aCorner.x * w + up * aCorner.y * h;
    // The tip sways.
    float sway = sin(uTime * 2.3 * aSeed.y + aSeed.x * 11.0) * 0.07 + sin(uTime * 4.1 + aSeed.x * 5.0) * 0.035;
    p += right * sway * aCorner.y * aCorner.y * w;
    vUv = vec2(aCorner.x, aCorner.y);
    vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;

const TONGUE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec2 vSeed;

  float hash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm2(vec2 p) {
    float v = 0.5 * noise2(p);
    p = p * 2.03 + vec2(7.1, 3.7);
    v += 0.28 * noise2(p);
    p = p * 2.11 + vec2(1.3, 9.2);
    v += 0.14 * noise2(p);
    return v / 0.92;
  }

  // White-yellow, orange, deep red, then nothing.
  vec3 ramp(float k) {
    vec3 c = mix(vec3(0.32, 0.025, 0.008), vec3(1.0, 0.3, 0.035), smoothstep(0.12, 0.48, k));
    c = mix(c, vec3(1.0, 0.68, 0.26), smoothstep(0.5, 0.78, k));
    return mix(c, vec3(1.0, 0.93, 0.76), smoothstep(0.84, 1.0, k));
  }

  void main() {
    float y = vUv.y;
    float t = uTime * (0.9 + 0.5 * vSeed.y);
    vec2 base = vec2(vUv.x * 2.4 + vSeed.x * 17.0, y * 1.5 - t * 1.6);
    // Domain-warped fbm scrolling upward: the licks rise, bend and break off.
    vec2 warp = vec2(fbm2(base + vec2(0.0, t * 0.4)), fbm2(base * 1.3 + vec2(5.2, 1.3)));
    float n = fbm2(base * vec2(1.0, 1.2) + (warp - 0.5) * 1.6);
    float x = vUv.x + (warp.x - 0.5) * 0.4 * y;
    // Fine ragged detail on the edges, rising faster than the body.
    float fine = noise2(vec2(vUv.x * 9.0 + vSeed.x * 31.0, y * 6.0 - t * 3.4));
    // Wide at the root (a bed of flame, not a point), narrowing to licks at the top; the root fades into the fuel.
    float hw = 0.5 * pow(max(0.0, 1.0 - y), 0.6);
    float edge = hw - abs(x) - (n - 0.5) * 0.5 * (0.2 + y) - (fine - 0.5) * 0.14;
    float body = smoothstep(0.0, 0.06, edge) * smoothstep(0.0, 0.14, y);
    // The upper part breaks into separate licks.
    body *= smoothstep(0.18, 0.5, n + (1.0 - y) * 0.75 - 0.25);
    if (body <= 0.004) discard;
    float core = clamp(edge / max(hw, 0.02), 0.0, 1.0);
    float heat = clamp((1.0 - y) * 0.6 + core * 0.4 + (n - 0.5) * 0.3, 0.0, 1.0);
    // Over 1 only in the hot core, so the bloom picks the core up without blowing the whole tongue white.
    vec3 col = ramp(heat) * (0.85 + 0.75 * heat * heat * heat);
    float a = body * smoothstep(0.06, 0.3, heat) * uOpacity;
    gl_FragColor = vec4(col, a);
  }
`;

const EMBER_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uRise;
  uniform float uGrow;
  uniform float uPixelRatio;
  attribute vec4 aSeed; // x: phase, y: rate, z: size, w: reach (fraction of the rise)
  varying float vAlpha;
  varying float vHeat;

  void main() {
    float life = fract(aSeed.x + uTime * aSeed.y);
    vec3 p = position;
    float rise = uRise * aSeed.w;
    p.y += life * rise;
    // A curling drift that widens as it rises.
    float ph = aSeed.x * 37.0;
    p.x += sin(uTime * 1.3 + ph + life * 4.0) * 0.28 * life + sin(uTime * 3.7 + ph) * 0.04;
    p.z += cos(uTime * 1.1 + ph * 1.7 + life * 3.3) * 0.28 * life;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.5, -mv.z);
    // Out well before the top of its rise (which stops short of the ceiling).
    vAlpha = smoothstep(0.0, 0.06, life) * smoothstep(1.0, 0.55, life) * (0.6 + 0.4 * sin(uTime * 17.0 + ph)) * uGrow;
    vHeat = 1.0 - life;
    gl_PointSize = clamp((aSeed.z * 120.0 * uPixelRatio) / dist, 1.5, 7.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const EMBER_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vHeat;

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    vec3 col = mix(vec3(1.0, 0.25, 0.03), vec3(1.0, 0.7, 0.3), vHeat) * (1.6 + 1.6 * vHeat);
    gl_FragColor = vec4(col, smoothstep(0.5, 0.1, r) * vAlpha);
  }
`;

const SMOKE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uBase;
  uniform float uTop;
  uniform float uPixelRatio;
  attribute vec4 aSeed; // x: phase, y: rate, z: size, w: drift angle
  varying float vAlpha;
  varying vec2 vPuff;

  void main() {
    float life = fract(aSeed.x + uTime * aSeed.y);
    // Each puff's own noise offset, drifting as it rises, so no two are the same blob.
    vPuff = vec2(aSeed.x * 23.0 + aSeed.w * 3.0, life * 1.5);
    vec3 p = position;
    p.y = mix(uBase, uTop, smoothstep(0.0, 0.7, life));
    // Spreads out under the ceiling.
    float spread = smoothstep(0.45, 1.0, life) * 1.6;
    p.x += cos(aSeed.w) * spread + sin(uTime * 0.7 + aSeed.x * 9.0) * 0.12;
    p.z += sin(aSeed.w) * spread;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.8, -mv.z);
    vAlpha = smoothstep(0.0, 0.15, life) * smoothstep(1.0, 0.6, life);
    gl_PointSize = clamp((aSeed.z * (0.6 + life * 1.4) * 520.0 * uPixelRatio) / dist, 3.0, 320.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const SMOKE_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  varying vec2 vPuff;

  float hash2(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    // A lumpy wisp, not a disc: the radius is eroded by low-frequency noise (no spikes up close), the inside patchy.
    float n = noise2(c * 2.4 + vPuff) * 0.75 + noise2(c * 4.6 + vPuff * 1.7 + 4.0) * 0.25;
    float r = length(c) + (n - 0.5) * 0.24;
    if (r > 0.5) discard;
    float puff = smoothstep(0.48, 0.0, r) * (0.45 + 0.55 * n);
    gl_FragColor = vec4(vec3(0.06, 0.056, 0.052), puff * puff * vAlpha * uOpacity);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float flick = 0.8 + 0.12 * sin(uTime * 9.0) + 0.08 * sin(uTime * 23.0);
    float a = smoothstep(1.0, 0.0, r);
    gl_FragColor = vec4(vec3(1.0, 0.42, 0.1) * 1.3, a * a * flick * uOpacity);
  }
`;

const UV_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Points with a per-particle seed, scattered over a `w` x `d` footprint at floor level. */
function particles(count: number, w: number, d: number, rand: () => number, seed: (i: number) => [number, number, number, number], y = 0): THREE.BufferGeometry {
  const pos = new Float32Array(count * 3);
  const s = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Denser in the middle: the average of two draws.
    pos[i * 3] = ((rand() + rand()) / 2 - 0.5) * w;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = ((rand() + rand()) / 2 - 0.5) * d;
    s.set(seed(i), i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  return geo;
}

/** `n` tongue quads rooted over a `w` x `d` footprint, up to `h` tall. */
function tongues(n: number, w: number, d: number, h: number, rand: () => number): THREE.BufferGeometry {
  const pos = new Float32Array(n * 4 * 3);
  const corner = new Float32Array(n * 4 * 2);
  const size = new Float32Array(n * 4 * 2);
  const seed = new Float32Array(n * 4 * 2);
  const index: number[] = [];
  const corners = [-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 1];
  for (let i = 0; i < n; i++) {
    // Spread over the footprint in depth too, so they overlap from any side; the tallest near the middle.
    // Even spread along the footprint's long side with jitter, so neighbours overlap into one sheet of fire, never a row
    // of spikes; random across the short side.
    const along = ((i + 0.5) / n - 0.5 + (rand() - 0.5) * (0.6 / n)) * 0.8;
    const across = (rand() - 0.5) * 0.7;
    const x = (w >= d ? along : across) * w;
    const z = (w >= d ? across : along) * d;
    const centre = 1 - Math.min(1, Math.hypot(x / Math.max(w, 0.1), z / Math.max(d, 0.1)) * 1.4);
    const long = Math.max(w, d);
    const short = Math.min(w, d);
    const tw = Math.max(0.4, (long * 0.8 * 2.2) / n, Math.min(long, short * 1.6) * (0.65 + rand() * 0.3));
    const th = h * (0.62 + 0.25 * centre + rand() * 0.13);
    const phase = rand();
    const speed = 0.85 + rand() * 0.5;
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k;
      pos.set([x, 0.02, z], v * 3);
      corner.set([corners[k * 2]!, corners[k * 2 + 1]!], v * 2);
      size.set([tw, th], v * 2);
      seed.set([phase, speed], v * 2);
    }
    const b = i * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 2));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 2));
  geo.setIndex(index);
  // The billboard moves the corners in the shader: bound the whole fire.
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h / 2, 0), Math.hypot(w, d, h) / 2 + 0.5);
  return geo;
}

/** A patch of flame that something carries (ep03-conservatory-blackout D8): the fire's own tongues, no smoke, sound or light. */
export interface FlamePatch {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Draw it at time `t` (s), 0 out .. 1 full. */
  set(t: number, grow: number): void;
}

export function flamePatch(width: number, height: number, seed: string): FlamePatch {
  const uTime = { value: 0 };
  const uGrow = { value: 0 };
  const mesh = new THREE.Mesh(
    tongues(4, width, width * 0.8, height, seeded(seed)),
    new THREE.ShaderMaterial({ uniforms: { uTime, uGrow, uOpacity: { value: 0.95 } }, vertexShader: TONGUE_VERT, fragmentShader: TONGUE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending }),
  );
  mesh.name = 'fire-patch';
  mesh.renderOrder = 3;
  mesh.visible = false;
  mesh.userData['skipGtao'] = true;
  mesh.userData['noShadow'] = true;
  return {
    mesh,
    set(t, grow) {
      uTime.value = t;
      uGrow.value = grow;
      mesh.visible = grow > 0.001;
    },
  };
}

/** A fire's ignition (D8): full unless `fire:ignite` has started it dark and growing. */
export interface FireIgnition {
  /** 0 dark .. 1 full, at level time `t`. */
  level(t: number): number;
}

/**
 * `fire`: params `width`, `depth` (m), `height` (flame height), `smoke`, `roar` (the muffled `wingFireRoar` loop),
 * `gain`, `seed`, `lit` (false: dark until `fire:ignite`, and again after a reset), `flames` (false: smouldering, smoke and a few embers), `id` (for `fire:ignite`), `light` (the
 * strength of its fog light) and `ceiling` (filled in by the level). No collider and no scene light of its own: the
 * room's lights carry the glow on surfaces (light pattern `fire`); the flames light the room's smoke volume only.
 */
export function firePiece(p: PieceParams): PieceBuilder & { ignition: FireIgnition } {
  const pb = new PieceBuilder();
  const w = numParam(p, 'width', 1.2);
  const d = numParam(p, 'depth', 0.8);
  const h = numParam(p, 'height', 1.4);
  const ceiling = numParam(p, 'ceiling', 3.6);
  const id = strParam(p, 'id', '');
  const rand = seeded(strParam(p, 'seed', 'fire'));
  const uTime = { value: 0 };
  const uGrow = { value: 1 };
  const ratio = { value: pixelRatio() };
  const burning = boolParam(p, 'flames', true);

  // Ignition (D8): a pending `fire:ignite` starts at the next drawn frame; without one the fire is at full.
  // `lit: false` (ep03-conservatory-overhaul): dormant, hidden and giving no light until `fire:ignite`, and again after a reset.
  const litAtLoad = boolParam(p, 'lit', true);
  let dormant = !litAtLoad;
  let pending: { delay: number; grow: number } | null = null;
  let start = -Infinity;
  let growFor = 0;
  let lastT = 0;
  const ignition: FireIgnition = {
    level(t) {
      if (dormant || pending) return 0;
      if (t < start) return 0;
      if (growFor <= 0) return 1;
      const k = Math.min(1, (t - start) / growFor);
      return k * k * (3 - 2 * k);
    },
  };
  if (id) {
    pb.on('fire:ignite', (payload) => {
      const ev = payload as { id?: unknown; delay?: unknown; grow?: unknown } | undefined;
      if (!ev || ev.id !== id) return;
      dormant = false;
      pending = { delay: typeof ev.delay === 'number' ? Math.max(0, ev.delay) : 0, grow: typeof ev.grow === 'number' ? Math.max(0, ev.grow) : 0 };
    });
    pb.on('level:reset', () => {
      dormant = !litAtLoad;
      pending = null;
      start = -Infinity;
      growFor = 0;
    });
  }

  const flameObjects: THREE.Object3D[] = [];
  const tongueCountHere = tongueCount(w, d);
  if (burning) {
    const flames = new THREE.Mesh(
      tongues(tongueCountHere, w, d, h, rand),
      new THREE.ShaderMaterial({
        uniforms: { uTime, uGrow, uOpacity: { value: 0.95 } },
        vertexShader: TONGUE_VERT,
        fragmentShader: TONGUE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        // Drawn over (not added to) what is behind: additive flames vanish against the station's pale fog. Brighter than 1
        // at the root so the bloom picks the hot core up.
        blending: THREE.NormalBlending,
      }),
    );
    flames.name = 'fire-flames';
    flames.renderOrder = 3;
    flames.userData['skipGtao'] = true;
    flames.userData['noShadow'] = true;
    pb.dynamic(flames);
    flameObjects.push(flames);
  }

  // Embers (D7): a few dozen rising from a burning fire, a handful from a smouldering heap.
  const emberCount = burning ? Math.round(Math.max(18, Math.min(60, 22 * w * Math.max(0.6, d) + 12))) : 5;
  const embers = new THREE.Points(
    particles(emberCount, w * 0.7, d * 0.7, rand, () => [rand(), (burning ? 0.32 : 0.16) + rand() * 0.25, 0.04 + rand() * 0.05, 0.35 + rand() * 0.65], burning ? h * 0.25 : 0.1),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uGrow, uRise: { value: Math.max(0.6, ceiling - 0.6 - (burning ? h * 0.25 : 0.1)) * (burning ? 1 : 0.5) }, uPixelRatio: ratio },
      vertexShader: EMBER_VERT,
      fragmentShader: EMBER_FRAG,
      transparent: true,
      depthWrite: false,
    }),
  );
  embers.name = 'fire-embers';
  embers.frustumCulled = false;
  embers.renderOrder = 4;
  embers.userData['skipGtao'] = true;
  pb.dynamic(embers);
  flameObjects.push(embers);

  if (boolParam(p, 'smoke', true)) {
    const smoke = new THREE.Points(
      particles(Math.round(Math.max(14, Math.min(77, 38 * w * Math.max(0.6, d)))), w * 0.8, d * 0.8, rand, () => [rand(), 0.12 + rand() * 0.1, 0.4 + rand() * 0.3, rand() * Math.PI * 2]),
      new THREE.ShaderMaterial({
        uniforms: { uTime, uBase: { value: burning ? h * 0.7 : 0.1 }, uTop: { value: Math.max(h, ceiling - 0.25) }, uPixelRatio: ratio, uOpacity: { value: burning ? 0.55 : 0.32 } },
        vertexShader: SMOKE_VERT,
        fragmentShader: SMOKE_FRAG,
        transparent: true,
        depthWrite: false,
      }),
    );
    smoke.name = 'fire-smoke';
    smoke.frustumCulled = false;
    smoke.renderOrder = 2;
    smoke.userData['skipGtao'] = true;
    pb.dynamic(smoke);
    flameObjects.push(smoke);
  }

  const glowOpacity = burning ? 0.55 : 0.28;
  const glowUniform = { value: glowOpacity };
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.8, d * 1.8 + 0.6).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uOpacity: glowUniform },
      vertexShader: UV_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }),
  );
  glow.name = 'fire-glow';
  glow.renderOrder = 1;
  glow.userData['skipGtao'] = true;
  glow.userData['noShadow'] = true;
  pb.dynamic(glow);
  flameObjects.push(glow);

  // Its flames light the room's smoke from flame height (D3), flickering with them; a smouldering heap only faintly.
  const strength = numParam(p, 'light', burning ? 14 : 1.6);
  const phase = rand() * 6.283;
  pb.fogEmitter({
    pos: [0, burning ? h * 0.6 : 0.3, 0],
    color: burning ? '#ff6a1e' : '#ff4a14',
    range: burning ? Math.max(2.5, 2.5 * w) : Math.max(1.5, 1.5 * w),
    intensity: (t) => strength * ignition.level(t) * fireFlicker(t, phase),
  });

  if (boolParam(p, 'roar', true)) {
    // Low-passed: the fire is heard through the fire door (or, in its room, as a dull roar).
    pb.soundLoop({ sound: 'wingFireRoar', pos: [0, h * 0.5, 0], gain: numParam(p, 'gain', 0.9), maxDist: 14, cutoff: 900, bus: 'sfx', active: () => ignition.level(lastT) > 0.05 });
  }
  pb.tick((t) => {
    lastT = t;
    if (pending) {
      start = t + pending.delay;
      growFor = pending.grow;
      pending = null;
    }
    uTime.value = t;
    const g = ignition.level(t);
    uGrow.value = g;
    glowUniform.value = glowOpacity * g;
    for (const o of flameObjects) o.visible = g > 0.001;
  });
  return Object.assign(pb, { ignition });
}

const SCORCH_FRAG = /* glsl */ `
  uniform float uSeed;
  varying vec2 vUv;

  void main() {
    vec2 c = vUv - 0.5;
    float a = atan(c.y, c.x);
    // A ragged edge: a few sines round the rim.
    float rim = 0.36 + 0.05 * sin(a * 5.0 + uSeed) + 0.035 * sin(a * 11.0 + uSeed * 2.3) + 0.02 * sin(a * 23.0 + uSeed * 4.1);
    float r = length(c);
    float soot = smoothstep(rim + 0.1, rim - 0.12, r);
    float blotch = 0.75 + 0.25 * sin(c.x * 31.0 + uSeed) * sin(c.y * 27.0 - uSeed);
    vec3 col = mix(vec3(0.012, 0.01, 0.009), vec3(0.07, 0.05, 0.035), smoothstep(0.0, rim, r));
    gl_FragColor = vec4(col, soot * 0.9 * blotch);
  }
`;

/** `scorch_mark`: soot on the floor (default) or a wall (`surface: "wall"`, its back on local z = 0), `width`, `height`, `seed`. */
export function scorchPiece(p: PieceParams): PieceBuilder {
  const pb = new PieceBuilder();
  const w = numParam(p, 'width', 2);
  const h = numParam(p, 'height', w);
  const rand = seeded(strParam(p, 'seed', 'scorch'));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSeed: { value: rand() * 20 } },
    vertexShader: UV_VERT,
    fragmentShader: SCORCH_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  mat.userData['beforeFog'] = true;
  const geo = new THREE.PlaneGeometry(w, h);
  if (strParam(p, 'surface', 'floor') === 'wall') geo.rotateY(Math.PI).translate(0, numParam(p, 'y', h / 2), -0.006);
  else geo.rotateX(-Math.PI / 2).rotateY(rand() * Math.PI * 2).translate(0, 0.006, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'scorch-mark';
  mesh.renderOrder = 1;
  mesh.userData['skipGtao'] = true;
  mesh.userData['noShadow'] = true;
  pb.dynamic(mesh);
  return pb;
}

export const FIRE_PIECES: PieceDef[] = [
  { id: 'fire', family: 'prop', footprint: [0, 0], generate: (params) => firePiece(params).build() },
  { id: 'scorch_mark', family: 'prop', footprint: [0, 0], generate: (params) => scorchPiece(params).build() },
];
