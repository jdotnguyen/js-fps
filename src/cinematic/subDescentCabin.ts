import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CABIN_HULL as HULL, CABIN_PORTHOLES as PORTHOLES, CABIN_VIEWPORT as VIEWPORT } from '../render/fx/personnelSub.ts';
import { rolledSteel, sheetUV } from './ep02Enamel.ts';
import { bowMark, canvasTexture, DIALS, hullNormal, hullPaint, instrumentPanel, padding, soundPowered, tagDecal, TEXTURE_MAX, TEXTURE_SMALL, tiled, treadPlate } from './subDescentTextures.ts';
import { badgeTexture, CARD, DETAILS, detailRegion, detailTextures, FOLDER, folderTexture, HALF_SHEET, MANIFEST, type Paper, PAPERS, paperTexture, SHEET } from './subDescentPapers.ts';

/**
 * The Sub Descent cabin (openspec ep02-sub-descent-cinematic D6, D7; sub-descent-scene "The setting and staging inside",
 * "The papers on the table", "Light in the cabin"): the passenger cabin of TAG's personnel sub, built in code (design.md
 * records why: no download of a licence-checked interior was available). A ribbed steel cylinder 3.6 m long. At its bow,
 * a wide rounded viewport in a thick frame, with the console under it carrying the instrument panels, and a padded
 * two-place front seat facing it, where Josh sits with the case beside him. Behind him, a bench along the hull with his
 * empty folder on it; two portholes on the other side, and aft of them a fold-down table with his papers fanned on it under
 * a small lamp; the hatch aft; cable runs, a grab rail and an overhead practical.
 * Outside is the ocean (subDescentOcean.ts), seen through the viewport and the portholes.
 *
 * Coordinates, metres: floor at y 0, the hull's axis along x at y 0.95, the bow at -x. Josh faces the bow (-x); his left
 * is +z, toward the portholes.
 */

export { HULL, PORTHOLES, VIEWPORT };
export { PORTHOLE_RADIUS } from '../render/fx/personnelSub.ts';
/** The rear bench along the -z wall, where his folder lies. */
export const BENCH = { seat: 0.46, front: -0.42, back: -0.96, from: 0.15, to: 1.4 } as const;
/** The front seat across the cabin, facing the viewport: its cushion's top, front and back edges, and its ends. */
export const FRONT_SEAT = { seat: 0.46, front: -1.02, back: -0.56, from: -0.69, to: 0.61, backrestTop: 1.02 } as const;
/** The console under the viewport: its front edge (toward Josh), its top at the front and at the bulkhead, its width and underside. */
export const CONSOLE = { front: -1.4, topFront: 0.9, topBack: 0.98, half: 0.62, underside: 0.56 } as const;
/** The console top's rise toward the viewport, radians: what the phone lies on. */
export const CONSOLE_SLOPE = Math.atan2(CONSOLE.topBack - CONSOLE.topFront, CONSOLE.front - HULL.from);
/** The console's height at `x`, along its slanted top. */
export function consoleTop(x: number): number {
  return CONSOLE.topFront + (CONSOLE.topBack - CONSOLE.topFront) * ((CONSOLE.front - x) / (CONSOLE.front - HULL.from));
}
/** Holes cut in the shell for the portholes; their frames cover the cut's ragged edge. */
const HOLE = 0.19;
const FRAME = { inner: 0.17, outer: 0.29 } as const;
/** Where the hull's frames stand along it: clear of every porthole's frame. */
export const RIB_STATIONS = [-1.62, -0.3, 0.85, 1.32] as const;
/**
 * The table the papers lie on (the user's note, 2026-12-03: "fanned out in a half circle on a table, somewhat dim light
 * shining on it"): a half-round leaf folded down from the hull on the portholes' side, aft of the rear porthole, its
 * straight edge along the hull and its round edge toward the aisle. Centre of the straight edge, its top's height, radius
 * and thickness.
 */
export const TABLE = { x: 1.0, wallZ: 1.1, top: 0.72, radius: 0.72, thickness: 0.03 } as const;
/**
 * The fan: the sheets laid in a half circle round a point near the table's round edge, each pointing out from it, their
 * centres `radius` from it; each sheet's direction in degrees from aft (+x) round toward the hull (+z) to the bow. Seen
 * from the aisle the aft end is on the left: the two rejections at that edge, then his offer, the report, the circular,
 * Voss's email, and the notice on top at the bow end. Each lies over the right edge of the one before.
 */
export const FAN = {
  centre: [1.0, 0.63],
  radius: 0.3,
  angles: { rejectHalvard: 8, rejectNorthern: 30, letter: 54, report: 80, circular: 106, email: 134, notice: 164 },
} as const;
export type FannedSheet = keyof typeof FAN.angles;
export type DossierPiece = FannedSheet | 'folder' | 'badge';
/** Where a flat piece lies: on the bench or the table, its centre, its turn (radians) and its layer. */
export interface Place {
  on: 'bench' | 'table';
  x: number;
  z: number;
  yaw: number;
  layer: number;
}
/**
 * Each piece's place (D6). A sheet's top points away from the fan's centre; a higher layer lies over a lower where they
 * overlap. The folder he took them from lies open and empty on the bench; his badge lies on the table in front of the fan,
 * turned to the aisle.
 */
export const DOSSIER: Readonly<Record<DossierPiece, Place>> = {
  folder: { on: 'bench', x: 0.55, z: -0.7, yaw: 0.06, layer: 0 },
  ...(Object.fromEntries(
    (Object.entries(FAN.angles) as Array<[FannedSheet, number]>).map(([id, degrees], i) => {
      const a = THREE.MathUtils.degToRad(degrees);
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      return [id, { on: 'table', x: FAN.centre[0] + dx * FAN.radius, z: FAN.centre[1] + dz * FAN.radius, yaw: Math.atan2(-dx, -dz), layer: i + 1 }];
    }),
  ) as Record<FannedSheet, Place>),
  badge: { on: 'table', x: 0.93, z: 0.48, yaw: Math.PI - 0.3, layer: 9 },
};
/** Height of a piece over what it lies on: a layer's step keeps overlapping sheets apart without a visible gap. */
export const dossierHeight = (place: Pick<Place, 'on' | 'layer'>): number => (place.on === 'bench' ? BENCH.seat : TABLE.top) + 0.0015 + place.layer * 0.0009;
/** The manifest's clipboard on the console, beside the phone (to Josh's left): its centre on the console's top, and its turn. */
export const MANIFEST_AT = { x: -1.6, z: 0.34, yaw: 0.12 } as const;
const CLIPBOARD = { width: 0.165, length: 0.235, thickness: 0.004 } as const;
/** How far the instrument panel's face stands above the console's top. */
const PANEL_PROUD = 0.012;

/**
 * The cabin's light (D7, revised with the rework). The warm key is the instrument panel's, from the console onto Josh;
 * the cold spill comes back through the viewport from the lamps' beams; the overhead practical, the panel's own glow and
 * the reading light's dim pool over the case fill without shadows. The docking light is the moon pool's floodlight, which
 * the stage moves down through the viewport and across his face in the last shot (dark until then). The key and the
 * docking light are the only two that cast shadows.
 */
export const CABIN_LIGHT = {
  key: { colour: 0xffb46a, candela: 2.2, angle: 0.62, penumbra: 0.7, at: [-1.48, 1.0, 0.14], aim: [-0.76, 1.2, 0.2] },
  spill: { colour: 0x8fb8ff, candela: 0.7, angle: 0.9, penumbra: 1, at: [-1.72, 1.34, 0], aim: [0.4, 1.25, 0] },
  /** Over the gap between the seat and the bench: the aisle's light, and a rim on the back of his head. */
  overhead: { colour: 0xffc98a, candela: 2, at: [0.35, 1.95, -0.15] },
  panelGlow: { colour: 0xffca83, candela: 0.21, at: [-1.38, 1.22, -0.09] },
  /** The lamp over the table, no shadows: a dim, warm pool on the fanned papers, dark round it. */
  table: { colour: 0xffc98e, candela: 2.4, angle: 0.62, penumbra: 0.85, at: [1.0, 1.58, 1.0], aim: [1.0, 0.72, 0.72] },
  /** A small fitting on the hull over the seat, no shadows: the dim pool the case lies in. */
  reading: { colour: 0xffd9a8, candela: 10, angle: 0.38, penumbra: 0.9, at: [-0.8, 1.92, -0.52], aim: [-0.8, 0.5, -0.36] },
  /** Soft-edged (revised after the second watch): his face rises out of the dark rather than a hard line running down it. */
  docking: { colour: 0xe8f4ff, candela: 24, angle: 0.2, penumbra: 0.8 },
  hemisphere: { sky: 0x6a7a90, ground: 0x18120c, intensity: 0.08 },
} as const;
/**
 * The docking light's travel through the last shot (D7, revised after the second watch): it sinks a little with the
 * sub's rise, and its aim runs down him from over his head, across his face and on down his chest, so its soft lower
 * edge comes in at his brow and runs down to his chin, and its upper edge then follows, leaving his face dark again
 * (revised after the user's watch, 2026-12-03; `DOCKING_LIGHT` times it). It stays between 2.2 and 2.15 m: low enough
 * that its light through the viewport's top edge reaches his brow, high enough that the edge shades everything over
 * his head, so none of it falls on the hull above or behind him first (at 2.55 m the edge shaded his brow; sunk to
 * 1.85 m it let light over his head onto the aft hull).
 * Cabin coordinates; `setDocking` moves it.
 */
