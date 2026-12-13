import * as THREE from 'three';
import { flashingState } from '../../render/flashing.ts';
import { canvasTex, hash, makeLabelTexture } from './conservatory.ts';
import { at, boxUv, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import {
  BASIN,
  BEAM_UNDER,
  BREAKER_SHIELD,
  COLLAR,
  CREATURE_RAMP,
  DESCENT,
  ESCAPE,
  ESCAPE_HOUSE,
  FILTER_BAND,
  FILTER_TUNNEL,
  FLIGHTS,
  flightPoint,
  FOREST_Y,
  GALLERY_ARC,
  GALLERY_ROOF,
  GALLERY_WALL,
  GATES,
  GLASS_IN,
  GRATE_RISE,
  LOWER_SOLIDS,
  LOWER_Y,
  LOWER_ZONES,
  NURSERY_BLOCKS,
  NURSERY_GRATE,
  PUMP_FOOT,
  PUMPS,
  RAIL_STOP,
  type Flight,
  type Rect,
  ringPoint,
  SHUTTER,
  SHUTTER_WINDOW,
  SLAB_UNDER,
  TRENCH_WATER_Y,
  UPPER_DOOR,
  VESSEL,
  VESTIBULE_ARC,
  WALKWAY_PLANTERS,
  WORK_LAMP,
} from './rootworksLayout.ts';
import { advanceJolt, joltSwing, newJolt, PieceBuilder, type PieceDef, type SolidRef, type SurfaceMaterial, type Vec3 } from './types.ts';

/**
 * The Rootworks (openspec ep03-rootworks-to-relay D1, D3, D4): two pieces placed at the dome's origin, as the dome is.
 *
 * - `rootworks_upper` (in C01_conservatory): Giles's service gallery and the north vestibule walled off the walkway, the
 *   shutter and its window at the top of the east ramp, the upper door, the walkway planters, the nursery's racks,
 *   partition and beds, the root collar, the rails and gates round the three holes, and the escape stairs' house.
 * - `rootworks_lower` (in R01_rootworks): the deck below the soil: floors, walls, ceiling, beams and pipes; the stairs and
 *   the Stalker's ramp; the root basin with its trench and grate; the pumps; the filter band with its crouch tunnel,
 *   swinging work lamp and service gate; and the oxygen room's dressing round the vessel and breaker (those two are
 *   `conservatoryMachines.ts` pieces). Its light slots are listed in R01's room file.
 *
 * Events (all optional `instant`): `rootworks:gate` { id, open }, `conservatory:shutter` { closed },
 * `conservatory:shutter_impact`, `rootworks:knock`, `rootworks:pumps` { running }, `rootworks:latch` { live },
 * `rootworks:lamp` { swing }, `rootworks:grow` { on }. `level:reset` puts everything back: gates and shutter shut,
 * pumps running, latch dead, lamp still, grow bars on.
 */

type GateId = keyof typeof GATES;

// ------------------------------------------------------------------ textures

/** Cream-painted steel plate with a teal band, rivet seams, a dark dado and rust runs. One tile is 3 m square. */
function makeHullTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#c8c1aa';
    ctx.fillRect(0, 0, 512, 512);
    // Dado (lowest 0.75 m) and the teal band (1.15-1.45 m): canvas y runs down from the top (3 m).
    const yOf = (m: number): number => 512 - (m / 3) * 512;
    ctx.fillStyle = '#5c5a50';
    ctx.fillRect(0, yOf(0.75), 512, 512 - yOf(0.75));
    ctx.fillStyle = '#2b6b6e';
    ctx.fillRect(0, yOf(1.45), 512, yOf(1.15) - yOf(1.45));
    ctx.fillStyle = '#e6e0cc';
    ctx.fillRect(0, yOf(1.47), 512, 3);
    // Plate seams and rivets.
    for (let x = 0; x < 512; x += 128) {
      ctx.fillStyle = 'rgba(40,36,30,0.55)';
      ctx.fillRect(x, 0, 3, 512);
      for (let y = 8; y < 512; y += 22) {
        ctx.fillStyle = 'rgba(70,62,50,0.7)';
        ctx.beginPath();
        ctx.arc(x + 9, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(40,36,30,0.5)';
    ctx.fillRect(0, yOf(2.2), 512, 3);
    // Rust runs from the seams and grime toward the floor.
    for (let i = 0; i < 90; i++) {
      const x = hash(i + 17) * 512;
      const y0 = hash(i + 61) * 400;
      const len = 40 + hash(i + 113) * 220;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
      g.addColorStop(0, `rgba(120,62,24,${0.25 + 0.35 * hash(i + 7)})`);
      g.addColorStop(1, 'rgba(120,62,24,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y0, 1.5 + hash(i + 29) * 4, len);
    }
    const grime = ctx.createLinearGradient(0, 380, 0, 512);
    grime.addColorStop(0, 'rgba(30,26,20,0)');
    grime.addColorStop(1, 'rgba(30,26,20,0.55)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, 380, 512, 132);
  }, [200, 193, 170]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Wet diamond plate over poured concrete: dark, with standing puddles. One tile is 2 m. */
function makeDeckTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#34363a';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 16) {
      for (let x = (y / 16) % 2 ? 8 : 0; x < 512; x += 16) {
        ctx.fillStyle = 'rgba(150,150,145,0.18)';
        ctx.fillRect(x + 3, y + 6, 9, 3);
      }
    }
    for (let i = 0; i < 40; i++) {
      const x = hash(i + 301) * 512;
      const y = hash(i + 401) * 512;
      const r = 20 + hash(i + 501) * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(12,16,18,0.5)');
      g.addColorStop(1, 'rgba(12,16,18,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.fillStyle = 'rgba(20,20,20,0.6)';
    ctx.fillRect(0, 0, 512, 3);
    ctx.fillRect(0, 0, 3, 512);
  }, [52, 54, 58]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** Bar grating. One tile is 1 m. */
function makeGrateTexture(): THREE.Texture {
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#0d1012';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 14) {
      ctx.fillStyle = '#4a4f4c';
      ctx.fillRect(i, 0, 5, 256);
    }
    for (let j = 0; j < 256; j += 42) {
      ctx.fillStyle = '#3a3f3c';
      ctx.fillRect(0, j, 256, 4);
    }
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = 'rgba(140,90,40,0.2)';
      ctx.fillRect(hash(i + 3) * 256, hash(i + 9) * 256, 6, 2);
    }
  }, [50, 54, 52]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Corrugated roller shutter: horizontal slats, worn paint and rust. */
function makeShutterTexture(): THREE.Texture {
  const tex = canvasTex(256, 512, (ctx) => {
    for (let y = 0; y < 512; y += 20) {
      const g = ctx.createLinearGradient(0, y, 0, y + 20);
      g.addColorStop(0, '#6d6a60');
      g.addColorStop(0.45, '#a39d8b');
      g.addColorStop(1, '#3f3c35');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, 20);
    }
    for (let i = 0; i < 70; i++) {
      const x = hash(i + 801) * 256;
      const y0 = hash(i + 901) * 512;
      ctx.fillStyle = `rgba(110,58,22,${0.2 + 0.3 * hash(i + 1001)})`;
      ctx.fillRect(x, y0, 2 + hash(i + 77) * 6, 30 + hash(i + 55) * 120);
    }
  }, [140, 136, 120]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Rain on glass: droplets and runs, as an alpha-ish overlay painted light on dark. */
function makeWetGlassTexture(): THREE.Texture {
  return canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = 'rgba(20,30,32,0.25)';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 260; i++) {
      const x = hash(i + 1201) * 256;
      const y = hash(i + 1301) * 256;
      const r = 0.8 + hash(i + 1401) * 2.6;
      ctx.fillStyle = 'rgba(220,235,240,0.55)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 30; i++) {
      const x = hash(i + 1501) * 256;
      const y = hash(i + 1601) * 200;
      ctx.fillStyle = 'rgba(210,228,235,0.3)';
      ctx.fillRect(x, y, 1.4, 30 + hash(i + 1701) * 80);
    }
  }, [30, 40, 42]);
}

/** Wet root bark: long fibres in browns. */
function makeRootTexture(): THREE.Texture {
  const tex = canvasTex(128, 256, (ctx) => {
    ctx.fillStyle = '#4b2f1b';
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 120; i++) {
      const x = hash(i + 2001) * 128;
      ctx.fillStyle = hash(i + 2101) < 0.5 ? 'rgba(120,80,44,0.5)' : 'rgba(24,14,8,0.5)';
      ctx.fillRect(x, 0, 1 + hash(i + 2201) * 3, 256);
    }
  }, [75, 47, 27]);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ------------------------------------------------------------------ shared materials

interface Kit {
  hull: THREE.MeshStandardMaterial;
  deck: THREE.MeshStandardMaterial;
  grate: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  yellow: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  teal: THREE.MeshStandardMaterial;
  navy: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
}

function kit(): Kit {
  const deckMap = makeDeckTexture();
  return {
    hull: new THREE.MeshStandardMaterial({ name: 'rw_hull', map: makeHullTexture(), roughness: 0.55, metalness: 0.35 }),
    deck: new THREE.MeshStandardMaterial({ name: 'rw_deck', map: deckMap, bumpMap: deckMap, bumpScale: 0.02, roughness: 0.3, metalness: 0.35 }),
    grate: new THREE.MeshStandardMaterial({ name: 'rw_grate', map: makeGrateTexture(), roughness: 0.45, metalness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ name: 'rw_steel', color: 0x8d9089, roughness: 0.45, metalness: 0.65 }),
    dark: new THREE.MeshStandardMaterial({ name: 'rw_dark', color: 0x1f2427, roughness: 0.55, metalness: 0.6 }),
    rust: new THREE.MeshStandardMaterial({ name: 'rw_rust', color: 0x5d4632, roughness: 0.75, metalness: 0.5 }),
    yellow: new THREE.MeshStandardMaterial({ name: 'rw_yellow', color: 0xd6a829, roughness: 0.45, metalness: 0.3 }),
    cream: new THREE.MeshStandardMaterial({ name: 'rw_cream', color: 0xcdc6ad, roughness: 0.5, metalness: 0.35 }),
    teal: new THREE.MeshStandardMaterial({ name: 'rw_teal', color: 0x2f6b66, roughness: 0.45, metalness: 0.4 }),
    navy: new THREE.MeshStandardMaterial({ name: 'rw_navy', color: 0x1b2a41, roughness: 0.32, metalness: 0.45 }),
    concrete: new THREE.MeshStandardMaterial({ name: 'rw_concrete', color: 0x6f6c64, roughness: 0.82, metalness: 0.05 }),
    soil: new THREE.MeshStandardMaterial({ name: 'rw_soil', color: 0x2e2116, roughness: 0.95, metalness: 0 }),
    leaf: new THREE.MeshStandardMaterial({ name: 'rw_leaf', color: 0x4f7d2e, roughness: 0.7, metalness: 0, side: THREE.DoubleSide }),
    leafDark: new THREE.MeshStandardMaterial({ name: 'rw_leaf_dark', color: 0x2f5a26, roughness: 0.75, metalness: 0, side: THREE.DoubleSide }),
    brass: new THREE.MeshStandardMaterial({ name: 'rw_brass', color: 0xb08a3e, roughness: 0.35, metalness: 0.85 }),
  };
}

const lamp = (name: string, color: number, on = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name, color: 0x111111, emissive: color, emissiveIntensity: on, roughness: 0.3 });

/** A wall's or a box's UVs in metres (tile 3 m), so the hull's band sits at the same height on every wall standing on `y0`. */
function hullBox(w: number, h: number, d: number): THREE.BoxGeometry {
  return boxUv(w, h, d, 3);
}

/** A horizontal plane with UVs in metres. */
function flat(w: number, d: number, tile: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
  return g;
}

