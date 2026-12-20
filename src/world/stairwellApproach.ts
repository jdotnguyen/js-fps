import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Concourse camera in its own scene, away from playable geometry and lights. */
export const APPROACH_CAMERA = {
  from: { x: 39.6, y: 1.93, z: -0.5 },
  lookAt: { x: 40, y: 1.6, z: -13 },
  fov: 38,
  label: 'CAM 02 · CONCOURSE APPROACH',
} as const;

export const APPROACH_DURATION = 3.1;

/** Apply to the gameplay rig. The hallway never loads or owns another creature. */
export function approachCharge(elapsed: number) {
  const t = THREE.MathUtils.clamp(elapsed, 0, APPROACH_DURATION);
  return {
    pose: Math.floor(t * 7.2) % 2 === 0 ? 'charge_pump_l' : 'charge_pump_r',
    x: 40,
    y: Math.abs(Math.sin(t * 11.3)) * 0.14,
    z: THREE.MathUtils.lerp(-19.5, -2.2, t / APPROACH_DURATION),
    roll: Math.sin(t * 11.3) * 0.06,
  } as const;
}

/*
 * The CAM 02 corridor (concept art `ep03/concept-art/cam-02.png`): a long, wet service concourse in cold
 * fluorescent light, its far end lost in bright mist, a steel trolley on the left, a guarded cable trench on
 * the right and the dashed walkway line beside the middle the charge runs down.
 *
 * It adds no lights and owes nothing to the level's lights or fog (the feed sees it from whichever room the
 * player stands in). Every surface is unlit, with its light, contact shadow and depth haze baked into vertex
 * colours from a handful of virtual fixtures, so the look is fixed and cheap: the static set is five merged
 * draws (walls, floor, trench grate, fittings, and one additive pass for haze, light cones, halos and the wet
 * floor's reflections). The middle of the hall stays clear for the charge at x = 40.
 */

const CX = 40;
const HH = 3.8;
const HL = 22;
/** Inner wall faces (the old 0.18 m shell walls at x = 37.6 and 42.4). */
const XL = 37.69;
const XR = 42.31;
const IW = XR - XL;
/** Structural frames; the bulkhead the far end glows through comes after them. */
const RIB_Z = [-3, -7.2, -11.4, -15.6] as const;
const BULKHEAD_Z = -19.8;
const LAMP_Z = [-1, -5.1, -9.3, -13.5, -17.7] as const;
const LAMP_Y = 3.66;
/** The exit sign, on the bulkhead header (clear of the charge starting just in front of it). */
const EXIT_Y = 3.32;
/** Small wall fittings [x, z]: their warm pools break up the cold run. */
const SCONCES = [
  [XL + 0.1, -8.9],
  [XR - 0.1, -12.9],
  [XL + 0.1, -17.0],
  [XR - 0.1, -4.7],
] as const;
const DOOR_Z = [-6.0, -14.4] as const;
const CAM = new THREE.Vector3(APPROACH_CAMERA.from.x, APPROACH_CAMERA.from.y, APPROACH_CAMERA.from.z);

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

const HALL_LIGHTS: readonly Emitter[] = [
  ...LAMP_Z.map((z) => emitter(CX, LAMP_Y - 0.04, z, [0.8, 1, 0.9], 2.15, 1.55, true)),
  ...SCONCES.map(([x, z]) => emitter(x, 2.7, z, [1, 0.86, 0.66], 0.8, 0.75)),
  // The far end: daylight-bright mist beyond the bulkhead.
  emitter(CX, 2.1, -21.2, [0.72, 1, 0.88], 1.4, 1.4),
  // The exit sign over the bulkhead.
  emitter(CX, EXIT_Y, BULKHEAD_Z + 0.25, [0.35, 1, 0.6], 0.35, 0.5),
];

function hallNoise(x: number, y: number, z: number): number {
  return 0.5 + 0.25 * Math.sin(x * 2.3 + z * 0.71 + Math.sin(z * 1.7) * 1.3) + 0.25 * Math.sin(y * 3.1 + z * 2.9 + x * 1.1);
}

type Shade = (p: THREE.Vector3, n: THREE.Vector3, albedo: THREE.Color, emit: number, out: THREE.Color) => void;

