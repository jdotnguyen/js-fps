/**
 * Upper Deck court (ep04-residential-court D2–D4). The gallery, inset furnishings and diffuser
 * share an origin at the centre of the court, on the main deck. The walls face local -Z.
 */
import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';
import { canvasTexture } from './upperIndustryShared.ts';
import { drapedBlanket, pillowGeometry, residentialFinish, rivets, roundOpening, snapshot } from './upperResidentialParts.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PIT = -0.45;
const GAL = 4;
const EDGE = 3.45;
const END = 5.5;
const RADIUS = 0.92;
const GUARD = 1.12;

function colour(name: string, color: number, roughness = 0.55, metalness = 0) {
  const mat = new THREE.MeshStandardMaterial({ name: 'ud-court-' + name, color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}

// Keep the runner's knots, borders and medallions on one surface. From the
// gallery the small repeats resolve into bands instead of overlapping planes.
function runner() {
  const w = 768, h = 1984;
  const map = canvasTexture(w, h, c => {
    const wine = '#9f422b', pine = '#27413d', wool = '#e7bd7c', rust = '#c86b3d';
    function rosette(x: number, y: number, r: number, dark: string, light: string) {
      c.save();
      c.translate(x, y);
      c.rotate(PI / 4);
      for (const [i, dye] of [dark, light, dark, rust, wool, pine].entries()) {
        const a = r * [0.7, 0.64, 0.6, 0.48, 0.35, 0.18][i]!;
        c.fillStyle = dye;
        c.fillRect(-a, -a, 2 * a, 2 * a);
        if (i === 2 || i === 3) c.rotate(PI / 4);
      }
      c.restore();
    }
    for (const [layer, dye] of [wine, wool, pine, rust, wool, wine, pine, wool, wine].entries()) {
      const d = [0, 8, 13, 70, 75, 81, 86, 91, 94][layer]!;
      c.fillStyle = dye;
      c.fillRect(d, d, w - d * 2, h - d * 2);
    }
    for (const x of [42, w - 42]) for (let y = 42; y < h - 30; y += 50) rosette(x, y, 25, wool, pine);
    for (const y of [42, h - 42]) for (let x = 96; x < w - 60; x += 48) rosette(x, y, 23, wool, pine);
    for (let j = -7; j <= 7; j++) {
      const y = h / 2 + j * 116;
      for (const x of [156, w - 156]) rosette(x, y, j % 2 ? 42 : 26, pine, wool);
      if (j % 2) {
        for (const dx of [-116, 116]) rosette(w / 2 + dx, y, 59, wool, pine);
      } else {
        rosette(w / 2, y, 132, wool, pine);
        for (const dx of [-170, 170]) rosette(w / 2 + dx, y, 34, pine, wool);
      }
    }
    for (let y = 0; y < h; y += 2) {
      c.fillStyle = y % 6 ? '#210d0c24' : '#ffdeb438';
      c.fillRect(0, y, w, 1);
    }
    c.fillStyle = '#36101720';
    for (let x = 0; x < w; x += 3) c.fillRect(x, 0, 1, h);
  }, [149, 65, 44]);
  return new THREE.MeshStandardMaterial({ name: 'ud-court-kilim', map, roughness: 0.98 });
}

function finish(m: Materials) {
  const red = colour('throw', 0xb93222, 0.94);
  red.normalMap = m.carpet.normalMap;
  red.side = THREE.DoubleSide;
  // The diffuser fills half the upper-gallery view. Keep its linear output below bloom even
  // directly above a fallback point light. The two pools still light the court independently.
  const diffuser = canvasTexture(256, 256, c => {
    const falloff = c.createRadialGradient(128, 128, 40, 128, 128, 175);
    falloff.addColorStop(0, '#fff5d5');
    falloff.addColorStop(1, '#cf9c6c');
    c.fillStyle = falloff;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#81562455';
    for (let i = 0; i < 256; i += 8) {
      c.fillRect(i, 0, 1, 256);
      c.fillRect(0, i, 256, 1);
    }
  }, [255, 223, 172]);
  const opal = new THREE.MeshBasicMaterial({ name: 'ud-court-opal', map: diffuser });
  opal.color.multiplyScalar(0.83);
  function vinyl(color: number, roughness: number) {
    const mat = colour('waxed-vinyl', color, roughness);
    mat.normalMap = m.vinylPanel.normalMap;
    mat.normalScale.setScalar(0.22);
    mat.roughnessMap = m.vinylPanel.roughnessMap;
    return mat;
  }
  const privacy = colour('reeded-glass', 0x614124, 0.21, 0.25);
  privacy.emissive.setHex(0xdf924d).multiplyScalar(0.36);
  return {
    ...residentialFinish(m), opal, privacy, red, runner: runner(),
    lightGreen: vinyl(0x63786b, 0.52), vinylLight: vinyl(0xb0a886, 0.4),
    green: colour('enamel', 0x24463f, 0.38, 0.18),
    honey: colour('seat', 0xc17d38, 0.43),
    leaf: colour('leaf', 0x406539, 0.34), rail: colour('teak', 0x9d5627, 0.27),
    spice: colour('spice', 0x903b27, 0.89),
  };
}
type Finish = ReturnType<typeof finish>;
const finishes = new WeakMap<Materials, Finish>();
function palette(m: Materials) {
  let f = finishes.get(m);
  if (!f) finishes.set(m, f = finish(m));
  return f;
}

// One placement helper for repeated trim. Corners and railing runs use the same frame as their decks.
function kit(pb: PieceBuilder, frame = new THREE.Matrix4()) {
  function put(g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) {
    pb.add(g, mat, frame.clone().multiply(at(x, y, z, 0, ry)));
  }
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    put(r ? rounded(w, h, d, r, 1) : slab(w, h, d), mat, x, y, z);
  }
  function rod(mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, radius: number) {
    pb.add(cylinderBetween(a, b, radius, 8), mat, frame);
  }
  return { put, box, rod };
}

function courtFloor(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { box, put } = kit(pb);
  box(f.grout, 0, -0.067, 0, 4, 0.124, 4);
  const tile = new THREE.PlaneGeometry(0.497, 0.497).rotateX(-PI / 2);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const worn = rng.chance(0.19);
    const mat = (i + j) % 2 ? worn ? f.vinylDark : f.lightGreen : worn ? f.vinylLight2 : f.vinylLight;
    put(tile, mat, i * 0.5 - 1.75, 0, j * 0.5 - 1.75);
  }
  pb.solid(-2, -0.15, -2, 2, 0, 2, 'rubber');
  pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
  pb.nav(0, 0, 0);
  return pb.build();
}