/** A box between two corners, with metre UVs, centred for `at`. */
function slab(mb: MergeBuilder, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile = 3): void {
  mb.add(boxUv(x1 - x0, y1 - y0, z1 - z0, tile), mat, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
}

/** Rects of `r` not covered by any of `holes`. */
export function subtractRects(r: Rect, holes: readonly Rect[]): Rect[] {
  let out: Rect[] = [r];
  for (const h of holes) {
    const next: Rect[] = [];
    for (const a of out) {
      if (h.maxX <= a.minX || h.minX >= a.maxX || h.maxZ <= a.minZ || h.minZ >= a.maxZ) {
        next.push(a);
        continue;
      }
      if (h.minZ > a.minZ) next.push({ ...a, maxZ: h.minZ });
      if (h.maxZ < a.maxZ) next.push({ ...a, minZ: h.maxZ });
      const z0 = Math.max(a.minZ, h.minZ);
      const z1 = Math.min(a.maxZ, h.maxZ);
      if (h.minX > a.minX) next.push({ minX: a.minX, maxX: h.minX, minZ: z0, maxZ: z1 });
      if (h.maxX < a.maxX) next.push({ minX: h.maxX, maxX: a.maxX, minZ: z0, maxZ: z1 });
    }
    out = next;
  }
  return out.filter((a) => a.maxX - a.minX > 0.01 && a.maxZ - a.minZ > 0.01);
}

/** Straight pieces along an arc of radius r from deg0 to deg1 (degrees, as the ring), each about `step` long. */
function arcPieces(deg0: number, deg1: number, r: number, step: number): Array<{ a: [number, number]; b: [number, number]; mid: number }> {
  const n = Math.max(1, Math.ceil((((deg1 - deg0) * Math.PI) / 180) * r / step));
  const out: Array<{ a: [number, number]; b: [number, number]; mid: number }> = [];
  for (let i = 0; i < n; i++) {
    const d0 = deg0 + ((deg1 - deg0) * i) / n;
    const d1 = deg0 + ((deg1 - deg0) * (i + 1)) / n;
    out.push({ a: ringPoint(d0, r), b: ringPoint(d1, r), mid: (d0 + d1) / 2 });
  }
  return out;
}

/** The axis-aligned box round a thick segment a-b (xz), for a collider. */
function segmentBox(a: [number, number], b: [number, number], half: number): Rect {
  return { minX: Math.min(a[0], b[0]) - half, maxX: Math.max(a[0], b[0]) + half, minZ: Math.min(a[1], b[1]) - half, maxZ: Math.max(a[1], b[1]) + half };
}

/** A visual box along segment a-b (xz) at y0..y1, `t` thick. */
function wallAlong(mb: MergeBuilder, mat: THREE.Material, a: [number, number], b: [number, number], y0: number, y1: number, t: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2;
  mb.add(hullBox(len + 0.02, y1 - y0, t), mat, at((a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2, 0, yaw));
}

/** A tubular rail run: posts every ~1.4 m, a top and a mid rail, a toe board. */
function railRun(mb: MergeBuilder, k: Kit, a: THREE.Vector3, b: THREE.Vector3, height = 1.05): void {
  const len = a.distanceTo(b);
  const posts = Math.max(1, Math.round(len / 1.4));
  for (let i = 0; i <= posts; i++) {
    const p = a.clone().lerp(b, i / posts);
    mb.add(cylinderBetween(p, p.clone().add(new THREE.Vector3(0, height, 0)), 0.03, 8), k.yellow);
  }
  const up = new THREE.Vector3(0, height, 0);
  mb.add(cylinderBetween(a.clone().add(up), b.clone().add(up), 0.032, 10), k.yellow);
  const mid = new THREE.Vector3(0, height * 0.5, 0);
  mb.add(cylinderBetween(a.clone().add(mid), b.clone().add(mid), 0.022, 8), k.yellow);
}

/** A caged bulkhead lamp facing `yaw` (0 faces -Z): base plate, glass bulb (emissive) and four cage bars. */
function cageLamp(mb: MergeBuilder, k: Kit, glass: THREE.Material, x: number, y: number, z: number, yaw: number, hanging = false): void {
  const m = at(x, y, z, 0, yaw);
  if (hanging) {
    mb.add(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 14), k.dark, m.clone().multiply(at(0, 0.18, 0)));
    mb.add(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 14), glass, m.clone());
    for (let i = 0; i < 4; i++) mb.add(new THREE.BoxGeometry(0.014, 0.26, 0.014), k.brass, m.clone().multiply(at(Math.sin((i * Math.PI) / 2) * 0.09, 0, Math.cos((i * Math.PI) / 2) * 0.09)));
    mb.add(new THREE.TorusGeometry(0.09, 0.012, 5, 16), k.brass, m.clone().multiply(at(0, -0.1, 0, Math.PI / 2)));
    return;
  }
  mb.add(rounded(0.22, 0.3, 0.06, 0.02), k.dark, m.clone().multiply(at(0, 0, 0.03)));
  mb.add(new THREE.CylinderGeometry(0.075, 0.075, 0.22, 14), glass, m.clone().multiply(at(0, 0, -0.12)));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    mb.add(new THREE.BoxGeometry(0.014, 0.25, 0.014), k.brass, m.clone().multiply(at(Math.sin(a) * 0.09, 0, -0.12 + Math.cos(a) * 0.09)));
  }
  mb.add(new THREE.TorusGeometry(0.09, 0.012, 5, 16), k.brass, m.clone().multiply(at(0, -0.12, -0.12, Math.PI / 2)));
}

/** A sliding grille gate's leaf (local x across, local y up), built at the origin: frame, bars and a hazard rail. */
function grilleLeaf(k: Kit, width: number, height: number, name: string): THREE.Group {
  const mb = new MergeBuilder();
  for (const x of [-width / 2 + 0.03, width / 2 - 0.03]) mb.add(new THREE.BoxGeometry(0.06, height, 0.06), k.dark, at(x, height / 2, 0));
  for (const y of [0.06, height - 0.04, height * 0.5]) mb.add(new THREE.BoxGeometry(width, 0.06, 0.06), k.dark, at(0, y, 0));
  for (let x = -width / 2 + 0.15; x < width / 2 - 0.1; x += 0.13) mb.add(new THREE.CylinderGeometry(0.012, 0.012, height - 0.1, 6), k.steel, at(x, height / 2, 0));
  mb.add(new THREE.BoxGeometry(width, 0.09, 0.07), k.yellow, at(0, height * 0.5 + 0.08, 0));
  const g = mb.build(name);
  g.name = name;
  return g;
}

/** A gate that slides its leaf out of the way and turns its collider off when opened. */
interface GateCtl {
  set(open: boolean, instant: boolean): void;
  tick(dt: number): void;
}

function gateControl(leaf: THREE.Object3D, slide: THREE.Vector3, solid: SolidRef): GateCtl {
  const home = leaf.position.clone();
  let open = 0;
  let target = 0;
  const place = (): void => void leaf.position.copy(home).addScaledVector(slide, open);
  return {
    set(o, instant) {
      target = o ? 1 : 0;
      solid.setEnabled(!o);
      if (instant) {
        open = target;
        place();
      }
    },
    tick(dt) {
      if (open === target) return;
      open = target > open ? Math.min(target, open + dt / 1.1) : Math.max(target, open - dt / 0.9);
      place();
    },
  };
}

const flag = (payload: unknown, key: string): boolean | undefined => {
  const v = (payload as Record<string, unknown> | undefined)?.[key];
  return typeof v === 'boolean' ? v : undefined;
};
const isInstant = (payload: unknown): boolean => flag(payload, 'instant') === true;

// ------------------------------------------------------------------ the three flights

/** A flight's treads as colliders: each step from just past its head to its own nosing, solid down to the foot level. */
export function flightCollision(f: Flight): Array<{ min: Vec3; max: Vec3; surface: SurfaceMaterial }> {
  const out: Array<{ min: Vec3; max: Vec3; surface: SurfaceMaterial }> = [];
  const tread = f.run / f.steps;
  const rise = (f.topY - LOWER_Y) / f.steps;
  const [dx, dz] = f.dir;
  for (let i = 0; i < f.steps; i++) {
    const u0 = tread * i;
    const u1 = tread * (i + 1);
    const top = f.topY - rise * (i + 1);
    const ax = f.top[0] + dx * u0 - dz * (-f.width / 2);
    const az = f.top[1] + dz * u0 + dx * (-f.width / 2);
    const bx = f.top[0] + dx * u1 - dz * (f.width / 2);
    const bz = f.top[1] + dz * u1 + dx * (f.width / 2);
    out.push({ min: [Math.min(ax, bx), top - 0.25, Math.min(az, bz)], max: [Math.max(ax, bx), top, Math.max(az, bz)], surface: f.id === 'ramp' ? 'concrete' : 'grate' });
  }
  return out;
}

function buildFlight(mb: MergeBuilder, k: Kit, f: Flight, railsBelowSlab: boolean): void {
  const tread = f.run / f.steps;
  const rise = (f.topY - LOWER_Y) / f.steps;
  const [dx, dz] = f.dir;
  const yaw = Math.atan2(dx, dz);
  const treadMat = f.id === 'ramp' ? k.concrete : k.grate;
  for (let i = 0; i < f.steps; i++) {
    const u = tread * (i + 0.5);
    const top = f.topY - rise * (i + 1);
    const cx = f.top[0] + dx * u;
    const cz = f.top[1] + dz * u;
    mb.add(boxUv(f.width, 0.05, tread + 0.02, 1), treadMat, at(cx, top - 0.025, cz, 0, yaw));
    // Yellow nosing on the stairs; a riser plate on the ramp.
    if (f.id !== 'ramp') mb.add(new THREE.BoxGeometry(f.width, 0.035, 0.05), k.yellow, at(cx - dx * (tread / 2 - 0.025), top - 0.02, cz - dz * (tread / 2 - 0.025), 0, yaw));
    else mb.add(new THREE.BoxGeometry(f.width, rise, 0.04), k.concrete, at(cx - dx * (tread / 2), top - rise / 2, cz - dz * (tread / 2), 0, yaw));
  }
  // Stringers and handrails on both sides.
  for (const s of [-1, 1]) {
    const v = s * (f.width / 2 + 0.04);
    const head = flightPoint(f, 0, v);
    const foot = flightPoint(f, f.run, v);
    const a = new THREE.Vector3(head[0], f.topY - 0.12, head[2]);
    const b = new THREE.Vector3(foot[0], LOWER_Y + 0.05, foot[2]);
    mb.add(cylinderBetween(a, b, 0.07, 6), k.dark);
    if (f.id !== 'ramp' || railsBelowSlab) {
      const n = Math.max(3, Math.round(f.run / 1.3));
      for (let i = 0; i <= n; i++) {
        const p = a.clone().lerp(b, i / n);
        p.y += 0.1;
        mb.add(cylinderBetween(p, p.clone().add(new THREE.Vector3(0, 0.95, 0)), 0.026, 8), k.yellow);
      }
      mb.add(cylinderBetween(a.clone().add(new THREE.Vector3(0, 1.05, 0)), b.clone().add(new THREE.Vector3(0, 1.05, 0)), 0.03, 10), k.yellow);
      mb.add(cylinderBetween(a.clone().add(new THREE.Vector3(0, 0.58, 0)), b.clone().add(new THREE.Vector3(0, 0.58, 0)), 0.022, 8), k.yellow);
    }
  }
}

// ------------------------------------------------------------------ upper piece

const UPPER_DOOR_SEG = (() => {
  const a = ringPoint(UPPER_DOOR.angle, UPPER_DOOR.rIn);
  const b = ringPoint(UPPER_DOOR.angle, UPPER_DOOR.rOut);
  return { a, b };
})();