/** Light at a surface point: fixtures, bounce, contact shadow and grime, then the depth haze toward the lens. */
const shadeHall: Shade = (p, n, a, emit, out) => {
  let r = 0.028;
  let g = 0.036;
  let b = 0.036;
  if (n.y < -0.5) {
    // The wet floor throws light back up at the ceiling.
    r += 0.02;
    g += 0.028;
    b += 0.026;
  }
  for (const e of HALL_LIGHTS) {
    const dx = e.p.x - p.x;
    const dy = e.p.y - p.y;
    const dz = e.p.z - p.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const d = Math.sqrt(d2) || 1;
    const wrap = ((n.x * dx + n.y * dy + n.z * dz) / d + 0.25) / 1.25;
    if (wrap <= 0) continue;
    let k = wrap / (1 + d2 * e.inv);
    if (e.down) k *= 0.3 + 0.7 * Math.max(0, dy / d);
    r += e.c.r * k;
    g += e.c.g * k;
    b += e.c.b * k;
  }
  const wall = Math.min(p.x - XL, XR - p.x);
  const ao =
    (1 - 0.45 * (1 - smooth(wall, 0, 0.7)) * (1 - smooth(p.y, 0, 1.1))) *
    (1 - 0.35 * (1 - smooth(wall, 0, 0.6)) * smooth(p.y, HH - 0.9, HH));
  const k = ao * (0.84 + 0.16 * hallNoise(p.x, p.y, p.z));
  out.setRGB(a.r * (r * k + emit), a.g * (g * k + emit), a.b * (b * k + emit));
  const d = p.distanceTo(CAM);
  const far = smooth(d, 8, 21.5);
  const h = (1 - Math.exp(-d * 0.052)) * (emit > 0 ? 0.4 : 1);
  out.r += (0.04 + 0.3 * far - out.r) * h;
  out.g += (0.058 + 0.42 * far - out.g) * h;
  out.b += (0.054 + 0.38 * far - out.b) * h;
};

/** Additive glow: the colour times its strength, no light. */
const shadeGlow: Shade = (_p, _n, a, emit, out) => {
  out.copy(a).multiplyScalar(emit);
};

interface PartOpts {
  readonly at?: THREE.Matrix4 | undefined;
  readonly uv?: readonly [number, number] | undefined;
  /** Self-lit strength (lamps, signs), added to the baked light. */
  readonly emit?: number | undefined;
}

const KEEP_ATTRIBUTES = new Set(['position', 'normal', 'uv']);

/** One material's parts: their light is baked into vertex colours and they merge into one draw. */
class Baker {
  private readonly shade: Shade;
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly p = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly albedo = new THREE.Color();
  private readonly out = new THREE.Color();

  constructor(shade: Shade) {
    this.shade = shade;
  }

  add(g: THREE.BufferGeometry, colour: THREE.ColorRepresentation, o: PartOpts = {}): void {
    if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    if (o.at) g.applyMatrix4(o.at);
    for (const name of Object.keys(g.attributes)) if (!KEEP_ATTRIBUTES.has(name)) g.deleteAttribute(name);
    const uv = g.getAttribute('uv');
    if (o.uv) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * o.uv[0], uv.getY(i) * o.uv[1]);
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const col = new Float32Array(pos.count * 3);
    this.albedo.set(colour);
    for (let i = 0; i < pos.count; i++) {
      this.p.fromBufferAttribute(pos, i);
      this.n.fromBufferAttribute(nor, i);
      this.shade(this.p, this.n, this.albedo, o.emit ?? 0, this.out);
      col[i * 3] = this.out.r;
      col[i * 3 + 1] = this.out.g;
      col[i * 3 + 2] = this.out.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
  }

  mesh(material: THREE.Material): THREE.Mesh {
    const merged = mergeGeometries(this.parts, false);
    for (const g of this.parts) g.dispose();
    this.parts.length = 0;
    if (!merged) throw new Error('stairwell approach: set parts did not merge');
    merged.computeBoundingSphere();
    return new THREE.Mesh(merged, material);
  }
}

// --- Part helpers ------------------------------------------------------------------------------------------

type V3 = readonly [number, number, number];

interface Put {
  readonly rot?: V3 | undefined;
  readonly emit?: number | undefined;
  readonly uv?: readonly [number, number] | undefined;
  /** Placement of the prop the part belongs to (the trolley). */
  readonly parent?: THREE.Matrix4 | undefined;
}

const UNIT = new THREE.Vector3(1, 1, 1);

/** Segments so baked light varies along a long part (about every 0.45 m). */
function seg(len: number): number {
  return Math.min(48, Math.max(1, Math.ceil(len / 0.45)));
}

function place(pos: V3, put: Put = {}): THREE.Matrix4 {
  const r = put.rot ?? [0, 0, 0];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])),
    UNIT,
  );
  return put.parent ? put.parent.clone().multiply(m) : m;
}

function box(b: Baker, colour: number, size: V3, pos: V3, put: Put = {}): void {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2], seg(size[0]), seg(size[1]), seg(size[2]));
  b.add(g, colour, { at: place(pos, put), emit: put.emit, uv: put.uv });
}

/** A cylinder along `axis`. */
function rod(b: Baker, colour: number, r: number, len: number, axis: 'x' | 'y' | 'z', pos: V3, put: Put & { readonly radial?: number } = {}): void {
  const rot: V3 = axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  const g = new THREE.CylinderGeometry(r, r, len, put.radial ?? 10, seg(len));
  b.add(g, colour, { at: place(pos, { ...put, rot: put.rot ?? rot }), emit: put.emit });
}

/** A flat panel `w` x `h`, facing +z before `rot`, subdivided every 0.2 m for its baked light. */
function panel(b: Baker, colour: number, w: number, h: number, pos: V3, put: Put = {}): void {
  const g = new THREE.PlaneGeometry(w, h, Math.ceil(w / 0.2), Math.ceil(h / 0.2));
  b.add(g, colour, { at: place(pos, put), emit: put.emit, uv: put.uv });
}