function inset(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  kit(pb).box(palette(m).wood, 0, PIT - 0.06, 0, 4, 0.12, 4);
  pb.solid(-2, PIT - 0.12, -2, 2, PIT, 2, 'rubber');
  pb.socket('floor_center', [0, PIT, 0], [0, 0, -1], 'floor');
  pb.nav(0, PIT, 0);
  return pb.build();
}

function lamp(pb: PieceBuilder, f: Finish, frame: THREE.Matrix4) {
  const { box, rod, put } = kit(pb, frame);
  box(f.brass, 0, 0, 0, 0.24, 0.42, 0.06, 0.028);
  box(f.amberGlow, 0, 0, -0.087, 0.178, 0.34, 0.13, 0.06);
  for (const x of [-0.056, 0, 0.056]) rod(f.green, V(x, -0.175, -0.159), V(x, 0.175, -0.159), 0.006);
  for (const y of [-0.15, -0.05, 0.05, 0.15]) {
    put(new THREE.TorusGeometry(0.106, 0.007, 5, 14, PI).rotateX(-PI / 2), f.green, 0, y, -0.06);
  }
}

function wall(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { box } = kit(pb);
  box(f.cream, 0, 3.6, -1.89, 4, 7.26, 0.2);
  box(f.green, 0, 0.56, -1.773, 4, 1.12, 0.04);
  box(m.steelBrushed, 0, 0.075, -1.745, 4, 0.15, 0.026);
  box(f.brass, 0, 1.114, -1.742, 4, 0.023, 0.025);
  for (const x of [-1.93, 1.93]) box(f.creamWorn, x, 1.83, -1.72, 0.135, 3.66, 0.15, 0.018);
  for (const y of [1.18, 3.18]) rivets(pb, f.brass, -1.8, 1.8, y, -1.787, 0.26);
  // A pair of borrowed lights under each gallery. The raised jambs, reeded
  // panes and slatted shades fit inside the existing wall collision envelope.
  for (const x of [-0.97, 0.5]) {
    box(f.walnut, x, 2.01, -1.768, 1.45, 1.44, 0.08, 0.038);
    box(f.brass, x, 2.01, -1.729, 1.35, 1.34, 0.058, 0.027);
    box(f.rubber, x, 2.01, -1.7, 1.28, 1.27, 0.026, 0.012);
    box(f.privacy, x, 2.01, -1.685, 1.22, 1.21, 0.014);
    for (let i = -7; i <= 7; i++) box(f.green, x + 0.08 * i, 2.01, -1.674, 0.009, 1.2, 0.009);
    for (let j = 0; j < (x < 0 ? 6 : 3); j++) {
      box(f.wood, x, 2.57 - j * 0.093, -1.664, 1.24, 0.065, 0.026);
    }
    box(f.green, x, 1.84, -1.664, 1.26, 0.043, 0.027);
  }
  box(f.wood, -0.235, 1.285, -1.73, 3.06, 0.077, 0.154, 0.013);
  for (const y of [3.03, 3.44]) box(f.wood, 0, y, -1.759, 4, 0.049, 0.067);
  lamp(pb, f, at(1.56, 2.26, -1.77, 0, PI));
  pb.solid(-2, 0, -2, 2, 7.2, -1.65);
  return pb.build();
}

// The existing glass tile supplies collision, glass and acoustic portals. This frame wraps both reveals.
function windows(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { box } = kit(pb);
  box(f.green, 0, 0.32, -0.125, 3.992, 0.64, 0.35);
  box(f.cream, 0, 0.692, -0.125, 3.992, 0.118, 0.39, 0.014);
  box(f.cream, 0, 2.61, -0.125, 3.992, 0.25, 0.39, 0.014);
  box(f.wood, 0, 0.654, 0.068, 3.99, 0.056, 0.125, 0.02);
  for (const x of [-1.918, -0.65, 0.65, 1.918]) {
    box(f.cream, x, 1.62, -0.125, Math.abs(x) > 1 ? 0.16 : 0.09, 1.76, 0.37, 0.014);
  }
  for (const x of [-1.27, 0, 1.27]) {
    const half = x === 0 ? 0.61 : 0.58;
    roundOpening(pb, f.cream, x - half, x + half, 0.74, 2.49, -0.125, 0.175, 0.361);
  }
  for (const y of [0.69, 2.56]) rivets(pb, f.brass, -1.9, 1.9, y, -0.32, 0.22);
  lamp(pb, f, at(-1.92, 2.34, -0.324));
  return pb.build();
}