/** Upper colliders, pure (piece space), for tests: tag, box, surface, and which gate (if any) owns it. */
export function rootworksUpperCollision(): Array<{ tag: string; min: Vec3; max: Vec3; surface: SurfaceMaterial; gate?: GateId | 'shutter'; acoustic?: 'glass' }> {
  const out: Array<{ tag: string; min: Vec3; max: Vec3; surface: SurfaceMaterial; gate?: GateId | 'shutter'; acoustic?: 'glass' }> = [];
  const r = (GALLERY_WALL.rIn + GALLERY_WALL.rOut) / 2;
  const half = (GALLERY_WALL.rOut - GALLERY_WALL.rIn) / 2;
  // The partition round the gallery and vestibule: open at the shutter (a gate of its own) and at the escape stairs' mouth.
  for (const p of arcPieces(GALLERY_ARC.from, VESTIBULE_ARC.to, r, 0.45)) {
    const box = segmentBox(p.a, p.b, half);
    const midZ = (box.minZ + box.maxZ) / 2;
    const midX = (box.minX + box.maxX) / 2;
    if (midX > 20 && midZ > SHUTTER.minZ - 0.05 && midZ < SHUTTER.maxZ + 0.05) continue;
    if (midZ < -20 && midX > ESCAPE_HOUSE.minX - 0.05 && midX < ESCAPE_HOUSE.maxX + 0.05) continue;
    const glass = midX > 20 && midZ > SHUTTER_WINDOW.minZ && midZ < SHUTTER_WINDOW.maxZ;
    out.push({ tag: `rootworks:partition${glass ? '_window' : ''}`, min: [box.minX, 0, box.minZ], max: [box.maxX, GALLERY_WALL.height, box.maxZ], surface: 'metal', ...(glass ? { acoustic: 'glass' as const } : {}) });
  }
  // The gallery's south end and the vestibule's west end: radial walls across the walkway.
  for (const deg of [GALLERY_ARC.from, VESTIBULE_ARC.to]) {
    for (const p of [{ r0: GALLERY_WALL.rIn, r1: GLASS_IN + 0.05 }]) {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const a = ringPoint(deg, p.r0 + ((p.r1 - p.r0) * i) / n);
        const b = ringPoint(deg, p.r0 + ((p.r1 - p.r0) * (i + 1)) / n);
        const box = segmentBox(a, b, 0.13);
        out.push({ tag: `rootworks:end_${deg}`, min: [box.minX, 0, box.minZ], max: [box.maxX, GALLERY_ROOF, box.maxZ], surface: 'metal' });
      }
    }
  }
  // The upper door's wall: either side of its span, and over it; its leaf is a gate the player alone is stopped by.
  {
    const spans: Array<[number, number, number, number]> = [
      [GALLERY_WALL.rIn, UPPER_DOOR.rIn, 0, GALLERY_ROOF],
      [UPPER_DOOR.rOut, GLASS_IN + 0.05, 0, GALLERY_ROOF],
      [UPPER_DOOR.rIn, UPPER_DOOR.rOut, UPPER_DOOR.height, GALLERY_ROOF],
    ];
    for (const [r0, r1, y0, y1] of spans) {
      const n = Math.max(1, Math.ceil((r1 - r0) / 0.5));
      for (let i = 0; i < n; i++) {
        const box = segmentBox(ringPoint(UPPER_DOOR.angle, r0 + ((r1 - r0) * i) / n), ringPoint(UPPER_DOOR.angle, r0 + ((r1 - r0) * (i + 1)) / n), 0.13);
        out.push({ tag: 'rootworks:upper_door_wall', min: [box.minX, y0, box.minZ], max: [box.maxX, y1, box.maxZ], surface: 'metal' });
      }
    }
    const n = 4;
    const [a, b] = [UPPER_DOOR_SEG.a, UPPER_DOOR_SEG.b];
    for (let i = 0; i < n; i++) {
      const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as [number, number];
      const q = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n] as [number, number];
      const box = segmentBox(p, q, 0.08);
      out.push({ tag: 'rootworks:upper_door_leaf', min: [box.minX, 0, box.minZ], max: [box.maxX, UPPER_DOOR.height, box.maxZ], surface: 'metal', gate: 'upper' });
    }
  }
  // The shutter, closed.
  out.push({ tag: 'rootworks:shutter', min: [SHUTTER.x - 0.12, 0, SHUTTER.minZ], max: [SHUTTER.x + 0.12, SHUTTER.height, SHUTTER.maxZ], surface: 'metal', gate: 'shutter' });
  // Planters across the open walkway.
  for (const deg of WALKWAY_PLANTERS) {
    for (const p of arcPieces(deg - 1.4, deg + 1.4, 27.6, 0.5)) {
      const box = segmentBox(p.a, p.b, 0.05);
      const [ix, iz] = ringPoint(p.mid, GALLERY_WALL.rIn);
      const [ox, oz] = ringPoint(p.mid, GLASS_IN);
      out.push({ tag: `rootworks:planter_${deg}`, min: [Math.min(box.minX, ix, ox), 0, Math.min(box.minZ, iz, oz)], max: [Math.max(box.maxX, ix, ox), RAIL_STOP, Math.max(box.maxZ, iz, oz)], surface: 'soil' });
    }
  }
  // Nursery.
  for (const n of NURSERY_BLOCKS) out.push({ tag: `rootworks:nursery_${n.id}`, min: [n.minX, FOREST_Y, n.minZ], max: [n.maxX, FOREST_Y + n.height, n.maxZ], surface: n.kind === 'planter' ? 'soil' : 'metal' });
  out.push({ tag: 'rootworks:nursery_grate', min: [NURSERY_GRATE.minX, FOREST_Y - 0.06, NURSERY_GRATE.minZ], max: [NURSERY_GRATE.maxX, FOREST_Y + 0.015, NURSERY_GRATE.maxZ], surface: 'grate' });
  // The root collar (an octagon of boxes).
  for (const [w, d] of [[COLLAR.r * 2, COLLAR.r * 0.83], [COLLAR.r * 0.83, COLLAR.r * 2], [COLLAR.r * 1.5, COLLAR.r * 1.5]] as const) {
    out.push({ tag: 'rootworks:collar', min: [COLLAR.x - w / 2, FOREST_Y, COLLAR.z - d / 2], max: [COLLAR.x + w / 2, FOREST_Y + COLLAR.height, COLLAR.z + d / 2], surface: 'metal' });
  }
  // Rails round the two open holes (the escape stairs have a house), open where the flight's head is.
  for (const f of [DESCENT, CREATURE_RAMP]) {
    const h = f.hole;
    out.push({ tag: `rootworks:rail_${f.id}_n`, min: [h.minX, FOREST_Y, h.minZ - 0.15], max: [h.maxX + 0.15, FOREST_Y + RAIL_STOP, h.minZ], surface: 'metal' });
    out.push({ tag: `rootworks:rail_${f.id}_s`, min: [h.minX, FOREST_Y, h.maxZ], max: [h.maxX + 0.15, FOREST_Y + RAIL_STOP, h.maxZ + 0.15], surface: 'metal' });
    out.push({ tag: `rootworks:rail_${f.id}_e`, min: [h.maxX, FOREST_Y, h.minZ - 0.15], max: [h.maxX + 0.15, FOREST_Y + RAIL_STOP, h.maxZ + 0.15], surface: 'metal' });
  }
  // The escape stairs' house: side walls through the soil, its sealed south face and its roof.
  const e = ESCAPE_HOUSE;
  out.push({ tag: 'rootworks:escape_house_w', min: [e.minX, LOWER_Y, e.minZ], max: [e.minX + 0.3, e.roof, e.maxZ], surface: 'metal' });
  out.push({ tag: 'rootworks:escape_house_e', min: [e.maxX - 0.3, LOWER_Y, e.minZ], max: [e.maxX, e.roof, e.maxZ], surface: 'metal' });
  out.push({ tag: 'rootworks:escape_house_s', min: [e.minX, SLAB_UNDER, e.maxZ - 0.2], max: [e.maxX, e.roof, e.maxZ], surface: 'metal' });
  out.push({ tag: 'rootworks:escape_house_roof', min: [e.minX, e.roof, e.minZ], max: [e.maxX, e.roof + 0.15, e.maxZ], surface: 'metal' });
  // Gates at the heads of the descent and the Stalker's ramp.
  out.push({ tag: 'rootworks:gate_descent', min: [...GATES.descent.min], max: [...GATES.descent.max], surface: 'metal', gate: 'descent' });
  out.push({ tag: 'rootworks:gate_ramp', min: [...GATES.ramp.min], max: [...GATES.ramp.max], surface: 'metal', gate: 'ramp' });
  return out;
}

/** Gates whose leaf stops only the player, so the navmesh (built once, at load) passes them: the Stalker's ramp, and the upper door Giles comes through. */
export const PLAYER_ONLY_GATES: ReadonlySet<string> = new Set(['ramp', 'upper']);

