import * as THREE from 'three';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { MergeBuilder, at, cylinderBetween, pipe, rounded } from '../../geom.ts';
import { lathe, plate, slab } from '../../shapes.ts';
import type { Materials } from '../../../../render/materials.ts';
import { StationMetal } from './patina.ts';

/**
 * Arrivals dispatch office: a 1970s rail control console against the wall (concept
 * docs/concepts/ep02/arrivals-art/triptych.png, bottom panel). Static only: instrument wall with meters, a mint CRT
 * rail schematic, lamp matrix and relay covers, a sloped switch and lever shelf, and a worn steel desk with a brass
 * lamp, rotary phone and open log. No chair. Origin at the wall face on the floor; it projects toward -Z (the viewer).
 * Piece x runs opposite to the viewer's left-right: the lamp and phone (left in the concept) sit at +x.
 */

const HP = Math.PI / 2;
/** Worktop height and depth (m). */
const DESK_Y = 0.8;
const DESK_D = 0.81;
/** Instrument wall band. */
const WALL_Y0 = 1.14;
const WALL_Y1 = 2.3;
/** The sloped control shelf: back depth, front depth, height above the worktop. */
const SHELF_U0 = 0.26;
const SHELF_U1 = 0.56;
const SHELF_BACK = 0.34;
const SHELF_FRONT = 0.06;
const SLOPE = Math.atan2(SHELF_U1 - 0.3, SHELF_BACK - SHELF_FRONT);

type Frame = THREE.Matrix4;

interface DispatchMats {
  housing: THREE.MeshStandardMaterial;
  panel: THREE.MeshStandardMaterial;
  cabinet: THREE.MeshStandardMaterial;
  top: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  cable: THREE.MeshStandardMaterial;
  bakelite: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  brassShade: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  label: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  ink: THREE.MeshStandardMaterial;
  redInk: THREE.MeshStandardMaterial;
  board: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  blotter: THREE.MeshStandardMaterial;
  wear: THREE.MeshStandardMaterial;
  grime: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  redCable: THREE.MeshStandardMaterial;
  ceramic: THREE.MeshStandardMaterial;
  coffee: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial;
  lampRed: THREE.MeshStandardMaterial;
  lampGreen: THREE.MeshStandardMaterial;
  lampOff: THREE.MeshStandardMaterial;
  bulb: THREE.MeshStandardMaterial;
  screen: THREE.MeshStandardMaterial;
}

const matCache = new WeakMap<Materials, DispatchMats>();

function flat(name: string, color: number, roughness: number, metalness = 0, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, side, emissive: color, emissiveIntensity: 0.31 });
  mat.name = name;
  mat.userData['flat'] = true;
  return mat;
}

function glow(name: string, color: number, intensity: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.35 });
  mat.name = name;
  mat.userData['glow'] = true;
  return mat;
}

/** Worn paint over the brushed steel photo set, so scratches and grime read through the colour. */
function paint(_m: Materials, name: string, color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  const mat = new StationMetal({ emissive: color, emissiveIntensity: 0.93 });
  mat.name = name;
  mat.color.set(color);
  mat.roughness = roughness;
  mat.metalness = metalness;
  return mat;
}

// --- CRT rail schematic --------------------------------------------------------------------------------------------

type Seg = readonly [number, number, number, number];

const TRACKS: readonly Seg[] = [
  [0.05, 0.52, 0.95, 0.52],
  [0.14, 0.52, 0.22, 0.32],
  [0.22, 0.32, 0.78, 0.32],
  [0.78, 0.32, 0.86, 0.52],
  [0.26, 0.52, 0.34, 0.72],
  [0.34, 0.72, 0.66, 0.72],
  [0.66, 0.72, 0.74, 0.52],
  [0.5, 0.32, 0.58, 0.18],
  [0.58, 0.18, 0.92, 0.18],
  [0.42, 0.72, 0.5, 0.86],
  [0.5, 0.86, 0.88, 0.86],
  [0.05, 0.52, 0.05, 0.4],
  [0.95, 0.52, 0.95, 0.64],
];
const STATIONS: ReadonlyArray<readonly [number, number, string]> = [
  [0.09, 0.52, 'ARR'],
  [0.45, 0.32, 'PLAT A'],
  [0.5, 0.52, 'PLAT B'],
  [0.5, 0.72, 'XFER'],
  [0.8, 0.18, 'DEPOT'],
  [0.74, 0.86, 'SUB BAY'],
  [0.91, 0.52, 'LOOP'],
];
const TRAINS: readonly Seg[] = [
  [0.29, 0.52, 0.39, 0.52],
  [0.63, 0.18, 0.71, 0.18],
  [0.55, 0.86, 0.61, 0.86],
];

function drawSchematic(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const bg = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
  bg.addColorStop(0, '#0e3022');
  bg.addColorStop(1, '#03100a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120, 255, 190, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 32) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += 32) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(120, 255, 190, 0.9)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#86f7bd';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of TRACKS) {
    ctx.moveTo(x0 * w, y0 * h);
    ctx.lineTo(x1 * w, y1 * h);
  }
  ctx.stroke();
  ctx.strokeStyle = '#effff6';
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (const [x0, y0, x1, y1] of TRAINS) {
    ctx.moveTo(x0 * w, y0 * h);
    ctx.lineTo(x1 * w, y1 * h);
  }
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#a8ffd6';
  ctx.fillStyle = '#04140c';
  for (const [x, y] of STATIONS) {
    ctx.fillRect(x * w - 6, y * h - 6, 12, 12);
    ctx.strokeRect(x * w - 6, y * h - 6, 12, 12);
  }
  ctx.shadowBlur = 5;
  ctx.fillStyle = '#9dffd0';
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  for (const [x, y, name] of STATIONS) ctx.fillText(name, x * w, y * h - 13);
  ctx.textAlign = 'left';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('THALASSA RAIL  DISPATCH', 16, 30);
  ctx.textAlign = 'right';
  ctx.fillText('BLK OCC 03', w - 16, 30);
  ctx.textAlign = 'left';
  ctx.font = '15px monospace';
  ctx.fillText('> LINE 01 HOLD AT PLAT B _', 16, h - 16);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.72);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.65)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