function canopy(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { box, rod } = kit(pb);
  box(f.rubber, 0, 6.89, 0, 8.42, 0.13, 11.85, 0.06);
  const pane = rounded(0.968, 0.08, 0.918, 0.012, 1);
  // Bring the mullions forward so the luminous panes stay separate at a grazing angle.
  for (let i = -3; i <= 3; i++) box(f.green, i * 1.01, 6.745, 0, 0.045, 0.056, 11.56);
  for (let j = -5; j <= 5; j++) box(f.brass, 0, 6.743, j * 0.96, 8.1, 0.058, 0.044);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) {
    const dead = (i === 2 && j === 5) || (i === 3 && j === 6);
    pb.add(pane, dead ? f.plastic : f.opal, at((i - 3.5) * 1.01, 6.795, (j - 5.5) * 0.96));
  }
  for (const s of [-1, 1]) {
    box(f.cream, s * 4.13, 6.81, 0, 0.18, 0.18, 11.78, 0.05);
    box(f.cream, 0, 6.81, s * 5.835, 8.12, 0.18, 0.15, 0.05);
    for (const x of [4.52, 4.75]) rod(f.creamWorn, V(s * x, 6.83, -7.6), V(s * x, 6.83, 7.6), 0.068);
    for (let i = -7; i <= 7; i += 2) box(f.brass, s * 4.635, 6.85, i, 0.42, 0.21, 0.042);
    for (const z of [-3, 0, 3]) {
      box(f.creamWorn, s * 4.04, 6.904, z, 0.61, 0.26, 1.06, 0.035);
      box(f.plastic, s * 4.26, 6.737, z, 0.22, 0.13, 0.91);
      for (let j = -5; j <= 5; j++) box(f.brass, s * 4.26, 6.666, z + j * 0.081, 0.228, 0.03, 0.016);
    }
    pb.light([0, 6.7, s * 2.65], 'ceiling', 0, undefined, {
      embedded: true, aim: [0, -1, 0], cone: 76, fill: { share: 0.83, ahead: 0.65 },
    });
  }
  return pb.build();
}


// Leave a game in progress and the cup clear of the board.
function chess(pb: PieceBuilder, f: Finish, frame: THREE.Matrix4) {
  const { box, put } = kit(pb, frame);
  box(f.walnut, 0, 0.011, 0, 0.474, 0.022, 0.474, 0.005);
  const square = new THREE.PlaneGeometry(0.055, 0.055).rotateX(-PI / 2);
  const position = ['r.b.k..r', 'ppp..ppp', '..n.....', '...pp...', '...P.P..', '..N.Q...', 'PPP...PP', 'R.B..RK.'];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const x = (i - 3.5) * 0.055;
    const z = (j - 3.5) * 0.055;
    put(square, (i + j) % 2 ? f.woodDark : f.cream, x, 0.024, z);
    const piece = position[j]![i]!;
    if (piece === '.') continue;
    const type = piece.toLowerCase();
    const mat = piece === type ? f.plastic : f.counter;
    const h = type === 'p' ? 0.027 : type === 'k' || type === 'q' ? 0.056 : 0.04;
    put(lathe([[0.018, 0], [0.018, 0.006], [0.011, 0.012], [0.006, h - 0.006], [0.014, h], [0, h]], 10), mat, x, 0.024, z);
    if (type === 'r') box(mat, x, h + 0.03, z, 0.03, 0.012, 0.03);
    else put(new THREE.SphereGeometry(0.011, 8, 6), mat, x, h + 0.032, z);
    if (type === 'k') {
      box(mat, x, h + 0.049, z, 0.005, 0.022, 0.005);
      box(mat, x, h + 0.053, z, 0.016, 0.005, 0.005);
    }
  }
  put(lathe([[0, 0], [0.035, 0], [0.045, 0.098], [0.041, 0.098], [0.034, 0.018], [0, 0.018]], 16), f.ceramic, 0.37, 0, 0.09);
  put(new THREE.TorusGeometry(0.031, 0.006, 6, 14), f.ceramic, 0.418, 0.05, 0.09);
}

