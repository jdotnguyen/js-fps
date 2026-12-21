import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PieceBuilder, type PieceDef } from './kit/types.ts';

/**
 * LIFT 01's stalled car for the Deck 1 camera desk (openspec ep03-main-stairwell-refinement D4): the car's interior (CAM 01)
 * and the shaft it hangs in (CAM 03), built offstage, far below and away from every playable room, so neither view
 * clips into the tower and nothing here touches collision or navigation.
 *
 * It adds no lights to the scene. Every surface is unlit (`MeshBasicMaterial`, no fog) with its light baked into vertex
 * colours from virtual fixtures, so a light change here never recompiles the level's materials and the views look the
 * same from wherever the player stands. The interior is baked twice, in its dim emergency state and under restored
 * light; `setLit(k)` blends the two (0 emergency, 1 restored): the back-left corner, unreadable in the dark, becomes
 * readable with the bag in it. The bag settles with `setBagSettle(k)` (0 propped on its end against the corner, 1
 * slumped onto the floor). Both are driven by the stairwell encounter (task 3.3).
 *
 * Static detail is batched: the interior is three draws (wall panels, floor, fittings), the bag one, and the car's
 * outside and the shaft three (steelwork, shaft walls, and one additive pass for the work lamps' glow).
 */

/** The car's floor centre, offstage (below the tower's lowest deck and clear of the approach set at x = 40). */
export const LIFT_CAR_ORIGIN = { x: -120, y: -60, z: 120 } as const;

/** Inside the car: a high corner by the doors, looking across into the obscured back-left corner. */
export const LIFT_CAR_VIEW = {
  from: { x: LIFT_CAR_ORIGIN.x + 0.72, y: LIFT_CAR_ORIGIN.y + 2.22, z: LIFT_CAR_ORIGIN.z + 0.66 },
  lookAt: { x: LIFT_CAR_ORIGIN.x - 0.62, y: LIFT_CAR_ORIGIN.y + 0.55, z: LIFT_CAR_ORIGIN.z - 0.6 },
  fov: 78,
} as const;

/** In the shaft: on the landing-door side above the car, looking down onto its roof and hangers. */
export const LIFT_SHAFT_VIEW = {
  from: { x: LIFT_CAR_ORIGIN.x + 1.25, y: LIFT_CAR_ORIGIN.y + 5.4, z: LIFT_CAR_ORIGIN.z + 1.2 },
  lookAt: { x: LIFT_CAR_ORIGIN.x - 0.1, y: LIFT_CAR_ORIGIN.y + 1.6, z: LIFT_CAR_ORIGIN.z - 0.1 },
  fov: 60,
} as const;

/** Interior half extents and height (m). */
const HX = 0.9;
const HZ = 0.8;
const H = 2.4;
const WALL = 0.06;
/** Shaft walls (half extents; the landing side is 0.2 m further out) and the hoist ropes' top. */
const SX = 1.65;
const SZ = 1.55;
const SHAFT_BOTTOM = -3.5;
const SHAFT_TOP = 16.5;
const ROPE_TOP = 14;

/** Bag rest and slump transforms (local). The holdall's long axis is its local y: standing on end, then fallen over. */
const BAG_PROPPED = { pos: new THREE.Vector3(-0.66, 0.3, -0.5), rot: new THREE.Euler(0, 0.35, -0.42) };
const BAG_SETTLED = { pos: new THREE.Vector3(-0.56, 0.15, -0.5), rot: new THREE.Euler(0, 0.55, -Math.PI / 2 + 0.12) };

export interface StalledLiftCar {
  readonly root: THREE.Group;
  /** The bag in the obscured corner (3.3's settle). */
  readonly bag: THREE.Object3D;
  /** The corner the restored light makes readable (3.3 checks it is in view). */
  readonly corner: THREE.Vector3;
  setLit(k: number): void;
  setBagSettle(k: number): void;
  dispose(): void;
}

const smooth = THREE.MathUtils.smoothstep;

// --- Baked light -------------------------------------------------------------------------------------------

interface Emitter {
  readonly p: THREE.Vector3;
  readonly c: THREE.Color;
  /** 1 / radius²: the distance at which the light has fallen to half. */
  readonly inv: number;
  /** A ceiling fitting: brightest straight down. */
  readonly down: boolean;
}

function emitter(x: number, y: number, z: number, rgb: readonly [number, number, number], power: number, radius: number, down = false): Emitter {
  return { p: new THREE.Vector3(x, y, z), c: new THREE.Color(rgb[0] * power, rgb[1] * power, rgb[2] * power), inv: 1 / (radius * radius), down };
}

/** Adds the emitters' light at `p` (facing `n`) to `acc`. */
function gather(p: THREE.Vector3, n: THREE.Vector3, lights: readonly Emitter[], acc: THREE.Color): void {
  for (const e of lights) {
    const dx = e.p.x - p.x;
    const dy = e.p.y - p.y;
    const dz = e.p.z - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2) || 1;
    const wrap = ((n.x * dx + n.y * dy + n.z * dz) / d + 0.2) / 1.2;
    if (wrap <= 0) continue;
    let k = wrap / (1 + d2 * e.inv);
    if (e.down) k *= 0.3 + 0.7 * Math.max(0, dy / d);
    acc.r += e.c.r * k;
    acc.g += e.c.g * k;
    acc.b += e.c.b * k;
  }
}

function grime(p: THREE.Vector3): number {
  return 0.86 + 0.14 * (0.5 + 0.25 * Math.sin(p.x * 7.1 + p.z * 3.3 + Math.sin(p.y * 4.7) * 1.4) + 0.25 * Math.sin(p.y * 9.3 + p.x * 2.1 - p.z * 5.9));
}

/** Contact shadow in the cabin's corners and along its floor and ceiling edges. */
function cabinAo(p: THREE.Vector3): number {
  const dx = HX - Math.abs(p.x);
  const dz = HZ - Math.abs(p.z);
  const m = Math.min(dx, dz);
  const corner = 1 - 0.4 * (1 - smooth(dx, 0, 0.22)) * (1 - smooth(dz, 0, 0.22));
  const floor = 1 - 0.38 * (1 - smooth(m, 0, 0.3)) * (1 - smooth(p.y, 0, 0.4));
  const ceiling = 1 - 0.25 * (1 - smooth(m, 0, 0.25)) * smooth(p.y, H - 0.35, H);
  return corner * floor * ceiling;
}