/** Headless fallback (no document or 2D context): the same schematic plotted into RGBA bytes, bottom row first. */
function plotSchematic(w: number, h: number): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(new ArrayBuffer(w * h * 4));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x / w - 0.5;
      const dy = y / h - 0.5;
      const fall = Math.max(0, 1 - (dx * dx + dy * dy) * 2.4);
      const k = (y % 3 === 0 ? 0.75 : 1) * (x % 16 === 0 || y % 16 === 0 ? 1.5 : 1);
      const i = ((h - 1 - y) * w + x) * 4;
      data[i] = Math.round((3 + 8 * fall) * k);
      data[i + 1] = Math.round((12 + 34 * fall) * k);
      data[i + 2] = Math.round((8 + 20 * fall) * k);
      data[i + 3] = 255;
    }
  }
  const stamp = (cx: number, cy: number, rad: number, r: number, g: number, b: number): void => {
    const ir = Math.ceil(rad);
    for (let oy = -ir; oy <= ir; oy++) {
      for (let ox = -ir; ox <= ir; ox++) {
        if (ox * ox + oy * oy > rad * rad) continue;
        const x = Math.round(cx) + ox;
        const y = Math.round(cy) + oy;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = ((h - 1 - y) * w + x) * 4;
        data[i] = Math.max(data[i]!, r);
        data[i + 1] = Math.max(data[i + 1]!, g);
        data[i + 2] = Math.max(data[i + 2]!, b);
      }
    }
  };
  const line = (s: Seg, rad: number, r: number, g: number, b: number): void => {
    const x0 = s[0] * w;
    const y0 = s[1] * h;
    const x1 = s[2] * w;
    const y1 = s[3] * h;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let k = 0; k <= n; k++) stamp(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, rad, r, g, b);
  };
  for (const s of TRACKS) line(s, 3, 30, 90, 60);
  for (const s of TRACKS) line(s, 1.2, 134, 247, 189);
  for (const s of TRAINS) line(s, 2.2, 235, 255, 245);
  for (const [x, y] of STATIONS) stamp(x * w, y * h, 3.2, 168, 255, 214);
  return data;
}

function schematicTexture(): THREE.Texture {
  let tex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 384;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawSchematic(ctx, canvas.width, canvas.height);
        tex = new THREE.CanvasTexture(canvas);
      }
    } catch {
      tex = null;
    }
  }
  if (!tex) {
    const w = 256;
    const h = 192;
    const data = new THREE.DataTexture(plotSchematic(w, h), w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    data.generateMipmaps = true;
    data.minFilter = THREE.LinearMipmapLinearFilter;
    data.magFilter = THREE.LinearFilter;
    data.needsUpdate = true;
    tex = data;
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.name = 'ep02_dispatch_schematic';
  return tex;
}

function dispatchMats(m: Materials): DispatchMats {
  let t = matCache.get(m);
  if (t) return t;
  const tex = schematicTexture();
  const screen = new THREE.MeshStandardMaterial({ map: tex, color: 0x6f8f7c, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.16, metalness: 0 });
  screen.name = 'ep02_dispatch_screen';
  t = {
    housing: paint(m, 'ep02_dispatch_housing', 0x687365, 0.58, 0.35),
    panel: paint(m, 'ep02_dispatch_panel', 0x434d42, 0.52, 0.3),
    cabinet: paint(m, 'ep02_dispatch_cabinet', 0x505548, 0.6, 0.3),
    top: paint(m, 'ep02_dispatch_top', 0x6b5f4c, 0.5, 0.55),
    steel: m.steel,
    black: m.black,
    cable: m.cable,
    bakelite: flat('ep02_dispatch_bakelite', 0x121212, 0.35),
    brass: flat('ep02_dispatch_brass', 0x9c7a3e, 0.38, 0.5),
    brassShade: flat('ep02_dispatch_brass_shade', 0x9c7a3e, 0.35, 0.5, THREE.DoubleSide),
    cream: flat('ep02_dispatch_dial', 0xd8cfae, 0.6),
    label: flat('ep02_dispatch_label', 0xb7ab86, 0.55),
    paper: flat('ep02_dispatch_paper', 0xd6cdb4, 0.85),
    ink: flat('ep02_dispatch_ink', 0x1d2028, 0.6),
    redInk: flat('ep02_dispatch_red_ink', 0x8a2a22, 0.6),
    board: flat('ep02_dispatch_board', 0x5a3e26, 0.75),
    leather: flat('ep02_dispatch_leather', 0x3a2618, 0.7),
    blotter: flat('ep02_dispatch_blotter', 0x2c4234, 0.95),
    wear: flat('ep02_dispatch_wear', 0x857558, 0.5, 0.5),
    grime: flat('ep02_dispatch_grime', 0x262620, 0.95),
    red: flat('ep02_dispatch_red', 0x8e1d14, 0.32),
    redCable: flat('ep02_dispatch_red_cable', 0x6e1a13, 0.6),
    ceramic: flat('ep02_dispatch_ceramic', 0x4e6a5a, 0.35),
    coffee: flat('ep02_dispatch_coffee', 0x1a1008, 0.2),
    amber: glow('ep02_dispatch_lamp_amber', 0xff9a2e, 1.1),
    lampRed: glow('ep02_dispatch_lamp_red', 0xff3a1e, 1.0),
    lampGreen: glow('ep02_dispatch_lamp_green', 0x7dff9a, 0.8),
    lampOff: flat('ep02_dispatch_lamp_off', 0x3a2a14, 0.3),
    bulb: glow('ep02_dispatch_bulb', 0xffd59a, 1.05),
    screen,
  };
  matCache.set(m, t);
  return t;
}

/** Deterministic 0..1 noise so switch states and lamp colours vary without the room's RNG. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(p: THREE.Path, w: number, h: number, r: number): void {
  const x = -w / 2;
  const y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
}

/** CRT bezel: rounded frame with a rounded window, facing -Z, back at z = 0 after the caller's -0.008 offset. */
function bezelGeometry(ow: number, oh: number, iw: number, ih: number, r: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  roundRect(s, ow, oh, r * 1.4);
  const hole = new THREE.Path();
  roundRect(hole, iw, ih, r);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 5 });
  g.rotateY(Math.PI);
  return g;
}