function seating(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { put, box, rod } = kit(pb);
  // Two inset floor tiles meet at z=0. Close the open sides below the main deck.
  for (const s of [-1, 1]) {
    box(f.creamWorn, s * 1.985, -0.23, 0, 0.03, 0.46, 8);
    box(f.creamWorn, 0, -0.23, s * 3.985, 3.94, 0.46, 0.03);
  }
  for (let i = 0; i < 3; i++) {
    const x = 1.25 + (i + 0.5) * 0.25;
    const top = PIT + 0.15 * (i + 1);
    box(f.creamWorn, x, (top + PIT) / 2, 0, 0.25, top - PIT, 1.9);
    box(f.vinylLight, x, top - 0.01, 0, 0.25, 0.021, 1.88);
    box(f.brass, x - 0.12, top, 0, 0.025, 0.012, 1.89);
    pb.solid(x - 0.125, PIT, -0.95, x + 0.125, top, 0.95, 'rubber');
  }

  // Ribbed backs follow the same tangent as the timber edging, including the curved corners.
  function banquette(x: number, z: number, yaw: number, width: number, corner = false) {
    const run = kit(pb, at(x, 0, z, 0, yaw));
    run.box(f.walnut, 0, -0.265, -0.35, width, 0.35, 0.62, 0.018);
    run.box(f.cream, 0, 0.038, -0.057, width, 0.79, 0.1, 0.014);
    run.box(f.brass, 0, 0.066, -0.006, width, 0.026, 0.014);
    const studs = Math.ceil(width / 0.25);
    const head = new THREE.SphereGeometry(0.012, 6, 3);
    for (let i = 0; i < studs; i++) {
      const sx = width * ((i + 0.5) / studs - 0.5);
      for (const sy of [0.13, 0.35]) run.put(head, f.brass, sx, sy, -0.004);
    }
    run.box(f.rail, 0, 0.443, -0.082, width + 0.012, 0.062, 0.165, 0.024);
    if (!corner) run.box(f.honey, 0, -0.045, -0.42, width, 0.166, 0.574, 0.055);
    const n = Math.ceil(width / 0.196);
    const pad = rounded(width / n * (corner ? 0.84 : 0.997), 0.475, 0.17, 0.038, 1);
    for (let i = 0; i < n; i++) run.put(pad, f.honey, width * ((i + 0.5) / n - 0.5), 0.196, -0.184);
  }
  banquette(-2, 0, -PI / 2, 6.5);
  pb.solid(-2, PIT, -3.25, -1.29, 0.47, 3.25, 'rubber');
  for (const s of [-1, 1]) {
    banquette(2, s * 2.1, PI / 2, 2.3);
    banquette(0, 4 * s, s === 1 ? 0 : PI, 2.5);
    pb.solid(1.29, PIT, s * 2.1 - 1.15, 2, 0.47, s * 2.1 + 1.15, 'rubber');
    pb.solid(-2, PIT, s * 3.625 - 0.375, 2, 0.47, s * 3.625 + 0.375, 'rubber');
    for (const t of [-1, 1]) {
      const cx = t * 1.25;
      const cz = s * 3.25;
      for (let i = 0; i < 6; i++) {
        const a = (i + 0.5) * PI / 12;
        banquette(cx + t * 0.75 * Math.sin(a), cz + s * 0.75 * Math.cos(a), Math.atan2(t * Math.sin(a), s * Math.cos(a)), 0.2, true);
      }
      const wedge = new THREE.CylinderGeometry(0.61, 0.61, 0.16, 10, 1, false, Math.atan2(t, s) - PI / 4, PI / 2);
      put(wedge, f.honey, cx, -0.044, cz);
      put(wedge.clone().scale(1, 2.1, 1), f.walnut, cx, -0.28, cz);
    }
    const z = s * 1.72;
    put(lathe([[0.34, 0], [0.34, 0.034], [0.12, 0.067], [0.085, 0.1], [0.085, 0.39], [0.24, 0.465]], 24), f.walnut, 0, PIT, z);
    put(new THREE.CylinderGeometry(0.55, 0.535, 0.064, 40), f.wood, 0, 0.043, z);
    put(new THREE.TorusGeometry(0.545, 0.007, 6, 40).rotateX(PI / 2), f.brass, 0, 0.054, z);
    pb.solid(-0.52, PIT, z - 0.52, 0.52, 0.075, z + 0.52, 'rubber');
    pb.add(pillowGeometry(0.49, 0.18, 0.49, rng), s > 0 ? f.mustard : f.sheet, at(-0.82, 0.215, s * 3.56, -s * 1.05, 0.1));
    pb.add(pillowGeometry(0.44, 0.21, 0.44, rng), s > 0 ? f.sheet : f.quilt,
      at(s > 0 ? -0.43 : 1.15, 0.21, s * 3.49, -s * 0.85, s * 0.26, 0.18));
  }
  chess(pb, f, at(-0.05, 0.077, -1.72, 0, 0.21));
  put(lathe([[0, 0], [0.082, 0], [0.08, 0.13], [0.042, 0.18], [0.047, 0.21]], 16), f.ceramic, 0.16, 0.077, 1.72);
  for (let i = 0; i < 9; i++) {
    const flower = V(0.16 + rng.range(-0.12, 0.12), rng.range(0.4, 0.56), 1.72 + rng.range(-0.11, 0.11));
    rod(f.leaf, V(0.16, 0.255, 1.72), flower, 0.003);
    pb.add(new THREE.IcosahedronGeometry(0.032), f.sockYellow, at(flower.x, flower.y, flower.z));
  }
  for (let i = 0; i < 3; i++) {
    const book = kit(pb, at(-0.18, 0.091 + i * 0.03, 1.78, 0, rng.range(-0.28, 0.28)));
    book.box(i === 1 ? f.spice : f.green, 0, 0, 0, 0.24, 0.03, 0.17);
    book.box(f.paper, 0, 0, 0, 0.242, 0.022, 0.172);
  }
  pb.add(drapedBlanket(0.78, 0.405, 0.32, rng), f.red, at(-1.68, 0.03, -1.48, 0, -PI / 2));
  box(f.spice, 0, PIT + 0.006, 0, 2.45, 0.012, 6.32);
  put(new THREE.PlaneGeometry(2.45, 6.32, 4, 10).rotateX(-PI / 2), f.runner, 0, PIT + 0.016, 0);
  return pb.build();
}


// Solid brass figures, read from the -Z side. Use rounded strokes so they catch light at a grazing angle.
const digits = [
  '10,8 7,10 3,10 0,8 0,2 3,0 7,0 10,2 10,8', '2,8 5,10 5,0 2,0 8,0',
  '0,8 3,10 7,10 10,8 10,6 0,0 10,0', '0,9 3,10 8,10 10,8 8,6 5,5 8,5 10,3 9,1 6,0 2,0 0,1',
  '8,0 8,10 0,3 10,3', '10,10 1,10 0,5 4,6 8,6 10,4 10,2 7,0 3,0 0,1',
  '9,9 7,10 4,10 0,7 0,2 3,0 7,0 10,2 10,4 7,6 4,6 0,4', '0,10 10,10 3,0',
  '5,5 1,6 1,9 4,10 7,10 9,9 9,6 5,5 0,4 0,1 4,0 7,0 10,1 10,4 5,5',
  '1,0 5,0 10,4 10,8 7,10 3,10 0,8 0,6 3,4 7,4 10,6',
];