const EMERGENCY_LAMP = new THREE.Vector3(HX - 0.14, H - 0.1, HZ - 0.04);
/** Cabin power out: the red emergency lamp by the doors and a cold sliver through the door seam. */
const DARK_LIGHTS: readonly Emitter[] = [
  emitter(EMERGENCY_LAMP.x, EMERGENCY_LAMP.y - 0.04, EMERGENCY_LAMP.z - 0.04, [1, 0.17, 0.1], 0.65, 0.7),
  emitter(0, 1.3, HZ - 0.05, [0.28, 0.4, 0.42], 0.06, 0.5),
];
/** Restored: both ceiling panels, the one over the corner included. */
const LIT_LIGHTS: readonly Emitter[] = [
  emitter(0.35, H - 0.04, 0.3, [0.93, 0.98, 1], 2.3, 0.85, true),
  emitter(-0.45, H - 0.04, -0.4, [0.93, 0.98, 1], 2.3, 0.85, true),
  DARK_LIGHTS[0]!,
];

type Shade = (p: THREE.Vector3, n: THREE.Vector3, albedo: THREE.Color, emit: number, out: THREE.Color) => void;

const acc = new THREE.Color();

const shadeCabinDark: Shade = (p, n, a, emit, out) => {
  acc.setRGB(0.024, 0.03, 0.034);
  gather(p, n, DARK_LIGHTS, acc);
  // The back-left corner is beyond both: a shadow nothing in it can be read through.
  const hidden = smooth(-p.x, 0.02, 0.5) * smooth(-p.z, 0.02, 0.45);
  const k = cabinAo(p) * grime(p) * (1 - 0.95 * hidden);
  out.setRGB(a.r * (acc.r * k + emit), a.g * (acc.g * k + emit), a.b * (acc.b * k + emit));
};

const shadeCabinLit: Shade = (p, n, a, emit, out) => {
  acc.setRGB(0.3, 0.32, 0.34);
  gather(p, n, LIT_LIGHTS, acc);
  const k = cabinAo(p) * grime(p);
  out.setRGB(a.r * (acc.r * k + emit), a.g * (acc.g * k + emit), a.b * (acc.b * k + emit));
};

const SHAFT_CAM = new THREE.Vector3(
  LIFT_SHAFT_VIEW.from.x - LIFT_CAR_ORIGIN.x,
  LIFT_SHAFT_VIEW.from.y - LIFT_CAR_ORIGIN.y,
  LIFT_SHAFT_VIEW.from.z - LIFT_CAR_ORIGIN.z,
);
/** Caged work lamps on the shaft walls, and the car-top work light. They don't depend on cabin power. */
const SHAFT_LAMPS = [
  [-SX + 0.12, 4.4, 0.9, 1.8],
  [SX - 0.12, 8.6, -0.9, 1.4],
  [-SX + 0.12, 12.8, -0.4, 1.0],
  [SX - 0.12, -0.9, -1.1, 0.7],
] as const;
const ROOF_LAMP = new THREE.Vector3(0.55, H + 0.55, 0.5);
const SHAFT_LIGHTS: readonly Emitter[] = [
  ...SHAFT_LAMPS.map(([x, y, z, power]) => emitter(x, y, z, [1, 0.9, 0.72], power, 1.4)),
  emitter(ROOF_LAMP.x, ROOF_LAMP.y, ROOF_LAMP.z, [0.85, 0.95, 1], 0.9, 0.75),
];

/** The shaft: lamp pools, a pit that falls away to black and a dark, damp haze with distance from the lens. */
const shadeShaft: Shade = (p, n, a, emit, out) => {
  acc.setRGB(0.008, 0.01, 0.011);
  gather(p, n, SHAFT_LIGHTS, acc);
  const pit = 0.12 + 0.88 * smooth(p.y, SHAFT_BOTTOM + 0.5, 1.5);
  const k = pit * grime(p);
  out.setRGB(a.r * (acc.r * k + emit), a.g * (acc.g * k + emit), a.b * (acc.b * k + emit));
  const h = (1 - Math.exp(-p.distanceTo(SHAFT_CAM) * 0.07)) * (emit > 0 ? 0.3 : 1);
  out.r += (0.008 - out.r) * h;
  out.g += (0.011 - out.g) * h;
  out.b += (0.012 - out.b) * h;
};

/** Additive glow: the colour times its strength, no light. */
const shadeGlow: Shade = (_p, _n, a, emit, out) => {
  out.copy(a).multiplyScalar(emit);
};

// --- Batching ----------------------------------------------------------------------------------------------

interface PartOpts {
  readonly at?: THREE.Matrix4 | undefined;
  readonly uv?: readonly [number, number] | undefined;
  /** Self-lit strength, one per bake (dark, lit), or one for both. */
  readonly emit?: number | readonly [number, number] | undefined;
  /** Where a moving part's light is judged (the bag: its propped pose), when its geometry is in its own frame. */
  readonly lightAt?: THREE.Matrix4 | undefined;
}

const KEEP_ATTRIBUTES = new Set(['position', 'normal', 'uv']);

/** One draw's parts: light baked into vertex colours, once per shade (dark and lit for the cabin), then merged. */
class Baker {
  private readonly shades: readonly Shade[];
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly p = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly albedo = new THREE.Color();
  private readonly out = new THREE.Color();

  constructor(...shades: Shade[]) {
    this.shades = shades;
  }

  add(g: THREE.BufferGeometry, colour: THREE.ColorRepresentation, o: PartOpts = {}): void {
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    if (o.at) g.applyMatrix4(o.at);
    for (const name of Object.keys(g.attributes)) if (!KEEP_ATTRIBUTES.has(name)) g.deleteAttribute(name);
    const uv = g.getAttribute('uv');
    if (o.uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uv[0], uv.getY(i) * o.uv[1]);
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    this.albedo.set(colour);
    this.shades.forEach((shade, s) => {
      const emit = typeof o.emit === 'number' ? o.emit : (o.emit?.[s] ?? 0);
      const col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        this.p.fromBufferAttribute(pos, i);
        this.n.fromBufferAttribute(nor, i);
        if (o.lightAt) {
          this.p.applyMatrix4(o.lightAt);
          this.n.transformDirection(o.lightAt);
        }
        shade(this.p, this.n, this.albedo, emit, this.out);
        col[i * 3] = this.out.r;
        col[i * 3 + 1] = this.out.g;
        col[i * 3 + 2] = this.out.b;
      }
      g.setAttribute(s === 0 ? 'color' : `tone${s}`, new THREE.BufferAttribute(col, 3));
    });
    this.parts.push(g);
  }

  /** The merged draw, and each bake's colours (index 0 is the one showing). */
  build(material: THREE.Material, name: string): { mesh: THREE.Mesh; tones: Float32Array[] } {
    const merged = mergeGeometries(this.parts, false);
    for (const g of this.parts) g.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error(`stalled lift car: ${name} parts did not merge`);
    const tones = this.shades.map((_, s) => {
      const key = s === 0 ? 'color' : `tone${s}`;
      const array = (merged.getAttribute(key).array as Float32Array).slice();
      if (s > 0) merged.deleteAttribute(key);
      return array;
    });
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = name;
    return { mesh, tones };
  }
}

