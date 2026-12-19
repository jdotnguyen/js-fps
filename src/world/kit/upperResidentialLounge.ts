import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { breakfastFinish, loungeSeat } from './commonsBreakfast.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';
import { canvasTexture } from './upperIndustryShared.ts';
import { bulgedScreen, coastPrint, crt, drapedBlanket, drawer, fillSupplies, liveGroup, marker, pillowGeometry, readingLamp, registerFixture, residentialFinish, snapshot, type ResidentialFinish } from './upperResidentialParts.ts';

/**
 * The Upper Deck's recreation lounge and Katie's cabin (openspec ep04-crew-quarters D2): pool table and lamp, sofa,
 * the simulated beach, an arcade cabinet, the dartboard and its tournament board, the tape shelf, a standing lamp,
 * and the cabin's bed and hobby desk. Listed in `UPPER_RESIDENTIAL_PIECES` (`upperResidential.ts`).
 */

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function flat(name: string, color: number, roughness = 0.5, metalness = 0, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ name: `ud-${name}`, color, roughness, metalness, side });
  mat.userData.flat = true;
  return mat;
}

const BALL_COLORS = [0xf2c12e, 0x1f4fbf, 0xc8281e, 0x4b2a7a, 0xe56a1c, 0x1f7a3a, 0x6e1a1a, 0x0c0c0c];
const SPINE_COLORS = [0xc23b2e, 0x2b5fa8, 0xe0b23a, 0x2f8a5a, 0xe9e2d0, 0x7a3c8c, 0x1c1c1c, 0xd8662a];

function loungeFinishes(m: Materials) {
  // The station carpet's navy albedo turns green baize almost black. Keep its weave only.
  const baize = flat('baize', 0x418b68, 0.92);
  baize.normalMap = m.carpet.normalMap;
  const leather = breakfastFinish(m).leather.clone();
  leather.name = 'ud-lounge-leather';
  leather.color.setHex(0xbb7349);
  return {
    baize, leather,
    balls: BALL_COLORS.map((c, i) => flat(`ball-${i}`, c, 0.2)),
    ballWhite: flat('ball-white', 0xf4f0e4, 0.2),
    pocket: flat('pocket', 0x0c0b0a, 0.8),
    net: flat('pocket-net', 0x4a2e1a, 0.85),
    ivory: flat('ivory', 0xe9e0c8, 0.35),
    cueTip: flat('cue-tip', 0x2f5f9a, 0.9),
    shadeGreen: flat('billiard-green', 0x347c52, 0.32, 0.12),
    shadeWhite: flat('billiard-inner', 0xf2efe6, 0.5, 0, THREE.BackSide),
    dartBlack: flat('dart-black', 0x161412, 0.8),
    dartCream: flat('dart-cream', 0xe8dcbc, 0.8),
    dartRed: flat('dart-red', 0xb7261e, 0.7),
    dartGreen: flat('dart-green', 0x1d6a3c, 0.7),
    flight: flat('dart-flight', 0x2b78c8, 0.5, 0, THREE.DoubleSide),
    spines: SPINE_COLORS.map((c, i) => flat(`spine-${i}`, c, 0.6)),
    vhs: flat('vhs', 0x121212, 0.55),
    arcadeBody: flat('arcade-body', 0x1d2a5a, 0.45),
    arcadeStripe: flat('arcade-stripe', 0xe0a020, 0.5),
    buttonRed: flat('button-red', 0xd8241c, 0.3),
    buttonYellow: flat('button-yellow', 0xf0c020, 0.3),
    lampFabric: flat('lamp-fabric', 0xd9c49a, 0.9),
    mat: flat('cutting-mat', 0x2a6a4a, 0.8),
    blueprint: flat('blueprint', 0x274f86, 0.85),
    pots: [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0xe8e8e8, 0x6c3483].map((c, i) => flat(`paint-${i}`, c, 0.4)),
    plant: flat('plant', 0x3f7a3a, 0.7),
    terracotta: flat('terracotta', 0xa95a35, 0.8),
  };
}

type LoungeFinish = ReturnType<typeof loungeFinishes>;
const loungeCache = new WeakMap<Materials, LoungeFinish>();
function lounge(m: Materials): LoungeFinish {
  let s = loungeCache.get(m);
  if (!s) loungeCache.set(m, (s = loungeFinishes(m)));
  return s;
}

/** Merge many small geometries that share a material into one mesh (tapes, board sectors, chalk marks). */
function addMerged(pb: PieceBuilder, list: THREE.BufferGeometry[], mat: THREE.Material): void {
  if (!list.length) return;
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(nonIndexed, false);
  for (const g of list) g.dispose();
  for (const g of nonIndexed) g.dispose();
  if (merged) pb.add(merged, mat);
}

const placed = (g: THREE.BufferGeometry, mx: THREE.Matrix4): THREE.BufferGeometry => g.applyMatrix4(mx);

// ------------------------------------------------------------------ pool

/**
 * `ud_pool_table`: a walnut pool table, its long axis along x, centred on the origin, with a game left unfinished:
 * seven balls and the cue ball where they stopped, the cue across the felt, the chalk on the rail.
 */
function poolTable(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const PW = 1.98;
  const PD = 0.99;
  const top = 0.75;
  pb.add(rounded(PW + 0.08, 0.2, PD + 0.08, 0.03), f.wood, at(0, top - 0.13, 0));
  pb.add(slab(PW + 0.09, 0.012, PD + 0.09), f.brass, at(0, top - 0.235, 0));
  const leg = lathe([[0.07, 0], [0.075, 0.03], [0.05, 0.09], [0.055, 0.3], [0.075, 0.4], [0.068, 0.5], [0.06, 0.52], [0, 0.52]], 16);
  for (const x of [-0.86, 0, 0.86]) for (const z of [-0.38, 0.38]) pb.add(leg, f.wood, at(x, 0, z));
  pb.add(slab(PW, 0.03, PD), l.baize, at(0, top - 0.015, 0));
  for (const s of [-1, 1]) {
    pb.add(rounded(PW + 0.28, 0.06, 0.14, 0.02), f.wood, at(0, top + 0.03, s * (PD / 2 + 0.07)));
    pb.add(rounded(0.14, 0.06, PD + 0.28, 0.02), f.wood, at(s * (PW / 2 + 0.07), top + 0.03, 0));
    pb.add(slab(PW - 0.12, 0.036, 0.04), l.baize, at(0, top + 0.018, s * (PD / 2 - 0.02)));
    pb.add(slab(0.04, 0.036, PD - 0.12), l.baize, at(s * (PW / 2 - 0.02), top + 0.018, 0));
    for (const k of [-3, -2, -1, 1, 2, 3]) pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.003, 8), l.ivory, at((k * PW) / 8, top + 0.061, s * (PD / 2 + 0.07)));
    for (const k of [-1, 0, 1]) pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.003, 8), l.ivory, at(s * (PW / 2 + 0.07), top + 0.061, (k * PD) / 4));
  }
  for (const x of [-PW / 2, 0, PW / 2]) for (const z of [-PD / 2, PD / 2]) {
    const px = x + Math.sign(x) * 0.02;
    const pz = z + Math.sign(z) * 0.025;
    pb.add(new THREE.CylinderGeometry(0.06, 0.055, 0.075, 16), l.pocket, at(px, top + 0.02, pz));
    pb.add(lathe([[0, -0.16], [0.04, -0.14], [0.06, -0.06], [0.055, 0]], 12), l.net, at(px, top - 0.02, pz));
  }
  const r = 0.0286;
  const ball = new THREE.SphereGeometry(r, 16, 10);
  const band = new THREE.SphereGeometry(r * 1.004, 16, 6, 0, PI * 2, PI * 0.3, PI * 0.4);
  const left: Array<[number, boolean]> = [[0, false], [2, false], [5, false], [7, false], [1, true], [3, true], [5, true]];
  const spots: Array<[number, number]> = [];
  const free = (x: number, z: number): boolean => spots.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > (r * 3) ** 2);
  for (const [ci, stripe] of left) {
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 20; tries++) {
      x = rng.range(-PW / 2 + 0.12, PW / 2 - 0.12);
      z = rng.range(-PD / 2 + 0.1, PD / 2 - 0.1);
      if (free(x, z)) break;
    }
    spots.push([x, z]);
    const place = at(x, top + r, z, rng.range(0, PI), rng.range(0, PI), 0);
    if (stripe) {
      pb.add(ball, l.ballWhite, place);
      pb.add(band, l.balls[ci]!, place);
    } else {
      pb.add(ball, l.balls[ci]!, place);
    }
  }
  pb.add(ball, l.ballWhite, at(-0.52, top + r, 0.08));
  // The cue left across the felt, its butt on the rail; the chalk cube on the cushion.
  const cue = new THREE.CylinderGeometry(0.0065, 0.0145, 1.45, 12).rotateZ(PI / 2);
  pb.add(cue, f.walnut, at(0.1, top + 0.04, -0.18, 0, 0.32, 0.035));
  pb.add(new THREE.CylinderGeometry(0.0148, 0.0152, 0.3, 12).rotateZ(PI / 2), m.black, at(0.1 + 0.58 * Math.cos(0.32), top + 0.04 + 0.025, -0.18 - 0.58 * Math.sin(0.32), 0, 0.32, 0.035));
  pb.add(slab(0.022, 0.022, 0.022), l.cueTip, at(PW / 2 + 0.05, top + 0.071, -PD / 2 - 0.07, 0, 0.3, 0));
  pb.solid(-PW / 2 - 0.14, 0, -PD / 2 - 0.14, PW / 2 + 0.14, top + 0.06, PD / 2 + 0.14, 'metal');
  return pb.build();
}