const rootworksUpperPiece: PieceDef = {
  id: 'rootworks_upper',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const k = kit();
    const mb = new MergeBuilder();
    const glassMat = new THREE.MeshStandardMaterial({ name: 'rw_window', map: makeWetGlassTexture(), color: 0xaebfc2, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const tube = lamp('rw_gallery_tube', 0xd8ecff, 2.2);
    const growBar = lamp('rw_grow_bar', 0xff9ad0, 1.6);
    const redLamp = lamp('rw_shutter_red', 0xff2a14, 3);
    const cloche = new THREE.MeshStandardMaterial({ name: 'rw_cloche', color: 0xd8eef0, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });

    const rMid = (GALLERY_WALL.rIn + GALLERY_WALL.rOut) / 2;
    // 1. The partition: hull panels with posts, the window's frame, a cap rail.
    // Fine pieces along the arc: full panels, a sill and a header at the window, a header over the shutter, none at the
    // escape stairs' mouth; a rusted post every third piece.
    arcPieces(GALLERY_ARC.from, VESTIBULE_ARC.to, rMid, 0.4).forEach((p, i) => {
      const mx = (p.a[0] + p.b[0]) / 2;
      const mz = (p.a[1] + p.b[1]) / 2;
      const east = mx > 20;
      if (mz < -20 && mx > ESCAPE_HOUSE.minX - 0.05 && mx < ESCAPE_HOUSE.maxX + 0.05) return;
      if (east && mz > SHUTTER.minZ - 0.05 && mz < SHUTTER.maxZ + 0.05) {
        wallAlong(mb, k.cream, p.a, p.b, SHUTTER.height, GALLERY_WALL.height, 0.22);
        return;
      }
      if (east && mz > SHUTTER_WINDOW.minZ && mz < SHUTTER_WINDOW.maxZ) {
        wallAlong(mb, k.hull, p.a, p.b, 0, SHUTTER_WINDOW.sill, 0.22);
        wallAlong(mb, k.cream, p.a, p.b, SHUTTER_WINDOW.head, GALLERY_WALL.height, 0.22);
        return;
      }
      wallAlong(mb, k.hull, p.a, p.b, 0, GALLERY_WALL.height, 0.22);
      if (i % 3 === 0) mb.add(rounded(0.14, GALLERY_WALL.height, 0.32, 0.02), k.rust, at(p.a[0], GALLERY_WALL.height / 2, p.a[1], 0, (p.mid * Math.PI) / 180));
    });
    // A capping rail along the partition's top.
    for (const p of arcPieces(GALLERY_ARC.from, VESTIBULE_ARC.to, rMid, 1.5)) {
      const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
      mb.add(new THREE.BoxGeometry(len + 0.04, 0.1, 0.32), k.dark, at((p.a[0] + p.b[0]) / 2, GALLERY_WALL.height - 0.05, (p.a[1] + p.b[1]) / 2, 0, (p.mid * Math.PI) / 180));
    }
    // The point of the partition's middle line at z (on its eastern side).
    const onWall = (z: number): [number, number] => [Math.sqrt(rMid * rMid - z * z), z];
    {
      // The window: wet glass on the chord between its jambs, a riveted frame round it.
      const a = onWall(SHUTTER_WINDOW.minZ);
      const c = onWall(SHUTTER_WINDOW.maxZ);
      const yaw = Math.atan2(c[0] - a[0], c[1] - a[1]) - Math.PI / 2;
      const w = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const h = SHUTTER_WINDOW.head - SHUTTER_WINDOW.sill;
      const mid = at((a[0] + c[0]) / 2, (SHUTTER_WINDOW.sill + SHUTTER_WINDOW.head) / 2, (a[1] + c[1]) / 2, 0, yaw);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
      glass.applyMatrix4(mid);
      glass.name = 'rootworks:shutter_window';
      glass.renderOrder = 3;
      glass.castShadow = false;
      b.dynamic(glass);
      for (const y of [-h / 2, h / 2]) mb.add(rounded(w + 0.24, 0.12, 0.3, 0.04), k.rust, mid.clone().multiply(at(0, y, 0)));
      for (const x of [-w / 2, w / 2]) mb.add(rounded(0.12, h + 0.12, 0.3, 0.04), k.rust, mid.clone().multiply(at(x, 0, 0)));
      for (let i = 0; i < 10; i++) for (const s of [-1, 1]) mb.add(new THREE.SphereGeometry(0.022, 6, 4), k.brass, mid.clone().multiply(at(-w / 2 + (w * i) / 9, -h / 2 + 0.01, s * 0.16)));
    }
    {
      // The shutter's frame: two heavy jambs, a roller box over the opening, the red lamp beside it, a hazard sill.
      const x = SHUTTER.x;
      for (const z of [SHUTTER.minZ - 0.12, SHUTTER.maxZ + 0.12]) mb.add(rounded(0.36, GALLERY_WALL.height, 0.24, 0.03), k.dark, at(onWall(z)[0], GALLERY_WALL.height / 2, z));
      mb.add(rounded(0.5, GALLERY_WALL.height - SHUTTER.height, SHUTTER.maxZ - SHUTTER.minZ + 0.48, 0.05), k.rust, at(x + 0.05, (SHUTTER.height + GALLERY_WALL.height) / 2, 0));
      mb.add(new THREE.CylinderGeometry(0.28, 0.28, SHUTTER.maxZ - SHUTTER.minZ + 0.2, 16), k.dark, at(x + 0.08, SHUTTER.height + 0.32, 0, Math.PI / 2));
      mb.add(new THREE.BoxGeometry(0.3, 0.02, SHUTTER.maxZ - SHUTTER.minZ), k.yellow, at(x, 0.012, 0));
      for (let i = 0; i < 6; i++) mb.add(new THREE.BoxGeometry(0.02, 0.12, 0.24), i % 2 ? k.dark : k.yellow, at(x - 0.26, SHUTTER.height + 0.15, SHUTTER.minZ + 0.2 + i * 0.44, 0.6));
      const [lx] = onWall(SHUTTER.minZ - 0.45);
      cageLamp(mb, k, redLamp, lx - 0.15, 2.2, SHUTTER.minZ - 0.45, Math.PI / 2);
      mb.add(new THREE.BoxGeometry(0.1, 0.5, 0.18), k.dark, at(lx - 0.14, 1.2, SHUTTER.maxZ + 0.45));
    }
    // The shutter's leaf: a slatted curtain that drops from its roller (scale y 0..1).
    const shutterTex = makeShutterTexture();
    const shutterMat = new THREE.MeshStandardMaterial({ name: 'rw_shutter', map: shutterTex, bumpMap: shutterTex, bumpScale: 0.04, roughness: 0.5, metalness: 0.6 });
    const curtain = new THREE.Group();
    curtain.name = 'rootworks:shutter';
    curtain.position.set(SHUTTER.x, SHUTTER.height, 0);
    {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, SHUTTER.height, SHUTTER.maxZ - SHUTTER.minZ), shutterMat);
      leaf.position.y = -SHUTTER.height / 2;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, SHUTTER.maxZ - SHUTTER.minZ + 0.04), k.dark);
      bar.position.y = -SHUTTER.height + 0.05;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.4), k.steel);
      handle.position.set(-0.08, -SHUTTER.height + 0.3, 0);
      curtain.add(leaf, bar, handle);
    }
    // Level.integrate attaches the dynamic root to the room in world space.
    // Animate the child so shake and sliding gates keep their piece-space offsets.
    b.dynamic(new THREE.Group().add(curtain));

    // 2. Ends and the upper door: radial walls with frames; the door a hinged steel leaf with a porthole.
    for (const deg of [GALLERY_ARC.from, VESTIBULE_ARC.to]) {
      wallAlong(mb, k.hull, ringPoint(deg, GALLERY_WALL.rIn), ringPoint(deg, GLASS_IN + 0.05), 0, GALLERY_ROOF, 0.24);
    }
    {
      const deg = UPPER_DOOR.angle;
      wallAlong(mb, k.hull, ringPoint(deg, GALLERY_WALL.rIn), ringPoint(deg, UPPER_DOOR.rIn), 0, GALLERY_ROOF, 0.24);
      wallAlong(mb, k.hull, ringPoint(deg, UPPER_DOOR.rOut), ringPoint(deg, GLASS_IN + 0.05), 0, GALLERY_ROOF, 0.24);
      wallAlong(mb, k.hull, ringPoint(deg, UPPER_DOOR.rIn), ringPoint(deg, UPPER_DOOR.rOut), UPPER_DOOR.height, GALLERY_ROOF, 0.24);
      for (const r of [UPPER_DOOR.rIn - 0.08, UPPER_DOOR.rOut + 0.08]) {
        const [x, z] = ringPoint(deg, r);
        mb.add(rounded(0.18, UPPER_DOOR.height + 0.1, 0.34, 0.03), k.yellow, at(x, (UPPER_DOOR.height + 0.1) / 2, z, 0, (deg * Math.PI) / 180 + Math.PI / 2));
      }
    }
    // The door leaf hinges at its inner jamb.
    const doorHinge = new THREE.Group();
    doorHinge.name = 'rootworks:upper_door';
    {
      const [hx, hz] = ringPoint(UPPER_DOOR.angle, UPPER_DOOR.rIn);
      doorHinge.position.set(hx, 0, hz);
      const along = new THREE.Vector3(UPPER_DOOR_SEG.b[0] - UPPER_DOOR_SEG.a[0], 0, UPPER_DOOR_SEG.b[1] - UPPER_DOOR_SEG.a[1]);
      const w = along.length();
      // Its local +x runs along the span, from the inner jamb out.
      doorHinge.rotation.y = Math.atan2(-along.z, along.x);
      const leafMat = new THREE.MeshStandardMaterial({ name: 'rw_door_leaf', color: 0x6b7470, roughness: 0.45, metalness: 0.65 });
      const lm = new MergeBuilder();
      lm.add(rounded(w - 0.04, UPPER_DOOR.height - 0.04, 0.08, 0.02), leafMat, at(w / 2, UPPER_DOOR.height / 2, 0));
      for (const y of [0.5, UPPER_DOOR.height - 0.5]) lm.add(rounded(w - 0.3, 0.08, 0.1, 0.02), k.rust, at(w / 2, y, 0));
      lm.add(new THREE.TorusGeometry(0.17, 0.04, 8, 24), k.brass, at(w / 2, 1.6, -0.05));
      lm.add(new THREE.TorusGeometry(0.17, 0.04, 8, 24), k.brass, at(w / 2, 1.6, 0.05));
      lm.add(new THREE.CircleGeometry(0.16, 20), glassMat, at(w / 2, 1.6, 0));
      lm.add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), k.steel, at(w - 0.18, 1.05, -0.08, 0, 0, Math.PI / 2));
      const leafGroup = lm.build('rootworks:upper_door_leaf');
      doorHinge.add(leafGroup);
    }
    b.dynamic(doorHinge);

    // 3. Gallery roof and its fittings (fluorescent tubes, cabinets along the glass), the vestibule's roof.
    for (const p of arcPieces(GALLERY_ARC.from, VESTIBULE_ARC.to, (GALLERY_WALL.rIn + GLASS_IN) / 2, 1.5)) {
      const len = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
      const yaw = (p.mid * Math.PI) / 180;
      const m = at((p.a[0] + p.b[0]) / 2, GALLERY_ROOF + 0.06, (p.a[1] + p.b[1]) / 2, 0, yaw);
      mb.add(new THREE.BoxGeometry(len + 0.06, 0.12, GLASS_IN - GALLERY_WALL.rIn + 0.1), k.dark, m);
    }
    for (const p of arcPieces(GALLERY_ARC.from + 2, VESTIBULE_ARC.to - 2, 27.0, 4.2)) {
      const yaw = (p.mid * Math.PI) / 180;
      const [x, z] = ringPoint(p.mid, 27.0);
      mb.add(rounded(1.3, 0.08, 0.2, 0.02), k.dark, at(x, GALLERY_ROOF - 0.08, z, 0, yaw + Math.PI / 2));
      mb.add(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), tube, at(x, GALLERY_ROOF - 0.14, z, 0, yaw + Math.PI / 2, Math.PI / 2));
    }
    const leds = [lamp('rw_cab_led_green', 0x3cff7a, 1.4), lamp('rw_cab_led_amber', 0xffb43c, 1.4)];
    for (const p of arcPieces(GALLERY_ARC.from + 4, UPPER_DOOR.angle - 3, 29.0, 2.2)) {
      if (hash(Math.round(p.mid * 10)) < 0.25) continue;
      const yaw = (p.mid * Math.PI) / 180;
      const [x, z] = ringPoint(p.mid, 28.95);
      const m = at(x, 0, z, 0, yaw);
      mb.add(rounded(1.1, 1.7, 0.5, 0.03), k.cream, m.clone().multiply(at(0, 0.9, 0)));
      mb.add(new THREE.BoxGeometry(0.9, 1.4, 0.02), k.teal, m.clone().multiply(at(0, 0.95, -0.26)));
      mb.add(new THREE.BoxGeometry(0.06, 0.22, 0.04), k.steel, m.clone().multiply(at(0.32, 1.0, -0.28)));
      for (let i = 0; i < 3; i++) mb.add(new THREE.BoxGeometry(0.12, 0.08, 0.02), leds[i === 0 ? 0 : 1]!, m.clone().multiply(at(-0.3 + i * 0.14, 1.5, -0.275)));
      mb.add(cylinderBetween(new THREE.Vector3(0, 1.75, 0), new THREE.Vector3(0, GALLERY_ROOF, 0), 0.05, 8), k.dark, m);
    }

    // 4. Planters across the walkway: steel troughs with soil and a few ferns.
    for (const deg of WALKWAY_PLANTERS) {
      const [x, z] = ringPoint(deg, 27.6);
      const yaw = (deg * Math.PI) / 180;
      const m = at(x, 0, z, 0, yaw);
      mb.add(rounded(1.5, RAIL_STOP - 0.05, GLASS_IN - GALLERY_WALL.rIn, 0.05), k.rust, m.clone().multiply(at(0, (RAIL_STOP - 0.05) / 2, 0)));
      mb.add(new THREE.BoxGeometry(1.36, 0.02, GLASS_IN - GALLERY_WALL.rIn - 0.14), k.soil, m.clone().multiply(at(0, RAIL_STOP - 0.04, 0)));
      for (let i = 0; i < 7; i++) {
        const lz = -1.4 + i * 0.47;
        mb.add(new THREE.ConeGeometry(0.28 + hash(i + deg) * 0.15, 0.6 + hash(i + deg + 9) * 0.4, 7, 1, true), i % 2 ? k.leaf : k.leafDark, m.clone().multiply(at((hash(i + deg + 3) - 0.5) * 0.6, RAIL_STOP + 0.3, lz, Math.PI)));
      }
    }

    // 5. The nursery: steel racks with seed trays, seedlings, cloches and grow bars; the glazed partition; the beds.
    const tray = new THREE.MeshStandardMaterial({ name: 'rw_tray', color: 0x1c1d1b, roughness: 0.8, metalness: 0 });
    for (const n of NURSERY_BLOCKS) {
      const w = n.maxX - n.minX;
      const d = n.maxZ - n.minZ;
      const cx = (n.minX + n.maxX) / 2;
      const cz = (n.minZ + n.maxZ) / 2;
      const alongX = w >= d;
      const len = alongX ? w : d;
      const depth = alongX ? d : w;
      const yaw = alongX ? 0 : Math.PI / 2;
      const local = (u: number, y: number, v: number): THREE.Matrix4 => at(cx, FOREST_Y + y, cz, 0, yaw).multiply(at(u, 0, v));
      if (n.kind === 'rack') {
        const bays = Math.max(1, Math.round(len / 1.6));
        for (let i = 0; i <= bays; i++) {
          const u = -len / 2 + (len * i) / bays;
          for (const v of [-depth / 2 + 0.04, depth / 2 - 0.04]) mb.add(new THREE.BoxGeometry(0.05, n.height, 0.05), k.steel, local(u, n.height / 2, v));
        }
        for (const [si, y] of [0.12, 0.72, 1.32, 1.9].entries()) {
          mb.add(new THREE.BoxGeometry(len, 0.035, depth - 0.02), k.steel, local(0, y, 0));
          if (si === 3) continue;
          // Trays, seedlings and the odd cloche; a grow bar under the shelf above.
          for (let t = 0; t < Math.floor(len / 0.62); t++) {
            const u = -len / 2 + 0.34 + t * 0.62;
            const seed = Math.round(cx * 13 + cz * 7 + si * 31 + t);
            mb.add(new THREE.BoxGeometry(0.56, 0.08, depth - 0.16), tray, local(u, y + 0.06, 0));
            if (hash(seed) < 0.82) {
              for (let s = 0; s < 3; s++) mb.add(new THREE.ConeGeometry(0.07 + hash(seed + s) * 0.05, 0.16 + hash(seed + s + 5) * 0.18, 5, 1, true), s % 2 ? k.leaf : k.leafDark, local(u - 0.18 + s * 0.18, y + 0.2, (hash(seed + s + 9) - 0.5) * (depth - 0.3)).multiply(at(0, 0, 0, Math.PI)));
            }
            if (hash(seed + 40) < 0.22) mb.add(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), cloche, local(u, y + 0.1, 0));
          }
          mb.add(new THREE.BoxGeometry(len - 0.2, 0.03, 0.06), growBar, local(0, y + 0.56, 0));
        }
      } else if (n.kind === 'partition') {
        // A glazed greenhouse partition: framed panes over a solid waist.
        mb.add(hullBox(len, 0.9, depth * 0.5), k.hull, local(0, 0.45, 0));
        const panes = Math.max(1, Math.round(len / 1.3));
        for (let i = 0; i <= panes; i++) mb.add(new THREE.BoxGeometry(0.07, n.height, 0.1), k.dark, local(-len / 2 + (len * i) / panes, n.height / 2, 0));
        mb.add(new THREE.BoxGeometry(len, 0.08, 0.12), k.dark, local(0, n.height, 0));
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, n.height - 0.95), glassMat);
        pane.applyMatrix4(local(0, (n.height + 0.9) / 2, 0));
        pane.renderOrder = 3;
        pane.castShadow = false;
        b.dynamic(pane);
      } else {
        // A raised bed: a steel trough of soil, crowded with leaf.
        mb.add(rounded(len, n.height - 0.05, depth, 0.04), k.rust, local(0, (n.height - 0.05) / 2, 0));
        mb.add(new THREE.BoxGeometry(len - 0.1, 0.02, depth - 0.1), k.soil, local(0, n.height - 0.04, 0));
        for (let i = 0; i < Math.floor(len / 0.5); i++) {
          const u = -len / 2 + 0.25 + i * 0.5;
          const seed = Math.round(cx * 5 + cz * 11 + i);
          mb.add(new THREE.ConeGeometry(0.22 + hash(seed) * 0.15, 0.5 + hash(seed + 3) * 0.5, 7, 1, true), i % 2 ? k.leaf : k.leafDark, local(u, n.height + 0.25, (hash(seed + 7) - 0.5) * 0.3).multiply(at(0, 0, 0, Math.PI)));
        }
      }
    }
    {
      // The grate aisle (approach A): bar grating on a frame, a yellow edge, and a loose tray on it.
      const g = NURSERY_GRATE;
      mb.add(flat(g.maxX - g.minX, g.maxZ - g.minZ, 1), k.grate, at((g.minX + g.maxX) / 2, FOREST_Y + 0.016, (g.minZ + g.maxZ) / 2, -Math.PI / 2));
      for (const x of [g.minX + 0.03, g.maxX - 0.03]) mb.add(new THREE.BoxGeometry(0.06, 0.04, g.maxZ - g.minZ), k.yellow, at(x, FOREST_Y + 0.01, (g.minZ + g.maxZ) / 2));
      mb.add(new THREE.BoxGeometry(0.56, 0.08, 0.4), tray, at(16.4, FOREST_Y + 0.06, 5.2, 0, 0.4));
      // A sign on the rack end: the nursery and the console's way.
      const sign = new THREE.MeshStandardMaterial({ map: makeLabelTexture('NURSERY · BAY 3', 'GROW CONTROL ▸', '#c9cfc4', '#1d2326'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(0.9, 0.34), sign, at(17.4, FOREST_Y + 1.6, 2.58, 0, Math.PI));
    }

    // 6. The root collar: a riveted steel drum of soil round the big tree, roots spilling over its lip.
    {
      const segs = 24;
      mb.add(new THREE.CylinderGeometry(COLLAR.r, COLLAR.r + 0.06, COLLAR.height, segs, 1, true), k.rust, at(COLLAR.x, FOREST_Y + COLLAR.height / 2, COLLAR.z));
      mb.add(new THREE.TorusGeometry(COLLAR.r, 0.06, 6, 40), k.dark, at(COLLAR.x, FOREST_Y + COLLAR.height, COLLAR.z, Math.PI / 2));
      mb.add(new THREE.CircleGeometry(COLLAR.r - 0.02, segs), k.soil, at(COLLAR.x, FOREST_Y + COLLAR.height - 0.06, COLLAR.z, -Math.PI / 2));
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        mb.add(new THREE.SphereGeometry(0.025, 6, 4), k.brass, at(COLLAR.x + Math.sin(a) * (COLLAR.r + 0.04), FOREST_Y + COLLAR.height - 0.1, COLLAR.z + Math.cos(a) * (COLLAR.r + 0.04)));
      }
      const roots = new THREE.MeshStandardMaterial({ name: 'rw_root_upper', map: makeRootTexture(), color: 0x9b7a5a, roughness: 0.55, metalness: 0 });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + hash(i + 50) * 0.4;
        const pts = [
          new THREE.Vector3(COLLAR.x + Math.sin(a) * 0.6, FOREST_Y + COLLAR.height + 0.05, COLLAR.z + Math.cos(a) * 0.6),
          new THREE.Vector3(COLLAR.x + Math.sin(a) * (COLLAR.r - 0.1), FOREST_Y + COLLAR.height + 0.12, COLLAR.z + Math.cos(a) * (COLLAR.r - 0.1)),
          new THREE.Vector3(COLLAR.x + Math.sin(a) * (COLLAR.r + 0.12), FOREST_Y + COLLAR.height - 0.05, COLLAR.z + Math.cos(a) * (COLLAR.r + 0.12)),
          new THREE.Vector3(COLLAR.x + Math.sin(a) * (COLLAR.r + 0.3), FOREST_Y + 0.05, COLLAR.z + Math.cos(a) * (COLLAR.r + 0.3)),
        ];
        mb.add(pipe(pts, 0.05 + hash(i + 60) * 0.05, 1, 6), roots);
      }
    }

    // 7. Rails and gates round the open holes; the hazard edge of each hole.
    for (const f of [DESCENT, CREATURE_RAMP]) {
      const h = f.hole;
      const y = FOREST_Y;
      railRun(mb, k, new THREE.Vector3(h.minX, y, h.minZ - 0.08), new THREE.Vector3(h.maxX + 0.08, y, h.minZ - 0.08));
      railRun(mb, k, new THREE.Vector3(h.minX, y, h.maxZ + 0.08), new THREE.Vector3(h.maxX + 0.08, y, h.maxZ + 0.08));
      railRun(mb, k, new THREE.Vector3(h.maxX + 0.08, y, h.minZ - 0.08), new THREE.Vector3(h.maxX + 0.08, y, h.maxZ + 0.08));
      // A steel kerb round the cut soil, and the hole's lining down to the slab's underside.
      for (const [x0, x1, z0, z1] of [[h.minX, h.maxX, h.minZ - 0.12, h.minZ], [h.minX, h.maxX, h.maxZ, h.maxZ + 0.12], [h.maxX, h.maxX + 0.12, h.minZ - 0.12, h.maxZ + 0.12]] as const) {
        slab(mb, k.dark, x0, SLAB_UNDER, z0, x1, FOREST_Y + 0.06, z1, 1);
      }
      mb.add(new THREE.BoxGeometry(0.12, 0.02, h.maxZ - h.minZ), k.yellow, at(h.minX - 0.3, FOREST_Y + 0.012, (h.minZ + h.maxZ) / 2));
    }
    // The escape stairs' house: riveted plate, its south face a sealed hatch with a stencil; a cap and a gutter.
    {
      const e = ESCAPE_HOUSE;
      slab(mb, k.hull, e.minX, FOREST_Y, e.minZ, e.minX + 0.3, e.roof, e.maxZ);
      slab(mb, k.hull, e.maxX - 0.3, FOREST_Y, e.minZ, e.maxX, e.roof, e.maxZ);
      slab(mb, k.hull, e.minX, FOREST_Y, e.maxZ - 0.2, e.maxX, e.roof, e.maxZ);
      slab(mb, k.dark, e.minX - 0.1, e.roof, e.minZ, e.maxX + 0.1, e.roof + 0.15, e.maxZ + 0.1, 1);
      // Its head plate, from the walkway's grate edge (r 26) over the retaining wall to the first tread.
      mb.add(boxUv(e.maxX - e.minX, 0.06, 0.5, 1), k.grate, at(0, -0.03, ESCAPE.top[1] - 0.22));
      mb.add(new THREE.BoxGeometry(e.maxX - e.minX, 0.035, 0.05), k.yellow, at(0, -0.015, ESCAPE.top[1] + 0.02));
      // The hatch: a welded-shut door with bars across it.
      mb.add(rounded(1.6, 2.1, 0.12, 0.04), k.rust, at(0, FOREST_Y + 1.1, e.maxZ + 0.04));
      for (const y of [0.6, 1.2, 1.8]) mb.add(rounded(2.6, 0.12, 0.12, 0.02), k.dark, at(0, FOREST_Y + y, e.maxZ + 0.13));
      for (let i = 0; i < 14; i++) mb.add(new THREE.SphereGeometry(0.03, 6, 4), k.rust, at(-0.8 + (i % 7) * 0.27, FOREST_Y + (i < 7 ? 0.06 : 2.14), e.maxZ + 0.1));
      const sealed = new THREE.MeshStandardMaterial({ map: makeLabelTexture('SERVICE STAIR', 'SEALED · NO ACCESS', '#d8b02a', '#1a1a1a'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(1.1, 0.42), sealed, at(0, FOREST_Y + 2.32, e.maxZ + 0.02));
      for (let i = 0; i < 6; i++) mb.add(new THREE.BoxGeometry(0.22, 0.12, 0.02), i % 2 ? k.dark : k.yellow, at(-1.3 + i * 0.52, FOREST_Y + 0.08, e.maxZ + 0.02, 0, 0, 0.6));
    }
    // Gate leaves at the heads of the descent and the ramp.
    const gateLeaves = new Map<GateId, { leaf: THREE.Group; slide: THREE.Vector3 }>();
    for (const id of ['descent', 'ramp'] as const) {
      const g = GATES[id];
      const width = g.max[2] - g.min[2];
      const leaf = grilleLeaf(k, width, g.max[1] - g.min[1], `rootworks:gate_${id}`);
      leaf.position.set((g.min[0] + g.max[0]) / 2, g.min[1], (g.min[2] + g.max[2]) / 2);
      leaf.rotation.y = Math.PI / 2;
      b.dynamic(new THREE.Group().add(leaf));
      // A grille that lifts clear into its header.
      gateLeaves.set(id, { leaf, slide: new THREE.Vector3(0, 2.0, 0) });
      // Its fixed frame.
      for (const z of [g.min[2] - 0.05, g.max[2] + 0.05]) mb.add(new THREE.BoxGeometry(0.12, g.max[1] - g.min[1] + 0.1, 0.1), k.dark, at((g.min[0] + g.max[0]) / 2, (g.min[1] + g.max[1]) / 2, z));
      const plate = new THREE.MeshStandardMaterial({ map: makeLabelTexture(id === 'descent' ? 'ROOTWORKS ▾' : 'SERVICE RAMP', id === 'descent' ? 'IRRIGATION · PUMPS · O2' : 'MAINTENANCE ONLY', '#c9cfc4', '#1d2326'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(0.8, 0.3), plate, at(g.min[0] - 0.06, g.max[1] + 0.25, (g.min[2] + g.max[2]) / 2, 0, -Math.PI / 2));
      mb.add(new THREE.BoxGeometry(0.1, 0.4, 2.6), k.dark, at((g.min[0] + g.max[0]) / 2, g.max[1] + 0.25, (g.min[2] + g.max[2]) / 2));
    }

    const built = mb.build('rootworks_upper');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh && (o.material === glassMat || o.material === cloche)) {
        o.castShadow = false;
        o.renderOrder = 3;
      }
    });
    built.traverse((o) => void (o.userData.dynamic = true));
    b.dynamic(built);

    // Colliders, then the gates and the shutter.
    const gates = new Map<GateId | 'shutter', SolidRef[]>();
    for (const c of rootworksUpperCollision()) {
      const playerOnly = c.gate !== undefined && PLAYER_ONLY_GATES.has(c.gate);
      const ref = playerOnly ? b.playerOnlySolid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2]) : b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface, c.acoustic);
      if (c.gate) gates.set(c.gate, [...(gates.get(c.gate) ?? []), ref]);
    }
    const setSolids = (id: GateId | 'shutter', on: boolean): void => {
      for (const s of gates.get(id) ?? []) s.setEnabled(on);
    };
    const ctls = new Map<GateId, GateCtl>();
    for (const [id, { leaf, slide }] of gateLeaves) {
      const group: SolidRef = { enabled: true, setEnabled: (on) => setSolids(id, on) };
      ctls.set(id, gateControl(leaf, slide, group));
    }
    // The upper door swings rather than slides.
    let doorOpen = 0;
    let doorTarget = 0;
    let doorShake = 0;
    // The shutter: 1 down (closed), 0 rolled up.
    let shut = 1;
    let shutTarget = 1;
    let shake = 0;
    let redFlash = 0;
    const placeShutter = (): void => {
      curtain.scale.y = Math.max(0.02, shut);
    };
    placeShutter();
    const reset = (): void => {
      for (const c of ctls.values()) c.set(false, true);
      doorOpen = doorTarget = 0;
      setSolids('upper', true);
      shut = shutTarget = 1;
      setSolids('shutter', true);
      shake = doorShake = redFlash = 0;
      growBar.emissiveIntensity = 1.6;
      placeShutter();
    };
    b.on('rootworks:gate', (payload) => {
      const id = (payload as { id?: string } | undefined)?.id;
      const open = flag(payload, 'open') === true;
      if (id === 'upper') {
        doorTarget = open ? 1 : 0;
        setSolids('upper', !open);
        if (isInstant(payload)) doorOpen = doorTarget;
        return;
      }
      const ctl = id ? ctls.get(id as GateId) : undefined;
      ctl?.set(open, isInstant(payload));
    });
    b.on('conservatory:shutter', (payload) => {
      const closed = flag(payload, 'closed') !== false;
      shutTarget = closed ? 1 : 0;
      setSolids('shutter', closed);
      if (isInstant(payload)) {
        shut = shutTarget;
        placeShutter();
      }
    });
    b.on('conservatory:shutter_impact', () => {
      shake = 1;
      redFlash = 1;
    });
    b.on('rootworks:knock', () => {
      doorShake = 1;
    });
    b.on('rootworks:grow', (payload) => {
      growBar.emissiveIntensity = flag(payload, 'on') === false ? 0 : 1.6;
    });
    b.on('level:reset', reset);
    b.tick((t, dt) => {
      for (const c of ctls.values()) c.tick(dt);
      if (shut !== shutTarget) {
        // It drops fast (a released brake) and rolls up slowly.
        shut = shutTarget > shut ? Math.min(shutTarget, shut + dt / 0.45) : Math.max(shutTarget, shut - dt / 1.6);
        placeShutter();
      }
      if (shake > 0) {
        shake = Math.max(0, shake - dt * 2.2);
        curtain.position.x = SHUTTER.x - 0.07 * shake * Math.sin(t * 60);
      } else curtain.position.x = SHUTTER.x;
      redFlash = Math.max(0, redFlash - dt * 1.5);
      redLamp.emissiveIntensity = flashingState.reduced ? 3 : 3 + 3 * redFlash;
      if (doorOpen !== doorTarget) doorOpen = doorTarget > doorOpen ? Math.min(1, doorOpen + dt / 1.2) : Math.max(0, doorOpen - dt / 1.0);
      if (doorShake > 0) doorShake = Math.max(0, doorShake - dt * 3);
      const leaf = doorHinge.children[0];
      if (leaf) {
        leaf.rotation.y = doorOpen * 1.7;
        leaf.position.z = 0.03 * doorShake * Math.sin(t * 70);
      }
    });

    // Nav points: the gallery and vestibule walkway, the nursery aisles, the hole heads.
    for (const p of arcPieces(GALLERY_ARC.from + 2, VESTIBULE_ARC.to - 2, 27.8, 2.5)) b.nav(p.a[0], 0, p.a[1]);
    for (const [x, z] of [[16, 1.6], [16, 5.0], [16, 7.4], [16.2, 9.8], [16, 13.4], [12, 13.4], [8.5, 13.4], [6.0, 13.4], [11.5, 4.1], [11.5, 7.0], [8.4, 7.0], [6.4, 9.8], [-15.4, -17.0]] as const) b.nav(x, FOREST_Y, z);
    return b.build();
  },
};