// --- Part helpers ------------------------------------------------------------------------------------------

type V3 = readonly [number, number, number];

interface Put {
  readonly rot?: V3 | undefined;
  readonly emit?: number | readonly [number, number] | undefined;
  readonly uv?: readonly [number, number] | undefined;
  readonly lightAt?: THREE.Matrix4 | undefined;
}

const UNIT = new THREE.Vector3(1, 1, 1);

/** Segments so baked light varies along a part (about every `step` m). */
function seg(len: number, step = 0.3): number {
  return Math.min(48, Math.max(1, Math.ceil(len / step)));
}

function place(pos: V3, rot: V3 = [0, 0, 0]): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    UNIT,
  );
}

function box(b: Baker, colour: number, size: V3, pos: V3, put: Put = {}): void {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2], seg(size[0]), seg(size[1]), seg(size[2]));
  b.add(g, colour, { at: place(pos, put.rot), emit: put.emit, uv: put.uv, lightAt: put.lightAt });
}

/** A cylinder along `axis`. */
function rod(b: Baker, colour: number, r: number, len: number, axis: 'x' | 'y' | 'z', pos: V3, put: Put & { readonly radial?: number } = {}): void {
  const rot: V3 = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  const g = new THREE.CylinderGeometry(r, r, len, put.radial ?? 8, seg(len, 0.5));
  b.add(g, colour, { at: place(pos, put.rot ?? rot), emit: put.emit, lightAt: put.lightAt });
}

/** A flat panel `w` x `h`, facing +z before `rot`, subdivided every `step` m for its baked light. */
function panel(b: Baker, colour: number, w: number, h: number, pos: V3, rot: V3, uv: readonly [number, number], step = 0.1): void {
  const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / step), Math.ceil(h / step));
  b.add(g, colour, { at: place(pos, rot), uv });
}

/** A glow card facing the shaft camera. */
function halo(b: Baker, colour: number, size: number, strength: number, pos: V3): void {
  const at = new THREE.Matrix4().lookAt(SHAFT_CAM, new THREE.Vector3(pos[0], pos[1], pos[2]), THREE.Object3D.DEFAULT_UP);
  at.setPosition(pos[0], pos[1], pos[2]);
  b.add(new THREE.PlaneGeometry(size, size), colour, { at, emit: strength });
}

// --- Textures (albedo detail only: the light is in the vertex colours) --------------------------------------

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, colour = true): THREE.Texture {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    }
  }
  const fallback = new THREE.DataTexture(new Uint8Array([170, 176, 178, 255]), 1, 1);
  fallback.needsUpdate = true;
  return fallback;
}

/** A soft blot, drawn wrapped so the tile repeats without a seam. */
function blot(ctx: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, rx: number, ry: number, rgba: string): void {
  const r = Math.max(rx, ry);
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      const cx = x + ox;
      const cy = y + oy;
      if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx / r, ry / r);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, rgba);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
  }
}

/** One 0.6 m cabin panel, floor to ceiling: brushed stainless, hand smears at rail height, a scuffed kick zone. */
function makePanelTexture(): THREE.Texture {
  const W = 128;
  const Hpx = 512;
  const yOf = (m: number): number => Hpx - (m / H) * Hpx;
  return canvasTex(W, Hpx, (ctx) => {
    const r = rng(5);
    ctx.fillStyle = '#c3c9cc';
    ctx.fillRect(0, 0, W, Hpx);
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(150 + r() * 100);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 5},0.16)`;
      ctx.fillRect(r() * W, r() * Hpx, 1, 20 + r() * 140);
    }
    for (let i = 0; i < 9; i++) blot(ctx, W, Hpx, r() * W, yOf(0.85 + r() * 0.8), 6 + r() * 12, 9 + r() * 16, 'rgba(90,96,98,0.16)');
    const kick = yOf(0.22);
    ctx.fillStyle = '#9aa1a4';
    ctx.fillRect(0, kick, W, Hpx - kick);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(40,44,46,0.25)' : 'rgba(230,234,236,0.2)';
      ctx.fillRect(r() * W, kick + r() * (Hpx - kick), 3 + r() * 20, 1);
    }
    const bottom = ctx.createLinearGradient(0, yOf(0.5), 0, Hpx);
    bottom.addColorStop(0, 'rgba(40,44,40,0)');
    bottom.addColorStop(1, 'rgba(40,44,40,0.35)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, yOf(0.5), W, Hpx - yOf(0.5));
    ctx.fillStyle = 'rgba(60,64,66,0.5)';
    ctx.fillRect(0, kick - 1, W, 2);
  });
}

/** 0.6 m of studded rubber flooring, tracked with dirt and drips from the shaft. */
function makeCabinFloorTexture(): THREE.Texture {
  const S = 256;
  return canvasTex(S, S, (ctx) => {
    const r = rng(9);
    ctx.fillStyle = '#5c6164';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) blot(ctx, S, S, r() * S, r() * S, 14 + r() * 50, 14 + r() * 50, 'rgba(48,40,30,0.22)');
    const step = S / 12;
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 12; x++) {
        const cx = (x + 0.5) * step;
        const cy = (y + 0.5) * step;
        ctx.fillStyle = 'rgba(20,22,24,0.55)';
        ctx.beginPath();
        ctx.arc(cx + 1, cy + 1, step * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#767c80';
        ctx.beginPath();
        ctx.arc(cx, cy, step * 0.27, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(30,28,24,${(0.1 + r() * 0.2).toFixed(2)})`;
      ctx.fillRect(r() * S, r() * S, 1, 1);
    }
    for (let i = 0; i < 6; i++) blot(ctx, S, S, r() * S, r() * S, 8 + r() * 18, 8 + r() * 18, 'rgba(26,30,32,0.4)');
  });
}