/**
 * `ud_billiard_lamp`: twin green enamel shades on a brass bar above the table. A shared warm pool lights the felt.
 */
function billiardLamp(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const ceil = numParam(p, 'ceiling', 3.2) > 1 ? numParam(p, 'ceiling', 3.2) : 3.2;
  const bar = numParam(p, 'drop', 1.85);
  pb.add(cylinderBetween(V(-0.62, bar, 0), V(0.62, bar, 0), 0.014, 10), f.brass);
  for (const s of [-1, 1]) {
    pb.add(cylinderBetween(V(s * 0.6, bar, 0), V(s * 0.6, ceil - 0.02, 0), 0.005, 6), f.brass);
    pb.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), f.brass, at(s * 0.6, ceil - 0.01, 0));
    pb.add(new THREE.SphereGeometry(0.018, 10, 8), f.brass, at(s * 0.63, bar, 0));
  }
  const shade = lathe([[0.23, -0.006], [0.23, 0], [0.205, 0.03], [0.082, 0.13], [0.052, 0.19], [0.028, 0.2]], 28);
  const bulbMat = new THREE.MeshStandardMaterial({ name: 'ud-billiard-bulb', color: 0x2a2620, emissive: 0xffd08a, emissiveIntensity: 3, roughness: 0.3 });
  const live = liveGroup(pb, 'billiard-bulbs');
  for (const x of [-0.46, 0.46]) {
    const y = bar - 0.24;
    pb.add(shade, l.shadeGreen, at(x, y, 0));
    pb.add(shade, l.shadeWhite, at(x, y, 0));
    pb.add(new THREE.TorusGeometry(0.23, 0.006, 6, 28).rotateX(PI / 2), f.brass, at(x, y, 0));
    pb.add(new THREE.CircleGeometry(0.214, 28).rotateX(PI / 2), f.amberGlow, at(x, y + 0.01, 0));
    pb.add(cylinderBetween(V(x, y + 0.2, 0), V(x, bar, 0), 0.008, 8), f.brass);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), bulbMat);
    bulb.position.set(x, y + 0.05, 0);
    bulb.userData['noShadow'] = true;
    live.add(bulb);
  }
  pb.light([0, bar - 0.3, 0], 'pendant', 0, undefined, {
    embedded: true, emissive: bulbMat, aim: [0, -1, 0], cone: 72,
    fill: { share: 0.85, ahead: 0 }, optics: { near: 0.05, penumbra: 0.44 },
  });
  return pb.build();
}

/** `ud_lounge_sofa`: the Commons' leather sofa, `width` wide, facing -Z, centred on the origin. */
function loungeSofa(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const width = numParam(p, 'width', 1.9);
  loungeSeat(pb, m, width);
  const source = breakfastFinish(m).leather;
  for (const mesh of pb.object.children) {
    if (mesh instanceof THREE.Mesh && mesh.material === source) mesh.material = lounge(m).leather;
  }
  const f = residentialFinish(m);
  const long = width > 2;
  pb.add(pillowGeometry(0.45, 0.184, 0.45, rng), long ? f.mustard : f.quilt,
    at((long ? 1 : -1) * (width / 2 - 0.423), 0.702, -0.054, -1.05, long ? 0.33 : -0.33, -0.15));
  if (long) pb.add(drapedBlanket(0.463, 0.51, 0.38, rng), f.greyWool, at(-0.574, 0.506, 0.112));
  return pb.build();
}

// ------------------------------------------------------------------ the beach

