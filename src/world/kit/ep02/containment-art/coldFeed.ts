import * as THREE from 'three';
import type { Rng } from '../../../../core/rng.ts';
import { drawTagMark } from '../../../../render/logo.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at, cylinderBetween, rounded } from '../../geom.ts';
import { lathe } from '../../shapes.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';

/**
 * The containment wing's cold feed station (concept `docs/concepts/ep02/next/w11-cold-feed.png`): one long stainless
 * run against a wall. A deep prep sink with a pre-rinse spring tap, then the food bench with the fish tray on ice, a
 * spring scale hung from a wall bracket, the FEEDING ROSTER whiteboard, a caged practical lamp and the COLD FEED PREP
 * plate above it all.
 *
 * Pivot: the floor at the wall face, centred on the run. Local -Z points into the room. The piece fills
 * x -2.4..2.4, y 0..3.15 and reaches 1 m out from the wall. The sink is at +X, so it is on the left of someone facing
 * the wall. The lamp is glow only: it claims no light slot, and the room adds its own lights.
 */

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** A point in the wall's frame: `d` metres out from the wall face, into the room (piece -Z). */
const W = (x: number, y: number, d: number): THREE.Vector3 => V(x, y, -d);
const UP = V(0, 1, 0);
const ACROSS = V(1, 0, 0);
const ONE = V(1, 1, 1);

// Run layout (m). The bench and the sink share one front nosing.
const BENCH_X0 = -2.38;
const SEAM = 0.86;
const SINK_X1 = 2.38;
const FRONT = 0.755;
const TAP_X = 1.68;
const BOWL = { x0: 1.1, x1: 2.26, d0: 0.12, d1: 0.64, floor: 0.56 } as const;
const SCALE_X = -1.3;
const SCALE_D = 0.46;
const DIAL_Y = 2.24;
const PAN_Y = 1.41;
const LAMP_X = 2.16;
const LAMP_D = 0.2;

// Flat colours merge into the shared vertex-colour buckets (surface-dressing standard §6). They cost no extra draw call.
function flat(color: number, roughness: number, metalness = 0, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, side });
  mat.userData.flat = true;
  return mat;
}

// Static glow merges into the room's single glow material.
function glow(color: number, intensity: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity });
  mat.userData.glow = true;
  return mat;
}

const chrome = flat(0xd3d7d9, 0.22, 0.5);
const castIron = flat(0x33393a, 0.62, 0.5);
const enamelCream = flat(0xe0dacb, 0.45);
const enamelGreen = flat(0x2e493c, 0.5);
const signGreen = flat(0x233830, 0.62);
const fishBelly = flat(0xc6cfd3, 0.3, 0.5);
const fishBack = flat(0x2a4751, 0.35, 0.5);
const fishFin = flat(0x58686b, 0.5);
const ice = flat(0xd7ebf2, 0.2);
const towelCloth = flat(0xd6cdb7, 0.95, 0, THREE.DoubleSide);
const towelStripe = flat(0x3a6799, 0.95, 0, THREE.DoubleSide);
const crateGreen = flat(0x4c693b, 0.65);
const bucketWhite = flat(0xdad7cc, 0.5);
const bucketBlue = flat(0x3b6b9b, 0.5);
const hotRed = flat(0xb3302a, 0.5);
const coldBlue = flat(0x2c5fa6, 0.5);
const milky = flat(0xe5e8e3, 0.35);
const hdpe = flat(0xeeede5, 0.65);
const hardboard = flat(0x8a6a45, 0.8);
const frozenPack = flat(0xb7cad6, 0.35);
const bristle = flat(0xc79f48, 0.95);
const wood = flat(0x9a7248, 0.8);
const lampGlow = glow(0xffb468, 2.6);

// One canvas holds every printed or written face, so the sign, roster, dial and note share one draw call.
interface Rect { x: number; y: number; w: number; h: number }
const ATLAS_W = 2048;
const ATLAS_H = 1024;
const SIGN_RECT: Rect = { x: 0, y: 0, w: 2048, h: 296 };
const ROSTER_RECT: Rect = { x: 0, y: 320, w: 720, h: 508 };
const DIAL_RECT: Rect = { x: 760, y: 320, w: 400, h: 400 };
const NOTE_RECT: Rect = { x: 1200, y: 320, w: 200, h: 270 };
const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/** Remap a geometry's 0..1 UVs onto one region of the atlas (CanvasTexture flips Y). */
function atlasUv<T extends THREE.BufferGeometry>(g: T, r: Rect): T {
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (r.x + uv.getX(i) * r.w) / ATLAS_W, 1 - (r.y + (1 - uv.getY(i)) * r.h) / ATLAS_H);
  }
  return g;
}

