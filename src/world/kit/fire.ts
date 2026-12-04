import * as THREE from 'three';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * Fire and soot (level-kit spec "A fire prop", openspec ep02-wing-breach D7): the research wing's lobby fire, seen through
 * the fire door's wire glass. Everything moves in the shader from one time uniform, so a fire costs no per-frame work
 * beyond setting it, and nothing while its room is not drawn (room ticks only run for drawn rooms).
 */

/** A small seeded generator, so a prop looks the same on every machine and needs no level RNG. */
function seeded(seed: string): () => number {
  let s = Math.abs(seed.split('').reduce((h, c) => ((h * 31) ^ c.charCodeAt(0)) | 0, 7)) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const pixelRatio = (): number => (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);

const FLAME_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uHeight;
  uniform float uPixelRatio;
  attribute vec4 aSeed; // x: phase, y: rate, z: size, w: reach (0.6-1)
  varying float vLife;
  varying float vAlpha;

  void main() {
    float life = fract(aSeed.x + uTime * aSeed.y);
    vec3 p = position;
    // Tongues draw in toward the middle as they rise, and sway.
    p.xz *= 1.0 - life * 0.55;
    p.y = life * uHeight * aSeed.w;
    p.x += sin(uTime * 3.1 + aSeed.x * 31.0 + life * 6.0) * 0.06 * (0.3 + life);
    p.z += cos(uTime * 2.7 + aSeed.x * 17.0 + life * 5.0) * 0.05 * (0.3 + life);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.6, -mv.z);
    vLife = life;
    vAlpha = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.55, life);
    gl_PointSize = clamp((aSeed.z * (1.15 - life * 0.75) * 720.0 * uPixelRatio) / dist, 3.0, 280.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const FLAME_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vLife;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c * vec2(1.0, 0.8));
    if (r > 0.5) discard;
    float core = smoothstep(0.5, 0.0, r);
    // Cools from white-yellow through orange to a deep red as it rises.
    vec3 hot = vec3(1.0, 0.78, 0.38);
    vec3 warm = vec3(1.0, 0.36, 0.05);
    vec3 cool = vec3(0.42, 0.05, 0.015);
    vec3 col = vLife < 0.35 ? mix(hot, warm, vLife / 0.35) : mix(warm, cool, (vLife - 0.35) / 0.65);
    // Drawn over (not added to) what is behind: additive flames vanish against the station's pale fog. Brighter than 1
    // at the base so the bloom picks the hot core up.
    gl_FragColor = vec4(col * (1.0 + 1.4 * (1.0 - vLife) * core), core * vAlpha * uOpacity);
  }
`;

const SMOKE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uBase;
  uniform float uTop;
  uniform float uPixelRatio;
  attribute vec4 aSeed; // x: phase, y: rate, z: size, w: drift angle
  varying float vAlpha;

  void main() {
    float life = fract(aSeed.x + uTime * aSeed.y);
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

  void main() {
    float r = length(gl_PointCoord - 0.5);
    if (r > 0.5) discard;
    float puff = smoothstep(0.5, 0.05, r);
    gl_FragColor = vec4(vec3(0.09, 0.085, 0.08), puff * puff * vAlpha * uOpacity);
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
function particles(count: number, w: number, d: number, rand: () => number, seed: (i: number) => [number, number, number, number]): THREE.BufferGeometry {
  const pos = new Float32Array(count * 3);
  const s = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Denser in the middle: the average of two draws.
    pos[i * 3] = ((rand() + rand()) / 2 - 0.5) * w;
    pos[i * 3 + 2] = ((rand() + rand()) / 2 - 0.5) * d;
    s.set(seed(i), i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  return geo;
}

/**
 * `fire`: params `width`, `depth` (m), `height` (flame height), `smoke`, `roar` (the muffled `wingFireRoar` loop),
 * `gain`, `seed`, and `ceiling` (filled in by the level). No collider and no light of its own: the room's lights carry the
 * glow (light pattern `fire`).
 */
export function firePiece(p: PieceParams): PieceBuilder {
  const pb = new PieceBuilder();
  const w = numParam(p, 'width', 1.2);
  const d = numParam(p, 'depth', 0.8);
  const h = numParam(p, 'height', 1.4);
  const ceiling = numParam(p, 'ceiling', 3.6);
  const rand = seeded(strParam(p, 'seed', 'fire'));
  const uTime = { value: 0 };
  const ratio = { value: pixelRatio() };

  const flameCount = Math.round(Math.max(40, Math.min(220, 110 * w * Math.max(0.6, d))));
  const flames = new THREE.Points(
    particles(flameCount, w, d, rand, () => [rand(), 0.75 + rand() * 0.7, 0.16 + rand() * 0.14, 0.55 + rand() * 0.45]),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uHeight: { value: h }, uPixelRatio: ratio, uOpacity: { value: 0.85 } },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }),
  );
  flames.name = 'fire-flames';
  flames.frustumCulled = false;
  flames.renderOrder = 3;
  flames.userData['skipGtao'] = true;
  // `flames: false` (level-kit "A smouldering fire", openspec ep02-jay-pass D10): only smoke and embers, after the fire.
  const burning = boolParam(p, 'flames', true);
  if (burning) pb.dynamic(flames);
  else {
    flames.geometry.dispose();
    (flames.material as THREE.Material).dispose();
  }

  if (boolParam(p, 'smoke', true)) {
    const smoke = new THREE.Points(
      particles(Math.round(flameCount * 0.35), w * 0.8, d * 0.8, rand, () => [rand(), 0.12 + rand() * 0.1, 0.4 + rand() * 0.3, rand() * Math.PI * 2]),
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
  }

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.8, d * 1.8 + 0.6).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
    new THREE.ShaderMaterial({
      uniforms: { uTime, uOpacity: { value: burning ? 0.55 : 0.28 } },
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

  if (boolParam(p, 'roar', true)) {
    // Low-passed: the fire is heard through the fire door (or, in its room, as a dull roar).
    pb.soundLoop({ sound: 'wingFireRoar', pos: [0, h * 0.5, 0], gain: numParam(p, 'gain', 0.9), maxDist: 14, cutoff: 900, bus: 'sfx' });
  }
  pb.tick((t) => {
    uTime.value = t;
  });
  return pb;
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