const SCREEN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const NOISE = /* glsl */ `
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const BEACH_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 uv = vUv;
  float horizon = 0.47;
  vec3 sky = mix(vec3(1.0, 0.7, 0.44), vec3(0.2, 0.4, 0.76), smoothstep(horizon, 1.0, uv.y));
  vec2 sp = vec2(0.68, 0.6);
  float d = length((uv - sp) * vec2(1.7, 1.0));
  sky += vec3(1.0, 0.85, 0.55) * (smoothstep(0.055, 0.045, d) * 1.4 + exp(-d * 6.0) * 0.55);
  float c = n(vec2(uv.x * 5.0 + uTime * 0.008, uv.y * 13.0));
  sky = mix(sky, vec3(1.0, 0.84, 0.74), smoothstep(0.6, 0.85, c) * smoothstep(horizon + 0.05, 0.92, uv.y) * 0.55);
  vec3 col = sky;
  float shore = 0.22 + 0.016 * sin(uv.x * 9.0 + uTime * 0.55) + 0.008 * sin(uv.x * 23.0 - uTime * 0.9);
  if (uv.y < horizon) {
    float depth = clamp((horizon - uv.y) / (horizon - shore), 0.0, 1.0);
    vec3 sea = mix(vec3(0.1, 0.34, 0.52), vec3(0.2, 0.62, 0.64), depth);
    float w = n(vec2(uv.x * 38.0, uv.y * 95.0 - uTime * 0.7));
    float glint = smoothstep(0.72, 0.95, w) * exp(-abs(uv.x - sp.x) * 5.0) * (1.0 - depth * 0.6);
    sea += vec3(1.0, 0.85, 0.6) * glint;
    col = sea;
  }
  float foam = smoothstep(0.018, 0.0, abs(uv.y - shore)) * (0.55 + 0.45 * n(vec2(uv.x * 55.0, uTime * 1.3)));
  col = mix(col, vec3(0.96, 0.97, 0.95), foam);
  if (uv.y < shore - 0.006) {
    vec3 sand = mix(vec3(0.86, 0.74, 0.56), vec3(0.76, 0.62, 0.44), smoothstep(shore, 0.0, uv.y));
    sand = mix(sand, vec3(0.6, 0.5, 0.37), smoothstep(shore - 0.05, shore, uv.y) * 0.6);
    sand *= 0.92 + 0.08 * n(uv * vec2(210.0, 130.0));
    col = sand;
  }
  // A palm leaning in from the left edge.
  float tx = 0.09 + (uv.y - 0.12) * 0.2 + 0.015 * sin(uv.y * 7.0);
  float trunk = smoothstep(0.013, 0.006, abs(uv.x - tx)) * step(0.12, uv.y) * step(uv.y, 0.8);
  vec2 cp = (uv - vec2(0.25, 0.8)) * vec2(1.0, 1.7);
  float a = atan(cp.y, cp.x) + 0.05 * sin(uTime * 0.6);
  float rr = length(cp);
  float frond = step(rr, 0.2) * smoothstep(0.7, 0.95, abs(sin(a * 3.5))) * smoothstep(0.2, 0.05, rr * (1.0 + 0.5 * max(cp.y, 0.0) * 8.0));
  col = mix(col, vec3(0.05, 0.07, 0.05), clamp(max(trunk, frond), 0.0, 1.0));
  float px = 0.9 + 0.1 * sin(uv.x * 1500.0) * sin(uv.y * 950.0);
  gl_FragColor = vec4(col * px * 1.2, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const ATTRACT_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
${NOISE}
void main() {
  vec2 uv = vUv;
  vec3 col = vec3(0.01, 0.01, 0.04);
  vec2 g = floor(vec2(uv.x * 46.0, uv.y * 64.0 + uTime * 7.0));
  col += vec3(step(0.975, h(g))) * 0.8;
  vec2 q = uv - vec2(0.14 + 0.1 * sin(uTime * 0.7), 0.52 - 0.02 * floor(mod(uTime * 0.5, 6.0)));
  vec2 cell = floor(q * vec2(15.0, 20.0));
  vec2 inner = fract(q * vec2(15.0, 20.0));
  float alien = step(0.0, cell.x) * step(cell.x, 9.0) * step(0.0, cell.y) * step(cell.y, 6.0) * step(mod(cell.x, 2.0), 0.5) * step(mod(cell.y, 2.0), 0.5);
  float body = step(0.15, inner.x) * step(inner.x, 0.85) * step(0.2, inner.y) * step(inner.y, 0.8);
  vec3 tint = mix(vec3(0.3, 1.0, 0.45), vec3(1.0, 0.35, 0.8), step(3.0, cell.y));
  col = mix(col, tint, alien * body);
  float ship = step(abs(uv.x - (0.5 + 0.3 * sin(uTime * 1.3))), 0.035) * step(abs(uv.y - 0.1), 0.015);
  col = mix(col, vec3(0.4, 0.9, 1.0), ship);
  float coin = step(abs(uv.y - 0.86), 0.025) * step(abs(uv.x - 0.5), 0.25) * step(0.5, fract(uTime * 0.7));
  col = mix(col, vec3(1.0, 0.85, 0.2), coin * step(0.4, n(vec2(uv.x * 60.0, 3.0))));
  col *= 0.75 + 0.25 * sin(uv.y * 720.0);
  gl_FragColor = vec4(col * 1.3, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function animatedScreen(pb: PieceBuilder, name: string, frag: string, geo: THREE.BufferGeometry, mx: THREE.Matrix4): void {
  const mat = new THREE.ShaderMaterial({ name, uniforms: { uTime: { value: 0 } }, vertexShader: SCREEN_VERT, fragmentShader: frag });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.applyMatrix4(mx);
  mesh.userData['noShadow'] = true;
  liveGroup(pb, name).add(mesh);
  pb.tick((t) => {
    mat.uniforms['uTime']!.value = t;
  });
}

/**
 * `ud_beach_screen`: the lounge's simulated window, `width` x `height` metres with its centre `y` up, back on z = 0,
 * facing -Z: a slow tropical shore in a dark bezel, with a warm wall slot for its spill.
 */
function beachScreen(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const W = numParam(p, 'width', 2.3);
  const H = numParam(p, 'height', 1.35);
  const y = numParam(p, 'y', 1.55);
  pb.add(rounded(W + 0.16, H + 0.16, 0.08, 0.025), m.steelDark, at(0, y, -0.04));
  pb.add(slab(W + 0.02, H + 0.02, 0.01), m.black, at(0, y, -0.081));
  animatedScreen(pb, 'ud-beach', BEACH_FRAG, new THREE.PlaneGeometry(W, H).rotateY(PI), at(0, y, -0.087));
  pb.add(slab(W + 0.3, 0.05, 0.16), f.walnut, at(0, y - H / 2 - 0.12, -0.08));
  pb.add(rounded(0.24, 0.07, 0.02, 0.01), m.steelDark, at(W / 2 - 0.2, y - H / 2 - 0.2, -0.012));
  for (let i = 0; i < 3; i++) pb.add(new THREE.CylinderGeometry(0.007, 0.007, 0.006, 8), i === 0 ? f.greenGlow : f.amberGlow, at(W / 2 - 0.28 + i * 0.05, y - H / 2 - 0.2, -0.023, PI / 2));
  pb.light([0, y - 0.1, -0.4], 'wall', 0, undefined, { embedded: true, aim: [0, -0.3, -1], cone: 75, optics: { penumbra: 1 } });
  return pb.build();
}

// ------------------------------------------------------------------ arcade

/** `ud_arcade_cabinet`: an upright arcade cabinet, back on z = 0, facing -Z, running its attract loop. */
function arcadeCabinet(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const W = 0.66;
  const D = 0.78;
  // Side panels from a profile: base, the control-panel step, screen slope and the marquee hood.
  const side = new THREE.Shape();
  side.moveTo(0, 0);
  side.lineTo(-D, 0);
  side.lineTo(-D, 0.92);
  side.lineTo(-D + 0.08, 1.0);
  side.lineTo(-D + 0.22, 1.02);
  side.lineTo(-D + 0.3, 1.55);
  side.lineTo(-D + 0.22, 1.62);
  side.lineTo(-D + 0.24, 1.86);
  side.lineTo(0, 1.86);
  side.lineTo(0, 0);
  const sideGeo = new THREE.ExtrudeGeometry(side, { depth: 0.02, bevelEnabled: false }).rotateY(-PI / 2);
  for (const s of [-1, 1]) {
    pb.add(sideGeo, l.arcadeBody, at(s * (W / 2) + (s > 0 ? 0 : 0.02), 0, 0));
    pb.add(slab(0.003, 0.05, 0.6), l.arcadeStripe, at(s * (W / 2 + 0.012), 0.6, -0.4, 0.15, 0, 0));
  }
  pb.add(slab(W - 0.02, 1.86, 0.02), l.arcadeBody, at(0, 0.93, -0.01));
  pb.add(slab(W - 0.02, 0.92, 0.02), l.arcadeBody, at(0, 0.46, -D + 0.01));
  pb.add(slab(0.18, 0.26, 0.006), m.steelDark, at(0, 0.55, -D - 0.002));
  for (const s of [-1, 1]) pb.add(slab(0.022, 0.05, 0.004), f.redGlow, at(s * 0.045, 0.6, -D - 0.006));
  // Control panel: the deck, a joystick and four buttons.
  const deck = at(0, 0.98, -D + 0.12, -0.18, 0, 0);
  pb.add(slab(W - 0.02, 0.03, 0.3), m.black, deck);
  pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 8), m.steelBrushed, deck.clone().multiply(at(-0.16, 0.055, 0)));
  pb.add(new THREE.SphereGeometry(0.022, 12, 8), l.buttonRed, deck.clone().multiply(at(-0.16, 0.1, 0)));
  for (let i = 0; i < 4; i++) {
    pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 14), i < 2 ? l.buttonRed : l.buttonYellow, deck.clone().multiply(at(0.03 + (i % 2) * 0.06, 0.02, (i < 2 ? -0.03 : 0.04))));
  }
  // The screen in its bezel, sloped back, and the lit marquee.
  const scr = at(0, 1.29, -D + 0.27, -0.15, 0, 0);
  pb.add(slab(W - 0.04, 0.5, 0.02), m.black, scr);
  animatedScreen(pb, 'ud-attract', ATTRACT_FRAG, new THREE.PlaneGeometry(0.44, 0.34).rotateY(PI), scr.clone().multiply(at(0, 0, -0.012)));
  const title = canvasTexture(512, 160, c => {
    c.fillStyle = '#142549';
    c.fillRect(0, 0, 512, 160);
    c.fillStyle = '#ef5044';
    c.fillRect(0, 9, 512, 13);
    c.fillRect(0, 138, 512, 13);
    c.font = 'italic 900 88px sans-serif';
    c.textAlign = 'center';
    c.fillText('RIPTIDE', 254, 118, 445);
    c.fillStyle = '#ffdd69';
    c.fillText('RIPTIDE', 260, 109, 445);
  });
  pb.add(new THREE.PlaneGeometry(W - 0.04, 0.2).rotateY(PI), new THREE.MeshBasicMaterial({ map: title }), at(0, 1.74, -D + 0.24));
  pb.add(slab(W - 0.02, 0.03, D - 0.22), l.arcadeBody, at(0, 1.85, -D / 2 + 0.11));
  pb.solid(-W / 2, 0, -D, W / 2, 1.86, 0, 'metal');
  return pb.build();
}

// ------------------------------------------------------------------ darts

function dartboard(pb: PieceBuilder, l: LoungeFinish, place: THREE.Matrix4): void {
  const sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const push = (mat: THREE.Material, g: THREE.BufferGeometry): void => {
    const list = sets.get(mat) ?? [];
    list.push(placed(g.rotateY(PI), place));
    sets.set(mat, list);
  };
  const bands: Array<[number, number, boolean]> = [[0.016, 0.099, false], [0.099, 0.107, true], [0.107, 0.162, false], [0.162, 0.17, true]];
  for (let k = 0; k < 20; k++) {
    const t0 = (k * PI * 2) / 20 - PI / 20;
    for (const [r0, r1, ring] of bands) {
      const mat = ring ? (k % 2 ? l.dartRed : l.dartGreen) : k % 2 ? l.dartBlack : l.dartCream;
      push(mat, new THREE.RingGeometry(r0, r1, 3, 1, t0, PI / 10));
    }
  }
  push(l.dartBlack, new THREE.RingGeometry(0.17, 0.225, 40));
  push(l.dartGreen, new THREE.RingGeometry(0.0064, 0.016, 16));
  push(l.dartRed, new THREE.CircleGeometry(0.0064, 12));
  for (const [mat, list] of sets) addMerged(pb, list, mat);
  // Number marks round the rim, and three darts in the board.
  const marks: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 20; k++) {
    const a = (k * PI * 2) / 20;
    marks.push(placed(new THREE.BoxGeometry(0.012, 0.022, 0.002), place.clone().multiply(at(Math.cos(a) * 0.197, Math.sin(a) * 0.197, -0.002, 0, 0, a - PI / 2))));
  }
  addMerged(pb, marks, l.dartCream);
  for (const [x, y, ry] of [[0.03, 0.12, 0.1], [-0.05, 0.1, -0.08], [0.11, -0.04, 0.15]] as const) {
    const d = place.clone().multiply(at(x, y, 0, 0, ry, 0));
    pb.add(new THREE.CylinderGeometry(0.004, 0.0015, 0.05, 6).rotateX(PI / 2), l.ivory, d.clone().multiply(at(0, 0, -0.02)));
    pb.add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.045, 8).rotateX(PI / 2), l.ivory, d.clone().multiply(at(0, 0, -0.065)));
    pb.add(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 6).rotateX(PI / 2), l.dartBlack, d.clone().multiply(at(0, 0, -0.105)));
    for (const r of [0, PI / 2]) pb.add(new THREE.PlaneGeometry(0.03, 0.035), l.flight, d.clone().multiply(at(0, 0, -0.13, 0, PI / 2, r)));
  }
}

/** Chalk marks on a slate face: a header, a grid of names and rounds, and tallies in fives. */
function chalkScores(pb: PieceBuilder, f: ResidentialFinish, rng: Rng, place: THREE.Matrix4, w: number, h: number): void {
  const marks: THREE.BufferGeometry[] = [];
  const mark = (x: number, y: number, len: number, rot: number, thick = 0.004): void => {
    marks.push(placed(new THREE.BoxGeometry(len, thick, 0.001), place.clone().multiply(at(x, y, 0, 0, 0, rot))));
  };
  // Header scrawl and the underline.
  for (let i = 0; i < 9; i++) mark(-w / 2 + 0.08 + i * 0.035 + rng.range(-0.004, 0.004), h / 2 - 0.06 + rng.range(-0.006, 0.006), 0.022, rng.range(-0.9, 0.9));
  mark(0, h / 2 - 0.1, w - 0.12, 0.01, 0.003);
  const rows = 6;
  const cols = 4;
  const gx = -w / 2 + 0.06;
  const gy = h / 2 - 0.13;
  const rowH = (h - 0.2) / rows;
  const nameW = 0.18;
  const colW = (w - 0.12 - nameW) / cols;
  for (let r = 0; r <= rows; r++) mark(0, gy - r * rowH, w - 0.12, rng.range(-0.01, 0.01), 0.0025);
  for (let c = 0; c <= cols; c++) {
    const x = gx + nameW + c * colW;
    mark(x, gy - (rows * rowH) / 2, rows * rowH, PI / 2 + rng.range(-0.01, 0.01), 0.0025);
  }
  for (let r = 0; r < rows; r++) {
    const y = gy - (r + 0.5) * rowH;
    for (let i = 0; i < 4 + rng.int(0, 2); i++) mark(gx + 0.02 + i * 0.03, y + rng.range(-0.005, 0.005), 0.02, rng.range(-1.2, 1.2));
    for (let c = 0; c < cols; c++) {
      const tallies = r < 4 || c < 2 ? rng.int(1, 8) : 0;
      const x0 = gx + nameW + c * colW + 0.015;
      for (let t = 0; t < tallies; t++) {
        const group = Math.floor(t / 5);
        const inGroup = t % 5;
        if (inGroup === 4) mark(x0 + group * 0.05 + 0.014, y, 0.045, 0.5);
        else mark(x0 + group * 0.05 + inGroup * 0.009, y, rowH * 0.6, PI / 2 + rng.range(-0.08, 0.08), 0.003);
      }
    }
  }
  addMerged(pb, marks, f.chalk);
}

/**
 * `ud_dart_corner`: a dartboard in its open wooden cabinet, board centre 1.73 m up, back on z = 0, facing -Z, with a
 * chalk tournament board beside it on the `scores` side (-1 or 1).
 */
function dartCorner(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const cy = 1.73;
  pb.add(slab(0.66, 0.66, 0.02), f.walnut, at(0, cy, -0.01));
  pb.add(slab(0.6, 0.6, 0.01), l.dartBlack, at(0, cy, -0.025));
  for (const s of [-1, 1]) {
    pb.add(slab(0.03, 0.66, 0.08), f.walnut, at(s * 0.315, cy, -0.04));
    pb.add(slab(0.66, 0.03, 0.08), f.walnut, at(0, cy + s * 0.315, -0.04));
  }
  dartboard(pb, l, at(0, cy, -0.052));
  // Doors swung open, slate inside with a few marks.
  const a = 0.25;
  for (const s of [-1, 1]) {
    const hinge = V(s * 0.33, cy, -0.08);
    const dir = V(s * Math.cos(a), 0, -Math.sin(a));
    const c = hinge.clone().addScaledVector(dir, 0.165);
    const ry = s < 0 ? PI - a : a;
    pb.add(slab(0.33, 0.66, 0.02), f.walnut, at(c.x, c.y, c.z, 0, ry, 0));
    pb.add(slab(0.28, 0.58, 0.003), f.slate, at(c.x, c.y, c.z, 0, ry, 0).multiply(at(0, 0, 0.012)));
    pb.add(new THREE.SphereGeometry(0.01, 8, 6), f.brass, at(c.x, c.y, c.z, 0, ry, 0).multiply(at(s * 0.13, 0, -0.014)));
  }
  // A small reflector over the oche lights both the target and score slate.
  for (const x of [-0.54, 0.32])
    pb.add(cylinderBetween(V(x, 2.29, 0), V(x, 2.29, -0.62), 0.018, 8), f.brass);
  pb.add(rounded(1.342, 0.108, 0.181, 0.034, 1), f.brass, at(-0.11, 2.29, -0.63));
  pb.add(slab(1.235, 0.021, 0.105), f.amberGlow, at(-0.11, 2.232, -0.63));
  pb.light([-0.11, 2.183, -0.64], 'wall', 0, undefined, {
    embedded: true, aim: [0, -0.8, 0.68], cone: 74, fill: { share: 0.45, ahead: 0.11 },
    optics: { decay: 1.22, penumbra: 0.83 },
  });
  // The tournament board.
  const sx = numParam(p, 'scores', -1) < 0 ? -1 : 1;
  const bx = sx * 0.78;
  const bw = 0.62;
  const bh = 0.82;
  pb.add(slab(bw + 0.05, bh + 0.05, 0.025), f.walnut, at(bx, 1.62, -0.0125));
  pb.add(slab(bw, bh, 0.006), f.slate, at(bx, 1.62, -0.028));
  chalkScores(pb, f, rng.fork('scores'), at(bx, 1.62, -0.0315), bw, bh);
  pb.add(slab(bw, 0.02, 0.05), f.walnut, at(bx, 1.62 - bh / 2 - 0.03, -0.035));
  pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8).rotateZ(PI / 2), f.chalk, at(bx - 0.1, 1.62 - bh / 2 - 0.014, -0.04));
  pb.add(rounded(0.1, 0.03, 0.04, 0.008), f.woodDark, at(bx + 0.12, 1.62 - bh / 2 - 0.004, -0.04));
  return pb.build();
}

// ------------------------------------------------------------------ tapes and the TV

// A local programme for the lounge console. Keep the same power switch, light and sound gates
// as the berth CRTs. The pan, broth, steam and stirring spoon are drawn on the curved glass.
const COOKING = /* glsl */ `
uniform float uTime;
uniform float uOn;
varying vec2 vUv;
${NOISE}
float ellipse(vec2 p, vec2 size) {
  return 1.0 - smoothstep(0.97, 1.02, length(p / size));
}
void main() {
  vec2 q = vUv - 0.5;
  float t = floor(uTime * 18.0) / 18.0;
  vec2 p = q + vec2(0.0, 0.09);
  vec3 c = mix(vec3(0.25, 0.17, 0.12), vec3(0.65, 0.79, 0.96), smoothstep(-0.07, -0.04, p.y));
  c += 0.04 * sin(p.x * 31.4);
  vec3 blue = vec3(0.025, 0.16, 0.34);
  vec2 ear = vec2(abs(p.x) - 0.374, p.y - 0.045);
  c = mix(c, blue, ellipse(ear, vec2(0.105, 0.07)) - ellipse(ear, vec2(0.07, 0.039)));
  float pot = ellipse(p - vec2(0.0, 0.07), vec2(0.375, 0.325)) * step(p.y, 0.1);
  c = mix(c, blue * (0.78 + 0.7 * cos(7.0 * p.x) + 0.8 * exp(-abs(p.x + 0.25) * 43.0)), pot);
  vec2 lid = p - vec2(0.0, 0.095);
  c = mix(c, vec3(0.03, 0.09, 0.24), ellipse(lid, vec2(0.38, 0.164)));
  c = mix(c, vec3(0.82, 0.87, 0.88), ellipse(lid, vec2(0.363, 0.147)));
  float soup = ellipse(lid, vec2(0.345, 0.134));
  float bubbles = n(lid * vec2(26.0, 14.0) + vec2(t, 0.0));
  c = mix(c, mix(vec3(0.63, 0.22, 0.02), vec3(1.0, 0.76, 0.25), bubbles), soup);
  float drift = 0.125 * sin(2.3 * t);
  float spoon = abs(lid.x - drift - lid.y * 0.42);
  c = mix(c, vec3(0.32, 0.104, 0.036), (1.0 - smoothstep(0.015, 0.022, spoon)) * step(0.0, lid.y));
  c = mix(c, vec3(0.4, 0.135, 0.03), ellipse(lid - vec2(drift, 0.0), vec2(0.06, 0.026)));
  c += 0.21 * n(vec2(p.x * 18.0, p.y * 6.0 - t)) * smoothstep(0.15, 0.3, p.y);
  c *= (1.0 - dot(q, q)) * (1.3 + 0.23 * sin(427.0 * q.y + uTime * 9.0));
  c += 0.043 * h(floor(vUv * vec2(240.0, 170.0)) + t);
  float band = step(abs(q.y), 0.5 * uOn * uOn) * step(0.001, uOn);
  gl_FragColor = vec4(mix(vec3(0.011), c * 0.62, band), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function consoleTV(pb: PieceBuilder, f: ResidentialFinish, y: number, id: string, on: boolean) {
  pb.add(rounded(0.82, 0.58, 0.42, 0.047), f.woodDark, at(0, y + 0.29, -0.21));
  pb.add(rounded(0.77, 0.53, 0.046, 0.022), f.plastic, at(0, y + 0.29, -0.426));
  pb.add(rounded(0.595, 0.457, 0.027, 0.013), f.brass, at(-0.064, y + 0.29, -0.454));
  for (const cy of [0.355, 0.475]) {
    pb.add(new THREE.CylinderGeometry(0.049, 0.052, 0.052, 20).rotateX(PI / 2), f.brass, at(0.302, y + cy, -0.47));
    pb.add(slab(0.007, 0.03, 0.004), f.cream, at(0.302, y + cy + 0.019, -0.498));
  }
  for (let i = 0; i < 12; i++) pb.add(slab(0.115, 0.006, 0.01), f.plasticTan, at(0.302, y + 0.082 + 0.016 * i, -0.45));
  const live = liveGroup(pb, 'lounge-console');
  const uOn = { value: on ? 1 : 0 };
  const uTime = { value: 0 };
  const mat = new THREE.ShaderMaterial({ name: 'ud-cooking', uniforms: { uOn, uTime }, vertexShader: SCREEN_VERT, fragmentShader: COOKING });
  const screen = new THREE.Mesh(bulgedScreen(0.565, 0.424, 0.035), mat);
  screen.position.set(-0.064, y + 0.29, -0.469);
  screen.userData.noShadow = true;
  live.add(screen);
  pb.tick(t => { uTime.value = t; });
  const gate = { on };
  pb.light([0, y + 0.3, -0.55], 'wall', 0, undefined, { embedded: true, gate, aim: [0, -0.22, -1], cone: 70 });
  pb.soundLoop({ sound: 'coldOpenStatic', pos: [0.3, y + 0.18, -0.47], gain: 0.12, maxDist: 10, rate: 1.15, cutoff: 5200, reverb: 0.3, active: () => gate.on });
  registerFixture(pb, id, 'tv', marker(live, 0.302, y + 0.475, -0.502), on ? 1 : 0,
    value => { uOn.value = value; }, 8, value => { gate.on = value >= 0.5; });
  pb.solid(-0.41, y, -0.5, 0.41, y + 0.58, 0);
}

/**
 * `ud_tape_shelf`: a low walnut cabinet of videotapes, back on z = 0, facing -Z, `length` along x, with the lounge
 * CRT on top (`tv` names its fixture; `on`) and a stack of tapes beside it.
 */
function tapeShelf(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const L = numParam(p, 'length', 1.5);
  const D = 0.42;
  const H = 0.62;
  pb.add(slab(L, 0.025, D), f.walnut, at(0, H - 0.0125, -D / 2));
  pb.add(slab(L - 0.04, 0.02, D - 0.02), f.walnut, at(0, 0.32, -D / 2));
  pb.add(slab(L - 0.04, 0.02, D - 0.02), f.walnut, at(0, 0.05, -D / 2));
  pb.add(slab(L, 0.04, D - 0.04), m.black, at(0, 0.02, -D / 2 + 0.01));
  pb.add(slab(L - 0.04, H - 0.03, 0.012), f.woodDark, at(0, (H - 0.03) / 2, -0.006));
  for (const s of [-1, 1]) pb.add(slab(0.025, H, D), f.walnut, at(s * (L / 2 - 0.0125), H / 2, -D / 2));
  pb.add(slab(0.02, H - 0.06, D - 0.02), f.walnut, at(0, H / 2, -D / 2));
  const boxes: THREE.BufferGeometry[] = [];
  const spines = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const yb of [0.06, 0.33]) {
    let x = -L / 2 + 0.035;
    while (x < L / 2 - 0.06) {
      if (Math.abs(x) < 0.03) {
        x += 0.04;
        continue;
      }
      if (rng.chance(0.06)) {
        x += 0.05;
        continue;
      }
      const lean = rng.chance(0.1) ? rng.range(0.1, 0.25) : 0;
      const mx = at(x + 0.0125, yb + 0.095, -D + 0.08 + 0.0525, 0, 0, lean);
      boxes.push(placed(new THREE.BoxGeometry(0.025, 0.19, 0.105), mx));
      const mat = l.spines[rng.int(0, l.spines.length - 1)]!;
      const list = spines.get(mat) ?? [];
      list.push(placed(new THREE.BoxGeometry(0.02, 0.11, 0.002), mx.clone().multiply(at(0, 0.02, -0.0535))));
      spines.set(mat, list);
      x += 0.027 + (lean ? 0.02 : 0);
    }
  }
  addMerged(pb, boxes, l.vhs);
  for (const [mat, list] of spines) addMerged(pb, list, mat);
  for (let i = 0; i < 4; i++) pb.add(slab(0.105, 0.025, 0.19), i % 2 ? l.vhs : l.spines[i]!, at(L / 2 - 0.2, H + 0.0125 + i * 0.026, -D / 2, 0, rng.range(-0.2, 0.2), 0));
  pb.solid(-L / 2, 0, -D, L / 2, H, 0, 'metal');
  const tv = strParam(p, 'tv', '');
  if (tv) consoleTV(pb, f, H, tv, boolParam(p, 'on', true));
  else {
    crt(pb, m, f, { y: H, bracket: false, on: boolParam(p, 'on', true) });
    pb.solid(-0.25, H, -0.45, 0.25, H + 0.4, 0);
  }
  return pb.build();
}

// ------------------------------------------------------------------ the standing lamp

/** `ud_floor_lamp`: a standing lamp with a linen drum shade; a gated slot; `fixture` names its pull chain; `on`. */
function floorLamp(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const shadeY = 1.42;
  pb.add(lathe([[0, 0], [0.16, 0], [0.165, 0.015], [0.12, 0.04], [0.02, 0.05], [0, 0.05]], 24), f.brass, at(0, 0, 0));
  pb.add(new THREE.CylinderGeometry(0.012, 0.012, shadeY + 0.12, 10), f.brass, at(0, (shadeY + 0.12) / 2, 0));
  const drum = lathe([[0.2, 0], [0.205, 0.004], [0.17, 0.32], [0.165, 0.324]], 32);
  pb.add(drum, l.lampFabric, at(0, shadeY, 0));
  const glowMat = new THREE.MeshStandardMaterial({ name: 'ud-lamp-shade-glow', color: 0x2a2016, emissive: 0x6a4a26, emissiveIntensity: 1, roughness: 0.9, side: THREE.BackSide });
  const bulbMat = new THREE.MeshStandardMaterial({ name: 'ud-floor-bulb', color: 0x2a2620, emissive: 0xffc27a, emissiveIntensity: 3, roughness: 0.3 });
  const live = liveGroup(pb, `floor-lamp:${strParam(p, 'fixture', 'static')}`);
  const inner = new THREE.Mesh(drum, glowMat);
  inner.position.y = shadeY;
  inner.scale.setScalar(0.985);
  inner.userData['noShadow'] = true;
  live.add(inner);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), bulbMat);
  bulb.position.set(0, shadeY + 0.12, 0);
  bulb.userData['noShadow'] = true;
  live.add(bulb);
  for (let i = 0; i < 3; i++) pb.add(cylinderBetween(V(0, shadeY + 0.2, 0), V(Math.cos((i * 2 * PI) / 3) * 0.17, shadeY + 0.31, Math.sin((i * 2 * PI) / 3) * 0.17), 0.003, 5), f.brass);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.22, 5), f.brass);
  chain.position.set(0.09, shadeY + 0.02, 0);
  live.add(chain);
  const gate = { on: boolParam(p, 'on', true) };
  pb.light([0, shadeY + 0.05, 0], 'wall', 0, undefined, { embedded: true, aim: [0, -1, 0], gate, emissive: bulbMat, cone: 85, fill: true, optics: { near: 0.05, penumbra: 1 } });
  const setOn = (v: number): void => {
    gate.on = v >= 0.5;
    bulbMat.emissiveIntensity = gate.on ? 3 : 0;
    glowMat.emissiveIntensity = gate.on ? 1 : 0;
  };
  // The shade's own glow follows the switch with the bulb.
  pb.tick(() => {
    glowMat.emissiveIntensity = gate.on ? Math.min(1, bulbMat.emissiveIntensity / 3) : 0;
  });
  pb.solid(-0.17, 0, -0.17, 0.17, shadeY + 0.33, 0.17);
  const id = strParam(p, 'fixture', '');
  if (!id) {
    setOn(gate.on ? 1 : 0);
    return pb.build();
  }
  const node = marker(live, 0.09, shadeY - 0.1, 0);
  registerFixture(pb, id, 'lamp', node, gate.on ? 1 : 0, () => {}, 8, (v) => {
    setOn(v);
    // A tug on the chain: it swings a little each time.
    chain.rotation.z = v >= 0.5 ? 0.12 : -0.12;
  });
  return pb.build();
}

