/**
 * Kessler habitat dressing for the south line's working rooms (ep05-south-line 3.1, 3.5, 4.4).
 *
 * The rooms keep their generic kit shell (wall_panel / wall_plain, floor_tiles, ceiling_pipes);
 * this draws what makes them Kessler on top: welded frame ribs and stringers under the ceiling,
 * a kick plate, dado band and cornice along the walls, corner guards, worn floor paint where work
 * happens, contact shade, stamped frame numbers and way plates, and one or two fittings that say
 * what each room was for. Everything is in world space and steps around the room's props,
 * signs, lamps, ports and door frames. It makes no solids, lights or UI; the caller merges it.
 */
import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import type { RoomData } from '../../../data/types/level.ts';
import type { KesslerSurfaces } from './fittings.ts';

type Side = 'n' | 'e' | 's' | 'w';
type Facing = 'N' | 'E' | 'S' | 'W';
type Ctx = CanvasRenderingContext2D;
type Cell = readonly [number, number];
type Draw = (c: Ctx, w: number, h: number) => void;
interface Aabb { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }

/** Mesh yaw that turns local +z to face each way (+z is south, +x east). */
const RY: Record<Facing, number> = { S: 0, E: Math.PI / 2, N: Math.PI, W: -Math.PI / 2 };
/** The way a wall on each side of a cell faces into the room. */
const SIDE_FACING: Record<Side, Facing> = { n: 'S', e: 'W', s: 'N', w: 'E' };
/** Outward normal of each cell side. */
const NORMAL: Record<Side, readonly [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
/** Floor text turned to read upright for someone walking that way. */
const READ_RY: Record<Facing, number> = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
const SIDES: readonly Side[] = ['n', 'e', 's', 'w'];
/** Wall inner face from the cell centre (modular grid: 2 m half cell less the 0.25 m wall). */
const FACE = 1.75;
/** Floor paint lift: above puddle decals (0.003), level with the corridor lane. */
const PAINT_Y = 0.004;
const SHADE_Y = 0.0032;

/** Local frame on a wall face or the floor: local +z points the frame's facing, +x to its left-hand along. */
class Frame {
  readonly ry: number;
  private readonly c: number;
  private readonly sn: number;
  readonly facing: Facing;
  readonly ox: number;
  readonly oz: number;
  constructor(facing: Facing, ox: number, oz: number) {
    this.facing = facing;
    this.ox = ox;
    this.oz = oz;
    this.ry = RY[facing];
    this.c = Math.round(Math.cos(this.ry));
    this.sn = Math.round(Math.sin(this.ry));
  }
  x(lx: number, lz: number): number { return this.ox + lx * this.c + lz * this.sn; }
  z(lx: number, lz: number): number { return this.oz - lx * this.sn + lz * this.c; }
  /** Local x of a world point. */
  lx(x: number, z: number): number { return (x - this.ox) * this.c - (z - this.oz) * this.sn; }
  /** Local z (distance out from the frame) of a world point. */
  lz(x: number, z: number): number { return (x - this.ox) * this.sn + (z - this.oz) * this.c; }
}

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return [el, el.getContext('2d')!];
}