/** A glow card facing +z before `rot`, using the whole soft spot. */
function card(b: Baker, colour: number, w: number, h: number, strength: number, pos: V3, rot?: V3): void {
  b.add(new THREE.PlaneGeometry(w, h), colour, { at: place(pos, { rot }), emit: strength });
}

/** A light cone hanging from a fitting at `pos`: narrow and bright at the top, fading out toward the floor. */
function cone(b: Baker, colour: number, strength: number, pos: V3): void {
  const g = new THREE.BufferGeometry();
  const h = pos[1] - 0.15;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.45, 0, 0, 0.45, 0, 0, -1.3, -h, 0, 1.3, -h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.5, 1, 0.5, 0, 0.07, 1, 0.07], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  b.add(g, colour, { at: place(pos), emit: strength });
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
      return tex;
    }
  }
  const fallback = new THREE.DataTexture(new Uint8Array([168, 176, 172, 255]), 1, 1);
  fallback.needsUpdate = true;
  return fallback;
}

function repeating(tex: THREE.Texture, anisotropy = 1): THREE.Texture {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

/** A soft elliptical blot, drawn wrapped so the tile repeats without a seam. */
function blot(ctx: CanvasRenderingContext2D, size: number, x: number, y: number, rx: number, ry: number, rgba: string): void {
  const r = Math.max(rx, ry);
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      const cx = x + ox;
      const cy = y + oy;
      if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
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

/** One 2.1 m bay of wall, floor to ceiling: painted steel below the rail, stained ceramic tile above. */
function makeWallTexture(): THREE.Texture {
  const W = 256;
  const H = 512;
  const yOf = (m: number): number => H - (m / HH) * H;
  return repeating(
    canvasTex(W, H, (ctx) => {
      const r = rng(11);
      // Tile field and grout.
      const railTop = yOf(1.26);
      ctx.fillStyle = '#88918c';
      ctx.fillRect(0, 0, W, railTop);
      const tw = W / 7;
      const th = (0.3 / HH) * H;
      for (let y = railTop; y > -th; y -= th) {
        for (let i = 0; i < 7; i++) {
          const v = 196 + Math.floor(r() * 34);
          const chipped = r() < 0.05;
          ctx.fillStyle = chipped ? '#5e6762' : `rgb(${v - 8},${v},${v - 5})`;
          ctx.fillRect(i * tw + 1.5, y - th + 1.5, tw - 3, th - 3);
          if (!chipped) {
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(i * tw + 2, y - th + 2, tw - 4, 2);
          }
        }
      }
      // Water and rust run down from the ceiling services and the odd failed seal.
      for (let i = 0; i < 11; i++) {
        const x = r() * W;
        const w = 3 + r() * 16;
        const len = 70 + r() * 260;
        const grad = ctx.createLinearGradient(0, 0, 0, len);
        const rust = r() < 0.4;
        grad.addColorStop(0, rust ? 'rgba(104,74,44,0.42)' : 'rgba(58,72,60,0.4)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, w, Math.min(len, railTop));
      }
      const topGrime = ctx.createLinearGradient(0, 0, 0, 70);
      topGrime.addColorStop(0, 'rgba(28,34,32,0.6)');
      topGrime.addColorStop(1, 'rgba(28,34,32,0)');
      ctx.fillStyle = topGrime;
      ctx.fillRect(0, 0, W, 70);
      const railGrime = ctx.createLinearGradient(0, railTop - 50, 0, railTop);
      railGrime.addColorStop(0, 'rgba(36,40,36,0)');
      railGrime.addColorStop(1, 'rgba(36,40,36,0.35)');
      ctx.fillStyle = railGrime;
      ctx.fillRect(0, railTop - 50, W, 50);

      // Painted steel dado, two panels a bay, riveted at the joints.
      ctx.fillStyle = '#76817e';
      ctx.fillRect(0, railTop, W, H - railTop);
      ctx.fillStyle = '#3c4442';
      for (const x of [0, 127]) ctx.fillRect(x, railTop, 3, H - railTop);
      ctx.fillStyle = '#56605d';
      for (const x of [8, 117, 137, 246]) for (let m = 0.12; m < 1.18; m += 0.17) ctx.fillRect(x, yOf(m), 3, 3);
      for (let i = 0; i < 46; i++) {
        const v = r() < 0.5 ? '160,170,166' : '40,46,44';
        ctx.fillStyle = `rgba(${v},${(0.08 + r() * 0.18).toFixed(2)})`;
        ctx.fillRect(r() * W, yOf(0.08 + r() * 1.05), 4 + r() * 34, 1 + r() * 3);
      }
      for (let i = 0; i < 7; i++) {
        const x = r() * W;
        const y0 = yOf(0.4 + r() * 0.75);
        const grad = ctx.createLinearGradient(0, y0, 0, H);
        grad.addColorStop(0, 'rgba(110,72,40,0.45)');
        grad.addColorStop(1, 'rgba(110,72,40,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y0, 2 + r() * 5, H - y0);
      }
      const kick = ctx.createLinearGradient(0, yOf(0.35), 0, H);
      kick.addColorStop(0, 'rgba(20,24,22,0)');
      kick.addColorStop(1, 'rgba(20,24,22,0.55)');
      ctx.fillStyle = kick;
      ctx.fillRect(0, yOf(0.35), W, H - yOf(0.35));
    }),
  );
}

/** Local darkening at the drain elbow and the trench, baked into the existing
 * floor vertices. The 2.4 m concrete texture repeats across the whole walk. */
const shadeFloor: Shade = (p, n, a, emit, out) => {
  shadeHall(p, n, a, emit, out);
  const elbow = 1 - smooth(Math.hypot(p.x - (XL + 0.36), (p.z + 8.72) * 0.67), 0.2, 1.04);
  const trench = 1 - smooth(Math.abs(p.x - 41.55), 0.31, 0.55 + 0.38 * hallNoise(p.x, 0, p.z));
  out.multiplyScalar(1 - 0.32 * Math.max(elbow, trench));
};

/** 2.4 m of sealed concrete with saw-cut joints, aggregate and scuffs. */
function makeFloorTexture(): THREE.Texture {
  const S = 512;
  return repeating(
    canvasTex(S, S, (ctx) => {
      const r = rng(23);
      ctx.fillStyle = '#8c938f';
      ctx.fillRect(0, 0, S, S);
      for (let i = 0; i < 70; i++) {
        const dark = r() < 0.6;
        const a = dark ? 0.06 + r() * 0.1 : 0.04 + r() * 0.06;
        blot(ctx, S, r() * S, r() * S, 20 + r() * 110, 20 + r() * 110, dark ? `rgba(40,48,46,${a.toFixed(2)})` : `rgba(190,198,192,${a.toFixed(2)})`);
      }
      for (let i = 0; i < 7000; i++) {
        const v = Math.floor(70 + r() * 110);
        ctx.fillStyle = `rgba(${v},${v + 4},${v + 2},0.28)`;
        ctx.fillRect(r() * S, r() * S, 1 + r() * 1.5, 1 + r() * 1.5);
      }
      // Trolley wheel and boot scuffs along the walk.
      ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = r() < 0.5 ? 'rgba(30,34,32,0.18)' : 'rgba(200,206,200,0.12)';
        ctx.lineWidth = 1 + r() * 3;
        const x = r() * S;
        const y = r() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (r() - 0.5) * 40, y + 40 + r() * 60, x + (r() - 0.5) * 30, y + 90 + r() * 120);
        ctx.stroke();
      }
      // Saw-cut joints every 1.2 m with a worn lip.
      for (const c of [0, S / 2]) {
        ctx.fillStyle = '#353c3a';
        ctx.fillRect(c, 0, 3, S);
        ctx.fillRect(0, c, S, 3);
        ctx.fillStyle = 'rgba(210,214,206,0.25)';
        ctx.fillRect(c + 3, 0, 1, S);
        ctx.fillRect(0, c + 3, S, 1);
      }
    }),
    8,
  );
}

/** 2.48 m of trench grating: cross bars over a black channel, bearing bars beneath, rust at the welds. */
function makeGrateTexture(): THREE.Texture {
  return repeating(
    canvasTex(128, 512, (ctx) => {
      const r = rng(37);
      ctx.fillStyle = '#0b0e0f';
      ctx.fillRect(0, 0, 128, 512);
      ctx.fillStyle = '#323a39';
      for (const x of [4, 34, 64, 94, 124]) ctx.fillRect(x - 2, 0, 4, 512);
      for (let y = 0; y < 512; y += 12) {
        ctx.fillStyle = '#727b78';
        ctx.fillRect(4, y, 120, 4);
        ctx.fillStyle = '#9aa29e';
        ctx.fillRect(4, y, 120, 1);
        ctx.fillStyle = '#1f2525';
        ctx.fillRect(4, y + 4, 120, 2);
      }
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = `rgba(112,70,36,${(0.2 + r() * 0.35).toFixed(2)})`;
        ctx.fillRect(r() * 128, r() * 512, 2 + r() * 8, 2 + r() * 5);
      }
      ctx.fillStyle = '#5b6462';
      ctx.fillRect(0, 0, 4, 512);
      ctx.fillRect(124, 0, 4, 512);
    }),
    8,
  );
}

/** A soft spot (linear data) for haze, light cones, halos and reflections. */
function makeGlowTexture(): THREE.Texture {
  const tex = canvasTex(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 128, 128);
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      const stops = [[0, 255], [0.18, 214], [0.38, 128], [0.58, 56], [0.78, 16], [1, 0]] as const;
      for (const [stop, v] of stops) g.addColorStop(stop, `rgb(${v},${v},${v})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    },
    false,
  );
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// --- The set ----------------------------------------------------------------------------------------------

const C = {
  steel: 0x4a565d,
  darkSteel: 0x262e33,
  frame: 0x56636a,
  ceiling: 0x3b464c,
  skirting: 0x22292c,
  rail: 0x5f6c71,
  pipe: 0x5a666d,
  lagged: 0x9aa39e,
  brass: 0x7a6a48,
  yellow: 0xc39a2c,
  door: 0x6a767c,
  kick: 0x3a4348,
  glass: 0x0b1115,
  plate: 0xc5cbbf,
  dash: 0xd9ddd0,
  cabinet: 0x52605a,
  alarm: 0x7d1e18,
  lamp: 0xf2fff8,
  housing: 0x2a3237,
  warm: 0xffe8c8,
  exit: 0x5dffa8,
  trolley: 0xaab3b6,
  tyre: 0x1a1e20,
  crate: 0x8b7a52,
  cloth: 0xc9cdc5,
  haze: 0x9fd6c2,
  reflect: 0xb8f0d8,
} as const;

/** Floor, walls, ceiling, the far end and the long trims along both walls. */
function buildShell(walls: Baker, floor: Baker, grate: Baker, plain: Baker): void {
  const zMid = -HL / 2;
  panel(floor, 0x9aa29e, IW, HL, [CX, 0, zMid], { rot: [-Math.PI / 2, 0, 0], uv: [IW / 2.4, HL / 2.4] });
  panel(walls, 0xa6b0ab, HL, HH, [XL, HH / 2, zMid], { rot: [0, Math.PI / 2, 0], uv: [HL / 2.1, 1] });
  panel(walls, 0xa6b0ab, HL, HH, [XR, HH / 2, zMid], { rot: [0, -Math.PI / 2, 0], uv: [HL / 2.1, 1] });
  panel(plain, C.ceiling, IW, HL, [CX, HH, zMid], { rot: [Math.PI / 2, 0, 0] });
  panel(plain, 0xc4d2cb, IW, HH, [CX, HH / 2, -HL + 0.01]);

  // Trench grating down the right, with its angle-iron edges.
  panel(grate, 0x9aa29e, 0.62, HL - 0.4, [41.55, 0.006, zMid], { rot: [-Math.PI / 2, 0, 0], uv: [1, (HL - 0.4) / 2.48] });
  for (const x of [41.22, 41.88]) box(plain, C.steel, [0.05, 0.02, HL - 0.4], [x, 0.01, zMid]);

  for (const [x, s] of [[XL, 1], [XR, -1]] as const) {
    box(plain, C.skirting, [0.05, 0.16, HL], [x + s * 0.025, 0.08, zMid]);
    box(plain, C.rail, [0.07, 0.09, HL], [x + s * 0.035, 1.22, zMid]);
    box(plain, C.darkSteel, [0.12, 0.1, HL], [x + s * 0.06, HH - 0.25, zMid]);
  }
}

/** Frames every 4.2 m with knee braces and bolted plates; the bulkhead at the far end. */
function buildFrames(plain: Baker): void {
  for (const z of RIB_Z) {
    for (const [x, s] of [[XL, 1], [XR, -1]] as const) {
      box(plain, C.frame, [0.24, HH, 0.34], [x + s * 0.12, HH / 2, z]);
      box(plain, C.darkSteel, [0.3, 0.22, 0.44], [x + s * 0.15, 0.11, z]);
      box(plain, C.frame, [0.11, 0.7, 0.14], [x + s * 0.42, HH - 0.52, z], { rot: [0, 0, s * 0.78] });
      for (let y = 0.45; y < HH - 0.4; y += 0.55) {
        for (const dz of [-0.11, 0.11]) box(plain, C.darkSteel, [0.03, 0.04, 0.04], [x + s * 0.25, y, z + dz]);
      }
    }
    box(plain, C.frame, [IW, 0.3, 0.34], [CX, HH - 0.15, z]);
    box(plain, C.darkSteel, [IW, 0.04, 0.4], [CX, HH - 0.31, z]);
  }
  // Bulkhead: heavy jambs and a deep header frame the misty far end, with the exit sign under it.
  for (const [x, s] of [[XL, 1], [XR, -1]] as const) {
    box(plain, C.frame, [0.58, HH, 0.42], [x + s * 0.29, HH / 2, BULKHEAD_Z]);
    box(plain, C.yellow, [0.04, 1.9, 0.44], [x + s * 0.6, 0.95, BULKHEAD_Z]);
  }
  box(plain, C.frame, [IW, 0.72, 0.42], [CX, HH - 0.36, BULKHEAD_Z]);
  box(plain, C.housing, [0.56, 0.22, 0.06], [CX, EXIT_Y, BULKHEAD_Z + 0.24]);
  box(plain, C.exit, [0.48, 0.15, 0.02], [CX, EXIT_Y, BULKHEAD_Z + 0.28], { emit: 2.6 });
  // Beyond it the corridor carries on into the glare: one more frame, lost in the haze.
  box(plain, C.frame, [IW, 0.3, 0.3], [CX, HH - 0.15, -21.2]);
}

/** Lamps, sconces, ceiling services, the big drain pipe and its valve, conduits and boxes. */
function buildServices(plain: Baker): void {
  for (const z of LAMP_Z) {
    box(plain, C.housing, [1.5, 0.1, 0.32], [CX, HH - 0.07, z]);
    box(plain, C.lamp, [1.36, 0.03, 0.2], [CX, LAMP_Y, z], { emit: 4.2 });
    for (const x of [-0.7, 0.7]) box(plain, C.darkSteel, [0.02, 0.14, 0.02], [CX + x, HH - 0.02, z]);
  }
  for (const [x, z] of SCONCES) {
    const s = x < CX ? 1 : -1;
    box(plain, C.housing, [0.1, 0.2, 0.36], [x - s * 0.04, 2.72, z]);
    box(plain, C.warm, [0.02, 0.12, 0.28], [x + s * 0.02, 2.72, z], { emit: 2.4 });
    for (let i = -1; i <= 1; i++) box(plain, C.darkSteel, [0.035, 0.16, 0.01], [x + s * 0.04, 2.72, z + i * 0.1]);
  }

  // Ceiling runs: pipes in both upper corners, the big ones flanged every 2.1 m, and a cable tray on the right.
  const runZ = -HL / 2 + 0.05;
  const runL = HL - 0.1;
  const runs: ReadonlyArray<readonly [number, number, number, number]> = [
    [XL + 0.2, 3.42, 0.085, C.pipe],
    [XL + 0.44, 3.56, 0.055, C.brass],
    [XL + 0.13, 3.16, 0.04, C.darkSteel],
    [XR - 0.22, 3.4, 0.11, C.lagged],
    [XR - 0.48, 3.6, 0.05, C.pipe],
  ];
  for (const [x, y, r, colour] of runs) {
    rod(plain, colour, r, runL, 'z', [x, y, runZ], { radial: 12 });
    if (r < 0.08) continue;
    for (let z = -1.05; z > -HL; z -= 2.1) rod(plain, C.steel, r + 0.03, 0.07, 'z', [x, y, z], { radial: 12 });
  }
  box(plain, C.darkSteel, [0.38, 0.03, runL], [XR - 0.82, 3.56, runZ]);
  for (const dx of [-0.19, 0.19]) box(plain, C.steel, [0.02, 0.08, runL], [XR - 0.82 + dx, 3.6, runZ]);
  for (let i = 0; i < 3; i++) rod(plain, C.skirting, 0.022, runL, 'z', [XR - 0.92 + i * 0.09, 3.6, runZ], { radial: 6 });
  for (let z = -2.1; z > -HL; z -= 2.1) {
    for (const x of [XL + 0.32, XR - 0.4, XR - 0.82]) box(plain, C.darkSteel, [0.04, 0.26, 0.04], [x, HH - 0.13, z]);
  }

  // The big drain line: along the left wall, an elbow, then down to a valve and the floor.
  const px = XL + 0.36;
  rod(plain, C.pipe, 0.15, 5.1, 'z', [px, 2.95, -5.85], { radial: 14 });
  const elbow = new THREE.TorusGeometry(0.32, 0.15, 10, 12, Math.PI / 2);
  plain.add(elbow, C.pipe, { at: place([px, 2.63, -8.4], { rot: [0, Math.PI / 2, 0] }) });
  rod(plain, C.pipe, 0.15, 2.3, 'y', [px, 1.48, -8.72], { radial: 14 });
  for (const z of [-3.5, -4.9, -6.4, -7.9]) rod(plain, C.steel, 0.185, 0.08, 'z', [px, 2.95, z], { radial: 14 });
  for (const y of [2.2, 0.75]) rod(plain, C.steel, 0.185, 0.08, 'y', [px, y, -8.72], { radial: 14 });
  box(plain, C.darkSteel, [0.48, 0.3, 0.46], [px, 0.15, -8.72]);
  for (const z of [-4.2, -7.0]) box(plain, C.darkSteel, [0.3, 0.06, 0.08], [XL + 0.15, 2.95, z]);
  // Its yellow handwheel.
  const wheel = new THREE.TorusGeometry(0.15, 0.022, 6, 18);
  plain.add(wheel, C.yellow, { at: place([px + 0.24, 1.45, -8.72], { rot: [0, Math.PI / 2, 0] }) });
  for (let i = 0; i < 3; i++) box(plain, C.yellow, [0.02, 0.29, 0.025], [px + 0.24, 1.45, -8.72], { rot: [(i * Math.PI) / 3, 0, 0] });
  rod(plain, C.steel, 0.03, 0.24, 'x', [px + 0.12, 1.45, -8.72]);

  // Conduits and their boxes.
  const conduits = [[XL + 0.05, -4.3], [XL + 0.05, -9.7], [XL + 0.05, -16.2], [XR - 0.05, -7.6], [XR - 0.05, -16.6], [XR - 0.05, -18.6]] as const;
  for (const [x, z] of conduits) {
    rod(plain, C.steel, 0.024, 3.2, 'y', [x, 1.8, z], { radial: 6 });
    box(plain, C.darkSteel, [0.08, 0.22, 0.16], [x, 1.55, z]);
  }
  // Electrical cabinet (left), a distribution panel and an alarm point (right).
  box(plain, C.cabinet, [0.17, 0.74, 0.56], [XL + 0.085, 1.55, -12.6]);
  box(plain, C.darkSteel, [0.01, 0.66, 0.01], [XL + 0.175, 1.55, -12.6]);
  box(plain, C.plate, [0.01, 0.08, 0.16], [XL + 0.175, 1.78, -12.45]);
  rod(plain, C.steel, 0.03, 1.5, 'y', [XL + 0.08, 2.67, -12.6], { radial: 6 });
  box(plain, C.cabinet, [0.2, 0.9, 0.62], [XR - 0.1, 1.4, -8.2]);
  box(plain, C.darkSteel, [0.012, 0.8, 0.012], [XR - 0.205, 1.4, -8.2]);
  box(plain, C.plate, [0.01, 0.1, 0.22], [XR - 0.205, 1.72, -8.05]);
  box(plain, C.alarm, [0.06, 0.16, 0.14], [XR - 0.03, 1.5, -9.55]);
  box(plain, C.plate, [0.01, 0.06, 0.08], [XR - 0.065, 1.5, -9.55]);
}

/** Side doors in their frames: kick plates, wired-glass lights, handles and a room plate above. */
function buildDoors(plain: Baker): void {
  for (const z of DOOR_Z) {
    for (const [x, s] of [[XL, 1], [XR, -1]] as const) {
      for (const dz of [-0.72, 0.72]) box(plain, C.frame, [0.1, 2.45, 0.1], [x + s * 0.05, 1.225, z + dz]);
      box(plain, C.frame, [0.1, 0.12, 1.54], [x + s * 0.05, 2.43, z]);
      box(plain, C.door, [0.03, 2.3, 1.34], [x + s * 0.02, 1.15, z]);
      box(plain, C.kick, [0.035, 0.3, 1.3], [x + s * 0.025, 0.16, z]);
      box(plain, C.glass, [0.036, 0.42, 0.3], [x + s * 0.025, 1.6, z - 0.3]);
      box(plain, C.steel, [0.06, 0.035, 0.16], [x + s * 0.06, 1.05, z + 0.48]);
      box(plain, C.plate, [0.02, 0.13, 0.5], [x + s * 0.02, 2.66, z]);
    }
  }
}

/** The yellow guard round the open length of the trench, and the floor's walkway marks. */
function buildFloorMarks(plain: Baker): void {
  const gx = 41.12;
  for (const z of [-10.6, -11.9, -13.2]) rod(plain, C.yellow, 0.025, 1.08, 'y', [gx, 0.54, z], { radial: 8 });
  for (const y of [0.55, 1.06]) rod(plain, C.yellow, 0.022, 2.6, 'z', [gx, y, -11.9], { radial: 8 });
  for (const z of [-10.6, -13.2]) rod(plain, C.yellow, 0.022, XR - gx, 'x', [(gx + XR) / 2, 1.06, z], { radial: 8 });
  box(plain, C.yellow, [0.02, 0.1, 2.6], [gx - 0.03, 0.05, -11.9]);
  box(plain, 0x050708, [0.6, 0.004, 2.6], [41.55, 0.009, -11.9]);

  for (let z = -1.2; z > -HL + 0.6; z -= 1.8) box(plain, C.dash, [0.09, 0.008, 0.9], [39.15, 0.004, z]);
  box(plain, C.yellow, [0.07, 0.008, HL - 0.2], [XL + 0.3, 0.004, -HL / 2]);
}

/** Steel service trolley on the left: two shelves, casters, a crate below and a towel left on top. */
function buildTrolley(plain: Baker): void {
  const T = place([38.55, 0, -10.2], { rot: [0, 0.06, 0] });
  const put = (rot?: V3): Put => ({ parent: T, rot });
  for (const x of [-0.27, 0.27]) {
    for (const z of [-0.46, 0.46]) {
      rod(plain, C.trolley, 0.014, 0.86, 'y', [x, 0.53, z], { parent: T, radial: 6 });
      box(plain, C.darkSteel, [0.03, 0.06, 0.04], [x, 0.075, z], put());
      rod(plain, C.tyre, 0.045, 0.03, 'x', [x, 0.045, z + 0.02], { parent: T, rot: [0, 0, Math.PI / 2], radial: 10 });
    }
  }
  box(plain, C.trolley, [0.6, 0.022, 0.98], [0, 0.95, 0], put());
  for (const x of [-0.29, 0.29]) box(plain, C.trolley, [0.02, 0.04, 0.98], [x, 0.98, 0], put());
  for (const z of [-0.48, 0.48]) box(plain, C.trolley, [0.6, 0.04, 0.02], [0, 0.98, z], put());
  box(plain, C.trolley, [0.58, 0.02, 0.96], [0, 0.3, 0], put());
  for (const x of [-0.22, 0.22]) rod(plain, C.trolley, 0.012, 0.2, 'y', [x, 1.06, 0.5], { parent: T, radial: 6 });
  rod(plain, C.trolley, 0.013, 0.46, 'x', [0, 1.16, 0.5], { parent: T, rot: [0, 0, Math.PI / 2], radial: 6 });
  // Crate on the bottom shelf.
  box(plain, C.crate, [0.48, 0.2, 0.56], [0, 0.415, -0.05], put());
  for (const y of [0.37, 0.45]) box(plain, 0x5a4e34, [0.49, 0.015, 0.57], [0, y, -0.05], put());
  // A towel half off the top, a steel tray and a bottle.
  box(plain, C.cloth, [0.34, 0.05, 0.42], [0.04, 0.985, -0.18], put([0, 0.2, 0]));
  box(plain, C.cloth, [0.03, 0.3, 0.32], [0.31, 0.84, -0.2], put([0, 0.15, 0.12]));
  box(plain, C.cloth, [0.2, 0.04, 0.18], [0.0, 1.03, -0.24], put([0.2, 0.5, 0.1]));
  box(plain, 0x9aa2a4, [0.3, 0.025, 0.22], [-0.1, 0.973, 0.26], put());
  rod(plain, 0x6f8b86, 0.035, 0.2, 'y', [-0.16, 1.06, -0.34], { parent: T, radial: 8 });
}

/** Haze between the frames, cones under the lamps, halos and spill on the concrete. */
function buildAtmosphere(glow: Baker): void {
  // Haze thickening toward the far end.
  const hazeCards = [[-7, 0.012], [-10.5, 0.016], [-14, 0.024], [-17.5, 0.036], [-19.4, 0.062], [-21.4, 0.13]] as const;
  for (const [z, k] of hazeCards) card(glow, C.haze, IW * 1.25, HH * 1.3, k, [CX, HH * 0.52, z]);
  card(glow, C.haze, 2.6, 2.4, 0.115, [CX, 1.9, -21.6]);
  for (const z of LAMP_Z) {
    if (z > -8) continue;
    const far = smooth(-z, 8, 20);
    cone(glow, C.haze, 0.035 + 0.025 * far, [CX, LAMP_Y - 0.03, z]);
    card(glow, C.lamp, 1.9, 0.6, 0.28, [CX, LAMP_Y - 0.05, z + 0.12]);
  }
  for (const [x, z] of SCONCES) {
    const s = x < CX ? 1 : -1;
    card(glow, C.warm, 0.7, 0.55, 0.18, [x + s * 0.1, 2.72, z], [0, (s * Math.PI) / 2, 0]);
  }
  card(glow, C.exit, 0.9, 0.4, 0.18, [CX, EXIT_Y, BULKHEAD_Z + 0.32]);

  // The fixed lens sees each reflected lamp where its mirror image meets the floor.
  const floorFlat: V3 = [-Math.PI / 2, 0, 0];
  const mirror = (x: number, y: number, z: number): [number, number] => {
    const t = CAM.y / (CAM.y + y);
    return [CAM.x + (x - CAM.x) * t, CAM.z + (z - CAM.z) * t];
  };
  for (const z of LAMP_Z) {
    const [rx, rz] = mirror(CX, LAMP_Y, z);
    if (rz > -4.6) continue;
    card(glow, C.reflect, 0.55, 2.4, 0.3, [rx, 0.012, rz], floorFlat);
  }
  for (const [x, z] of SCONCES) {
    const [rx, rz] = mirror(x, 2.72, z);
    if (rz > -4.6) continue;
    card(glow, C.warm, 0.3, 1.8, 0.14, [rx, 0.012, rz], floorFlat);
  }
  const [ex, ez] = mirror(CX, EXIT_Y, BULKHEAD_Z);
  card(glow, C.exit, 0.3, 1.2, 0.12, [ex, 0.012, ez], floorFlat);
  // The far glare, mirrored down the middle of the walk.
  const [gx, gNear] = mirror(CX, HH - 0.7, -21.8);
  const gFar = mirror(CX, 0.3, -21.8)[1];
  const gLen = gNear - gFar;
  card(glow, C.reflect, 2.4, gLen, 0.12, [gx, 0.012, (gNear + gFar) / 2], floorFlat);
  card(glow, C.reflect, 0.8, gLen * 0.9, 0.14, [gx, 0.013, (gNear + gFar) / 2], floorFlat);
}

export function buildStairwellApproach() {
  const root = new THREE.Group();
  const wallTex = makeWallTexture();
  const floorTex = makeFloorTexture();
  const grateTex = makeGrateTexture();
  const glowTex = makeGlowTexture();
  const textures = [wallTex, floorTex, grateTex, glowTex];
  const unlit = (map: THREE.Texture | null): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false });
  const wallMat = unlit(wallTex);
  const floorMat = unlit(floorTex);
  const grateMat = unlit(grateTex);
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

  const walls = new Baker(shadeHall);
  const floor = new Baker(shadeFloor);
  const grate = new Baker(shadeHall);
  const plain = new Baker(shadeHall);
  const glow = new Baker(shadeGlow);
  buildShell(walls, floor, grate, plain);
  buildFrames(plain);
  buildServices(plain);
  buildDoors(plain);
  buildFloorMarks(plain);
  buildTrolley(plain);
  buildAtmosphere(glow);

  const haze = glow.mesh(glowMat);
  haze.renderOrder = 1;
  const meshes = [walls.mesh(wallMat), floor.mesh(floorMat), grate.mesh(grateMat), plain.mesh(plainMat), haze];
  root.add(...meshes);

  const materials = [wallMat, floorMat, grateMat, plainMat, glowMat];
  let disposed = false;
  return {
    root,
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