// ------------------------------------------------------------------ Katie's cabin

/**
 * `ud_cabin_bed`: a single cabin bed against the wall, back on z = 0, facing -Z, `length` along x, made with
 * hospital corners; a wood headboard at the `head` end and a wall shelf of books and a photo above it.
 */
function cabinBed(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const L = numParam(p, 'length', 2.0);
  const D = 0.92;
  const head = numParam(p, 'head', 1) < 0 ? -1 : 1;
  const top = 0.5;
  pb.add(rounded(L, 0.32, D, 0.02), f.cream, at(0, 0.2, -D / 2));
  pb.add(slab(L - 0.04, 0.06, D - 0.06), m.black, at(0, 0.03, -D / 2 + 0.03));
  for (const s of [-1, 1]) {
    pb.add(rounded(L / 2 - 0.1, 0.2, 0.02, 0.008), f.creamWorn, at(s * (L / 4), 0.2, -D - 0.005));
    pb.add(slab(0.2, 0.016, 0.02), m.steelBrushed, at(s * (L / 4), 0.25, -D - 0.018));
  }
  pb.add(rounded(L - 0.04, 0.14, D - 0.04, 0.04), f.mattress, at(0, 0.43, -D / 2));
  // Tight navy blanket with square folded corners, the sheet turned down over it, a squared pillow, a folded towel.
  pb.add(rounded(L - 0.32, 0.03, D + 0.0, 0.01), f.navyWool, at(-head * 0.15, top + 0.012, -D / 2));
  pb.add(slab(L - 0.34, 0.16, 0.012), f.navyWool, at(-head * 0.15, top - 0.07, -D - 0.006));
  pb.add(slab(0.012, 0.16, D + 0.02), f.navyWool, at(-head * (L / 2 + 0.006), top - 0.07, -D / 2));
  pb.add(rounded(0.3, 0.036, D + 0.01, 0.012), f.sheet, at(head * (L / 2 - 0.47), top + 0.016, -D / 2));
  pb.add(rounded(0.44, 0.1, 0.62, 0.035, 3), f.pillow, at(head * (L / 2 - 0.2), top + 0.06, -D / 2));
  pb.add(rounded(0.3, 0.05, 0.24, 0.02), f.mustard, at(-head * (L / 2 - 0.25), top + 0.05, -D / 2));
  pb.add(rounded(0.04, 0.95, D, 0.02), f.walnut, at(head * (L / 2 + 0.02), 0.475, -D / 2));
  pb.add(rounded(0.03, 0.25, D - 0.1, 0.01), f.wood, at(head * (L / 2 - 0.0), 0.75, -D / 2));
  // The shelf over the bed.
  const sy = 1.42;
  pb.add(slab(1.2, 0.025, 0.2), f.walnut, at(head * 0.25, sy, -0.1));
  for (const s of [-1, 1]) pb.add(slab(0.02, 0.12, 0.15), m.steelDark, at(head * 0.25 + s * 0.5, sy - 0.07, -0.075));
  let x = head * 0.25 - 0.55;
  for (let i = 0; i < 11; i++) {
    const w = rng.range(0.025, 0.05);
    const h = rng.range(0.17, 0.24);
    pb.add(slab(w, h, rng.range(0.12, 0.15)), l.spines[i % l.spines.length]!, at(x + w / 2, sy + 0.0125 + h / 2, -0.1));
    x += w + 0.003;
  }
  pb.add(slab(0.12, 0.16, 0.012), f.walnut, at(head * 0.25 + 0.2, sy + 0.095, -0.06, -0.15, 0, 0));
  pb.add(slab(0.09, 0.12, 0.002), f.photo[3]!, at(head * 0.25 + 0.2, sy + 0.097, -0.0675, -0.15, 0, 0));
  pb.add(lathe([[0, 0], [0.045, 0], [0.055, 0.08], [0, 0.08]], 14), l.terracotta, at(head * 0.25 + 0.38, sy + 0.0125, -0.1));
  for (let i = 0; i < 6; i++) pb.add(rounded(0.03, 0.12, 0.012, 0.005), l.plant, at(head * 0.25 + 0.38, sy + 0.14, -0.1, rng.range(-0.5, 0.5), (i * PI) / 3, rng.range(-0.5, 0.5)));
  pb.solid(-L / 2, 0, -D, L / 2, top + 0.05, 0, 'rubber');
  pb.solid(head > 0 ? L / 2 - 0.02 : -L / 2 - 0.04, 0, -D, head > 0 ? L / 2 + 0.04 : -L / 2 + 0.02, 0.95, 0);
  return pb.build();
}