/** Glass face of the tube, bulging toward -Z by `bulge` at its centre. */
function crtGeometry(w: number, h: number, bulge: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 12, 9);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (w / 2);
    const ny = pos.getY(i) / (h / 2);
    pos.setZ(i, bulge * Math.max(0, 1 - 0.5 * (nx * nx + ny * ny)));
  }
  g.computeVertexNormals();
  g.rotateY(Math.PI);
  return g;
}

export const dispatch: PieceDef = {
  id: 'ep02_dispatch_desk',
  family: 'prop',
  footprint: [0, 0],
  generate(_params, _rng, m) {
    const b = new PieceBuilder();
    const mb = new MergeBuilder();
    const t = dispatchMats(m);

    const add = (g: THREE.BufferGeometry, mat: THREE.Material, f: Frame, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
      mb.add(g, mat, f.clone().multiply(at(x, y, z, rx, ry, rz)));
    };
    const box = (w: number, h: number, d: number): THREE.BoxGeometry => new THREE.BoxGeometry(w, h, d);
    const disc = (r: number, d: number, seg = 16, r2 = r): THREE.CylinderGeometry => new THREE.CylinderGeometry(r, r2, d, seg);
    const offset = (f: Frame, z: number): Frame => f.clone().multiply(at(0, 0, z));
    const world = new THREE.Matrix4();

    // --- Panel components, each in a frame whose -Z is outward and z = 0 the mounting face -----------------------

    const rivet = (f: Frame, x: number, y: number): void => add(disc(0.0055, 0.004, 6, 0.007), t.steel, f, x, y, -0.002, -HP);
    const rivetFrame = (f: Frame, cx: number, cy: number, w: number, h: number, step = 0.17): void => {
      const nx = Math.max(1, Math.round(w / step));
      const ny = Math.max(1, Math.round(h / step));
      for (let i = 0; i <= nx; i++) {
        const x = cx - w / 2 + (w * i) / nx;
        rivet(f, x, cy - h / 2);
        rivet(f, x, cy + h / 2);
      }
      for (let j = 1; j < ny; j++) {
        const y = cy - h / 2 + (h * j) / ny;
        rivet(f, cx - w / 2, y);
        rivet(f, cx + w / 2, y);
      }
    };
    const label = (f: Frame, x: number, y: number, w: number, h = 0.018): void => add(box(w, h, 0.0015), t.label, f, x, y, -0.00075);
    const lamp = (f: Frame, x: number, y: number, mat: THREE.Material, r = 0.012): void => {
      add(disc(r * 1.45, 0.008, 8), t.steel, f, x, y, -0.004, -HP);
      add(disc(r, 0.014, 8, r * 1.1), mat, f, x, y, -0.014, -HP);
    };
    const toggle = (f: Frame, x: number, y: number, up: boolean): void => {
      add(disc(0.009, 0.007, 6), t.steel, f, x, y, -0.0035, -HP);
      const tip = new THREE.Vector3(0, up ? 0.012 : -0.012, -0.03);
      add(cylinderBetween(new THREE.Vector3(0, 0, -0.006), tip, 0.0028, 6), t.steel, f, x, y, 0);
      add(new THREE.SphereGeometry(0.0045, 6, 4), t.steel, f, x, y + tip.y, tip.z);
    };
    const knob = (f: Frame, x: number, y: number, r: number, turn: number): void => {
      add(disc(r * 1.35, 0.004, 14), t.steel, f, x, y, -0.002, -HP);
      add(disc(r * 0.85, 0.022, 12, r), t.bakelite, f, x, y, -0.015, -HP);
      add(box(0.003, r * 0.75, 0.002), t.cream, f, x + Math.sin(turn) * r * 0.4, y + Math.cos(turn) * r * 0.4, -0.027, 0, 0, -turn);
    };
    const button = (f: Frame, x: number, y: number, mat: THREE.Material): void => {
      add(rounded(0.034, 0.034, 0.008, 0.003, 1), t.steel, f, x, y, -0.004);
      add(rounded(0.024, 0.024, 0.014, 0.004, 1), mat, f, x, y, -0.012);
    };
    const needleGeo = (len: number): THREE.BufferGeometry => box(0.0035, len, 0.0015).translate(0, len / 2 - 0.006, 0);
    const roundGauge = (f: Frame, x: number, y: number, r: number, rim: THREE.Material, seed: number): void => {
      add(disc(r * 1.12, 0.02, 18), t.bakelite, f, x, y, -0.01, -HP);
      add(disc(r, 0.003, 18), t.cream, f, x, y, -0.0215, -HP);
      add(new THREE.TorusGeometry(r * 1.06, r * 0.09, 6, 20), rim, f, x, y, -0.024);
      for (let k = 0; k <= 8; k++) {
        const ang = -2.35 + (k * 4.7) / 8;
        add(box(0.003, r * (k % 4 === 0 ? 0.2 : 0.12), 0.0015), k >= 7 ? t.redInk : t.ink, f, x + Math.sin(ang) * r * 0.8, y + Math.cos(ang) * r * 0.8, -0.0235, 0, 0, -ang);
      }
      const needle = -1.6 + hash(seed) * 2.6;
      add(needleGeo(r * 0.82), t.redInk, f, x, y, -0.025, 0, 0, -needle);
      add(disc(0.009, 0.006, 10), t.bakelite, f, x, y, -0.026, -HP);
    };
    const rectMeter = (f: Frame, x: number, y: number, w: number, h: number, seed: number): void => {
      add(rounded(w, h, 0.04, 0.008, 1), t.bakelite, f, x, y, -0.02);
      add(box(w * 0.82, h * 0.58, 0.002), t.cream, f, x, y + h * 0.08, -0.041);
      const py = y - h * 0.26;
      const rad = h * 0.5;
      for (let k = 0; k <= 6; k++) {
        const ang = -0.75 + k * 0.25;
        add(box(0.0025, h * (k % 3 === 0 ? 0.1 : 0.06), 0.0015), t.ink, f, x + Math.sin(ang) * rad, py + Math.cos(ang) * rad, -0.0425, 0, 0, -ang);
      }
      const needle = -0.6 + hash(seed) * 1.1;
      add(needleGeo(rad * 0.95), t.ink, f, x, py, -0.043, 0, 0, -needle);
      add(disc(0.008, 0.006, 8), t.steel, f, x, y - h * 0.36, -0.042, -HP);
    };
    const lever = (f: Frame, x: number, y: number, lean: number): void => {
      add(rounded(0.05, 0.11, 0.012, 0.004, 1), t.bakelite, f, x, y, -0.006);
      add(box(0.012, 0.08, 0.003), t.black, f, x, y, -0.0125);
      add(disc(0.011, 0.034, 8), t.steel, f, x, y, -0.016, 0, 0, HP);
      const tip = new THREE.Vector3(0, Math.sin(lean) * 0.13, -0.016 - Math.cos(lean) * 0.13);
      add(cylinderBetween(new THREE.Vector3(0, 0, -0.016), tip, 0.006, 8), t.steel, f, x, y, 0);
      add(new THREE.SphereGeometry(0.021, 10, 8), t.red, f, x, y + tip.y, tip.z);
    };
    const pickLamp = (n: number): THREE.Material => {
      const v = hash(n);
      return v < 0.5 ? t.amber : v < 0.66 ? t.lampRed : v < 0.72 ? t.lampGreen : t.lampOff;
    };

    // --- Desk: worktop, drawer pedestals, cabinet, kneehole -----------------------------------------------------

    const deskCz = -0.4;
    mb.add(rounded(3.24, 0.04, DESK_D - 0.02, 0.01, 1), t.top, at(0, DESK_Y - 0.02, -0.02 - (DESK_D - 0.02) / 2));
    mb.add(rounded(3.24, 0.05, 0.012, 0.004, 1), t.steel, at(0, DESK_Y - 0.02, -DESK_D + 0.006));
    mb.add(box(0.42, 0.001, 0.2), t.wear, at(0.55, DESK_Y + 0.0005, -0.68));
    mb.add(box(0.3, 0.001, 0.12), t.wear, at(-0.35, DESK_Y + 0.0005, -0.72));

    const pedestal = (x0: number, x1: number): void => {
      const w = x1 - x0;
      const cx = (x0 + x1) / 2;
      mb.add(slab(w, 0.68, 0.72), t.cabinet, at(cx, 0.42, deskCz));
      mb.add(slab(w - 0.04, 0.08, 0.64), t.black, at(cx, 0.04, deskCz + 0.02));
      mb.add(box(w - 0.04, 0.04, 0.001), t.grime, at(cx, 0.1, -0.7605));
    };
    const drawers = (cx: number, w: number, heights: readonly number[]): void => {
      let top = DESK_Y - 0.045;
      for (const h of heights) {
        const cy = top - h / 2;
        mb.add(rounded(w - 0.03, h - 0.012, 0.022, 0.006, 1), t.cabinet, at(cx, cy, -0.771));
        mb.add(rounded(0.12, 0.022, 0.018, 0.006, 1), t.brass, at(cx, cy + h * 0.12, -0.79));
        mb.add(box(0.075, 0.038, 0.004), t.brass, at(cx, cy + h * 0.12 + 0.045, -0.784));
        mb.add(box(0.062, 0.026, 0.002), t.paper, at(cx, cy + h * 0.12 + 0.045, -0.787));
        top -= h;
      }
    };
    // Left pedestal (the concept's left, under the lamp and phone).
    pedestal(0.98, 1.6);
    drawers(1.29, 0.62, [0.18, 0.22, 0.27]);
    // Right run: a drawer stack and a two-door cabinet.
    pedestal(-1.6, 0.22);
    drawers(-0.07, 0.58, [0.18, 0.22, 0.27]);
    for (const [dx, hingeSide] of [[-1.29, -1], [-0.67, 1]] as const) {
      mb.add(rounded(0.6, 0.64, 0.022, 0.006, 1), t.cabinet, at(dx, 0.42, -0.771));
      for (let i = 0; i < 6; i++) mb.add(box(0.4, 0.01, 0.012), t.panel, at(dx, 0.17 + i * 0.026, -0.786, 0.6));
      const hx = dx - hingeSide * 0.25;
      mb.add(rounded(0.022, 0.15, 0.02, 0.006, 1), t.brass, at(hx, 0.5, -0.792));
      mb.add(disc(0.008, 0.006, 8), t.black, at(hx, 0.6, -0.785, -HP));
      for (const hy of [0.18, 0.66]) mb.add(disc(0.007, 0.05, 8), t.steel, at(dx + hingeSide * 0.29, hy, -0.784));
    }
    // Kneehole: centre drawer, modesty panel, foot rail.
    mb.add(slab(0.76, 0.09, 0.7), t.cabinet, at(0.6, 0.715, -0.41));
    mb.add(rounded(0.72, 0.075, 0.02, 0.005, 1), t.cabinet, at(0.6, 0.715, -0.77));
    mb.add(rounded(0.14, 0.02, 0.016, 0.005, 1), t.brass, at(0.6, 0.712, -0.788));
    mb.add(slab(0.76, 0.58, 0.02), t.cabinet, at(0.6, 0.37, -0.08));
    mb.add(cylinderBetween(new THREE.Vector3(0.22, 0.1, -0.5), new THREE.Vector3(0.98, 0.1, -0.5), 0.012, 8), t.steel);

    // --- Apron and backboard behind the console -----------------------------------------------------------------

    mb.add(slab(3.24, 1.5, 0.03), t.housing, at(0, 1.55, -0.015));
    mb.add(slab(3.24, WALL_Y0 - DESK_Y, SHELF_U0), t.cabinet, at(0, (WALL_Y0 + DESK_Y) / 2, -SHELF_U0 / 2));
    mb.add(box(3.24, 0.012, 0.01), t.brass, at(0, WALL_Y0 - 0.006, -SHELF_U0 - 0.005));
    const apron = at(0, 0, -SHELF_U0);
    for (let i = 0; i < 6; i++) {
      const x = 0.74 + i * 0.11;
      add(disc(0.012, 0.008, 10), t.steel, apron, x, 1.04, -0.004, -HP);
      add(disc(0.006, 0.002, 8), t.black, apron, x, 1.04, -0.0085, -HP);
    }
    label(apron, 1.015, 1.085, 0.6, 0.016);

    // --- Sloped control shelf -------------------------------------------------------------------------------------

    const profile = new THREE.Shape();
    profile.moveTo(SHELF_U0, 0);
    profile.lineTo(SHELF_U1, 0);
    profile.lineTo(SHELF_U1, SHELF_FRONT);
    profile.lineTo(0.3, SHELF_BACK);
    profile.lineTo(SHELF_U0, SHELF_BACK);
    profile.closePath();
    const shelfX0 = -1.42;
    const shelfX1 = 0.66;
    mb.add(new THREE.ExtrudeGeometry(profile, { depth: shelfX1 - shelfX0, bevelEnabled: false }), t.cabinet, at(shelfX0, DESK_Y, 0, 0, HP, 0));
    mb.add(box(shelfX1 - shelfX0, SHELF_FRONT, 0.006), t.brass, at((shelfX0 + shelfX1) / 2, DESK_Y + SHELF_FRONT / 2, -SHELF_U1 - 0.003));
    const slopeLen = Math.hypot(SHELF_U1 - 0.3, SHELF_BACK - SHELF_FRONT);
    const slopeY = DESK_Y + (SHELF_BACK + SHELF_FRONT) / 2;
    const slopeZ = -(0.3 + SHELF_U1) / 2;
    const slopeAt = (cx: number): Frame => at(cx, slopeY, slopeZ, SLOPE).multiply(at(0, 0, -0.006));
    const modules: ReadonlyArray<readonly [number, number]> = [[0.1, shelfX1], [-0.5, 0.1], [shelfX0, -0.5]];
    for (const [x0, x1] of modules) {
      add(box(x1 - x0 - 0.03, slopeLen - 0.03, 0.006), t.panel, at((x0 + x1) / 2, slopeY, slopeZ, SLOPE), 0, 0, -0.003);
    }
    for (const x of [0.1, -0.5]) add(box(0.014, slopeLen, 0.01), t.steel, at(x, slopeY, slopeZ, SLOPE), 0, 0, -0.005);

    // Module 1: toggles, knobs, pilot lamps, push buttons.
    const s1 = slopeAt(0.38);
    label(s1, 0, 0.15, 0.48, 0.014);
    for (let i = 0; i < 7; i++) toggle(s1, -0.22 + i * 0.0733, 0.11, hash(10 + i) > 0.4);
    for (let i = 0; i < 4; i++) knob(s1, -0.18 + i * 0.12, 0.02, 0.018, hash(20 + i) * 4 - 2);
    for (let i = 0; i < 6; i++) lamp(s1, -0.2 + i * 0.08, -0.075, pickLamp(30 + i), 0.01);
    for (let i = 0; i < 3; i++) button(s1, -0.08 + i * 0.08, -0.14, i === 1 ? t.red : t.bakelite);
    label(s1, -0.19, -0.14, 0.1, 0.014);
    // Module 2: the route levers.
    const s2 = slopeAt(-0.2);
    const leans = [0.42, 0.1, 0.55, 0.28] as const;
    for (let i = 0; i < 4; i++) {
      const x = -0.18 + i * 0.12;
      lamp(s2, x, 0.14, i === 2 ? t.lampRed : t.lampGreen, 0.009);
      lever(s2, x, 0.01, leans[i]!);
      label(s2, x, -0.075, 0.08, 0.014);
    }
    knob(s2, -0.25, -0.13, 0.016, 0.6);
    knob(s2, 0.25, -0.13, 0.016, -1.1);
    // Module 3: the switch bank with two meters.
    const s3 = slopeAt(-0.96);
    label(s3, 0, 0.165, 0.76, 0.014);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 9; i++) toggle(s3, -0.36 + i * 0.09, 0.125 - row * 0.07, hash(40 + row * 9 + i) > 0.35);
    }
    rectMeter(s3, -0.33, -0.085, 0.13, 0.1, 60);
    rectMeter(s3, -0.18, -0.085, 0.13, 0.1, 61);
    for (let i = 0; i < 5; i++) button(s3, -0.03 + i * 0.085, -0.1, i === 4 ? t.red : t.bakelite);
    for (let i = 0; i < 5; i++) lamp(s3, -0.03 + i * 0.085, -0.035, pickLamp(70 + i), 0.008);

    // --- Instrument wall ------------------------------------------------------------------------------------------

    const wallH = WALL_Y1 - WALL_Y0;
    const wallCy = (WALL_Y0 + WALL_Y1) / 2;
    const housing = (x0: number, x1: number, depth: number, door: boolean): Frame => {
      const w = x1 - x0;
      const cx = (x0 + x1) / 2;
      mb.add(slab(w, wallH, depth), t.housing, at(cx, wallCy, -depth / 2));
      if (!door) return at(cx, 0, -depth);
      mb.add(plate(w - 0.04, wallH - 0.04, 0.012, 0.02, 0.003), t.panel, at(cx, wallCy, -depth - 0.006));
      const f = at(cx, 0, -depth - 0.012);
      rivetFrame(f, 0, wallCy, w - 0.07, wallH - 0.07);
      return f;
    };

    // A: meter column (concept left).
    const fa = housing(0.92, 1.36, 0.22, true);
    rectMeter(fa, 0, 2.13, 0.3, 0.2, 1);
    label(fa, 0, 2.005, 0.24);
    roundGauge(fa, 0, 1.85, 0.095, t.brass, 2);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) lamp(fa, -0.09 + c * 0.09, 1.53 + r * 0.075, r === 2 && c === 0 ? t.lampRed : hash(80 + r * 3 + c) < 0.75 ? t.amber : t.lampOff);
    rectMeter(fa, 0, 1.36, 0.22, 0.13, 3);
    knob(fa, -0.09, 1.215, 0.02, -0.8);
    knob(fa, 0.09, 1.215, 0.02, 1.2);

    // B: the CRT.
    const crtY = 1.7;
    const fb = housing(-0.22, 0.92, 0.34, false);
    add(bezelGeometry(1.04, 0.86, 0.86, 0.66, 0.07, 0.04), t.panel, fb, 0, crtY, -0.008);
    add(crtGeometry(0.88, 0.68, 0.028), t.screen, fb, 0, crtY, -0.004);
    for (const [bx, by] of [[-0.47, 0.38], [0.47, 0.38], [-0.47, -0.38], [0.47, -0.38]] as const) {
      add(disc(0.009, 0.006, 8), t.steel, fb, bx, crtY + by, -0.058, -HP);
    }
    rivetFrame(fb, 0, wallCy, 1.08, wallH - 0.05, 0.2);
    add(box(0.34, 0.045, 0.004), t.brass, fb, 0, 2.205, -0.002);
    add(box(0.3, 0.025, 0.001), t.panel, fb, 0, 2.205, -0.0045);
    for (let i = 0; i < 8; i++) add(box(0.05, 0.012, 0.003), t.black, fb, -0.42 + i * 0.12, 2.245, -0.0015);
    knob(fb, -0.3, 1.215, 0.018, 0.4);
    knob(fb, -0.18, 1.215, 0.018, -0.9);
    knob(fb, 0.3, 1.215, 0.018, 1.6);
    lamp(fb, 0.42, 1.215, t.lampGreen, 0.009);
    label(fb, 0.05, 1.215, 0.16, 0.016);

    // C: twin gauges, lamp grid, toggles.
    const fc = housing(-0.62, -0.22, 0.26, true);
    roundGauge(fc, -0.085, 2.11, 0.068, t.steel, 4);
    roundGauge(fc, 0.085, 2.11, 0.068, t.steel, 5);
    label(fc, 0, 2.005, 0.32);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) lamp(fc, -0.12 + c * 0.08, 1.66 + r * 0.08, pickLamp(100 + r * 4 + c));
    label(fc, 0, 1.565, 0.32);
    for (let c = 0; c < 4; c++) toggle(fc, -0.12 + c * 0.08, 1.5, hash(120 + c) > 0.5);
    knob(fc, -0.09, 1.3, 0.022, 0.3);
    knob(fc, 0.09, 1.3, 0.022, -1.4);

    // D: lamp matrix over three louvred relay covers (concept right).
    const fd = housing(-1.6, -0.62, 0.3, true);
    add(rounded(0.86, 0.5, 0.012, 0.01, 1), t.black, fd, 0, 1.96, -0.006);
    const fdm = offset(fd, -0.012);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) lamp(fdm, -0.36 + c * 0.09, 1.76 + r * 0.08, pickLamp(200 + r * 9 + c), 0.013);
    label(fd, 0, 2.235, 0.8);
    for (let i = 0; i < 3; i++) {
      const rx = -0.31 + i * 0.31;
      const ry = 1.43;
      add(rounded(0.27, 0.4, 0.07, 0.008, 1), t.housing, fd, rx, ry, -0.035);
      for (let k = 0; k < 7; k++) add(box(0.21, 0.012, 0.016), t.panel, fd, rx, ry + 0.02 + k * 0.025, -0.074, 0.7);
      label(offset(fd, -0.07), rx, ry - 0.05, 0.16);
      lamp(offset(fd, -0.07), rx - 0.06, ry - 0.12, pickLamp(300 + i), 0.01);
      toggle(offset(fd, -0.07), rx + 0.06, ry - 0.12, i !== 1);
      for (const sx of [-0.1, 0.1]) add(box(0.02, 0.04, 0.008), t.steel, fd, rx + sx, ry + 0.18, -0.073);
    }

    // --- Hood, cable tray, junction box -----------------------------------------------------------------------

    mb.add(slab(3.24, 0.1, 0.4), t.housing, at(0, 2.35, -0.2));
    mb.add(box(3.24, 0.016, 0.006), t.brass, at(0, 2.318, -0.403));
    const hood = at(0, 0, -0.4);
    for (let i = 0; i < 16; i++) rivet(hood, -1.5 + i * 0.2, 2.365);
    for (const z of [-0.045, -0.355]) mb.add(box(3.22, 0.12, 0.01), t.steel, at(0, 2.46, z));
    for (let i = 0; i < 13; i++) mb.add(box(0.025, 0.01, 0.31), t.steel, at(-1.56 + i * 0.26, 2.405, -0.2));
    const cables: ReadonlyArray<readonly [number, number, THREE.Material]> = [
      [-0.09, 0.016, t.cable],
      [-0.135, 0.02, t.redCable],
      [-0.185, 0.014, t.cable],
      [-0.23, 0.018, t.redCable],
      [-0.28, 0.022, t.cable],
      [-0.322, 0.013, t.cable],
    ];
    cables.forEach(([z, r, mat], ci) => {
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 6; k++) {
        const x = -1.61 + (3.22 * k) / 6;
        pts.push(new THREE.Vector3(x, 2.41 + r + hash(ci * 7 + k) * 0.025, z + (hash(ci * 13 + k) - 0.5) * 0.012));
      }
      mb.add(pipe(pts, r, 1, 6), mat);
    });
    mb.add(rounded(0.16, 0.18, 0.08, 0.008, 1), t.steel, at(1.5, 2.12, -0.07));
    mb.add(cylinderBetween(new THREE.Vector3(1.5, 2.21, -0.07), new THREE.Vector3(1.5, 2.3, -0.07), 0.016, 8), t.steel);
    const jb = at(1.5, 0, -0.11);
    for (const [jx, jy] of [[-0.065, 0.075], [0.065, 0.075], [-0.065, -0.075], [0.065, -0.075]] as const) rivet(jb, jx, 2.12 + jy);
    label(jb, 0, 2.12, 0.08, 0.03);

    // --- Clipboard on the backboard ----------------------------------------------------------------------------

    const clip = at(1.5, 1.58, -0.03, 0, 0, 0.04);
    add(box(0.23, 0.32, 0.005), t.board, clip, 0, 0, -0.0025);
    add(box(0.21, 0.27, 0.001), t.paper, clip, 0.006, -0.018, -0.0055, 0, 0, -0.03);
    add(box(0.21, 0.27, 0.001), t.paper, clip, 0, -0.015, -0.0068);
    for (let i = 0; i < 6; i++) add(box(0.17, 0.0025, 0.0008), t.ink, clip, 0, 0.08 - i * 0.03, -0.0076);
    add(box(0.0025, 0.12, 0.0008), t.ink, clip, -0.04, -0.07, -0.0076);
    add(box(0.09, 0.0025, 0.0008), t.ink, clip, 0.005, -0.1, -0.0076, 0, 0, 0.5);
    add(rounded(0.09, 0.035, 0.014, 0.004, 1), t.steel, clip, 0, 0.14, -0.011);
    add(disc(0.006, 0.02, 6), t.steel, clip, 0, 0.17, -0.01, -HP);

    // --- Desk dressing: lamp, phone, log, cards, ashtray, mug, slips ------------------------------------------

    mb.add(box(0.56, 0.004, 0.4), t.blotter, at(1.03, DESK_Y + 0.002, -0.6));
    // Brass gooseneck lamp.
    mb.add(lathe([[0, 0], [0.09, 0], [0.092, 0.012], [0.07, 0.03], [0.025, 0.04], [0.018, 0.06], [0, 0.06]], 20), t.brass, at(1.45, DESK_Y, -0.4));
    mb.add(disc(0.008, 0.015, 8), t.bakelite, at(1.45 - 0.05, DESK_Y + 0.03, -0.4 - 0.05, 0.6));
    mb.add(pipe([
      new THREE.Vector3(1.45, DESK_Y + 0.05, -0.4),
      new THREE.Vector3(1.45, 1.08, -0.41),
      new THREE.Vector3(1.4, 1.26, -0.46),
      new THREE.Vector3(1.3, 1.33, -0.52),
      new THREE.Vector3(1.2, 1.3, -0.56),
    ], 0.008, 1, 8), t.brass);
    const shade = at(1.19, 1.29, -0.565, 0.15, 0, -0.65);
    add(lathe([[0.014, 0], [0.035, -0.008], [0.075, -0.035], [0.108, -0.078], [0.125, -0.112], [0.128, -0.118]], 20), t.brassShade, shade, 0, 0, 0);
    add(new THREE.SphereGeometry(0.016, 8, 6), t.brass, shade, 0, 0.004, 0);
    add(disc(0.018, 0.04, 10), t.brass, shade, 0, -0.025, 0);
    add(new THREE.SphereGeometry(0.03, 10, 8), t.bulb, shade, 0, -0.065, 0);

    // Rotary phone.
    const phone = at(1.06, DESK_Y + 0.004, -0.42, 0, 0.22, 0);
    add(rounded(0.2, 0.055, 0.22, 0.02, 2), t.bakelite, phone, 0, 0.0275, 0);
    add(rounded(0.17, 0.06, 0.15, 0.025, 2), t.bakelite, phone, 0, 0.065, 0.01, 0.32);
    const dial = phone.clone().multiply(at(0, 0.0886, -0.061, 0.32));
    add(disc(0.046, 0.006, 18), t.steel, dial, 0, 0, -0.003, -HP);
    add(disc(0.018, 0.002, 12), t.cream, dial, 0, 0, -0.007, -HP);
    for (let k = 0; k < 10; k++) {
      const ang = 0.5 + (k * 5.0) / 9;
      add(disc(0.0065, 0.002, 8), t.bakelite, dial, Math.sin(ang) * 0.033, Math.cos(ang) * 0.033, -0.0065, -HP);
    }
    for (const px of [-0.055, 0.055]) add(box(0.02, 0.03, 0.03), t.bakelite, phone, px, 0.1, 0.03);
    add(cylinderBetween(new THREE.Vector3(-0.1, 0, 0), new THREE.Vector3(0.1, 0, 0), 0.013, 10), t.bakelite, phone, 0, 0.125, 0.03);
    for (const hx of [-0.1, 0.1]) add(disc(0.028, 0.032, 12, 0.022), t.bakelite, phone, hx, 0.11, 0.03);
    mb.add(pipe([
      new THREE.Vector3(-0.11, 0.1, 0.04),
      new THREE.Vector3(-0.14, 0.05, 0.06),
      new THREE.Vector3(-0.13, 0.015, 0.1),
      new THREE.Vector3(-0.09, 0.02, 0.112),
    ].map((p) => p.applyMatrix4(phone)), 0.005, 1, 6), t.bakelite);

    // Open dispatch log with a pen.
    const log = at(0.98, DESK_Y + 0.004, -0.675, 0, -0.12, 0);
    add(box(0.4, 0.008, 0.25), t.leather, log, 0, 0.004, 0);
    for (const side of [-1, 1] as const) {
      const page = log.clone().multiply(at(side * 0.098, 0.016, 0, 0, 0, side * 0.035));
      add(box(0.19, 0.016, 0.235), t.paper, page, 0, 0, 0);
      for (let i = 0; i < 9; i++) add(box(0.15, 0.0008, 0.0025), t.ink, page, 0, 0.0085, -0.09 + i * 0.022);
      add(box(0.0025, 0.0008, 0.2), t.redInk, page, -0.05, 0.0086, 0);
    }
    mb.add(cylinderBetween(new THREE.Vector3(0.02, 0.03, 0.02).applyMatrix4(log), new THREE.Vector3(0.15, 0.03, -0.06).applyMatrix4(log), 0.0045, 8), t.bakelite);

    // Card index tray, ashtray, mug, dispatch slips.
    const cards = at(0.8, DESK_Y, -0.36, 0, 0.15, 0);
    add(rounded(0.14, 0.06, 0.1, 0.006, 1), t.steel, cards, 0, 0.03, 0);
    add(box(0.125, 0.03, 0.085), t.paper, cards, 0, 0.07, 0);
    add(box(0.125, 0.04, 0.002), t.label, cards, 0, 0.075, 0.02, -0.2);
    mb.add(lathe([[0, 0], [0.065, 0], [0.068, 0.022], [0.058, 0.024], [0.05, 0.01], [0, 0.01]], 16), t.steel, at(1.42, DESK_Y, -0.7));
    mb.add(cylinderBetween(new THREE.Vector3(1.4, DESK_Y + 0.016, -0.7), new THREE.Vector3(1.47, DESK_Y + 0.024, -0.69), 0.004, 6), t.paper);
    mb.add(lathe([[0, 0], [0.036, 0], [0.04, 0.006], [0.041, 0.095], [0.036, 0.095], [0.035, 0.012], [0, 0.012]], 16), t.ceramic, at(0.4, DESK_Y, -0.7));
    mb.add(disc(0.035, 0.002, 14), t.coffee, at(0.4, DESK_Y + 0.075, -0.7));
    mb.add(new THREE.TorusGeometry(0.024, 0.006, 6, 10, Math.PI), t.ceramic, at(0.441, DESK_Y + 0.05, -0.7, 0, 0, -HP));
    const slips = at(-0.8, DESK_Y, -0.69, 0, 0.2, 0);
    for (let i = 0; i < 3; i++) add(box(0.21, 0.002, 0.15), t.paper, slips, i * 0.008, 0.001 + i * 0.002, i * 0.006, 0, i * 0.06, 0);
    for (let i = 0; i < 4; i++) add(box(0.15, 0.0006, 0.0025), t.ink, slips, 0.016, 0.007, -0.04 + i * 0.025, 0, 0.12, 0);
    world.copy(slips).multiply(at(0.14, 0.008, 0.02, 0, 0.9, 0));
    mb.add(cylinderBetween(new THREE.Vector3(-0.08, 0, 0).applyMatrix4(world), new THREE.Vector3(0.08, 0, 0).applyMatrix4(world), 0.0035, 6), t.brass);

    // --- Merge and colliders --------------------------------------------------------------------------------------

    const merged = mb.build('ep02_dispatch_desk');
    for (const child of merged.children) {
      if (child instanceof THREE.Mesh) b.add(child.geometry as THREE.BufferGeometry, child.material as THREE.Material);
    }

    b.solid(-1.62, 0, -DESK_D - 0.01, 1.62, DESK_Y, 0, 'metal');
    b.solid(-1.62, DESK_Y, -SHELF_U0, 1.62, WALL_Y0, 0, 'metal');
    b.solid(shelfX0, DESK_Y, -SHELF_U1, shelfX1, WALL_Y0, -SHELF_U0, 'metal');
    b.solid(-1.62, WALL_Y0, -0.36, 1.62, WALL_Y1, 0, 'metal');
    b.solid(-1.62, WALL_Y1, -0.4, 1.62, 2.56, 0, 'metal');
    return b.build();
  },
};