function texture(el: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Dirt and rust bloom over paint already on the canvas. */
function grime(c: Ctx, x: number, y: number, w: number, h: number, rng: Rng, count: number, strength = 1): void {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < count; i++) {
    const rust = rng.chance(0.35);
    c.fillStyle = rust ? `rgba(118,62,24,${(rng.range(0.05, 0.18) * strength).toFixed(3)})` : `rgba(30,26,20,${(rng.range(0.04, 0.14) * strength).toFixed(3)})`;
    const r = rng.range(1, Math.max(2, Math.min(w, h) * 0.12));
    c.beginPath();
    c.ellipse(x + rng.range(0, w), y + rng.range(0, h), r, r * rng.range(0.3, 1), rng.range(0, Math.PI), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** Knock paint out of the canvas: alpha-tested paint reads as chipped, not faded. */
function chip(c: Ctx, x: number, y: number, w: number, h: number, rng: Rng, count: number, size: number): void {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  for (let i = 0; i < count; i++) {
    const r = rng.range(size * 0.3, size);
    c.beginPath();
    c.ellipse(x + rng.range(0, w), y + rng.range(0, h), r * rng.range(1, 3), r, rng.range(-0.3, 0.3), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

const FONT = '"DIN Condensed","Arial Narrow","Roboto Condensed",Arial,sans-serif';

/** Font size that fits `text` in `maxW`, starting from `size`. */
function fit(c: Ctx, text: string, maxW: number, size: number, weight = 700): number {
  let px = Math.max(6, Math.floor(size));
  for (;;) {
    c.font = `${weight} ${px}px ${FONT}`;
    if (c.measureText(text).width <= maxW || px <= 6) return px;
    px = Math.floor(px * 0.92);
  }
}

function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// ---- Shared per level (one set per KesslerSurfaces) ----------------------------------------

/** Floor paint atlas rows, full width so they repeat along a line: [top px, height px, metres per repeat]. */
type Row = 'yellow' | 'hazard' | 'ivory' | 'dash';
const ROWS: Record<Row, readonly [number, number, number]> = {
  yellow: [8, 48, 2],
  hazard: [72, 128, 1.6],
  ivory: [216, 48, 2],
  dash: [280, 48, 1.6],
};
const ATLAS_H = 512;

interface Shared {
  paint: THREE.MeshStandardMaterial;
  shade: THREE.MeshBasicMaterial;
  flats: Map<string, THREE.MeshStandardMaterial>;
}
const SHARED = new WeakMap<KesslerSurfaces, Shared>();

function floorPaint(): THREE.MeshStandardMaterial {
  const [el, c] = canvas(1024, ATLAS_H);
  const rng = new Rng('kessler-habitat-floor-paint');
  const yellow = '#c49527';
  c.fillStyle = yellow;
  c.fillRect(0, 11, 1024, 42);
  c.fillStyle = '#cdc4a8';
  c.fillRect(0, 219, 1024, 42);
  c.fillStyle = yellow;
  c.fillRect(0, 283, 384, 42);
  c.fillRect(512, 283, 384, 42);
  c.fillStyle = '#c99a28';
  c.fillRect(0, 75, 1024, 122);
  c.fillStyle = '#1c1b18';
  for (let i = -1; i <= 10; i++) {
    const x = i * 128;
    c.beginPath();
    c.moveTo(x, 75);
    c.lineTo(x + 64, 75);
    c.lineTo(x - 64, 197);
    c.lineTo(x - 128, 197);
    c.closePath();
    c.fill();
  }
  for (const row of Object.values(ROWS)) {
    const [y, h] = row;
    grime(c, 0, y, 1024, h, rng, 220, 1.2);
    chip(c, 0, y, 1024, h, rng, 260, h * 0.09);
    // Ragged edges where the paint lifted off the tile.
    chip(c, 0, y + 1, 1024, 4, rng, 90, 3);
    chip(c, 0, y + h - 5, 1024, 4, rng, 90, 3);
  }
  const map = texture(el, true);
  const mat = new THREE.MeshStandardMaterial({
    map, alphaTest: 0.45, roughness: 0.86, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  mat.name = 'kesslerFloorPaint';
  mat.userData['keepUvs'] = true;
  return mat;
}

/** Left half: soft box for contact under furniture. Right half: falloff from a wall foot (dark at v=1). */
function shadeMaterial(): THREE.MeshBasicMaterial {
  const [el, c] = canvas(128, 64);
  for (let i = 0; i < 18; i++) {
    const inset = 2 + i * 1.6;
    c.fillStyle = 'rgba(0,0,0,0.05)';
    roundRect(c, inset, inset, 64 - inset * 2, 64 - inset * 2, Math.max(1, 14 - i * 0.7));
    c.fill();
  }
  const g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.35, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(66, 0, 60, 64);
  const mat = new THREE.MeshBasicMaterial({
    map: texture(el), transparent: true, depthWrite: false, color: 0xffffff,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  mat.name = 'kesslerContactShade';
  mat.userData['keepUvs'] = true;
  return mat;
}

function shared(s: KesslerSurfaces): Shared {
  let kit = SHARED.get(s);
  if (!kit) {
    kit = { paint: floorPaint(), shade: shadeMaterial(), flats: new Map() };
    SHARED.set(s, kit);
  }
  return kit;
}

/** A plain colour the merger folds into its shared vertex-colour buckets. */
function flat(kit: Shared, hex: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${hex}:${roughness}:${metalness}`;
  let mat = kit.flats.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color: hex, roughness, metalness });
    mat.userData['flat'] = true;
    kit.flats.set(key, mat);
  }
  return mat;
}

// ---- Per room: stamped plates and stencils on one canvas ----------------------------------

/** Shelf-packed label atlas for one room: every plate, tag and stencil in it is one material. */
class Labels {
  private readonly el: HTMLCanvasElement;
  private readonly c: Ctx;
  private x = 0;
  private y = 0;
  private row = 0;
  private mat: THREE.MeshStandardMaterial | null = null;
  private readonly name: string;
  constructor(name: string) {
    this.name = name;
    const [el, c] = canvas(1024, 1024);
    this.el = el;
    this.c = c;
  }
  /** Draws a `w` x `h` metre label; returns its UV rect [u0, v0, u1, v1], or null when the sheet is full. */
  add(w: number, h: number, draw: Draw, ppm = 420): readonly [number, number, number, number] | null {
    const scale = Math.min(ppm, 1000 / w, 600 / h);
    const pw = Math.max(8, Math.ceil(w * scale));
    const ph = Math.max(8, Math.ceil(h * scale));
    if (this.x + pw > 1024) {
      this.x = 0;
      this.y += this.row + 6;
      this.row = 0;
    }
    if (this.y + ph > 1024) return null;
    const { c } = this;
    c.save();
    c.translate(this.x, this.y);
    c.beginPath();
    c.rect(0, 0, pw, ph);
    c.clip();
    draw(c, pw, ph);
    c.restore();
    const rect = [(this.x + 0.5) / 1024, 1 - (this.y + ph - 0.5) / 1024, (this.x + pw - 0.5) / 1024, 1 - (this.y + 0.5) / 1024] as const;
    this.x += pw + 6;
    this.row = Math.max(this.row, ph);
    return rect;
  }
  material(): THREE.MeshStandardMaterial {
    if (!this.mat) {
      this.mat = new THREE.MeshStandardMaterial({
        map: texture(this.el), alphaTest: 0.4, roughness: 0.62, metalness: 0.18,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      this.mat.name = `kesslerLabels:${this.name}`;
      this.mat.userData['keepUvs'] = true;
    }
    return this.mat;
  }
  /** Mark the sheet for upload once every label is drawn. */
  finish(): void {
    if (this.mat?.map) this.mat.map.needsUpdate = true;
  }
}

/** Fit a quad's 0..1 UVs into an atlas rect. */
function mapUv(geo: THREE.BufferGeometry, rect: readonly [number, number, number, number]): void {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, rect[0] + uv.getX(i) * (rect[2] - rect[0]), rect[1] + uv.getY(i) * (rect[3] - rect[1]));
  }
  uv.needsUpdate = true;
}

// ---- Label art ---------------------------------------------------------------------------

type Palette = readonly [string, string];
/** The station's plate colours (stations.ts): field, lettering. */
const PLATE = {
  ivory: ['#cfc3a0', '#1d201d'],
  dark: ['#1c2826', '#eadfbd'],
  brass: ['#ae9152', '#21180a'],
  ochre: ['#d89c2e', '#17130a'],
  paper: ['#d9d0b4', '#26231c'],
  red: ['#7d2a20', '#f3e5c6'],
} as const satisfies Record<string, Palette>;

/** Stamped plate: rounded field, engraved rule, centred lines with the first one larger; `arrow` adds a chevron. */
function plateArt(p: Palette, lines: readonly string[], rng: Rng, arrow: -1 | 0 | 1 = 0): Draw {
  return (c, w, h) => {
    const r = Math.min(w, h) * 0.14;
    c.fillStyle = p[0];
    roundRect(c, 1, 1, w - 2, h - 2, r);
    c.fill();
    const ins = Math.max(3, Math.min(w, h) * 0.09);
    c.strokeStyle = p[1];
    c.globalAlpha = 0.7;
    c.lineWidth = Math.max(1, Math.min(w, h) * 0.03);
    roundRect(c, ins, ins, w - ins * 2, h - ins * 2, r * 0.6);
    c.stroke();
    c.globalAlpha = 1;
    let left = ins * 1.8;
    let right = w - ins * 1.8;
    if (arrow !== 0) {
      const aw = (h - ins * 2) * 0.62;
      const cx = arrow > 0 ? right - aw * 0.5 : left + aw * 0.5;
      const cy = h / 2;
      c.fillStyle = p[1];
      c.beginPath();
      c.moveTo(cx + arrow * aw * 0.5, cy);
      c.lineTo(cx - arrow * aw * 0.4, cy - aw * 0.5);
      c.lineTo(cx - arrow * aw * 0.4, cy - aw * 0.18);
      c.lineTo(cx - arrow * aw * 0.5, cy - aw * 0.18);
      c.lineTo(cx - arrow * aw * 0.5, cy + aw * 0.18);
      c.lineTo(cx - arrow * aw * 0.4, cy + aw * 0.18);
      c.lineTo(cx - arrow * aw * 0.4, cy + aw * 0.5);
      c.closePath();
      c.fill();
      if (arrow > 0) right -= aw * 1.25;
      else left += aw * 1.25;
    }
    const n = lines.length;
    const unit = (h - ins * 2.6) / (n > 1 ? 1.3 + (n - 1) : 1);
    c.fillStyle = p[1];
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let y = ins * 1.3;
    lines.forEach((line, i) => {
      const share = i === 0 && n > 1 ? 1.3 : 1;
      const px = fit(c, line, right - left, unit * share * 0.8, i === 0 ? 700 : 600);
      c.font = `${i === 0 ? 700 : 600} ${px}px ${FONT}`;
      c.fillText(line, (left + right) / 2, y + (unit * share) / 2);
      y += unit * share;
    });
    grime(c, 0, 0, w, h, rng, 14, 0.9);
  };
}

/** Stencilled floor or wall lettering: paint only, chipped by traffic. */
function stencilArt(colour: string, text: string, rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = colour;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const px = fit(c, text, w * 0.94, h * 0.8, 800);
    c.font = `800 ${px}px ${FONT}`;
    c.fillText(text, w / 2, h * 0.54);
    // Stencil bridges through the letters.
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.fillRect(0, h * 0.5, w, Math.max(1, h * 0.035));
    c.restore();
    chip(c, 0, 0, w, h, rng, Math.round(w / 6), h * 0.06);
  };
}

/** Clipboard sheet: title, ruled lines, pencil entries. */
function sheetArt(title: string, rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#d8d1bc';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#25231e';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.font = `700 ${fit(c, title, w * 0.86, h * 0.1)}px ${FONT}`;
    c.fillText(title, w * 0.07, h * 0.05);
    c.strokeStyle = 'rgba(60,80,110,0.5)';
    c.lineWidth = 1;
    for (let y = h * 0.2; y < h * 0.95; y += h * 0.065) {
      c.beginPath();
      c.moveTo(w * 0.05, y);
      c.lineTo(w * 0.95, y);
      c.stroke();
      if (rng.chance(0.75)) {
        c.strokeStyle = 'rgba(35,32,30,0.75)';
        c.beginPath();
        let x = w * 0.07;
        c.moveTo(x, y - 2);
        const end = w * rng.range(0.35, 0.9);
        while (x < end) {
          x += rng.range(2, 5);
          c.lineTo(x, y - 2 - rng.range(0, h * 0.03));
        }
        c.stroke();
        c.strokeStyle = 'rgba(60,80,110,0.5)';
      }
    }
    grime(c, 0, 0, w, h, rng, 10, 0.6);
  };
}

/** The reception clock's face, stopped at 07:52:38. */
function clockArt(rng: Rng): Draw {
  return (c, w) => {
    const r = w / 2;
    c.fillStyle = '#d7cfb6';
    c.beginPath();
    c.arc(r, r, r - 1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1b1c1a';
    c.strokeStyle = '#1b1c1a';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      c.lineWidth = big ? r * 0.035 : r * 0.012;
      c.beginPath();
      c.moveTo(r + Math.sin(a) * r * (big ? 0.76 : 0.84), r - Math.cos(a) * r * (big ? 0.76 : 0.84));
      c.lineTo(r + Math.sin(a) * r * 0.9, r - Math.cos(a) * r * 0.9);
      c.stroke();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${Math.round(r * 0.2)}px ${FONT}`;
    for (let n = 1; n <= 12; n++) {
      const a = (n / 12) * Math.PI * 2;
      c.fillText(String(n), r + Math.sin(a) * r * 0.62, r - Math.cos(a) * r * 0.62);
    }
    c.font = `600 ${Math.round(r * 0.075)}px ${FONT}`;
    c.fillText('KESSLER DEEP', r, r * 1.38);
    const hand = (turns: number, len: number, width: number, colour: string) => {
      const a = turns * Math.PI * 2;
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(r - Math.sin(a) * r * 0.12, r + Math.cos(a) * r * 0.12);
      c.lineTo(r + Math.sin(a) * r * len, r - Math.cos(a) * r * len);
      c.stroke();
    };
    hand((7 + 52 / 60) / 12, 0.46, r * 0.06, '#151614');
    hand(52.6 / 60, 0.72, r * 0.04, '#151614');
    hand(38 / 60, 0.78, r * 0.015, '#8b2a1e');
    grime(c, 0, 0, w, w, rng, 18, 0.8);
  };
}

/** A round gauge face, needle at `at` (0..1 of the sweep). */
function gaugeArt(title: string, at: number, rng: Rng): Draw {
  return (c, w) => {
    const r = w / 2;
    c.fillStyle = '#d6cfba';
    c.beginPath();
    c.arc(r, r, r - 1, 0, Math.PI * 2);
    c.fill();
    const a0 = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    c.strokeStyle = '#8b2a1e';
    c.lineWidth = r * 0.08;
    c.beginPath();
    c.arc(r, r, r * 0.74, a0 + sweep * 0.8, a0 + sweep);
    c.stroke();
    c.strokeStyle = '#1c1c1a';
    for (let i = 0; i <= 20; i++) {
      const a = a0 + (i / 20) * sweep;
      c.lineWidth = i % 5 === 0 ? r * 0.04 : r * 0.015;
      c.beginPath();
      c.moveTo(r + Math.cos(a) * r * (i % 5 === 0 ? 0.66 : 0.72), r + Math.sin(a) * r * (i % 5 === 0 ? 0.66 : 0.72));
      c.lineTo(r + Math.cos(a) * r * 0.82, r + Math.sin(a) * r * 0.82);
      c.stroke();
    }
    c.fillStyle = '#1c1c1a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${Math.round(r * 0.17)}px ${FONT}`;
    c.fillText(title, r, r * 1.45);
    const a = a0 + at * sweep;
    c.strokeStyle = '#151513';
    c.lineWidth = r * 0.05;
    c.beginPath();
    c.moveTo(r, r);
    c.lineTo(r + Math.cos(a) * r * 0.7, r + Math.sin(a) * r * 0.7);
    c.stroke();
    grime(c, 0, 0, w, w, rng, 10, 0.7);
  };
}

/** Reception safety board: the count nobody reset. */
function safetyArt(rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#e1dac4';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f5a3f';
    c.fillRect(0, 0, w, h * 0.2);
    c.fillStyle = '#efe7cf';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${fit(c, 'SAFETY FIRST · KESSLER DEEP', w * 0.9, h * 0.12)}px ${FONT}`;
    c.fillText('SAFETY FIRST · KESSLER DEEP', w / 2, h * 0.1);
    c.fillStyle = '#1e1f1c';
    c.font = `700 ${fit(c, 'DAYS WITHOUT A LOST-TIME INCIDENT', w * 0.88, h * 0.09)}px ${FONT}`;
    c.fillText('DAYS WITHOUT A LOST-TIME INCIDENT', w / 2, h * 0.3);
    const digits = '0214';
    const dw = w * 0.15;
    for (let i = 0; i < 4; i++) {
      const x = w / 2 + (i - 2) * dw * 1.12 + dw * 0.06;
      c.fillStyle = '#1b1c1a';
      c.fillRect(x, h * 0.4, dw, h * 0.4);
      c.fillStyle = '#ece4cc';
      c.font = `700 ${Math.round(h * 0.34)}px ${FONT}`;
      c.fillText(digits[i]!, x + dw / 2, h * 0.61);
    }
    c.fillStyle = '#1e1f1c';
    c.font = `600 ${fit(c, 'PREVIOUS BEST 0311 · REPORT EVERY NEAR MISS', w * 0.86, h * 0.065)}px ${FONT}`;
    c.fillText('PREVIOUS BEST 0311 · REPORT EVERY NEAR MISS', w / 2, h * 0.9);
    grime(c, 0, 0, w, h, rng, 40);
  };
}

/** Bathymetric chart of the trench, pencilled over by the survey team. */
function chartArt(rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#d5ccb0';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(70,90,100,0.25)';
    c.lineWidth = 1;
    for (let x = 0; x < w; x += w / 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += h / 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    // Contours round the trench axis, darker and closer as it deepens.
    const axis = (x: number) => h * (0.55 + 0.12 * Math.sin(x / w * 5.1) + 0.05 * Math.sin(x / w * 13));
    for (let k = 1; k <= 9; k++) {
      c.strokeStyle = `rgba(${40 + k * 4},${70 + k * 3},${92},${0.35 + k * 0.05})`;
      c.lineWidth = k % 3 === 0 ? 2 : 1;
      for (const dir of [-1, 1]) {
        c.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const off = dir * h * (0.5 - k * 0.05) * (1 + 0.08 * Math.sin(x * 0.013 + k));
          const y = axis(x) + off;
          if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.stroke();
      }
    }
    c.fillStyle = '#233a44';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = `600 ${Math.round(h * 0.035)}px ${FONT}`;
    for (let i = 0; i < 22; i++) c.fillText(String(Math.round(rng.range(380, 1140))), rng.range(0.03, 0.95) * w, rng.range(0.15, 0.95) * h);
    c.font = `800 ${fit(c, 'KESSLER TRENCH · SOUTH SECTOR · SHEET 3', w * 0.5, h * 0.06)}px ${FONT}`;
    c.fillText('KESSLER TRENCH · SOUTH SECTOR · SHEET 3', w * 0.03, h * 0.07);
    // Survey runs in pencil, the station ringed in red.
    c.strokeStyle = 'rgba(40,38,34,0.7)';
    c.setLineDash([8, 6]);
    c.lineWidth = 1.5;
    for (let r = 0; r < 4; r++) {
      c.beginPath();
      c.moveTo(w * (0.1 + r * 0.06), h * 0.2);
      c.lineTo(w * (0.62 + r * 0.08), h * 0.92);
      c.stroke();
    }
    c.setLineDash([]);
    c.strokeStyle = '#8b2a1e';
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(w * 0.42, axis(w * 0.42), w * 0.035, h * 0.09, 0.2, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#8b2a1e';
    c.font = `700 ${Math.round(h * 0.045)}px ${FONT}`;
    c.fillText('STATION', w * 0.46, axis(w * 0.42) - h * 0.1);
    grime(c, 0, 0, w, h, rng, 60, 0.7);
  };
}

/** Enamel plaque: berths in plan, the station's crest line. */
function docksArt(rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#1d2b2a';
    roundRect(c, 1, 1, w - 2, h - 2, h * 0.05);
    c.fill();
    c.strokeStyle = '#d9cfae';
    c.fillStyle = '#d9cfae';
    c.lineWidth = Math.max(1.5, h * 0.008);
    roundRect(c, h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08, h * 0.03);
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${fit(c, 'KESSLER DEEP · DOCKING ARRANGEMENT', w * 0.8, h * 0.08)}px ${FONT}`;
    c.fillText('KESSLER DEEP · DOCKING ARRANGEMENT', w / 2, h * 0.12);
    // Trunk corridor with three berths off it.
    const trunkY = h * 0.34;
    c.strokeRect(w * 0.08, trunkY - h * 0.04, w * 0.84, h * 0.08);
    for (let b = 0; b < 3; b++) {
      const cx = w * (0.22 + b * 0.28);
      c.strokeRect(cx - w * 0.02, trunkY + h * 0.04, w * 0.04, h * 0.12);
      c.beginPath();
      c.ellipse(cx, trunkY + h * 0.38, w * 0.06, h * 0.22, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(cx, trunkY + h * 0.18, h * 0.025, 0, Math.PI * 2);
      c.fill();
      c.font = `700 ${Math.round(h * 0.05)}px ${FONT}`;
      c.fillText(`BERTH ${b + 1}`, cx, trunkY + h * 0.38);
    }
    c.font = `600 ${Math.round(h * 0.04)}px ${FONT}`;
    c.fillText('TRUNK · MATING COLLARS AT HATCH LEVEL · EQUALISE BEFORE OPENING', w / 2, h * 0.92);
    grime(c, 0, 0, w, h, rng, 30, 0.5);
  };
}

/** Dive tally board: a numbered hook per diver, tag on means in the water. */
function tallyArt(rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#e0d8c0';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f5a3f';
    c.fillRect(0, 0, w, h * 0.15);
    c.fillStyle = '#efe7cf';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 ${fit(c, 'DIVE TALLY', w * 0.8, h * 0.1)}px ${FONT}`;
    c.fillText('DIVE TALLY', w / 2, h * 0.075);
    c.fillStyle = '#1e1f1c';
    c.font = `700 ${Math.round(h * 0.055)}px ${FONT}`;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        c.fillText(String(row * 6 + i + 1), w * (0.1 + 0.16 * i), h * (row === 0 ? 0.23 : 0.615));
      }
    }
    c.font = `600 ${fit(c, 'TAG ON BEFORE YOU DIVE · TAG OFF WHEN DRY', w * 0.92, h * 0.05)}px ${FONT}`;
    c.fillText('TAG ON BEFORE YOU DIVE · TAG OFF WHEN DRY', w / 2, h * 0.93);
    grime(c, 0, 0, w, h, rng, 30);
  };
}

/** Handwritten notice taped up outside the annex. */
function noticeArt(rng: Rng): Draw {
  return (c, w, h) => {
    c.fillStyle = '#ddd6c2';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(190,170,100,0.55)';
    c.fillRect(w * 0.35, 0, w * 0.3, h * 0.06);
    c.fillStyle = '#1f2330';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const hand = '"Segoe Print","Bradley Hand","Comic Sans MS",cursive';
    const lines = ['ANNEX SEALED', 'Samples stay inside.', 'Nobody crosses the', 'tape without asking.'];
    lines.forEach((line, i) => {
      c.font = `${i === 0 ? 700 : 400} ${Math.round(h * (i === 0 ? 0.13 : 0.085))}px ${hand}`;
      c.save();
      c.translate(w * 0.08, h * (0.2 + i * 0.19));
      c.rotate(rng.range(-0.04, 0.03));
      c.fillText(line, 0, 0);
      c.restore();
    });
    c.strokeStyle = '#1f2330';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(w * 0.08, h * 0.29);
    c.lineTo(w * 0.78, h * 0.28);
    c.stroke();
    grime(c, 0, 0, w, h, rng, 16, 0.6);
  };
}

// ---- Room footprint ----------------------------------------------------------------------

/** Floor props: [width, height, depth, origin at back face (1) or centre (0)]. */
const FLOOR_PROPS: Record<string, readonly [number, number, number, 0 | 1]> = {
  office_desk: [1.7, 1.3, 0.8, 0],
  chair: [0.6, 1.05, 0.6, 0],
  filing_cabinet: [0.5, 1.32, 0.68, 0],
  bookshelf: [1.1, 2.1, 0.45, 0],
  crate_stack: [1.7, 1.65, 0.85, 0],
  water_cooler: [0.32, 1.3, 0.33, 0],
  ppe_locker: [0.6, 1.9, 0.52, 1],
  storage_shelf: [1.2, 1.95, 0.5, 0],
  workbench: [2.4, 1.87, 0.8, 1],
  gas_cylinder_rack: [1.05, 1.72, 0.34, 1],
  instrument_cart: [0.8, 1.2, 0.55, 0],
  lab_cabinet: [1.2, 1.8, 0.47, 0],
  lab_bench: [2.0, 1.5, 0.76, 0],
  prep_cart: [0.9, 1.0, 0.6, 0],
  hardware_rack: [1.8, 2.2, 0.6, 1],
  gurney: [0.76, 0.95, 2.0, 0],
  // Kessler set pieces (kit.ts bounds), all centred.
  kd_map: [2, 1.6, 0.8, 0],
  kd_pump: [3.4, 3, 1.4, 0],
  kd_valves: [2, 1.7, 0.8, 0],
  kd_radio: [0.85, 1.8, 0.32, 0],
  kd_crew: [3.6, 2.2, 0.35, 0],
  kd_lab: [3.6, 2.35, 1, 0],
  kd_annex: [3, 2.6, 1, 0],
  kd_hydrophone: [3, 2.2, 1, 0],
  kd_recovery: [4.8, 2.2, 1.3, 0],
  kd_docks: [3.5, 2.2, 1.2, 0],
  kd_lockers: [3.6, 2.2, 0.62, 0],
};
/** Wall-hung props, local to their mount (origin at the wall, +z into the room): x0, x1, y0, y1, z0, z1. */
const WALL_PROPS: Record<string, readonly [number, number, number, number, number, number]> = {
  kd_sign: [-1.76, 1.76, 1.88, 3.08, 0, 0.37],
  kd_port: [-0.56, 0.56, 1.24, 2.36, 0, 0.16],
  kd_lamp: [-0.14, 0.14, 1.86, 2.36, 0, 0.27],
  service_panel: [-0.42, 0.42, 0.72, 1.82, -0.13, 0.13],
  coolant_line: [-0.12, 2.12, 2.78, 3.3, -0.12, 0.12],
};

/** World AABB of a local box turned by `rotDeg` about its origin. */
function turned(x: number, z: number, rotDeg: number, lx0: number, lx1: number, y0: number, y1: number, lz0: number, lz1: number): Aabb {
  const ry = (rotDeg * Math.PI) / 180;
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const lx of [lx0, lx1]) {
    for (const lz of [lz0, lz1]) {
      xs.push(x + lx * c + lz * s);
      zs.push(z - lx * s + lz * c);
    }
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0, y1, z0: Math.min(...zs), z1: Math.max(...zs) };
}

/** What is left of [a0, a1] once every cut interval is taken out; slivers under `min` dropped. */
function spans(a0: number, a1: number, cuts: readonly (readonly [number, number])[], min = 0.08): [number, number][] {
  let out: [number, number][] = [[a0, a1]];
  for (const [c0, c1] of cuts) {
    const next: [number, number][] = [];
    for (const [s0, s1] of out) {
      if (c1 <= s0 || c0 >= s1) { next.push([s0, s1]); continue; }
      if (c0 > s0) next.push([s0, c0]);
      if (c1 < s1) next.push([c1, s1]);
    }
    out = next;
  }
  return out.filter(([s0, s1]) => s1 - s0 >= min);
}

interface RoomSpec {
  /** Wall overrides with their own bespoke face (left bare). */
  service?: readonly string[];
  /** Extra keep-out volumes. */
  blocks?: readonly Aabb[];
  /** Way plate beside a door: [door edge, destination]. */
  exit?: readonly [string, string];
  /** Gate lane lines between the doors at x = 0. */
  lane: boolean;
  /** Upper wall overlay finish (skipped in tall rooms). */
  upper: 'bone' | 'paint';
  dress?: (r: Habitat) => void;
}

// ---- One room being dressed --------------------------------------------------------------

class Habitat {
  readonly group = new THREE.Group();
  /** Volumes nothing here may enter: props, signs, lamps, ports and the fittings already placed. */
  readonly keep: Aabb[] = [];
  readonly labels: Labels;
  readonly rng: Rng;
  readonly kit: Shared;
  private readonly cellSet = new Set<string>();
  readonly doors: string[] = [];
  private readonly serviceSet: Set<string>;
  private readonly shadePos: number[] = [];
  private readonly shadeUv: number[] = [];
  private readonly shadeIndex: number[] = [];

  readonly id: string;
  readonly cells: readonly Cell[];
  readonly h: number;
  readonly s: KesslerSurfaces;
  readonly spec: RoomSpec;
  constructor(id: string, cells: readonly Cell[], h: number, s: KesslerSurfaces, spec: RoomSpec, doors: ReadonlySet<string>) {
    this.id = id;
    this.cells = cells;
    this.h = h;
    this.s = s;
    this.spec = spec;
    for (const [x, z] of cells) this.cellSet.add(`${x},${z}`);
    for (const [x, z] of cells) {
      for (const side of SIDES) {
        const key = `${x},${z},${side}`;
        if (doors.has(key)) this.doors.push(key);
      }
    }
    this.serviceSet = new Set(spec.service ?? []);
    this.labels = new Labels(id);
    this.rng = new Rng(`kessler-habitat:${id}`);
    this.kit = shared(s);
    this.group.name = `habitat:${id}`;
  }

  has(x: number, z: number): boolean { return this.cellSet.has(`${x},${z}`); }
  isDoor(x: number, z: number, side: Side): boolean { return this.doors.includes(`${x},${z},${side}`); }
  /** Door frames and bespoke wall faces: nothing is fixed to them. */
  isBare(x: number, z: number, side: Side): boolean { return this.isDoor(x, z, side) || this.serviceSet.has(`${x},${z},${side}`); }
  /** True when the cell side closes the room (a wall, door or bespoke face). */
  isEdge(x: number, z: number, side: Side): boolean {
    const [nx, nz] = NORMAL[side];
    return this.has(x, z) && !this.has(x + nx, z + nz);
  }
  flat(hex: number, roughness = 0.8, metalness = 0): THREE.MeshStandardMaterial { return flat(this.kit, hex, roughness, metalness); }

  // -- geometry --

  put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    this.group.add(mesh);
    return mesh;
  }
  /** Box centred at local (lx, y, lz), sized along the frame's axes. */
  box(mat: THREE.Material, f: Frame, lx: number, y: number, lz: number, w: number, hh: number, d: number): THREE.Mesh {
    return this.put(new THREE.BoxGeometry(w, hh, d), mat, f.x(lx, lz), y, f.z(lx, lz), f.ry);
  }
  /** Box between world bounds. */
  wbox(mat: THREE.Material, b: Aabb): THREE.Mesh {
    return this.put(new THREE.BoxGeometry(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0), mat, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
  }
  /** Cylinder along a frame axis; `top` is the radius at the +axis end. */
  cyl(mat: THREE.Material, f: Frame, lx: number, y: number, lz: number, r: number, len: number, axis: 'x' | 'y' | 'z', sides = 8, top = r): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(top, r, len, sides);
    if (axis === 'x') geo.rotateZ(-Math.PI / 2);
    if (axis === 'z') geo.rotateX(Math.PI / 2);
    return this.put(geo, mat, f.x(lx, lz), y, f.z(lx, lz), f.ry);
  }
  /** Flat quad facing the frame's way. */
  quad(mat: THREE.Material, f: Frame, lx: number, y: number, lz: number, w: number, hh: number, rect?: readonly [number, number, number, number]): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(w, hh);
    if (rect) mapUv(geo, rect);
    return this.put(geo, mat, f.x(lx, lz), y, f.z(lx, lz), f.ry);
  }
  /** Rivet heads on a plate face. */
  rivets(f: Frame, points: readonly (readonly [number, number])[], lz: number, r = 0.008): void {
    for (const [lx, y] of points) this.cyl(this.s.trim, f, lx, y, lz + 0.003, r, 0.006, 'z', 6);
  }
  /**
   * A label on the frame's face: a `back` plate standing `t` proud of `base`, the art just in front.
   * Returns false when the room's label sheet is full (the plate still goes up blank).
   */
  label(f: Frame, lx: number, y: number, base: number, w: number, hh: number, draw: Draw, back: THREE.Material | null = this.s.dark, t = 0.008, rivet = true): boolean {
    if (back) this.box(back, f, lx, y, base + t / 2, w + 0.016, hh + 0.016, t);
    const rect = this.labels.add(w, hh, draw);
    if (rect) this.quad(this.labels.material(), f, lx, y, base + t + 0.0015, w, hh, rect);
    if (rivet && back) {
      const ix = w / 2 - Math.min(0.03, w * 0.12);
      const iy = hh / 2 - Math.min(0.025, hh * 0.2);
      const pts: [number, number][] = w > 0.3 && hh > 0.12
        ? [[lx - ix, y - iy], [lx + ix, y - iy], [lx - ix, y + iy], [lx + ix, y + iy]]
        : [[lx - ix, y], [lx + ix, y]];
      this.rivets(f, pts, base + t);
    }
    return rect !== null;
  }

  // -- keep-out --

  block(b: Aabb): void { this.keep.push(b); }
  /** Keep-out in a frame's local terms: [lx0, lx1, y0, y1, lz0, lz1] → world box. */
  fblock(f: Frame, lx0: number, lx1: number, y0: number, y1: number, lz0: number, lz1: number): void {
    const xs = [f.x(lx0, lz0), f.x(lx1, lz1)];
    const zs = [f.z(lx0, lz0), f.z(lx1, lz1)];
    this.block({ x0: Math.min(...xs), x1: Math.max(...xs), y0, y1, z0: Math.min(...zs), z1: Math.max(...zs) });
  }
  hits(b: Aabb): boolean {
    return this.keep.some(k => k.x0 < b.x1 && k.x1 > b.x0 && k.y0 < b.y1 && k.y1 > b.y0 && k.z0 < b.z1 && k.z1 > b.z0);
  }
  /** Keep-out intervals along a frame's x for a band [y0, y1] x [lz0, lz1] in front of it. */
  cutsAlong(f: Frame, y0: number, y1: number, lz0: number, lz1: number, pad = 0.03): [number, number][] {
    const out: [number, number][] = [];
    for (const k of this.keep) {
      if (k.y0 >= y1 || k.y1 <= y0) continue;
      const a = [f.lx(k.x0, k.z0), f.lx(k.x1, k.z1)];
      const d = [f.lz(k.x0, k.z0), f.lz(k.x1, k.z1)];
      if (Math.max(...d) <= lz0 || Math.min(...d) >= lz1) continue;
      out.push([Math.min(...a) - pad, Math.max(...a) + pad]);
    }
    return out;
  }
  /** Keep-out intervals along world x (axis 'x') or z for a run centred on `at` (+-half) in a height band. */
  bandCuts(axis: 'x' | 'z', at: number, half: number, y0: number, y1: number, pad = 0.05): [number, number][] {
    const out: [number, number][] = [];
    for (const k of this.keep) {
      if (k.y1 <= y0 || k.y0 >= y1) continue;
      const [c0, c1, a0, a1] = axis === 'x' ? [k.z0, k.z1, k.x0, k.x1] : [k.x0, k.x1, k.z0, k.z1];
      if (c1 <= at - half || c0 >= at + half) continue;
      out.push([a0 - pad, a1 + pad]);
    }
    return out;
  }

  // -- floor paint and shade --

  private strip(row: Row, ax: number, az: number, bx: number, bz: number, width: number): void {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const geo = new THREE.PlaneGeometry(len, width);
    geo.rotateX(-Math.PI / 2);
    const [top, rh, metres] = ROWS[row];
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const u0 = this.rng.range(0, 1);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, u0 + (uv.getX(i) * len) / metres, 1 - (top + (1 - uv.getY(i)) * rh) / ATLAS_H);
    }
    this.put(geo, this.kit.paint, (ax + bx) / 2, PAINT_Y, (az + bz) / 2, Math.atan2(-dz, dx));
  }
  /** Painted line along x or z, broken where props stand on it unless `clip` is off. */
  line(row: Row, ax: number, az: number, bx: number, bz: number, width: number, clip = true): void {
    if (!clip) { this.strip(row, ax, az, bx, bz, width); return; }
    if (Math.abs(az - bz) < 1e-6) {
      for (const [s0, s1] of spans(Math.min(ax, bx), Math.max(ax, bx), this.bandCuts('x', az, width / 2, -1, 0.05), 0.12)) this.strip(row, s0, az, s1, az, width);
    } else {
      for (const [s0, s1] of spans(Math.min(az, bz), Math.max(az, bz), this.bandCuts('z', ax, width / 2, -1, 0.05), 0.12)) this.strip(row, ax, s0, ax, s1, width);
    }
  }
  /** Painted rectangle outline, lines centred on the bounds. */
  rect(row: Row, x0: number, x1: number, z0: number, z1: number, width: number, clip = true): void {
    const hw = width / 2;
    this.line(row, x0 - hw, z0, x1 + hw, z0, width, clip);
    this.line(row, x0 - hw, z1, x1 + hw, z1, width, clip);
    this.line(row, x0, z0 + hw, x0, z1 - hw, width, clip);
    this.line(row, x1, z0 + hw, x1, z1 - hw, width, clip);
  }
  /** Stencilled floor lettering, upright for someone walking toward `reader`. */
  floorText(text: string, colour: string, x: number, z: number, w: number, hh: number, reader: Facing): void {
    const rect = this.labels.add(w, hh, stencilArt(colour, text, this.rng), 300);
    if (!rect) return;
    const geo = new THREE.PlaneGeometry(w, hh);
    mapUv(geo, rect);
    geo.rotateX(-Math.PI / 2);
    this.put(geo, this.labels.material(), x, PAINT_Y + 0.0004, z, READ_RY[reader]);
    const across = reader === 'N' || reader === 'S';
    this.paintKeep(x - (across ? w : hh) / 2, x + (across ? w : hh) / 2, z - (across ? hh : w) / 2, z + (across ? hh : w) / 2);
  }
  /** Floor paint already laid: later lines stop short of it instead of overlapping it. Walls ignore it. */
  paintKeep(x0: number, x1: number, z0: number, z1: number): void {
    this.block({ x0, x1, y0: -0.02, y1: -0.006, z0, z1 });
  }
  private shadeQuad(corners: readonly (readonly [number, number])[], uvs: readonly (readonly [number, number])[]): void {
    const base = this.shadePos.length / 3;
    corners.forEach(([x, z], i) => {
      this.shadePos.push(x, SHADE_Y, z);
      this.shadeUv.push(uvs[i]![0], uvs[i]![1]);
    });
    const [p0, p1, p2] = corners as readonly [readonly [number, number], readonly [number, number], readonly [number, number]];
    const up = (p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]) > 0;
    if (up) this.shadeIndex.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.shadeIndex.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  /** Soft contact patch under a footprint. */
  shade(b: Aabb, grow = 0.12): void {
    const x0 = b.x0 - grow;
    const x1 = b.x1 + grow;
    const z0 = b.z0 - grow;
    const z1 = b.z1 + grow;
    this.shadeQuad([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [[0.01, 0.99], [0.49, 0.99], [0.49, 0.01], [0.01, 0.01]]);
  }
  /** Falloff along a wall foot, dark against the wall. */
  wallShade(f: Frame, lx0: number, lx1: number, depth: number): void {
    this.shadeQuad(
      [[f.x(lx0, 0), f.z(lx0, 0)], [f.x(lx1, 0), f.z(lx1, 0)], [f.x(lx1, depth), f.z(lx1, depth)], [f.x(lx0, depth), f.z(lx0, depth)]],
      [[0.53, 0.98], [0.97, 0.98], [0.97, 0.02], [0.53, 0.02]],
    );
  }

  finish(): THREE.Group {
    this.labels.finish();
    if (this.shadeIndex.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.shadePos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.shadeUv, 2));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.shadePos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      geo.setIndex(this.shadeIndex);
      const mesh = this.put(geo, this.kit.shade, 0, 0, 0);
      mesh.name = 'contactShade';
      mesh.renderOrder = 1;
    }
    return this.group;
  }
}

// ---- Shared structure: props, walls, framing, floor paint ---------------------------------

/** Every prop's keep-out, and contact shade under the ones standing on the floor. */
function placeProps(r: Habitat, props: RoomData['props']): void {
  for (const { kit, pos: [x, , z], rot = 0 } of props ?? []) {
    const wall = WALL_PROPS[kit];
    if (wall) {
      r.block(turned(x, z, rot, ...wall));
      continue;
    }
    const fp = FLOOR_PROPS[kit];
    if (!fp) continue;
    const [w, hh, d, back] = fp;
    const lz0 = back ? -d : -d / 2;
    const lz1 = back ? 0 : d / 2;
    const pad = kit.startsWith('kd_') ? 0.14 : 0.12;
    r.block(turned(x, z, rot, -w / 2 - pad, w / 2 + pad, 0, hh + 0.1, lz0 - pad, lz1 + pad));
    if (kit !== 'chair' && kit !== 'gurney') r.shade(turned(x, z, rot, -w / 2, w / 2, 0, 0, lz0, lz1), kit.startsWith('kd_') ? 0.14 : 0.1);
  }
}

/** Hazard stripes on an upright face (corner guards), stripes running up it. */
function hazardPanel(r: Habitat, x: number, y: number, z: number, ry: number, w: number, hh: number): void {
  const geo = new THREE.PlaneGeometry(w, hh);
  const [top, rh, metres] = ROWS.hazard;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * hh) / metres, 1 - (top + (1 - uv.getX(i)) * rh) / ATLAS_H);
  r.put(geo, r.kit.paint, x, y, z, ry);
}

interface WallEnd { at: number; butt: boolean }
interface Wall { x: number; z: number; side: Side; f: Frame; ends: readonly [WallEnd, WallEnd] }

/** Where a wall's dressing stops for a layer `depth` deep. */
function endAt(e: WallEnd, depth: number): number { return e.butt ? e.at - depth - 0.003 : e.at; }

function sideOf(nx: number, nz: number): Side {
  return SIDES.find(sd => NORMAL[sd][0] === nx && NORMAL[sd][1] === nz)!;
}

/** Every dressable wall tile, with how each end meets the next surface; corner guards at outside corners. */
function collectWalls(r: Habitat): Wall[] {
  const walls: Wall[] = [];
  const guards = new Set<string>();
  for (const [x, z] of r.cells) {
    for (const side of SIDES) {
      if (!r.isEdge(x, z, side) || r.isBare(x, z, side)) continue;
      const [nx, nz] = NORMAL[side];
      const f = new Frame(SIDE_FACING[side], 4 * x + nx * FACE, 4 * z + nz * FACE);
      const end = (sg: number): WallEnd => {
        const tx = Math.round(f.x(sg, 0) - f.ox);
        const tz = Math.round(f.z(sg, 0) - f.oz);
        if (!r.has(x + tx, z + tz)) {
          // Inside corner: n/s walls run into the corner, e/w walls butt against them.
          if (r.isBare(x, z, sideOf(tx, tz))) return { at: 1.66, butt: false };
          return { at: FACE, butt: side === 'e' || side === 'w' };
        }
        if (r.isEdge(x + tx, z + tz, side)) return { at: r.isBare(x + tx, z + tz, side) ? 1.98 : 2, butt: false };
        // Outside corner: the wall round it belongs to the diagonal cell.
        const px = 4 * x + 2 * nx + 2 * tx;
        const pz = 4 * z + 2 * nz + 2 * tz;
        const key = `${px},${pz}`;
        if (!guards.has(key) && !r.isBare(x + tx + nx, z + tz + nz, sideOf(-tx, -tz))) {
          guards.add(key);
          cornerGuard(r, px, pz, [tx, tz], [-nx, -nz]);
        }
        return { at: 2, butt: false };
      };
      walls.push({ x, z, side, f, ends: [end(-1), end(1)] });
    }
  }
  return walls;
}

/** Blackened steel post over an outside corner, steel nosing, worn hazard paint at knee height. */
function cornerGuard(r: Habitat, px: number, pz: number, a: readonly [number, number], b: readonly [number, number]): void {
  const at = (ua: number, ub: number): [number, number] => [px + a[0] * ua + b[0] * ub, pz + a[1] * ua + b[1] * ub];
  const box = (ua0: number, ua1: number, ub0: number, ub1: number, y0: number, y1: number): Aabb => {
    const [x0, z0] = at(ua0, ub0);
    const [x1, z1] = at(ua1, ub1);
    return { x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1) };
  };
  const post = box(-0.04, 0.37, -0.04, 0.37, 0, r.h);
  if (r.hits(post)) return;
  const { s } = r;
  r.wbox(s.dark, post);
  r.wbox(s.trim, box(-0.07, 0.4, -0.07, 0.4, 0, 0.1));
  r.wbox(s.steel, box(0.37, 0.384, 0.27, 0.384, 0.1, r.h - 0.26));
  r.wbox(s.steel, box(0.27, 0.37, 0.37, 0.384, 0.1, r.h - 0.26));
  const ryA = Math.atan2(a[0], a[1]);
  const ryB = Math.atan2(b[0], b[1]);
  const [ax, az] = at(0.3725, 0.115);
  hazardPanel(r, ax, 0.55, az, ryA, 0.29, 0.8);
  const [bx, bz] = at(0.115, 0.3725);
  hazardPanel(r, bx, 0.55, bz, ryB, 0.29, 0.8);
}

/** Kick plate, dado band, upper finish and cornice along one wall tile, stepping round whatever is fixed there. */
function dressWall(r: Habitat, w: Wall): void {
  const { f, ends } = w;
  const { s, h } = r;
  const trimY = Math.min(2.55, h - 0.5);
  const layer = (mat: THREE.Material, y0: number, y1: number, d: number): [number, number][] => {
    const runs = spans(-endAt(ends[0], d), endAt(ends[1], d), r.cutsAlong(f, y0, y1, -0.2, d + 0.03));
    for (const [a0, a1] of runs) r.box(mat, f, (a0 + a1) / 2, (y0 + y1) / 2, d / 2, a1 - a0, y1 - y0, d);
    return runs;
  };
  const bolts = (runs: readonly (readonly [number, number])[], y: number, lz: number, step: number) => {
    for (const [a0, a1] of runs) {
      const n = Math.floor((a1 - a0 - 0.2) / step);
      if (n < 0) continue;
      const first = (a0 + a1) / 2 - (n * step) / 2;
      for (let i = 0; i <= n; i++) r.cyl(s.trim, f, first + i * step, y, lz + 0.004, 0.013, 0.009, 'z', 6);
    }
  };
  // Kick plate: blackened steel, worn steel lip, a bolt row.
  bolts(layer(s.dark, -0.005, 0.3, 0.07), 0.16, 0.07, 0.8);
  layer(s.steel, 0.3, 0.32, 0.076);
  // Dado rail at hand height, where trolleys and shoulders rub.
  layer(s.paint, 1.3, 1.46, 0.085);
  layer(s.steel, 1.46, 1.48, 0.095);
  // Upper finish between the trim rail and the cornice (tall halls keep their bare panels).
  if (h < 4) layer(r.spec.upper === 'bone' ? s.bone : s.paint, trimY + 0.05, h - 0.225, 0.066);
  // Cornice where wall meets deckhead.
  bolts(layer(s.dark, h - 0.2, h + 0.01, 0.18), h - 0.1, 0.18, 0.8);
  layer(s.steel, h - 0.225, h - 0.2, 0.2);
  r.wallShade(f, -endAt(ends[0], 0), endAt(ends[1], 0), 0.45);
}

/** Bolt heads under a beam, in pairs across it every `step` along a world axis. */
function underBolts(r: Habitat, axis: 'x' | 'z', a0: number, a1: number, at: number, y: number, across: number, step: number): void {
  const n = Math.floor((a1 - a0 - 0.3) / step);
  if (n < 0) return;
  const first = (a0 + a1) / 2 - (n * step) / 2;
  for (let i = 0; i <= n; i++) {
    for (const o of [-across, across]) {
      const geo = new THREE.CylinderGeometry(0.014, 0.014, 0.01, 6);
      const p = first + i * step;
      r.put(geo, r.s.trim, axis === 'x' ? p : at + o, y - 0.005, axis === 'x' ? at + o : p);
    }
  }
}

/** Contiguous runs in a sorted list of integers. */
function runsOf(values: readonly number[]): [number, number][] {
  const sorted = [...values].sort((p, q) => p - q);
  const out: [number, number][] = [];
  for (const v of sorted) {
    const last = out[out.length - 1];
    if (last && v === last[1] + 1) last[1] = v;
    else out.push([v, v]);
  }
  return out;
}

/** Transverse frames at every cell boundary across the route: deckhead beam, wall legs, knees, frame numbers. */
function frameRibs(r: Habitat): void {
  const { s, h } = r;
  const rows = new Set(r.cells.map(([, z]) => z));
  for (const z of rows) {
    if (!rows.has(z - 1)) continue;
    const Z = 4 * z - 2;
    const xs = r.cells.filter(([x, cz]) => cz === z && r.has(x, z - 1)).map(([x]) => x);
    const frameNo = `FR ${Math.round(-Z / 2)}`;
    for (const [xa, xb] of runsOf(xs)) {
      const x0 = 4 * xa - FACE;
      const x1 = 4 * xb + FACE;
      const runs = spans(x0, x1, r.bandCuts('x', Z, 0.21, h - 0.28, h), 0.3);
      for (const [a0, a1] of runs) {
        r.wbox(s.dark, { x0: a0, x1: a1, y0: h - 0.24, y1: h + 0.02, z0: Z - 0.17, z1: Z + 0.17 });
        r.wbox(s.paint, { x0: a0, x1: a1, y0: h - 0.27, y1: h - 0.24, z0: Z - 0.21, z1: Z + 0.21 });
        underBolts(r, 'x', a0, a1, Z, h - 0.27, 0.14, 1);
        if (a0 < -0.2 && a1 > 0.2) {
          for (const facing of ['S', 'N'] as const) {
            r.label(new Frame(facing, 0, Z), 0, h - 0.115, 0.17, 0.28, 0.1, plateArt(PLATE.ivory, [frameNo], r.rng));
          }
        }
      }
      // Legs down the walls where both bays end in a wall.
      for (const [cx, sg] of [[xa, -1], [xb, 1]] as const) {
        const side: Side = sg < 0 ? 'w' : 'e';
        if (r.has(cx + sg, z) || r.has(cx + sg, z - 1)) continue;
        if (r.isBare(cx, z, side) || r.isBare(cx, z - 1, side)) continue;
        frameLeg(r, new Frame(SIDE_FACING[side], 4 * cx + sg * FACE, Z), frameNo);
      }
    }
  }
}

/** One frame leg on a wall face (frame origin on the face at the boundary), with its knee to the beam. */
function frameLeg(r: Habitat, f: Frame, frameNo: string): void {
  const { s, h } = r;
  const top = h - 0.24;
  let y0 = 0;
  for (const k of r.keep) {
    const lx = [f.lx(k.x0, k.z0), f.lx(k.x1, k.z1)];
    const lz = [f.lz(k.x0, k.z0), f.lz(k.x1, k.z1)];
    if (Math.max(...lx) <= -0.3 || Math.min(...lx) >= 0.3 || Math.max(...lz) <= 0 || Math.min(...lz) >= 0.6 || k.y0 >= top || k.y1 <= 0) continue;
    y0 = Math.max(y0, k.y1 + 0.1);
  }
  const R = h >= 3.4 ? 0.5 : 0.4;
  if (y0 > top - R - 0.5) return;
  r.box(s.dark, f, 0, (y0 + top) / 2, 0.0925, 0.5, top - y0, 0.185);
  r.box(s.paint, f, 0, (y0 + top) / 2, 0.2, 0.34, top - y0, 0.03);
  if (y0 === 0) r.box(s.trim, f, 0, 0.05, 0.13, 0.6, 0.1, 0.26);
  else r.box(s.dark, f, 0, y0 + 0.04, 0.12, 0.56, 0.08, 0.24);
  // Knee: a welded gusset from the leg up into the beam.
  const yb = h - 0.27;
  const shape = new THREE.Shape([new THREE.Vector2(0, yb), new THREE.Vector2(R, yb), new THREE.Vector2(0, yb - R)]);
  const knee = new THREE.ExtrudeGeometry(shape, { depth: 0.185, bevelEnabled: false });
  knee.translate(0, 0, -0.0925);
  knee.rotateY(-Math.PI / 2);
  r.put(knee, s.dark, f.ox, 0, f.oz, f.ry);
  const edge = new THREE.BoxGeometry(0.03, R * Math.SQRT2, 0.2);
  edge.rotateZ(-Math.PI / 4);
  edge.translate(R / 2 + 0.009, yb - R / 2 - 0.009, 0);
  edge.rotateY(-Math.PI / 2);
  r.put(edge, s.paint, f.ox, 0, f.oz, f.ry);
  if (y0 < 1.5) r.label(f, 0, 1.75, 0.215, 0.28, 0.1, plateArt(PLATE.ivory, [frameNo], r.rng));
}

/** Longitudinal stringers along the boundaries between bays side by side. */
function frameStringers(r: Habitat): void {
  const { s, h } = r;
  const cols = new Set(r.cells.map(([x]) => x));
  for (const x of cols) {
    if (!cols.has(x + 1)) continue;
    const X = 4 * x + 2;
    const zs = r.cells.filter(([cx, z]) => cx === x && r.has(x + 1, z)).map(([, z]) => z);
    for (const [za, zb] of runsOf(zs)) {
      for (const [a0, a1] of spans(4 * za - FACE, 4 * zb + FACE, r.bandCuts('z', X, 0.15, h - 0.26, h), 0.3)) {
        r.wbox(s.dark, { x0: X - 0.12, x1: X + 0.12, y0: h - 0.23, y1: h + 0.02, z0: a0, z1: a1 });
        r.wbox(s.steel, { x0: X - 0.15, x1: X + 0.15, y0: h - 0.25, y1: h - 0.23, z0: a0, z1: a1 });
        underBolts(r, 'z', a0, a1, X, h - 0.25, 0.1, 1.2);
      }
    }
  }
}

/** The ceiling_pipes runs (odd cells in layout order): [local x, radius, drop below the deckhead]. */
const CEILING_PIPES: readonly (readonly [number, number, number])[] = [[-1.3, 0.12, 0.38], [-0.8, 0.06, 0.32], [1.35, 0.16, 0.42]];

/** Collars where the pipe runs cross into the next bay, hiding where the run ends. */
function pipeSleeves(r: Habitat): void {
  const { s, h } = r;
  const done = new Set<string>();
  r.cells.forEach(([x, z], i) => {
    if (i % 2 === 0) return;
    for (const dz of [-1, 1]) {
      if (!r.has(x, z + dz)) continue;
      const Z = 4 * z + dz * 2;
      const key = `${x},${Z}`;
      if (done.has(key)) continue;
      done.add(key);
      for (const [px, rad, drop] of CEILING_PIPES) {
        const X = 4 * x + px;
        const y = h - drop;
        const b: Aabb = { x0: X - rad - 0.06, x1: X + rad + 0.06, y0: y - rad - 0.06, y1: y + rad + 0.06, z0: Z - 0.22, z1: Z + 0.22 };
        if (r.hits(b)) continue;
        const f = new Frame('S', X, Z);
        r.cyl(s.trim, f, 0, y, 0, rad + 0.045, 0.4, 'z', 12);
        for (const o of [-0.18, 0.18]) r.cyl(s.dark, f, 0, y, o, rad + 0.058, 0.04, 'z', 12);
      }
    }
  });
}

/** Way plate on the wall beside the door out, arrow toward it. */
function exitPlate(r: Habitat): void {
  const exit = r.spec.exit;
  if (!exit) return;
  const [edge, title] = exit;
  const [xs, zs, side] = edge.split(',') as [string, string, Side];
  const x = Number(xs);
  const z = Number(zs);
  const door = new Frame(SIDE_FACING[side], 0, 0);
  for (const sg of [1, -1]) {
    const tx = Math.round(door.x(sg, 0));
    const tz = Math.round(door.z(sg, 0));
    if (!r.isEdge(x + tx, z + tz, side) || r.isBare(x + tx, z + tz, side)) continue;
    const [nx, nz] = NORMAL[side];
    const f = new Frame(SIDE_FACING[side], 4 * (x + tx) + nx * FACE, 4 * (z + tz) + nz * FACE);
    const lx = -sg * 1.38;
    for (const y of [1.74, 2.0]) {
      const zone = { x0: 0, x1: 0, y0: y - 0.13, y1: y + 0.13, z0: 0, z1: 0 };
      const xs2 = [f.x(lx - 0.3, 0), f.x(lx + 0.3, 0.12)];
      const zs2 = [f.z(lx - 0.3, 0), f.z(lx + 0.3, 0.12)];
      zone.x0 = Math.min(...xs2); zone.x1 = Math.max(...xs2); zone.z0 = Math.min(...zs2); zone.z1 = Math.max(...zs2);
      if (r.hits(zone)) continue;
      r.label(f, lx, y, 0.066, 0.52, 0.2, plateArt(PLATE.ivory, [title], r.rng, sg > 0 ? -1 : 1));
      r.block(zone);
      return;
    }
  }
}

/** Worn yellow threshold bands at the doors and the gate lane between them. */
function floorMarks(r: Habitat): void {
  for (const edge of r.doors) {
    const [xs, zs, side] = edge.split(',') as [string, string, Side];
    const [nx, nz] = NORMAL[side];
    const f = new Frame(SIDE_FACING[side], 4 * Number(xs) + nx * 1.45, 4 * Number(zs) + nz * 1.45);
    r.line('hazard', f.x(-1.2, 0), f.z(-1.2, 0), f.x(1.2, 0), f.z(1.2, 0), 0.42);
  }
  if (!r.spec.lane) return;
  const south = r.doors.find(d => d.startsWith('0,') && d.endsWith(',s'));
  const north = r.doors.find(d => d.startsWith('0,') && d.endsWith(',n'));
  if (!south || !north) return;
  const zs = Number(south.split(',')[1]);
  const zn = Number(north.split(',')[1]);
  for (let k = zn; k <= zs; k++) if (!r.has(0, k)) return;
  for (const x of [-1.25, 1.25]) r.line('yellow', x, 4 * zs + 2 - 0.85, x, 4 * zn - 2 + 0.85, 0.07);
}

// ---- What each room was for ----------------------------------------------------------------

const YELLOW = '#c49527';
const IVORY = '#cdc4a8';

/** Field of open-cell foam wedges on a backing board. */
function wedgeGeometry(w: number, hh: number, cell: number, depth: number): THREE.BufferGeometry {
  const nx = Math.max(1, Math.round(w / cell));
  const ny = Math.max(1, Math.round(hh / cell));
  const cw = w / nx;
  const ch = hh / ny;
  const pos: number[] = [];
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x0 = -w / 2 + i * cw;
      const y0 = -hh / 2 + j * ch;
      const x1 = x0 + cw;
      const y1 = y0 + ch;
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      // Alternate the wedge ridge so the field reads as cut foam, not studs.
      const ax = (i + j) % 2 === 0 ? cw * 0.18 : -cw * 0.18;
      const apex = [cx + ax, cy, depth];
      const rim = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const;
      for (let k = 0; k < 4; k++) {
        const a = rim[k]!;
        const b = rim[(k + 1) % 4]!;
        pos.push(a[0], a[1], 0, b[0], b[1], 0, apex[0]!, apex[1]!, apex[2]!);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function foamPanel(r: Habitat, f: Frame, y: number, w: number, hh: number): void {
  r.box(r.s.dark, f, 0, y, 0.076, w + 0.04, hh + 0.04, 0.02);
  r.put(wedgeGeometry(w, hh, 0.1, 0.07), r.flat(0x2a2d2e, 0.95), f.x(0, 0.086), y, f.z(0, 0.086), f.ry);
  r.fblock(f, -w / 2 - 0.04, w / 2 + 0.04, y - hh / 2 - 0.04, y + hh / 2 + 0.04, 0, 0.18);
}

/** A tube along points, for cables and flexible duct. */
function tube(r: Habitat, mat: THREE.Material, points: readonly (readonly [number, number, number])[], radius: number, segments: number, sides = 6): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, segments, radius, sides, false);
  r.put(geo, mat, 0, 0, 0);
  return geo;
}

/** Reception: a clock stopped when the station went quiet, the safety count, where visitors waited. */
function reception(r: Habitat): void {
  const { s, h } = r;
  const clock = new Frame('W', 5.75, -80.7);
  r.cyl(s.dark, clock, 0, 2.45, 0.096, 0.19, 0.06, 'z', 24);
  r.put(new THREE.TorusGeometry(0.18, 0.014, 6, 24), s.steel, clock.x(0, 0.128), 2.45, clock.z(0, 0.128), clock.ry);
  const face = r.labels.add(0.34, 0.34, clockArt(r.rng));
  if (face) {
    const geo = new THREE.CircleGeometry(0.166, 24);
    mapUv(geo, face);
    r.put(geo, r.labels.material(), clock.x(0, 0.1275), 2.45, clock.z(0, 0.1275), clock.ry);
  }
  r.cyl(s.trim, clock, 0, (2.64 + h - 0.225) / 2, 0.085, 0.012, h - 0.225 - 2.64, 'y', 6);
  r.fblock(clock, -0.22, 0.22, 2.22, 2.68, 0, 0.16);

  const board = new Frame('S', -4.7, -85.75);
  r.label(board, 0, 2.25, 0.066, 0.9, 0.6, safetyArt(r.rng), s.steel, 0.02);
  r.fblock(board, -0.5, 0.5, 1.92, 2.58, 0, 0.12);

  r.line('yellow', 3.05, -81.35, 3.05, -79.05, 0.07);
  r.paintKeep(3.0, 3.1, -81.4, -79.0);
  r.floorText('WAIT HERE', YELLOW, 2.6, -80.2, 0.9, 0.22, 'E');
}

/** Coverall, hung by the collar from a hook. */
function coverall(r: Habitat, f: Frame, lx: number, colour: number): void {
  const cloth = r.flat(colour, 0.95);
  const band = r.flat(0xc9c6b5, 0.6);
  const lz = 0.165;
  r.box(cloth, f, lx, 1.71, lz, 0.32, 0.08, 0.06);
  r.box(cloth, f, lx, 1.38, lz, 0.46, 0.6, 0.07);
  for (const o of [-0.27, 0.27]) r.box(cloth, f, lx + o, 1.36, lz - 0.005, 0.1, 0.56, 0.06);
  for (const o of [-0.11, 0.11]) {
    r.box(cloth, f, lx + o, 0.8, lz, 0.2, 0.56, 0.065);
    r.box(band, f, lx + o, 0.66, lz, 0.21, 0.035, 0.072);
  }
  r.box(band, f, lx, 1.3, lz, 0.47, 0.035, 0.076);
}

/** Lockers: the clean/dirty line every diver crosses, and the dive team's kit hung ready. */
function lockerRoom(r: Habitat): void {
  const { s } = r;
  r.line('yellow', -1.6, -90, 5.7, -90, 0.08);
  r.paintKeep(-1.65, 5.75, -90.06, -89.94);
  r.floorText('DIRTY SIDE', YELLOW, 0, -90.55, 1.0, 0.24, 'N');
  r.floorText('CLEAN SIDE', YELLOW, 0, -89.45, 1.0, 0.24, 'S');

  const f = new Frame('E', -1.75, -88);
  r.box(s.steel, f, 0, 1.8, 0.1, 3.0, 0.05, 0.035);
  r.box(s.steel, f, 0, 2.0, 0.196, 3.0, 0.02, 0.26);
  for (const lx of [-1.45, 1.45]) {
    r.box(s.dark, f, lx, 1.8, 0.084, 0.06, 0.12, 0.036);
    r.box(s.dark, f, lx, 1.93, 0.17, 0.03, 0.12, 0.2);
  }
  const boot = r.flat(0x1c1e1d, 0.7);
  for (const [lx, colour] of [[-1.2, 0xb8612e], [0, 0x2f3b48], [1.2, 0xb8612e]] as const) {
    r.cyl(s.trim, f, lx, 1.78, 0.15, 0.008, 0.1, 'z', 6);
    coverall(r, f, lx, colour);
    for (const o of [-0.07, 0.07]) {
      r.box(boot, f, lx + o, 0.17, 0.19, 0.1, 0.3, 0.13);
      r.box(boot, f, lx + o, 0.04, 0.215, 0.1, 0.08, 0.27);
    }
  }
  for (const [lx, colour] of [[-0.6, 0xd9b43a], [0.6, 0xe1ddd0]] as const) {
    const hat = r.flat(colour, 0.45);
    r.put(new THREE.SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), hat, f.x(lx, 0.2), 2.01, f.z(lx, 0.2), f.ry);
    r.put(new THREE.CylinderGeometry(0.145, 0.15, 0.012, 14), hat, f.x(lx, 0.2), 2.016, f.z(lx, 0.2), f.ry);
  }
  r.label(f, 0, 2.32, 0.066, 0.6, 0.12, plateArt(PLATE.dark, ['PPE · DIVE TEAM'], r.rng));
  r.fblock(f, -1.55, 1.55, 1.62, 2.42, 0, 0.35);
}

/** Mechanical services: isolators for the plant, the pump locked out, its swing kept clear. */
function mechanical(r: Habitat): void {
  const { s, h } = r;
  const f = new Frame('W', 1.75, -95.95);
  const red = r.flat(0x9b2a1c, 0.6);
  const names = ['P-17 PUMP', 'VENT FAN 2', 'HEAT TRACE'];
  [-0.75, 0, 0.75].forEach((lx, i) => {
    r.box(s.steel, f, lx, 1.77, 0.151, 0.42, 0.5, 0.17);
    r.box(s.ochre, f, lx, 1.77, 0.2385, 0.36, 0.42, 0.006);
    r.cyl(s.dark, f, lx + 0.06, 1.74, 0.25, 0.045, 0.02, 'z', 12);
    const off = i === 0;
    r.box(red, f, lx + 0.06, 1.74, 0.272, off ? 0.16 : 0.04, off ? 0.04 : 0.16, 0.025);
    r.cyl(s.trim, f, lx + 0.16, (2.02 + h - 0.225) / 2, 0.1, 0.016, h - 0.225 - 2.02, 'y', 6);
    r.label(f, lx - 0.03, 2.14, 0.066, 0.26, 0.07, plateArt(PLATE.ivory, [names[i]!], r.rng));
    if (off) {
      r.box(s.steel, f, lx + 0.15, 1.7, 0.28, 0.04, 0.05, 0.02);
      const shackle = new THREE.TorusGeometry(0.014, 0.004, 4, 8, Math.PI);
      r.put(shackle, s.steel, f.x(lx + 0.15, 0.28), 1.725, f.z(lx + 0.15, 0.28), f.ry);
      r.label(f, lx + 0.15, 1.6, 0.285, 0.07, 0.11, plateArt(PLATE.red, ['DANGER', 'DO NOT', 'OPERATE'], r.rng), null, 0.001);
    }
  });
  r.fblock(f, -1.0, 1.0, 1.45, 2.22, 0, 0.32);

  r.rect('hazard', -4.78, -0.82, -98.98, -97.02, 0.13, false);
  r.paintKeep(-4.85, -0.75, -99.05, -96.95);
  r.floorText('KEEP CLEAR', YELLOW, -2.8, -96.62, 1.2, 0.24, 'N');

  // Floor drain by the pump, stained round its rim.
  r.put(new THREE.CircleGeometry(0.24, 16).rotateX(-Math.PI / 2), s.gasket, -4.9, 0.002, -99.5);
  r.put(new THREE.CircleGeometry(0.24, 16).rotateX(-Math.PI / 2), s.grate, -4.9, 0.006, -99.5);
  r.put(new THREE.RingGeometry(0.24, 0.3, 16).rotateX(-Math.PI / 2), s.trim, -4.9, 0.006, -99.5);
  r.shade({ x0: -5.25, x1: -4.55, y0: 0, y1: 0, z0: -99.85, z1: -99.15 }, 0.1);
  r.paintKeep(-5.25, -4.55, -99.85, -99.15);
}

/** Pump room: the overhead monorail and hoist that lift the pump, its swing and the valve station marked out. */
function pumpRoom(r: Habitat): void {
  const { s, h } = r;
  const z = -117.25;
  const x0 = -8.9;
  const x1 = -2.4;
  r.wbox(s.ochre, { x0, x1, y0: 3.355, y1: 3.38, z0: z - 0.1, z1: z + 0.1 });
  r.wbox(s.ochre, { x0, x1, y0: 3.555, y1: 3.58, z0: z - 0.1, z1: z + 0.1 });
  r.wbox(s.ochre, { x0, x1, y0: 3.38, y1: 3.555, z0: z - 0.01, z1: z + 0.01 });
  for (const x of [-8.6, -6.95, -5.05, -3.4]) {
    r.wbox(s.trim, { x0: x - 0.015, x1: x + 0.015, y0: 3.58, y1: h, z0: z - 0.015, z1: z + 0.015 });
    r.wbox(s.dark, { x0: x - 0.08, x1: x + 0.08, y0: h - 0.02, y1: h + 0.01, z0: z - 0.08, z1: z + 0.08 });
  }
  for (const x of [x0 + 0.03, x1 - 0.03]) r.wbox(s.dark, { x0: x - 0.03, x1: x + 0.03, y0: 3.29, y1: 3.355, z0: z - 0.1, z1: z + 0.1 });
  // Trolley and chain hoist parked over the pump's west end.
  const hx = -6.7;
  for (const side of [-1, 1]) r.wbox(s.dark, { x0: hx - 0.15, x1: hx + 0.15, y0: 3.25, y1: 3.5, z0: z + side * 0.105 - 0.0125, z1: z + side * 0.105 + 0.0125 });
  r.wbox(s.ochre, { x0: hx - 0.15, x1: hx + 0.15, y0: 2.93, y1: 3.25, z0: z - 0.13, z1: z + 0.13 });
  const f = new Frame('S', hx, z);
  r.cyl(s.ochre, f, 0.17, 3.08, 0, 0.11, 0.05, 'x', 14);
  r.cyl(s.trim, f, 0, 2.74, 0, 0.011, 0.38, 'y', 6);
  r.box(s.dark, f, 0, 2.5, 0, 0.1, 0.12, 0.08);
  const hook = new THREE.TorusGeometry(0.045, 0.012, 6, 10, Math.PI * 1.4);
  hook.rotateZ(Math.PI * 0.8);
  r.put(hook, s.steel, hx, 2.39, z);
  for (const o of [-0.03, 0.03]) r.cyl(s.trim, f, 0.2, 2.64, o, 0.006, 0.74, 'y', 5);
  for (const facing of ['S', 'N'] as const) {
    r.label(new Frame(facing, -4.6, z), 0, 3.4675, 0.01, 0.24, 0.09, plateArt(PLATE.dark, ['SWL 2 t'], r.rng), null, 0.002);
  }

  r.line('hazard', -5.72, -118.46, -2.3, -118.46, 0.12, false);
  r.line('hazard', -6.1, -116.74, -2.3, -116.74, 0.12, false);
  r.line('hazard', -2.36, -118.4, -2.36, -116.8, 0.12, false);
  r.floorText('KEEP CLEAR', YELLOW, -4.2, -116.32, 1.2, 0.24, 'N');
  r.rect('dash', 0.85, 2.75, -118.88, -118.28, 0.06, false);
}

/** Watertight bulkhead: its status panel, the hose by the door, the test plate. */
function bulkhead(r: Habitat): void {
  const { s } = r;
  const p = new Frame('S', -3.35, -125.75);
  r.box(s.steel, p, 0, 1.2, 0.126, 0.6, 0.6, 0.12);
  r.box(s.paint, p, 0, 1.2, 0.1875, 0.56, 0.56, 0.003);
  r.cyl(s.steel, p, -0.13, 1.27, 0.2, 0.115, 0.024, 'z', 20);
  const dial = r.labels.add(0.2, 0.2, gaugeArt('COMPT ΔP', 0.04, r.rng));
  if (dial) {
    const geo = new THREE.CircleGeometry(0.1, 20);
    mapUv(geo, dial);
    r.put(geo, r.labels.material(), p.x(-0.13, 0.2125), 1.27, p.z(-0.13, 0.2125), p.ry);
  }
  for (const [y, colour] of [[1.33, 0x6e1a14], [1.2, 0x1f4a2a]] as const) {
    r.cyl(s.dark, p, 0.15, y, 0.198, 0.042, 0.02, 'z', 12);
    r.cyl(r.flat(colour, 0.3), p, 0.15, y, 0.21, 0.032, 0.012, 'z', 12);
  }
  r.label(p, 0, 1.02, 0.189, 0.46, 0.07, plateArt(PLATE.ivory, ['COMPT STATUS · FR 63'], r.rng));
  r.cyl(s.trim, p, 0.22, 0.61, 0.09, 0.016, 0.58, 'y', 6);
  r.fblock(p, -0.34, 0.34, 0.3, 1.55, 0, 0.25);

  const fh = new Frame('W', 1.75, -125.1);
  r.box(r.flat(0x8a2a1e, 0.55), fh, 0, 0.88, 0.166, 0.6, 0.8, 0.2);
  r.box(r.flat(0x7a2219, 0.55), fh, 0, 0.88, 0.269, 0.54, 0.74, 0.006);
  r.box(s.steel, fh, 0.22, 0.88, 0.285, 0.03, 0.12, 0.026);
  r.label(fh, 0, 1.12, 0.272, 0.36, 0.08, plateArt(PLATE.ivory, ['FIRE HOSE'], r.rng));
  r.fblock(fh, -0.34, 0.34, 0.45, 1.3, 0, 0.32);

  const id = new Frame('N', -2.62, -122.25);
  r.label(id, 0, 1.74, 0.066, 0.5, 0.16, plateArt(PLATE.brass, ['WT BULKHEAD · FR 61', 'TEST 3.5 BAR · KEEP SHUT'], r.rng), s.steel, 0.01);
  r.fblock(id, -0.28, 0.28, 1.64, 1.84, 0, 0.1);

  r.floorText('KEEP CLEAR', YELLOW, 0, -124.85, 1.2, 0.24, 'N');
}

/** Survey office: the trench chart over the desk and the team's clipboards by the door. */
function surveyOffice(r: Habitat): void {
  const { s } = r;
  const f = new Frame('W', 5.75, -128.05);
  for (const [lx, y] of [[-1.4, 1.62], [1.4, 1.62], [-1.4, 2.38], [1.4, 2.38]] as const) r.cyl(s.steel, f, lx, y, 0.1185, 0.014, 0.105, 'z', 8);
  r.box(s.dark, f, 0, 2.0, 0.18, 3.04, 0.94, 0.018);
  const chart = r.labels.add(3.0, 0.9, chartArt(r.rng));
  if (chart) r.quad(r.labels.material(), f, 0, 2.0, 0.1905, 3.0, 0.9, chart);
  for (const y of [1.548, 2.452]) r.box(s.steel, f, 0, y, 0.196, 3.04, 0.026, 0.012);
  const pin = r.flat(0x8b2a1e, 0.5);
  for (const [lx, y] of [[-0.24, 2.0], [0.62, 1.82], [1.1, 2.2]] as const) r.cyl(pin, f, lx, y, 0.195, 0.008, 0.01, 'z', 6);
  r.fblock(f, -1.56, 1.56, 1.5, 2.5, 0, 0.25);

  const w = new Frame('E', -1.75, -128);
  const board = r.flat(0x6b4a2e, 0.85);
  const titles = ['DIVE LOG', 'SURVEY RUNS', 'SAMPLE REG.', 'WATCH ROSTER'];
  [-1.3, -0.85, 0.85, 1.3].forEach((lx, i) => {
    const y = 1.66 + (i % 2) * 0.04;
    r.cyl(s.trim, w, lx, y + 0.19, 0.08, 0.006, 0.03, 'z', 6);
    r.box(board, w, lx, y, 0.074, 0.23, 0.32, 0.008);
    r.label(w, lx, y - 0.02, 0.078, 0.2, 0.26, sheetArt(titles[i]!, r.rng), null, 0.001);
    r.box(s.steel, w, lx, y + 0.14, 0.085, 0.09, 0.035, 0.014);
    r.fblock(w, lx - 0.13, lx + 0.13, y - 0.18, y + 0.22, 0, 0.12);
  });
}

/** Laboratory: fume hood over the bench, the annex taped off, a bench run off the wall socket. */
function laboratory(r: Habitat): void {
  const { s, h } = r;
  const points = [[-4.0, h + 0.05, -134.62], [-4.0, 2.86, -134.62], [-4.06, 2.5, -134.7], [-4.16, 2.2, -134.78]] as const;
  const seg = 28;
  const sides = 8;
  const duct = tube(r, r.flat(0x8f918c, 0.5, 0.5), points, 0.085, seg, sides);
  // Corrugate the flexible duct: every other ring pulled in.
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const pos = duct.getAttribute('position') as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    if (i % 2 === 0) continue;
    curve.getPointAt(i / seg, c);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(0.86).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  duct.computeVertexNormals();
  r.put(new THREE.CylinderGeometry(0.09, 0.28, 0.2, 14), s.steel, -4.16, 2.1, -134.78);
  r.put(new THREE.CylinderGeometry(0.285, 0.285, 0.03, 14), s.dark, -4.16, 2.0, -134.78);
  r.put(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), s.dark, -4.0, h - 0.025, -134.62);

  r.line('hazard', 3.78, -141.575, 3.78, -138.475, 0.05, false);
  r.line('hazard', 3.755, -141.6, 5.7, -141.6, 0.05, false);
  r.line('hazard', 3.755, -138.45, 5.7, -138.45, 0.05, false);
  r.paintKeep(3.7, 5.75, -141.65, -138.4);
  const n = new Frame('N', 2.72, -138.25);
  r.label(n, 0, 1.66, 0.066, 0.24, 0.32, noticeArt(r.rng), null, 0.001);
  r.fblock(n, -0.14, 0.14, 1.48, 1.84, 0, 0.08);

  const w = new Frame('S', -5.2, -141.75);
  const black = r.flat(0x1a1b1b, 0.6);
  r.box(s.steel, w, 0, 0.45, 0.086, 0.12, 0.12, 0.04);
  r.box(black, w, 0, 0.45, 0.115, 0.05, 0.06, 0.02);
  tube(r, black, [[-5.2, 0.42, -141.62], [-5.2, 0.2, -141.6], [-5.17, 0.012, -141.48], [-4.95, 0.012, -141.35], [-4.62, 0.012, -141.15]], 0.008, 20, 5);
  r.line('yellow', -4.98, -141.5, -4.98, -141.22, 0.07, false);
  r.fblock(w, -0.08, 0.08, 0.38, 0.52, 0, 0.14);
}

/** Acoustic monitoring: foam where the listening happens, and the plate asking for quiet. */
function acoustic(r: Habitat): void {
  foamPanel(r, new Frame('S', -4.2, -145.75), 2.0, 1.4, 0.7);
  foamPanel(r, new Frame('W', 5.75, -148.0), 2.72, 2.7, 0.44);
  foamPanel(r, new Frame('N', 2.68, -146.25), 1.95, 0.76, 0.8);
  const f = new Frame('E', -1.75, -146.7);
  r.label(f, 0, 1.75, 0.066, 0.62, 0.16, plateArt(PLATE.dark, ['QUIET PLEASE', 'HYDROPHONE WATCH IN PROGRESS'], r.rng));
  r.fblock(f, -0.34, 0.34, 1.64, 1.86, 0, 0.1);
}

/** A privacy curtain drawn back and bunched at the end of its track. */
function curtain(r: Habitat, x: number, z: number, top: number): void {
  const bottom = 0.62;
  const geo = new THREE.CylinderGeometry(0.07, 0.11, top - bottom, 10, 5);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const k = 1 + 0.2 * Math.sin(Math.atan2(pz, px) * 5 + py * 3);
    pos.setXYZ(i, px * k, py, pz * k);
  }
  geo.computeVertexNormals();
  r.put(geo, r.flat(0x87ab9f, 0.95), x, (top + bottom) / 2, z);
}

/** Recovery annex: curtained bays with their numbers on the floor. */
function recovery(r: Habitat): void {
  const { s, h } = r;
  const y = 2.55;
  const zt = -152.95;
  r.wbox(s.steel, { x0: 2.385, x1: 4.85, y0: y - 0.0125, y1: y + 0.0125, z0: zt - 0.015, z1: zt + 0.015 });
  r.wbox(s.steel, { x0: 2.385, x1: 2.415, y0: y - 0.0125, y1: y + 0.0125, z0: zt + 0.015, z1: -150.42 });
  for (const [x, z] of [[4.3, zt], [3.4, zt], [2.4, -152.1], [2.4, -150.75]] as const) {
    r.wbox(s.trim, { x0: x - 0.006, x1: x + 0.006, y0: y + 0.0125, y1: h, z0: z - 0.006, z1: z + 0.006 });
  }
  curtain(r, 2.4, -150.62, y - 0.02);
  curtain(r, 4.55, zt, y - 0.02);
  r.rect('ivory', 3.06, 4.54, -153.36, -150.84, 0.05);
  r.rect('ivory', -9.1, -6.5, -156.3, -154.9, 0.05);
  r.floorText('BAY 3', IVORY, 2.8, -151.5, 0.5, 0.2, 'E');
  r.floorText('BAY 1', IVORY, -6.2, -155.6, 0.5, 0.2, 'W');
}

/** Transfer room: the dive tally with tags still out, and the staging bay. */
function transfer(r: Habitat): void {
  const { s } = r;
  const f = new Frame('N', 4.97, -178.25);
  r.label(f, 0, 1.72, 0.066, 1.0, 0.78, tallyArt(r.rng), s.steel, 0.02);
  const tag = r.flat(0xa4864a, 0.5, 0.5);
  const out = new Set([2, 5, 7, 10, 11]);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const lx = -0.4 + 0.16 * i;
      const y = row === 0 ? 1.86 : 1.56;
      r.cyl(s.trim, f, lx, y, 0.105, 0.006, 0.04, 'z', 6);
      if (!out.has(row * 6 + i + 1)) r.cyl(tag, f, lx, y - 0.04, 0.094, 0.026, 0.005, 'z', 12);
    }
  }
  r.fblock(f, -0.52, 0.52, 1.31, 2.13, 0, 0.16);
  r.rect('dash', 2.5, 5.55, -183.7, -181.1, 0.08);
  r.floorText('STAGING', YELLOW, 3.25, -181.45, 0.9, 0.22, 'N');
}

/** Open cable tray on trapeze hangers, along world x or z at height `y`. */
function cableTray(r: Habitat, axis: 'x' | 'z', a0: number, a1: number, at: number, y: number, hangers: readonly number[]): void {
  const { s, h } = r;
  const box = (mat: THREE.Material, y0: number, y1: number, d0: number, d1: number, b0 = a0, b1 = a1) => r.wbox(mat, axis === 'x'
    ? { x0: b0, x1: b1, y0, y1, z0: at + d0, z1: at + d1 }
    : { x0: at + d0, x1: at + d1, y0, y1, z0: b0, z1: b1 });
  box(s.grate, y - 0.005, y + 0.005, -0.15, 0.15);
  box(s.steel, y - 0.005, y + 0.075, -0.155, -0.145);
  box(s.steel, y - 0.005, y + 0.075, 0.145, 0.155);
  const mid = (a0 + a1) / 2;
  const f = axis === 'x' ? new Frame('S', mid, at) : new Frame('S', at, mid);
  for (const o of [-0.07, 0, 0.07]) {
    if (axis === 'x') r.cyl(s.gasket, f, 0, y + 0.021, o, 0.016, a1 - a0 - 0.04, 'x', 6);
    else r.cyl(s.gasket, f, o, y + 0.021, 0, 0.016, a1 - a0 - 0.04, 'z', 6);
  }
  for (const p of hangers) {
    box(s.dark, y - 0.035, y - 0.005, -0.19, 0.19, p - 0.02, p + 0.02);
    for (const o of [-0.17, 0.17]) box(s.trim, y - 0.035, h, o - 0.006, o + 0.006, p - 0.006, p + 0.006);
  }
}

/** Docking control: the berth plan on the wall, cables from the racks to the console, where the operator stands. */
function docking(r: Habitat): void {
  const { s } = r;
  const p = new Frame('S', 0.35, -213.75);
  r.label(p, 0, 1.75, 0.066, 2.1, 1.0, docksArt(r.rng), s.steel, 0.02);
  r.fblock(p, -1.1, 1.1, 1.2, 2.3, 0, 0.12);
  const y = 2.58;
  cableTray(r, 'x', -1.905, 5.0, -207.0, y, [0.9, 3.9]);
  cableTray(r, 'z', -212.35, -207.155, -1.75, y, [-211.2, -209.0]);
  tube(r, s.gasket, [[-1.75, y + 0.02, -212.3], [-1.76, 2.42, -212.48], [-1.8, 2.22, -212.62]], 0.02, 8);
  tube(r, s.gasket, [[4.95, y + 0.02, -207.0], [5.15, 2.45, -207.0], [5.3, 2.22, -207.0]], 0.02, 8);
  r.rect('dash', -4.55, -1.35, -212.25, -211.05, 0.06);
  r.floorText('CONTROL POSITION', YELLOW, -2.95, -210.82, 1.4, 0.22, 'N');
}

// ---- The rooms -----------------------------------------------------------------------------

/** Local fittings and wayfinding. The assembled room provides the door and furniture positions. */
const ROOMS: Readonly<Record<string, RoomSpec>> = {
  K02: {
    exit: ['0,-21,n', 'LOCKERS'],
    lane: true,
    upper: 'bone',
    dress: reception,
  },
  K03: {
    exit: ['0,-23,n', 'MECHANICAL SERVICES'],
    lane: true,
    upper: 'bone',
    dress: lockerRoom,
  },
  K04: {
    exit: ['0,-25,n', 'MESS HALL'],
    lane: true,
    upper: 'paint',
    dress: mechanical,
  },
  K06: {
    // wall_kessler_service: its cabinet stands proud of the south wall.
    service: ['0,-29,s'],
    blocks: [{ x0: -2.7, x1: 2.7, y0: 0, y1: 4.2, z0: -115.4, z1: -113.9 }],
    exit: ['0,-30,n', 'BULKHEAD'],
    lane: false,
    upper: 'paint',
    dress: pumpRoom,
  },
  K07: {
    exit: ['0,-31,n', 'SURVEY OFFICE'],
    lane: true,
    upper: 'paint',
    dress: bulkhead,
  },
  K08: {
    exit: ['0,-33,n', 'LABORATORY'],
    lane: true,
    upper: 'bone',
    dress: surveyOffice,
  },
  K09: {
    exit: ['0,-35,n', 'ACOUSTIC MONITORING'],
    lane: true,
    upper: 'bone',
    dress: laboratory,
  },
  K10: {
    exit: ['0,-37,n', 'RECOVERY ANNEX'],
    lane: true,
    upper: 'bone',
    dress: acoustic,
  },
  K11: {
    exit: ['0,-39,n', 'OBSERVATION GALLERY'],
    lane: true,
    upper: 'bone',
    dress: recovery,
  },
  K13: {
    exit: ['0,-46,n', 'CRADLE HALL'],
    lane: true,
    upper: 'paint',
    dress: transfer,
  },
  K15: {
    lane: false,
    upper: 'bone',
    dress: docking,
  },
};

/**
 * Habitat dressing for one south line room (K02-K04, K06-K11, K13, K15), in world space.
 * Keep the authored cell order so the framing lines up with the ceiling pipe runs.
 */
export function buildHabitat(room: RoomData, doors: ReadonlySet<string>, s: KesslerSurfaces): THREE.Group | undefined {
  const spec = ROOMS[room.id];
  if (!spec || !room.layout) return;
  const r = new Habitat(room.id, room.layout.cells, room.height ?? 3.2, s, spec, doors);
  placeProps(r, room.props);
  for (const b of spec.blocks ?? []) r.block(b);
  // Room fittings first, so the shared trim steps round them.
  spec.dress?.(r);
  const walls = collectWalls(r);
  frameRibs(r);
  frameStringers(r);
  pipeSleeves(r);
  exitPlate(r);
  for (const w of walls) dressWall(r, w);
  floorMarks(r);
  return r.finish();
}