/**
 * `ud_cabin_desk`: Katie's hobby desk, back on z = 0, facing -Z, `length` along x: a walnut top on a cream drawer
 * pedestal (`drawer` names the top drawer, which holds medical supplies), a desk lamp (`lamp`, `lampOn`), a cutting
 * mat left clear for the model, paint pots and tools, pinned blueprints and a chair.
 */
function cabinDesk(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  const L = numParam(p, 'length', 1.3);
  const D = 0.6;
  const top = 0.75;
  pb.add(rounded(L, 0.035, D, 0.01), f.walnut, at(0, top - 0.0175, -D / 2));
  const px = L / 2 - 0.22;
  pb.add(slab(0.42, top - 0.04, D - 0.04), f.cream, at(px, (top - 0.04) / 2, -D / 2));
  pb.add(slab(0.03, top - 0.04, D - 0.06), f.cream, at(-L / 2 + 0.03, (top - 0.04) / 2, -D / 2));
  pb.add(slab(L - 0.5, 0.3, 0.015), f.cream, at(-0.2, top - 0.2, -0.05));
  const drawerId = strParam(p, 'drawer', '');
  pb.add(slab(0.38, 0.17, 0.004), m.black, at(px, top - 0.14, -D + 0.017));
  drawer(pb, { x: px, y: top - 0.14, z: -D - 0.004, w: 0.39, h: 0.18, depth: D - 0.12, travel: 0.36, front: f.creamWorn, inside: f.lockerInside, handle: m.steelBrushed, ...(drawerId ? { fixture: drawerId, fill: fillSupplies(m, f) } : {}) });
  drawer(pb, { x: px, y: 0.3, z: -D - 0.004, w: 0.39, h: 0.4, depth: D - 0.12, travel: 0.3, front: f.creamWorn, inside: f.lockerInside, handle: m.steelBrushed });
  // The cutting mat, left clear in the middle for the model.
  const mat = at(-0.08, top + 0.0015, -0.3);
  pb.add(slab(0.46, 0.003, 0.32), l.mat, mat);
  for (let i = 1; i < 9; i++) pb.add(slab(0.002, 0.0005, 0.3), f.chalk, mat.clone().multiply(at(-0.23 + i * 0.05, 0.002, 0)));
  for (let i = 1; i < 6; i++) pb.add(slab(0.44, 0.0005, 0.002), f.chalk, mat.clone().multiply(at(0, 0.002, -0.16 + i * 0.053)));
  // Paint pots along the back, a jar of brushes, a craft knife, tweezers and a glue tube.
  l.pots.forEach((potMat, i) => {
    const x = -L / 2 + 0.1 + i * 0.045;
    pb.add(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 12), m.glass, at(x, top + 0.015, -0.06));
    pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12), potMat, at(x, top + 0.011, -0.06));
    pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 12), f.photoBorder, at(x, top + 0.034, -0.06));
  });
  pb.add(lathe([[0, 0], [0.03, 0], [0.032, 0.09], [0.029, 0.09], [0.027, 0.003], [0, 0.003]], 14), m.glass, at(0.22, top, -0.08));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2;
    pb.add(cylinderBetween(V(0.22 + Math.cos(a) * 0.01, top + 0.01, -0.08 + Math.sin(a) * 0.01), V(0.22 + Math.cos(a) * 0.035, top + 0.17, -0.08 + Math.sin(a) * 0.03), 0.003, 5), i % 2 ? f.woodDark : f.photoBorder);
  }
  pb.add(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8).rotateZ(PI / 2), f.plastic, at(0.25, top + 0.005, -0.35, 0, 0.4, 0));
  pb.add(slab(0.03, 0.002, 0.008), m.steelBrushed, at(0.25 + 0.07 * Math.cos(0.4), top + 0.005, -0.35 - 0.07 * Math.sin(0.4), 0, 0.4, 0));
  for (const s of [-1, 1]) pb.add(slab(0.11, 0.003, 0.004), m.steelBrushed, at(0.3, top + 0.003, -0.45 + s * 0.004, 0, -0.2 + s * 0.04, 0));
  pb.add(rounded(0.1, 0.02, 0.03, 0.009), f.photoBorder, at(0.12, top + 0.01, -0.48, 0, 0.6, 0));
  // Blueprints of the station pinned above the desk.
  for (let i = 0; i < 2; i++) {
    const bx = -0.25 + i * 0.42;
    const by = 1.38 + (i ? 0.06 : 0);
    const tilt = i ? 0.04 : -0.03;
    pb.add(slab(0.36, 0.26, 0.002), l.blueprint, at(bx, by, -0.002, 0, 0, tilt));
    for (let k = 0; k < 6; k++) pb.add(slab(rng.range(0.08, 0.28), 0.002, 0.001), f.chalk, at(bx + rng.range(-0.05, 0.05), by - 0.09 + k * 0.035, -0.0035, 0, 0, tilt));
    pb.add(new THREE.CircleGeometry(0.05, 16).rotateY(PI), f.chalk, at(bx + 0.08, by + 0.02, -0.0034, 0, 0, tilt));
    pb.add(new THREE.CircleGeometry(0.045, 16).rotateY(PI), l.blueprint, at(bx + 0.08, by + 0.02, -0.0036, 0, 0, tilt));
    pb.add(new THREE.SphereGeometry(0.006, 6, 4), f.sockPink, at(bx, by + 0.12, -0.006));
  }
  snapshot(pb, f, 0.35, 1.18, -0.002, 0.1, 0.12, -0.1, 4);
  const lampId = strParam(p, 'lamp', '');
  if (lampId) readingLamp(pb, m, f, { x: -L / 2 + 0.16, y: top, z: -0.12, desk: true, on: boolParam(p, 'lampOn', true), reach: 0.12, ...(lampId !== 'static' ? { fixture: lampId } : {}) });
  // The chair, pulled out a little.
  const chair = at(-0.12, 0, -D - 0.32, 0, PI + 0.12, 0);
  pb.add(rounded(0.44, 0.06, 0.42, 0.02), f.lockerOlive, chair.clone().multiply(at(0, 0.46, 0)));
  pb.add(rounded(0.42, 0.34, 0.04, 0.02), f.lockerOlive, chair.clone().multiply(at(0, 0.78, 0.2, -0.08, 0, 0)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pb.add(cylinderBetween(V(0, 0, 0), V(0, 0.44, 0), 0.012, 8), m.steelBrushed, chair.clone().multiply(at(sx * 0.19, 0, sz * 0.18)));
  for (const sx of [-1, 1]) pb.add(cylinderBetween(V(sx * 0.19, 0.45, 0.18), V(sx * 0.19, 0.95, 0.22), 0.01, 8), m.steelBrushed, chair);
  const c = new THREE.Vector3(0, 0, 0).applyMatrix4(chair);
  pb.solid(c.x - 0.23, 0, c.z - 0.23, c.x + 0.23, 0.5, c.z + 0.23, 'metal');
  pb.spot('sit_chair', c.x, 0, c.z, 0.12, 0.49);
  pb.solid(-L / 2, 0, -D, L / 2, top, 0, 'metal');
  return pb.build();
}

// C2. Local -Z is the working side of the galley counter.
function kitchenette(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  function panel(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0.009) {
    pb.add(rounded(w, h, d, r, 1), mat, at(x, y, z));
  }
  panel(f.woodDark, 0, 1.2, -0.033, 3.84, 2.4, 0.061);
  const medical = strParam(p, 'drawer', '');
  panel(f.plastic, 0, 0.44, -0.338, 3.78, 0.88, 0.64);
  panel(f.creamWorn, 0, 2.12, -0.227, 3.8, 0.77, 0.45);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.63;
    const side = i % 2 === 0 ? 1 : -1;
    if (medical && i === 0) {
      panel(f.petrol, x, 0.337, -0.68, 0.621, 0.544, 0.065, 0.019);
      drawer(pb, {
        x, y: 0.745, z: -0.717, w: 0.617, h: 0.24, depth: 0.38, travel: 0.39,
        front: f.cream, inside: f.lockerInside, handle: m.steelBrushed, fixture: medical, fill: fillSupplies(m, f),
      });
      panel(f.cream, x, 0.36, -0.72, 0.19, 0.19, 0.014);
      panel(f.redCross, x, 0.36, -0.731, 0.044, 0.14, 0.008);
      panel(f.redCross, x, 0.36, -0.732, 0.14, 0.044, 0.008);
    } else {
      panel(i === 5 ? f.cream : f.petrol, x, 0.465, -0.68, 0.621, 0.8, 0.065, 0.019);
    }
    panel(f.cream, x, 2.12, -0.464, 0.622, 0.752, 0.05, 0.015);
    for (const [y, z] of [[0.696, -0.74], [1.882, -0.517]] as const) {
      if (medical && i === 0 && y < 1) continue;
      const hx = x + side * 0.241;
      for (const dy of [-0.062, 0.062]) panel(f.brass, hx, y + dy, z + 0.014, 0.02, 0.02, 0.055);
      panel(f.brass, hx, y, z - 0.012, 0.02, 0.146, 0.025);
    }
    if (i === 5) snapshot(pb, f, x + 0.058, 0.575, -0.717, 0.198, 0.143, 0.113, 1);
  }
  pb.solid(-1.92, 0, -0.76, 1.92, 0.926, 0, 'metal');
  pb.solid(-1.92, 1.71, -0.52, 1.92, 2.51, 0);
  // Split the top around the basin so the curved tap pours into a real recess.
  panel(f.counter, -1.33, 0.903, -0.41, 1.18, 0.055, 0.72);
  panel(f.counter, 0.956, 0.903, -0.41, 1.928, 0.055, 0.72);
  panel(m.steelBrushed, -0.374, 0.903, -0.154, 0.736, 0.055, 0.208);
  panel(m.steelBrushed, -0.374, 0.903, -0.736, 0.736, 0.055, 0.068);
  panel(m.steelBrushed, -0.374, 0.876, -0.48, 0.736, 0.008, 0.449);
  pb.add(new THREE.CylinderGeometry(0.036, 0.036, 0.005, 16), f.rubber, at(-0.37, 0.883, -0.46));
  for (let i = 0; i < 8; i++) panel(f.chrome, 0.05 + i * 0.06, 0.934, -0.455, 0.017, 0.009, 0.43);
  pb.add(pipe([V(-0.38, 0.92, -0.156), V(-0.38, 1.21, -0.156), V(-0.38, 1.25, -0.36), V(-0.38, 1.18, -0.423)], 0.017), f.chrome);
  for (const s of [-1, 1]) panel(f.chrome, -0.38 + s * 0.126, 0.98, -0.16, 0.067, 0.106, 0.067, 0.026);
  // Kettle, coffee tins, hooks with mismatched mugs, dishcloth over the worktop.
  pb.add(lathe([[0, 0], [0.123, 0], [0.13, 0.035], [0.108, 0.224], [0.082, 0.25], [0, 0.25]], 24), m.steelBrushed, at(0.89, 0.932, -0.43));
  pb.add(new THREE.TorusGeometry(0.093, 0.015, 8, 18), f.plastic, at(1.006, 1.063, -0.43));
  panel(f.plastic, 0.89, 1.186, -0.43, 0.15, 0.032, 0.15, 0.016);
  pb.add(cylinderBetween(V(0.79, 1.09, -0.43), V(0.695, 1.17, -0.43), 0.033), m.steelBrushed);
  for (let i = 0; i < 3; i++) {
    const x = 0.57 + 0.28 * i;
    const mat = [l.ivory, l.dartRed, f.pics.sea][i]!;
    panel(f.brass, x, 1.529, -0.119, 0.014, 0.08, 0.126);
    pb.add(new THREE.TorusGeometry(0.036, 0.007, 6, 16), mat, at(x, 1.501, -0.136));
    pb.add(lathe([[0, 0], [0.049, 0], [0.053, 0.12], [0.046, 0.12], [0.045, 0.008], [0, 0.008]], 16), mat, at(x - 0.045, 1.359, -0.136, 0, 0, 0.27));
    pb.add(new THREE.CylinderGeometry(0.07, 0.07, 0.176, 16), mat, at(-1.19 - 0.194 * i, 1.02, -0.22));
    pb.add(new THREE.CylinderGeometry(0.074, 0.074, 0.018, 16), f.brass, at(-1.19 - 0.194 * i, 1.114, -0.22));
  }
  pb.add(drapedBlanket(0.31, 0.35, 0.39, rng), f.ticking, at(0.315, 0.94, -0.42));
  panel(f.amberGlow, 0, 1.718, -0.33, 3.52, 0.03, 0.063);
  pb.light([0, 1.64, -0.49], 'wall', 0, undefined, { embedded: true, aim: [0, -1, -0.44], cone: 75, fill: true });
  return pb.build();
}