function cabin(pb: PieceBuilder, f: Finish, frame: THREE.Matrix4, n: number) {
  const { box, rod, put } = kit(pb, frame);
  box(f.creamWorn, 0, 1.31, -0.042, 1.31, 2.62, 0.125, 0.057);
  box(f.rubber, 0, 1.27, -0.108, 1.16, 2.54, 0.052, 0.024);
  box(f.green, 0, 1.06, -0.139, 1.09, 2.1, 0.048, 0.022);
  box(f.amberGlow, 0, 2.335, -0.136, 1.06, 0.327, 0.018, 0.008);
  for (let i = -11; i <= 11; i++) box(f.brass, i * 0.045, 2.334, -0.15, 0.009, 0.33, 0.015);
  box(f.brass, 0.417, 1, -0.168, 0.079, 0.255, 0.017, 0.008);
  rod(f.brass, V(0.417, 1.05, -0.17), V(0.417, 1.05, -0.25), 0.023);
  rod(f.brass, V(0.417, 1.05, -0.25), V(0.252, 1.05, -0.25), 0.018);
  for (const y of [0.23, 1.03, 1.89]) box(f.brass, -0.55, y, -0.16, 0.038, 0.115, 0.038, 0.015);
  for (const [i, digit] of [...String(n)].entries()) {
    const path = digits[Number(digit)]!.split(' ').map(pair => {
      const [x, y] = pair.split(',').map(Number);
      return V((1 - i) * 0.125 + (5 - x!) * 0.009, 1.58 + y! * 0.015, -0.174);
    });
    for (let j = 1; j < path.length; j++) rod(f.brass, path[j - 1]!, path[j]!, 0.011);
  }
  lamp(pb, f, frame.clone().multiply(at(-0.89, 1.97, -0.03)));
  if (n % 3 === 0) {
    const cards = new PieceBuilder();
    snapshot(cards, f, 0.88, 1.48, -0.015, 0.22, 0.16, 0.07, 1);
    snapshot(cards, f, 0.94, 1.68, -0.015, 0.19, 0.17, -0.1, 0);
    cards.object.applyMatrix4(frame);
    pb.object.add(cards.object);
  } else if (n % 3 === 1) {
    box(f.walnut, 0.91, 1.55, -0.027, 0.38, 0.48, 0.047);
    box(f.cream, 0.91, 1.55, -0.052, 0.34, 0.44, 0.009);
    put(new THREE.CircleGeometry(0.127, 22).rotateY(PI), f.pics.sea, 0.91, 1.55, -0.06);
    box(f.cream, 0.91, 1.51, -0.064, 0.17, 0.02, 0.005);
    rod(f.cream, V(0.91, 1.52, -0.065), V(0.91, 1.64, -0.065), 0.006);
  }
}

function upperWalls(pb: PieceBuilder, f: Finish) {
  let number = 214;
  for (const s of [-1, 1]) {
    const yaw = s > 0 ? 0 : PI;
    const side = s * PI / 2;
    const { box } = kit(pb);
    // Full backing across the two lower corridors prevents seeing into their ceiling plenums.
    box(f.cream, s * 5.74, 5.22, 0, 0.2, 4.04, 15.6);
    box(f.cream, 0, 5.57, s * 7.67, 11.35, 3.34, 0.18);
    pb.solid(s * 5.58 - 0.16, 4, -7.72, s * 5.58 + 0.16, 7.2, 7.72);
    pb.solid(-5.7, 4, s * 7.5 - 0.15, 5.7, 7.2, s * 7.5 + 0.15);
    for (const z of [-6, -3, 0, 3, 6]) cabin(pb, f, at(s * 5.64, GAL, -s * z, 0, side), number++);
    for (const x of [-3.6, 0, 3.6]) cabin(pb, f, at(-s * x, GAL, -s * 7.58, 0, yaw + PI), number++);
    box(f.green, s * 5.625, 4.08, 0, 0.04, 0.16, 15.15);
    box(f.green, 0, 4.08, s * 7.57, 11.24, 0.16, 0.04);
    for (const z of [-4.5, -1.5, 1.5, 4.5]) {
      box(f.creamWorn, s * 5.57, 5.52, z, 0.15, 3.04, 0.16, 0.025);
      box(f.creamWorn, s * 5.18, 6.85, z, 0.9, 0.21, 0.16, 0.024);
    }
    // Finned radiators occupy the slim space between transoms. The return
    // pipes run above the skirting, within the depth of a door handle.
    const end = kit(pb, at(0, GAL, s * 7.58, 0, yaw));
    for (const x of [-1.8, 1.8]) {
      for (const y of [0.23, 0.84]) end.rod(f.brass, V(x - 0.55, y, -0.11), V(x + 0.55, y, -0.11), 0.027);
      end.rod(f.brass, V(x - 0.54, 0, -0.11), V(x - 0.54, 0.84, -0.11), 0.018);
      for (let j = -5; j <= 5; j++) end.box(f.green, x + j * 0.083, 0.535, -0.11, 0.056, 0.699, 0.149, 0.024);
    }
    // A painted cork ring, with the rope held off the rim at the lashings.
    const ring = kit(pb, at(s * 1.82, GAL + 1.71, s * 7.4, 0, yaw));
    ring.put(new THREE.TorusGeometry(0.333, 0.082, 10, 36), f.pin, 0, 0, 0);
    ring.put(new THREE.TorusGeometry(0.458, 0.012, 5, 36), f.counter, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + i * PI / 2;
      ring.put(new THREE.TorusGeometry(0.333, 0.088, 10, 5, 0.44).rotateZ(a - 0.22), f.sheet, 0, 0, 0);
      ring.rod(f.counter, V(0.404 * Math.cos(a), 0.404 * Math.sin(a), 0), V(0.458 * Math.cos(a), 0.458 * Math.sin(a), 0), 0.02);
    }
    ring.box(f.brass, 0, 0.31, 0.09, 0.053, 0.038, 0.19);
  }
}

