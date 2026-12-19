import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { at, cylinderBetween } from './geom.ts';
import type { PieceBuilder } from './types.ts';

/**
 * Shared parts for the Upper Deck's industrial rooms (`upperLaundry.ts`, `upperOperations.ts`, `upperIndustry.ts`,
 * openspec ep04-upper-deck-art D4-D5): canvas textures, material shorthands, the modelled coverall and the caged
 * bulkhead lamp. Every builder works in a local frame handed in as a matrix, so a piece can place many of them and
 * the loader still merges them per material.
 */

export const D2R = Math.PI / 180;

/** Shared travel for the wall breakers. A restore sets the initial detent
 * directly. A live throw can reverse mid-stroke without moving the use box. */
export function breakerHandle(b: PieceBuilder, handle: THREE.Object3D, throwAngle: number) {
  let armed = false;
  let start = 0;
  let target = 0;
  let elapsed = 0;
  const duration = 0.17;
  b.on('level:reset', () => { armed = false; });
  b.tick((_t, dt) => {
    armed = true;
    if (elapsed >= duration) return;
    elapsed += dt;
    handle.rotation.x = THREE.MathUtils.lerp(start, target, THREE.MathUtils.smoothstep(elapsed, 0, duration));
  });
  return (on: boolean) => {
    const angle = on ? throwAngle : -throwAngle;
    if (armed && angle === target) return;
    start = handle.rotation.x;
    target = angle;
    elapsed = armed ? 0 : duration;
    if (!armed) handle.rotation.x = angle;
  };
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, fallback: [number, number, number] = [16, 26, 36]): THREE.Texture {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }
  }
  const fb = new THREE.DataTexture(new Uint8Array([fallback[0], fallback[1], fallback[2], 255]), 1, 1);
  fb.colorSpace = THREE.SRGBColorSpace;
  fb.needsUpdate = true;
  return fb;
}

export function std(color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

/** An emissive material that reads as a lit lamp or indicator. */
export function glow(color: number, intensity: number, base = color): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

/** Deterministic 0..1 sequence for canvas speckle, so a texture draws the same every load. */
export function lcg(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function mul(a: THREE.Matrix4, b: THREE.Matrix4): THREE.Matrix4 {
  return new THREE.Matrix4().multiplyMatrices(a, b);
}

/** World-space AABB of a local box under a matrix, as a collider on the builder. */
export function solidUnder(b: PieceBuilder, m: THREE.Matrix4, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, surface?: 'metal' | 'rubber' | 'concrete'): void {
  const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)).applyMatrix4(m);
  b.solid(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z, surface);
}

// ---------------------------------------------------------------------------------------------------------------
// Coveralls (ep04-upper-deck-art D4): a lofted body with sloped shoulders, a gathered waist and drape folds, swept
// sleeves and legs with hollow cuffs and hems, a rolled collar, stitched seams, pockets, a name patch and faded tape,
// all laid on the cloth's own surface so they follow its folds. A gap under the hem.
// ---------------------------------------------------------------------------------------------------------------

export interface ClothMats {
  /** Navy drill washes (at least three: other pieces pick cloth[0..2]). */
  cloth: THREE.MeshStandardMaterial[];
  band: THREE.MeshStandardMaterial;
  /** Tape that has been through the wash a hundred times. */
  bandWorn: THREE.MeshStandardMaterial;
  inner: THREE.MeshStandardMaterial;
  zip: THREE.MeshStandardMaterial;
  patch: THREE.MeshStandardMaterial;
  hanger: THREE.MeshStandardMaterial;
  /** Stitch lines and seam shadows. */
  seam: THREE.MeshStandardMaterial;
}

/** Where a coverall's meshes go: a piece, or a group a piece moves on its own (`PieceBuilder` fits). */
export interface ClothSink {
  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix?: THREE.Matrix4): unknown;
}

/** Metres of cloth per texture tile. */
const CLOTH_TILE = 0.62;