export const DOCKING_TRAVEL = {
  from: [-4.6, 2.2, 0.2],
  to: [-4.55, 2.15, 0.2],
  aimFrom: [-0.8, 2.05, 0.2],
  aimTo: [-0.8, 0.32, 0.2],
} as const;
const DOCKING_PATH = {
  from: new THREE.Vector3(...DOCKING_TRAVEL.from),
  to: new THREE.Vector3(...DOCKING_TRAVEL.to),
  aimFrom: new THREE.Vector3(...DOCKING_TRAVEL.aimFrom),
  aimTo: new THREE.Vector3(...DOCKING_TRAVEL.aimTo),
} as const;

/**
 * The most light his face takes in the last shot before the docking light reaches his brow, on `lightAt`'s scale: a
 * silhouette (sub-descent-scene "It ends on his face"). The panel key at docking power gave it about 0.24 and the spill
 * 0.41; the docking light, once on it, about 1.5.
 */
export const FACE_DARK = 0.05;

/** Whether the viewport's clear opening, through the bulkhead and its frame, is open at (`y`, `z`). */
export function inViewport(y: number, z: number): boolean {
  const hw = VIEWPORT.width / 2;
  const hh = VIEWPORT.height / 2;
  const r = VIEWPORT.radius;
  const dz = Math.abs(z);
  const dy = Math.abs(y - VIEWPORT.y);
  if (dz > hw || dy > hh) return false;
  const cz = dz - (hw - r);
  const cy = dy - (hh - r);
  return cz <= 0 || cy <= 0 || cz * cz + cy * cy <= r * r;
}

/** Whether a straight line from `from`, outside the bow, to `to`, in the cabin, passes the viewport's opening. */
export function throughViewport(from: THREE.Vector3, to: THREE.Vector3): boolean {
  for (const x of [HULL.from, HULL.from + VIEWPORT.depth]) {
    const u = (x - from.x) / (to.x - from.x);
    if (u < 0 || u > 1) return false;
    if (!inViewport(from.y + (to.y - from.y) * u, from.z + (to.z - from.z) * u)) return false;
  }
  return true;
}

const smoothstep = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const luminance = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/**
 * One light's direct light on a surface at `point` facing `normal` (or facing the light, without one), as three.js's
 * shaders reckon it, without shadows: the colour's luminance times the intensity, the distance's falloff and cut-off,
 * the spot's cone and penumbra, and the angle of incidence. A hemisphere light gives its blend for the normal.
 */
export function directLight(light: THREE.Light, point: THREE.Vector3, normal: THREE.Vector3 | null): number {
  if ((light as THREE.HemisphereLight).isHemisphereLight) {
    const h = light as THREE.HemisphereLight;
    const w = normal ? 0.5 * normal.y + 0.5 : 0.5;
    return luminance(h.groundColor.clone().lerp(h.color, w)) * h.intensity;
  }
  const spot = (light as THREE.SpotLight).isSpotLight ? (light as THREE.SpotLight) : null;
  const lamp = light as THREE.PointLight | THREE.SpotLight;
  if (!spot && !(light as THREE.PointLight).isPointLight) return 0;
  light.updateMatrixWorld();
  const at = light.getWorldPosition(new THREE.Vector3());
  const toLight = at.sub(point);
  const d = toLight.length();
  toLight.divideScalar(d);
  let falloff = 1 / Math.max(d ** lamp.decay, 0.01);
  if (lamp.distance > 0) falloff *= Math.max(0, 1 - (d / lamp.distance) ** 4) ** 2;
  let cone = 1;
  if (spot) {
    spot.target.updateMatrixWorld();
    const axis = spot.target.getWorldPosition(new THREE.Vector3()).sub(spot.getWorldPosition(new THREE.Vector3())).normalize();
    cone = smoothstep(Math.cos(spot.angle), Math.cos(spot.angle * (1 - spot.penumbra)), -toLight.dot(axis));
  }
  const incidence = normal ? Math.max(0, normal.dot(toLight)) : 1;
  return luminance(light.color) * light.intensity * falloff * cone * incidence;
}

/** Shadow maps for the two casters (D7: at most two). */
const SHADOW = { size: 1024, radius: 4, bias: -0.0004 } as const;

type Point = readonly [number, number, number];

/** A point on the hull's inside at angle `a` (0 toward +z, rising toward +y) and `x` along it, `inset` in from the skin. */
export function hullPoint(x: number, a: number, inset = 0): THREE.Vector3 {
  const r = HULL.radius - inset;
  return new THREE.Vector3(x, HULL.axisY + r * Math.sin(a), r * Math.cos(a));
}

/** The angle at which the hull meets the floor on the +z side; the -z side meets it at pi minus this. */
const FLOOR_ANGLE = Math.asin(-HULL.axisY / HULL.radius);

/** The angle and height of a porthole's centre on the hull. */
function portholeAngle(y: number): number {
  return Math.asin((y - HULL.axisY) / HULL.radius);
}

/** Where a porthole is: its centre on the skin, and the way it faces into the cabin. */
export function portholeFrame(i: number): { centre: THREE.Vector3; inward: THREE.Vector3 } {
  const p = PORTHOLES[i]!;
  const a = portholeAngle(p.y);
  const centre = hullPoint(p.x, a);
  const inward = new THREE.Vector3(0, -Math.sin(a), -Math.cos(a));
  return { centre, inward };
}

/** The inside of the hull: a grid over its arc, with the portholes' holes left out, its normals toward the axis. */
function shellGeometry(): THREE.BufferGeometry {
  const dx = 0.06;
  const da = 0.05;
  const nx = Math.round((HULL.to - HULL.from) / dx);
  const a0 = FLOOR_ANGLE;
  const a1 = Math.PI - FLOOR_ANGLE;
  const na = Math.round((a1 - a0) / da);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= na; j++) {
    const a = a0 + ((a1 - a0) * j) / na;
    for (let i = 0; i <= nx; i++) {
      const x = HULL.from + ((HULL.to - HULL.from) * i) / nx;
      const p = hullPoint(x, a);
      positions.push(p.x, p.y, p.z);
      normals.push(0, -Math.sin(a), -Math.cos(a));
      uvs.push(x / 1.2, (a * HULL.radius) / 1.2);
    }
  }
  const holes = PORTHOLES.map((_, k) => portholeFrame(k).centre);
  const centre = new THREE.Vector3();
  for (let j = 0; j < na; j++) {
    for (let i = 0; i < nx; i++) {
      const a = a0 + ((a1 - a0) * (j + 0.5)) / na;
      const x = HULL.from + ((HULL.to - HULL.from) * (i + 0.5)) / nx;
      if (holes.some((h) => centre.copy(hullPoint(x, a)).distanceTo(h) < HOLE)) continue;
      const k = j * (nx + 1) + i;
      // Wound to face the axis.
      index.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

/** A curve along the hull's arc at `x`, `inset` in from the skin, between angles `a0` and `a1`. */
class ArcCurve extends THREE.Curve<THREE.Vector3> {
  private readonly x: number;
  private readonly inset: number;
  private readonly a0: number;
  private readonly a1: number;
  constructor(x: number, inset: number, a0: number, a1: number) {
    super();
    this.x = x;
    this.inset = inset;
    this.a0 = a0;
    this.a1 = a1;
  }
  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    return target.copy(hullPoint(this.x, this.a0 + (this.a1 - this.a0) * t, this.inset));
  }
}

/** A rounded rectangle centred on (`cx`, `cy`) in a shape's plane, `w` x `h` with corners of radius `r`. */
function roundedRect(path: THREE.Path, cx: number, cy: number, w: number, h: number, r: number): void {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = cy - h / 2;
  const y1 = cy + h / 2;
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
}

/**
 * A bulkhead closing the cylinder at `x`: a disc cut level with the floor, facing `facing` (+1: +x), with the viewport's
 * hole when `viewport` is set, reaching `rim` past the hull's skin. Built in shape space (z, y); the turn onto the bulkhead mirrors z, which the outline and
 * the hole, both even about z 0, do not mind.
 */
function bulkheadGeometry(x: number, facing: 1 | -1, viewport = false, rim = 0.02): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const segments = 48;
  for (let k = 0; k <= segments; k++) {
    const a = FLOOR_ANGLE + ((Math.PI - 2 * FLOOR_ANGLE) * k) / segments;
    const p = hullPoint(x, a, -rim);
    if (k === 0) shape.moveTo(p.z, p.y);
    else shape.lineTo(p.z, p.y);
  }
  shape.closePath();
  if (viewport) {
    const hole = new THREE.Path();
    roundedRect(hole, 0, VIEWPORT.y, VIEWPORT.width, VIEWPORT.height, VIEWPORT.radius);
    shape.holes.push(hole);
  }
  const g = new THREE.ShapeGeometry(shape, 12);
  g.rotateY(facing === 1 ? Math.PI / 2 : -Math.PI / 2);
  g.translate(x, 0, 0);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.2, uv.getY(i) / 1.2);
  return g;
}