function libraryLamp(pb: PieceBuilder, f: Finish) {
  const { box, put } = kit(pb);
  const x = -2.18, z = 4.67;
  put(lathe([[0, 0], [0.118, 0], [0.118, 0.021], [0.062, 0.048], [0.094, 0.128],
    [0.076, 0.198], [0.024, 0.241], [0.024, 0.392]], 20), f.brass, x, 1.423, z);
  put(new THREE.CylinderGeometry(0.122, 0.187, 0.236, 24), f.amberGlow, x, 1.852, z);
  for (const [r, y] of [[0.122, 1.97], [0.187, 1.734]] as const)
    put(new THREE.TorusGeometry(r, 0.009, 5, 24).rotateX(PI / 2), f.brass, x, y, z);
  pb.light([x + 0.21, 1.795, z], 'wall', 0, undefined, {
    embedded: true, aim: [0.23, -0.72, -0.65], cone: 80, fill: { share: 0.49, ahead: 0.12 },
    optics: { decay: 1.35, penumbra: 0.84 },
  });
  box(f.walnut, -2.24, 1.695, 3.92, 0.082, 0.544, 0.731, 0.024);
  const print = new PieceBuilder();
  snapshot(print, f, 0, 0, 0, 0.637, 0.454, 0, 1);
  print.object.applyMatrix4(at(-2.195, 1.695, 3.92, 0, -PI / 2));
  pb.object.add(print.object);
}

/** The two low corridors off the court. Door faces take the court's reeded
 * transoms but leave the latch, sliding leaves and room plates exposed. */
function hallway(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  for (const [x, side] of [[-8, -1], [0, -1], [8, -1], [8, 1]] as const) {
    const { box } = kit(pb, at(x, 0, side * 1.75, 0, side < 0 ? PI : 0));
    box(f.walnut, 0, 2.92, -0.034, 3.94, 0.432, 0.076);
    box(f.privacy, 0, 2.917, -0.076, 3.71, 0.288, 0.02);
    for (let j = -10; j <= 10; j++) {
      box(f.green, j * 0.175, 2.917, -0.094, j % 3 ? 0.016 : 0.04, 0.31, 0.022);
    }
    for (const y of [2.736, 3.096]) box(f.brass, 0, y, -0.086, 3.94, 0.019, 0.027);
    for (const s of [-1, 1]) {
      box(f.green, s * 1.642, 0.5, -0.026, 0.7, 1, 0.061);
      box(f.rail, s * 1.642, 1, -0.044, 0.71, 0.071, 0.084);
      box(f.brass, s * 1.642, 0.101, -0.06, 0.71, 0.037, 0.022);
      box(f.wood, s * 1.94, 1.36, -0.051, 0.107, 2.72, 0.095);
      box(f.brass, s * 1.94, 1.36, -0.103, 0.021, 2.72, 0.014);
    }
  }
  // Unbroken wall bays between doors, including the bench by Security.
  for (const [x, side] of [[-16, -1], [-12, -1], [-4, -1], [4, -1], [12, -1], [12, 1]] as const) {
    const { box } = kit(pb, at(x, 0, side * 1.75, 0, side < 0 ? PI : 0));
    box(f.green, 0, 0.505, -0.033, 3.98, 0.992, 0.071);
    box(f.rail, 0, 1, -0.068, 3.98, 0.075, 0.08);
    box(f.brass, 0, 0.104, -0.074, 3.98, 0.031, 0.024);
    for (let i = -3; i <= 3; i++) box(f.walnut, i * 0.5, 0.55, -0.071, 0.028, 0.82, 0.026);
    box(f.wood, 0, 2.405, -0.057, 3.985, 0.123, 0.118);
    for (const dx of [-1.91, 1.91]) lamp(pb, f, at(x + dx, 2.067, side * 1.673, 0, side < 0 ? PI : 0));
  }

  // Sorting rack over the waiting bench. Envelopes sit behind the brass lips.
  const { box } = kit(pb, at(12, 0, 1.653));
  box(f.walnut, 0, 1.717, 0, 1.85, 1.08, 0.152);
  box(f.green, 0, 1.717, -0.08, 1.765, 1.006, 0.02);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.35;
    box(f.wood, x + 0.174, 1.717, -0.122, 0.022, 1, 0.088);
    for (let j = 0; j < 4; j++) {
      const y = 1.226 + j * 0.248;
      box(f.wood, x, y, -0.127, 0.35, 0.035, 0.111);
      box(f.brass, x, y + 0.045, -0.176, 0.308, 0.066, 0.016);
      box(f.paper, x, y + 0.045, -0.186, 0.118, 0.032, 0.006);
      if ((i * i + 3 * j + i) % 5 < 2) {
        pb.add(slab(0.272, 0.144, 0.01), j % 2 ? f.paper : f.noteYellow,
          at(12 + x, y + 0.112, 1.52, 0.19, 0, i * 0.044));
      }
    }
  }
  return pb.build();
}