/** 1.6 x 3.2 m of shaft concrete: formwork joints, tie holes, mineral and water staining from the decks above. */
function makeShaftTexture(): THREE.Texture {
  const W = 256;
  const Hpx = 512;
  return canvasTex(W, Hpx, (ctx) => {
    const r = rng(17);
    ctx.fillStyle = '#878d8a';
    ctx.fillRect(0, 0, W, Hpx);
    for (let i = 0; i < 50; i++) {
      const dark = r() < 0.6;
      blot(ctx, W, Hpx, r() * W, r() * Hpx, 18 + r() * 70, 18 + r() * 90, dark ? 'rgba(46,52,50,0.14)' : 'rgba(200,204,198,0.08)');
    }
    for (let i = 0; i < 5000; i++) {
      const v = Math.floor(80 + r() * 100);
      ctx.fillStyle = `rgba(${v},${v + 3},${v + 2},0.25)`;
      ctx.fillRect(r() * W, r() * Hpx, 1 + r(), 1 + r());
    }
    ctx.fillStyle = 'rgba(40,44,42,0.6)';
    for (const y of [0, Hpx / 2]) ctx.fillRect(0, y, W, 2);
    ctx.fillRect(0, 0, 2, Hpx);
    ctx.fillStyle = '#3a3f3d';
    for (let y = Hpx / 8; y < Hpx; y += Hpx / 4) {
      for (let x = W / 6; x < W; x += W / 3) {
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 16; i++) {
      const x = r() * W;
      const y0 = r() * Hpx * 0.6;
      const len = 120 + r() * 320;
      const grad = ctx.createLinearGradient(0, y0, 0, y0 + len);
      const kind = r();
      const tint = kind < 0.45 ? '30,38,36' : kind < 0.75 ? '112,74,40' : '214,218,206';
      grad.addColorStop(0, `rgba(${tint},0.38)`);
      grad.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y0, 2 + r() * 10, len);
    }
  });
}