/** Deterministic jitter for wear marks, so every build of the canvas matches. */
function jitter(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function within(ctx: CanvasRenderingContext2D, r: Rect, draw: (w: number, h: number) => void): void {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.beginPath();
  ctx.rect(0, 0, r.w, r.h);
  ctx.clip();
  draw(r.w, r.h);
  ctx.restore();
}

function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function drawSign(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = jitter(47);
  ctx.fillStyle = '#263b31';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(214, 226, 205, ${0.012 + rand() * 0.03})`;
    ctx.fillRect(rand() * w, rand() * h, 30 + rand() * 260, 1 + rand() * 2);
  }
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(0.7, 'rgba(0, 0, 0, 0.06)');
  shade.addColorStop(1, 'rgba(12, 16, 10, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(222, 216, 194, 0.75)';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  drawTagMark(ctx, 156, h / 2, 92, { ink: '#e6e0cc', accent: '#8bd5c3' });
  ctx.fillStyle = '#e6e0cc';
  ctx.fillRect(288, 58, 6, h - 116);
  ctx.font = 'bold 158px "Arial Narrow", Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('COLD FEED PREP', 340, h / 2 + 6, w - 400);
  // Chipped paint, and rust weeping from the fixings.
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(28, 22, 16, ${0.2 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.arc(rand() * w, rand() < 0.5 ? rand() * 40 : h - rand() * 40, 1 + rand() * 4, 0, 2 * PI);
    ctx.fill();
  }
  for (const x of [10, w - 10]) {
    const weep = ctx.createLinearGradient(0, 20, 0, 150);
    weep.addColorStop(0, 'rgba(120, 70, 35, 0.5)');
    weep.addColorStop(1, 'rgba(120, 70, 35, 0)');
    ctx.fillStyle = weep;
    ctx.fillRect(x - 6, 20, 12, 130);
  }
}

function drawRoster(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const rand = jitter(1847);
  ctx.fillStyle = '#f2f1ea';
  ctx.fillRect(0, 0, w, h);
  // Ghosts of rows wiped off with a dry cloth.
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = `rgba(110, 122, 140, ${0.03 + rand() * 0.04})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, 120 + rand() * (h - 160), 40 + rand() * 120, 6 + rand() * 10, rand() * 0.2 - 0.1, 0, 2 * PI);
    ctx.fill();
  }
  const ink = '#1c2a48';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold 50px ${HAND}`;
  ctx.fillText('FEEDING ROSTER', 64, 74, w - 120);
  ctx.lineWidth = 4;
  line(ctx, 60, 92, 476, 87);
  ctx.font = `40px ${HAND}`;
  const rows: Array<[string, string, boolean, number]> = [['06:00', 'B-47  —  18 kg', true, 162], ['18:00', 'B-47  —  20 kg', false, 238]];
  for (const [time, text, done, y] of rows) {
    ctx.fillText(time, 64, y);
    ctx.fillText(text, 228, y, w - 250);
    if (!done) continue;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, y - 20);
    ctx.lineTo(29, y - 5);
    ctx.lineTo(50, y - 40);
    ctx.stroke();
  }
  ctx.strokeStyle = '#b3302a';
  ctx.lineWidth = 4;
  line(ctx, 224, 252, 338, 249);
  ctx.strokeStyle = 'rgba(28, 42, 72, 0.35)';
  ctx.lineWidth = 2;
  line(ctx, 40, 280, w - 40, 278);
  ctx.font = `34px ${HAND}`;
  ctx.fillText('*  Hold B-47 +2 kg', 50, 336, w - 80);
  ctx.fillText('—  monitor intake', 92, 384, w - 120);
  ctx.save();
  ctx.translate(392, 466);
  ctx.rotate(-0.05);
  ctx.font = `italic 42px ${HAND}`;
  ctx.fillText('M. Lindqvist', 0, 0, w - 410);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.bezierCurveTo(80, 26, 170, 4, 262, 16);
  ctx.stroke();
  ctx.restore();
}

function drawDial(ctx: CanvasRenderingContext2D, w: number): void {
  const c = w / 2;
  ctx.fillStyle = '#e7dfcc';
  ctx.fillRect(0, 0, w, w);
  const face = ctx.createRadialGradient(c, c * 0.8, 10, c, c, c);
  face.addColorStop(0, '#f6f1e4');
  face.addColorStop(1, '#d8cfb9');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, 2 * PI);
  ctx.fill();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, 2 * PI);
  ctx.stroke();
  // 20 kg in 250 g steps, 0 at the top, clockwise.
  for (let i = 0; i < 80; i++) {
    const a = -PI / 2 + (i / 80) * 2 * PI;
    const len = i % 8 === 0 ? 28 : i % 4 === 0 ? 20 : 10;
    ctx.lineWidth = i % 8 === 0 ? 4 : i % 4 === 0 ? 3 : 1.5;
    const r0 = c - 22;
    line(ctx, c + Math.cos(a) * r0, c + Math.sin(a) * r0, c + Math.cos(a) * (r0 - len), c + Math.sin(a) * (r0 - len));
  }
  ctx.fillStyle = '#1e1e1e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px Arial';
  for (let k = 0; k < 10; k++) {
    const a = -PI / 2 + (k / 10) * 2 * PI;
    ctx.fillText(String(k * 2), c + Math.cos(a) * (c - 82), c + Math.sin(a) * (c - 82));
  }
  ctx.font = 'bold 34px Arial';
  ctx.fillText('kg', c, c + 70);
  ctx.font = '17px Arial';
  ctx.fillText('20 kg  ·  50 g', c, c - 60);
}

function drawNote(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#ead47e';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(90, 120, 160, 0.35)';
  ctx.lineWidth = 1.5;
  for (let y = 124; y < h; y += 28) line(ctx, 8, y, w - 8, y);
  const curl = ctx.createLinearGradient(0, h - 50, 0, h);
  curl.addColorStop(0, 'rgba(120, 90, 30, 0)');
  curl.addColorStop(1, 'rgba(120, 90, 30, 0.25)');
  ctx.fillStyle = curl;
  ctx.fillRect(0, h - 50, w, 50);
  ctx.fillStyle = '#1b2236';
  ctx.textAlign = 'center';
  ctx.font = `bold 66px ${HAND}`;
  ctx.fillText('B-47', w / 2, 106, w - 16);
  ctx.font = `24px ${HAND}`;
  ctx.fillText('06:00 / 18:00', w / 2, 162, w - 16);
  ctx.fillText('+2 kg', w / 2, 200, w - 16);
  ctx.fillText('watch intake', w / 2, 240, w - 16);
}

function atlasMaterial(): THREE.MeshStandardMaterial {
  const fallback = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0xd9d6cb, roughness: 0.5 });
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return fallback();
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.fillText !== 'function' || typeof ctx.ellipse !== 'function') return fallback();
  ctx.fillStyle = '#2a2f2c';
  ctx.fillRect(0, 0, ATLAS_W, ATLAS_H);
  within(ctx, SIGN_RECT, (w, h) => drawSign(ctx, w, h));
  within(ctx, ROSTER_RECT, (w, h) => drawRoster(ctx, w, h));
  within(ctx, DIAL_RECT, (w) => drawDial(ctx, w));
  within(ctx, NOTE_RECT, (w, h) => drawNote(ctx, w, h));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0 });
  mat.name = 'coldFeedAtlas';
  mat.userData.keepUvs = true;
  return mat;
}

// Mackerel silhouette along its length (r, y): y = 0 at the tail root, 0.37 at the snout.
const FISH_PROFILE: Array<[number, number]> = [
  [0, 0], [0.006, 0.004], [0.009, 0.025], [0.017, 0.07], [0.03, 0.14], [0.04, 0.21], [0.042, 0.25],
  [0.038, 0.29], [0.03, 0.325], [0.018, 0.352], [0.006, 0.368], [0, 0.37],
];
const FISH_HALF = 0.185;
const FISH_FLAT = 0.55;

/** Half-depth of the fish at fish-local x (snout +X). */
function fishRadius(x: number): number {
  const y = x + FISH_HALF;
  for (let i = 1; i < FISH_PROFILE.length; i++) {
    const [r1, y1] = FISH_PROFILE[i]!;
    const [r0, y0] = FISH_PROFILE[i - 1]!;
    if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
  }
  return 0;
}

/**
 * Build a fish lying on its side. The lathe's axis becomes +X (snout), the flattened axis becomes Y (the fish's
 * thickness), and the lathe's X becomes Z, so the back faces +Z.
 */
function fishBody(scale: number, phiStart = 0, phiLength = 2 * PI): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(FISH_PROFILE.map(([r, y]) => new THREE.Vector2(r * scale, y)), 18, phiStart, phiLength);
  g.translate(0, -FISH_HALF, 0);
  g.scale(1, 1, FISH_FLAT);
  g.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  return g;
}

/** Flat fins in the fish's horizontal mid-plane, as (x, z) outlines. */
function fishFins(): THREE.BufferGeometry {
  const shape = (pts: Array<[number, number]>): THREE.Shape => {
    const s = new THREE.Shape();
    s.moveTo(pts[0]![0], -pts[0]![1]);
    for (const [x, z] of pts.slice(1)) s.lineTo(x, -z);
    return s;
  };
  const shapes = [
    shape([[-0.178, 0.006], [-0.255, 0.05], [-0.236, 0.018], [-0.222, 0], [-0.236, -0.018], [-0.255, -0.05], [-0.178, -0.006]]),
    shape([[-0.01, 0.036], [0.065, 0.038], [0.0, 0.062]]),
    shape([[-0.085, 0.022], [-0.04, 0.029], [-0.075, 0.044]]),
    shape([[-0.085, -0.022], [-0.04, -0.029], [-0.075, -0.044]]),
  ];
  for (let k = 0; k < 4; k++) {
    const x = -0.11 - k * 0.016;
    const r = fishRadius(x) * 0.9;
    for (const s of [1, -1]) shapes.push(shape([[x, s * r], [x + 0.009, s * r], [x - 0.004, s * (r + 0.009)]]));
  }
  const g = new THREE.ShapeGeometry(shapes);
  g.rotateX(-PI / 2);
  g.translate(0, -0.004, 0);
  return g;
}

function generate(rng: Rng, m: Materials) {
  const b = new PieceBuilder();
  const atlas = atlasMaterial();

  const put = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, d: number, rx = 0, ry = 0, rz = 0) =>
    b.add(g, mat, at(x, y, -d, rx, ry, rz));
  const box = (mat: THREE.Material, x: number, y: number, d: number, w: number, h: number, depth: number, r = 0.004) =>
    put(rounded(w, h, depth, r, 1), mat, x, y, d);
  const cube = (mat: THREE.Material, x: number, y: number, d: number, w: number, h: number, depth: number) =>
    put(new THREE.BoxGeometry(w, h, depth), mat, x, y, d);
  const rod = (a: THREE.Vector3, c: THREE.Vector3, r: number, mat: THREE.Material, radial = 10) =>
    b.add(cylinderBetween(a, c, r, radial), mat);
  const bend = (pts: THREE.Vector3[], r: number, mat: THREE.Material, segs = 24, radial = 8) =>
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, radial, false), mat);
  /** Horizontal ring (torus lying flat). */
  const ring = (mat: THREE.Material, x: number, y: number, d: number, r: number, tube: number, radial = 24) =>
    put(new THREE.TorusGeometry(r, tube, 6, radial), mat, x, y, d, PI / 2);
  /** A round fitting on the wall, face into the room. */
  const rosette = (x: number, y: number, r: number, mat: THREE.Material = chrome) =>
    put(new THREE.CylinderGeometry(r, r * 1.05, 0.008, 16), mat, x, y, 0.004, PI / 2);
  /** A dome bolt head facing into the room. */
  const dome = (x: number, y: number, d: number, r: number, mat: THREE.Material = chrome) =>
    put(new THREE.SphereGeometry(r, 8, 4, 0, 2 * PI, 0, PI / 2), mat, x, y, d, -PI / 2);

  // Bench frame: square-edged top, back upstand, rolled front nosing, tube legs on bullet feet, undershelf.
  const leg = (x: number, d: number, top: number) => {
    rod(W(x, 0.05, d), W(x, top, d), 0.021, m.steelScratched, 12);
    put(lathe([[0, 0], [0.027, 0], [0.029, 0.01], [0.021, 0.04], [0.018, 0.06], [0, 0.06]], 12), m.steelBrushed, x, 0, d);
    put(new THREE.CylinderGeometry(0.027, 0.027, 0.04, 12), m.steelBrushed, x, top - 0.02, d);
  };
  const benchW = SEAM - BENCH_X0;
  const benchX = (SEAM + BENCH_X0) / 2;
  box(m.steelBrushed, benchX, 0.88, 0.3925, benchW, 0.04, 0.725);
  box(m.steelBrushed, benchX, 0.98, 0.036, benchW, 0.16, 0.012, 0.003);
  rod(W(BENCH_X0, 1.06, 0.036), W(SEAM, 1.06, 0.036), 0.008, m.steelBrushed);
  rod(W(BENCH_X0, 0.902, 0.046), W(SEAM, 0.902, 0.046), 0.006, m.steelBrushed, 8);
  rod(W(BENCH_X0, 0.887, FRONT), W(SINK_X1, 0.887, FRONT), 0.015, m.steelBrushed, 12);
  box(m.steelBrushed, 0, 0.845, FRONT + 0.004, SINK_X1 - BENCH_X0, 0.075, 0.012, 0.003);
  const benchLegs = [BENCH_X0 + 0.05, -0.76, SEAM - 0.05];
  for (const x of benchLegs) {
    for (const d of [0.1, 0.69]) {
      leg(x, d, 0.86);
      put(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 12), m.steelBrushed, x, 0.2, d);
    }
    box(m.steelScratched, x, 0.785, 0.395, 0.03, 0.05, 0.56);
  }
  for (const d of [0.1, 0.69]) box(m.steelScratched, benchX, 0.785, d, benchW - 0.1, 0.05, 0.03);
  box(m.steelBrushed, benchX, 0.2, 0.395, benchW - 0.06, 0.016, 0.64, 0.003);
  box(m.steelBrushed, benchX, 0.18, 0.718, benchW - 0.06, 0.04, 0.012, 0.003);
  box(m.steelBrushed, benchX, 0.23, 0.072, benchW - 0.06, 0.05, 0.01, 0.003);

  // Deep prep sink: deck round a single bowl, a rolled rim, coved corners, a basket strainer and a chrome trap to the wall.
  const sinkW = SINK_X1 - SEAM;
  const sinkX = (SINK_X1 + SEAM) / 2;
  const bowlX = (BOWL.x0 + BOWL.x1) / 2;
  const bowlD = (BOWL.d0 + BOWL.d1) / 2;
  const bowlW = BOWL.x1 - BOWL.x0;
  const bowlDepth = BOWL.d1 - BOWL.d0;
  const wallH = 0.9 - BOWL.floor;
  box(m.steelBrushed, (SEAM + BOWL.x0) / 2, 0.88, 0.3925, BOWL.x0 - SEAM, 0.04, 0.725);
  box(m.steelBrushed, (BOWL.x1 + SINK_X1) / 2, 0.88, 0.3925, SINK_X1 - BOWL.x1, 0.04, 0.725);
  box(m.steelBrushed, bowlX, 0.88, (0.03 + BOWL.d0) / 2, bowlW, 0.04, BOWL.d0 - 0.03);
  box(m.steelBrushed, bowlX, 0.88, (BOWL.d1 + FRONT) / 2, bowlW, 0.04, FRONT - BOWL.d1);
  for (const x of [0.93, 0.98, 1.03]) cube(m.steelDark, x, 0.9008, 0.39, 0.008, 0.0016, 0.52);
  rod(W(BOWL.x0 - 0.008, 0.902, BOWL.d0 + 0.004), W(BOWL.x1 + 0.008, 0.902, BOWL.d0 + 0.004), 0.011, m.steelBrushed);
  rod(W(BOWL.x0 - 0.008, 0.902, BOWL.d1 - 0.004), W(BOWL.x1 + 0.008, 0.902, BOWL.d1 - 0.004), 0.011, m.steelBrushed);
  rod(W(BOWL.x0 + 0.004, 0.902, BOWL.d0 - 0.008), W(BOWL.x0 + 0.004, 0.902, BOWL.d1 + 0.008), 0.011, m.steelBrushed);
  rod(W(BOWL.x1 - 0.004, 0.902, BOWL.d0 - 0.008), W(BOWL.x1 - 0.004, 0.902, BOWL.d1 + 0.008), 0.011, m.steelBrushed);
  box(m.steelBrushed, bowlX, (BOWL.floor + 0.9) / 2, BOWL.d0 + 0.005, bowlW, wallH, 0.01, 0.003);
  box(m.steelBrushed, bowlX, (BOWL.floor + 0.9) / 2, BOWL.d1 - 0.005, bowlW, wallH, 0.01, 0.003);
  box(m.steelBrushed, BOWL.x0 + 0.005, (BOWL.floor + 0.9) / 2, bowlD, 0.01, wallH, bowlDepth, 0.003);
  box(m.steelBrushed, BOWL.x1 - 0.005, (BOWL.floor + 0.9) / 2, bowlD, 0.01, wallH, bowlDepth, 0.003);
  box(m.steelBrushed, bowlX, BOWL.floor, bowlD, bowlW, 0.012, bowlDepth, 0.003);
  for (const x of [BOWL.x0 + 0.016, BOWL.x1 - 0.016]) {
    for (const d of [BOWL.d0 + 0.016, BOWL.d1 - 0.016]) rod(W(x, BOWL.floor, d), W(x, 0.89, d), 0.016, m.steelBrushed, 10);
  }
  for (const d of [BOWL.d0 + 0.012, BOWL.d1 - 0.012]) rod(W(BOWL.x0, BOWL.floor + 0.008, d), W(BOWL.x1, BOWL.floor + 0.008, d), 0.012, m.steelBrushed, 8);
  for (const x of [BOWL.x0 + 0.012, BOWL.x1 - 0.012]) rod(W(x, BOWL.floor + 0.008, BOWL.d0), W(x, BOWL.floor + 0.008, BOWL.d1), 0.012, m.steelBrushed, 8);
  put(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 20), m.black, TAP_X, BOWL.floor + 0.006, bowlD);
  ring(chrome, TAP_X, BOWL.floor + 0.01, bowlD, 0.047, 0.005);
  put(new THREE.CylinderGeometry(0.04, 0.04, 0.004, 20), chrome, TAP_X, BOWL.floor + 0.011, bowlD);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * PI;
    const r = k % 2 ? 0.026 : 0.014;
    put(new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 6), m.black, TAP_X + Math.cos(a) * r, BOWL.floor + 0.0135, bowlD + Math.sin(a) * r);
  }
  // Outer shell under the deck.
  box(m.steelBrushed, sinkX, 0.655, 0.745, sinkW - 0.02, 0.31, 0.012, 0.003);
  for (const x of [SEAM + 0.012, SINK_X1 - 0.012]) box(m.steelBrushed, x, 0.68, 0.39, 0.012, 0.36, 0.7, 0.003);
  box(m.steelScratched, sinkX, 0.5, 0.39, sinkW - 0.03, 0.012, 0.7, 0.003);
  box(m.steelScratched, sinkX, 0.68, 0.045, sinkW - 0.03, 0.36, 0.012, 0.003);
  const sinkLegs = [SEAM + 0.07, SINK_X1 - 0.06];
  for (const x of sinkLegs) {
    for (const d of [0.1, 0.69]) leg(x, d, 0.5);
    box(m.steelScratched, x, 0.2, 0.395, 0.026, 0.026, 0.56);
  }
  for (const d of [0.1, 0.69]) box(m.steelScratched, sinkX, 0.2, d, sinkLegs[1]! - sinkLegs[0]!, 0.026, 0.026);
  // Tall splash upstand behind the sink carries the tap.
  box(m.steelBrushed, sinkX, 1.07, 0.036, sinkW, 0.34, 0.012, 0.003);
  rod(W(SEAM, 1.24, 0.036), W(SINK_X1, 1.24, 0.036), 0.008, m.steelBrushed);
  // Waste: tailpiece, slip nuts, a P-trap and a wall escutcheon.
  rod(W(TAP_X, BOWL.floor - 0.005, bowlD), W(TAP_X, 0.41, bowlD), 0.022, chrome, 14);
  put(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), chrome, TAP_X, 0.47, bowlD);
  bend([W(TAP_X, 0.415, bowlD), W(TAP_X, 0.34, bowlD), W(TAP_X, 0.295, bowlD - 0.05), W(TAP_X, 0.31, bowlD - 0.13),
    W(TAP_X, 0.36, bowlD - 0.17), W(TAP_X, 0.37, bowlD - 0.24), W(TAP_X, 0.37, 0.004)], 0.022, chrome, 40, 12);
  put(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 6), chrome, TAP_X, 0.37, bowlD - 0.21, PI / 2);
  rosette(TAP_X, 0.37, 0.045);

  // Pre-rinse spring tap: wall inlets, wrist-blade valves, mixing bar, add-on spout, riser, spring-wrapped hose, spray head.
  const ty = 1.1;
  const td = 0.085;
  for (const s of [-1, 1]) {
    const x = TAP_X + s * 0.2;
    put(new THREE.CylinderGeometry(0.032, 0.034, 0.01, 16), chrome, x, ty, 0.047, PI / 2);
    rod(W(x, ty, 0.042), W(x, ty, td), 0.013, chrome);
    put(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 14), chrome, x, ty + 0.03, td);
    put(new THREE.CylinderGeometry(0.019, 0.019, 0.03, 6), chrome, x, ty + 0.08, td);
    put(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), chrome, x, ty + 0.105, td);
    put(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), chrome, x, ty + 0.118, td);
    put(rounded(0.13, 0.012, 0.022, 0.005, 1), chrome, x + s * 0.068, ty + 0.122, td, 0, 0, s * 0.07);
    put(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 12), s > 0 ? hotRed : coldBlue, x, ty + 0.13, td);
  }
  rod(W(TAP_X - 0.2, ty, td), W(TAP_X + 0.2, ty, td), 0.016, chrome, 14);
  put(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 16), chrome, TAP_X, ty, td);
  bend([W(TAP_X, ty - 0.03, td), W(TAP_X, ty - 0.03, 0.2), W(TAP_X, ty - 0.04, 0.27), W(TAP_X, ty - 0.09, 0.295)], 0.011, chrome, 20, 8);
  put(new THREE.CylinderGeometry(0.015, 0.014, 0.03, 12), chrome, TAP_X, ty - 0.105, 0.296);
  rod(W(TAP_X, ty + 0.045, td), W(TAP_X, 1.64, td), 0.014, chrome, 12);
  for (const y of [1.2, 1.6]) put(new THREE.CylinderGeometry(0.019, 0.019, 0.025, 6), chrome, TAP_X, y, td);
  rod(W(TAP_X, 1.52, 0.004), W(TAP_X, 1.52, td - 0.02), 0.009, chrome);
  rosette(TAP_X, 1.52, 0.03);
  ring(chrome, TAP_X, 1.52, td, 0.02, 0.005, 16);
  put(new THREE.SphereGeometry(0.022, 12, 8), chrome, TAP_X, 1.645, td);
  const hx = TAP_X - 0.025;
  const hose = new THREE.CatmullRomCurve3([
    W(TAP_X, 1.65, td), W(TAP_X, 1.77, 0.1), W(TAP_X - 0.01, 1.84, 0.19), W(hx + 0.005, 1.8, 0.29),
    W(hx, 1.66, 0.355), W(hx, 1.49, 0.37), W(hx, 1.43, 0.37),
  ]);
  b.add(new THREE.TubeGeometry(hose, 72, 0.0085, 6, false), m.cable);
  const turns = 54;
  const steps = turns * 10;
  const t0 = 0.03;
  const t1 = 0.84;
  const coil: THREE.Vector3[] = [];
  const n = new THREE.Vector3();
  const bn = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const tan = hose.getTangentAt(t);
    n.crossVectors(tan, ACROSS).normalize();
    bn.crossVectors(tan, n);
    const a = (2 * PI * turns * i) / steps;
    coil.push(hose.getPointAt(t).addScaledVector(n, 0.02 * Math.cos(a)).addScaledVector(bn, 0.02 * Math.sin(a)));
  }
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), steps, 0.0032, 5, false), chrome);
  for (const t of [t0, t1]) {
    const p = hose.getPointAt(t);
    const tan = hose.getTangentAt(t);
    rod(p.clone().addScaledVector(tan, -0.012), p.clone().addScaledVector(tan, 0.012), 0.025, chrome, 14);
  }
  put(lathe([[0, 0], [0.026, 0], [0.03, 0.004], [0.03, 0.016], [0.022, 0.02], [0.019, 0.06], [0.021, 0.1], [0.016, 0.13], [0.012, 0.15], [0, 0.15]], 16),
    chrome, hx, 1.27, 0.37);
  ring(m.black, hx, 1.282, 0.37, 0.03, 0.007, 20);
  put(new THREE.CylinderGeometry(0.02, 0.02, 0.003, 16), m.black, hx, 1.2685, 0.37);
  bend([W(hx, 1.405, 0.384), W(hx, 1.41, 0.412), W(hx, 1.37, 0.424), W(hx, 1.32, 0.402)], 0.006, chrome, 16, 6);
  ring(chrome, hx, 1.33, 0.37, 0.022, 0.003, 16);

  // Spring scale hung from a cast wall bracket: dial, shackle chain, three-chain pan.
  const sx = SCALE_X;
  const sd = SCALE_D;
  box(castIron, sx, 2.42, 0.007, 0.11, 0.46, 0.014);
  for (const y of [2.23, 2.61]) for (const dx of [-0.035, 0.035]) dome(sx + dx, y, 0.014, 0.011);
  box(castIron, sx, 2.62, 0.29, 0.05, 0.05, 0.55, 0.006);
  box(castIron, sx, 2.62, 0.567, 0.056, 0.056, 0.006, 0.002);
  const gusset = new THREE.Shape();
  gusset.moveTo(0.014, 2.595);
  gusset.lineTo(0.42, 2.595);
  gusset.lineTo(0.014, 2.2);
  gusset.closePath();
  const hole = new THREE.Path();
  hole.absarc(0.13, 2.47, 0.055, 0, 2 * PI, true);
  gusset.holes.push(hole);
  const plate = new THREE.ExtrudeGeometry(gusset, { depth: 0.012, bevelEnabled: false, curveSegments: 16 });
  plate.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)).setPosition(sx - 0.006, 0, 0));
  b.add(plate, castIron);
  rod(W(sx, 2.595, sd), W(sx, 2.576, sd), 0.006, chrome);
  put(new THREE.TorusGeometry(0.018, 0.0045, 6, 16), chrome, sx, 2.56, sd, 0, PI / 2);
  put(new THREE.TorusGeometry(0.016, 0.004, 6, 16), chrome, sx, 2.526, sd);
  put(new THREE.TorusGeometry(0.016, 0.004, 6, 16), chrome, sx, 2.494, sd, 0, PI / 2);
  put(new THREE.TorusGeometry(0.02, 0.005, 6, 16), chrome, sx, 2.458, sd);
  box(enamelCream, sx, DIAL_Y + 0.165, sd - 0.003, 0.024, 0.06, 0.03, 0.004);
  put(lathe([[0, 0], [0.138, 0], [0.145, 0.008], [0.145, 0.048], [0.138, 0.056], [0.13, 0.056], [0.13, 0.05], [0, 0.05]], 40),
    enamelCream, sx, DIAL_Y, sd - 0.03, -PI / 2);
  put(new THREE.TorusGeometry(0.137, 0.009, 8, 40), chrome, sx, DIAL_Y, 0.486);
  put(atlasUv(new THREE.CircleGeometry(0.13, 48), DIAL_RECT), atlas, sx, DIAL_Y, 0.4805, 0, PI);
  const needle = 0.1;
  put(new THREE.BoxGeometry(0.005, 0.12, 0.002), hotRed, sx - Math.sin(needle) * 0.035, DIAL_Y + Math.cos(needle) * 0.035, 0.483, 0, 0, needle);
  put(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 12), chrome, sx, DIAL_Y, 0.483, PI / 2);
  put(new THREE.CircleGeometry(0.132, 40), m.glass, sx, DIAL_Y, 0.4868, 0, PI);
  put(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 10), chrome, sx + 0.06, DIAL_Y + 0.132, sd - 0.002);
  box(enamelCream, sx, DIAL_Y - 0.152, sd - 0.003, 0.024, 0.03, 0.03, 0.004);
  rod(W(sx, DIAL_Y - 0.16, sd), W(sx, 2.05, sd), 0.005, chrome);
  put(new THREE.TorusGeometry(0.018, 0.004, 6, 14, 1.4 * PI), chrome, sx, 2.033, sd, 0, PI / 2, 0.8 * PI);
  ring(chrome, sx, 2.012, sd, 0.028, 0.004, 18);
  // Pan: a spun bowl with a beaded rim and three lugs.
  put(lathe([[0, 0], [0.09, 0.002], [0.155, 0.022], [0.19, 0.05], [0.198, 0.062], [0.2, 0.066], [0.194, 0.064], [0.184, 0.052],
    [0.148, 0.026], [0.086, 0.009], [0, 0.007]], 40), chrome, sx, PAN_Y, sd);
  ring(chrome, sx, PAN_Y + 0.064, sd, 0.198, 0.005, 40);
  const link = new THREE.TorusGeometry(0.0075, 0.0017, 4, 8);
  link.scale(1, 1.55, 1);
  const spin = new THREE.Quaternion().setFromAxisAngle(UP, PI / 2);
  for (let k = 0; k < 3; k++) {
    const a = PI / 2 + (k * 2 * PI) / 3;
    const lug = W(sx + Math.cos(a) * 0.195, PAN_Y + 0.082, sd + Math.sin(a) * 0.195);
    put(new THREE.TorusGeometry(0.008, 0.002, 4, 10), chrome, lug.x, lug.y, -lug.z, 0, -a);
    const top = W(sx + Math.cos(a) * 0.026, 2.006, sd + Math.sin(a) * 0.026);
    const dir = lug.clone().sub(top);
    const len = dir.length();
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    const count = Math.max(1, Math.round(len / 0.019));
    for (let i = 0; i < count; i++) {
      const c = top.clone().addScaledVector(dir, ((i + 0.5) * len) / count);
      b.add(link, chrome, new THREE.Matrix4().compose(c, i % 2 ? q.clone().multiply(spin) : q, ONE));
    }
  }

  // FEEDING ROSTER whiteboard: aluminium frame, marker tray with marker and eraser.
  const rx = 0.33;
  const ry = 1.62;
  box(m.steelDark, rx, ry, 0.008, 0.98, 0.7, 0.012, 0.002);
  put(atlasUv(new THREE.PlaneGeometry(0.95, 0.67), ROSTER_RECT), atlas, rx, ry, 0.0145, 0, PI);
  for (const s of [-1, 1]) {
    box(m.aluminiumScratched, rx, ry + s * 0.348, 0.016, 1.0, 0.026, 0.028, 0.006);
    box(m.aluminiumScratched, rx + s * 0.488, ry, 0.016, 0.026, 0.72, 0.028, 0.006);
    for (const t of [-1, 1]) box(castIron, rx + s * 0.488, ry + t * 0.348, 0.018, 0.034, 0.034, 0.032, 0.008);
  }
  box(m.aluminiumScratched, rx, ry - 0.375, 0.04, 0.6, 0.008, 0.06, 0.002);
  box(m.aluminiumScratched, rx, ry - 0.365, 0.069, 0.6, 0.026, 0.006, 0.002);
  rod(W(rx + 0.05, ry - 0.362, 0.045), W(rx + 0.19, ry - 0.362, 0.045), 0.008, m.black);
  rod(W(rx + 0.19, ry - 0.362, 0.045), W(rx + 0.235, ry - 0.362, 0.045), 0.0088, coldBlue);
  box(castIron, rx - 0.15, ry - 0.355, 0.045, 0.12, 0.032, 0.048, 0.006);
  box(frozenPack, rx - 0.15, ry - 0.371, 0.045, 0.118, 0.004, 0.046, 0.001);

  // Clipboard on a nail: the B-47 note.
  const cx = -0.37;
  const cy = 1.56;
  const tilt = 0.04;
  const onBoard = (ox: number, oy: number): [number, number] =>
    [cx + ox * Math.cos(tilt) - oy * Math.sin(tilt), cy + ox * Math.sin(tilt) + oy * Math.cos(tilt)];
  const [nx, ny] = onBoard(0, 0.19);
  rod(W(nx, ny, 0), W(nx, ny, 0.026), 0.003, chrome, 6);
  put(rounded(0.235, 0.33, 0.005, 0.012, 1), hardboard, cx, cy, 0.012, 0, 0, tilt);
  const [px, py] = onBoard(0, -0.02);
  put(atlasUv(new THREE.PlaneGeometry(0.2, 0.27), NOTE_RECT), atlas, px, py, 0.0152, 0, PI, -tilt);
  const [kx, ky] = onBoard(0, 0.145);
  put(rounded(0.09, 0.04, 0.012, 0.004, 1), chrome, kx, ky, 0.021, 0, 0, tilt);
  put(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), chrome, kx, ky + 0.02, 0.026, 0, 0, PI / 2 + tilt);

  // COLD FEED PREP plate.
  const gx = 0.45;
  const gy = 2.73;
  box(signGreen, gx, gy, 0.009, 2.94, 0.46, 0.018, 0.006);
  put(atlasUv(new THREE.PlaneGeometry(2.9, 0.42), SIGN_RECT), atlas, gx, gy, 0.0185, 0, PI);
  for (const s of [-1, 1]) for (const t of [-1, 1]) dome(gx + s * 1.458, gy + t * 0.215, 0.018, 0.008);

  // Caged bulkhead lamp on a swan-neck arm, fed by conduit from above. Glow only, no slot.
  const ly = 2.37;
  put(lathe([[0, 0], [0.065, 0], [0.068, 0.006], [0.06, 0.02], [0.03, 0.028], [0, 0.028]], 20), castIron, LAMP_X, 2.46, 0, -PI / 2);
  bend([W(LAMP_X, 2.46, 0.025), W(LAMP_X, 2.46, 0.09), W(LAMP_X, 2.5, 0.16), W(LAMP_X, 2.54, LAMP_D)], 0.013, castIron, 16, 8);
  put(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 10), castIron, LAMP_X, 2.53, LAMP_D);
  put(lathe([[0, 0.06], [0.03, 0.06], [0.05, 0.045], [0.085, 0.012], [0.11, 0], [0.112, -0.006], [0.108, -0.004], [0.082, 0.006],
    [0.047, 0.038], [0.026, 0.052], [0, 0.052]], 32), enamelGreen, LAMP_X, 2.46, LAMP_D);
  put(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16), castIron, LAMP_X, 2.45, LAMP_D);
  put(new THREE.SphereGeometry(0.062, 20, 14), lampGlow, LAMP_X, ly, LAMP_D);
  ring(castIron, LAMP_X, 2.43, LAMP_D, 0.042, 0.006, 20);
  ring(castIron, LAMP_X, ly, LAMP_D, 0.072, 0.0035, 28);
  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3;
    const wire: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const phi = -0.78 * PI + (1.56 * PI * i) / 16;
      const h = 0.072 * Math.sin(phi);
      wire.push(W(LAMP_X + Math.cos(a) * h, ly - 0.072 * Math.cos(phi), LAMP_D + Math.sin(a) * h));
    }
    bend(wire, 0.0032, castIron, 32, 5);
  }
  put(new THREE.SphereGeometry(0.008, 8, 6), castIron, LAMP_X, ly - 0.074, LAMP_D);
  rod(W(LAMP_X, 2.5, 0.018), W(LAMP_X, 3.15, 0.018), 0.011, castIron);
  for (const y of [2.78, 3.02]) box(chrome, LAMP_X, y, 0.02, 0.05, 0.018, 0.026, 0.003);

  // Bench top: fish on an ice tray, mixing bowl, measuring jug, cutting board and fillet knife.
  const trx = 0.28;
  const trd = 0.42;
  box(m.steelBrushed, trx, 0.904, trd, 0.6, 0.008, 0.38, 0.003);
  for (const s of [-1, 1]) {
    box(m.steelBrushed, trx, 0.922, trd + s * 0.195, 0.62, 0.036, 0.008, 0.003);
    box(m.steelBrushed, trx + s * 0.305, 0.922, trd, 0.008, 0.036, 0.4, 0.003);
    rod(W(trx - 0.31, 0.941, trd + s * 0.196), W(trx + 0.31, 0.941, trd + s * 0.196), 0.005, chrome, 6);
    rod(W(trx + s * 0.306, 0.941, trd - 0.2), W(trx + s * 0.306, 0.941, trd + 0.2), 0.005, chrome, 6);
  }
  box(ice, trx, 0.918, trd, 0.594, 0.022, 0.375, 0.008);
  const chunk = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 150; i++) {
    const s = rng.range(0.009, 0.02);
    const place = at(trx + rng.range(-0.285, 0.285), 0.927 + s * 0.3, -(trd + rng.range(-0.178, 0.178)), rng.range(0, PI), rng.range(0, PI), rng.range(0, PI));
    b.add(chunk, ice, place.scale(V(s, s * 0.75, s * 1.1)));
  }
  const belly = fishBody(1);
  const back = fishBody(1.02, 0.4, PI - 0.8);
  const fins = fishFins();
  const eye = new THREE.SphereGeometry(0.0062, 10, 8);
  const iris = new THREE.TorusGeometry(0.0072, 0.0018, 4, 14);
  const catchOf: Array<[number, number, number]> = [[-0.01, -0.11, 0.06], [0.03, 0, PI - 0.05], [-0.02, 0.11, 0.1]];
  for (const [ox, od, yaw] of catchOf) {
    const fish = at(trx + ox, 0.95, -(trd + od), 0, yaw);
    b.add(belly, fishBelly, fish);
    b.add(back, fishBack, fish);
    b.add(fins, fishFin, fish);
    b.add(eye, m.black, fish.clone().multiply(at(0.15, 0.0125, 0.003)));
    b.add(iris, fishBelly, fish.clone().multiply(at(0.15, 0.0142, 0.003, PI / 2)));
  }
  put(lathe([[0, 0], [0.06, 0], [0.065, 0.004], [0.11, 0.03], [0.15, 0.075], [0.163, 0.1], [0.168, 0.106], [0.166, 0.11], [0.158, 0.104],
    [0.145, 0.077], [0.106, 0.034], [0.06, 0.008], [0, 0.008]], 36), chrome, -0.72, 0.9, 0.26);
  const jx = -0.3;
  const jd = 0.14;
  put(lathe([[0, 0], [0.052, 0], [0.055, 0.006], [0.06, 0.165], [0.064, 0.172], [0.06, 0.174], [0.055, 0.168], [0.05, 0.01], [0, 0.01]], 24),
    milky, jx, 0.9, jd);
  bend([W(jx + 0.058, 1.05, jd), W(jx + 0.098, 1.042, jd), W(jx + 0.104, 0.98, jd), W(jx + 0.058, 0.94, jd)], 0.008, milky, 16, 6);
  put(new THREE.ConeGeometry(0.018, 0.03, 4), milky, jx - 0.064, 1.068, jd, 0, PI / 4, PI / 2.6);
  for (let k = 0; k < 6; k++) cube(hotRed, jx - 0.01, 0.94 + k * 0.022, jd + 0.06, k % 2 ? 0.012 : 0.022, 0.0024, 0.002);
  box(hdpe, -1.95, 0.909, 0.4, 0.46, 0.018, 0.3, 0.004);
  const blade = new THREE.Shape();
  blade.moveTo(0, 0);
  blade.lineTo(0.17, 0);
  blade.quadraticCurveTo(0.2, 0.002, 0.215, 0.018);
  blade.lineTo(0, 0.022);
  blade.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.0016, bevelEnabled: false, curveSegments: 8 });
  bladeGeo.rotateX(-PI / 2);
  const knife = at(-1.92, 0.918, -0.42, 0, 0.35);
  b.add(bladeGeo, chrome, knife);
  b.add(rounded(0.11, 0.02, 0.026, 0.008, 1), m.black, knife.clone().multiply(at(-0.058, 0.01, -0.011)));
  b.add(new THREE.BoxGeometry(0.008, 0.022, 0.028), chrome, knife.clone().multiply(at(-0.002, 0.01, -0.011)));
  for (const x of [-0.035, -0.08]) b.add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 8), chrome, knife.clone().multiply(at(x, 0.0205, -0.011)));

  // Utensil rail by the board: a perforated scoop, a scrub brush and tongs on S-hooks.
  rod(W(-2.3, 1.42, 0.045), W(-1.72, 1.42, 0.045), 0.008, chrome, 10);
  for (const x of [-2.26, -1.76]) {
    rod(W(x, 1.42, 0.004), W(x, 1.42, 0.045), 0.006, chrome, 8);
    rosette(x, 1.42, 0.018);
  }
  const hookAt = (x: number) => {
    put(new THREE.TorusGeometry(0.011, 0.0025, 5, 10, PI), chrome, x, 1.42, 0.045, 0, PI / 2);
    rod(W(x, 1.42, 0.056), W(x, 1.395, 0.056), 0.0025, chrome, 5);
    put(new THREE.TorusGeometry(0.011, 0.0025, 5, 10, PI), chrome, x, 1.395, 0.067, 0, PI / 2, PI);
  };
  const scoopX = -2.18;
  const brushX = -2.0;
  const tongX = -1.84;
  for (const x of [scoopX, brushX, tongX]) hookAt(x);
  put(new THREE.TorusGeometry(0.012, 0.003, 5, 12), chrome, scoopX, 1.372, 0.067, 0, PI / 2);
  rod(W(scoopX, 1.36, 0.067), W(scoopX, 1.12, 0.067), 0.006, chrome, 8);
  put(lathe([[0, 0], [0.04, 0.002], [0.062, 0.016], [0.066, 0.022], [0.06, 0.02], [0.038, 0.006], [0, 0.004]], 24), chrome, scoopX, 1.055, 0.06, -PI / 2);
  for (let k = 0; k < 7; k++) {
    const a = (k / 6) * 2 * PI;
    const r = k === 6 ? 0 : 0.026;
    put(new THREE.CylinderGeometry(0.004, 0.004, 0.002, 6), m.black, scoopX + Math.cos(a) * r, 1.055 + Math.sin(a) * r, 0.0645, PI / 2);
  }
  put(new THREE.TorusGeometry(0.012, 0.003, 5, 12), m.black, brushX, 1.372, 0.067, 0, PI / 2);
  box(wood, brushX, 1.27, 0.067, 0.03, 0.19, 0.012, 0.004);
  box(wood, brushX, 1.13, 0.07, 0.065, 0.1, 0.024, 0.006);
  box(bristle, brushX, 1.13, 0.092, 0.058, 0.093, 0.022, 0.004);
  ring(chrome, tongX, 1.372, 0.067, 0.008, 0.002, 10);
  for (const s of [-1, 1]) {
    rod(W(tongX, 1.37, 0.067), W(tongX + s * 0.022, 1.12, 0.067), 0.004, chrome, 6);
    put(rounded(0.022, 0.03, 0.006, 0.002, 1), chrome, tongX + s * 0.024, 1.11, 0.067);
  }

  // Lower shelf: a vented green crate of frozen feed packs, and a white bucket with a blue band.
  const crate = (x: number, by: number, d: number, w: number, h: number, dp: number) => {
    box(crateGreen, x, by + 0.008, d, w - 0.02, 0.016, dp - 0.02, 0.003);
    for (const s of [-1, 1]) for (const t of [-1, 1]) box(crateGreen, x + s * (w / 2 - 0.016), by + h / 2, d + t * (dp / 2 - 0.016), 0.032, h, 0.032, 0.006);
    for (const t of [-1, 1]) {
      const side = d + t * (dp / 2 - 0.009);
      box(crateGreen, x, by + 0.025, side, w - 0.03, 0.05, 0.018, 0.004);
      box(crateGreen, x, by + h - 0.018, side, w - 0.03, 0.036, 0.022, 0.005);
      for (const y of [0.12, 0.19]) box(crateGreen, x, by + y, side, w - 0.03, 0.016, 0.014, 0.003);
      const ribs = Math.round(w / 0.09);
      for (let i = 1; i < ribs; i++) box(crateGreen, x - w / 2 + (i * w) / ribs, by + (0.05 + h - 0.036) / 2, side, 0.012, h - 0.086, 0.014, 0.003);
    }
    for (const s of [-1, 1]) {
      const end = x + s * (w / 2 - 0.009);
      box(crateGreen, end, by + 0.025, d, 0.018, 0.05, dp - 0.03, 0.004);
      box(crateGreen, end, by + h - 0.035, d, 0.022, 0.07, dp - 0.03, 0.005);
      cube(m.black, end + s * 0.0115, by + h - 0.035, d, 0.002, 0.03, 0.11);
      for (const y of [0.12, 0.19]) box(crateGreen, end, by + y, d, 0.014, 0.016, dp - 0.03, 0.003);
      const ribs = Math.round(dp / 0.09);
      for (let i = 1; i < ribs; i++) box(crateGreen, end, by + (0.05 + h - 0.07) / 2, d - dp / 2 + (i * dp) / ribs, 0.014, h - 0.12, 0.012, 0.003);
    }
    box(frozenPack, x - 0.13, by + 0.047, d, 0.24, 0.062, 0.3, 0.012);
    box(frozenPack, x + 0.13, by + 0.047, d + 0.012, 0.24, 0.062, 0.3, 0.012);
    put(rounded(0.24, 0.062, 0.3, 0.012, 1), frozenPack, x + 0.02, by + 0.109, d - 0.01, 0, 0.12);
  };
  crate(-1.55, 0.208, 0.4, 0.6, 0.3, 0.42);
  const bx = 0.33;
  const by = 0.208;
  const bd = 0.4;
  put(lathe([[0, 0], [0.14, 0], [0.143, 0.006], [0.165, 0.34], [0.172, 0.345], [0.174, 0.355], [0.168, 0.358], [0.16, 0.35], [0.138, 0.014], [0, 0.014]], 28),
    bucketWhite, bx, by, bd);
  put(lathe([[0.1445, 0.02], [0.1525, 0.14]], 28), bucketBlue, bx, by, bd);
  ring(bucketWhite, bx, by + 0.31, bd, 0.168, 0.005, 28);
  for (const s of [-1, 1]) box(bucketWhite, bx + s * 0.17, by + 0.3, bd, 0.014, 0.04, 0.03, 0.004);
  const bail: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const phi = (i / 12) * PI;
    bail.push(W(bx + 0.178 * Math.cos(phi), by + 0.3 - 0.12 * Math.sin(phi), bd + 0.205 * Math.sin(phi)));
  }
  bend(bail, 0.003, chrome, 24, 5);
  rod(W(bx - 0.045, by + 0.18, bd + 0.205), W(bx + 0.045, by + 0.18, bd + 0.205), 0.011, m.black, 10);

  // Towel over the sink's front rim: a draped cloth with two blue stripes near the hem.
  const drape = new THREE.CatmullRomCurve3([
    W(0, 0.895, 0.6), W(0, 0.92, 0.638), W(0, 0.918, 0.66), W(0, 0.909, 0.7), W(0, 0.906, 0.75),
    W(0, 0.893, 0.776), W(0, 0.84, 0.779), W(0, 0.68, 0.783), W(0, 0.52, 0.79),
  ]);
  const cloth = (x: number, width: number, v0: number, v1: number, push: number, rows: number): THREE.BufferGeometry => {
    const g = new THREE.PlaneGeometry(width, 1, 10, rows);
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i);
      const t = v0 + (0.5 - pos.getY(i)) * (v1 - v0);
      const p = drape.getPointAt(Math.min(1, t));
      const hang = THREE.MathUtils.smoothstep(t, 0.3, 0.6);
      const fold = (0.006 * Math.sin(u * 31 + 0.6) + 0.003 * Math.sin(u * 67)) * hang;
      const hem = 0.01 * Math.sin(u * 17 + 0.4) * THREE.MathUtils.smoothstep(t, 0.85, 1);
      pos.setXYZ(i, x + u * (1 - 0.05 * hang), p.y + hem, p.z - fold - push);
    }
    g.computeVertexNormals();
    return g;
  };
  b.add(cloth(1.95, 0.3, 0, 1, 0, 36), towelCloth);
  for (const [v0, v1] of [[0.86, 0.885], [0.905, 0.93]] as const) b.add(cloth(1.95, 0.3, v0, v1, 0.0018, 2), towelStripe);

  // Collision: the whole run as one block, the tap riser, the scale and its bracket, the lamp.
  b.solid(BENCH_X0, 0, -0.78, SINK_X1, 0.92, 0, 'metal');
  b.solid(TAP_X - 0.03, 0.92, -0.11, TAP_X + 0.03, 1.66, -0.06);
  b.solid(sx - 0.03, 2.19, -0.57, sx + 0.03, 2.65, 0);
  b.solid(sx - 0.15, 2.09, -0.5, sx + 0.15, 2.39, -0.42);
  b.solid(sx - 0.205, PAN_Y, -(sd + 0.205), sx + 0.205, PAN_Y + 0.07, -(sd - 0.205));
  b.solid(LAMP_X - 0.12, 2.29, -0.32, LAMP_X + 0.12, 2.56, 0);
  return b.build();
}

export const coldFeed: PieceDef = {
  id: 'containment_prep', family: 'prop', footprint: [0, 0],
  generate: (_p, rng, m) => generate(rng, m),
};