function gallery(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { box, rod, put } = kit(pb);
  const deck = new THREE.Shape();
  deck.moveTo(-5.8, -7.8);
  deck.lineTo(5.8, -7.8);
  deck.lineTo(5.8, 7.8);
  deck.lineTo(-5.8, 7.8);
  deck.closePath();
  // The aperture's SW corner stays square to receive the stair. Start just east of that opening.
  const rim = [V(-2, GAL, END), V(EDGE - RADIUS, GAL, END)];
  for (const [x, z, start] of [[1, 1, PI / 2], [1, -1, 0], [-1, -1, -PI / 2]] as const) {
    for (let i = 0; i <= 8; i++) {
      if (start === PI / 2 && i === 0) continue;
      const a = start - i * PI / 16;
      rim.push(V(x * (EDGE - RADIUS) + RADIUS * Math.cos(a), GAL, z * (END - RADIUS) + RADIUS * Math.sin(a)));
    }
  }
  rim.push(V(-EDGE, GAL, END));
  deck.holes.push(new THREE.Path(rim.map(p => new THREE.Vector2(p.x, p.z))));
  put(new THREE.ExtrudeGeometry(deck, { depth: 0.27, bevelEnabled: false }).rotateX(PI / 2), f.creamWorn, 0, GAL, 0);
  // Continue the checker vinyl upstairs, ending each run under the raised toe rail.
  const tile = new THREE.PlaneGeometry(0.496, 0.496).rotateX(-PI / 2);
  for (let i = -11; i < 11; i++) for (let j = -15; j < 15; j++) {
    const x = (i + 0.5) / 2, z = (j + 0.5) / 2;
    if (Math.abs(x) < EDGE && Math.abs(z) < END) continue;
    put(tile, (i + j) % 2 ? f.lightGreen : f.vinylLight, x, GAL + 0.006, z);
  }
  for (const s of [-1, 1]) {
    pb.solid(-5.8, 3.73, s * 6.65 - 1.15, 5.8, GAL, s * 6.65 + 1.15, 'rubber');
    pb.solid(s * 4.625 - 1.175, 3.73, -END, s * 4.625 + 1.175, GAL, END, 'rubber');
    for (const z of [-3.65, 5.35]) {
      const x = s * 4.7;
      box(f.cream, x, 1.85, z, 0.23, 3.74, 0.23, 0.05);
      box(f.green, x, 0.56, z, 0.25, 1.12, 0.25, 0.035);
      pb.solid(x - 0.12, 0, z - 0.12, x + 0.12, 3.73, z + 0.12);
    }
    put(new THREE.CylinderGeometry(0.205, 0.23, 0.07, 20), f.brass, 0, 3.69, s * 6.57);
    put(new THREE.CylinderGeometry(0.196, 0.17, 0.068, 20), f.opal, 0, 3.63, s * 6.57);
    pb.light([0, 3.54, s * 6.57], 'ceiling', 0, undefined, {
      embedded: true, aim: [0, -1, 0], cone: 80, fill: { share: 0.65, ahead: 0.74 },
    });
  }
  for (let i = 1; i < rim.length; i++) {
    const a = rim[i - 1]!;
    const b = rim[i]!;
    const mid = a.clone().lerp(b, 0.5);
    const len = a.distanceTo(b);
    const beam = kit(pb, at(mid.x, GAL, mid.z, 0, Math.atan2(a.z - b.z, b.x - a.x)));
    beam.box(f.cream, 0, -0.17, 0, len + 0.012, 0.36, 0.09);
    beam.box(f.brass, 0, -0.31, 0, len + 0.008, 0.019, 0.1);
    beam.box(f.green, 0, 0.049, 0, len + 0.01, 0.098, 0.124);
    beam.box(f.green, 0, GUARD - 0.06, 0, len + 0.01, 0.06, 0.064);
    beam.box(f.rail, 0, GUARD, 0, len + 0.016, 0.07, 0.101, 0.023);
    const n = Math.ceil(len / 0.145);
    for (let k = 0; k < n; k++) {
      const x = len * (k / n - 0.5);
      const width = k % 8 ? 0.023 : 0.044;
      beam.box(f.green, x, GUARD / 2, 0, width, GUARD, width);
      if (!(k % 8)) beam.box(f.brass, x, GUARD - 0.16, 0, 0.055, 0.058, 0.055);
      if (!(k % 2)) beam.put(new THREE.SphereGeometry(0.012, 6, 3), f.brass, x + 0.04, -0.059, -0.046);
    }
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
    pb.solid(x0 - 0.046, 3.68, z0 - 0.046, x1 + 0.046, GAL + GUARD, z1 + 0.046);
    if (x1 - x0 > 0.001 && z1 - z0 > 0.001) {
      pb.solid(x0, 3.73, mid.z > 0 ? z0 : -END, x1, GAL, mid.z > 0 ? END : z1, 'rubber');
    }
  }
  // 22 x 182 mm closed risers with brass nosings. Keep the passage alongside clear all the way to U19.
  const count = 22;
  const run = (END + 1) / count;
  const rise = GAL / count;
  const centre = -(EDGE + 2) / 2;
  for (let i = 0; i < count; i++) {
    const z = -1 + i * run;
    const y = (i + 1) * rise;
    box(f.creamWorn, centre, y - 0.14, z + run / 2, 1.42, 0.28, run);
    box(f.green, centre, y - 0.011, z + run / 2, 1.415, 0.024, run - 0.002);
    box(f.brass, centre, y, z + 0.012, 1.41, 0.012, 0.033);
    pb.solid(-EDGE, y - 0.28, z, -2, y, z + run, 'metal');
    pb.nav(centre, y, z + run / 2);
    for (const x of [-EDGE, -2]) {
      for (const k of [0, 0.5]) {
        const top = GUARD + rise + (GAL - rise) * (i + k) / count;
        const base = y - 0.14;
        box(f.green, x, (top + base) / 2, z + run * k, 0.029, top - base, 0.029);
      }
      pb.solid(x - 0.04, 0, z, x + 0.04, y + GUARD, z + run);
    }
  }
  for (const x of [-EDGE, -2]) {
    rod(f.rail, V(x, GUARD + rise, -1), V(x, GAL + GUARD, END), 0.047);
    pb.add(slab(0.087, 0.34, Math.hypot(END + 1, GAL)), f.green, at(x, GAL / 2 - 0.042, (END - 1) / 2, -Math.atan2(GAL, END + 1)));
    box(f.green, x, 0.65, -1, 0.07, 1.3, 0.07);
  }
  // The library under the stair opens on both sides. Recess the court side clear of the seats.
  box(f.green, centre - 0.11, 0.71, 3.51, 1.12, 1.42, 3.92);
  pb.solid(-EDGE, 0, -1, -2, rise, END);
  pb.solid(-EDGE, 0, 5.38, -2, 3.73, END);
  box(f.creamWorn, centre, 1.85, 5.45, 1.39, 3.7, 0.1);
  pb.solid(-3.63, 0, 1.64, -3.42, 1.43, 5.36);
  pb.solid(-EDGE, 0, 1.55, -2, 1.42, END);
  for (const side of [-1, 1]) {
    const books = kit(pb, at(side < 0 ? -3.36 : -2.27, 0, 3.5, 0, -side * PI / 2));
    for (const end of [-1, 1]) books.box(f.wood, end * 1.87, 0.72, -0.11, 0.045, 1.41, 0.31);
    books.box(f.wood, 0, 1.403, -0.11, 3.72, 0.04, 0.31);
    for (let row = 0; row < 4; row++) {
      books.box(f.wood, 0, 0.1 + 0.33 * row, -0.11, 3.72, 0.04, 0.31);
      for (let i = 0; i < 45; i++) {
        const h = rng.range(0.19, 0.305);
        const x = i * 0.081 - 1.78;
        const y = 0.12 + 0.33 * row;
        books.box([f.spice, f.green, f.cream, f.woodDark, f.ticking][rng.int(0, 4)]!, x, y + h / 2, -0.145, 0.075, h, 0.19);
        if ((row + i) % 3) books.box(i % 2 ? f.brass : f.paper, x, y + h - 0.058, -0.245, 0.056, i % 2 ? 0.011 : 0.042, 0.006);
      }
    }
  }
  for (const z of [-4, 0, 4]) for (const s of [-1, 1]) pb.nav(s * 4.44, GAL, z);
  for (const z of [-6.5, 6.5]) for (const x of [-4, -2, 0, 2, 4]) pb.nav(x, GAL, z);
  upperWalls(pb, f);
  libraryLamp(pb, f);
  pb.add(drapedBlanket(0.58, 0.1, 0.55, rng), f.sheet, at(1.12, GAL + GUARD + 0.024, END + 0.058));
  // A trailing pothos and a brass clamp on the lounge side break up the long line of balusters.
  box(f.brass, -0.76, 5.17, END, 0.07, 0.048, 0.39);
  box(f.brass, -0.76, 5, END - 0.18, 0.04, 0.36, 0.04);
  put(lathe([[0, 0], [0.094, 0], [0.142, 0.21], [0.154, 0.23], [0.131, 0.23], [0.122, 0.2]], 18), f.spice, -0.76, 4.82, END - 0.18);
  for (let i = 0; i < 7; i++) {
    let prev = V(-0.76, 5.025, END - 0.18);
    const a = rng.range(-0.32, 0.32);
    const len = rng.int(5, 12);
    for (let j = 0; j < len; j++) {
      const point = V(-0.76 + a * Math.min(1, (j + 1) / 3), 5.23 - 0.084 * j, END - 0.42 + Math.max(0, 2 - j) * 0.052);
      rod(f.leaf, prev, point, 0.004);
      pb.add(new THREE.SphereGeometry(1, 7, 5).scale(0.051, 0.084, 0.014), j % 3 ? f.leaf : f.lightGreen,
        at(point.x, point.y, point.z, 0.44, 0.5 * Math.sin(i), j % 2 ? 0.58 : -0.58));
      prev = point;
    }
  }
  return pb.build();
}