/** A soft spot (linear data) for the lamps' glow. */
function makeGlowTexture(): THREE.Texture {
  const tex = canvasTex(
    64,
    64,
    (ctx) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 64, 64);
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      const stops = [[0, 255], [0.15, 200], [0.35, 110], [0.6, 36], [1, 0]] as const;
      for (const [stop, v] of stops) g.addColorStop(stop, `rgb(${v},${v},${v})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    },
    false,
  );
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// --- The set ----------------------------------------------------------------------------------------------

const C = {
  panel: 0xaab4ba,
  door: 0x8c979e,
  floor: 0x9aa0a3,
  ceiling: 0xb0b8bc,
  seam: 0x22282c,
  kick: 0x7d868c,
  rail: 0xc9ced2,
  bezel: 0x6b757b,
  lamp: 0xf4fbff,
  emergency: 0x9a1e14,
  button: 0x2d3236,
  notice: 0xd8d4c4,
  shell: 0x5f6a70,
  galvanised: 0x737e83,
  steel: 0x6f797f,
  darkSteel: 0x2b3236,
  hazard: 0xc29a2a,
  black: 0x121416,
  rope: 0x2a2d2f,
  shaft: 0xa7aca9,
  bulb: 0xfff1d6,
  stop: 0xb0281c,
  bag: 0x4a6343,
  strap: 0x1d2022,
  zip: 0x9a9c98,
  tag: 0xd9c46a,
  label: 0xeeeadc,
} as const;

/** Inside: brushed panels, rubber floor, handrails, kick plates, ceiling lamps and the operating panel. */
function buildCabin(panels: Baker, floor: Baker, fittings: Baker, sealed = true): void {
  panel(panels, C.panel, HX * 2, H, [0, H / 2, -HZ], [0, 0, 0], [3, 1]);
  panel(panels, C.panel, HZ * 2, H, [-HX, H / 2, 0], [0, Math.PI / 2, 0], [(HZ * 2) / 0.6, 1]);
  panel(panels, C.panel, HZ * 2, H, [HX, H / 2, 0], [0, -Math.PI / 2, 0], [(HZ * 2) / 0.6, 1]);
  if (sealed) panel(panels, C.door, HX * 2, H, [0, H / 2, HZ], [0, Math.PI, 0], [3, 1]);
  panel(floor, C.floor, HX * 2, HZ * 2, [0, 0, 0], [-Math.PI / 2, 0, 0], [3, (HZ * 2) / 0.6]);
  panel(fittings, C.ceiling, HX * 2, HZ * 2, [0, H, 0], [Math.PI / 2, 0, 0], [1, 1], 0.15);

  // Panel seams, the door meeting line and its rubber edge.
  for (const x of [-0.3, 0.3]) box(fittings, C.seam, [0.012, H, 0.006], [x, H / 2, -HZ + 0.003]);
  for (const z of [-0.27, 0.27]) {
    box(fittings, C.seam, [0.006, H, 0.012], [-HX + 0.003, H / 2, z]);
    box(fittings, C.seam, [0.006, H, 0.012], [HX - 0.003, H / 2, z]);
  }
  if (sealed) box(fittings, C.seam, [0.014, H, 0.008], [0, H / 2, HZ - 0.004]);
  for (const x of [-HX + 0.02, HX - 0.02]) box(fittings, C.darkSteel, [0.04, H, 0.012], [x, H / 2, HZ - 0.006]);
  // Kick plates and the door sill.
  box(fittings, C.kick, [HX * 2, 0.22, 0.008], [0, 0.11, -HZ + 0.004]);
  for (const s of [-1, 1]) box(fittings, C.kick, [0.008, 0.22, HZ * 2], [s * (HX - 0.004), 0.11, 0]);
  box(fittings, C.rail, [HX * 2, 0.01, 0.08], [0, 0.005, HZ - 0.04]);
  for (const z of [-0.02, 0.0, 0.02]) box(fittings, C.seam, [HX * 2, 0.012, 0.004], [0, 0.006, HZ - 0.04 + z]);

  // Handrails on three walls, on stand-offs.
  rod(fittings, C.rail, 0.019, HX * 2 - 0.2, 'x', [0, 0.92, -HZ + 0.06], { radial: 10 });
  for (const x of [-0.6, 0, 0.6]) rod(fittings, C.rail, 0.008, 0.06, 'z', [x, 0.92, -HZ + 0.03]);
  for (const s of [-1, 1]) {
    rod(fittings, C.rail, 0.019, HZ * 2 - 0.3, 'z', [s * (HX - 0.06), 0.92, -0.05], { radial: 10 });
    for (const z of [-0.55, 0, 0.45]) rod(fittings, C.rail, 0.008, 0.06, 'x', [s * (HX - 0.03), 0.92, z]);
  }

  // Ceiling: two lamp panels (the one over the corner comes back with the light), a vent grille.
  for (const [x, z, dark] of [[0.35, 0.3, 0.03], [-0.45, -0.4, 0]] as const) {
    box(fittings, C.bezel, [0.56, 0.012, 0.36], [x, H - 0.006, z]);
    box(fittings, C.lamp, [0.5, 0.012, 0.3], [x, H - 0.014, z], { emit: [dark, 3.2] });
  }
  for (let i = 0; i < 6; i++) box(fittings, C.seam, [0.26, 0.01, 0.012], [0.3, H - 0.006, -0.42 + i * 0.03]);

  // The emergency lamp and the car operating panel by the doors (always faintly on).
  box(fittings, C.darkSteel, [0.16, 0.06, 0.06], [EMERGENCY_LAMP.x, EMERGENCY_LAMP.y + 0.01, EMERGENCY_LAMP.z]);
  box(fittings, C.emergency, [0.14, 0.05, 0.05], [EMERGENCY_LAMP.x, EMERGENCY_LAMP.y, EMERGENCY_LAMP.z - 0.006], { emit: 2.4 });
  box(fittings, C.bezel, [0.012, 0.6, 0.22], [HX - 0.006, 1.22, 0.5]);
  box(fittings, C.black, [0.014, 0.06, 0.12], [HX - 0.008, 1.46, 0.5]);
  box(fittings, C.emergency, [0.004, 0.02, 0.06], [HX - 0.016, 1.46, 0.5], { emit: 1.6 });
  for (let i = 0; i < 4; i++) {
    box(fittings, C.button, [0.012, 0.032, 0.032], [HX - 0.012, 1.08 + i * 0.08, 0.46]);
    box(fittings, C.emergency, [0.012, 0.03, 0.03], [HX - 0.016, 1.08 + i * 0.08, 0.54], { emit: 1.1 });
  }
  box(fittings, C.hazard, [0.014, 0.04, 0.04], [HX - 0.013, 0.98, 0.5]);
  // An inspection certificate in its frame on the left wall.
  box(fittings, C.seam, [0.006, 0.32, 0.24], [-HX + 0.003, 1.55, 0.38]);
  box(fittings, C.notice, [0.004, 0.28, 0.2], [-HX + 0.006, 1.55, 0.38]);
}

/** The holdall: a soft duffel standing on end, webbing straps and handles, a zip, shoulder strap and luggage tag. */
function buildBag(bag: Baker): void {
  const lightAt = new THREE.Matrix4().compose(BAG_PROPPED.pos, new THREE.Quaternion().setFromEuler(BAG_PROPPED.rot), UNIT);
  const L = 0.28;
  const R = 0.15;
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = -1 + (2 * i) / 18;
    const r = R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 5)), 0.25);
    profile.push(new THREE.Vector2(Math.max(0.006, r), t * L));
  }
  const body = new THREE.LatheGeometry(profile, 22);
  // Soft canvas: slack wrinkles round it, a little sag, one side pressed flatter.
  const pos = body.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const w = 1 + 0.035 * Math.sin(a * 3 + y * 21) + 0.02 * Math.sin(y * 47 + a * 7);
    pos.setXYZ(i, x * w * (x < 0 ? 0.9 : 1), y + 0.008 * Math.sin(a * 2), z * w * 0.93);
  }
  body.computeVertexNormals();
  bag.add(body, C.bag, { lightAt });

  // Webbing bands where the handles join, piping at both ends.
  for (const y of [-0.09, 0.09]) {
    const band = new THREE.TorusGeometry(0.152, 0.007, 4, 28);
    bag.add(band, C.strap, { at: new THREE.Matrix4().makeScale(1, 1, 0.93).multiply(place([0, y, 0], [Math.PI / 2, 0, 0])), lightAt });
  }
  for (const y of [-0.245, 0.245]) {
    const piping = new THREE.TorusGeometry(0.125, 0.006, 4, 24);
    bag.add(piping, 0x2a3328, { at: new THREE.Matrix4().makeScale(1, 1, 0.93).multiply(place([0, y, 0], [Math.PI / 2, 0, 0])), lightAt });
  }
  // Carry handles arching over the zip.
  const handleTurn = new THREE.Matrix4().makeRotationZ(Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  for (const x of [-0.045, 0.045]) {
    const handle = new THREE.TorusGeometry(0.09, 0.011, 5, 14, Math.PI);
    bag.add(handle, C.strap, { at: new THREE.Matrix4().makeTranslation(x, 0, 0.115).multiply(handleTurn), lightAt });
  }
  // Zip track and its pull, a zipped side pocket.
  box(bag, C.strap, [0.014, 0.46, 0.01], [0, 0, 0.134], { lightAt });
  box(bag, C.zip, [0.018, 0.03, 0.006], [0.0, 0.2, 0.142], { lightAt });
  box(bag, 0x40573b, [0.02, 0.22, 0.17], [0.142, 0.02, 0], { lightAt });
  box(bag, C.strap, [0.006, 0.2, 0.008], [0.153, 0.02, 0.07], { lightAt });
  // Shoulder strap slung loose along the side, with its clips.
  const strapPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.27, 0.06),
    new THREE.Vector3(0.12, -0.2, 0.15),
    new THREE.Vector3(0.2, -0.02, 0.15),
    new THREE.Vector3(0.17, 0.17, 0.11),
    new THREE.Vector3(0.03, 0.27, 0.06),
  ]);
  bag.add(new THREE.TubeGeometry(strapPath, 24, 0.009, 5, false), C.strap, { lightAt });
  for (const y of [-0.27, 0.27]) box(bag, C.zip, [0.03, 0.02, 0.012], [0.02, y, 0.06], { lightAt });
  // A luggage tag on the handle.
  box(bag, C.strap, [0.003, 0.05, 0.003], [0.075, 0.05, 0.19], { rot: [0, 0, 0.3], lightAt });
  box(bag, C.tag, [0.06, 0.085, 0.004], [0.095, 0.0, 0.2], { rot: [0.1, 0.2, 0.25], lightAt });
  box(bag, C.label, [0.044, 0.05, 0.002], [0.096, -0.008, 0.203], { rot: [0.1, 0.2, 0.25], lightAt });
}

/** The car's outside: skin, sling and crosshead, rope hitch, guide shoes, the car-top balustrade and gear. */
function buildCarTop(steel: Baker, glow: Baker): void {
  const roof = H + WALL;
  box(steel, C.galvanised, [HX * 2 + 0.16, 0.04, HZ * 2 + 0.16], [0, roof + 0.02, 0]);
  for (const s of [-1, 1]) {
    box(steel, C.shell, [0.012, H + 0.1, HZ * 2 + 0.16], [s * (HX + WALL + 0.02), H / 2, 0]);
    box(steel, C.shell, [HX * 2 + 0.16, 0.08, 0.08], [0, roof + 0.04, s * (HZ + 0.04)]);
    box(steel, C.shell, [0.08, 0.08, HZ * 2], [s * (HX + 0.04), roof + 0.04, 0]);
    for (const y of [0.6, 1.4]) box(steel, C.darkSteel, [0.03, 0.06, HZ * 2 + 0.1], [s * (HX + WALL + 0.04), y, 0]);
  }
  box(steel, C.shell, [HX * 2 + 0.16, H + 0.1, 0.012], [0, H / 2, -(HZ + WALL + 0.02)]);
  // Door side: the leaves' outer faces, their meeting line and the fascia over them.
  box(steel, C.shell, [HX * 2 + 0.16, H + 0.1, 0.012], [0, H / 2, HZ + WALL + 0.02]);
  box(steel, C.black, [0.014, H, 0.006], [0, H / 2, HZ + WALL + 0.028]);
  box(steel, C.shell, [HX * 2 + 0.16, 0.3, 0.02], [0, H + 0.1, HZ + WALL + 0.035]);
  box(steel, C.hazard, [HX * 2, 0.06, 0.02], [0, H + 0.05, HZ + 0.1]);
  box(steel, C.steel, [HX * 2, 0.5, 0.03], [0, -0.3, HZ + 0.06]);
  box(steel, C.darkSteel, [HX * 2 + 0.2, 0.06, 0.08], [0, H - 0.05, HZ + 0.1]);

  // Sling: stiles up both sides, the crosshead over the roof, the safety plank beneath, guide shoes at the rails.
  const sx = HX + 0.12;
  for (const s of [-1, 1]) {
    box(steel, C.steel, [0.08, H + 1.0, 0.16], [s * sx, (H + 0.4) / 2 - 0.1, 0]);
    for (const y of [roof + 0.55, -0.32]) {
      box(steel, C.darkSteel, [0.12, 0.14, 0.16], [s * (sx + 0.08), y, 0]);
      box(steel, C.black, [0.05, 0.1, 0.06], [s * (sx + 0.15), y, 0]);
    }
  }
  for (const z of [-0.07, 0.07]) box(steel, C.steel, [sx * 2 + 0.08, 0.22, 0.05], [0, roof + 0.55, z]);
  box(steel, C.darkSteel, [0.36, 0.03, 0.26], [0, roof + 0.675, 0]);
  box(steel, C.steel, [sx * 2 + 0.08, 0.2, 0.16], [0, -0.32, 0]);

  // Rope hitch: shackle rods through the crosshead, each on its spring, ropes up into the dark.
  for (const dx of [-0.05, 0.05]) {
    for (const dz of [-0.05, 0.05]) {
      rod(steel, C.steel, 0.012, 0.5, 'y', [dx, roof + 0.85, dz]);
      for (let i = 0; i < 6; i++) {
        const coil = new THREE.TorusGeometry(0.026, 0.006, 4, 10);
        steel.add(coil, C.hazard, { at: place([dx, roof + 0.71 + i * 0.024, dz], [Math.PI / 2, 0, 0]) });
      }
      box(steel, C.darkSteel, [0.04, 0.04, 0.04], [dx, roof + 1.1, dz]);
      const len = ROPE_TOP - (roof + 1.12);
      rod(steel, C.rope, 0.011, len, 'y', [dx, roof + 1.12 + len / 2, dz], { radial: 6 });
    }
  }

  // Car-top balustrade along the back and left edges (the clearance there is over 0.3 m), with its toe board.
  const top = roof + 0.04;
  const bx = -HX + 0.02;
  const bz = -HZ + 0.02;
  for (const [x, z] of [[bx, bz], [HX - 0.04, bz], [0, bz], [bx, 0.05], [bx, HZ - 0.2]] as const) {
    rod(steel, C.hazard, 0.016, 1.05, 'y', [x, top + 0.525, z], { radial: 6 });
  }
  for (const y of [0.5, 1.03]) {
    rod(steel, C.hazard, 0.016, HX * 2 - 0.06, 'x', [0.01, top + y, bz], { radial: 6 });
    rod(steel, C.hazard, 0.016, HZ * 2 - 0.22, 'z', [bx, top + y, -0.09], { radial: 6 });
  }
  box(steel, C.hazard, [HX * 2 - 0.06, 0.1, 0.012], [0.01, top + 0.05, bz]);
  box(steel, C.hazard, [0.012, 0.1, HZ * 2 - 0.22], [bx, top + 0.05, -0.09]);

  // Door operator over the doors, its motor and belt cover.
  box(steel, C.darkSteel, [1.4, 0.22, 0.28], [0, top + 0.11, HZ - 0.2]);
  rod(steel, C.shell, 0.08, 0.22, 'x', [0.62, top + 0.2, HZ - 0.2], { radial: 12 });
  box(steel, C.steel, [0.9, 0.08, 0.06], [-0.1, top + 0.26, HZ - 0.06]);
  // Inspection station with its stop button, a ventilation fan, a junction box and conduit.
  box(steel, C.hazard, [0.26, 0.16, 0.15], [0.55, top + 0.08, -0.35]);
  rod(steel, C.stop, 0.03, 0.03, 'y', [0.5, top + 0.175, -0.35], { radial: 10, emit: 0.4 });
  box(steel, C.black, [0.04, 0.03, 0.04], [0.62, top + 0.17, -0.35]);
  rod(steel, C.darkSteel, 0.17, 0.1, 'y', [-0.38, top + 0.05, 0.25], { radial: 16 });
  for (let i = -2; i <= 2; i++) box(steel, C.steel, [0.34, 0.012, 0.012], [-0.38, top + 0.105, 0.25 + i * 0.06]);
  box(steel, C.darkSteel, [0.18, 0.12, 0.12], [0.62, top + 0.06, 0.25]);
  rod(steel, C.darkSteel, 0.014, 0.8, 'z', [0.62, top + 0.02, -0.15], { radial: 6 });

  // Car-top work light on its post, and its glow.
  rod(steel, C.darkSteel, 0.012, 0.5, 'y', [ROOF_LAMP.x + 0.05, top + 0.25, ROOF_LAMP.z]);
  box(steel, C.darkSteel, [0.08, 0.06, 0.08], [ROOF_LAMP.x, ROOF_LAMP.y + 0.04, ROOF_LAMP.z]);
  const bulb = new THREE.SphereGeometry(0.035, 10, 8);
  steel.add(bulb, C.bulb, { at: place([ROOF_LAMP.x, ROOF_LAMP.y, ROOF_LAMP.z]), emit: 3.2 });
  halo(glow, 0xd8ecff, 0.5, 0.45, [ROOF_LAMP.x, ROOF_LAMP.y, ROOF_LAMP.z]);

  // The travelling cable, hanging in a loop from under the car to the shaft wall.
  const cablePath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.72, -0.4, -0.55),
    new THREE.Vector3(0.86, -2.4, -0.68),
    new THREE.Vector3(1.04, -4.3, -0.76),
    new THREE.Vector3(1.24, -4.75, -0.82),
    new THREE.Vector3(1.42, -3.6, -0.88),
    new THREE.Vector3(1.52, -1.2, -0.9),
    new THREE.Vector3(1.58, 1.4, -0.9),
  ]);
  steel.add(new THREE.TubeGeometry(cablePath, 40, 0.024, 6, false), C.black);
}

/** The shaft: concrete walls, guide rails on brackets, slab edges in hazard paint, the counterweight, lamps, pit. */
function buildShaft(walls: Baker, steel: Baker, glow: Baker): void {
  const height = SHAFT_TOP - SHAFT_BOTTOM;
  const mid = (SHAFT_TOP + SHAFT_BOTTOM) / 2;
  const depth = SZ * 2 + 0.2;
  const zMid = 0.1;
  const uv = (w: number): readonly [number, number] => [w / 1.6, height / 3.2];
  panel(walls, C.shaft, depth, height, [-SX, mid, zMid], [0, Math.PI / 2, 0], uv(depth), 0.4);
  panel(walls, C.shaft, depth, height, [SX, mid, zMid], [0, -Math.PI / 2, 0], uv(depth), 0.4);
  panel(walls, C.shaft, SX * 2, height, [0, mid, -SZ], [0, 0, 0], uv(SX * 2), 0.4);
  panel(walls, C.shaft, SX * 2, height, [0, mid, SZ + 0.2], [0, Math.PI, 0], uv(SX * 2), 0.4);
  panel(walls, 0x5b605e, SX * 2, depth, [0, SHAFT_BOTTOM, zMid], [-Math.PI / 2, 0, 0], [2, 2], 0.4);

  // Car guide rails (T-section) on brackets every 2.2 m, with fishplates at the joints.
  const railX = HX + 0.27;
  for (const s of [-1, 1]) {
    box(steel, C.steel, [0.065, height, 0.016], [s * railX, mid, 0]);
    box(steel, C.darkSteel, [0.016, height, 0.125], [s * (railX + 0.04), mid, 0]);
    for (let y = SHAFT_BOTTOM + 0.6; y < SHAFT_TOP; y += 2.2) {
      box(steel, C.darkSteel, [SX - railX - 0.04, 0.06, 0.1], [s * (SX + railX + 0.04) / 2, y, 0]);
      box(steel, C.darkSteel, [0.012, 0.12, 0.16], [s * (SX - 0.006), y, 0]);
    }
    for (let y = SHAFT_BOTTOM + 1.7; y < SHAFT_TOP; y += 5) box(steel, C.steel, [0.02, 0.4, 0.13], [s * (railX + 0.058), y, 0]);
  }

  // Slab edges on the back wall, every deck: a concrete ledge with hazard banding.
  for (let y = -2; y < ROPE_TOP; y += 4) {
    box(walls, C.shaft, [SX * 2, 0.26, 0.1], [0, y, -SZ + 0.05]);
    for (let i = 0; i < 10; i++) {
      const w = (SX * 2) / 10;
      box(steel, i % 2 ? C.black : C.hazard, [w, 0.1, 0.006], [-SX + w * (i + 0.5), y, -SZ + 0.103]);
    }
  }

  // Counterweight in its frame on the far side, filler weights stacked, its ropes and rails.
  const cw = { x: -1.2, z: -1.15, low: 5.1, high: 7.3 } as const;
  for (const dx of [-0.27, 0.27]) {
    box(steel, C.steel, [0.05, cw.high - cw.low + 0.12, 0.12], [cw.x + dx, (cw.high + cw.low) / 2, cw.z]);
    box(steel, C.darkSteel, [0.03, height, 0.03], [cw.x + dx * 1.15, mid, cw.z]);
  }
  box(steel, C.steel, [0.6, 0.12, 0.14], [cw.x, cw.high, cw.z]);
  box(steel, C.steel, [0.6, 0.12, 0.14], [cw.x, cw.low, cw.z]);
  for (let i = 0; i < 6; i++) box(steel, i % 2 ? C.black : C.hazard, [0.1, 0.1, 0.004], [cw.x - 0.25 + i * 0.1, cw.low, cw.z + 0.072]);
  for (let y = cw.low + 0.16; y < cw.high - 0.12; y += 0.19) box(steel, C.shell, [0.48, 0.17, 0.1], [cw.x, y + 0.085, cw.z]);
  for (const dx of [-0.04, 0.04]) {
    const len = ROPE_TOP - cw.high - 0.06;
    rod(steel, C.rope, 0.011, len, 'y', [cw.x + dx, cw.high + 0.06 + len / 2, cw.z], { radial: 6 });
  }

  // Conduit up the corners, the caged work lamps and their glow, pit buffers.
  for (const x of [-SX + 0.05, SX - 0.05]) rod(steel, C.darkSteel, 0.022, height, 'y', [x, mid, -SZ + 0.08], { radial: 6 });
  for (const [x, y, z] of SHAFT_LAMPS) {
    const s = x < 0 ? 1 : -1;
    rod(steel, C.darkSteel, 0.014, height, 'y', [x - s * 0.08, mid, z + 0.12], { radial: 5 });
    box(steel, C.darkSteel, [0.1, 0.08, 0.1], [x - s * 0.06, y + 0.08, z]);
    const bulb = new THREE.SphereGeometry(0.045, 10, 8);
    steel.add(bulb, C.bulb, { at: place([x, y, z]), emit: 3.6 });
    for (const dy of [-0.03, 0.02]) {
      const cage = new THREE.TorusGeometry(0.065, 0.004, 4, 12);
      steel.add(cage, C.darkSteel, { at: place([x, y + dy, z], [Math.PI / 2, 0, 0]) });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      box(steel, C.darkSteel, [0.006, 0.13, 0.006], [x + Math.cos(a) * 0.065, y, z + Math.sin(a) * 0.065]);
    }
    halo(glow, 0xffe0b0, 0.7, 0.4, [x, y, z]);
    // Its gleam down the damp wall.
    const sheen = new THREE.PlaneGeometry(0.5, 1.6);
    glow.add(sheen, 0xffe6c4, { at: place([-s * (SX - 0.006), y - 0.55, z], [0, (s * Math.PI) / 2, 0]), emit: 0.06 });
  }
  for (const x of [-0.4, 0.4]) {
    rod(steel, C.hazard, 0.08, 0.55, 'y', [x, SHAFT_BOTTOM + 0.275, 0], { radial: 12 });
    box(steel, C.darkSteel, [0.24, 0.04, 0.24], [x, SHAFT_BOTTOM + 0.02, 0]);
  }
}

/** A portable holdall, centred on its own origin. Its scene owns the geometry and material. */
export function buildLiftBag(): THREE.Group {
  const parts = new Baker(shadeCabinLit);
  buildBag(parts);
  const group = new THREE.Group();
  group.add(parts.build(new THREE.MeshBasicMaterial({ vertexColors: true }), 'lift01_holdall').mesh);
  return group;
}

// The walkable cabin fills the inside of one modular tile. Use the same fittings, panel,
// door sill and inspection corner as CAM 01. The level supplies the working sliding leaves.
const cabinScale = new THREE.Vector3(1.55 / HX, 2.74 / H, 1.68 / HZ);
export const LIFT_CAR_PIECES: PieceDef[] = [{
  id: 'lift_01_car', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const panels = new Baker(shadeCabinLit);
    const floor = new Baker(shadeCabinLit);
    const fittings = new Baker(shadeCabinDark, shadeCabinLit);
    buildCabin(panels, floor, fittings, false);
    const material = (map: THREE.Texture | null) => new THREE.MeshBasicMaterial({ map, vertexColors: true });
    const cabin = b.dynamic(new THREE.Group());
    cabin.scale.copy(cabinScale);
    cabin.position.y = 0.008;
    const trim = fittings.build(material(null), 'lift01_fittings');
    trim.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(trim.tones[1]!, 3));
    cabin.add(trim.mesh, panels.build(material(makePanelTexture()), 'lift01_panels').mesh,
      floor.build(material(makeCabinFloorTexture()), 'lift01_floor').mesh);
    b.solid(-1.59, 0, -1.72, 1.59, 2.75, -1.68);
    b.solid(-1.59, 0, -1.68, -1.55, 2.75, 1.68);
    b.solid(1.55, 0, -1.68, 1.59, 2.75, 1.68);
    b.solid(-1.59, 2.74, -1.72, 1.59, 2.82, 1.68);
    return b.build();
  },
}, {
  id: 'lift_01_bag', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const bag = b.dynamic(buildLiftBag());
    bag.position.set(-1.31, BAG_PROPPED.pos.y, -1.38);
    bag.rotation.copy(BAG_PROPPED.rot);
    return b.build();
  },
}];

export function buildStalledLiftCar(): StalledLiftCar {
  const root = new THREE.Group();
  root.name = 'stairwell_lift01_stalled_car';
  root.position.set(LIFT_CAR_ORIGIN.x, LIFT_CAR_ORIGIN.y, LIFT_CAR_ORIGIN.z);

  const textures = [makePanelTexture(), makeCabinFloorTexture(), makeShaftTexture(), makeGlowTexture()] as const;
  const [panelTex, floorTex, shaftTex, glowTex] = textures;
  const unlit = (map: THREE.Texture | null): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false });
  const panelMat = unlit(panelTex);
  const floorMat = unlit(floorTex);
  const shaftMat = unlit(shaftTex);
  const plainMat = unlit(null);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    vertexColors: true,
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const materials = [panelMat, floorMat, shaftMat, plainMat, glowMat];

  // Interior and bag: baked dark and lit. Outside and shaft: one bake, independent of cabin power.
  const cabinPanels = new Baker(shadeCabinDark, shadeCabinLit);
  const cabinFloor = new Baker(shadeCabinDark, shadeCabinLit);
  const cabinFittings = new Baker(shadeCabinDark, shadeCabinLit);
  const bagParts = new Baker(shadeCabinDark, shadeCabinLit);
  const shaftWalls = new Baker(shadeShaft);
  const steel = new Baker(shadeShaft);
  const glowParts = new Baker(shadeGlow);
  buildCabin(cabinPanels, cabinFloor, cabinFittings);
  buildBag(bagParts);
  buildCarTop(steel, glowParts);
  buildShaft(shaftWalls, steel, glowParts);

  const lit = [
    cabinPanels.build(panelMat, 'stairwell_lift01_cabin_panels'),
    cabinFloor.build(floorMat, 'stairwell_lift01_cabin_floor'),
    cabinFittings.build(plainMat, 'stairwell_lift01_cabin_fittings'),
  ];
  const bagDraw = bagParts.build(plainMat, 'stairwell_lift01_bag_mesh');
  const still = [
    shaftWalls.build(shaftMat, 'stairwell_lift01_shaft_walls').mesh,
    steel.build(plainMat, 'stairwell_lift01_shaft_steel').mesh,
    glowParts.build(glowMat, 'stairwell_lift01_shaft_glow').mesh,
  ];
  still[2]!.renderOrder = 1;
  for (const { mesh } of lit) root.add(mesh);
  root.add(...still);

  // The bag: its own object so it can settle; its geometry is in its own frame.
  const bag = new THREE.Group();
  bag.name = 'stairwell_lift01_bag';
  bag.add(bagDraw.mesh);
  root.add(bag);

  /** Every cabin draw whose colours blend between its dark and lit bakes. */
  const blends = [...lit, bagDraw].map(({ mesh, tones }) => ({
    attr: mesh.geometry.getAttribute('color') as THREE.BufferAttribute,
    dark: tones[0]!,
    bright: tones[1]!,
  }));
  const meshes = [...lit.map((d) => d.mesh), bagDraw.mesh, ...still];

  let level = -1;
  const setLit = (k: number): void => {
    const t = THREE.MathUtils.clamp(k, 0, 1);
    if (t === level) return;
    level = t;
    for (const { attr, dark, bright } of blends) {
      const out = attr.array as Float32Array;
      for (let i = 0; i < out.length; i++) out[i] = dark[i]! + (bright[i]! - dark[i]!) * t;
      attr.needsUpdate = true;
    }
  };
  const setBagSettle = (k: number): void => {
    const t = THREE.MathUtils.clamp(k, 0, 1);
    const e = t * t * (3 - 2 * t);
    bag.position.lerpVectors(BAG_PROPPED.pos, BAG_SETTLED.pos, e);
    bag.rotation.set(
      THREE.MathUtils.lerp(BAG_PROPPED.rot.x, BAG_SETTLED.rot.x, e),
      THREE.MathUtils.lerp(BAG_PROPPED.rot.y, BAG_SETTLED.rot.y, e),
      THREE.MathUtils.lerp(BAG_PROPPED.rot.z, BAG_SETTLED.rot.z, e),
    );
  };
  setLit(0);
  setBagSettle(0);

  let disposed = false;
  return {
    root,
    bag,
    corner: new THREE.Vector3(LIFT_CAR_ORIGIN.x - 0.6, LIFT_CAR_ORIGIN.y + 0.4, LIFT_CAR_ORIGIN.z - 0.55),
    setLit,
    setBagSettle,
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      for (const m of meshes) m.geometry.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      root.clear();
    },
  };
}
