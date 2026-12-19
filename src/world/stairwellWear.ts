import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { slab } from './kit/shapes.ts';

/**
 * Wear, stains and storytelling for the main stairwell (ep03-main-stairwell-refinement 1B and 5.1b, D8 and D9).
 *
 * Everything here is static dressing laid over the lobby fit-out (`stairwellDetail.ts`, `stairwellLobby.ts`) after
 * `public/assets/episodes/ep03/concept-art/deck-1-lobby.png`: rust weeping from the pressure leaf's rivets, a worn
 * open service cover with its lockout left hanging, damp seeping in where the drain meets the walls and corners, an
 * abandoned duffel under the west bench and a few restrained signs of the evacuation on Decks 2 and 3. It adds no
 * collider and nothing that moves on its own: what rides the leaf is parented to it, the rest is merged per material.
 * The canvases only use calls the Node test mocks stub (no pixel reads, no text metrics they must answer).
 */

type Texture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => THREE.Texture;
type Own = <T extends THREE.Material>(mat: T) => T;
type Rgb = readonly [number, number, number];
/** An atlas cell in canvas pixels: x, y, width, height. */
type Rect = readonly [number, number, number, number];

export interface WearFinishes {
  steel: THREE.Material;
  dark: THREE.Material;
  enamel: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  rail: THREE.MeshStandardMaterial;
  own: Own;
  texture: Texture;
}

const TAU = Math.PI * 2;
const RUST: Rgb = [128, 60, 24];
const RUST_DARK: Rgb = [72, 36, 18];
const GRIME: Rgb = [58, 46, 34];
const SOOT: Rgb = [24, 22, 20];
const DAMP: Rgb = [26, 31, 30];
const SALT: Rgb = [226, 220, 202];
const OIL: Rgb = [12, 10, 8];

// Keep wear in the same places after a cut or checkpoint restore.
function generator(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}
type Rand = ReturnType<typeof generator>;

const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

// ------------------------------------------------------------------ canvas helpers (mock-safe)