// ------------------------------------------------------------------ lower piece

/** Where a lower zone's floor stands. */
const zoneY = (z: (typeof LOWER_ZONES)[number]): number => z.y ?? LOWER_Y;

/** The lower floor, walls and fittings as colliders, pure (piece space), for tests. */
export function rootworksLowerCollision(): Array<{ tag: string; min: Vec3; max: Vec3; surface: SurfaceMaterial; gate?: GateId }> {
  const out: Array<{ tag: string; min: Vec3; max: Vec3; surface: SurfaceMaterial; gate?: GateId }> = [];
  const T = 0.3;
  for (const z of LOWER_ZONES) {
    // Under the grate and the trench's edge: the grate's own deck; a trench is wet underfoot.
    const y = zoneY(z);
    const surface: SurfaceMaterial = z.id === 'grate' ? 'grate' : z.id === 'trench' ? 'water' : 'concrete';
    out.push({ tag: `rootworks:floor_${z.id}`, min: [z.minX, y - T, z.minZ], max: [z.maxX, y, z.maxZ], surface });
  }
  // Outer walls (floor to slab).
  const W = (id: string, x0: number, z0: number, x1: number, z1: number, y0 = LOWER_Y - 0.3, y1 = SLAB_UNDER + 0.05): void => {
    out.push({ tag: `rootworks:wall_${id}`, min: [x0, y0, z0], max: [x1, y1, z1], surface: 'metal' });
  };
  W('foot_s', 13.2, 12.0, 17.9, 12.3);
  W('foot_e', 17.6, -10.4, 17.9, 12.3);
  W('apron_s', -0.4, 8.5, 7.6, 8.8);
  W('stair_n', 7.6, 8.25, 13.2, 8.5);
  W('stair_s', 7.6, 11.1, 13.2, 11.4);
  W('stair_s2', 13.0, 11.1, 13.2, 12.3);
  W('oxy_n', -14.3, -18.3, -1.5, -18.0);
  W('oxy_n2', 1.5, -18.3, 14.3, -18.0);
  W('oxy_e', 14.0, -18.3, 14.3, -10.4);
  W('oxy_w', -10.3, -16.0, -10.0, -10.0);
  W('ramp_s', -14.3, -16.0, -7.2, -15.75);
  W('ramp_w', -14.3, -18.3, -14.0, -15.75);
  // The escape stairs' side walls under the slab.
  W('escape_w', -1.5, -19.1, -1.2, -18.0);
  W('escape_e', 1.2, -19.1, 1.5, -18.0);
  for (const s of LOWER_SOLIDS) W(s.id, s.minX, s.minZ, s.maxX, s.maxZ);
  // The housing over the crouch tunnel: from its underside up to the slab.
  out.push({ tag: 'rootworks:filter_tunnel_housing', min: [FILTER_TUNNEL.minX, FILTER_TUNNEL.underside, FILTER_BAND.minZ], max: [FILTER_TUNNEL.maxX, SLAB_UNDER + 0.05, FILTER_BAND.maxZ], surface: 'metal' });
  // Over the service gate's opening.
  out.push({ tag: 'rootworks:service_lintel', min: [GATES.service.min[0], LOWER_Y + 2.4, FILTER_BAND.minZ], max: [GATES.service.max[0], SLAB_UNDER + 0.05, FILTER_BAND.maxZ], surface: 'metal' });
  // The root basin: rim and roots, one mass too tall to climb into.
  {
    const c = BASIN.cut;
    const bx = [[BASIN.minX, BASIN.maxX, BASIN.minZ + c, BASIN.maxZ - c], [BASIN.minX + c, BASIN.maxX - c, BASIN.minZ, BASIN.maxZ], [BASIN.minX + c / 2, BASIN.maxX - c / 2, BASIN.minZ + c / 2, BASIN.maxZ - c / 2]] as const;
    for (const [x0, x1, z0, z1] of bx) out.push({ tag: 'rootworks:basin', min: [x0, LOWER_Y, z0], max: [x1, LOWER_Y + RAIL_STOP, z1], surface: 'metal' });
  }
  // The gas cylinders in their rack west of the vessel.
  out.push({ tag: 'rootworks:cylinder_rack', min: [-9.65, LOWER_Y, -11.3], max: [-7.65, LOWER_Y + 1.5, -10.7], surface: 'metal' });
  // The grate's rail on its basin side (so the trench and grate are two ways, not one floor).
  out.push({ tag: 'rootworks:grate_rail', min: [10.2, LOWER_Y + GRATE_RISE, -6.6], max: [10.32, LOWER_Y + GRATE_RISE + RAIL_STOP, -0.2], surface: 'metal' });
  // The pumps on their plinths.
  for (const p of PUMPS) out.push({ tag: `rootworks:${p.id}`, min: [p.x - PUMP_FOOT.w / 2, LOWER_Y, p.z - PUMP_FOOT.d / 2], max: [p.x + PUMP_FOOT.w / 2, LOWER_Y + PUMP_FOOT.h, p.z + PUMP_FOOT.d / 2], surface: 'metal' });
  // Gates: the service gate and the escape stairs' foot.
  out.push({ tag: 'rootworks:gate_service', min: [...GATES.service.min], max: [...GATES.service.max], surface: 'metal', gate: 'service' });
  out.push({ tag: 'rootworks:gate_escape', min: [...GATES.escape.min], max: [...GATES.escape.max], surface: 'metal', gate: 'escape' });
  // The flights.
  for (const f of FLIGHTS) flightCollision(f).forEach((s, i) => out.push({ tag: `rootworks:flight_${f.id}_${i}`, ...s }));
  return out;
}