function loungeCorner(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const l = lounge(m);
  pb.add(slab(3.36, 0.018, 2.86), f.curtainDark, at(0.05, 0.009, 0.29));
  // The throw rug's broad sea-green band stays visible across the dark carpet.
  for (const side of [-1, 1]) {
    for (const [offset, width, dye] of [[0.046, 0.015, f.ration], [0.131, 0.124, f.petrol], [0.221, 0.013, f.counter]] as const) {
      const w = 1.68 - offset, d = 1.43 - offset;
      pb.add(slab(width, 0.003, 2 * d + width), dye, at(0.05 + side * w, 0.021, 0.29));
      pb.add(slab(2 * w - width, 0.003, width), dye, at(0.05, 0.021, 0.29 + side * d));
    }
    const knot = slab(0.06, 0.002, 0.06);
    for (let i = -8; i <= 8; i++) pb.add(knot, f.ration, at(0.05 + i * 0.178, 0.025, 0.29 + side * 1.299, 0, PI / 4));
    for (let j = -7; j <= 7; j++) pb.add(knot, f.ration, at(0.05 + side * 1.549, 0.025, 0.29 + j * 0.178, 0, PI / 4));
  }
  pb.add(rounded(1.29, 0.07, 0.72, 0.031), f.wood, at(0, 0.431, 0));
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    pb.add(slab(0.059, 0.4, 0.059), f.woodDark, at(0.55 * s, 0.2, t * 0.265));
  }
  pb.solid(-0.645, 0, -0.36, 0.645, 0.466, 0.36, 'rubber');
  for (let i = 0; i < 3; i++) {
    const place = at(-0.23, 0.483 + i * 0.037, 0, 0, rng.range(-0.25, 0.25));
    pb.add(slab(0.218, 0.036, 0.302), l.spines[i]!, place);
    pb.add(slab(0.22, 0.028, 0.304), f.paper, place);
  }
  // An abandoned half sandwich and the last of the coffee beside the library books.
  pb.add(lathe([[0, 0], [0.036, 0], [0.052, 0.117], [0.047, 0.117], [0.031, 0.006], [0, 0.006]], 20), f.ceramic, at(0.34, 0.466, -0.08));
  pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.003, 20), f.leather, at(0.34, 0.503, -0.08));
  pb.add(new THREE.TorusGeometry(0.033, 0.007, 6, 12), f.ceramic, at(0.385, 0.532, -0.08));
  pb.add(lathe([[0, 0], [0.091, 0], [0.133, 0.015], [0.132, 0.019], [0.092, 0.005], [0, 0.005]], 28), f.ceramic, at(0.139, 0.467, 0.091));
  pb.add(new THREE.TorusGeometry(0.122, 0.002, 5, 32), f.petrol, at(0.139, 0.485, 0.091, PI / 2));
  const toast = new THREE.Shape();
  toast.moveTo(0, 0);
  toast.lineTo(0.115, 0);
  toast.lineTo(0, 0.115);
  toast.closePath();
  for (const [i, mat] of [f.cream, f.ration, f.cream].entries()) {
    const layer = new THREE.ExtrudeGeometry(toast, { depth: 0.012, bevelSegments: 1, bevelSize: 0.002, bevelThickness: 0.002 });
    pb.add(layer.rotateX(-PI / 2), mat, at(0.101, 0.475 + i * 0.016, 0.148, 0, 0.25 + i * 0.03));
  }
  for (let i = 0; i < 12; i++) {
    pb.add(new THREE.IcosahedronGeometry(rng.range(0.001, 0.004)), f.ration, at(rng.range(0.14, 0.2), 0.475, rng.range(0.034, 0.095)));
  }
  // Framed ship above the sofa and a small lending library beside it.
  coastPrint(pb, f, at(-2.233, 1.78, 0.64, 0, -PI / 2), 1.766, 'steamer');
  pb.add(slab(1.49, 2.06, 0.3), f.walnut, at(2.67, 1.03, 2.473));
  for (let j = 0; j < 6; j++) {
    const y = 0.1 + j * 0.325;
    pb.add(slab(1.49, 0.033, 0.302), f.wood, at(2.67, y, 2.33));
    for (let i = 0; i < 21; i++) {
      const h = rng.range(0.181, 0.30);
      const x = 2.013 + 0.065 * i;
      pb.add(slab(0.058, h, 0.202), l.spines[rng.int(0, 7)]!, at(x, y + 0.017 + h / 2, 2.278));
      pb.add(slab(0.048, 0.029, 0.006), f.paper, at(x, y + 0.047, 2.173));
      if (i % 3 !== j % 3) pb.add(slab(0.053, 0.009, 0.006), f.brass, at(x, y + h - 0.04, 2.173));
    }
  }
  pb.solid(1.925, 0, 2.17, 3.415, 2.06, 2.62, 'metal');
  // Ceiling fitting hangs between the ribs and clears the player.
  pb.add(new THREE.CylinderGeometry(0.29, 0.26, 0.091, 24), f.brass, at(0.88, 3.14, -0.86));
  pb.add(new THREE.CylinderGeometry(0.25, 0.23, 0.08, 24), f.amberGlow, at(0.88, 3.063, -0.86));
  pb.light([0.88, 2.99, -0.86], 'ceiling', 0, undefined, {
    embedded: true, aim: [-0.39, -0.82, 0.41], cone: 76, fill: { share: 0.78, ahead: 0.81 },
  });
  return pb.build();
}

function def(id: string, generate: (p: PieceParams, rng: Rng, m: Materials) => PieceOutput): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate };
}

export const UPPER_RESIDENTIAL_LOUNGE_PIECES: PieceDef[] = [
  def('ud_kitchenette', kitchenette),
  def('ud_lounge_corner', loungeCorner),
  def('ud_pool_table', poolTable),
  def('ud_billiard_lamp', billiardLamp),
  def('ud_lounge_sofa', loungeSofa),
  def('ud_beach_screen', beachScreen),
  def('ud_arcade_cabinet', arcadeCabinet),
  def('ud_dart_corner', dartCorner),
  def('ud_tape_shelf', tapeShelf),
  def('ud_floor_lamp', floorLamp),
  def('ud_cabin_bed', cabinBed),
  def('ud_cabin_desk', cabinDesk),
];