type Stops = ReadonlyArray<readonly [number, string]>;
function finish(g: CanvasGradient | undefined | null, stops: Stops): CanvasGradient | string {
  if (!g || typeof g.addColorStop !== 'function') return stops[0]?.[1] ?? 'transparent';
  for (const [t, c] of stops) g.addColorStop(t, c);
  return g;
}
function linear(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, stops: Stops) {
  return finish(ctx.createLinearGradient?.(x0, y0, x1, y1), stops);
}
function radial(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: Stops) {
  return finish(ctx.createRadialGradient?.(x, y, 0, x, y, Math.max(0.5, r)), stops);
}
/** Draw inside one atlas cell, clipped and translated to its corner. */
function cell(ctx: CanvasRenderingContext2D, r: Rect, draw: (w: number, h: number) => void) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(r[0], r[1], r[2], r[3]);
  ctx.clip();
  ctx.translate(r[0], r[1]);
  draw(r[2], r[3]);
  ctx.restore();
}
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: Rgb, a: number) {
  ctx.fillStyle = radial(ctx, x, y, r, [[0, rgba(c, a)], [0.55, rgba(c, a * 0.55)], [1, rgba(c, 0)]]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
/** A run of rust or grime from a point, split into a few uneven tails. */
function streak(ctx: CanvasRenderingContext2D, rnd: Rand, x: number, y: number, w: number, len: number, c: Rgb, a: number) {
  for (let k = 0; k < 3; k++) {
    const ox = (rnd() - 0.5) * w * 0.9;
    const l = len * (0.4 + rnd() * 0.6);
    const ww = Math.max(0.8, w * (0.3 + rnd() * 0.7));
    ctx.fillStyle = linear(ctx, 0, y, 0, y + l, [[0, rgba(c, a)], [0.2, rgba(c, a * 0.75)], [1, rgba(c, 0)]]);
    ctx.fillRect(x + ox - ww / 2, y, ww, l);
  }
}
function polygon(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>, x: number, y: number, s: number) {
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(x + px * s, y + py * s) : ctx.lineTo(x + px * s, y + py * s)));
  ctx.closePath();
}
/** A paint chip: an irregular flake of bare metal or rust inside a ring of exposed primer. */
function chip(ctx: CanvasRenderingContext2D, rnd: Rand, x: number, y: number, r: number, core: string, halo?: string) {
  const n = 5 + Math.floor(rnd() * 5);
  const turn = rnd() * TAU;
  const stretch = 0.55 + rnd() * 0.9;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * 0.7;
    const rr = 0.5 + rnd() * 0.65;
    const px = Math.cos(a) * rr * stretch;
    const py = Math.sin(a) * rr;
    pts.push([px * Math.cos(turn) - py * Math.sin(turn), px * Math.sin(turn) + py * Math.cos(turn)]);
  }
  if (halo) {
    polygon(ctx, pts, x, y, r * 1.45);
    ctx.fillStyle = halo;
    ctx.fill();
  }
  polygon(ctx, pts, x, y, r);
  ctx.fillStyle = core;
  ctx.fill();
}
/** A shallow scratch: a dark furrow under a bright lip, slightly bowed. */
function scratch(ctx: CanvasRenderingContext2D, rnd: Rand, x: number, y: number, len: number, angle: number, light: string, dark: string, width: number) {
  const dx = Math.cos(angle) * len;
  const dy = Math.sin(angle) * len;
  const bend = (rnd() - 0.5) * len * 0.12;
  const mx = x + dx / 2 - Math.sin(angle) * bend;
  const my = y + dy / 2 + Math.cos(angle) * bend;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x, y + width * 0.8);
  ctx.quadraticCurveTo(mx, my + width * 0.8, x + dx, y + dy + width * 0.8);
  ctx.stroke();
  ctx.lineWidth = width * 0.7;
  ctx.strokeStyle = light;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx, my, x + dx, y + dy);
  ctx.stroke();
}
function speckle(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number, count: number, dark: string, light: string) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = i % 3 ? dark : light;
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
  }
}
/** Multiply the cell's alpha by a mask so a decal fades out before its quad's edge. */
function fadeX(ctx: CanvasRenderingContext2D, w: number, h: number, edge: number) {
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, 'rgba(0,0,0,0)'], [edge, 'rgba(0,0,0,1)'], [1 - edge, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]);
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}
function fadeTop(ctx: CanvasRenderingContext2D, w: number, h: number, edge: number) {
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, 'rgba(0,0,0,0)'], [edge, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,1)']]);
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}
function fadeRound(ctx: CanvasRenderingContext2D, w: number, h: number, inner: number) {
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = radial(ctx, w / 2, h / 2, Math.min(w, h) / 2, [[0, 'rgba(0,0,0,1)'], [inner, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']]);
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
}
/** Hand lettering: each glyph set down at its own small angle and height. */
function scrawl(ctx: CanvasRenderingContext2D, rnd: Rand, text: string, x: number, y: number, size: number, color: string, weight = 600) {
  ctx.font = `${weight} ${size}px 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  let cx = x;
  for (const ch of text) {
    const advance = ctx.measureText?.(ch)?.width ?? size * 0.58;
    ctx.save();
    ctx.translate(cx, y + (rnd() - 0.5) * size * 0.12);
    ctx.rotate((rnd() - 0.5) * 0.16);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    cx += (typeof advance === 'number' && advance > 0 ? advance : size * 0.58) * (0.94 + rnd() * 0.1);
  }
}
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 700, align: CanvasTextAlign = 'center') {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
/** Knock holes in what was just painted, as worn stencil paint loses whole grains. */
function erode(ctx: CanvasRenderingContext2D, rnd: Rand, x: number, y: number, w: number, h: number, count: number) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  for (let i = 0; i < count; i++) {
    const s = 1 + 6 * rnd() ** 4;
    ctx.fillRect(x + rnd() * w, y + rnd() * h, s * (0.4 + rnd()), s * (0.4 + rnd()));
  }
  ctx.globalCompositeOperation = 'source-over';
}
/** A sheet of paper with a slightly ragged outline, yellowed toward its edges. */
function paper(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number, tone: Rgb, torn = 0) {
  const pts: Array<[number, number]> = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) pts.push([(w * i) / steps, (rnd() - 0.5) * 1.6]);
  for (let i = 1; i <= steps; i++) pts.push([w + (rnd() - 0.5) * 1.6, (h * i) / steps]);
  for (let i = steps - 1; i >= 0; i--) {
    const rip = torn > 0 && i > steps * 0.55 ? (rnd() * torn * (i - steps * 0.55)) / steps * 6 : 0;
    pts.push([(w * i) / steps, h - rip - rnd() * 1.4]);
  }
  for (let i = steps - 1; i > 0; i--) pts.push([(rnd() - 0.5) * 1.6, (h * i) / steps]);
  polygon(ctx, pts, 0, 0, 1);
  ctx.fillStyle = rgba(tone, 1);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = radial(ctx, w / 2, h / 2, Math.max(w, h) * 0.75, [[0, 'rgba(255,250,235,0)'], [0.7, 'rgba(150,120,60,0.10)'], [1, 'rgba(120,90,40,0.32)']]);
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) blob(ctx, rnd() * w, rnd() * h, 8 + rnd() * 30, GRIME, 0.04 + rnd() * 0.05);
  // Fold creases from being carried in a pocket.
  for (const f of [h / 3, (2 * h) / 3]) {
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, f, w, 1.4);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, f + 1.4, w, 1);
  }
  speckle(ctx, rnd, w, h, 90, 'rgba(60,50,40,0.18)', 'rgba(255,255,255,0.2)');
  ctx.restore();
}
function tape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(222,212,170,0.62)';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(90,80,50,0.18)';
  for (let i = -w / 2; i < w / 2; i += 3) ctx.fillRect(i, -h / 2, 1, 1.5);
  ctx.restore();
}

// ------------------------------------------------------------------ geometry helpers

/** Static detail merged per material, so each finish is one draw call. */
class Batch {
  private readonly parts = new Map<THREE.Material, { list: THREE.BufferGeometry[]; cast: boolean; order: number }>();
  add(mat: THREE.Material, geo: THREE.BufferGeometry, cast = true, order = 0) {
    const entry = this.parts.get(mat) ?? { list: [], cast, order };
    entry.list.push(geo);
    this.parts.set(mat, entry);
  }
  flush(target: THREE.Object3D) {
    for (const [mat, { list, cast, order }] of this.parts) {
      const merged = mergeGeometries(list, false);
      for (const piece of list) piece.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = 'stair_wear';
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      mesh.renderOrder = order;
      target.add(mesh);
    }
    this.parts.clear();
  }
}
/** A plane cut from an atlas cell. Its top edge is the cell's top row. */
function quad(w: number, h: number, r: Rect, size = 1024): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / size, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / size);
  }
  return g;
}
/** Remap a geometry's whole UV range into one atlas cell. */
function remap(g: THREE.BufferGeometry, r: Rect, size: number): THREE.BufferGeometry {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / size, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / size);
  }
  return g;
}
/** A wall decal: `yaw` 0 faces +Z (north wall), PI faces -Z, PI/2 faces +X (west wall), -PI/2 faces -X. */
const onWall = (g: THREE.BufferGeometry, x: number, y: number, z: number, yaw: number, roll = 0) =>
  g.rotateZ(roll).rotateY(yaw).translate(x, y, z);
/** A floor decal: the cell's top row points north (-Z) before `yaw`. */
const onFloor = (g: THREE.BufferGeometry, x: number, y: number, z: number, yaw = 0) =>
  g.rotateX(-Math.PI / 2).rotateY(yaw).translate(x, y, z);
function rod(r: number, len: number, axis: 'x' | 'y' | 'z', radial = 8) {
  const g = new THREE.CylinderGeometry(r, r, len, radial);
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return g;
}
/** A flat strap following `points`, facing `normals`, with its length laid along the cell's width. */
function ribbon(points: THREE.Vector3[], normals: THREE.Vector3[], width: number, r: Rect, size: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let total = 0;
  const run = points.map((p, i) => (total += i ? p.distanceTo(points[i - 1]!) : 0));
  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  points.forEach((p, i) => {
    const n = normals[i]!;
    t.subVectors(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!).normalize();
    side.crossVectors(t, n).normalize().multiplyScalar(width / 2);
    const u = (r[0] + ((run[i] ?? 0) / (total || 1)) * r[2]) / size;
    for (const s of [-1, 1]) {
      pos.push(p.x + side.x * s, p.y + side.y * s, p.z + side.z * s);
      nor.push(n.x, n.y, n.z);
      uvs.push(u, 1 - (r[1] + (s < 0 ? 0 : r[3])) / size);
    }
    if (i < points.length - 1) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

// ------------------------------------------------------------------ atlases

/** Hardware wear: the leaf's face, gauge and data plate, the cover's inside, the jamb strips and lock plates. */
const W_LEAF: Rect = [0, 0, 512, 704];
const W_GAUGE: Rect = [0, 704, 128, 128];
const W_COVER: Rect = [512, 0, 256, 512];
const W_PLATE_L: Rect = [512, 520, 256, 80];
const W_PLATE_R: Rect = [512, 600, 256, 80];
const W_DATA: Rect = [512, 680, 256, 144];
const W_JAMB: Rect = [776, 0, 48, 512];
const W_SIDE: Rect = [840, 0, 64, 512];

function drawLeaf(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number) {
  // The leaf's face seen from the lobby: canvas x runs from +Z (0) to -Z, canvas y from the top edge down.
  const X = (z: number) => ((0.92 - z) / 1.84) * w;
  const Y = (y: number) => ((2.5 - y) / 2.5) * h;
  for (let i = 0; i < 70; i++) blob(ctx, rnd() * w, rnd() * h, 18 + rnd() * 70, i % 3 ? GRIME : SOOT, 0.04 + rnd() * 0.06);
  // Worn stencil between the two lower ribs, painted before the rust that now runs through it.
  label(ctx, 'KEEP   CLEAR', w / 2, Y(0.5) + 12, 36, 'rgba(126,38,26,0.62)', 900);
  label(ctx, 'PRESSURE DOOR  ·  PD-01  ·  DECK 01', w / 2, Y(0.5) + 34, 14, 'rgba(40,36,32,0.55)', 700);
  erode(ctx, rnd, w * 0.1, Y(0.62), w * 0.8, 0.26 * (h / 2.5), 900);
  // Damp and boot grime from the deck up.
  ctx.fillStyle = linear(ctx, 0, Y(0.8), 0, h, [[0, rgba(GRIME, 0)], [0.55, rgba(GRIME, 0.2)], [0.9, rgba(SOOT, 0.42)], [1, rgba(SOOT, 0.6)]]);
  ctx.fillRect(0, Y(0.8), w, h - Y(0.8));
  ctx.strokeStyle = rgba(SALT, 0.2);
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 8) {
    const y = Y(0.13 + 0.03 * Math.sin(x * 0.045) + 0.015 * Math.sin(x * 0.17 + 2));
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Each countersunk fixing weeps rust down the skin.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = X(side * 0.83);
      const y = Y(0.15 + i * 0.2);
      blob(ctx, x, y, 7, RUST, 0.38);
      if (rnd() < 0.75) streak(ctx, rnd, x, y + 4, 3 + rnd() * 3, 25 + rnd() * 110, rnd() < 0.7 ? RUST : RUST_DARK, 0.42);
    }
  }
  for (const [ry, long] of [[0.085, 0.4], [2.415, 1]] as const) {
    for (let i = -3; i <= 3; i++) {
      const x = X(i * 0.21);
      blob(ctx, x, Y(ry), 6, RUST, 0.34);
      if (rnd() < 0.8) streak(ctx, rnd, x, Y(ry) + 4, 3 + rnd() * 4, (40 + rnd() * 170) * long, RUST, 0.38);
    }
  }
  // Water collects on the ribs and the sign's lower edge and runs off them.
  for (const [ry, count] of [[0.22, 7], [0.66, 9], [2.1, 11], [1.70, 5]] as const) {
    for (let k = 0; k < count; k++) {
      const z = ry === 1.7 ? (rnd() - 0.5) * 0.58 : (rnd() - 0.5) * 1.72;
      streak(ctx, rnd, X(z), Y(ry), 2 + rnd() * 5, 30 + rnd() * 150, rnd() < 0.6 ? RUST : GRIME, 0.26 + rnd() * 0.16);
    }
  }
  // Chips: thickest round the edges, where the leaf has met its frame and the trolleys.
  for (let i = 0; i < 360; i++) {
    let x = rnd() * w;
    let y = rnd() * h;
    if (i % 2 === 0) {
      const edge = Math.floor(rnd() * 4);
      if (edge === 0) x = rnd() * 22;
      else if (edge === 1) x = w - rnd() * 22;
      else if (edge === 2) y = h - rnd() * 70;
      else y = rnd() * 26;
    }
    const r = 1.2 + 15 * rnd() ** 4;
    chip(ctx, rnd, x, y, r, rnd() < 0.55 ? 'rgba(58,54,50,0.9)' : 'rgba(112,54,22,0.88)', 'rgba(150,142,124,0.45)');
  }
  // Trolley scrapes at hub height, then a scatter of single scratches.
  for (let g = 0; g < 10; g++) {
    const y0 = Y(0.32 + rnd() * 0.7);
    const x0 = rnd() * w * 0.55;
    const len = 90 + rnd() * 260;
    const angle = (rnd() - 0.5) * 0.08;
    const lines = 2 + Math.floor(rnd() * 5);
    for (let k = 0; k < lines; k++) {
      scratch(ctx, rnd, x0 + rnd() * 18, y0 + k * (1.6 + rnd() * 3), len * (0.55 + rnd() * 0.45), angle, 'rgba(238,234,222,0.34)', 'rgba(38,32,26,0.3)', 0.8 + rnd() * 0.8);
    }
  }
  for (let i = 0; i < 70; i++) {
    scratch(ctx, rnd, rnd() * w, rnd() * h, 8 + rnd() * 50, rnd() * TAU, 'rgba(238,234,222,0.28)', 'rgba(38,32,26,0.26)', 0.6 + rnd() * 0.6);
  }
  // Boot scuffs at the foot and greasy palms where people shoulder it.
  for (let i = 0; i < 46; i++) {
    ctx.strokeStyle = rgba(SOOT, 0.16 + rnd() * 0.26);
    ctx.lineWidth = 2 + rnd() * 4;
    ctx.beginPath();
    const a0 = rnd() * TAU;
    ctx.arc(rnd() * w, Y(0.03 + rnd() * 0.3), 8 + rnd() * 26, a0, a0 + 0.3 + rnd() * 0.8);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = X((rnd() - 0.5) * 0.6);
    const y = Y(1.0 + rnd() * 0.38);
    blob(ctx, x, y, 14 + rnd() * 10, SOOT, 0.08);
    for (let f = 0; f < 4; f++) blob(ctx, x - 9 + f * 6, y - 14 - (f === 0 ? 0 : 4 + rnd() * 3), 3.5, SOOT, 0.13);
  }
  speckle(ctx, rnd, w, h, 2600, 'rgba(40,30,22,0.26)', 'rgba(255,252,240,0.16)');
}

function drawGauge(ctx: CanvasRenderingContext2D, rnd: Rand, w: number) {
  const c = w / 2;
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.fillStyle = '#25282a';
  ctx.beginPath();
  ctx.arc(c, c, c - 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e6dfca';
  ctx.beginPath();
  ctx.arc(c, c, c - 9, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ad2a1d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, c - 18, start + sweep * 0.8, start + sweep);
  ctx.stroke();
  ctx.strokeStyle = '#1d1d1b';
  for (let i = 0; i <= 20; i++) {
    const a = start + (i / 20) * sweep;
    const major = i % 5 === 0;
    ctx.lineWidth = major ? 2.2 : 1;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * (c - 13), c + Math.sin(a) * (c - 13));
    ctx.lineTo(c + Math.cos(a) * (c - (major ? 23 : 18)), c + Math.sin(a) * (c - (major ? 23 : 18)));
    ctx.stroke();
    if (major) label(ctx, String(i), c + Math.cos(a) * (c - 34), c + Math.sin(a) * (c - 34) + 4, 11, '#1d1d1b', 700);
  }
  label(ctx, 'BAR', c, c + 30, 10, '#1d1d1b', 700);
  label(ctx, 'SEAL', c, c - 18, 8, '#4a463e', 700);
  // The seal has lost most of its charge.
  const a = start + (1.5 / 20) * sweep;
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(c - Math.cos(a) * 8, c - Math.sin(a) * 8);
  ctx.lineTo(c + Math.cos(a) * (c - 20), c + Math.sin(a) * (c - 20));
  ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(c, c, 5, 0, TAU);
  ctx.fill();
  // Yellowed, dusty glass with one bright reflection.
  blob(ctx, c + 10, c + 14, c - 10, [130, 108, 62], 0.2);
  for (let i = 0; i < 10; i++) blob(ctx, rnd() * w, rnd() * w, 4 + rnd() * 10, GRIME, 0.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, c - 14, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(c, c, c - 1, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function drawPlate(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number, lines: readonly string[], ground: string, ink: string) {
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  const sizes = lines.length > 2 ? [13, 19, 12, 11] : [27, 16];
  let y = lines.length > 2 ? 30 : 37;
  lines.forEach((line, i) => {
    const size = sizes[i] ?? 12;
    label(ctx, line, w / 2, y, size, ink, i === 0 || (lines.length > 2 && i === 1) ? 800 : 700);
    y += size + (lines.length > 2 ? 12 : 10);
  });
  for (const [x, yy] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13]] as const) {
    ctx.fillStyle = '#4a4540';
    ctx.beginPath();
    ctx.arc(x, yy, 4.5, 0, TAU);
    ctx.fill();
    blob(ctx, x, yy + 3, 8, RUST, 0.35);
  }
  for (let i = 0; i < 40; i++) chip(ctx, rnd, rnd() * w, rnd() < 0.5 ? rnd() * 10 : h - rnd() * 12, 1 + 5 * rnd() ** 3, 'rgba(60,56,50,0.85)');
  for (let i = 0; i < 18; i++) scratch(ctx, rnd, rnd() * w, rnd() * h, 10 + rnd() * 40, (rnd() - 0.5) * 0.6, 'rgba(255,250,230,0.3)', 'rgba(30,26,22,0.3)', 0.7);
  for (let i = 0; i < 8; i++) blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 30, GRIME, 0.1);
  ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, 'rgba(0,0,0,0)'], [0.7, 'rgba(40,30,20,0.05)'], [1, 'rgba(40,30,20,0.3)']]);
  ctx.fillRect(0, 0, w, h);
}

function drawCover(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number) {
  // The cover's inside, hinged on its left (canvas x 0) and grabbed at its free right edge.
  const Y = (y: number) => ((1.945 - y) / 1.13) * h;
  for (let i = 0; i < 26; i++) blob(ctx, rnd() * w, rnd() * h, 10 + rnd() * 40, GRIME, 0.05 + rnd() * 0.05);
  // A ghost where a label was peeled off, and the note left beside it.
  ctx.fillStyle = 'rgba(255,248,230,0.12)';
  ctx.fillRect(18, 12, 112, 36);
  ctx.strokeStyle = 'rgba(70,58,40,0.3)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(18, 12, 112, 36);
  for (let i = 0; i < 14; i++) blob(ctx, 18 + rnd() * 112, 12 + (rnd() < 0.5 ? 0 : 36), 3 + rnd() * 3, GRIME, 0.3);
  scrawl(ctx, rnd, 'ISOL. OFF 02:55', 140, 40, 13, 'rgba(24,26,30,0.85)');
  for (const y of [1.76, 0.99]) {
    blob(ctx, 5, Y(y), 10, RUST, 0.4);
    streak(ctx, rnd, 6, Y(y) + 6, 5, 70 + rnd() * 80, RUST, 0.45);
  }
  for (let i = 0; i < 230; i++) {
    let x = rnd() * w;
    let y = rnd() * h;
    const edge = Math.floor(rnd() * 5);
    if (edge === 0) x = rnd() * 14;
    else if (edge === 1 || edge === 4) x = w - rnd() * 18;
    else if (edge === 2) y = h - rnd() * 22;
    else y = rnd() * 12;
    chip(ctx, rnd, x, y, 1 + 11 * rnd() ** 4, rnd() < 0.5 ? 'rgba(52,50,48,0.9)' : 'rgba(118,58,24,0.88)', 'rgba(196,190,172,0.55)');
  }
  // Four-finger prints along the free edge where it is always pulled open.
  for (let i = 0; i < 7; i++) {
    const x = w - 26 - rnd() * 18;
    const y = Y(1.0 + rnd() * 0.85);
    for (let f = 0; f < 4; f++) blob(ctx, x + (rnd() - 0.5) * 4, y + f * 11, 6, SOOT, 0.14 + rnd() * 0.08);
  }
  for (let i = 0; i < 36; i++) scratch(ctx, rnd, rnd() * w, rnd() * h, 6 + rnd() * 40, rnd() * TAU, 'rgba(220,235,230,0.3)', 'rgba(20,26,26,0.3)', 0.7);
  ctx.fillStyle = linear(ctx, 0, h * 0.7, 0, h, [[0, rgba(GRIME, 0)], [1, rgba(GRIME, 0.4)]]);
  ctx.fillRect(0, h * 0.7, w, h * 0.3);
  speckle(ctx, rnd, w, h, 900, 'rgba(30,24,18,0.25)', 'rgba(255,255,255,0.14)');
}

function drawJamb(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number) {
  const Y = (y: number) => ((2.75 - y) / 2.75) * h;
  for (const y of [0.165, 0.505, 0.765, 1.755, 2.115]) {
    for (let k = 0; k < 2; k++) streak(ctx, rnd, 8 + rnd() * (w - 16), Y(y), 2 + rnd() * 4, 30 + rnd() * 110, RUST, 0.48);
  }
  for (let i = 0; i < 80; i++) chip(ctx, rnd, rnd() < 0.5 ? rnd() * 5 : w - rnd() * 5, rnd() * h, 1 + 4 * rnd() ** 3, 'rgba(198,192,180,0.55)');
  ctx.fillStyle = linear(ctx, 0, h * 0.82, 0, h, [[0, rgba(SOOT, 0)], [1, rgba(SOOT, 0.5)]]);
  ctx.fillRect(0, h * 0.82, w, h * 0.18);
  speckle(ctx, rnd, w, h, 260, 'rgba(110,52,22,0.35)', 'rgba(210,205,195,0.25)');
}

function drawGrease(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number) {
  for (let i = 0; i < 6; i++) {
    const x = 6 + rnd() * (w - 12);
    const len = 80 + rnd() * 300;
    const width = 2.5 + rnd() * 4;
    ctx.fillStyle = linear(ctx, 0, 0, 0, len, [[0, rgba(OIL, 0.7)], [0.8, rgba(OIL, 0.5)], [1, rgba(OIL, 0.1)]]);
    ctx.fillRect(x - width / 2, 0, width, len);
    ctx.fillStyle = rgba(OIL, 0.55);
    ctx.beginPath();
    ctx.ellipse?.(x, len, width * 0.8, width * 1.2, 0, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) blob(ctx, rnd() * w, rnd() * h * 0.4, 8 + rnd() * 16, OIL, 0.25);
  speckle(ctx, rnd, w, h, 200, 'rgba(14,12,10,0.3)', 'rgba(170,160,140,0.15)');
}

function wearAtlas(texture: Texture): THREE.Texture {
  const tex = texture(1024, 1024, (ctx) => {
    const rnd = generator(311);
    cell(ctx, W_LEAF, (w, h) => drawLeaf(ctx, rnd, w, h));
    cell(ctx, W_GAUGE, (w) => drawGauge(ctx, rnd, w));
    cell(ctx, W_COVER, (w, h) => drawCover(ctx, rnd, w, h));
    cell(ctx, W_PLATE_L, (w, h) => drawPlate(ctx, rnd, w, h, ['MECH LOCK  ·  L', 'TURN  ↻  TO SEAT'], '#d4a12c', '#1b1a17'));
    cell(ctx, W_PLATE_R, (w, h) => drawPlate(ctx, rnd, w, h, ['MECH LOCK  ·  R', 'TURN  ↺  TO SEAT'], '#d4a12c', '#1b1a17'));
    cell(ctx, W_DATA, (w, h) => drawPlate(ctx, rnd, w, h, ['STAIR CORE  ·  DECK 01', 'PRESSURE DOOR  PD-01', 'PROOF TEST 14 BAR', 'CERT 2087-114  ·  INSP 06/2090'], '#a8925f', '#2a241a'));
    cell(ctx, W_JAMB, (w, h) => drawJamb(ctx, rnd, w, h));
    cell(ctx, W_SIDE, (w, h) => drawGrease(ctx, rnd, w, h));
  });
  tex.anisotropy = 8;
  return tex;
}

/** Damp: four wall seeps (top half) and eight floor stains (bottom half). */
const seepCell = (k: number): Rect => [k * 256, 0, 256, 512];
const floorCell = (k: number): Rect => [(k % 4) * 256, 512 + Math.floor(k / 4) * 256, 256, 256];
const F_RUST = 0;
const F_DAMP = 2;
const F_OIL = 4;
const F_SCUFF = 6;

function drawSeep(ctx: CanvasRenderingContext2D, rnd: Rand, w: number, h: number) {
  const phase = rnd() * TAU;
  const tide = (x: number) => h - 96 - 34 * Math.sin(x * 0.028 + phase) - 16 * Math.sin(x * 0.11 + phase * 2) - 8 * Math.sin(x * 0.37);
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) ctx.lineTo(x, tide(x));
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = linear(ctx, 0, h - 160, 0, h, [[0, rgba(DAMP, 0.22)], [0.5, rgba(DAMP, 0.42)], [1, rgba(DAMP, 0.66)]]);
  ctx.fill();
  for (const [offset, a, lw] of [[0, 0.38, 3], [-7, 0.16, 2], [-15, 0.08, 4]] as const) {
    ctx.strokeStyle = rgba(SALT, a);
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) (x === 0 ? ctx.moveTo(x, tide(x) + offset) : ctx.lineTo(x, tide(x) + offset));
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) blob(ctx, rnd() * w, h * 0.55 + rnd() * h * 0.45, 10 + rnd() * 34, DAMP, 0.1 + rnd() * 0.1);
  for (let i = 0; i < 12; i++) {
    streak(ctx, rnd, 14 + rnd() * (w - 28), rnd() * h * 0.45, 2 + rnd() * 8, 120 + rnd() * 330, i % 4 ? RUST : GRIME, 0.3 + rnd() * 0.18);
  }
  for (let i = 0; i < 8; i++) blob(ctx, rnd() * w, rnd() * h * 0.5, 4 + rnd() * 8, RUST_DARK, 0.4);
  speckle(ctx, rnd, w, h, 500, 'rgba(40,26,16,0.3)', 'rgba(230,225,210,0.18)');
  fadeX(ctx, w, h, 0.22);
  fadeTop(ctx, w, h, 0.4);
}

function drawFloor(ctx: CanvasRenderingContext2D, rnd: Rand, kind: number, w: number, h: number) {
  const c = w / 2;
  const ring = (r: number, color: string, lw: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    const p = rnd() * TAU;
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * TAU;
      const rr = r * (1 + 0.12 * Math.sin(a * 3 + p) + 0.06 * Math.sin(a * 7 + p * 2));
      (i === 0 ? ctx.moveTo : ctx.lineTo).call(ctx, c + Math.cos(a) * rr, c + Math.sin(a) * rr * 0.9);
    }
    ctx.stroke();
  };
  if (kind < F_DAMP) {
    blob(ctx, c, c, 110, RUST, 0.42);
    for (let i = 0; i < 9; i++) blob(ctx, c + (rnd() - 0.5) * 140, c + (rnd() - 0.5) * 140, 18 + rnd() * 46, i % 2 ? RUST_DARK : RUST, 0.3);
    for (const r of [52, 78, 98]) ring(r, 'rgba(72,40,20,0.34)', 1.5 + rnd() * 2);
    ring(88, rgba(SALT, 0.16), 2);
    speckle(ctx, rnd, w, h, 600, 'rgba(70,32,14,0.4)', 'rgba(200,150,110,0.2)');
  } else if (kind < F_OIL) {
    blob(ctx, c, c, 118, DAMP, 0.5);
    for (let i = 0; i < 10; i++) blob(ctx, c + (rnd() - 0.5) * 150, c + (rnd() - 0.5) * 150, 14 + rnd() * 40, i % 3 ? DAMP : [52, 70, 42], 0.22);
    for (const r of [70, 94, 110]) ring(r, rgba(SALT, 0.14 + rnd() * 0.12), 1.5 + rnd() * 2.5);
    speckle(ctx, rnd, w, h, 420, 'rgba(20,24,22,0.35)', 'rgba(230,226,212,0.24)');
  } else if (kind < F_SCUFF) {
    for (let i = 0; i < 16; i++) {
      const x = c + (rnd() - 0.5) * 90;
      const y = c + (rnd() - 0.5) * 90;
      const r = 4 + rnd() * 16;
      ctx.fillStyle = rgba(OIL, 0.5 + rnd() * 0.25);
      ctx.beginPath();
      ctx.ellipse?.(x, y, r, r * (0.7 + rnd() * 0.4), rnd() * TAU, 0, TAU);
      ctx.fill();
    }
    blob(ctx, c, c, 80, OIL, 0.32);
    for (let i = 0; i < 3; i++) streak(ctx, rnd, c + (rnd() - 0.5) * 50, c, 6 + rnd() * 8, 60 + rnd() * 50, OIL, 0.35);
  } else {
    blob(ctx, c, c, 120, [212, 208, 196], 0.12);
    for (let i = 0; i < 46; i++) {
      ctx.strokeStyle = rgba(SOOT, 0.2 + rnd() * 0.3);
      ctx.lineWidth = 1.5 + rnd() * 3.5;
      ctx.beginPath();
      const a = rnd() * TAU;
      ctx.arc(c + (rnd() - 0.5) * 180, c + (rnd() - 0.5) * 180, 6 + rnd() * 20, a, a + 0.4 + rnd());
      ctx.stroke();
    }
    for (let i = 0; i < 30; i++) scratch(ctx, rnd, rnd() * w, rnd() * h, 10 + rnd() * 50, rnd() * TAU, 'rgba(215,210,198,0.22)', 'rgba(20,18,16,0.2)', 0.8);
  }
  fadeRound(ctx, w, h, kind >= F_SCUFF ? 0.3 : 0.45);
}

function grimeAtlas(texture: Texture): THREE.Texture {
  const tex = texture(1024, 1024, (ctx) => {
    const rnd = generator(733);
    for (let k = 0; k < 4; k++) cell(ctx, seepCell(k), (w, h) => drawSeep(ctx, rnd, w, h));
    for (let k = 0; k < 8; k++) cell(ctx, floorCell(k), (w, h) => drawFloor(ctx, rnd, k, w, h));
  });
  tex.anisotropy = 8;
  return tex;
}

/** Evacuation papers, paint and tags. The photoluminescent strip is the only cell the glow mask lights. */
const S_NOTICE: Rect = [8, 8, 300, 424];
const S_MUSTER: Rect = [320, 8, 300, 424];
const S_SPRAY: Rect = [632, 8, 384, 384];
const S_SCRAWL: Rect = [8, 448, 600, 192];
const S_CLIP: Rect = [632, 408, 220, 300];
const S_LOCKOUT: Rect = [870, 408, 120, 220];
const S_POCKET: Rect = [8, 656, 300, 200];
const S_REMNANT: Rect = [320, 656, 160, 160];
const S_TAG: Rect = [500, 656, 110, 190];
const S_GLOW: Rect = [624, 960, 400, 64];
const PEN = 'rgba(28,48,120,0.9)';
const MARKER = 'rgba(18,18,20,0.9)';

function chevrons(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number, color: string) {
  ctx.fillStyle = color;
  for (let x = 14 * scale; x < w; x += 50 * scale) {
    ctx.beginPath();
    ctx.moveTo(x, h / 2);
    ctx.lineTo(x + 18 * scale, h * 0.14);
    ctx.lineTo(x + 32 * scale, h * 0.14);
    ctx.lineTo(x + 14 * scale, h / 2);
    ctx.lineTo(x + 32 * scale, h * 0.86);
    ctx.lineTo(x + 18 * scale, h * 0.86);
    ctx.closePath();
    ctx.fill();
  }
}

function signAtlas(texture: Texture): THREE.Texture {
  const tex = texture(1024, 1024, (ctx) => {
    const rnd = generator(907);
    const tone: Rgb = [236, 232, 218];
    cell(ctx, S_NOTICE, (w, h) => {
      paper(ctx, rnd, w, h, tone, 1);
      ctx.fillStyle = '#b1261d';
      ctx.fillRect(14, 16, w - 28, 46);
      label(ctx, 'NOTICE', w / 2, 51, 32, '#f6f1e6', 900);
      const ink = '#1d1c1a';
      label(ctx, 'STATION EVACUATION', w / 2, 96, 22, ink, 900);
      label(ctx, 'IN PROGRESS', w / 2, 122, 22, ink, 900);
      label(ctx, 'ALL PERSONNEL PROCEED', w / 2, 164, 15, ink, 700);
      label(ctx, 'BY STAIR TO THE', w / 2, 184, 15, ink, 700);
      label(ctx, 'UPPER REFUGE  ·  DECK 09', w / 2, 210, 17, ink, 900);
      ctx.fillStyle = ink;
      ctx.fillRect(40, 228, w - 80, 2);
      for (const [i, line] of ['LIFTS ARE OUT OF SERVICE', 'DO NOT WAIT FOR THE LIFT', 'DO NOT RETURN FOR', 'PERSONAL BELONGINGS'].entries()) {
        label(ctx, line, w / 2, 256 + i * 22, 14, ink, 700);
      }
      // A stair pictogram and the refuge number.
      ctx.fillStyle = ink;
      for (let s = 0; s < 4; s++) ctx.fillRect(40 + s * 14, 372 - s * 10, 14, 10 + s * 10);
      label(ctx, '↑ 09', w - 56, 384, 30, ink, 900);
      label(ctx, 'STATION SAFETY OFFICE  ·  EVAC-03', w / 2, h - 12, 9, '#4a4740', 700);
      blob(ctx, w - 40, h - 50, 46, [120, 90, 40], 0.16);
      tape(ctx, 26, 10, 64, 18, -0.55);
      tape(ctx, w - 24, 12, 60, 18, 0.5);
    });
    cell(ctx, S_MUSTER, (w, h) => {
      paper(ctx, rnd, w, h, [232, 230, 220]);
      const ink = '#22211e';
      label(ctx, 'MUSTER  B-2', w / 2, 40, 26, ink, 900);
      label(ctx, 'CHECKED THROUGH STAIR CORE', w / 2, 60, 12, ink, 700);
      ctx.fillStyle = ink;
      label(ctx, 'TIME', 44, 92, 12, ink, 800, 'left');
      label(ctx, 'COUNT', 150, 92, 12, ink, 800, 'left');
      label(ctx, 'BY', 240, 92, 12, ink, 800, 'left');
      for (let r = 0; r < 9; r++) ctx.fillRect(30, 100 + r * 30, w - 60, 1.2);
      ctx.fillRect(130, 80, 1.2, 270);
      ctx.fillRect(226, 80, 1.2, 270);
      // The groups thin out. Nobody filled in the last line.
      for (const [i, [t, n, by]] of ([['03:12', '22', 'RH'], ['03:31', '9', 'RH'], ['03:47', '3', 'RH'], ['04:05', '1', '—']] as const).entries()) {
        scrawl(ctx, rnd, t, 40, 124 + i * 30, 17, PEN);
        scrawl(ctx, rnd, n, 160, 124 + i * 30, 19, PEN);
        scrawl(ctx, rnd, by, 240, 124 + i * 30, 16, PEN);
      }
      scrawl(ctx, rnd, '04:', 40, 244, 17, PEN);
      scrawl(ctx, rnd, 'LIFT DEAD - USE STAIR', 34, 384, 16, PEN);
      ctx.strokeStyle = PEN;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(34, 392);
      ctx.quadraticCurveTo(140, 398, 250, 389);
      ctx.stroke();
      tape(ctx, w / 2, 8, 80, 20, 0.04);
    });
    cell(ctx, S_SPRAY, (w, h) => {
      const paint = 'rgba(228,112,30,0.92)';
      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.moveTo(w / 2, 22);
      ctx.lineTo(w / 2 + 80, 112);
      ctx.lineTo(w / 2 + 30, 112);
      ctx.lineTo(w / 2 + 30, 168);
      ctx.lineTo(w / 2 - 30, 168);
      ctx.lineTo(w / 2 - 30, 112);
      ctx.lineTo(w / 2 - 80, 112);
      ctx.closePath();
      ctx.fill();
      label(ctx, '09', w / 2, 340, 176, paint, 900);
      // Overspray, runs from the heaviest strokes, and the wall showing through.
      for (let i = 0; i < 1400; i++) {
        const a = rnd() * TAU;
        const r = 40 + rnd() * 150;
        ctx.fillStyle = 'rgba(228,112,30,0.35)';
        ctx.fillRect(w / 2 + Math.cos(a) * r * 1.1, 200 + Math.sin(a) * r, 1.3, 1.3);
      }
      for (let i = 0; i < 9; i++) streak(ctx, rnd, w / 2 - 110 + rnd() * 220, 300 + rnd() * 30, 3, 20 + rnd() * 50, [228, 112, 30], 0.8);
      erode(ctx, rnd, 0, 0, w, h, 1500);
    });
    cell(ctx, S_SCRAWL, () => {
      scrawl(ctx, rnd, 'LIFT DEAD — WALK UP', 18, 70, 46, MARKER, 700);
      scrawl(ctx, rnd, 'B SHIFT GONE TO 9   03:40', 30, 140, 34, MARKER, 700);
      ctx.strokeStyle = MARKER;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(20, 88);
      ctx.quadraticCurveTo(250, 98, 520, 84);
      ctx.stroke();
      erode(ctx, rnd, 0, 0, 600, 192, 500);
    });
    cell(ctx, S_CLIP, (w, h) => {
      paper(ctx, rnd, w, h, [238, 236, 228]);
      const ink = '#24231f';
      label(ctx, 'EVACUATION SWEEP', w / 2, 30, 16, ink, 900);
      label(ctx, 'STAIR CORE  ·  DECKS 01–04', w / 2, 47, 10, ink, 700);
      for (let r = 0; r < 8; r++) {
        ctx.fillStyle = ink;
        ctx.fillRect(18, 70 + r * 26, 14, 14);
        ctx.fillStyle = '#f2f0e8';
        ctx.fillRect(20, 72 + r * 26, 10, 10);
        ctx.fillStyle = 'rgba(30,30,30,0.5)';
        ctx.fillRect(40, 80 + r * 26, 150 - rnd() * 50, 2);
        if (r < 5) scrawl(ctx, rnd, '✓', 17, 84 + r * 26, 18, PEN);
      }
      scrawl(ctx, rnd, 'D3 clear?', 40, 290, 16, PEN);
      blob(ctx, w * 0.7, h * 0.75, 40, GRIME, 0.25);
      for (let i = 0; i < 3; i++) blob(ctx, w * 0.3 + rnd() * 40, h * 0.5 + rnd() * 60, 10, SOOT, 0.2);
    });
    cell(ctx, S_LOCKOUT, (w, h) => {
      ctx.fillStyle = '#b8261c';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(w - 18, 0);
      ctx.lineTo(w, 18);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.lineTo(0, 18);
      ctx.closePath();
      ctx.fill();
      label(ctx, 'DANGER', w / 2, 66, 22, '#f8f2e8', 900);
      ctx.fillStyle = '#f2ede2';
      ctx.fillRect(10, 80, w - 20, 70);
      label(ctx, 'DO NOT', w / 2, 108, 18, '#151515', 900);
      label(ctx, 'OPERATE', w / 2, 132, 18, '#151515', 900);
      label(ctx, 'LOCKED OUT BY', w / 2, 170, 10, '#f8f2e8', 700);
      ctx.fillStyle = '#f2ede2';
      ctx.fillRect(14, 178, w - 28, 26);
      scrawl(ctx, rnd, 'MAINT. 2', 20, 198, 14, MARKER);
      for (let i = 0; i < 10; i++) blob(ctx, rnd() * w, rnd() * h, 8 + rnd() * 16, GRIME, 0.2);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(w / 2, 26, 9, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#c9c4b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, 26, 11, 0, TAU);
      ctx.stroke();
    });
    cell(ctx, S_POCKET, (w, h) => {
      paper(ctx, rnd, w, h, [224, 226, 220]);
      ctx.strokeStyle = 'rgba(40,60,110,0.75)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) ctx.strokeRect(20 + rnd() * 200, 30 + rnd() * 110, 20 + rnd() * 50, 12 + rnd() * 26);
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const y = 36 + rnd() * 130;
        ctx.moveTo(14, y);
        ctx.lineTo(w - 14, y + (rnd() - 0.5) * 6);
      }
      ctx.stroke();
      label(ctx, 'LIFT 01 CONTROL  ·  SHT 2/4', w / 2, 20, 13, '#2a3554', 800);
      blob(ctx, w * 0.8, h * 0.8, 50, GRIME, 0.3);
    });
    cell(ctx, S_REMNANT, (w, h) => {
      // Someone took the notice. A corner of it stays under the tape.
      ctx.fillStyle = rgba(tone, 1);
      ctx.beginPath();
      ctx.moveTo(10, 10);
      ctx.lineTo(118, 12);
      ctx.lineTo(96, 30);
      ctx.lineTo(88, 52);
      ctx.lineTo(60, 64);
      ctx.lineTo(42, 96);
      ctx.lineTo(12, 120);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b1261d';
      ctx.fillRect(16, 18, 92, 22);
      blob(ctx, 40, 50, 30, GRIME, 0.15);
      tape(ctx, 34, 30, 70, 20, -0.75);
      tape(ctx, w - 30, h - 34, 64, 20, 0.7);
    });
    cell(ctx, S_TAG, (w, h) => {
      ctx.fillStyle = '#c9ad74';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(w - 22, 0);
      ctx.lineTo(w, 22);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.lineTo(0, 22);
      ctx.closePath();
      ctx.fill();
      label(ctx, 'PERSONAL EFFECTS', w / 2, 62, 10, '#3a2d18', 800);
      ctx.fillStyle = 'rgba(58,45,24,0.6)';
      for (let r = 0; r < 4; r++) ctx.fillRect(10, 92 + r * 24, w - 20, 1);
      scrawl(ctx, rnd, 'CABIN', 14, 88, 16, PEN);
      scrawl(ctx, rnd, '2-114', 18, 114, 22, PEN);
      scrawl(ctx, rnd, 'hold for me', 10, 162, 13, PEN, 500);
      for (let i = 0; i < 8; i++) blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 18, GRIME, 0.22);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(w / 2, 24, 7, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#8f7a50';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w / 2, 24, 10, 0, TAU);
      ctx.stroke();
    });
    cell(ctx, S_GLOW, (w, h) => {
      ctx.fillStyle = '#20352a';
      ctx.fillRect(0, 0, w, h);
      chevrons(ctx, w, h, 1, '#d9f5d7');
      for (let i = 0; i < 30; i++) blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 14, SOOT, 0.3);
      for (let i = 0; i < 20; i++) scratch(ctx, rnd, rnd() * w, rnd() * h, 10 + rnd() * 30, rnd() * TAU, 'rgba(255,255,255,0.2)', 'rgba(0,0,0,0.3)', 0.8);
    });
  });
  tex.anisotropy = 8;
  return tex;
}

/** Only the photoluminescent chevrons glow, at the same atlas coordinates at a quarter of the size. */
function glowMask(texture: Texture): THREE.Texture {
  return texture(256, 256, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.save();
    ctx.translate(S_GLOW[0] / 4, S_GLOW[1] / 4);
    chevrons(ctx, S_GLOW[2] / 4, S_GLOW[3] / 4, 0.25, '#ffffff');
    ctx.restore();
  });
}

/** Waxed canvas body (rows 0..384), leather piping (384..448) and webbing (448..512). */
const D_SIZE = 512;
const D_LEATHER: Rect = [40, 392, 432, 48];
const D_WEB: Rect = [8, 452, 496, 52];

function duffelCloth(texture: Texture): THREE.Texture {
  const tex = texture(D_SIZE, D_SIZE, (ctx) => {
    const rnd = generator(4211);
    cell(ctx, [0, 0, 512, 384], (w, h) => {
      ctx.fillStyle = '#5a5436';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 150; i++) blob(ctx, rnd() * w, rnd() * h, 12 + rnd() * 50, i % 2 ? [62, 58, 36] : [128, 118, 82], 0.12 + rnd() * 0.08);
      // Plain weave.
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = y % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,230,0.04)';
        ctx.fillRect(0, y, w, 1);
      }
      for (let x = 0; x < w; x += 3) {
        ctx.fillStyle = x % 2 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,230,0.035)';
        ctx.fillRect(x, 0, 1, h);
      }
      // Wax worn pale along creases.
      for (let i = 0; i < 60; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const len = 20 + rnd() * 70;
        const a = (rnd() - 0.5) * 1.2 + (rnd() < 0.5 ? Math.PI / 2 : 0);
        scratch(ctx, rnd, x, y, len, a, 'rgba(178,166,120,0.32)', 'rgba(30,28,16,0.3)', 2 + rnd() * 2);
      }
      // Stencilled owner mark, upright on the side facing the room.
      ctx.save();
      ctx.translate(w / 2, 270);
      label(ctx, 'PROPERTY OF', 0, -34, 14, 'rgba(26,24,16,0.62)', 800);
      label(ctx, 'MED  2-114', 0, 4, 38, 'rgba(26,24,16,0.62)', 900);
      ctx.restore();
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = 'rgba(96,90,60,0.8)';
        ctx.fillRect(w / 2 - 120 + rnd() * 240, 225 + rnd() * 60, 1 + rnd() * 3, 1 + rnd() * 2);
      }
      // Dirt where it sat on decks, dust settled along the top, leather end panels with stitching.
      for (const [y0, y1] of [[0, 70], [h, h - 70]] as const) {
        ctx.fillStyle = linear(ctx, 0, y0, 0, y1, [[0, 'rgba(34,26,16,0.55)'], [1, 'rgba(34,26,16,0)']]);
        ctx.fillRect(0, Math.min(y0, y1), w, 70);
      }
      ctx.fillStyle = linear(ctx, 0, 150, 0, 236, [[0, 'rgba(170,165,148,0)'], [0.5, 'rgba(170,165,148,0.14)'], [1, 'rgba(170,165,148,0)']]);
      ctx.fillRect(0, 150, w, 86);
      for (const x0 of [0, w - 24]) {
        ctx.fillStyle = '#3d2a1b';
        ctx.fillRect(x0, 0, 24, h);
        for (let i = 0; i < 20; i++) blob(ctx, x0 + rnd() * 24, rnd() * h, 6 + rnd() * 10, [120, 86, 54], 0.22);
      }
      ctx.fillStyle = 'rgba(214,196,150,0.55)';
      for (let y = 4; y < h; y += 9) {
        ctx.fillRect(28, y, 1.6, 5);
        ctx.fillRect(w - 30, y, 1.6, 5);
      }
      speckle(ctx, rnd, w, h, 2200, 'rgba(20,18,10,0.25)', 'rgba(220,214,190,0.14)');
    });
    cell(ctx, [0, 384, 512, 64], (w, h) => {
      ctx.fillStyle = '#3b2618';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 50; i++) blob(ctx, rnd() * w, rnd() * h, 4 + rnd() * 14, [150, 108, 66], 0.25);
      speckle(ctx, rnd, w, h, 400, 'rgba(10,6,4,0.3)', 'rgba(190,150,110,0.2)');
    });
    cell(ctx, [0, 448, 512, 64], (w, h) => {
      ctx.fillStyle = '#2f3121';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = y % 2 ? 'rgba(0,0,0,0.3)' : 'rgba(170,170,130,0.16)';
        ctx.fillRect(0, y, w, 1.2);
      }
      for (let i = 0; i < 30; i++) blob(ctx, rnd() * w, rnd() * h, 6 + rnd() * 12, GRIME, 0.3);
    });
  });
  tex.anisotropy = 4;
  return tex;
}

// ------------------------------------------------------------------ the duffel

const BAG_R = 0.19;
const BAG_L = 0.62;
const BAG_CENTRE = 0.6 * BAG_R;
/** A half-empty canvas duffel slumped on the deck: flattened belly, a trough along the zip, leaning to the wall (-X). */
function bagPoint(u: number, th: number, out = new THREE.Vector3()) {
  const end = Math.pow(Math.max(0, 1 - Math.abs(2 * u - 1) ** 8), 0.16);
  const up = -Math.cos(th);
  let sx = Math.sin(th);
  let sy = up;
  if (sy < 0) {
    sy *= 0.6;
    sx *= 1 + 0.12 * -up;
  } else sy *= 0.74;
  const mid = Math.sin(Math.PI * u);
  sy -= 0.2 * mid * mid * Math.exp(-(sx * sx) / 0.12) * Math.max(0, up);
  sx -= 0.07 * Math.max(0, up);
  const wrinkle = 1 + mid * (0.026 * Math.sin(th * 7 + u * 19) + 0.017 * Math.sin(u * 41 + th * 3)) + 0.011 * Math.sin(th * 13 - u * 27);
  out.set(BAG_R * end * sx * wrinkle, Math.max(0.002, BAG_CENTRE + BAG_R * end * sy * wrinkle), (u - 0.5) * BAG_L);
  return out;
}
function bagNormal(p: THREE.Vector3) {
  const n = new THREE.Vector3(p.x, p.y - BAG_CENTRE, 0);
  if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
  n.normalize();
  const w = THREE.MathUtils.smoothstep(p.y, 0.005, 0.05);
  return new THREE.Vector3(0, 1, 0).lerp(n, w).normalize();
}
/** A point lifted `lift` off the bag's skin. */
function onBag(u: number, th: number, lift: number) {
  const p = bagPoint(u, th);
  return p.add(bagNormal(p).multiplyScalar(lift));
}

function bagBody(): THREE.BufferGeometry {
  const segU = 30;
  const segV = 36;
  const pos: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= segU; i++) {
    const u = 0.5 - 0.5 * Math.cos((Math.PI * i) / segU);
    for (let j = 0; j <= segV; j++) {
      bagPoint(u, (j / segV) * TAU, p);
      pos.push(p.x, p.y, p.z);
      // Mirrored along the length so the stencil reads from the room side (+X).
      uvs.push(1 - u, 1 - (384 * (1 - j / segV)) / D_SIZE);
    }
  }
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j;
      const b = a + segV + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function dressDuffel(cloth: THREE.Material, signs: THREE.Material, rooted: Batch, m: WearFinishes) {
  // Under the west bench (seat z 0.5..4.1), between its middle and south legs and back from its front edge.
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(-5.5, 0, 3.18),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.1),
    new THREE.Vector3(1, 1, 1),
  );
  const put = (mat: THREE.Material, g: THREE.BufferGeometry) => rooted.add(mat, g.applyMatrix4(place));

  put(cloth, bagBody());
  // Piped end seams.
  for (const u of [0.035, 0.965]) {
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < 28; j++) ring.push(onBag(u, (j / 28) * TAU, 0.003));
    put(cloth, remap(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 56, 0.0065, 5, true), D_LEATHER, D_SIZE));
  }
  // Two webbing bands round the body; their loops carry the handles.
  const strap = (pts: THREE.Vector3[], width: number) => {
    const normals = pts.map((p) => bagNormal(p));
    put(cloth, ribbon(pts, normals, width, D_WEB, D_SIZE));
  };
  for (const u of [0.27, 0.73]) {
    const loop: THREE.Vector3[] = [];
    for (let j = 0; j <= 44; j++) loop.push(onBag(u, (j / 44) * TAU, 0.0045));
    strap(loop, 0.036);
  }
  // Handles flopped either side of the zip, lifting off the canvas at their middle.
  for (const side of [1, -1]) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 22; k++) {
      const t = k / 22;
      const arc = Math.sin(Math.PI * t);
      pts.push(onBag(0.27 + 0.46 * t, Math.PI - side * (0.32 + 0.62 * arc), 0.006 + 0.022 * arc));
    }
    strap(pts, 0.03);
  }
  // The shoulder strap, unclipped at one end, slides off the wall side onto the deck.
  const shoulder = new THREE.CatmullRomCurve3([
    onBag(0.03, Math.PI + 0.5, 0.008),
    onBag(0.14, Math.PI + 0.95, 0.008),
    onBag(0.28, Math.PI + 1.4, 0.008),
    new THREE.Vector3(-0.245, 0.035, -0.02),
    new THREE.Vector3(-0.27, 0.005, 0.09),
    new THREE.Vector3(-0.25, 0.005, 0.22),
    new THREE.Vector3(-0.19, 0.005, 0.3),
    new THREE.Vector3(-0.125, 0.005, 0.275),
  ]).getSpacedPoints(40);
  strap(shoulder, 0.034);
  const buckle = slab(0.044, 0.006, 0.034).rotateY(0.9).translate(-0.12, 0.008, 0.27);
  put(m.steel, buckle);
  for (const [u, th] of [[0.02, Math.PI + 0.5], [0.98, Math.PI + 0.5]] as const) {
    const ring = new THREE.TorusGeometry(0.02, 0.0042, 6, 16);
    const at = onBag(u, th, 0.01);
    put(m.steel, ring.rotateX(0.4).translate(at.x, at.y, at.z));
  }
  // The zip along the trough, its pull left at the end it was opened from.
  const zip: THREE.Vector3[] = [];
  for (let k = 0; k <= 26; k++) zip.push(onBag(0.08 + 0.84 * (k / 26), Math.PI - 0.1, 0.003));
  put(m.dark, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zip), 60, 0.0045, 5, false));
  const pullAt = onBag(0.82, Math.PI - 0.32, 0.007);
  put(m.steel, slab(0.014, 0.004, 0.036).rotateZ(0.5).translate(pullAt.x, pullAt.y, pullAt.z));
  // A luggage tag lying against the room side.
  const tagAt = onBag(0.56, Math.PI - 1.05, 0.007);
  const tag = quad(0.05, 0.086, S_TAG);
  tag.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), bagNormal(tagAt)));
  put(signs, tag.translate(tagAt.x, tagAt.y, tagAt.z));
}

// ------------------------------------------------------------------ public

/**
 * Lay the worn layer over the lobby fit-out and the Decks 2–3 landings. `leaf` is the pressure door's leaf group
 * (its +X face looks into the lobby); `root` is the tower root. Call after `buildLobbyDetail` and `dressStairwellLobby`.
 */
export function dressWear(root: THREE.Group, leaf: THREE.Group, m: WearFinishes): void {
  const decal = (map: THREE.Texture, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    m.own(new THREE.MeshStandardMaterial({
      map, roughness, metalness: 0.08, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, ...extra,
    }));
  const wear = decal(wearAtlas(m.texture), 0.72, { metalness: 0.2 });
  const grime = grimeAtlas(m.texture);
  const seep = decal(grime, 0.8);
  const puddle = decal(grime, 0.34);
  const signs = decal(signAtlas(m.texture), 0.86, {
    metalness: 0, emissiveMap: glowMask(m.texture), emissive: new THREE.Color(0x9effc9), emissiveIntensity: 0.45,
  });
  const cloth = m.own(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
  cloth.map = cloth.bumpMap = duffelCloth(m.texture);
  cloth.bumpScale = 0.0016;
  const lockRed = m.own(new THREE.MeshStandardMaterial({ color: 0xb3261c, roughness: 0.42, metalness: 0.05 }));

  const onLeaf = new Batch();
  const rooted = new Batch();

  // ---- Pressure leaf (leaf space: face at x 0.08, z +-0.92, y 0..2.5).
  onLeaf.add(wear, quad(1.84, 2.5, W_LEAF).rotateY(Math.PI / 2).translate(0.0812, 1.25, 0), false, 1);
  // Seal pressure gauge fed from the equalising valve below it.
  onLeaf.add(m.steel, rod(0.068, 0.035, 'x', 20).translate(0.0975, 1.52, 0.58));
  onLeaf.add(m.dark, rod(0.058, 0.004, 'x', 20).translate(0.1155, 1.52, 0.58));
  onLeaf.add(wear, quad(0.112, 0.112, W_GAUGE).rotateY(Math.PI / 2).translate(0.1182, 1.52, 0.58), false, 1);
  onLeaf.add(m.steel, rod(0.011, 0.31, 'y').translate(0.1, 1.3, 0.58));
  onLeaf.add(m.dark, rod(0.031, 0.07, 'y', 6).translate(0.108, 1.13, 0.58));
  onLeaf.add(m.steel, rod(0.009, 0.06, 'x').translate(0.15, 1.13, 0.58));
  onLeaf.add(m.rail, slab(0.022, 0.024, 0.13).translate(0.184, 1.13, 0.58));
  for (const y of [1.06, 1.2]) onLeaf.add(m.steel, rod(0.02, 0.012, 'x', 6).translate(0.087, y, 0.58));
  // Riveted proof-test plate opposite.
  onLeaf.add(m.dark, slab(0.004, 0.095, 0.167).translate(0.0825, 1.5, -0.58));
  onLeaf.add(wear, quad(0.16, 0.09, W_DATA).rotateY(Math.PI / 2).translate(0.0848, 1.5, -0.58), false, 1);
  // Weld beads where the ribs were stitched on, and a dented kick guard between the bottom rib and retainer.
  for (const ry of [0.28, 0.72, 2.16]) {
    for (const side of [-1, 1]) onLeaf.add(m.steel, rod(0.007, 0.11, 'y', 5).translate(0.088, ry, side * 0.905));
  }
  onLeaf.add(m.steel, slab(0.006, 0.075, 0.6).rotateX(0.006).translate(0.085, 0.172, 0));

  // ---- Lock housings on the jambs (world space). Left is the +Z side, as Giles faces the door.
  for (const [side, plate] of [[1, W_PLATE_L], [-1, W_PLATE_R]] as const) {
    const z = -1.6 + side * 1.04;
    rooted.add(m.steel, slab(0.003, 0.075, 0.212).translate(-5.5955, 1.568, z));
    rooted.add(wear, quad(0.2, 0.0625, plate).rotateY(Math.PI / 2).translate(-5.5935, 1.568, z), false, 1);
    for (const dz of [-0.085, 0.085]) {
      rooted.add(m.steel, rod(0.0075, 0.024, 'x', 6).translate(-5.586, 1.46, z + dz));
      rooted.add(m.dark, rod(0.004, 0.008, 'x', 6).translate(-5.572, 1.46, z + dz));
    }
    rooted.add(wear, quad(0.22, 2.75, W_JAMB).rotateY(Math.PI / 2).translate(-5.7385, 1.375, z), false, 1);
    rooted.add(wear, onWall(quad(0.12, 0.91, W_SIDE), -5.7, 1.22, z + side * 0.1465, side > 0 ? 0 : Math.PI), false, 1);
    rooted.add(puddle, onFloor(quad(0.46, 0.46, floorCell(F_OIL + (side > 0 ? 0 : 1))), -5.5, 0.011, z, side), false, 1);
  }
  rooted.add(puddle, onFloor(quad(1.3, 2.0, floorCell(F_SCUFF)), -5.15, 0.011, -1.6, 0.05), false, 1);

  // ---- Service cabinet cover, swung open against the wall (inside face at z -5.74, x 0.035..0.585).
  rooted.add(wear, quad(0.55, 1.13, W_COVER).translate(0.31, 1.38, -5.7388), false, 1);
  for (const [x, y, w, h] of [[0.31, 1.932, 0.53, 0.014], [0.31, 0.828, 0.53, 0.014], [0.049, 1.38, 0.014, 1.09], [0.571, 1.38, 0.014, 1.09]] as const) {
    rooted.add(m.dark, slab(w, h, 0.007).translate(x, y, -5.7365));
  }
  rooted.add(m.enamel, slab(0.24, 0.12, 0.012).translate(0.31, 0.935, -5.733));
  rooted.add(m.steel, slab(0.25, 0.012, 0.014).translate(0.31, 0.996, -5.733));
  rooted.add(signs, quad(0.2, 0.13, S_POCKET).rotateZ(-0.04).translate(0.3, 0.985, -5.7345), false, 1);
  // The isolator's lockout, opened and left hanging from the cover's keeper.
  rooted.add(m.steel, slab(0.03, 0.018, 0.012).translate(0.55, 0.895, -5.733));
  rooted.add(m.steel, new THREE.TorusGeometry(0.016, 0.0034, 6, 14, Math.PI).rotateZ(0.25).translate(0.551, 0.874, -5.722));
  rooted.add(lockRed, slab(0.04, 0.048, 0.02).rotateZ(0.25).translate(0.556, 0.85, -5.719));
  rooted.add(signs, quad(0.055, 0.1, S_LOCKOUT).rotateZ(0.14).translate(0.566, 0.772, -5.707), false, 1);

  // ---- Damp where the drain meets the walls, and in the corners it runs to.
  const seepAt = (k: number, x: number, z: number, yaw: number, w: number, h: number, base = 0) =>
    rooted.add(seep, onWall(quad(w, h, seepCell(k % 4)), x, base + h / 2, z, yaw), false, 1);
  const stainAt = (k: number, x: number, z: number, size: number, yaw = 0) =>
    rooted.add(puddle, onFloor(quad(size, size, floorCell(k)), x, 0.011, z, yaw), false, 1);
  seepAt(0, 0.0, -5.977, 0, 1.3, 0.9);
  seepAt(1, 0.6885, -5.84, -Math.PI / 2, 0.3, 1.8);
  stainAt(F_RUST, 0.69, -5.99, 1.3);
  seepAt(2, 0.62, 9.977, Math.PI, 0.9, 1.3);
  stainAt(F_RUST + 1, 0.69, 9.99, 1.3, 2.1);
  for (const [cx, cz, k] of [[-1, 1, 0], [1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) {
    const x = cx * 5.977;
    const z = cz > 0 ? 9.977 : -5.977;
    const h = 1.2 + 0.1 * k;
    seepAt(k, x, z - cz * 0.45, cx > 0 ? -Math.PI / 2 : Math.PI / 2, 0.85, h);
    seepAt(k + 1, x - cx * 0.45, z, cz > 0 ? Math.PI : 0, 0.85, h + 0.15);
    stainAt(F_DAMP + (k % 2), cx * 5.99, cz > 0 ? 9.99 : -5.99, 1.2 + 0.1 * k, k * 1.3);
  }

  // ---- Decks 2 and 3: the quiet climb. Signs of people having gone this way, nothing of what is coming.
  for (const deck of [2, 3]) {
    const b = (deck - 1) * 4;
    const mid = b + 2;
    seepAt(deck, 5.55, -5.977, 0, 0.8, 1.5, b);
    seepAt(deck + 1, 5.977, -5.55, -Math.PI / 2, 0.8, 1.3, b);
    // Low-level route markers: north wall kick toward Flight A, east wall at the half landing toward Flight B.
    rooted.add(signs, onWall(quad(1.6, 0.08, S_GLOW), 3.6, b + 0.13, -5.976, 0), false, 1);
    rooted.add(signs, onWall(quad(1.4, 0.08, S_GLOW), 5.996, mid + 0.13, 2.6, -Math.PI / 2), false, 1);
  }
  // Deck 2: the printed notice and a sprayed refuge number by the foot of Flight A, the muster sheet on the half landing.
  rooted.add(signs, onWall(quad(0.3, 0.424, S_NOTICE), 1.62, 5.55, -5.995, 0, 0.03), false, 1);
  rooted.add(signs, onWall(quad(0.56, 0.56, S_SPRAY), 2.46, 5.62, -5.997, 0, -0.02), false, 1);
  rooted.add(signs, onWall(quad(0.3, 0.424, S_MUSTER), 5.995, 7.45, 2.25, -Math.PI / 2, -0.025), false, 1);
  // Deck 3: the notice was torn down here, a hand-written warning left in its place, the same notice again above.
  rooted.add(signs, onWall(quad(0.16, 0.16, S_REMNANT), 1.45, 9.6, -5.995, 0), false, 1);
  rooted.add(signs, onWall(quad(0.75, 0.24, S_SCRAWL), 2.32, 9.35, -5.997, 0, 0.015), false, 1);
  rooted.add(signs, onWall(quad(0.3, 0.424, S_NOTICE), 5.995, 11.45, 2.3, -Math.PI / 2, -0.05), false, 1);
  // A sweep clipboard dropped in the Deck 3 landing's north-east corner, clear of the walking line.
  const board = new THREE.Matrix4().compose(new THREE.Vector3(5.42, 8.0, -5.5), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.62), new THREE.Vector3(1, 1, 1));
  rooted.add(m.dark, slab(0.23, 0.008, 0.32).translate(0, 0.012, 0).applyMatrix4(board));
  rooted.add(m.steel, slab(0.1, 0.014, 0.034).translate(0, 0.022, -0.135).applyMatrix4(board));
  rooted.add(signs, quad(0.2, 0.272, S_CLIP).rotateX(-Math.PI / 2).translate(0, 0.0165, 0.012).applyMatrix4(board), false, 1);

  dressDuffel(cloth, signs, rooted, m);

  onLeaf.flush(leaf);
  rooted.flush(root);
}

// ------------------------------------------------------------------ paint weathering

/** Unwrapped Deck 9 tube. The paint wears through in islands on the crown
 * with fine parallel cuts where tools have dragged along the handrail. */
export function railEnamel(ctx: CanvasRenderingContext2D): void {
  const rnd = generator(7903);
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#f5990b';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = i % 2 ? '#70330c20' : '#ffedb123';
    ctx.fillRect(rnd() * width, rnd() * height, 1 + rnd() ** 5 * 32, 0.6 + rnd() * 2);
  }
  for (let i = 0; i < 152; i++) {
    const x = rnd() * width, y = rnd() * height;
    const size = 1.5 + 17 * rnd() ** 3;
    const seed = Math.floor(rnd() * 4294967296);
    for (const edge of [0, y < height / 2 ? height : -height]) {
      const roll = generator(seed);
      for (let j = 0; j < 19; j++) {
        const px = x + (roll() - 0.5) * 4.5 * size;
        const py = y + edge + (roll() - 0.5) * size * 1.6;
        const steel = roll() < 0.64 ? '#54493e' : '#793812';
        chip(ctx, roll, px, py, 0.8 + size * roll() ** 3, steel, '#a8531888');
      }
    }
  }
  for (let i = 0; i < 380; i++) {
    const x = rnd() * width, y = rnd() * height;
    const cross = i < 32;
    scratch(ctx, rnd, x, y, 4 + 76 * rnd() ** 3, (cross ? 1.2 : 0) + rnd() * 0.3 - 0.15,
      '#ffe29dba', '#492613bb', 0.5 + rnd() * 1.6);
  }
}

/**
 * Add grime runs, chips, scratches and grit to the lobby paint map (`lobbyPaint`, 1024 x 1024, tiled). Call it last
 * inside that texture's draw callback. Everything wraps across the tile's edges so the repeat stays seamless.
 */
export function weatherPaint(ctx: CanvasRenderingContext2D): void {
  const S = 1024;
  const rnd = generator(2027);
  /** Run `draw` at (x, y) and again across whichever edges something `reach` px wide would cross. */
  const tiled = (x: number, y: number, reach: number, draw: (x: number, y: number) => void) => {
    const xs = [x];
    const ys = [y];
    if (x < reach) xs.push(x + S);
    if (x > S - reach) xs.push(x - S);
    if (y < reach) ys.push(y + S);
    if (y > S - reach) ys.push(y - S);
    for (const px of xs) for (const py of ys) draw(px, py);
  };
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // Broad tonal drift, so tiles of the same paint never read as one flat colour.
  for (let i = 0; i < 90; i++) {
    const r = 60 + rnd() * 160;
    const c: Rgb = i % 2 ? [255, 250, 238] : [58, 48, 38];
    const a = i % 2 ? 0.05 : 0.055;
    tiled(rnd() * S, rnd() * S, r, (x, y) => blob(ctx, x, y, r, c, a));
  }
  // A copy drawn across an edge must be the same shape as the original, so each mark keeps its own seed.
  // Grime runs down from ledges and fixings.
  for (let i = 0; i < 150; i++) {
    const len = 80 + rnd() * 320;
    const w = 3 + rnd() * 12;
    const c = i % 5 ? GRIME : RUST;
    const a = 0.08 + rnd() * 0.12;
    const s = Math.floor(rnd() * 4294967296);
    tiled(rnd() * S, rnd() * S, len, (x, y) => streak(ctx, generator(s), x, y, w, len, c, a));
  }
  // Chips in clusters, where things are knocked, plus a scatter of single ones.
  const chipAt = (x: number, y: number, r: number) => {
    const core = rnd() < 0.62 ? 'rgba(62,58,54,0.88)' : 'rgba(110,54,24,0.85)';
    const halo = rnd() < 0.7 ? 'rgba(150,140,124,0.42)' : 'rgba(176,96,60,0.35)';
    const s = Math.floor(rnd() * 4294967296);
    tiled(x, y, r * 2, (px, py) => chip(ctx, generator(s), px, py, r, core, halo));
  };
  for (let k = 0; k < 28; k++) {
    const cx = rnd() * S;
    const cy = rnd() * S;
    const spread = 14 + rnd() * 50;
    const count = 8 + Math.floor(rnd() * 24);
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU;
      const d = spread * Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * 0.6;
      chipAt((cx + Math.cos(a) * d + S) % S, (cy + Math.sin(a) * d + S) % S, 1.2 + 13 * rnd() ** 4);
    }
  }
  for (let i = 0; i < 420; i++) chipAt(rnd() * S, rnd() * S, 1 + 7 * rnd() ** 5);
  // Rust pinpoints weeping a short way down.
  for (let i = 0; i < 170; i++) {
    const len = 6 + rnd() * 44;
    const r = 2.5 + rnd() * 3;
    const w = 1.5 + rnd() * 2;
    const s = Math.floor(rnd() * 4294967296);
    tiled(rnd() * S, rnd() * S, len, (x, y) => {
      blob(ctx, x, y, r, RUST, 0.45);
      streak(ctx, generator(s), x, y + 1, w, len, RUST, 0.3);
    });
  }
  // Scratches: groups of near-parallel scrapes, mostly level (trolleys, boots), and loose singles.
  for (let g = 0; g < 70; g++) {
    const level = rnd() < 0.7;
    const angle = level ? (rnd() - 0.5) * 0.35 : rnd() * TAU;
    const len = 30 + rnd() * 190;
    const lines = 1 + Math.floor(rnd() * 5);
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    for (let k = 0; k < lines; k++) {
      const off = k * (1.5 + rnd() * 3.5);
      const l = len * (0.5 + rnd() * 0.5);
      const width = 0.6 + rnd() * 0.9;
      const s = Math.floor(rnd() * 4294967296);
      tiled(x0 + rnd() * 10, y0 + off, l, (x, y) =>
        scratch(ctx, generator(s), x, y, l, angle, 'rgba(255,252,240,0.3)', 'rgba(32,27,22,0.3)', width));
    }
  }
  // Grit.
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 3 ? 'rgba(22,16,10,0.22)' : 'rgba(255,255,248,0.13)';
    ctx.fillRect(rnd() * S, rnd() * S, 1 + (i % 7 === 0 ? 1 : 0), 1);
  }
  ctx.restore();
}