/** Everything the cabin set made, for the stage. */
export interface CabinLights {
  key: THREE.SpotLight;
  spill: THREE.SpotLight;
  overhead: THREE.PointLight;
  crown: THREE.PointLight;
  bounce: THREE.SpotLight;
  panelGlow: THREE.PointLight;
  reading: THREE.SpotLight;
  table: THREE.SpotLight;
  docking: THREE.SpotLight;
}

export class CabinSet {
  readonly group = new THREE.Group();
  readonly lights: CabinLights;
  /** The cabin's lights, kept together and in the scene from the first frame to the last (D7): never hidden, only dimmed. */
  readonly rig = new THREE.Group();
  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly emissive: Array<{ material: THREE.MeshStandardMaterial; base: number }> = [];
  private readonly lightBase = new Map<THREE.Light, number>();

  constructor() {
    this.group.name = 'sub-cabin';

    // ---------------------------------------------------------------- materials
    const paint = this.standard({
      map: tiled(this.texture(TEXTURE_MAX, TEXTURE_MAX, hullPaint(false), 'sub-hull-paint'), 1, 1),
      roughnessMap: tiled(this.texture(TEXTURE_SMALL, TEXTURE_SMALL, hullPaint(true), 'sub-hull-rough', false), 1, 1),
      normalMap: tiled(this.texture(TEXTURE_SMALL, TEXTURE_SMALL, hullNormal, 'sub-hull-normal', false), 1, 1),
      roughness: 0.6,
      metalness: 0.55,
      normalScale: new THREE.Vector2(0.6, 0.6),
    });
    const ribPaint = this.standard({ color: 0x6e7378, map: paint.map, roughness: 0.5, metalness: 0.6 });
    const deck = this.standard({ map: tiled(this.texture(TEXTURE_SMALL, TEXTURE_SMALL, treadPlate, 'sub-deck'), 3, 1), roughness: 0.6, metalness: 0.65 });
    const pad = this.standard({ map: this.texture(TEXTURE_SMALL, TEXTURE_SMALL, padding, 'sub-padding'), roughness: 0.48, metalness: 0 });
    const gunmetal = this.standard({ color: 0x3b3f44, roughness: 0.42, metalness: 0.7 });
    const rail = this.standard({ color: 0x9aa1a6, roughness: 0.28, metalness: 0.85 });
    const cable = this.standard({ color: 0x1d1f22, roughness: 0.6, metalness: 0 });
    const cableRed = this.standard({ color: 0x6e1b16, roughness: 0.55, metalness: 0 });
    const panelWidth = CONSOLE.half * 2 - 0.08;
    const panelHeight = Math.hypot(CONSOLE.front - HULL.from, CONSOLE.topBack - CONSOLE.topFront) - 0.05;
    const panelFace = this.standard({
      map: this.texture(TEXTURE_MAX, TEXTURE_SMALL, instrumentPanel(false, panelWidth, panelHeight), 'sub-panel'),
      emissiveMap: this.texture(TEXTURE_MAX, TEXTURE_SMALL, instrumentPanel(true, panelWidth, panelHeight), 'sub-panel'),
      emissive: 0xffffff,
      emissiveIntensity: 0.82,
      roughness: 0.65,
      metalness: 0.12,
    });
    this.emissive.push({ material: panelFace, base: 0.82 });
    // Rough enough that the cabin's lamps are not mirrored in it as points of light outside.
    const glass = this.standard({ color: 0x9fb4c4, roughness: 0.4, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false });
    const viewportGlass = this.standard({ color: 0x9fb4c4, roughness: 0.4, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false });
    const lampGlow = this.standard({ color: 0x110c06, emissive: 0xffc27a, emissiveIntensity: 2.2, roughness: 0.4 });
    this.emissive.push({ material: lampGlow, base: 2.2 });
    const decal = (draw: Parameters<typeof canvasTexture>[2], w: number, h: number, seed: string): THREE.MeshStandardMaterial =>
      this.standard({ map: this.texture(w, h, draw, seed), transparent: true, roughness: 0.7, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

    // ---------------------------------------------------------------- the shell, deck and bulkheads
    this.mesh(shellGeometry(), paint, 'hull', true, true);
    const ribs: THREE.BufferGeometry[] = [];
    // Frames stand between the portholes, never across one.
    for (const x of RIB_STATIONS) {
      ribs.push(new THREE.TubeGeometry(new ArcCurve(x, 0.035, FLOOR_ANGLE + 0.02, Math.PI - FLOOR_ANGLE - 0.02), 40, 0.04, 4, false));
    }
    // Stringers along the hull, high on each side.
    for (const a of [0.55, Math.PI - 0.55, 1.35, Math.PI - 1.35]) {
      ribs.push(new THREE.TubeGeometry(new THREE.LineCurve3(hullPoint(HULL.from, a, 0.03), hullPoint(HULL.to, a, 0.03)), 8, 0.022, 4, false));
    }
    this.mesh(mergeGeometries(ribs)!, ribPaint, 'ribs', true, true);
    ribs.forEach((g) => g.dispose());

    const halfDeck = HULL.radius * Math.cos(FLOOR_ANGLE);
    const floor = new THREE.PlaneGeometry(HULL.to - HULL.from, halfDeck * 2).rotateX(-Math.PI / 2).translate(0, 0.002, 0);
    this.mesh(floor, deck, 'deck', false, true);
    // The bow bulkhead's rim runs 15 cm past the hull, out of sight: the docking light's highest rays skim the ceiling, and
    // through a rim flush with the hull they leaked past its shadow onto the aft bulkhead's top, a crescent over his head.
    const bow = rolledSteel('ps3-pressure-shell', '#736659');
    this.materials.push(bow);
    this.textures.push(bow.map!);
    const bulkhead = bulkheadGeometry(HULL.from, 1, true, 0.15);
    sheetUV(bulkhead, 2.7, new THREE.Vector3(HULL.from, HULL.axisY, 0));
    this.mesh(bulkhead, bow, 'bow-bulkhead', true, true);
    this.mesh(bulkheadGeometry(HULL.to, -1), paint, 'aft-bulkhead', true, true);

    // ---------------------------------------------------------------- the viewport (D6)
    // A thick frame round the hole, standing into the cabin, bolted; the acrylic just outside the bulkhead.
    const frameShape = new THREE.Shape();
    roundedRect(frameShape, 0, VIEWPORT.y, VIEWPORT.width + 2 * VIEWPORT.frame, VIEWPORT.height + 2 * VIEWPORT.frame, VIEWPORT.radius + VIEWPORT.frame);
    const inner = new THREE.Path();
    roundedRect(inner, 0, VIEWPORT.y, VIEWPORT.width, VIEWPORT.height, VIEWPORT.radius);
    frameShape.holes.push(inner);
    const frameGeometry = new THREE.ExtrudeGeometry(frameShape, { depth: VIEWPORT.depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 });
    frameGeometry.rotateY(Math.PI / 2).translate(HULL.from, 0, 0);
    sheetUV(frameGeometry, 1.52, new THREE.Vector3(-1.7, VIEWPORT.y, 0));
    this.mesh(frameGeometry, bow, 'viewport-frame', true, true);
    const bronze = this.standard({ color: 0x866347, roughness: 0.48, metalness: 0.46 });
    const enamel = rolledSteel('chipped-grips', '#cf9328', 512);
    this.materials.push(enamel);
    this.textures.push(enamel.map!);
    const fittingX = HULL.from + VIEWPORT.depth + 0.012;
    const rim = (inset: number): THREE.Path => {
      const path = new THREE.Path();
      roundedRect(path, 0, VIEWPORT.y, VIEWPORT.width + inset * 2, VIEWPORT.height + inset * 2, VIEWPORT.radius + inset);
      return path;
    };
    const gasket = (inset: number, radius: number): THREE.BufferGeometry => {
      const points = rim(inset).getPoints(12).map((p) => new THREE.Vector3(fittingX, p.y, -p.x));
      points.pop(); // The closed spline supplies the last span.
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 128, radius, 6, true);
    };
    this.mesh(gasket(0.007, 0.009), cable, 'viewport-seal', false, true);
    const bolts: THREE.BufferGeometry[] = [];
    const brass = [gasket(0.021, 0.003), gasket(0.081, 0.003)];
    // Follow the radiused corners at equal distances, including the long upper flange.
    for (const p of rim(0.055).getSpacedPoints(34).slice(1)) {
      bolts.push(new THREE.CylinderGeometry(0.011, 0.012, 0.013, 6).rotateZ(Math.PI / 2).translate(fittingX + 0.009, p.y, -p.x));
      brass.push(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 12).rotateZ(Math.PI / 2).translate(fittingX + 0.002, p.y, -p.x));
    }
    const handles: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const z = 0.743 * side;
      const grip = new THREE.CatmullRomCurve3([
        [0, -0.19], [0.15, -0.19], [0.205, -0.165], [0.21, -0.12],
        [0.21, 0.12], [0.205, 0.165], [0.15, 0.19], [0, 0.19],
      ].map(([x, y]) => new THREE.Vector3(HULL.from + x!, VIEWPORT.y + y!, z)));
      handles.push(new THREE.TubeGeometry(grip, 24, 0.019, 10));
      for (const y of [VIEWPORT.y - 0.19, VIEWPORT.y + 0.19]) {
        handles.push(new THREE.CylinderGeometry(0.043, 0.048, 0.022, 16).rotateZ(-Math.PI / 2).translate(HULL.from + 0.011, y, z));
        for (const dy of [-0.03, 0.03]) bolts.push(new THREE.CylinderGeometry(0.006, 0.006, 0.009, 6).rotateZ(Math.PI / 2).translate(HULL.from + 0.025, y + dy, z));
      }
      // Feed from the crown down past each handhold, then elbow into the side box.
      for (const a of [0.018, 0.08]) {
        const bend = new THREE.CatmullRomCurve3([
          [-1.76, 2.03, 0.18], [-1.76, 1.86, 0.53], [-1.76, 1.56, 0.85],
          [-1.76, 1.34, 0.94], [-1.73, 1.31, 1.0], [-1.46, 1.31, 1.035],
        ].map(([x, y, offset]) => new THREE.Vector3(x!, y! + a, offset! * side)));
        brass.push(new THREE.TubeGeometry(bend, 28, 0.014, 8));
        for (const t of [0.22, 0.5, 0.7, 0.87]) {
          const position = bend.getPointAt(t);
          const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bend.getTangentAt(t));
          bolts.push(new THREE.CylinderGeometry(0.02, 0.02, 0.024, 8).applyQuaternion(rotation).translate(...position.toArray()));
        }
      }
    }
    for (const grip of handles) sheetUV(grip, 1.6, new THREE.Vector3(-1.65, VIEWPORT.y, 0));
    this.batch(handles, enamel, 'bow-handholds');
    this.batch(brass, bronze, 'pressure-rings');
    this.batch(bolts, rail, 'viewport-bolts');
    const plate = decal(bowMark, 512, 96, 'ps3-bow');
    this.mesh(new THREE.PlaneGeometry(0.55, 0.103).rotateY(Math.PI / 2).translate(HULL.from + 0.003, 1.804, 0), plate, 'vessel-number', false, true);
    const paneShape = new THREE.Shape();
    roundedRect(paneShape, 0, VIEWPORT.y, VIEWPORT.width, VIEWPORT.height, VIEWPORT.radius);
    const pane = this.mesh(new THREE.ShapeGeometry(paneShape, 10).rotateY(Math.PI / 2).translate(HULL.from - 0.04, 0, 0), viewportGlass, 'viewport-glass', false, false);
    pane.renderOrder = 3;

    // ---------------------------------------------------------------- the console and its panels (D6)
    const profile = new THREE.Shape();
    profile.moveTo(HULL.from, CONSOLE.underside);
    profile.lineTo(CONSOLE.front, CONSOLE.underside);
    profile.lineTo(CONSOLE.front, CONSOLE.topFront);
    profile.lineTo(HULL.from, CONSOLE.topBack);
    profile.closePath();
    const consoleBody = new THREE.ExtrudeGeometry(profile, { depth: CONSOLE.half * 2, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }).translate(0, 0, -CONSOLE.half);
    this.mesh(consoleBody, gunmetal, 'console', true, true);
    this.mesh(new THREE.BoxGeometry(0.18, CONSOLE.underside, 1.0).translate(HULL.from + 0.09, CONSOLE.underside / 2, 0), gunmetal, 'console-pedestal', true, true);
    // A separate wedge carries the gauges. The port tray below Josh's hand stays level
    // with the phone. Keep the original enamel in panel space so the dials still register.
    const hinge = -panelHeight / 2;
    const split = 0.003;
    const tilt = 0.42;
    const onConsole = (g: THREE.BufferGeometry): THREE.BufferGeometry =>
      g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2).rotateZ(-CONSOLE_SLOPE)
        .translate((CONSOLE.front + HULL.from) / 2, (CONSOLE.topFront + CONSOLE.topBack) / 2 + PANEL_PROUD, 0);
    const onPanel = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
      g.computeBoundingBox();
      if (g.boundingBox!.getCenter(new THREE.Vector3()).x > split) {
        g.translate(0, -hinge, 0).rotateX(tilt).translate(0, hinge, 0);
      }
      return onConsole(g);
    };
    const wing = panelWidth / 2;
    const rack = 0.218;
    const wedge = new THREE.Shape();
    wedge.moveTo(hinge, -0.01);
    wedge.lineTo(hinge + rack * Math.cos(tilt), -0.01);
    wedge.lineTo(hinge + rack * Math.cos(tilt), rack * Math.sin(tilt) - 0.002);
    wedge.lineTo(hinge, -0.002);
    wedge.closePath();
    const hood = new THREE.ExtrudeGeometry(wedge, { depth: wing - split + 0.012, bevelEnabled: false })
      .rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(split - 0.006, 0, 0);
    this.mesh(onConsole(hood), gunmetal, 'gauge-hood', true, true);
    const wingFace = (from: number, to: number, depth: number): THREE.BufferGeometry => {
      const g = new THREE.PlaneGeometry(to - from, depth).translate((from + to) / 2, hinge + depth / 2, 0);
      const p = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / panelWidth + 0.5, p.getY(i) / panelHeight + 0.5);
      return onPanel(g);
    };
    this.batch([wingFace(-wing, split, panelHeight), wingFace(split, wing, rack)], panelFace, 'panel-face');
    // Place the raised bezels and toggle boots in the same local plane as the enamel markings.
    const rims: THREE.BufferGeometry[] = [];
    const switches: THREE.BufferGeometry[] = [];
    const lenses: THREE.BufferGeometry[] = [];
    const pointers: THREE.BufferGeometry[] = [];
    const bulbs: THREE.BufferGeometry[] = [];
    for (const x of [split + 0.004, 0.184, 0.348, 0.53, 0.575]) {
      switches.push(new THREE.BoxGeometry(0.006, rack, 0.01).translate(x, hinge + rack * 0.5, 0));
    }
    for (const [x, y, r, , reading] of DIALS) {
      // The dial markings lie below a real spindle, needle and shallow glass crown.
      const needle = new THREE.BoxGeometry(0.0025, r * 1.03, 0.001)
        .translate(0, r * 0.355, 0.002).rotateZ(-(reading - 0.5) * 4.7);
      pointers.push(needle.translate(x, -y, 0));
      rims.push(new THREE.CylinderGeometry(0.005, 0.006, 0.005, 14).rotateX(Math.PI / 2).translate(x, -y, 0.004));
      switches.push(new THREE.TorusGeometry(r - 0.005, 0.002, 5, 30).translate(x, -y, 0.006));
      lenses.push(new THREE.SphereGeometry(r - 0.004, 28, 6, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.058, 1).rotateX(Math.PI / 2).translate(x, -y, 0.007));
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * (0.25 + 0.5 * i);
        rims.push(new THREE.CylinderGeometry(0.003, 0.004, 0.004, 6).rotateX(Math.PI / 2)
          .translate(x + Math.cos(a) * (r + 0.012), -y + Math.sin(a) * (r + 0.012), 0.002));
      }
      rims.push(new THREE.TorusGeometry(r, 0.005, 6, 32).translate(x, -y, 0.005));
      switches.push(new THREE.CylinderGeometry(r + 0.002, r + 0.009, 0.008, 32, 1, true).rotateX(Math.PI / 2).translate(x, -y, 0.004));
    }
    for (const x of [-0.182, -0.015, 0.187, 0.35, 0.52, 0.565]) {
      for (const y of [0.015, -0.158]) rims.push(new THREE.CylinderGeometry(0.004, 0.005, 0.003, 6).rotateX(Math.PI / 2).translate(x, y, 0.002));
    }
    for (const x of [-0.171, 0.044, 0.09, 0.136, 0.228, 0.267, 0.306, 0.39, 0.435, 0.48]) {
      rims.push(new THREE.TorusGeometry(0.013, 0.003, 5, 14).translate(x, -0.148, 0.005));
      if (x < 0.2) bulbs.push(new THREE.SphereGeometry(0.012, 12, 6).translate(x, -0.148, 0.005));
      else {
        switches.push(new THREE.CylinderGeometry(0.009, 0.012, 0.018, 8).rotateX(Math.PI / 2).translate(x, -0.148, 0.009));
        rims.push(new THREE.CylinderGeometry(0.004, 0.002, 0.024, 6).rotateX(x === 0.267 ? 2 : 1.1).translate(x, -0.148, 0.024));
      }
    }
    for (const g of [...rims, ...switches, ...bulbs, ...lenses, ...pointers]) onPanel(g);
    this.batch(lenses, viewportGlass, 'gauge-lenses');
    const pointer = this.standard({ color: 0xec9a42, roughness: 0.5, emissive: 0xff922b, emissiveIntensity: 0.6 });
    this.emissive.push({ material: pointer, base: 0.6 });
    this.batch(pointers, pointer, 'gauge-needles');
    const telltale = this.standard({ color: 0x9b1307, emissive: 0xff320a, emissiveIntensity: 0.94, roughness: 0.38 });
    this.emissive.push({ material: telltale, base: 0.94 });
    this.batch(rims, bronze, 'instrument-rims');
    this.batch(switches, cable, 'instrument-boots');
    this.batch(bulbs.slice(0, 2), telltale, 'red-telltales');
    this.batch(bulbs.slice(2), lampGlow, 'amber-telltales');
    // Side clusters on the hull either side of the bow.
    // Forward pressure bay. Clamped conduits follow the curvature of the two
    // C-section ribs and turn down through glands on the port and starboard boxes.
    const channels: THREE.BufferGeometry[] = [];
    const intercom = this.standard({ map: this.texture(256, 56, soundPowered, 'intercom-label'), roughness: 0.6 });
    const services: THREE.BufferGeometry[] = [];
    const fixings: THREE.BufferGeometry[] = [];
    const iron: THREE.BufferGeometry[] = [];
    for (const x of [-1.71, -1.26]) {
      const arch = (inset: number, radius: number) =>
        new THREE.TubeGeometry(new ArcCurve(x, inset, -0.34, Math.PI + 0.34), 64, radius, 4);
      channels.push(arch(0.06, 0.065), arch(0.117, 0.054));
      for (const dx of [-0.034, 0.034]) iron.push(arch(0.142, 0.009).translate(dx, 0, 0));
      for (let i = -6; i <= 6; i++) {
        const a = Math.PI / 2 + i * 0.28;
        const p = hullPoint(x, a, 0.17);
        fixings.push(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6).rotateX(Math.PI / 2 - a).translate(...p.toArray()));
      }
    }
    for (const a of [0.09, 0.69, 0.95, 1.28, Math.PI - 0.09, Math.PI - 0.69, Math.PI - 0.95, Math.PI - 1.28]) {
      const rotation = Math.PI / 2 - a;
      const point = hullPoint(-1.4, a, 0.105);
      channels.push(new THREE.BoxGeometry(0.79, 0.076, 0.073).rotateX(rotation).translate(...point.toArray()));
      iron.push(new THREE.BoxGeometry(0.8, 0.018, 0.09).rotateX(rotation).translate(...hullPoint(-1.4, a, 0.145).toArray()));
    }
    for (const sign of [1, -1]) {
      const y = 1.312;
      const z = sign * 0.93;
      const box = new RoundedBoxGeometry(0.192, 0.283, 0.221, 2, 0.019).translate(-1.466, y, z);
      sheetUV(box, 2.5, new THREE.Vector3(-1.46, 1.2, 0));
      this.mesh(box, bow, 'intercom', true, true);
      channels.push(new THREE.BoxGeometry(0.018, 0.261, 0.194).translate(-1.365, y, z));
      this.mesh(new THREE.PlaneGeometry(0.098, 0.0214).rotateY(Math.PI / 2)
        .translate(-1.354, y - 0.107, z), intercom, 'intercom-label', false, true);
      for (const dy of [-0.109, 0.109]) for (const dz of [-0.076, 0.076]) {
        fixings.push(new THREE.CylinderGeometry(0.007, 0.009, 0.007, 6).rotateZ(-Math.PI / 2).translate(-1.353, y + dy, z + dz));
      }
      if (sign === 1) {
        services.push(new THREE.TorusGeometry(0.068, 0.006, 6, 28).rotateY(Math.PI / 2).translate(-1.351, y, z));
        iron.push(new THREE.CylinderGeometry(0.067, 0.067, 0.01, 28).rotateZ(Math.PI / 2).translate(-1.354, y, z));
        for (let j = -6; j <= 6; j++) {
          const l = 2 * Math.sqrt(0.066 ** 2 - (j * 0.01) ** 2);
          fixings.push(new THREE.BoxGeometry(0.007, 0.003, l).translate(-1.348, y + j * 0.01, z));
        }
      } else {
        for (let j = -3; j <= 3; j++) {
          iron.push(new THREE.BoxGeometry(0.01, 0.013, 0.115).translate(-1.355, y + j * 0.024, z));
          fixings.push(new THREE.BoxGeometry(0.012, 0.004, 0.118).rotateZ(-0.42).translate(-1.35, y + j * 0.024 + 0.007, z));
        }
      }
      for (const dx of [-0.035, 0.035]) {
        const x = -1.466 + dx;
        const duct = new THREE.CatmullRomCurve3([
          [-1.03, 0.72, 1.075], [x + 0.09, 0.72, 1.068], [x, 0.821, 1.04], [x, 1.02, 0.99],
          [x, 1.17, 0.93], [x, 1.448, 0.93], [x, 1.57, 0.892], [x, 1.854, 0.646],
          [x, 2.025, 0.354], [x, 2.058, 0.087],
        ].map(([u, v, w]) => new THREE.Vector3(u!, v!, w! * sign)));
        services.push(new THREE.TubeGeometry(duct, 42, 0.019, 8));
        for (const t of [0.1, 0.255, 0.595, 0.77, 0.9]) {
          const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), duct.getTangentAt(t));
          fixings.push(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 10).applyQuaternion(rot).translate(...duct.getPointAt(t).toArray()));
        }
        for (const at of [1.157, 1.467]) fixings.push(new THREE.CylinderGeometry(0.03, 0.03, 0.042, 6).translate(x, at, z));
      }
    }
    const lampX = -1.493;
    channels.push(new THREE.CylinderGeometry(0.106, 0.15, 0.131, 28).translate(lampX, 2.069, 0));
    this.mesh(new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      .translate(lampX, 2.006, 0), lampGlow, 'bow-lamp', false, false);
    for (const [r, y] of [[0.146, 2.006], [0.102, 1.953], [0.06, 1.91]] as const) {
      services.push(new THREE.TorusGeometry(r, 0.005, 6, 28).rotateX(Math.PI / 2).translate(lampX, y, 0));
    }
    for (let i = 0; i < 4; i++) {
      iron.push(new THREE.TorusGeometry(0.111, 0.004, 6, 16, Math.PI).rotateX(Math.PI).rotateY(i * Math.PI / 4).translate(lampX, 2.004, 0));
    }
    for (const g of channels) sheetUV(g, 2.4, new THREE.Vector3(-1.35, 1.05, 0));
    this.batch(channels, bow, 'pressure-ribs');
    this.batch(services, bronze, 'conduit');
    this.batch(fixings, rail, 'clamps');
    this.batch(iron, cable, 'intercom-grilles');

    // ---------------------------------------------------------------- the front seat (D6)
    const seatDepth = FRONT_SEAT.back - FRONT_SEAT.front;
    const seatWidth = FRONT_SEAT.to - FRONT_SEAT.from;
    const seatX = (FRONT_SEAT.front + FRONT_SEAT.back) / 2;
    const seatZ = (FRONT_SEAT.from + FRONT_SEAT.to) / 2;
    this.mesh(new RoundedBoxGeometry(seatDepth, 0.1, seatWidth, 3, 0.035).translate(seatX, FRONT_SEAT.seat - 0.05, seatZ), pad, 'front-seat', true, true);
    const backrestHeight = FRONT_SEAT.backrestTop - FRONT_SEAT.seat - 0.04;
    const backrest = new RoundedBoxGeometry(0.09, backrestHeight, seatWidth, 3, 0.035).translate(0, backrestHeight / 2, 0);
    backrest.rotateZ(-0.1);
    backrest.translate(FRONT_SEAT.back + 0.04, FRONT_SEAT.seat + 0.02, seatZ);
    this.mesh(backrest, pad, 'front-seat-back', true, true);
    const seatFrame = mergeGeometries([
      new THREE.BoxGeometry(seatDepth - 0.06, 0.04, seatWidth - 0.04).translate(seatX, FRONT_SEAT.seat - 0.12, seatZ),
      ...[FRONT_SEAT.from + 0.08, seatZ, FRONT_SEAT.to - 0.08].map((z) => new THREE.BoxGeometry(0.05, FRONT_SEAT.seat - 0.12, 0.05).translate(seatX + 0.08, (FRONT_SEAT.seat - 0.12) / 2, z)),
    ])!;
    this.mesh(seatFrame, gunmetal, 'front-seat-frame', true, true);

    // ---------------------------------------------------------------- the rear bench
    const benchLength = BENCH.to - BENCH.from;
    const benchX = (BENCH.to + BENCH.from) / 2;
    const benchDepth = BENCH.front - BENCH.back;
    this.mesh(new RoundedBoxGeometry(benchLength, 0.1, benchDepth, 3, 0.035).translate(benchX, BENCH.seat - 0.05, (BENCH.front + BENCH.back) / 2), pad, 'bench-seat', true, true);
    const back = new RoundedBoxGeometry(benchLength, 0.62, 0.09, 3, 0.035);
    back.rotateX(-0.12);
    back.translate(benchX, 0.86, BENCH.back - 0.06);
    this.mesh(back, pad, 'bench-back', true, true);
    const frame = mergeGeometries([
      new THREE.BoxGeometry(benchLength, 0.36, 0.03).translate(benchX, 0.18, BENCH.front - 0.03),
      new THREE.BoxGeometry(benchLength + 0.04, 0.035, 0.05).translate(benchX, 0.39, BENCH.front - 0.02),
      ...[BENCH.from + 0.05, benchX, BENCH.to - 0.05].map((x) => new THREE.BoxGeometry(0.04, 0.4, benchDepth).translate(x, 0.2, (BENCH.front + BENCH.back) / 2)),
    ])!;
    this.mesh(frame, gunmetal, 'bench-frame', true, true);

    // ---------------------------------------------------------------- the table the papers are fanned on, and its lamp
    // A half-round leaf on a hinge strip along the hull, held up by two folding stays to the wall; its edge banded in
    // steel. The lamp: a small shade on an arm from the hull over it.
    const leaf = new THREE.CylinderGeometry(TABLE.radius, TABLE.radius, TABLE.thickness, 48, 1, false, -Math.PI / 2, Math.PI);
    leaf.rotateY(Math.PI).translate(TABLE.x, TABLE.top - TABLE.thickness / 2, TABLE.wallZ);
    this.mesh(leaf, this.standard({ color: 0x3a342c, roughness: 0.62, metalness: 0.1 }), 'table', true, true);
    const band = new THREE.TorusGeometry(TABLE.radius, 0.008, 4, 48, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI);
    band.translate(TABLE.x, TABLE.top - TABLE.thickness / 2, TABLE.wallZ);
    const tableParts: THREE.BufferGeometry[] = [band, new THREE.BoxGeometry(TABLE.radius * 2, 0.04, 0.02).translate(TABLE.x, TABLE.top - 0.03, TABLE.wallZ + 0.01)];
    for (const dx of [-0.4, 0.4]) {
      const stay = new THREE.CylinderGeometry(0.008, 0.008, 0.36, 6).rotateX(-0.75).translate(TABLE.x + dx, TABLE.top - 0.16, TABLE.wallZ - 0.1);
      tableParts.push(stay);
    }
    this.mesh(mergeGeometries(tableParts)!, gunmetal, 'table-frame', true, true);
    tableParts.forEach((g) => g.dispose());
    const lampSpec = CABIN_LIGHT.table;
    const shade = mergeGeometries([
      new THREE.CylinderGeometry(0.035, 0.07, 0.08, 16, 1, true).translate(lampSpec.at[0], lampSpec.at[1] + 0.03, lampSpec.at[2]),
      new THREE.CylinderGeometry(0.009, 0.009, HULL.radius - Math.hypot(lampSpec.at[1] + 0.07 - HULL.axisY, lampSpec.at[2]) + 0.1, 6)
        .rotateX(Math.PI / 2)
        .translate(lampSpec.at[0], lampSpec.at[1] + 0.07, lampSpec.at[2] + 0.08),
    ])!;
    this.mesh(shade, gunmetal, 'table-lamp', true, false);
    this.mesh(new THREE.CircleGeometry(0.03, 12).rotateX(Math.PI / 2).translate(lampSpec.at[0], lampSpec.at[1] - 0.005, lampSpec.at[2]), lampGlow, 'table-lamp-bulb', false, false);
    this.buildDossier();
    this.buildManifest();

    // ---------------------------------------------------------------- the portholes
    const frames: THREE.BufferGeometry[] = [];
    const portBolts: THREE.BufferGeometry[] = [];
    PORTHOLES.forEach((_, k) => {
      const { centre, inward } = portholeFrame(k);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), inward);
      const place = (g: THREE.BufferGeometry, depth: number): THREE.BufferGeometry => g.applyQuaternion(turn).translate(centre.x + inward.x * depth, centre.y + inward.y * depth, centre.z + inward.z * depth);
      frames.push(place(new THREE.RingGeometry(FRAME.inner, FRAME.outer, 40, 1), 0.045));
      frames.push(place(new THREE.CylinderGeometry(FRAME.inner, FRAME.inner, 0.1, 40, 1, true).rotateX(Math.PI / 2), 0.0));
      frames.push(place(new THREE.TorusGeometry(FRAME.outer - 0.005, 0.012, 6, 40), 0.045));
      for (let b = 0; b < 12; b++) {
        const a = (b / 12) * Math.PI * 2;
        const r = (FRAME.inner + FRAME.outer) / 2 + 0.02;
        portBolts.push(place(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * r, Math.sin(a) * r, 0), 0.05));
      }
      const glassMesh = this.mesh(place(new THREE.CircleGeometry(FRAME.inner, 40), 0.0), glass, `porthole-${k}-glass`, false, false);
      glassMesh.renderOrder = 3;
    });
    this.mesh(mergeGeometries(frames)!, gunmetal, 'porthole-frames', true, true);
    this.mesh(mergeGeometries(portBolts)!, rail, 'porthole-bolts', false, true);
    frames.forEach((g) => g.dispose());
    portBolts.forEach((g) => g.dispose());

    // ---------------------------------------------------------------- the aft end: hatch and stencil
    const hatchAt = new THREE.Vector3(HULL.to - 0.03, 0.98, 0);
    const hatch = mergeGeometries([
      new THREE.CylinderGeometry(0.42, 0.42, 0.06, 40).rotateZ(Math.PI / 2),
      new THREE.TorusGeometry(0.44, 0.03, 6, 40).rotateY(Math.PI / 2),
      new THREE.TorusGeometry(0.14, 0.014, 6, 24).rotateY(Math.PI / 2).translate(-0.06, 0, 0),
      new THREE.BoxGeometry(0.02, 0.3, 0.02).translate(-0.06, 0, 0),
      new THREE.BoxGeometry(0.02, 0.02, 0.3).translate(-0.06, 0, 0),
    ])!.translate(hatchAt.x, hatchAt.y, hatchAt.z);
    this.mesh(hatch, gunmetal, 'hatch', true, true);
    const stencil = this.mesh(new THREE.PlaneGeometry(0.9, 0.3), decal(tagDecal('PERSONNEL SUBMERSIBLE PS-3\nMAX 4 PERSONS'), TEXTURE_SMALL, 160, 'sub-stencil'), 'aft-stencil', false, true);
    stencil.position.set(HULL.to - 0.035, 1.68, 0);
    stencil.rotation.y = -Math.PI / 2;
    // TAG marks on the wall over the bench and beside the portholes.
    const mark = decal(tagDecal(null), 256, 256, 'sub-tag');
    for (const [x, a] of [[1.0, Math.PI - 0.9], [-0.25, 0.5]] as const) {
      const m = this.mesh(new THREE.PlaneGeometry(0.26, 0.26), mark, 'tag-mark', false, true);
      m.position.copy(hullPoint(x, a, 0.005));
      m.lookAt(x, HULL.axisY, 0);
    }

    // ---------------------------------------------------------------- cables, conduits and the grab rail
    const runs: THREE.BufferGeometry[] = [];
    const reds: THREE.BufferGeometry[] = [];
    [1.42, 1.5, 1.6, 1.68].forEach((a, i) => {
      const sag = (x: number): number => 0.04 + 0.03 * Math.sin(((x - HULL.from) / 0.45) * Math.PI) ** 2;
      const points: THREE.Vector3[] = [];
      for (let x = HULL.from + 0.05; x <= HULL.to - 0.05; x += 0.15) points.push(hullPoint(x, a, sag(x) + i * 0.012));
      (i === 2 ? reds : runs).push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, i === 2 ? 0.012 : 0.016, 5, false));
    });
    this.mesh(mergeGeometries(runs)!, cable, 'cables', true, true);
    this.mesh(mergeGeometries(reds)!, cableRed, 'cable-red', true, true);
    runs.forEach((g) => g.dispose());
    reds.forEach((g) => g.dispose());
    const railA = Math.PI - 0.78;
    const railParts = [new THREE.TubeGeometry(new THREE.LineCurve3(hullPoint(-1.3, railA, 0.11), hullPoint(1.4, railA, 0.11)), 12, 0.016, 8, false)];
    for (const x of [-1.25, -0.2, 0.8, 1.35]) {
      railParts.push(new THREE.TubeGeometry(new THREE.LineCurve3(hullPoint(x, railA, 0.0), hullPoint(x, railA, 0.11)), 2, 0.01, 6, false));
    }
    this.mesh(mergeGeometries(railParts)!, rail, 'grab-rail', true, true);
    railParts.forEach((g) => g.dispose());

    // ---------------------------------------------------------------- the overhead practical and the reading light's fitting
    const lampAt = new THREE.Vector3(...CABIN_LIGHT.overhead.at);
    const cage = mergeGeometries([
      new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).translate(0, 0.07, 0),
      ...[0, 1, 2, 3].map((k) => new THREE.TorusGeometry(0.075, 0.005, 4, 16, Math.PI).rotateY((k * Math.PI) / 4).rotateZ(Math.PI)),
    ])!.translate(lampAt.x, lampAt.y + 0.02, lampAt.z);
    this.mesh(cage, gunmetal, 'lamp-cage', true, false);
    this.mesh(new THREE.SphereGeometry(0.065, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(lampAt.x, lampAt.y + 0.06, lampAt.z), lampGlow, 'lamp-dome', false, false);
    const readAt = new THREE.Vector3(...CABIN_LIGHT.reading.at);
    this.mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.05, 12).translate(readAt.x, readAt.y + 0.02, readAt.z), gunmetal, 'reading-fitting', false, false);
    this.mesh(new THREE.CircleGeometry(0.03, 12).rotateX(Math.PI / 2).translate(readAt.x, readAt.y - 0.006, readAt.z), lampGlow, 'reading-lens', false, false);

    // Small dressing: a fire extinguisher by the hatch and an oxygen bottle strapped to the aft bulkhead.
    const bottle = (at: Point, height: number, radius: number, colour: number, name: string): void => {
      const m = this.standard({ color: colour, roughness: 0.4, metalness: 0.3 });
      this.mesh(new THREE.CapsuleGeometry(radius, height - 2 * radius, 4, 14).translate(at[0], at[1] + height / 2, at[2]), m, name, true, true);
    };
    bottle([HULL.to - 0.2, 0.05, 0.5], 0.42, 0.06, 0x9b1a14, 'extinguisher');
    bottle([HULL.to - 0.12, 0.62, -0.62], 0.5, 0.075, 0x2f5f3a, 'oxygen');

    // ---------------------------------------------------------------- light (D7)
    this.lights = this.addLights();
  }

  private addLights(): CabinLights {
    const L = CABIN_LIGHT;
    const spot = (spec: { colour: number; candela: number; angle: number; penumbra: number }, at: Point, aim: Point, shadow: boolean, distance: number): THREE.SpotLight => {
      const s = new THREE.SpotLight(spec.colour, spec.candela, distance, spec.angle, spec.penumbra, 2);
      s.position.fromArray(at);
      s.target.position.fromArray(aim);
      if (shadow) {
        s.castShadow = true;
        s.shadow.mapSize.set(SHADOW.size, SHADOW.size);
        s.shadow.radius = SHADOW.radius;
        s.shadow.bias = SHADOW.bias;
        s.shadow.camera.near = 0.08;
        s.shadow.camera.far = 8;
      }
      this.rig.add(s, s.target);
      this.lightBase.set(s, spec.candela);
      return s;
    };
    const point = (colour: number, candela: number, at: Point, distance: number): THREE.PointLight => {
      const p = new THREE.PointLight(colour, candela, distance, 2);
      p.position.fromArray(at);
      this.rig.add(p);
      this.lightBase.set(p, candela);
      return p;
    };
    const crown = point(0xffd59f, 0.65, [-1.23, 1.83, 0], 1.94);
    const bounce = spot({ colour: 0xffe1b7, candela: 1.09, angle: 1.49, penumbra: 0.26 },
      [-1.03, 1.43, 0], [-1.73, 1.39, 0], false, 2.21);
    const key = spot(L.key, L.key.at, L.key.aim, true, 6);
    const spill = spot(L.spill, L.spill.at, L.spill.aim, false, 6);
    const overhead = point(L.overhead.colour, L.overhead.candela, L.overhead.at, 4);
    const panelGlow = point(L.panelGlow.colour, L.panelGlow.candela, L.panelGlow.at, 2.5);
    const reading = spot(L.reading, L.reading.at, L.reading.aim, false, 3);
    const table = spot(L.table, L.table.at, L.table.aim, false, 2.5);
    // The docking light: dark until the last shot, when the stage moves it (it is in the scene all along, D7).
    const docking = spot(L.docking, DOCKING_TRAVEL.from, DOCKING_TRAVEL.aimFrom, true, 0);
    docking.intensity = 0;
    this.rig.add(new THREE.HemisphereLight(L.hemisphere.sky, L.hemisphere.ground, L.hemisphere.intensity));
    return { key, spill, overhead, crown, bounce, panelGlow, reading, table, docking };
  }

  /**
   * The cabin's electric light at `level` of its own (the flicker dips it, D7): the panel's key and glow, the overhead
   * practical, the reading light and the screens. The lights in front of him, the panel's key and glow and the spill, are
   * at `front` of theirs: from the cut to the last shot they are out, so his face is dark until the docking light finds it
   * (revised after the second watch). The spill otherwise is the water's, and stays.
   */
  setPower(level: number, front = 1): void {
    for (const light of [this.lights.overhead, this.lights.reading, this.lights.table]) light.intensity = this.lightBase.get(light)! * level;
    for (const light of [this.lights.key, this.lights.crown, this.lights.bounce, this.lights.panelGlow]) light.intensity = this.lightBase.get(light)! * level * front;
    this.lights.spill.intensity = this.lightBase.get(this.lights.spill)! * front;
    for (const e of this.emissive) e.material.emissiveIntensity = e.base * (0.15 + 0.85 * level);
  }

  /** The docking light `level` of the way up, and `sweep` of the way along its travel (`DOCKING_TRAVEL`). */
  setDocking(level: number, sweep: number): void {
    const { docking } = this.lights;
    docking.intensity = CABIN_LIGHT.docking.candela * level;
    docking.position.lerpVectors(DOCKING_PATH.from, DOCKING_PATH.to, sweep);
    docking.target.position.lerpVectors(DOCKING_PATH.aimFrom, DOCKING_PATH.aimTo, sweep);
  }

  /**
   * The light falling on a surface at `point` facing `normal`, from the cabin's lights as they are now and any `extra`
   * (the phone's), with no shadows but the hull's: the docking light, outside, comes in only through the viewport.
   * three.js's own sums (luminance of the light's colour), for measuring what a frame shows (tasks 15.5, 15.6).
   */
  lightAt(point: THREE.Vector3, normal: THREE.Vector3 | null, extra: readonly THREE.Light[] = []): number {
    const lights: THREE.Light[] = [...extra];
    this.rig.traverse((o) => void ((o as THREE.Light).isLight && lights.push(o as THREE.Light)));
    return lights.reduce((sum, light) => sum + (light === this.lights.docking ? this.dockingAt(point, normal) : directLight(light, point, normal)), 0);
  }

  /** The docking light alone on a surface at `point` facing `normal`: none where the hull stands between them. */
  dockingAt(point: THREE.Vector3, normal: THREE.Vector3 | null): number {
    const { docking } = this.lights;
    docking.updateMatrixWorld();
    const from = docking.getWorldPosition(new THREE.Vector3());
    return throughViewport(from, point) ? directLight(docking, point, normal) : 0;
  }

  /** Free every geometry, material and texture the set made, and its lights' shadow maps. */
  dispose(): void {
    this.rig.traverse((o) => void ((o as THREE.Light).isLight && (o as THREE.Light).dispose()));
    this.rig.removeFromParent();
    this.rig.clear();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.group.clear();
  }

  // ---------------------------------------------------------------- the dossier and the manifest

  /** A flat piece lying at its place in `DOSSIER`, `w` by `d` metres; at a turn of 0 its top is toward -z. */
  private lying(map: THREE.Texture, w: number, d: number, piece: DossierPiece, name: string, roughness = 0.85): THREE.Mesh {
    const place = DOSSIER[piece];
    this.textures.push(map);
    const material = this.standard({ map, roughness, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1 - place.layer, polygonOffsetUnits: -1 - place.layer });
    const m = this.mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material, name, false, true);
    m.position.set(place.x, dossierHeight(place), place.z);
    m.rotation.y = place.yaw;
    return m;
  }

  private buildDossier(): void {
    this.lying(folderTexture(), FOLDER.width, FOLDER.depth, 'folder', 'folder', 0.9);
    for (const paper of PAPERS) {
      const sheet = this.lying(paperTexture(paper), SHEET.width, SHEET.height, paper.id as DossierPiece, `paper-${paper.id}`);
      const detail = DETAILS[paper.id as keyof typeof DETAILS];
      if (detail) this.detail(sheet, paper, detail);
    }
    const badge = this.lying(badgeTexture(), CARD.width, CARD.height, 'badge', 'badge', 0.35);
    // Its lanyard: a strap from the card's top edge, coiled loosely beside it (a tight coil: at full size its loop lay
    // across the foreground of the pan's first frames).
    const place = DOSSIER.badge;
    const y = dossierHeight(place) + 0.0015;
    const turn = new THREE.Matrix4().makeRotationY(place.yaw).setPosition(place.x, 0, place.z);
    const pts = [
      [0, -0.027], [0.02, -0.06], [0.07, -0.08], [0.12, -0.05], [0.15, 0.01], [0.13, 0.07], [0.07, 0.1], [-0.02, 0.11], [-0.1, 0.09], [-0.16, 0.12],
    ].map(([x, z]) => new THREE.Vector3(x! * 0.55, y, z! * 0.55).applyMatrix4(turn));
    const strap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0035, 5, false);
    strap.scale(1, 0.35, 1).translate(0, y * 0.65, 0);
    this.mesh(strap, this.standard({ color: 0x1f4c57, roughness: 0.7, metalness: 0 }), 'lanyard', false, true);
    badge.renderOrder = 1;
    // A paperclip on the email's corner.
    const email = DOSSIER.email;
    const clipTurn = new THREE.Matrix4().makeRotationY(email.yaw).setPosition(email.x, 0, email.z);
    const cy = dossierHeight(email) + 0.001;
    const loop = [
      [-0.07, -0.16], [-0.07, -0.115], [-0.064, -0.11], [-0.058, -0.115], [-0.058, -0.152], [-0.052, -0.158], [-0.046, -0.152], [-0.046, -0.125],
    ].map(([x, z]) => new THREE.Vector3(x, cy, z).applyMatrix4(clipTurn));
    this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop), 40, 0.0006, 4, false), this.standard({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.9 }), 'paperclip', false, false);
  }

  /**
   * A detail patch on `sheet`: the lines a close-up finds, drawn again sharper (`detailTextures`), lying a fraction of a
   * millimetre over the sheet and under anything laid on it.
   */
  private detail(sheet: THREE.Mesh, paper: Paper, lines: { from: number; to: number; right?: number }): void {
    const region = detailRegion(paper, lines.from, lines.to, lines.right);
    const textures = detailTextures(paper, region);
    const width = ((region.u1 - region.u0) * SHEET.width) / textures.length;
    const depth = (region.v1 - region.v0) * SHEET.height;
    const offset = (sheet.material as THREE.MeshStandardMaterial).polygonOffsetFactor - 0.5;
    textures.forEach((map, k) => {
      this.textures.push(map);
      const material = this.standard({ map, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset });
      const geometry = new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2);
      this.geometries.push(geometry);
      const patch = new THREE.Mesh(geometry, material);
      patch.name = `detail-${paper.id}-${k}`;
      patch.receiveShadow = true;
      // In the sheet's own frame: x across from its middle, z down from its middle (its top at -z).
      patch.position.set((region.u0 - 0.5) * SHEET.width + width * (k + 0.5), 0.0003, (region.v0 - 0.5) * SHEET.height + depth / 2);
      sheet.add(patch);
    });
  }

  /** The manifest on its clipboard, lying on the console's slanted top beside the phone; its top toward the viewport. */
  private buildManifest(): void {
    const board = new THREE.Group();
    board.name = 'manifest';
    const hardboard = this.standard({ color: 0x4a3a28, roughness: 0.8, metalness: 0 });
    const steel = this.standard({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.85 });
    const geometries = [
      [new RoundedBoxGeometry(CLIPBOARD.width, CLIPBOARD.thickness, CLIPBOARD.length, 2, 0.002).translate(0, CLIPBOARD.thickness / 2, 0), hardboard, 'manifest-board'],
      [new RoundedBoxGeometry(0.09, 0.012, 0.03, 2, 0.004).translate(0, CLIPBOARD.thickness + 0.005, -CLIPBOARD.length / 2 + 0.02), steel, 'manifest-clip'],
    ] as const;
    for (const [g, m, name] of geometries) board.add(this.part(g, m, name));
    const map = paperTexture(MANIFEST, HALF_SHEET);
    this.textures.push(map);
    const sheet = this.part(new THREE.PlaneGeometry(HALF_SHEET.width, HALF_SHEET.height).rotateX(-Math.PI / 2).translate(0, CLIPBOARD.thickness + 0.0006, 0.008), this.standard({ map, roughness: 0.85, metalness: 0 }), 'manifest-sheet');
    board.add(sheet);
    // On the panel face, which stands 12 mm proud of the console's top.
    board.position.set(MANIFEST_AT.x, consoleTop(MANIFEST_AT.x) + PANEL_PROUD + 0.002, MANIFEST_AT.z);
    // Its top (-z laid flat) turned toward the viewport (-x), then tipped with the console.
    board.quaternion
      .setFromAxisAngle(new THREE.Vector3(0, 0, 1), -CONSOLE_SLOPE)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 + MANIFEST_AT.yaw));
    this.group.add(board);
  }

  // ---------------------------------------------------------------- helpers

  private batch(parts: THREE.BufferGeometry[], material: THREE.Material, name: string): void {
    this.mesh(mergeGeometries(parts)!, material, name, false, true);
    for (const g of parts) g.dispose();
  }

  /** A mesh that belongs to a part of the set other than its root (its geometry still freed with the set). */
  private part(geometry: THREE.BufferGeometry, material: THREE.Material, name: string): THREE.Mesh {
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private texture(w: number, h: number, draw: Parameters<typeof canvasTexture>[2], seed: string, colour = true): THREE.Texture {
    const cached = this.textures.find((t) => t.name === seed && t.userData['colour'] === colour && t.userData['draw'] === draw);
    if (cached) return cached;
    const t = canvasTexture(w, h, draw, seed, colour);
    t.userData['colour'] = colour;
    t.userData['draw'] = draw;
    this.textures.push(t);
    return t;
  }

  private standard(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial(params);
    this.materials.push(m);
    return m;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, name: string, cast: boolean, receive: boolean): THREE.Mesh {
    this.geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    this.group.add(mesh);
    return mesh;
  }
}