/**
 * Drill weave with wash wear: a twill, speckle, chalky salt streaks run down from the shoulders, darker damp blooms.
 * Light grey so each wash's colour tints it. Tiles both ways.
 */
function drawCloth(ctx: CanvasRenderingContext2D): void {
  const S = 256;
  const r = lcg(0x5eed41);
  ctx.fillStyle = '#c3c9d4';
  ctx.fillRect(0, 0, S, S);
  const tiled = (fn: (ox: number, oy: number) => void): void => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) fn(ox, oy);
  };
  // Broad mottling: the wash never takes evenly.
  for (let i = 0; i < 26; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 20 + r() * 60;
    const light = r() < 0.5;
    tiled((ox, oy) => {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      g.addColorStop(0, light ? 'rgba(235,240,248,0.22)' : 'rgba(70,78,96,0.28)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    });
  }
  // Twill: fine diagonal ribs.
  ctx.lineWidth = 1;
  for (let i = -S; i < S * 2; i += 3) {
    ctx.strokeStyle = i % 2 ? 'rgba(60,66,82,0.22)' : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - S, S);
    ctx.stroke();
  }
  // Slub speckle.
  for (let i = 0; i < 3200; i++) {
    const v = (120 + r() * 120) | 0;
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 14},0.35)`;
    ctx.fillRect((r() * S) | 0, (r() * S) | 0, 1 + ((r() * 2) | 0), 1);
  }
  // Chalky salt runs, the painting's pale wear down the fronts.
  for (let i = 0; i < 16; i++) {
    const x = r() * S;
    const y = r() * S;
    const len = 30 + r() * 90;
    const w = 2 + r() * 7;
    tiled((ox, oy) => {
      const g = ctx.createLinearGradient(x + ox, y + oy, x + ox, y + oy + len);
      g.addColorStop(0, 'rgba(232,236,240,0)');
      g.addColorStop(0.3, `rgba(232,236,240,${0.25 + r() * 0.25})`);
      g.addColorStop(1, 'rgba(232,236,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy + len / 2, w, len / 2, (r() - 0.5) * 0.2, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  // Scuffs: small pale flecks in clusters.
  for (let i = 0; i < 90; i++) {
    const x = r() * S;
    const y = r() * S;
    ctx.fillStyle = `rgba(225,230,236,${0.15 + r() * 0.3})`;
    ctx.fillRect(x, y, 1 + r() * 4, 1 + r() * 2);
  }
}

/** The name patch: a pale tape with a stitched border and a stencilled name worn past reading. */
function drawPatch(ctx: CanvasRenderingContext2D): void {
  const r = lcg(0x9a7c4);
  ctx.fillStyle = '#b9bdb8';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = 'rgba(40,46,60,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(5, 5, 118, 54);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(30,36,52,0.7)';
  let x = 16;
  while (x < 108) {
    const w = 5 + r() * 9;
    ctx.fillRect(x, 24 + r() * 3, w, 14 + r() * 3);
    x += w + 2 + r() * 3;
  }
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = `rgba(${r() < 0.5 ? '240,242,240' : '80,86,96'},${0.2 + r() * 0.3})`;
    ctx.fillRect(r() * 128, r() * 64, 1 + r() * 3, 1 + r() * 2);
  }
}

let clothCache: ClothMats | null = null;

/**
 * Navy drill in four washes over one weave, faded retroreflective tape in two states, the dark inside of a sleeve.
 * Cloth is two-sided: sleeves and legs are open tubes. One shared set, so every rail in a room draws in a few calls.
 */
export function clothMaterials(): ClothMats {
  if (clothCache) return clothCache;
  const weave = canvasTexture(256, 256, drawCloth, [190, 196, 208]);
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const patchTex = canvasTexture(128, 64, drawPatch, [180, 184, 180]);
  const fabric = (color: number, roughness: number): THREE.MeshStandardMaterial =>
    std(color, roughness, 0, { side: THREE.DoubleSide, map: weave, bumpMap: weave, bumpScale: 0.6 });
  clothCache = {
    cloth: [fabric(0x2a3653, 0.93), fabric(0x313d5a, 0.95), fabric(0x222c44, 0.92), fabric(0x3a4763, 0.96)],
    band: std(0x9ba19e, 0.5, 0.15, { map: weave, emissive: 0x262b2e, emissiveIntensity: 0.18, side: THREE.DoubleSide }),
    bandWorn: std(0x737a7a, 0.62, 0.08, { map: weave, emissive: 0x15181a, emissiveIntensity: 0.12, side: THREE.DoubleSide }),
    inner: std(0x05070a, 1, 0, { side: THREE.DoubleSide }),
    zip: std(0x8c8a80, 0.38, 0.85),
    patch: std(0xd8dcd6, 0.85, 0, { map: patchTex, side: THREE.DoubleSide }),
    hanger: std(0x9aa1a5, 0.32, 0.9),
    seam: std(0x0e1320, 0.96, 0, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  };
  return clothCache;
}

export interface CoverallOpts {
  /** Full detail: folds, patch, pockets, more segments. The far rows use the plain build. */
  near: boolean;
  /** Crotch-to-hem length (m); the whole coverall is about this plus 0.75 m. */
  leg: number;
  /** Fold phase, so neighbours never crease alike. */
  phase: number;
  /** Draw the wire hanger. */
  hanger?: boolean;
}

/** Shoulder-to-hook drop (m): the shoulder line sits this far below the top of the hook. */
export const COVERALL_HOOK = 0.13;

/** Signed power, for the rounded-box sections of the body. */
function spow(v: number, e: number): number {
  return Math.sign(v) * Math.abs(v) ** e;
}

/**
 * A grid surface from f(u, v), u and v in 0..1: `cols` x `rows` quads, `closed` around u (seam normals averaged).
 * UVs are metres of cloth along each row and column over `CLOTH_TILE`, shifted by `uvOff` so neighbours' wear never
 * lines up; `uvOff` null maps the patch 0..1 instead (the name tape).
 */
function surface(f: (u: number, v: number, out: THREE.Vector3) => void, cols: number, rows: number, closed: boolean, uvOff: readonly [number, number] | null): THREE.BufferGeometry {
  const nu = cols + 1;
  const nv = rows + 1;
  const pos = new Float32Array(nu * nv * 3);
  const uv = new Float32Array(nu * nv * 2);
  const p = new THREE.Vector3();
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      f(i / cols, j / rows, p);
      const k = (j * nu + i) * 3;
      pos[k] = p.x;
      pos[k + 1] = p.y;
      pos[k + 2] = p.z;
    }
  }
  const dist = (a: number, b: number): number => Math.hypot(pos[a * 3]! - pos[b * 3]!, pos[a * 3 + 1]! - pos[b * 3 + 1]!, pos[a * 3 + 2]! - pos[b * 3 + 2]!);
  if (uvOff) {
    for (let j = 0; j < nv; j++) {
      let acc = 0;
      for (let i = 0; i < nu; i++) {
        const k = j * nu + i;
        if (i) acc += dist(k - 1, k);
        uv[k * 2] = acc / CLOTH_TILE + uvOff[0];
      }
    }
    for (let i = 0; i < nu; i++) {
      let acc = 0;
      for (let j = 0; j < nv; j++) {
        const k = j * nu + i;
        if (j) acc += dist(k - nu, k);
        uv[k * 2 + 1] = uvOff[1] - acc / CLOTH_TILE;
      }
    }
  } else {
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const k = j * nu + i;
      uv[k * 2] = i / cols;
      uv[k * 2 + 1] = 1 - j / rows;
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * nu + i;
      const c = a + nu;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (closed) {
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let j = 0; j < nv; j++) {
      const a = j * nu;
      const b = a + cols;
      v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Body length, neck to crotch (m). */
const TORSO_H = 0.64;
/** Body section down from the neck: [depth below the neck line, half-width, half-depth]. Flat, as an empty garment hangs. */
const TORSO: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.068, 0.044], [0.016, 0.15, 0.056], [0.042, 0.212, 0.066], [0.085, 0.232, 0.074], [0.2, 0.234, 0.08],
  [0.33, 0.222, 0.076], [0.41, 0.2, 0.066], [0.45, 0.198, 0.066], [0.49, 0.212, 0.072], [0.56, 0.228, 0.08], [0.64, 0.226, 0.08],
];
/** Where the shoulder seam meets the sleeve, half-width (m). */
const SHOULDER_X = 0.232;

function torsoSize(h: number): readonly [number, number] {
  for (let i = 1; i < TORSO.length; i++) {
    const [h1, a1, c1] = TORSO[i]!;
    if (h <= h1 || i === TORSO.length - 1) {
      const [h0, a0, c0] = TORSO[i - 1]!;
      const t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
      const s = t * t * (3 - 2 * t);
      return [a0 + (a1 - a0) * s, c0 + (c1 - c0) * s];
    }
  }
  return [TORSO[0]![1], TORSO[0]![2]];
}

/** One garment's own hang: fold strength and phase, how far the empty front bellies, a lean, its UV shift. */
interface Hang {
  y0: number;
  amp: number;
  ph: number;
  belly: number;
  skew: number;
  uv: readonly [number, number];
}

/**
 * A point on the body `h` below the neck at angle `th` (0 the right side seam, pi/2 the front), `puff` proud of the
 * cloth so tape, seams and pockets sit on its folds.
 */
function torsoPoint(h: number, th: number, puff: number, g: Hang, out: THREE.Vector3): THREE.Vector3 {
  const [a0, c0] = torsoSize(h);
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  let x = (a0 + puff) * spow(cs, 0.72);
  let z = (c0 + puff) * spow(sn, 0.72);
  // Elastic gathered at the waist: fine pleats all round.
  const waist = Math.exp(-((h - 0.43) ** 2) / 0.0011);
  const pleat = 0.0045 * waist * Math.sin(th * 34);
  x += cs * pleat;
  z += sn * pleat;
  // Drape: long vertical creases on the front and back, deeper toward the seat; flat over the waistband.
  const t = h / TORSO_H;
  const face = Math.abs(sn);
  const fold = g.amp * face * (0.65 * Math.sin(x * 24 + g.ph) + 0.35 * Math.sin(x * 51 + g.ph * 2.3 + h * 5)) * (0.3 + t) * (1 - waist);
  z += Math.sign(sn) * fold;
  // An empty front bellies forward under its own weight; the back hangs flatter.
  z += g.belly * Math.sin(Math.PI * t) * face * (sn > 0 ? 1 : 0.35);
  x += g.skew * t;
  // The hanger lifts the neck: shoulders slope away from it, fading out down the chest.
  const w = h < 0.085 ? 1 : Math.max(0, 1 - (h - 0.085) / 0.13);
  const drop = 0.07 * Math.min(1, Math.abs(x) / SHOULDER_X) ** 1.5 * w;
  return out.set(x, g.y0 - h - drop, z);
}

/** A sleeve or a leg: a centre line, the section's two radii along it, and its folds. */
interface Limb {
  curve: THREE.CatmullRomCurve3;
  /** Outward direction the section's angle 0 faces (the outseam, the outer arm). */
  side: THREE.Vector3;
  rx(s: number): number;
  rz(s: number): number;
  fold(s: number, th: number): number;
}

const LP = new THREE.Vector3();
const LT = new THREE.Vector3();
const LN = new THREE.Vector3();
const LB = new THREE.Vector3();

/** The limb's frame at `s` into LP (centre), LT (along), LN (outward), LB (across). */
function limbFrame(l: Limb, s: number): void {
  l.curve.getPointAt(s, LP);
  l.curve.getTangentAt(s, LT);
  LN.copy(l.side).addScaledVector(LT, -l.side.dot(LT)).normalize();
  LB.crossVectors(LT, LN);
}

function limbPoint(l: Limb, s: number, th: number, puff: number, out: THREE.Vector3): THREE.Vector3 {
  limbFrame(l, s);
  const k = 1 + l.fold(s, th);
  return out.copy(LP).addScaledVector(LN, (l.rx(s) * k + puff) * Math.cos(th)).addScaledVector(LB, (l.rz(s) * k + puff) * Math.sin(th));
}

/** The dark inside of an open end, set `s` into the limb. */
function limbHollow(l: Limb, s: number, segs: number): { geo: THREE.BufferGeometry; m: THREE.Matrix4 } {
  limbFrame(l, s);
  const k = 1 + l.fold(s, 0);
  const geo = new THREE.CircleGeometry(1, segs).scale(l.rx(s) * k * 0.92, l.rz(s) * k * 0.92, 1);
  return { geo, m: new THREE.Matrix4().makeBasis(LN.clone(), LB.clone(), LT.clone()).setPosition(LP) };
}

/**
 * One coverall on its hanger. Local frame: the top of the hook at the origin, the garment hanging down -y, shoulders
 * along x, the front facing +z. The hem sits `leg` + 0.73 m below the hook, as it always has, so rails keep their
 * gap at shoe height.
 */
export function addCoverall(b: ClothSink, m: ClothMats, place: THREE.Matrix4, o: CoverallOpts, rng: Rng): void {
  const cloth = m.cloth[rng.int(0, m.cloth.length - 1)]!;
  const tape = rng.chance(0.35) ? m.bandWorn : m.band;
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, local?: THREE.Matrix4): void => {
    b.add(g, mat, local ? mul(place, local) : place.clone());
  };
  const near = o.near;
  const ph = o.phase;
  const y0 = -COVERALL_HOOK;
  const g: Hang = {
    y0,
    amp: rng.range(0.006, 0.014),
    ph,
    belly: rng.range(0.004, 0.016),
    skew: rng.range(-0.012, 0.012),
    uv: [rng.range(0, 1), rng.range(0, 1)],
  };
  const TAU = Math.PI * 2;
  const FRONT = Math.PI / 2;

  if (o.hanger !== false) {
    put(new THREE.TorusGeometry(0.028, 0.0035, 4, near ? 10 : 6, Math.PI * 1.35), m.hanger, at(0.004, -0.028, 0, 0, 0, -0.5));
    put(cylinderBetween(new THREE.Vector3(0, -0.055, 0), new THREE.Vector3(-0.2, y0 + 0.02, 0), 0.004, 4), m.hanger);
    put(cylinderBetween(new THREE.Vector3(0, -0.055, 0), new THREE.Vector3(0.2, y0 + 0.02, 0), 0.004, 4), m.hanger);
    if (near) put(cylinderBetween(new THREE.Vector3(-0.2, y0 + 0.02, 0), new THREE.Vector3(0.2, y0 + 0.02, 0), 0.0035, 4), m.hanger);
  }

  // Body: rows closer together at the shoulders, where the slope turns.
  const tCols = near ? 18 : 10;
  const tRows = near ? 12 : 6;
  put(surface((u, v, out) => torsoPoint(TORSO_H * v ** 1.45, u * TAU, 0, g, out), tCols, tRows, true, g.uv), cloth);
  /** A patch of the body's surface: `h` down from the neck, `th` round from the right side seam. */
  const onBody = (mat: THREE.Material, h0: number, h1: number, th0: number, th1: number, puff: number, cols: number, rows: number, closed = false, unit = false): void => {
    put(surface((u, v, out) => torsoPoint(h0 + (h1 - h0) * v, th0 + (th1 - th0) * u, puff, g, out), cols, rows, closed, unit ? null : g.uv), mat);
  };
  // The neck and the seat, dark inside.
  put(new THREE.CircleGeometry(1, 12).scale(0.064, 0.04, 1), m.inner, at(0, y0 - 0.01, 0, -Math.PI / 2, 0, 0));
  const [ca, cc] = torsoSize(TORSO_H - 0.03);
  put(new THREE.CircleGeometry(1, 12).scale(ca * 0.96, cc * 0.9, 1), m.inner, at(g.skew, y0 - TORSO_H + 0.03, g.belly * 0.2, -Math.PI / 2, 0, 0));

  // Collar: a stand at the neck rolling over onto the shoulders, round the back to two points either side of the zip.
  const collarSpan = TAU - 0.62;
  const cp = new THREE.Vector3();
  put(surface((u, v, out) => {
    const th = FRONT + 0.31 + u * collarSpan;
    const tip = Math.max(0, 1 - Math.min(u, 1 - u) / 0.16);
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    const nx = 0.07 * spow(cs, 0.72);
    const nz = 0.046 * spow(sn, 0.72);
    if (v < 0.5) {
      // Neck seam up to the roll.
      const k = v * 2;
      return out.set(nx + cs * 0.011 * k, y0 - 0.012 + (0.034 - tip * 0.012) * k, nz + sn * 0.011 * k);
    }
    // Roll down to the edge, lying just proud of the shoulder.
    const k = (v - 0.5) * 2;
    const ox = nx + cs * (0.011 + (0.046 + tip * 0.03) * k);
    const oz = nz + sn * (0.011 + (0.044 + tip * 0.036) * k);
    torsoPoint(0.012 + (0.05 + tip * 0.06) * k, th, 0.008, g, cp);
    const yEdge = cp.y + 0.008;
    const yRoll = y0 + 0.022 - tip * 0.012;
    return out.set(ox, yRoll + (yEdge - yRoll) * k * k * (3 - 2 * k) + 0.004 * Math.sin(u * 40 + ph) * k, oz + tip * 0.012 * k);
  }, near ? 20 : 8, near ? 4 : 2, false, g.uv), cloth);

  // Zip, the fly flap over it, the puller.
  onBody(m.zip, 0.03, 0.6, FRONT - 0.018, FRONT + 0.018, 0.0025, 1, near ? 10 : 4);
  const pull = torsoPoint(0.075, FRONT, 0.01, g, new THREE.Vector3());
  put(new THREE.BoxGeometry(0.012, 0.03, 0.004), m.zip, at(pull.x, pull.y - 0.012, pull.z));
  // Chest tape, all round.
  onBody(tape, 0.262, 0.298, 0, TAU, 0.003, tCols, 1, true);
  if (near) {
    onBody(cloth, 0.02, 0.6, FRONT + 0.018, FRONT + 0.1, 0.005, 2, 10);
    onBody(m.seam, 0.02, 0.6, FRONT + 0.092, FRONT + 0.104, 0.0056, 1, 10);
    // Side seams, the shoulder yoke front and back, the waistband's two stitch lines.
    for (const th of [0, Math.PI]) onBody(m.seam, 0.09, TORSO_H, th - 0.028, th + 0.028, 0.0018, 1, 8);
    onBody(m.seam, 0.118, 0.126, 0.2, Math.PI - 0.2, 0.0018, 8, 1);
    onBody(m.seam, 0.118, 0.126, Math.PI + 0.2, TAU - 0.2, 0.0018, 8, 1);
    for (const h of [0.394, 0.466]) onBody(m.seam, h, h + 0.006, 0, TAU, 0.0035, tCols, 1, true);
    // Name tape over the left breast, a flapped pocket over the right, with its stitch line.
    onBody(m.patch, 0.135, 0.185, 0.78 * Math.PI, 0.6 * Math.PI, 0.0045, 3, 1, false, true);
    onBody(cloth, 0.128, 0.255, 0.21 * Math.PI, 0.4 * Math.PI, 0.003, 3, 3);
    onBody(cloth, 0.124, 0.162, 0.205 * Math.PI, 0.405 * Math.PI, 0.008, 3, 1);
    onBody(m.seam, 0.162, 0.167, 0.205 * Math.PI, 0.405 * Math.PI, 0.0082, 3, 1);
  }

  // Sleeves: from the shoulder seam, hanging by the body, a little forward or back; folds gather at the elbow and the
  // cuff, which is a band proud of the sleeve round a dark open end.
  for (const s of [-1, 1]) {
    const fwd = rng.range(-0.03, 0.1);
    const out = rng.range(0, 0.035);
    const sph = ph + s * 1.7;
    const shoulderY = y0 - 0.07 - 0.085;
    const sleeve: Limb = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.205, shoulderY - 0.02, 0),
        new THREE.Vector3(s * 0.248, shoulderY - 0.1, 0.004),
        new THREE.Vector3(s * (0.275 + out * 0.5), shoulderY - 0.3, 0.015 + fwd * 0.5),
        new THREE.Vector3(s * (0.27 + out), shoulderY - 0.6, 0.02 + fwd),
      ]),
      side: new THREE.Vector3(s, 0, 0),
      rx: (t) => 0.06 - 0.012 * t,
      rz: (t) => 0.085 - 0.03 * t,
      fold: (t, th) => {
        const crease = g.amp * 5 * Math.sin(t * 15 + sph) * (0.5 + 0.5 * Math.sin(th * 2 + sph)) * (0.3 + t);
        const elbow = 0.05 * Math.exp(-((t - 0.55) ** 2) / 0.004) * Math.sin(th * 3 + sph);
        const cuff = t > 0.9 ? (t > 0.985 ? 0.02 : 0.08) : 0;
        return crease + elbow + cuff;
      },
    };
    const onSleeve = (mat: THREE.Material, s0: number, s1: number, th0: number, th1: number, puff: number, cols: number, rows: number, closed = false): void => {
      put(surface((u, v, o2) => limbPoint(sleeve, s0 + (s1 - s0) * v, th0 + (th1 - th0) * u, puff, o2), cols, rows, closed, g.uv), mat);
    };
    onSleeve(cloth, 0, 1, 0, TAU, 0, near ? 10 : 6, near ? 12 : 4, true);
    const hollow = limbHollow(sleeve, 0.975, near ? 10 : 6);
    put(hollow.geo, m.inner, hollow.m);
    onSleeve(tape, 0.37, 0.43, 0, TAU, 0.003, near ? 10 : 6, 1, true);
    if (near) {
      onSleeve(m.seam, 0.05, 0.062, 0, TAU, 0.002, 10, 1, true);
      onSleeve(m.seam, 0.895, 0.905, 0, TAU, 0.0035, 10, 1, true);
      onSleeve(m.seam, 0.06, 0.9, Math.PI - 0.05, Math.PI + 0.05, 0.0018, 1, 8);
    }
  }

  // Legs: from inside the seat to the hem, flattened as empty cloth hangs, creased at the knee and bunched above a
  // turned hem; the outseam on the outside, tape at the shin, a cargo pocket on each thigh.
  const legTop = y0 - TORSO_H + 0.08;
  const L = o.leg + 0.04;
  for (const s of [-1, 1]) {
    const splay = rng.range(-0.01, 0.025);
    const zEnd = rng.range(-0.02, 0.03);
    const lph = ph * 1.3 + s * 2;
    const leg: Limb = {
      curve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.108, legTop, 0),
        new THREE.Vector3(s * 0.112, legTop - L * 0.45, 0.006),
        new THREE.Vector3(s * (0.11 + splay * 0.6), legTop - L * 0.85, zEnd * 0.6 + 0.008),
        new THREE.Vector3(s * (0.11 + splay), legTop - L, zEnd),
      ]),
      side: new THREE.Vector3(s, 0, 0),
      // Narrower where the leg tucks up inside the seat, so the two never fight.
      rx: (t) => 0.112 - 0.024 * t - 0.012 * Math.max(0, 1 - t / 0.1),
      rz: (t) => 0.078 - 0.016 * t - 0.014 * Math.max(0, 1 - t / 0.1),
      fold: (t, th) => {
        const crease = g.amp * 4 * Math.sin(t * L * 19 + lph) * (0.5 + 0.5 * Math.sin(th * 2 + lph * 0.7)) * (0.3 + t);
        const knee = 0.045 * Math.exp(-((t - 0.5) ** 2) / 0.005) * Math.sin(th * 3 + lph);
        const bunch = t > 0.72 ? 0.05 * (t - 0.72) * 3.5 * Math.sin(t * L * 48 + th * 2 + lph) : 0;
        const hem = t > 0.95 ? (t > 0.988 ? 0.015 : 0.055) : 0;
        return crease + knee + bunch + hem;
      },
    };
    const onLeg = (mat: THREE.Material, s0: number, s1: number, th0: number, th1: number, puff: number, cols: number, rows: number, closed = false): void => {
      put(surface((u, v, o2) => limbPoint(leg, s0 + (s1 - s0) * v, th0 + (th1 - th0) * u, puff, o2), cols, rows, closed, g.uv), mat);
    };
    onLeg(cloth, 0, 1, 0, TAU, 0, near ? 12 : 7, near ? 14 : 5, true);
    const hollow = limbHollow(leg, 0.98, near ? 12 : 6);
    put(hollow.geo, m.inner, hollow.m);
    onLeg(tape, 0.79, 0.85, 0, TAU, 0.003, near ? 12 : 7, 1, true);
    if (near) {
      onLeg(m.seam, 0.06, 0.94, -0.03, 0.03, 0.0018, 1, 10);
      onLeg(m.seam, 0.94, 0.948, 0, TAU, 0.004, 12, 1, true);
      // The leg's front is +pi/2 round its section on the right leg, -pi/2 on the left.
      const front = s > 0 ? FRONT : -FRONT;
      onLeg(m.seam, 0.5, 0.507, front - 1.0, front + 1.0, 0.002, 6, 1);
      onLeg(cloth, 0.2, 0.4, -0.5, 0.5, 0.006, 3, 3);
      onLeg(cloth, 0.195, 0.245, -0.52, 0.52, 0.011, 3, 1);
      onLeg(m.seam, 0.245, 0.25, -0.52, 0.52, 0.0112, 3, 1);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Caged bulkhead lamp: wall-mounted, back on z = 0, out along +z.
// ---------------------------------------------------------------------------------------------------------------

export interface CageLamp {
  bulb: THREE.MeshStandardMaterial;
  /** Piece-space centre of the bulb. */
  pos: THREE.Vector3;
}

export function addCageLamp(b: PieceBuilder, place: THREE.Matrix4, color: number, intensity: number): CageLamp {
  const steel = std(0x2b3134, 0.55, 0.7);
  const bulb = glow(color, intensity, 0xdfe8ff);
  b.add(new THREE.BoxGeometry(0.16, 0.22, 0.035), steel, mul(place, at(0, 0, 0.018)));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), steel, mul(place, at(0, 0, 0.08, Math.PI / 2, 0, 0)));
  b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14), steel, mul(place, at(0, 0, 0.14, Math.PI / 2, 0, 0)));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.15, 14), bulb);
  glass.applyMatrix4(mul(place, at(0, 0, 0.23, Math.PI / 2, 0, 0)));
  glass.userData['noShadow'] = true;
  b.dynamic(glass);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    b.add(new THREE.BoxGeometry(0.008, 0.008, 0.18), steel, mul(place, at(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.24)));
  }
  for (const z of [0.18, 0.31]) b.add(new THREE.TorusGeometry(0.076, 0.005, 4, 16), steel, mul(place, at(0, 0, z)));
  b.add(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 6), steel, mul(place, at(0, 0.41, 0.02)));
  return { bulb, pos: new THREE.Vector3(0, 0, 0.23).applyMatrix4(place) };
}