const rootworksLowerPiece: PieceDef = {
  id: 'rootworks_lower',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const k = kit();
    const mb = new MergeBuilder();
    const warm = lamp('rw_lamp_warm', 0xffc27a, 3.2);
    const cold = lamp('rw_lamp_cold', 0xcfe6ff, 3.0);
    const red = lamp('rw_lamp_red', 0xff2a14, 3.0);
    const pilot = lamp('rw_pump_pilot', 0x7dff9a, 2.4);
    const panelLed = lamp('rw_latch_led', 0x47ff7f, 0);
    const water = new THREE.MeshStandardMaterial({ name: 'rw_water', color: 0x0a1416, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.86 });
    const rootMat = new THREE.MeshStandardMaterial({ name: 'rw_root', map: makeRootTexture(), color: 0xb08660, roughness: 0.42, metalness: 0.05 });
    const rootlet = new THREE.MeshStandardMaterial({ name: 'rw_rootlet', color: 0x9a6a3c, roughness: 0.5, metalness: 0 });
    const pumpGreen = new THREE.MeshStandardMaterial({ name: 'rw_pump', color: 0x3e6b60, roughness: 0.38, metalness: 0.55 });

    // 1. Floors, the trench's channel and the grate.
    for (const z of LOWER_ZONES) {
      const y = zoneY(z);
      const w = z.maxX - z.minX;
      const d = z.maxZ - z.minZ;
      const mat = z.id === 'grate' ? k.grate : k.deck;
      mb.add(flat(w, d, z.id === 'grate' ? 1 : 2), mat, at((z.minX + z.maxX) / 2, y + 0.002, (z.minZ + z.maxZ) / 2, -Math.PI / 2));
      if (z.id === 'trench') {
        // Water a few centimetres deep over the channel floor, concrete kerbs either side.
        mb.add(flat(w, d, 2), water, at((z.minX + z.maxX) / 2, TRENCH_WATER_Y, (z.minZ + z.maxZ) / 2, -Math.PI / 2));
        slab(mb, k.concrete, z.maxX - 0.12, y, z.minZ, z.maxX, LOWER_Y + 0.02, z.maxZ, 1);
        mb.add(new THREE.BoxGeometry(w - 0.4, 0.02, 0.5), k.grate, at((z.minX + z.maxX) / 2, LOWER_Y + 0.002, z.maxZ + 0.25));
      }
      if (z.id === 'grate') {
        // The raised deck's frame and stringers.
        for (const x of [z.minX + 0.04, z.maxX - 0.04]) slab(mb, k.dark, x - 0.04, LOWER_Y, z.minZ, x + 0.04, y, z.maxZ, 1);
        for (let zz = z.minZ + 0.5; zz < z.maxZ; zz += 1.6) slab(mb, k.dark, z.minX, LOWER_Y, zz - 0.04, z.maxX, y - 0.02, zz + 0.04, 1);
        for (const zz of [z.minZ + 0.04, z.maxZ - 0.04]) mb.add(new THREE.BoxGeometry(w, 0.03, 0.07), k.yellow, at((z.minX + z.maxX) / 2, y + 0.016, zz));
        railRun(mb, k, new THREE.Vector3(10.26, y, -6.6), new THREE.Vector3(10.26, y, -0.2));
      }
    }

    // 2. Walls, ceiling, beams, pipes.
    for (const c of rootworksLowerCollision()) {
      if (!c.tag.startsWith('rootworks:wall_')) continue;
      slab(mb, k.hull, c.min[0], LOWER_Y - 0.02, c.min[2], c.max[0], SLAB_UNDER, c.max[2]);
    }
    const holes: Rect[] = FLIGHTS.map((f) => f.hole);
    const ceilingRects = subtractRects({ minX: -14.3, maxX: 17.9, minZ: -18.3, maxZ: 12.3 }, holes);
    for (const r of ceilingRects) mb.add(flat(r.maxX - r.minX, r.maxZ - r.minZ, 3), k.rust, at((r.minX + r.maxX) / 2, SLAB_UNDER - 0.005, (r.minZ + r.maxZ) / 2, Math.PI / 2));
    // I-beams across x every 3 m, broken over the holes.
    for (let z = -16.5; z < 12; z += 3) {
      for (const r of subtractRects({ minX: -14.0, maxX: 17.6, minZ: z - 0.1, maxZ: z + 0.1 }, holes)) {
        const w = r.maxX - r.minX;
        const cx = (r.minX + r.maxX) / 2;
        mb.add(new THREE.BoxGeometry(w, 0.3, 0.02), k.rust, at(cx, (BEAM_UNDER + SLAB_UNDER) / 2, z));
        mb.add(new THREE.BoxGeometry(w, 0.025, 0.2), k.rust, at(cx, BEAM_UNDER + 0.012, z));
        mb.add(new THREE.BoxGeometry(w, 0.025, 0.2), k.rust, at(cx, SLAB_UNDER - 0.012, z));
      }
    }
    // Loose retaining rings hang over the grate at the audible brush point.
    // The loop at the edge of the lane can be skirted towards the basin.
    for (const x of [11.22, 12.06, 12.88]) {
      for (let i = 0; i < 11; i++) {
        mb.add(new THREE.TorusGeometry(0.039, 0.008, 5, 10), k.cream,
          at(x, BEAM_UNDER - 0.04 - i * 0.068, -2, 0, (i % 2) * Math.PI / 2));
      }
    }
    // The big blue main overhead along the grate route, with cream flange collars; a second along the apron.
    const main = (a: THREE.Vector3, c: THREE.Vector3, r: number): void => {
      mb.add(cylinderBetween(a, c, r, 18), k.navy);
      const len = a.distanceTo(c);
      for (let s = 0.6; s < len; s += 2.6) {
        const p = a.clone().lerp(c, s / len);
        const dir = c.clone().sub(a).normalize();
        mb.add(cylinderBetween(p.clone().addScaledVector(dir, -0.07), p.clone().addScaledVector(dir, 0.07), r + 0.06, 18), k.cream);
      }
    };
    main(new THREE.Vector3(13.8, -2.2, 11.6), new THREE.Vector3(13.8, -2.2, -10.0), 0.3);
    main(new THREE.Vector3(-0.2, -2.25, 7.6), new THREE.Vector3(13.5, -2.25, 7.6), 0.22);
    main(new THREE.Vector3(-0.1, -2.3, 7.4), new THREE.Vector3(-0.1, -2.3, -17.6), 0.18);
    // Wall-run small bore pipes along the apron's south wall and the oxygen room's north wall.
    for (const y of [-3.0, -2.75, -2.55]) {
      mb.add(cylinderBetween(new THREE.Vector3(-0.2, y, 8.38), new THREE.Vector3(7.5, y, 8.38), 0.04, 8), k.dark);
      mb.add(cylinderBetween(new THREE.Vector3(-9.8, y, -17.85), new THREE.Vector3(-1.6, y, -17.85), 0.045, 8), k.dark);
      mb.add(cylinderBetween(new THREE.Vector3(1.6, y, -17.85), new THREE.Vector3(13.8, y, -17.85), 0.045, 8), k.dark);
    }

    // 3. The three flights.
    buildFlight(mb, k, DESCENT, false);
    buildFlight(mb, k, ESCAPE, false);
    buildFlight(mb, k, CREATURE_RAMP, false);

    // 4. The root basin: an octagonal rim with a steel cap, black water, the collar in the ceiling and the roots.
    {
      const c = BASIN.cut;
      const cx = (BASIN.minX + BASIN.maxX) / 2;
      const cz = (BASIN.minZ + BASIN.maxZ) / 2;
      const hx = (BASIN.maxX - BASIN.minX) / 2;
      const hz = (BASIN.maxZ - BASIN.minZ) / 2;
      const oct: Array<[number, number]> = [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];
      for (let i = 0; i < 8; i++) {
        const a = oct[i]!;
        const z = oct[(i + 1) % 8]!;
        const pa: [number, number] = [cx + a[0], cz + a[1]];
        const pz: [number, number] = [cx + z[0], cz + z[1]];
        const len = Math.hypot(pz[0] - pa[0], pz[1] - pa[1]);
        const yaw = Math.atan2(pz[0] - pa[0], pz[1] - pa[1]) - Math.PI / 2;
        const m = at((pa[0] + pz[0]) / 2, LOWER_Y, (pa[1] + pz[1]) / 2, 0, yaw);
        mb.add(boxUv(len + 0.3, BASIN.rimHeight, 0.3, 1), k.concrete, m.clone().multiply(at(0, BASIN.rimHeight / 2, 0)));
        mb.add(rounded(len + 0.34, 0.06, 0.38, 0.02), k.steel, m.clone().multiply(at(0, BASIN.rimHeight + 0.03, 0)));
        for (let s = -len / 2 + 0.3; s < len / 2; s += 0.6) mb.add(new THREE.SphereGeometry(0.022, 6, 4), k.brass, m.clone().multiply(at(s, BASIN.rimHeight + 0.065, 0.12)));
      }
      const pool = new THREE.Shape(oct.map(([x, z]) => new THREE.Vector2(x, -z)));
      mb.add(new THREE.ShapeGeometry(pool), water, at(cx, LOWER_Y + BASIN.rimHeight - 0.1, cz, -Math.PI / 2));
      // The collar's underside: a steel drum flush with the slab, bolted, with a drip ring.
      mb.add(new THREE.CylinderGeometry(COLLAR.r + 0.2, COLLAR.r + 0.2, 0.4, 32, 1, true), k.rust, at(COLLAR.x, SLAB_UNDER - 0.2, COLLAR.z));
      mb.add(new THREE.TorusGeometry(COLLAR.r + 0.2, 0.07, 6, 40), k.dark, at(COLLAR.x, SLAB_UNDER - 0.4, COLLAR.z, Math.PI / 2));
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        mb.add(new THREE.BoxGeometry(0.06, 0.06, 0.06), k.brass, at(COLLAR.x + Math.sin(a) * (COLLAR.r + 0.24), SLAB_UNDER - 0.3, COLLAR.z + Math.cos(a) * (COLLAR.r + 0.24)));
      }
      // Thick roots: down from the collar, flaring out and into the water.
      const top = SLAB_UNDER - 0.35;
      const surface = LOWER_Y + BASIN.rimHeight - 0.1;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + hash(i + 3) * 0.3;
        const r0 = COLLAR.r * (0.3 + hash(i + 11) * 0.6);
        const r1 = Math.min(hx, hz) * (0.55 + hash(i + 19) * 0.4);
        const twist = (hash(i + 27) - 0.5) * 0.9;
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 5; s++) {
          const t = s / 5;
          const r = r0 + (r1 - r0) * t * t;
          const aa = a + twist * t;
          pts.push(new THREE.Vector3(COLLAR.x + Math.sin(aa) * r + (hash(i * 7 + s) - 0.5) * 0.25, top + (surface - 0.15 - top) * t, COLLAR.z + Math.cos(aa) * r + (hash(i * 13 + s) - 0.5) * 0.25));
        }
        mb.add(pipe(pts, 0.06 + hash(i + 33) * 0.1, 0.8, 7), rootMat);
      }
      // Fine hanging roots: a curtain of thin strands round the collar, ending above the water.
      for (let i = 0; i < 140; i++) {
        const a = hash(i + 401) * Math.PI * 2;
        const r = COLLAR.r * (0.4 + hash(i + 411) * 0.75);
        const x = COLLAR.x + Math.sin(a) * r;
        const z = COLLAR.z + Math.cos(a) * r;
        const len = 0.8 + hash(i + 421) * (top - surface - 0.3);
        mb.add(cylinderBetween(new THREE.Vector3(x, top + 0.05, z), new THREE.Vector3(x + (hash(i + 431) - 0.5) * 0.3, top - len, z + (hash(i + 441) - 0.5) * 0.3), 0.008 + hash(i + 451) * 0.01, 4), rootlet);
      }
      // Roots creeping along the ceiling from the collar, out over both routes.
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.2;
        const pts = [0, 1, 2, 3].map((s) => new THREE.Vector3(COLLAR.x + Math.sin(a) * (COLLAR.r + s * 1.4), SLAB_UNDER - 0.08 - hash(i + s) * 0.1, COLLAR.z + Math.cos(a) * (COLLAR.r + s * 1.4)));
        mb.add(pipe(pts, 0.04 + hash(i + 71) * 0.03, 1, 5), rootMat);
      }
    }

    // 5. Pumps: plinth, volute, motor with cooling fins, coupling guard, discharge up to the main, gauge and pilot lamp.
    const spinners: THREE.Object3D[] = [];
    for (const p of PUMPS) {
      const base = at(p.x, LOWER_Y, p.z);
      const on = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 => base.clone().multiply(at(x, y, z, rx, ry, rz));
      mb.add(boxUv(PUMP_FOOT.w, 0.35, PUMP_FOOT.d, 1), k.concrete, on(0, 0.175, 0));
      mb.add(rounded(PUMP_FOOT.w - 0.2, 0.12, PUMP_FOOT.d - 0.3, 0.02), k.dark, on(0, 0.41, 0));
      // Volute on the west (grate side), motor east.
      mb.add(new THREE.CylinderGeometry(0.48, 0.48, 0.42, 28), pumpGreen, on(-0.7, 0.95, 0, 0, 0, Math.PI / 2));
      mb.add(new THREE.TorusGeometry(0.42, 0.12, 10, 28), pumpGreen, on(-0.7, 0.95, 0, 0, Math.PI / 2));
      mb.add(cylinderBetween(new THREE.Vector3(-0.92, 0.95, 0), new THREE.Vector3(-1.2, 0.95, 0), 0.16, 14), pumpGreen, base);
      mb.add(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 18), k.cream, on(-1.2, 0.95, 0, 0, 0, Math.PI / 2));
      mb.add(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 24), pumpGreen, on(0.55, 0.85, 0, 0, 0, Math.PI / 2));
      for (let f = 0; f < 10; f++) mb.add(new THREE.BoxGeometry(0.75, 0.03, 0.74), k.dark, on(0.55, 0.52 + f * 0.065, 0));
      mb.add(rounded(0.4, 0.42, 0.4, 0.04), k.dark, on(0.0, 0.85, 0));
      mb.add(cylinderBetween(new THREE.Vector3(-0.7, 1.4, 0), new THREE.Vector3(-0.7, 2.25, 0), 0.14, 14), k.navy, base);
      mb.add(cylinderBetween(new THREE.Vector3(-0.7, 2.25, 0), new THREE.Vector3(-1.8, 2.25, 0), 0.14, 14), k.navy, base);
      for (const y of [1.45, 2.1]) mb.add(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 16), k.cream, on(-0.7, y, 0));
      mb.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16), k.brass, on(-0.7, 1.7, -0.19, Math.PI / 2));
      mb.add(new THREE.CircleGeometry(0.085, 16), k.cream, on(-0.7, 1.7, -0.22, 0, Math.PI));
      mb.add(new THREE.SphereGeometry(0.04, 10, 8), pilot, on(0.55, 1.36, -0.3));
      // The coupling: a disc with bolts that turns while it runs.
      const spin = new THREE.Group();
      spin.applyMatrix4(on(0.0, 0.85, 0, 0, 0, Math.PI / 2));
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 6), k.steel);
      disc.position.y = 0.23;
      const fan = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.1), k.dark);
      fan.position.y = -0.48;
      spin.add(disc, fan);
      b.dynamic(spin);
      spinners.push(spin);
    }

    // 6. The filter band: tall housings with domed tops and pipework, the tunnel through its middle, the service gate.
    {
      const housing = (x0: number, x1: number): void => {
        // A cream casing with a teal band, its face toward the basin; cylinders standing proud of it.
        slab(mb, k.hull, x0, LOWER_Y, FILTER_BAND.minZ + 0.2, x1, SLAB_UNDER, FILTER_BAND.maxZ - 0.3);
        const n = Math.max(1, Math.floor((x1 - x0) / 1.4));
        for (let i = 0; i < n; i++) {
          const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
          // Flush with the band's faces, so nothing stands proud of its collider.
          for (const [z, face] of [[FILTER_BAND.maxZ - 0.5, -1], [FILTER_BAND.minZ + 0.5, 1]] as const) {
            mb.add(new THREE.CylinderGeometry(0.5, 0.5, 2.0, 24, 1, true), k.cream, at(x, LOWER_Y + 1.15, z));
            mb.add(new THREE.CylinderGeometry(0.52, 0.52, 0.18, 24), k.teal, at(x, LOWER_Y + 1.25, z));
            mb.add(new THREE.SphereGeometry(0.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), k.cream, at(x, LOWER_Y + 2.15, z));
            mb.add(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 24), k.dark, at(x, LOWER_Y + 0.2, z));
            mb.add(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), k.brass, at(x + 0.25, LOWER_Y + 1.6, z - face * 0.48, Math.PI / 2));
            mb.add(cylinderBetween(new THREE.Vector3(x, LOWER_Y + 2.55, z), new THREE.Vector3(x, SLAB_UNDER, z), 0.07, 10), k.dark);
          }
        }
      };
      housing(2.0, FILTER_TUNNEL.minX);
      housing(FILTER_TUNNEL.maxX, GATES.service.min[0]);
      housing(13.2, 17.6);
      // The tunnel: a box housing on four legs, its belly 1.32 m up, cables and a drip pan under it.
      const t = FILTER_TUNNEL;
      slab(mb, k.dark, t.minX, t.underside, FILTER_BAND.minZ + 0.05, t.maxX, t.underside + 0.12, FILTER_BAND.maxZ - 0.05, 1);
      slab(mb, k.hull, t.minX, t.underside + 0.12, FILTER_BAND.minZ + 0.2, t.maxX, SLAB_UNDER, FILTER_BAND.maxZ - 0.3);
      for (const x of [t.minX + 0.05, t.maxX - 0.05]) for (const z of [FILTER_BAND.minZ + 0.1, FILTER_BAND.maxZ - 0.1]) mb.add(new THREE.CylinderGeometry(0.07, 0.09, t.underside - LOWER_Y, 10), k.cream, at(x, (LOWER_Y + t.underside) / 2, z));
      for (const x of [t.minX + 0.05, t.maxX - 0.05]) for (const z of [FILTER_BAND.minZ + 0.1, FILTER_BAND.maxZ - 0.1]) mb.add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), k.dark, at(x, LOWER_Y + 0.025, z));
      for (let i = 0; i < 4; i++) {
        const z0 = FILTER_BAND.minZ + 0.2 + i * 0.6;
        mb.add(pipe([new THREE.Vector3(t.minX + 0.2, t.underside - 0.02, z0), new THREE.Vector3((t.minX + t.maxX) / 2, t.underside - 0.16 - hash(i) * 0.12, z0 + 0.2), new THREE.Vector3(t.maxX - 0.2, t.underside - 0.02, z0 + 0.3)], 0.018, 1, 5), k.dark);
      }
      mb.add(flat(t.maxX - t.minX - 0.1, FILTER_BAND.maxZ - FILTER_BAND.minZ, 2), water, at((t.minX + t.maxX) / 2, LOWER_Y + 0.008, (FILTER_BAND.minZ + FILTER_BAND.maxZ) / 2, -Math.PI / 2));
      // Bypass jambs and a header with a stencil.
      const bypass = new THREE.MeshStandardMaterial({ map: makeLabelTexture('FILTRATION', '◂ O2 ROOM ▸', '#c9cfc4', '#1d2326'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(0.9, 0.34), bypass, at(0.8, LOWER_Y + 2.3, FILTER_BAND.maxZ + 0.01));
      for (const x of [-0.4, 2.0]) mb.add(rounded(0.2, SLAB_UNDER - LOWER_Y, 0.3, 0.03), k.yellow, at(x, (LOWER_Y + SLAB_UNDER) / 2, FILTER_BAND.maxZ - 0.15));
      // The service gate's frame, the dead panel beside it, its lintel.
      const g = GATES.service;
      slab(mb, k.hull, g.min[0], LOWER_Y + 2.4, FILTER_BAND.minZ, g.max[0], SLAB_UNDER, FILTER_BAND.maxZ);
      for (const x of [g.min[0] - 0.06, g.max[0] + 0.06]) mb.add(rounded(0.14, 2.5, 0.4, 0.02), k.yellow, at(x, LOWER_Y + 1.25, (g.min[2] + g.max[2]) / 2));
      mb.add(rounded(0.34, 0.5, 0.12, 0.03), k.dark, at(g.max[0] + 0.35, LOWER_Y + 1.35, FILTER_BAND.maxZ + 0.02));
      mb.add(new THREE.PlaneGeometry(0.22, 0.14), panelLed, at(g.max[0] + 0.35, LOWER_Y + 1.45, FILTER_BAND.maxZ + 0.085));
      mb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), k.dark, at(g.max[0] + 0.35, LOWER_Y + 1.25, FILTER_BAND.maxZ + 0.09, Math.PI / 2));
    }
    // The service gate leaf, and the escape stairs' grille at their foot.
    const lowerGates = new Map<GateId, GateCtl>();
    const gateSolids = new Map<GateId, SolidRef>();
    const leaves: Array<[GateId, THREE.Group, THREE.Vector3]> = [];
    {
      const g = GATES.service;
      const leaf = grilleLeaf(k, g.max[0] - g.min[0], g.max[1] - g.min[1], 'rootworks:gate_service');
      leaf.position.set((g.min[0] + g.max[0]) / 2, LOWER_Y, (g.min[2] + g.max[2]) / 2);
      leaves.push(['service', leaf, new THREE.Vector3(g.max[0] - g.min[0] - 0.2, 0, 0)]);
      const e = GATES.escape;
      const leaf2 = grilleLeaf(k, e.max[0] - e.min[0], e.max[1] - e.min[1], 'rootworks:gate_escape');
      leaf2.position.set((e.min[0] + e.max[0]) / 2, LOWER_Y, (e.min[2] + e.max[2]) / 2);
      // It slides east into the oxygen room's north wall.
      leaves.push(['escape', leaf2, new THREE.Vector3(e.max[0] - e.min[0] + 0.1, 0, 0)]);
      const stencil = new THREE.MeshStandardMaterial({ map: makeLabelTexture('EMERGENCY EXIT', 'RELEASES ON ALARM', '#d8b02a', '#1a1a1a'), roughness: 0.6 });
      mb.add(new THREE.PlaneGeometry(1.1, 0.4), stencil, at(0, LOWER_Y + 2.55, e.max[2] + 0.03));
    }

    // 7. The oxygen room's dressing: a gas cylinder rack by the vessel, hose reels, drain grates, a puddle under the drip.
    {
      const cyl = new THREE.MeshStandardMaterial({ name: 'rw_cyl', color: 0x2f6e4a, roughness: 0.4, metalness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const x = -9.4 + i * 0.5;
        mb.add(lathe([[0, 0], [0.18, 0], [0.19, 0.04], [0.19, 1.25], [0.12, 1.38], [0.05, 1.42], [0, 1.43]], 18), cyl, at(x, LOWER_Y, -11.0, 0, i * 0.7));
        mb.add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), k.brass, at(x, LOWER_Y + 1.48, -11.0));
      }
      mb.add(rounded(2.1, 0.05, 0.5, 0.02), k.dark, at(-8.65, LOWER_Y + 0.025, -11.0));
      for (const y of [0.45, 1.0]) mb.add(new THREE.BoxGeometry(2.1, 0.05, 0.02), k.yellow, at(-8.65, LOWER_Y + y, -10.73));
      mb.add(flat(1.0, 0.6, 1), k.grate, at(4.0, LOWER_Y + 0.004, -14.0, -Math.PI / 2));
      mb.add(flat(0.8, 0.5, 1), k.grate, at(12.0, LOWER_Y + 0.004, 5.0, -Math.PI / 2));
      // The fall ends beside an extraction duct with a bent lower grille.
      const vent = new THREE.MeshBasicMaterial({ color: 0x070c10 });
      mb.add(new THREE.BoxGeometry(0.05, 1.55, 1.82), vent, at(-9.92, LOWER_Y + 1.02, -13.6));
      for (const z of [-14.54, -12.66]) mb.add(rounded(0.12, 1.68, 0.09, 0.02), k.dark, at(-9.85, LOWER_Y + 1.02, z));
      for (let i = 0; i < 10; i++) {
        const bend = Math.max(0, 1 - i / 5);
        mb.add(new THREE.BoxGeometry(0.095, 0.072, 1.82), k.hull, at(-9.84 + 0.09 * bend, LOWER_Y + 0.31 + i * 0.16, -13.6, -0.055 * bend, 0.09 * bend, 0.36));
      }
      // The breaker's alcove: a hazard stripe on the floor along the shield and a lit stencil.
      mb.add(new THREE.BoxGeometry(0.12, 0.01, BREAKER_SHIELD.max[2] - BREAKER_SHIELD.min[2] + 1.0), k.yellow, at(BREAKER_SHIELD.max[0] + 0.25, LOWER_Y + 0.006, (BREAKER_SHIELD.min[2] + BREAKER_SHIELD.max[2]) / 2));
    }

    // 8. Lamps (their slots follow in the room file's order) and the swinging work lamp.
    // Slot 0: the descent's wall lamp.
    cageLamp(mb, k, warm, 10.2, -2.35, 8.52, Math.PI);
    b.light([10.2, -2.45, 8.75], 'wall', 0, undefined, { embedded: true, emissive: warm });
    // Slot 1: the collar's pendant over the basin.
    mb.add(cylinderBetween(new THREE.Vector3(COLLAR.x + 0.6, SLAB_UNDER - 0.35, COLLAR.z + 1.2), new THREE.Vector3(COLLAR.x + 0.6, -2.35, COLLAR.z + 1.2), 0.012, 4), k.dark);
    cageLamp(mb, k, warm, COLLAR.x + 0.6, -2.5, COLLAR.z + 1.2, 0, true);
    // Clear the root mass. A grazing light across the filaments shows both edges of the bed.
    b.light([COLLAR.x + 1.6, -2.6, COLLAR.z + 1.45], 'pendant', 0, undefined, { embedded: true, emissive: warm, aim: [-0.64, -0.55, 0.5], cone: 80, fill: { share: 0.55, ahead: 0.75 } });
    // Slot 2: a fluorescent fitting over the pumps.
    mb.add(rounded(1.4, 0.08, 0.24, 0.02), k.dark, at(15.4, BEAM_UNDER - 0.04, -3.0, 0, Math.PI / 2));
    mb.add(new THREE.CylinderGeometry(0.032, 0.032, 1.3, 8), cold, at(15.4, BEAM_UNDER - 0.1, -3.0, Math.PI / 2));
    b.light([15.4, BEAM_UNDER - 0.2, -3.0], 'ceiling', Math.PI / 2, undefined, { embedded: true, emissive: cold });
    // Slot 3: the trench's wall lamp on the west bulkhead.
    cageLamp(mb, k, warm, -0.36, -2.6, -3.0, -Math.PI / 2);
    b.light([-0.1, -2.7, -3.0], 'wall', 0, undefined, { embedded: true, emissive: warm });
    // Slot 4: the work lamp over the tunnel, swinging from a hook on the beam.
    const jolt = newJolt();
    const workLamp = new THREE.Group();
    workLamp.name = 'rootworks:work_lamp';
    workLamp.position.set(...WORK_LAMP);
    const workMat = lamp('rw_work_lamp', 0xffd49a, 3.4);
    {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 4), k.dark);
      cable.position.y = -0.275;
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.16, 16, 1, true), k.yellow);
      hood.position.y = -0.6;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), workMat);
      bulb.position.y = -0.67;
      workLamp.add(cable, hood, bulb);
    }
    b.dynamic(workLamp);
    const workGlow = new THREE.Object3D();
    workGlow.position.y = -0.72;
    workLamp.add(workGlow);
    b.light([WORK_LAMP[0], WORK_LAMP[1] - 0.72, WORK_LAMP[2]], 'pendant', 0, undefined, { embedded: true, emissive: workMat, follow: workGlow });
    // Slot 5: the oxygen room's blue survey lamp.
    mb.add(rounded(0.5, 0.2, 0.5, 0.04), k.dark, at(3.0, BEAM_UNDER - 0.1, -14.0));
    mb.add(new THREE.CircleGeometry(0.18, 20), cold, at(3.0, BEAM_UNDER - 0.21, -14.0, Math.PI / 2));
    b.light([3.0, BEAM_UNDER - 0.3, -14.0], 'ceiling', 0, undefined, { embedded: true, emissive: cold, aim: [-0.35, -1, 0.1] });
    // Slot 6: the vessel's red beacon off its east end (the beacon, its rod and the sign box are the tank piece's).
    b.light([VESSEL.x + VESSEL.length / 2 + 0.35, VESSEL.axisY + 0.95, VESSEL.z], 'emergency', 0, undefined, { embedded: true, emissive: red });
    // Slot 7: the cage lamp by the service gate's oxygen-room side.
    cageLamp(mb, k, warm, 13.86, -2.6, -12.2, -Math.PI / 2);
    b.light([13.6, -2.7, -12.2], 'wall', 0, undefined, { embedded: true, emissive: warm });
    // Slot 8: the escape stairs' lamp.
    cageLamp(mb, k, warm, 1.18, -1.1, -21.5, -Math.PI / 2);
    b.light([1.0, -1.2, -21.5], 'wall', 0, undefined, { embedded: true, emissive: warm });
    // Slot 9: the vessel's fire (cons_tank_glow), out until the blast; it follows the flames' place in front of the vessel.
    const fireAt = new THREE.Object3D();
    fireAt.name = 'rootworks:tank_fire_light';
    fireAt.position.set(VESSEL.x, LOWER_Y + 1.2, VESSEL.z + 2.0);
    b.dynamic(fireAt);
    b.light([VESSEL.x, LOWER_Y + 1.2, VESSEL.z + 2.0], 'ceiling', 0, undefined, { follow: fireAt, aim: [0.4, -0.5, 0.75], cone: 70, fill: { share: 0.5, ahead: 1 }, optics: { near: 0.5, decay: 1.3, penumbra: 0.35 } });
    // Slot 10: the apron's ceiling lamp by the stair foot.
    mb.add(rounded(1.4, 0.08, 0.24, 0.02), k.dark, at(13.0, BEAM_UNDER - 0.04, 5.0));
    mb.add(new THREE.CylinderGeometry(0.032, 0.032, 1.3, 8), cold, at(13.0, BEAM_UNDER - 0.1, 5.0, 0, 0, Math.PI / 2));
    b.light([13.0, BEAM_UNDER - 0.2, 5.0], 'ceiling', 0, undefined, { embedded: true, emissive: cold });
    // Slot 11: the apron's west wall lamp.
    cageLamp(mb, k, warm, -0.36, -2.6, 5.0, -Math.PI / 2);
    b.light([-0.1, -2.7, 5.0], 'wall', 0, undefined, { embedded: true, emissive: warm });

    const built = mb.build('rootworks_lower');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material === water) {
        o.castShadow = false;
        o.receiveShadow = true;
      }
      if (o instanceof THREE.Mesh && o.material === rootlet) o.castShadow = false;
      o.userData.dynamic = true;
    });
    b.dynamic(built);

    // Cool spill under the filter plinth, behind the listening face, and
    // the oxygen manifold's inspection light over the valve.
    // Slots 12 and 13 are after the apron fittings.
    b.light([7.45, -3.55, -11.28], 'wall', 0, undefined, { embedded: true, aim: [-0.35, -0.35, 0.8], cone: 74, fill: true });
    b.light([-3.6, -2.45, -11.21], 'wall', 0, undefined, { embedded: true, aim: [-0.42, -0.6, -0.8], cone: 78, fill: true });

    // Colliders, gates.
    for (const c of rootworksLowerCollision()) {
      const ref = b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
      if (c.gate) gateSolids.set(c.gate, ref);
    }
    for (const [id, leaf, slide] of leaves) {
      b.dynamic(new THREE.Group().add(leaf));
      lowerGates.set(id, gateControl(leaf, slide, gateSolids.get(id)!));
    }

    // Pumps: running at load; they coast down over about six seconds when stopped, one after another.
    let running = true;
    const speed = PUMPS.map(() => 1);
    let latchLive = false;
    const resetAll = (): void => {
      for (const g of lowerGates.values()) g.set(false, true);
      running = true;
      speed.fill(1);
      latchLive = false;
      panelLed.emissiveIntensity = 0;
      pilot.emissiveIntensity = 2.4;
      jolt.angle = 0;
      jolt.vel = 0;
    };
    b.on('rootworks:gate', (payload) => {
      const id = (payload as { id?: string } | undefined)?.id as GateId | undefined;
      const g = id ? lowerGates.get(id) : undefined;
      g?.set(flag(payload, 'open') === true, isInstant(payload));
    });
    b.on('rootworks:pumps', (payload) => {
      running = flag(payload, 'running') !== false;
      if (isInstant(payload)) speed.fill(running ? 1 : 0);
    });
    b.on('rootworks:latch', (payload) => {
      latchLive = flag(payload, 'live') !== false;
      panelLed.emissiveIntensity = latchLive ? 2.6 : 0;
    });
    b.on('rootworks:lamp', (payload) => {
      const v = (payload as { swing?: number } | undefined)?.swing;
      joltSwing(jolt, typeof v === 'number' ? v : 0.8);
    });
    b.on('level:reset', resetAll);
    b.tick((t, dt) => {
      for (const g of lowerGates.values()) g.tick(dt);
      // The work lamp swings about the beam (x), and a little about z, as a knock dies away.
      const swing = advanceJolt(jolt, t, 2.4);
      workLamp.rotation.x = swing;
      workLamp.rotation.z = swing * 0.35;
      let lit = 0;
      speed.forEach((s, i) => {
        // Staggered: the first pump goes first, the last a second and a half after it.
        const delay = running ? 0 : i * 1.5;
        const target = running ? 1 : 0;
        const rate = running ? dt / 2 : t > 0 ? dt / (6 + delay) : 0;
        speed[i] = target > s ? Math.min(1, s + rate) : Math.max(0, s - rate);
        spinners[i]!.rotation.y += speed[i]! * dt * 40;
        lit += speed[i]!;
      });
      pilot.emissiveIntensity = 2.4 * Math.min(1, lit / PUMPS.length + 0.001) * (running || flashingState.reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 7));
    });

    // Nav points over the lower floor and down each flight (the fallback graph; the navmesh reads the colliders).
    for (const z of LOWER_ZONES) {
      if (z.id === 'tunnel') continue;
      for (let x = z.minX + 0.6; x <= z.maxX - 0.6; x += 1.6) for (let zz = z.minZ + 0.6; zz <= z.maxZ - 0.6; zz += 1.6) b.nav(x, zoneY(z), zz);
    }
    for (const f of FLIGHTS) for (let u = 0.2; u < f.run; u += 1.0) {
      const p = flightPoint(f, u);
      b.nav(p[0], p[1], p[2]);
    }
    return b.build();
  },
};

export const ROOTWORKS_PIECES: readonly PieceDef[] = [rootworksUpperPiece, rootworksLowerPiece];