function tree(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = palette(m);
  const { put, rod } = kit(pb);
  put(lathe([[0, 0], [0.29, 0], [0.34, 0.51], [0.35, 0.55], [0.314, 0.55], [0.29, 0.49]], 28), f.brass, 0, 0, 0);
  put(new THREE.CylinderGeometry(0.31, 0.3, 0.022, 24), f.leather, 0, 0.49, 0);
  rod(f.walnut, V(0, 0.49, 0), V(-0.035, 1.93, 0.02), 0.045);
  pb.solid(-0.31, 0, -0.31, 0.31, 0.55, 0.31);
  pb.solid(-0.08, 0.55, -0.08, 0.08, 2.06, 0.08);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const h = 1.04 + 0.095 * i;
    const r = rng.range(0.31, 0.56);
    const end = V(Math.sin(a) * r, h + 0.35, Math.cos(a) * r);
    rod(f.walnut, V(-0.02, h - 0.32, 0), end, 0.014);
    for (let k = 0; k < 5; k++) {
      const mat = k % 2 ? f.leaf : f.green;
      const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.096, 0.013, 0.195).translate(0, 0, 0.175);
      const base = at(end.x, end.y, end.z, rng.range(-0.87, 0.76), a + k * 1.32, rng.range(-0.65, 0.65));
      pb.add(leaf, mat, base);
      pb.add(slab(0.004, 0.005, 0.258), f.lightGreen, base.clone().multiply(at(0, 0.012, 0.16)));
    }
  }
  return pb.build();
}

export const UPPER_COURT_PIECES: PieceDef[] = [
  { id: 'ud_court_hallway', family: 'prop', footprint: [0, 0], generate: hallway },
  { id: 'ud_court_tree', family: 'prop', footprint: [0, 0], generate: tree },
  { id: 'ud_court_gallery', family: 'prop', footprint: [0, 0], generate: gallery },
  { id: 'ud_court_seating', family: 'prop', footprint: [0, 0], generate: seating },
  { id: 'ud_court_floor', family: 'structure', footprint: [1, 1], generate: courtFloor },
  { id: 'ud_court_inset', family: 'structure', footprint: [1, 1], generate: inset },
  { id: 'ud_court_wall', family: 'structure', footprint: [1, 1], generate: wall },
  { id: 'ud_court_windows', family: 'prop', footprint: [0, 0], generate: windows },
  { id: 'ud_court_canopy', family: 'prop', footprint: [0, 0], generate: canopy },
];
