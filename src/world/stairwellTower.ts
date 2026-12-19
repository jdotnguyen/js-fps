import * as THREE from 'three';
import { DESK_BOX, SCREEN } from './stairwellConsole.ts';
import { buildLobbyDetail, lobbyPaint } from './stairwellDetail.ts';
import { buildDeckNineLanding } from './deckNineLanding.ts';
import { descentSteel, dressDescent } from './stairwellDescent.ts';
import { dressStairwellLobby, WELDING_CART_BOX } from './stairwellLobby.ts';
import { dressShaft, batchStructure, workLamp } from './stairwellShaft.ts';
import { THALASSA_CYAN, type Materials } from '../render/materials.ts';
import { slab as tiledBox } from './kit/shapes.ts';
import type { SurfaceMaterial, Vec3 } from './kit/types.ts';

/**
 * Canonical Episode 3 Main Stairwell tower geometry, open metal-grate switchback flights,
 * always-closed LIFT 01 shaft doors, inner-column trunk riser boxes, 3-zone vertical shaft
 * dressing, collapsible Flights 8B..5B, and baffled down-and-across dynamic lighting
 * (openspec ep03-opening-and-cold-open, ep03-stairwell-chase, ep03-stairwell-overhaul).
 *
 * Shared by the Episode 3 opening cutscene (`MainStairwellStage`) and the playable `stairwell_tower`
 * kit piece (`src/world/kit/stairwell.ts`) so layout, deck heights, lift doors, Deck 1 bulkhead,
 * grates, and riser placements stay 1-to-1 continuous.
 */

export const TOWER_WIDTH = 12.0; // X: -6..+6 (3 modular cells)
export const TOWER_DEPTH = 12.0; // Z: -6..+6 (3 modular cells)
const LOBBY_EXTENSION = 4; // One additional row below Deck 2.
export const DECK_COUNT = 8; // 8 full climbable stories (Deck 1 y=0 -> Top Conservatory Deck y=32)
export const DECK_HEIGHT = 4.0; // Modular DECK_H
export const HALF_DECK_HEIGHT = 2.0;
export const TOWER_CEILING_Y = DECK_COUNT * DECK_HEIGHT + 4.0; // 36.0 m

// This tower bypasses the static kit's vertex AO bake. Keep metre UVs, but
// don't subdivide flat faces for a bake they never receive.
function slab(w: number, h: number, d: number, tile = 1): THREE.BoxGeometry {
  return tiledBox(w, h, d, tile, Infinity);
}

export const STEPS_PER_FLIGHT = 10;
export const STEP_RISE = HALF_DECK_HEIGHT / STEPS_PER_FLIGHT; // 0.20 m (<= 0.35 m player stepHeight)
export const FLIGHT_Z_NORTH = -3.2;
export const FLIGHT_Z_SOUTH = 1.6;
export const FLIGHT_RUN = FLIGHT_Z_SOUTH - FLIGHT_Z_NORTH; // 4.8 m -> 22.6 deg sprintable slope
export const STEP_TREAD = FLIGHT_RUN / STEPS_PER_FLIGHT; // 0.48 m
export const SLAB_THICKNESS = 0.14;
export const CLEAR_HEADROOM = DECK_HEIGHT - SLAB_THICKNESS; // 3.86 m everywhere

export const FLIGHT_WIDTH = 2.2;
export const FLIGHT_A_CENTER_X = 2.2; // Inner flight (X: +1.1..+3.3), climbs South (y -> y+2)
export const FLIGHT_B_CENTER_X = 4.8; // Outer flight (X: +3.7..+5.9), climbs North (y+2 -> y+4)
export const LIFT_CENTER_X = -2.0; // Closed LIFT 01 shaft centered on North wall (Z = -6)
export const LIFT_WALL_Z = -5.92;
export const INNER_COLUMN_X = 1.02; // Central steel column overhanging the 7m x 9m open vertical shaft

// Keep the west half of the lift bridge recessed. It leaves the pressure door in view
// past the end of the inspection bay, even as the door comes off its hinges.
const bayWest = -1.6;
const bayEnd = -1.4;
const bridgeEnd = -3.4;
const midWest = (deck: number) => deck === 7 ? bayWest : 1.1;

/** The four stacked outer Flight B spans that shear in the Deck 9 domino collapse (top-down order). */
export const COLLAPSIBLE_FLIGHT_B_DECKS = [8, 7, 6, 5] as const;
export type CollapsibleFlightDeck = (typeof COLLAPSIBLE_FLIGHT_B_DECKS)[number];

/**
 * The decks whose inner column carries a trunk riser box (ep03-stairwell-overhaul D3). Each feeds the decks above it:
 * the chase's circuit map (`RISER_CIRCUITS` in `setpieces/stairwellChase.ts`) says which go dark when it is smashed.
 */
export const RISER_DECKS = [1, 3, 5, 7] as const;
export type RiserDeck = (typeof RISER_DECKS)[number];

/** The photo-textured finishes the tower draws, for a scene that loads only what it shows (the opening cutscene). */
export const STAIRWELL_TOWER_PHOTO_SLOTS = ['grating', 'steelBrushed', 'steelDark', 'cleanSlate', 'cleanTeal', 'boltPanel', 'rustHeavy', 'concretePainted'] as const;

export interface PowerApplianceMount {
  /** 1-based deck number (1..8). */
  readonly deck: number;
  readonly kind: 'breaker_cabinet' | 'transformer_box';
  readonly position: readonly [number, number, number];
  /** World Y rotation in radians; local +Z points outward into the open vertical shaft (-X). */
  readonly yaw: number;
  readonly group: THREE.Group;
  /** Separable rigid-body sub-meshes (`appliance_door`, `appliance_housing`, `appliance_coil`) detached on Stalker smash. */
  readonly separableParts: readonly THREE.Object3D[];
  /** Live amber status LED material (extinguished when smashed). */
  readonly liveLedMaterial: THREE.MeshStandardMaterial;
  /** Tiny non-illuminating red fault LED material (lights dimly when smashed so dead boxes dot the dark abyss). */
  readonly faultLedMaterial: THREE.MeshStandardMaterial;
  /**
   * Its own amber warning lens on top (ep03-stairwell-overhaul D9): driven by the box's light slot, it pulses while the box
   * faults and the Stalker is drawn to it, and dies with it.
   */
  readonly beaconMaterial: THREE.MeshStandardMaterial;
  /** Where its warning light sits, inside the box (tower space): its light reaches round it, its fixture stays hidden. */
  readonly lightPosition: readonly [number, number, number];
}

/** The riser boxes are built this much larger than their parts' sizes below, so they read across the shaft (D9). */
export const RISER_BOX_SCALE = 1.25;

export interface StairwellColliderSpec {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly surface: SurfaceMaterial;
  readonly tag: string;
  /** True for the collapsible Deck 8 -> Deck 9 Flight 8B steps. */
  readonly flight8B?: true;
  /** Present (`5 | 6 | 7 | 8`) for all four outer Flight B spans participating in the domino collapse. */
  readonly flightBDeck?: CollapsibleFlightDeck;
}

export interface StairwellWaypoint {
  /** 1-based deck (1..9, where 9 is the Deck 9 Conservatory entry landing at y = 32 m). */
  readonly deck: number;
  readonly kind:
    | 'lobby'
    | 'flight_a_start'
    | 'flight_a_bottom'
    | 'flight_a_top'
    | 'mid_landing_a'
    | 'mid_landing_b'
    | 'flight_b_bottom'
    | 'flight_b_top'
    | 'flight_b_end'
    | 'top_landing';
  readonly pos: Vec3;
}

export interface StairwellLightSlotSpec {
  readonly id: string;
  readonly deck: number;
  readonly pos: Vec3;
  /** Piece-space unit aim direction (angled down-and-across). */
  readonly aim: Vec3;
  /** Half-angle in degrees for `ShadowAtlas` spot cone. */
  readonly cone: number;
  readonly range: number;
  readonly color: number;
  readonly intensity: number;
  readonly shadow: boolean;
}

export interface DeckLightSpec {
  readonly deck: number;
  readonly lights: readonly THREE.SpotLight[];
  readonly baseIntensities: readonly number[];
  readonly emissiveMaterials: readonly THREE.MeshStandardMaterial[];
  readonly baseEmissives: readonly number[];
}

export interface Deck1BulkheadHandle {
  readonly doorGroup: THREE.Group;
  readonly doorLeaf: THREE.Group;
  readonly beaconDomeMaterial: THREE.MeshStandardMaterial;
  /** The terminal's status screen (the cutscene hides it under its live camera feed). */
  readonly monitor: THREE.Mesh;
  readonly handles: THREE.Group[];
  readonly gate: THREE.Group;
  readonly setDeskPower: (powered: boolean) => void;
  readonly setStatus: (integrityPct: number, breached: boolean) => void;
  /** `breached`: torn off. `flight`, seconds since the breach, flies the leaf across Deck 1 (D10); omitted, it lies at rest. */
  readonly setBreached: (breached: boolean, flight?: number) => void;
}

/**
 * The bulkhead's leaf torn off at the breach (ep03-stairwell-overhaul D10): it flies east across Deck 1 for `DOOR_FLIGHT_S`,
 * slams into the side of Flight 1A at `DOOR_IMPACT` (where its slam is heard), and drops flat to rest by `DOOR_SETTLE_S`.
 */
export const DOOR_FLIGHT_S = 0.42;
/** Deck 9's south edge rail runs from the bridge to the centre rail beside Flight 8B's head (D10). */
export const TOP_RAIL_TO_X = FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2;
export const DOOR_SETTLE_S = 1.1;
export const DOOR_IMPACT = { x: 0.7, y: 1.3, z: -1.4 } as const;

export interface StairwellTowerOptions {
  /** Shared Thalassa PBR materials (`m.grating`, `m.cleanSlate`, `m.boltPanel`, `m.steelBrushed`, etc.). */
  materials?: Materials;
  /** Which 1-based decks cast real shadows from their primary angled spots (default [1, 2, 3]). */
  shadowDecks?: readonly number[];
  /** Include the Deck 1 lobby hero angled key spot for character lighting (default true). */
  includeLobbyHeroLight?: boolean;
  /** Skip creating embedded Three.js SpotLights when the playable Level's ShadowAtlas owns the lights (default true). */
  createLights?: boolean;
  /** Leave cell [1, 8, -1] (X: 2..6, Y: 32..36, Z: -6) clear on the North wall for `D_S01_S02` (default false). */
  exitOpeningDeck9?: boolean;
  /** Build Deck 1 floor plane inside the tower (true for standalone cinematic/tests, false when RoomLayout owns y=0). */
  includeFloor?: boolean;
  /** Build y=36 ceiling plane inside the tower (true for standalone cinematic/tests, false when RoomLayout owns y=36). */
  includeCeiling?: boolean;
  /** Mount Deck 1's Armored Concourse Bulkhead Door, red warning beacon, and CCTV terminal for playable continuity. */
  includeDeck1Bulkhead?: boolean;
}

export interface StairwellTower {
  readonly updateShaft: () => void;
  readonly deckNine: ReturnType<typeof buildDeckNineLanding>;
  readonly root: THREE.Group;
  readonly lights: readonly THREE.Light[];
  readonly decks: readonly DeckLightSpec[];
  readonly appliances: readonly PowerApplianceMount[];
  readonly liftFaultLight: THREE.SpotLight | null;
  /** Dedicated hinged group for Flight 8B (y = 30..32 m), pivoted at its north top edge. */
  readonly flight8BGroup: THREE.Group;
  /** All four collapsible outer Flight B groups (`8, 7, 6, 5`), each pivoted at its north top edge (`topY`). */
  readonly flightBGroups: ReadonlyMap<CollapsibleFlightDeck, THREE.Group>;
  /** Emissive shear-spark flare materials per collapsible Flight B (`8, 7, 6, 5`), pulsed briefly as each flight tears free. */
  readonly flightSparkMaterials: ReadonlyMap<CollapsibleFlightDeck, THREE.MeshBasicMaterial>;
  /** Present when `includeDeck1Bulkhead: true`: animates integrity readout, beacon dome, and pried door breach. */
  readonly deck1Bulkhead: Deck1BulkheadHandle | null;
  /** Set a deck's power level in [0, 1] (0 = pitch black + red fault LED, 1 = full angled dynamic lighting). */
  setDeckPower(deck: number, level: number): void;
  /** Get the current power level of a 1-based deck. */
  getDeckPower(deck: number): number;
  /** Dispose every geometry, local material, local texture, and light created by the tower (never shared `Materials`). */
  dispose(): void;
}

function createOwnedCanvasTex(
  ownedTextures: Set<THREE.Texture>,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  srgb = true,
): THREE.Texture {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(canvas);
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      ownedTextures.add(tex);
      return tex;
    }
  }
  const fallback = new THREE.DataTexture(new Uint8Array([140, 148, 156, 255]), 1, 1);
  fallback.needsUpdate = true;
  ownedTextures.add(fallback);
  return fallback;
}

/** Scale a PlaneGeometry's UVs into world metres (`1 UV = 1 m`) so `m.grating` tiles at its native PBR density. */
function metricPlane(w: number, d: number): THREE.PlaneGeometry {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  }
  return g;
}

/** Fallback alpha-cutout grate textures used only when standalone tests/cinematics omit `Materials`. */
function makeFallbackGrateTextures(ownedTextures: Set<THREE.Texture>): { map: THREE.Texture; alphaMap: THREE.Texture } {
  const map = createOwnedCanvasTex(ownedTextures, 128, 128, (ctx) => {
    ctx.fillStyle = '#38444f';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#5a6a78';
    for (let i = 0; i < 128; i += 16) {
      ctx.fillRect(i, 0, 4, 128);
      ctx.fillRect(0, i, 128, 4);
    }
  });
  const alphaMap = createOwnedCanvasTex(
    ownedTextures,
    128,
    128,
    (ctx) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 128; i += 16) {
        ctx.fillRect(i, 0, 5, 128);
        ctx.fillRect(0, i, 128, 5);
      }
    },
    false,
  );
  for (const t of [map, alphaMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  return { map, alphaMap };
}

/** Official Thalassa dark-slate + `#2fd3ff` cyan station signage (`docs/surface-dressing-standard.md` §8). */
function makeSignTexture(
  ownedTextures: Set<THREE.Texture>,
  top: string,
  bottom: string,
  accent = THALASSA_CYAN,
  bg = '#0b141a',
): THREE.Texture {
  return createOwnedCanvasTex(ownedTextures, 512, 128, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 8);
    ctx.fillRect(0, 120, 512, 8);
    ctx.fillRect(0, 0, 10, 128);
    ctx.fillStyle = accent;
    ctx.font = 'bold 31px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(top, 260, 48);
    ctx.fillStyle = '#d8e6ee';
    ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(bottom, 260, 88);
  });
}

function makeLiftPanelTexture(ownedTextures: Set<THREE.Texture>): THREE.Texture {
  return createOwnedCanvasTex(ownedTextures, 256, 256, (ctx) => {
    ctx.fillStyle = '#0b141a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#2d4554';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.fillStyle = '#22100c';
    ctx.fillRect(22, 22, 212, 74);
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 36px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAULT · D2/3', 128, 59);
    ctx.fillStyle = THALASSA_CYAN;
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('LIFT 01 · HUNG CAR', 128, 136);
    ctx.fillStyle = '#ff6b4a';
    ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('SHAFT DOORS SEALED', 128, 174);
    ctx.fillStyle = '#9bb2c0';
    ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('PROCEED BY STAIRS', 128, 212);
  });
}

function makeDeckStencilTexture(ownedTextures: Set<THREE.Texture>, deck: number): THREE.Texture {
  return createOwnedCanvasTex(ownedTextures, 256, 128, (ctx) => {
    ctx.fillStyle = '#0b141a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = THALASSA_CYAN;
    ctx.fillRect(0, 0, 12, 128);
    ctx.fillRect(0, 122, 256, 6);
    ctx.fillStyle = '#eaf4fa';
    ctx.font = 'bold 42px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DECK ${deck}`, 134, 50);
    ctx.fillStyle = THALASSA_CYAN;
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(deck === DECK_COUNT + 1 ? 'CONSERVATORY LOCK' : 'MAIN STAIRWELL', 134, 94);
  });
}

function drawBulkheadMonitor(canvas: HTMLCanvasElement, integrityPct: number, breached: boolean): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#0d0608';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d93228';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Top surveillance static/corridor loss frame
  ctx.fillStyle = '#180c0e';
  ctx.fillRect(16, 16, w - 32, 164);
  for (let y = 20; y < 176; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,70,56,0.14)' : 'rgba(180,220,235,0.05)';
    ctx.fillRect(18, y, w - 36, 3);
  }
  ctx.fillStyle = '#ff4b3e';
  ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(breached ? 'CAM 02 · SIGNAL LOST' : 'CAM 02 · PROXIMITY ALERT', w / 2, 78);
  ctx.fillStyle = '#f2c6c2';
  ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(breached ? 'CONCOURSE BULKHEAD BREACHED' : 'BIO-CONTACT AT SEAL DOOR', w / 2, 118);

  // Integrity bar at bottom
  const pct = Math.max(0, Math.min(100, Math.round(integrityPct)));
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff584a';
  ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(breached ? 'SEAL FAILURE' : 'BULKHEAD INTEGRITY', 18, 210);
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}%`, w - 18, 210);
  ctx.fillStyle = '#1a1214';
  ctx.fillRect(18, 232, w - 36, 20);
  ctx.fillStyle = pct <= 25 || breached ? '#ff2a1f' : '#ff7b29';
  ctx.fillRect(18, 232, ((w - 36) * pct) / 100, 20);
}

/** Build a cylinder bar aligned directly between two 3D points (avoids Euler sign errors). */
function barBetween(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build a column-mounted electrical trunk riser appliance (`breaker_cabinet` or `transformer_box`)
 * with separable Rapier parts (`door`, `housing`, `coil`) AND a tiny non-illuminating red fault LED.
 * Local `+Z` points outward off the column into the `7 m x 9 m` open vertical shaft.
 */
function buildPowerAppliance(
  kind: 'breaker_cabinet' | 'transformer_box',
  darkSteel: THREE.Material,
  brushedSteel: THREE.Material,
  hazard: THREE.Material,
  liveLedMat: THREE.MeshStandardMaterial,
  faultLedMat: THREE.MeshStandardMaterial,
  beaconMat: THREE.MeshStandardMaterial,
): { group: THREE.Group; separableParts: THREE.Object3D[] } {
  const g = new THREE.Group();
  g.name = `power_${kind}`;
  const separableParts: THREE.Object3D[] = [];

  // A caged amber warning lens on a bracket above the box (D9): it stays on the column when the box is torn away.
  const beacon = new THREE.Group();
  beacon.name = 'appliance_beacon';
  beacon.position.set(0, 0.62, 0.13);
  const bracket = new THREE.Mesh(slab(0.2, 0.05, 0.2, 1), darkSteel);
  bracket.position.set(0, -0.02, -0.04);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.15, 12), beaconMat);
  lens.position.set(0, 0.08, 0);
  beacon.add(bracket, lens);
  for (const [cx, cz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.18, 0.014), darkSteel);
    bar.position.set(cx, 0.09, cz);
    beacon.add(bar);
  }
  const cap = new THREE.Mesh(slab(0.2, 0.025, 0.2, 1), darkSteel);
  cap.position.set(0, 0.18, 0);
  beacon.add(cap);
  g.add(beacon);

  // Permanent scorched steel wall-mount chassis + tiny red fault LED (stays on column after smash!)
  const backplate = new THREE.Mesh(slab(0.68, 0.96, 0.08, 1), darkSteel);
  backplate.position.set(0, 0, 0.04);
  backplate.castShadow = true;
  backplate.receiveShadow = true;

  // Exposed internal busbar detail seen once front housing/door tears away
  const busbar = new THREE.Mesh(slab(0.42, 0.56, 0.04, 1), brushedSteel);
  busbar.position.set(0, -0.04, 0.09);
  const faultLed = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.03, 0.018), faultLedMat);
  faultLed.position.set(-0.21, 0.36, 0.092);
  const liveLed = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.038, 0.018), liveLedMat);
  liveLed.position.set(0.2, 0.36, 0.092);
  g.add(backplate, busbar, faultLed, liveLed);

  if (kind === 'breaker_cabinet') {
    const housing = new THREE.Mesh(slab(0.64, 0.88, 0.22, 1), darkSteel);
    housing.name = 'appliance_housing';
    housing.position.set(0, -0.02, 0.19);
    housing.castShadow = true;
    housing.receiveShadow = true;
    separableParts.push(housing);

    const door = new THREE.Mesh(slab(0.6, 0.82, 0.045, 1), brushedSteel);
    door.name = 'appliance_door';
    door.position.set(0, -0.02, 0.325);
    door.castShadow = true;
    door.receiveShadow = true;
    const stripe = new THREE.Mesh(slab(0.54, 0.11, 0.012, 0.5), hazard);
    stripe.position.set(0, -0.26, 0.03);
    door.add(stripe);
    separableParts.push(door);

    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8), brushedSteel);
    coil.name = 'appliance_coil';
    coil.position.set(0, 0.72, 0.14);
    coil.castShadow = true;
    separableParts.push(coil);

    g.add(housing, door, coil);
  } else {
    const housing = new THREE.Mesh(slab(0.72, 0.68, 0.3, 1), darkSteel);
    housing.name = 'appliance_housing';
    housing.position.set(0, -0.04, 0.23);
    housing.castShadow = true;
    housing.receiveShadow = true;
    const stripe = new THREE.Mesh(slab(0.64, 0.1, 0.012, 0.5), hazard);
    stripe.position.set(0, -0.2, 0.158);
    housing.add(stripe);
    separableParts.push(housing);

    const door = new THREE.Mesh(slab(0.66, 0.56, 0.04, 1), brushedSteel);
    door.name = 'appliance_door';
    door.position.set(0, -0.04, 0.405);
    door.castShadow = true;
    separableParts.push(door);

    // The coil pair tears loose as one part, so every riser has three (door, housing, coil).
    const coils = new THREE.Group();
    coils.name = 'appliance_coil';
    coils.position.set(0, 0.44, 0.22);
    for (const ox of [-0.2, 0.2]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.26, 10), brushedSteel);
      coil.position.set(ox, 0, 0);
      coil.castShadow = true;
      coils.add(coil);
    }
    separableParts.push(coils);
    g.add(housing, door, coils);
  }
  return { group: g, separableParts };
}

/**
 * Pure walkable & structural collision boxes for the canonical 8-deck open-grate switchback stairwell.
 * Step rise is `STEP_RISE = 0.20 m` (<= 0.35 m player stepHeight), Deck 9 North leaves clear headroom
 * for `D_S01_S02`, and `Flights 8B..5B` carry `flightBDeck` tags (`flight8B: true` on 8B) for domino collapse.
 */
export function stairwellTowerCollision(options: { exitOpeningDeck9?: boolean } = {}): StairwellColliderSpec[] {
  const out: StairwellColliderSpec[] = [];
  const halfW = TOWER_WIDTH / 2;
  const halfD = TOWER_DEPTH / 2;

  out.push({ min: [-halfW, -0.25, -halfD], max: [halfW, 0, halfD + LOBBY_EXTENSION], surface: 'metal', tag: 'stairwell:floor' });
  out.push({ min: [-halfW, TOWER_CEILING_Y, -halfD], max: [halfW, TOWER_CEILING_Y + 0.3, halfD], surface: 'metal', tag: 'stairwell:ceiling' });
  if (options.exitOpeningDeck9) {
    const topY = DECK_COUNT * DECK_HEIGHT; // 32.0
    // Leave cell [1, 8, -1]'s doorway (X: 3.0..5.0, Y: 32.0..34.5) clear for `D_S01_S02`
    out.push({ min: [-halfW, 0, -halfD - 0.3], max: [halfW, topY, -halfD], surface: 'concrete', tag: 'stairwell:wall_n_low' });
    out.push({ min: [-halfW, topY, -halfD - 0.3], max: [3.0, TOWER_CEILING_Y, -halfD], surface: 'concrete', tag: 'stairwell:wall_n_top_l' });
    out.push({ min: [5.0, topY, -halfD - 0.3], max: [halfW, TOWER_CEILING_Y, -halfD], surface: 'concrete', tag: 'stairwell:wall_n_top_r' });
    out.push({ min: [3.0, topY + 2.5, -halfD - 0.3], max: [5.0, TOWER_CEILING_Y, -halfD], surface: 'concrete', tag: 'stairwell:wall_n_lintel' });
  } else {
    out.push({ min: [-halfW, 0, -halfD - 0.3], max: [halfW, TOWER_CEILING_Y, -halfD], surface: 'concrete', tag: 'stairwell:wall_n' });
  }
  const south = halfD + LOBBY_EXTENSION;
  out.push({ min: [-halfW, DECK_HEIGHT, halfD], max: [halfW, TOWER_CEILING_Y, halfD + 0.3], surface: 'concrete', tag: 'stairwell:wall_s' });
  out.push({ min: [-halfW, 0, south], max: [halfW, DECK_HEIGHT, south + 0.3], surface: 'concrete', tag: 'stairwell:waiting_s' });
  out.push({ min: [-halfW, DECK_HEIGHT - 0.16, halfD], max: [halfW, DECK_HEIGHT, south], surface: 'metal', tag: 'stairwell:soffit' });
  for (const x of [-halfW - 0.3, halfW]) {
    out.push({ min: [x, 0, halfD], max: [x + 0.3, DECK_HEIGHT, south], surface: 'concrete', tag: 'stairwell:waiting_side' });
  }
  out.push({ min: [...DESK_BOX.min], max: [...DESK_BOX.max], surface: 'metal', tag: 'stairwell:desk' });
  out.push({ min: [...WELDING_CART_BOX.min], max: [...WELDING_CART_BOX.max], surface: 'metal', tag: 'stairwell:welding_cart' });
  out.push({ min: [-6, 0, 0.44], max: [-5.08, 1.1, 4.16], surface: 'metal', tag: 'stairwell:bench' });
  out.push({ min: [-halfW - 0.3, 0, -halfD], max: [-halfW, TOWER_CEILING_Y, halfD], surface: 'concrete', tag: 'stairwell:wall_w' });
  out.push({ min: [halfW, 0, -halfD], max: [halfW + 0.3, TOWER_CEILING_Y, halfD], surface: 'concrete', tag: 'stairwell:wall_e' });
  // Always-closed LIFT 01 column on North wall
  out.push({
    min: [LIFT_CENTER_X - 1.34, 0, -halfD],
    max: [LIFT_CENTER_X + 1.34, TOWER_CEILING_Y, LIFT_WALL_Z + 0.22],
    surface: 'metal',
    tag: 'stairwell:lift_closed',
  });

  const railH = 1.05;
  const railT = 0.1;
  const halfFlightW = FLIGHT_WIDTH / 2;

  for (let d = 1; d <= DECK_COUNT; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const midY = baseY + HALF_DECK_HEIGHT;
    const topY = baseY + DECK_HEIGHT;

    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const top = baseY + (s + 1) * STEP_RISE;
      const z0 = FLIGHT_Z_NORTH + s * STEP_TREAD;
      const z1 = z0 + STEP_TREAD;
      out.push({
        min: [FLIGHT_A_CENTER_X - halfFlightW, top - SLAB_THICKNESS, z0],
        max: [FLIGHT_A_CENTER_X + halfFlightW, top, z1],
        surface: 'grate',
        tag: `stairwell:d${d}_fa_s${s}`,
      });
    }
    out.push({
      min: [FLIGHT_A_CENTER_X - halfFlightW - 0.02, baseY, FLIGHT_Z_NORTH + (d === 1 ? 2 * STEP_TREAD : 0)],
      max: [FLIGHT_A_CENTER_X - halfFlightW + railT, midY + railH, FLIGHT_Z_SOUTH],
      surface: 'metal',
      tag: `stairwell:d${d}_fa_rail_w`,
    });
    out.push({
      min: [FLIGHT_A_CENTER_X + halfFlightW - railT, baseY, FLIGHT_Z_NORTH],
      max: [FLIGHT_B_CENTER_X - halfFlightW + railT, topY + railH, FLIGHT_Z_SOUTH],
      surface: 'metal',
      tag: `stairwell:d${d}_center_rail`,
    });

    const west = midWest(d);
    out.push({ min: [west, midY - SLAB_THICKNESS, FLIGHT_Z_SOUTH], max: [5.9, midY, 4.4], surface: 'grate', tag: `stairwell:d${d}_mid` });
    out.push({ min: [west, midY, FLIGHT_Z_SOUTH], max: [west + railT, midY + railH, 4.4], surface: 'metal', tag: `stairwell:d${d}_mid_rail_w` });
    out.push({ min: [west, midY, 4.4 - railT], max: [5.9, midY + railH, 4.4], surface: 'metal', tag: `stairwell:d${d}_mid_rail_s` });
    if (west < 1.1) {
      out.push({ min: [west, midY, FLIGHT_Z_SOUTH], max: [1.1, midY + railH, FLIGHT_Z_SOUTH + railT], surface: 'metal', tag: 'stairwell:d7_mid_rail_n' });
    }

    const collapsibleDeck = (COLLAPSIBLE_FLIGHT_B_DECKS as readonly number[]).includes(d) ? (d as CollapsibleFlightDeck) : undefined;
    const is8B = d === DECK_COUNT;
    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const top = midY + (s + 1) * STEP_RISE;
      const z1 = FLIGHT_Z_SOUTH - s * STEP_TREAD;
      const z0 = z1 - STEP_TREAD;
      out.push({
        min: [FLIGHT_B_CENTER_X - halfFlightW, top - SLAB_THICKNESS, z0],
        max: [FLIGHT_B_CENTER_X + halfFlightW, top, z1],
        surface: 'grate',
        tag: `stairwell:d${d}_fb_s${s}`,
        ...(is8B ? { flight8B: true as const } : {}),
        ...(collapsibleDeck ? { flightBDeck: collapsibleDeck } : {}),
      });
    }

    out.push({ min: [1.1, topY - SLAB_THICKNESS, -5.9], max: [5.9, topY, FLIGHT_Z_NORTH], surface: 'grate', tag: `stairwell:d${d + 1}_main` });
    out.push({ min: [-3.6, topY - SLAB_THICKNESS, -5.9], max: [1.1, topY, -3.4], surface: 'grate', tag: `stairwell:d${d + 1}_bridge` });
    out.push({ min: [-3.6, topY, -5.9], max: [-3.6 + railT, topY + railH, -3.4], surface: 'metal', tag: `stairwell:d${d + 1}_bridge_rail_w` });
    const overlook = d + 1 === 4;
    out.push({ min: [-3.6, topY, bridgeEnd - railT], max: [overlook ? bayWest : 1.1, topY + railH, bridgeEnd], surface: 'metal', tag: `stairwell:d${d + 1}_bridge_rail_s` });
    if (overlook) {
      out.push({ min: [bayWest, topY - SLAB_THICKNESS, bridgeEnd], max: [1.1, topY, bayEnd], surface: 'grate', tag: 'stairwell:d4_bay' });
      out.push({ min: [bayWest, topY, bridgeEnd], max: [bayWest + railT, topY + railH, bayEnd], surface: 'metal', tag: 'stairwell:d4_bay_rail_w' });
      out.push({ min: [bayWest, topY, bayEnd - railT], max: [1.1, topY + railH, bayEnd], surface: 'metal', tag: 'stairwell:d4_bay_rail_s' });
    }
    if (d === DECK_COUNT) {
      out.push({ min: [1.1, topY, FLIGHT_Z_NORTH - railT], max: [TOP_RAIL_TO_X, topY + railH, FLIGHT_Z_NORTH], surface: 'metal', tag: 'stairwell:d9_main_rail_s' });
    }
  }

  return out;
}

/**
 * Stair-accurate navigation waypoint spine from Deck 1 lobby up all 16 open-grate flights to Deck 9 (`y = 32 m`).
 * Separates flat landing segments (`Z = -4.3 <-> -3.2` and `Z = +1.6 <-> +2.8`) from sloped stair runs
 * (`Z = -3.2 <-> +1.6`) so `HybridGait` limb IK plants feet cleanly on every grating tread without floating or sinking.
 */
export function stairwellTowerWaypoints(): StairwellWaypoint[] {
  const out: StairwellWaypoint[] = [
    { deck: 1, kind: 'lobby', pos: [-1.2, 0, -1.5] },
    { deck: 1, kind: 'lobby', pos: [-0.2, 0, -4.3] },
  ];
  for (let d = 1; d <= DECK_COUNT; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const midY = baseY + HALF_DECK_HEIGHT;
    const topY = baseY + DECK_HEIGHT;
    out.push(
      { deck: d, kind: 'flight_a_start', pos: [FLIGHT_A_CENTER_X, baseY, -4.3] },
      { deck: d, kind: 'flight_a_bottom', pos: [FLIGHT_A_CENTER_X, baseY, FLIGHT_Z_NORTH] },
      { deck: d, kind: 'flight_a_top', pos: [FLIGHT_A_CENTER_X, midY, FLIGHT_Z_SOUTH] },
      { deck: d, kind: 'mid_landing_a', pos: [FLIGHT_A_CENTER_X, midY, 2.75] },
      { deck: d, kind: 'mid_landing_b', pos: [FLIGHT_B_CENTER_X, midY, 2.75] },
      { deck: d, kind: 'flight_b_bottom', pos: [FLIGHT_B_CENTER_X, midY, FLIGHT_Z_SOUTH] },
      { deck: d + 1, kind: 'flight_b_top', pos: [FLIGHT_B_CENTER_X, topY, FLIGHT_Z_NORTH] },
      { deck: d + 1, kind: d === DECK_COUNT ? 'top_landing' : 'flight_b_end', pos: [FLIGHT_B_CENTER_X, topY, -4.3] },
    );
  }
  return out;
}

function unitAim(from: Vec3, to: Vec3): Vec3 {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  return [dx / len, dy / len, dz / len];
}

/**
 * Per-deck baffled, angled down-and-across light slot specs for Thalassa's `ShadowAtlas`.
 * Tight range (`7.8–9.0 m`) and restrained intensities keep de-energized decks 100% pitch black.
 */
/**
 * Deck 1's two red alarm lights (ep03-stairwell-overhaul D7), offered by the kit after the deck slots so `S01.json`'s
 * two alarm lights claim them: one over the bulkhead, one across the deck by the lift. Not part of any deck's circuit.
 */
export function stairwellAlarmLightSlots(): StairwellLightSlotSpec[] {
  const over: Vec3 = [-5.55, 3.5, -1.6];
  const across: Vec3 = [-4.6, 3.5, 4.6];
  return [
    { id: 'stair_alarm_a', deck: 1, pos: over, aim: unitAim(over, [-1.5, 0, -1.2]), cone: 65, range: 9, color: 0xff2a18, intensity: 30, shadow: false },
    { id: 'stair_alarm_b', deck: 1, pos: across, aim: unitAim(across, [-1.2, 0, 0.6]), cone: 65, range: 9, color: 0xff2a18, intensity: 26, shadow: false },
  ];
}

const lobbyLamps: { id: string; pos: Vec3; target: Vec3; color: number; intensity: number; range: number }[] = [
  { id: 'stair_d1_d', pos: [-4.56, 3.38, 2.34], target: [-5.04, 0.65, 2.32], color: 0xffdcaa, intensity: 23, range: 8 },
  { id: 'stair_d1_e', pos: [-4.12, 3.25, -2.63], target: [-5.22, 1.22, -3.27], color: 0xa9e0e9, intensity: 16, range: 7 },
];

export function stairwellTowerLightSlots(): StairwellLightSlotSpec[] {
  const out: StairwellLightSlotSpec[] = [];
  for (let d = 1; d <= DECK_COUNT; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const midY = baseY + HALF_DECK_HEIGHT;
    // Stand the light origins off the metal. On Low each spot becomes a radial fill, which would
    // otherwise blow out the guard and adjacent wall at centimetre range.
    const pA: Vec3 = d === 1 ? [5.72, baseY + 3.12, -0.8] : [5.03, baseY + 3.9, 0.84];
    const tA: Vec3 = [1.15, baseY + 0.35, -0.8];
    out.push({
      id: `stair_d${d}_a`,
      deck: d,
      pos: pA,
      aim: unitAim(pA, tA),
      cone: 50,
      range: 8.4,
      color: d === 1 ? 0xa6d2ee : 0x79ddce,
      intensity: d === 1 ? 42 : 31,
      shadow: true,
    });

    const pB: Vec3 = [d === 1 ? 5.72 : 4.8, midY + 2.52, 3.4];
    const tB: Vec3 = [1.55, midY - 0.15, 1.3];
    out.push({
      id: `stair_d${d}_b`,
      deck: d,
      pos: pB,
      aim: unitAim(pB, tB),
      cone: 46,
      range: 7.8,
      color: d === 1 ? 0xffd296 : 0xffc181,
      intensity: d === 1 ? 28 : 23,
      shadow: true,
    });

    if (d === 1) {
      const pL: Vec3 = [-2, 3.45, -3.35];
      const tL: Vec3 = [-1.6, 1.3, -5.8];
      out.push({
        id: 'stair_d1_c',
        deck: 1,
        pos: pL,
        aim: unitAim(pL, tL),
        cone: 54,
        range: 10.5,
        color: 0xffd8a6,
        intensity: 24,
        shadow: true,
      });
      for (const lamp of lobbyLamps) {
        out.push({ ...lamp, deck: 1, aim: unitAim(lamp.pos, lamp.target), cone: 58, shadow: false });
      }
      // The film has its own actor fill here. Use a short pooled light in play.
      const panel: Vec3 = [-0.69, 1.87, -5.26];
      out.push({
        id: 'stair_d1_panel', deck: 1, pos: panel, aim: unitAim(panel, [-0.24, 1.4, -5.65]),
        cone: 68, range: 3.8, color: 0xffa143, intensity: 3, shadow: false,
      });
    } else {
      const pC: Vec3 = [2.34, baseY + 2.92, -4.21];
      const tC: Vec3 = [-0.82, baseY + 1.1, -4.64];
      out.push({
        id: `stair_d${d}_c`,
        deck: d,
        pos: pC,
        aim: unitAim(pC, tC),
        cone: 48,
        range: 7.8,
        color: 0x8ce0d0,
        intensity: 21,
        shadow: false,
      });
    }
  }
  // The portable work lamp on the upper turn draws from the last live outlet.
  out.push({ id: 'stair_d8_work', deck: 8, pos: workLamp.pos, aim: unitAim(workLamp.pos, workLamp.target),
    cone: 23, range: 10, color: 0xe0eeff, intensity: 18, shadow: true });
  return out;
}

/** Build the canonical 8-deck, 12m x 12m open-grate switchback Main Stairwell tower. */
export function buildStairwellTower(options: StairwellTowerOptions = {}): StairwellTower {
  const m = options.materials;
  const shadowDeckSet = new Set(options.shadowDecks ?? [1, 2, 3]);
  const includeLobbyHeroLight = options.includeLobbyHeroLight ?? true;
  const createLights = options.createLights ?? true;
  const exitOpeningDeck9 = options.exitOpeningDeck9 ?? false;
  const includeFloor = options.includeFloor ?? true;
  const includeCeiling = options.includeCeiling ?? true;
  const includeDeck1Bulkhead = options.includeDeck1Bulkhead ?? false;

  const root = new THREE.Group();
  const structure = new THREE.Group();
  root.add(structure);
  root.name = 'main_stairwell_tower';

  const lights: THREE.Light[] = [];
  const decks: DeckLightSpec[] = [];
  const deckPower = new Map<number, number>();
  const lightSlots = createLights ? stairwellTowerLightSlots() : [];
  const appliances: PowerApplianceMount[] = [];
  const ownedMaterials = new Set<THREE.Material>();
  const ownedTextures = new Set<THREE.Texture>();

  const ownMat = <T extends THREE.Material>(mat: T): T => {
    ownedMaterials.add(mat);
    return mat;
  };

  // Use Thalassa's photoscanned PBR Materials when provided; lightweight fallbacks in standalone tests/cinematics
  const darkSteel: THREE.Material = m
    ? m.steelDark
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x202932, roughness: 0.68, metalness: 0.58 }));
  const brushedSteel: THREE.Material = m
    ? m.steelBrushed
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x52616e, roughness: 0.42, metalness: 0.76 }));
  const wallMainMat: THREE.Material = m
    ? m.cleanSlate
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x3b4854, roughness: 0.66, metalness: 0.25 }));
  const wallUpperMat: THREE.Material = m
    ? m.boltPanel
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x2f3a44, roughness: 0.58, metalness: 0.42 }));
  const pipeAccentMat: THREE.Material = m
    ? m.cleanTeal
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x2f5f66, roughness: 0.52, metalness: 0.35 }));
  const rustAccentMat: THREE.Material = m
    ? m.rustHeavy
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.85, metalness: 0.3 }));
  const lobbyFloorMat: THREE.Material = m
    ? m.concretePainted
    : ownMat(new THREE.MeshStandardMaterial({ color: 0x2c343b, roughness: 0.72, metalness: 0.15 }));
  const hazardMat: THREE.Material = m
    ? m.hazardClean
    : ownMat(new THREE.MeshStandardMaterial({ color: 0xc99322, roughness: 0.55, metalness: 0.25 }));
  const texture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) =>
    createOwnedCanvasTex(ownedTextures, w, h, draw);
  const paint = lobbyPaint(texture, ownMat);
  const lobbyCircuit: THREE.MeshStandardMaterial[] = [];
  const plating = descentSteel(texture, ownMat);
  const deckNine = buildDeckNineLanding(root, { ...paint, steel: brushedSteel, dark: darkSteel, rust: rustAccentMat, texture, own: ownMat });
  const yellowRail = paint.rail;

  let grateMat: THREE.Material;
  if (m) {
    grateMat = m.grating;
  } else {
    const fb = makeFallbackGrateTextures(ownedTextures);
    grateMat = ownMat(
      new THREE.MeshStandardMaterial({
        map: fb.map,
        alphaMap: fb.alphaMap,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.5,
        metalness: 0.72,
      }),
    );
  }

  const halfW = TOWER_WIDTH / 2; // 6.0
  const halfD = TOWER_DEPTH / 2; // 6.0

  // 1. Optional standalone floor/ceiling (omitted in playable S01 where RoomLayout owns y=0 & y=36 with zero z-fight!)
  if (includeFloor) {
    const floor = new THREE.Mesh(slab(TOWER_WIDTH, 0.12, TOWER_DEPTH + LOBBY_EXTENSION, 1), lobbyFloorMat);
    floor.position.set(0, -0.06, LOBBY_EXTENSION / 2);
    floor.receiveShadow = true;
    root.add(floor);
  }
  if (includeCeiling) {
    const ceiling = new THREE.Mesh(slab(TOWER_WIDTH, 0.14, TOWER_DEPTH, 1), darkSteel);
    ceiling.position.set(0, TOWER_CEILING_Y + 0.07, 0);
    root.add(ceiling);
  }

  // 2. 3-band Thalassa architectural perimeter walls (kickplate 0..0.25m, cleanSlate 0.25..2.40m, boltPanel 2.40..4.0m)
  // Built per 4m deck course with >= 8 mm relief offsets so zero coplanar polygons ever z-fight under the flashlight!
  const addBandedWallCourse = (
    w: number,
    baseY: number,
    cx: number,
    cz: number,
    ry: number,
    inwardSignX: number,
    inwardSignZ: number,
  ): void => {
    const wallT = 0.14;
    // Main panel band (0.25 .. 2.40 m)
    const mainH = 2.15;
    const mainMesh = new THREE.Mesh(slab(w, mainH, wallT, 1), baseY === 0 ? paint.ivory : baseY < 32 ? plating : wallMainMat);
    mainMesh.position.set(cx, baseY + 0.25 + mainH / 2, cz);
    mainMesh.rotation.y = ry;
    mainMesh.receiveShadow = true;

    // Upper service band (2.40 .. 4.00 m)
    const upperH = 1.6;
    const upperMesh = new THREE.Mesh(slab(w, upperH, wallT, 1), paint.ivory);
    upperMesh.position.set(cx, baseY + 2.4 + upperH / 2, cz);
    upperMesh.rotation.y = ry;
    upperMesh.receiveShadow = true;

    // Brushed-steel kickplate (0.00 .. 0.25 m), proud inward by 10 mm
    const kickT = 0.024;
    const kickOffset = wallT / 2 + kickT / 2 - 0.004;
    const kickMesh = new THREE.Mesh(slab(w, 0.25, kickT, 1), brushedSteel);
    kickMesh.position.set(cx + inwardSignX * kickOffset, baseY + 0.125, cz + inwardSignZ * kickOffset);
    kickMesh.rotation.y = ry;
    kickMesh.receiveShadow = true;

    // Horizontal steel datum rail at y + 2.40 m (DOOR_H line), proud inward by 14 mm
    const railOffset = wallT / 2 + 0.014;
    const railMesh = new THREE.Mesh(slab(w, 0.055, 0.03, 1), darkSteel);
    railMesh.position.set(cx + inwardSignX * railOffset, baseY + 2.4, cz + inwardSignZ * railOffset);
    railMesh.rotation.y = ry;
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;

    structure.add(mainMesh, upperMesh, kickMesh, railMesh);
  };

  for (let course = 0; course < DECK_COUNT + 1; course++) {
    const cy = course * DECK_HEIGHT;
    // North wall (inner face at Z = -6.00; on Deck 9 course===8 with exitOpeningDeck9, leave X: 2..6 open for D_S01_S02!)
    if (exitOpeningDeck9 && course === DECK_COUNT) {
      addBandedWallCourse(8.0, cy, -2.0, -halfD - 0.07, 0, 0, 1); // X: -6 .. +2 (cell [1, 8, -1] is X: +2 .. +6)
    } else {
      addBandedWallCourse(TOWER_WIDTH, cy, 0, -halfD - 0.07, 0, 0, 1);
    }
    const extra = course === 0 ? LOBBY_EXTENSION : 0;
    addBandedWallCourse(TOWER_WIDTH, cy, 0, halfD + extra + 0.07, 0, 0, -1);
    addBandedWallCourse(TOWER_DEPTH + extra, cy, -halfW - 0.07, extra / 2, Math.PI / 2, 1, 0);
    addBandedWallCourse(TOWER_DEPTH + extra, cy, halfW + 0.07, extra / 2, Math.PI / 2, -1, 0);
  }
  const soffit = new THREE.Mesh(slab(TOWER_WIDTH, 0.16, LOBBY_EXTENSION), wallUpperMat);
  soffit.position.set(0, DECK_HEIGHT - 0.08, halfD + LOBBY_EXTENSION / 2);
  soffit.receiveShadow = true;
  root.add(soffit);

  // Structural vertical PBR steel pilasters & shaft I-beams (proud clear of walls, metre UVs via slab())
  const pilasterGeo = slab(0.26, TOWER_CEILING_Y, 0.3, 1);
  const pilasterCoords: [number, number][] = [
    [-5.84, -4.0],
    [-5.84, 0.0],
    [-5.84, 4.0],
    [5.84, -4.0],
    [5.84, 0.0],
    [5.84, 4.0],
    [-4.0, 5.84],
    [0.0, 5.84],
    [4.0, 5.84],
    [0.82, -5.84],
  ];
  const pilasters = new THREE.InstancedMesh(pilasterGeo, darkSteel, pilasterCoords.length);
  const m4 = new THREE.Matrix4();
  pilasterCoords.forEach(([x, z], i) => {
    // Carry the upper south pilasters on the waiting bay header.
    const foot = z === 5.84 ? 3.6 : 0;
    m4.makeScale(1, (TOWER_CEILING_Y - foot) / TOWER_CEILING_Y, 1);
    m4.setPosition(x, (TOWER_CEILING_Y + foot) / 2, z);
    pilasters.setMatrixAt(i, m4);
  });
  pilasters.castShadow = true;
  pilasters.receiveShadow = true;
  root.add(pilasters);

  // Heavy industrial vertical shaft pipes rising up the open NW/SW corners + Mid-Shaft (Decks 4-6) & Upper-Dome (Decks 7-9) zone dressing
  for (const [px, pz, rad, useAccent] of [
    [-5.49, -5.42, 0.15, false],
    [-5.75, -5.68, 0.095, true],
    [-5.5, -4.95, 0.085, false],
    [-5.52, 5.42, 0.14, false],
    [-5.12, 5.5, 0.09, true],
  ] as const) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, TOWER_CEILING_Y, 10), useAccent ? pipeAccentMat : darkSteel);
    pipe.position.set(px, TOWER_CEILING_Y / 2, pz);
    pipe.castShadow = true;
    pipe.receiveShadow = true;
    structure.add(pipe);
  }

  // Zone 2 (Decks 4..6, y = 12..24m): Horizontal manifold collars & service cross-headers across the West/South shaft wall
  for (const y of [13.4, 17.4, 21.4]) {
    const crossPipe = barBetween(new THREE.Vector3(-5.78, y, -4.8), new THREE.Vector3(-5.78, y, 5.2), 0.085, pipeAccentMat);
    const southHeader = barBetween(new THREE.Vector3(-5.4, y + 0.35, 5.76), new THREE.Vector3(0.8, y + 0.35, 5.76), 0.095, darkSteel);
    structure.add(crossPipe, southHeader);
  }

  // Zone 3 (Decks 7..9, y = 24..36m): Upper-dome Conservatory hydro-feeder manifolds curving down from the Deck 9 ceiling
  for (const zOff of [-2.4, 1.2]) {
    const feederDrop = barBetween(new THREE.Vector3(-0.6, 35.85, zOff), new THREE.Vector3(-5.65, 31.2, zOff), 0.11, pipeAccentMat);
    const collar = new THREE.Mesh(slab(0.36, 0.36, 0.36, 1), brushedSteel);
    collar.position.set(-3.1, 33.5, zOff);
    structure.add(feederDrop, collar);
  }

  // Central vertical steel stair-support columns anchoring the inner edge (`X = INNER_COLUMN_X = +1.02`) all the way up
  for (const cz of [FLIGHT_Z_NORTH, FLIGHT_Z_SOUTH]) {
    const foot = cz === FLIGHT_Z_NORTH ? DECK_HEIGHT : 0;
    const col = new THREE.Mesh(slab(0.22, TOWER_CEILING_Y - foot, 0.22, 1), darkSteel);
    col.position.set(INNER_COLUMN_X, (TOWER_CEILING_Y + foot) / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    structure.add(col);
  }

  // 3. Always-closed LIFT 01 shaft column + Zone 1 hung-car hoistway inspection grille between Decks 2 & 3 ("Lift's hung halfway to Deck Three")
  const liftColumnFrame = new THREE.Mesh(slab(2.68, TOWER_CEILING_Y, 0.24, 1), darkSteel);
  liftColumnFrame.position.set(LIFT_CENTER_X, TOWER_CEILING_Y / 2, LIFT_WALL_Z);
  liftColumnFrame.castShadow = true;
  liftColumnFrame.receiveShadow = true;
  root.add(liftColumnFrame);

  // Hung LIFT 01 hoist cables & stalled counterweight/car undercarriage visible alongside the lift column at y = 5.0..9.2m
  const hoistBay = new THREE.Group();
  hoistBay.name = 'lift01_hung_hoist_detail';
  for (const cx of [-3.58, -3.76]) {
    hoistBay.add(barBetween(new THREE.Vector3(cx, 2.22, -5.55), new THREE.Vector3(cx, TOWER_CEILING_Y - 0.2, -5.55), 0.018, brushedSteel));
  }
  const hungCounterweight = new THREE.Mesh(slab(0.56, 1.85, 0.36, 1), brushedSteel);
  hungCounterweight.position.set(-3.67, 6.8, -5.55);
  hungCounterweight.castShadow = true;
  const hungStripe = new THREE.Mesh(slab(0.58, 0.22, 0.38, 0.5), hazardMat);
  hungStripe.position.set(-3.67, 5.98, -5.55);
  hoistBay.add(hungCounterweight, hungStripe);
  root.add(hoistBay);

  for (let d = 1; d <= DECK_COUNT + 1; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const doorL = new THREE.Mesh(slab(1.01, 2.52, 0.07, 1), brushedSteel);
    doorL.position.set(LIFT_CENTER_X - 0.515, baseY + 1.26, LIFT_WALL_Z + 0.145);
    const doorR = new THREE.Mesh(slab(1.01, 2.52, 0.07, 1), brushedSteel);
    doorR.position.set(LIFT_CENTER_X + 0.515, baseY + 1.26, LIFT_WALL_Z + 0.145);
    const seam = new THREE.Mesh(slab(0.026, 2.52, 0.08, 1), darkSteel);
    seam.position.set(LIFT_CENTER_X, baseY + 1.26, LIFT_WALL_Z + 0.148);
    const lintel = new THREE.Mesh(slab(2.46, 0.22, 0.22, 1), darkSteel);
    lintel.position.set(LIFT_CENTER_X, baseY + 2.64, LIFT_WALL_Z + 0.16);
    for (const part of [doorL, doorR, lintel]) {
      part.castShadow = true;
      part.receiveShadow = true;
    }
    structure.add(doorL, doorR, seam, lintel);

    if (d === 1) {
      const mainSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.79, 0.405),
        ownMat(
          new THREE.MeshStandardMaterial({
            map: texture(896, 202, (ctx) => {
              ctx.fillStyle = '#d4cbb3';
              ctx.fillRect(0, 0, 896, 202);
              ctx.fillStyle = '#152326';
              ctx.font = '900 161px Arial';
              ctx.textAlign = 'center';
              ctx.fillText('LIFT  01', 448, 157);
              for (const x of [26, 862]) for (const y of [20, 172]) ctx.fillRect(x, y, 10, 10);
            }),
            roughness: 0.89,
            metalness: 0.02,
          }),
        ),
      );
      mainSign.material.emissiveMap = mainSign.material.map;
      mainSign.material.emissive.setHex(0xffb45f);
      mainSign.material.emissiveIntensity = 0.42;
      lobbyCircuit.push(mainSign.material);
      mainSign.position.set(LIFT_CENTER_X, 3.095, -5.691);
      mainSign.receiveShadow = true;
      root.add(mainSign);

      const liftPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.303),
        ownMat(
          new THREE.MeshStandardMaterial({
            map: makeLiftPanelTexture(ownedTextures),
            emissive: 0x22100a,
            emissiveIntensity: 0.45,
            roughness: 0.92,
          }),
        ),
      );
      liftPanel.position.set(-0.31, 1.605, -5.741);
      liftPanel.receiveShadow = true;
      root.add(liftPanel);

      const stairDirSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.65, 0.42),
        ownMat(
          new THREE.MeshStandardMaterial({
            map: makeSignTexture(ownedTextures, 'STAIRS UP ↑', 'CONSERVATORY · DECK 9'),
            roughness: 0.42,
            metalness: 0.12,
          }),
        ),
      );
      // Clear of the wall's datum rail (its face is at z -5.971), so the rail never cuts through the sign.
      stairDirSign.position.set(FLIGHT_A_CENTER_X, 2.42, -5.923);
      stairDirSign.receiveShadow = true;
      root.add(stairDirSign);
    } else {
      const stencil = new THREE.Mesh(
        new THREE.PlaneGeometry(1.22, 0.58),
        ownMat(
          new THREE.MeshStandardMaterial({
            map: makeDeckStencilTexture(ownedTextures, d),
            roughness: 0.45,
            metalness: 0.12,
          }),
        ),
      );
      stencil.position.set(LIFT_CENTER_X, baseY + 3.12, LIFT_WALL_Z + 0.285);
      stencil.receiveShadow = true;
      root.add(stencil);
    }
  }

  // 4. Optional Playable Deck 1 Cutscene Continuity Props: Armored Concourse Bulkhead, Red Warning Beacon & CCTV Terminal
  let deck1Bulkhead: Deck1BulkheadHandle | null = null;
  if (includeDeck1Bulkhead) {
    const doorGroup = new THREE.Group();
    doorGroup.name = 'deck1_concourse_bulkhead';
    doorGroup.position.set(-5.94, 0, -1.6);

    const frameL = new THREE.Mesh(slab(0.24, 2.75, 0.22, 1), darkSteel);
    frameL.position.set(0.08, 1.375, -1.04);
    const frameR = new THREE.Mesh(slab(0.24, 2.75, 0.22, 1), darkSteel);
    frameR.position.set(0.08, 1.375, 1.04);
    const frameTop = new THREE.Mesh(slab(0.28, 0.24, 2.3, 1), darkSteel);
    frameTop.position.set(0.1, 2.64, 0);
    const darkVoid = new THREE.Mesh(
      new THREE.PlaneGeometry(1.86, 2.52),
      ownMat(new THREE.MeshBasicMaterial({ color: 0x020305 })),
    );
    darkVoid.position.set(0.015, 1.26, 0);
    darkVoid.rotation.y = Math.PI / 2;

    const doorLeaf = new THREE.Group();
    doorLeaf.position.set(0.09, 0, 0);
    const leafSlab = new THREE.Mesh(slab(0.16, 2.5, 1.84, 1), paint.ivory);
    leafSlab.position.set(0, 1.25, 0);
    leafSlab.castShadow = true;
    leafSlab.receiveShadow = true;
    const doorSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.61, 0.148),
      ownMat(
        new THREE.MeshStandardMaterial({
          map: makeSignTexture(ownedTextures, 'DECK 1 · CONCOURSE ACCESS', 'ARMORED BULKHEAD · SEALED', '#ff5a3c'),
          roughness: 0.42,
        }),
      ),
    );
    doorSign.position.set(0.115, 1.78, 0);
    doorSign.rotation.y = Math.PI / 2;
    doorLeaf.add(leafSlab, doorSign);
    doorGroup.add(frameL, frameR, frameTop, darkVoid, doorLeaf);
    root.add(doorGroup);

    const beaconDomeMaterial = ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x881414,
        emissive: 0xff2218,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
    );
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), darkSteel);
    beaconBase.rotation.z = Math.PI / 2;
    beaconBase.position.set(-5.92, 2.86, -1.6);
    const beaconDome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), beaconDomeMaterial);
    beaconDome.position.set(-5.84, 2.86, -1.6);
    root.add(beaconBase, beaconDome);

    buildLobbyDetail(root, doorLeaf, { ...paint, steel: brushedSteel, dark: darkSteel, grate: grateMat, own: ownMat, texture, circuit: lobbyCircuit });
    const fittings = dressStairwellLobby(root, doorLeaf, {
      enamel: paint.enamel, ivory: paint.ivory, own: ownMat, texture,
      steel: brushedSteel, dark: darkSteel, teal: paint.blue, amber: yellowRail, hazard: hazardMat,
      lamp: ownMat(new THREE.MeshStandardMaterial({ emissive: 0xffbd6a, emissiveIntensity: 0.65 })),
      sign: (title, line, accent) => ownMat(new THREE.MeshStandardMaterial({
        map: makeSignTexture(ownedTextures, title, line, accent), roughness: 0.64,
      })),
    });
    const termHousing = new THREE.Mesh(slab(1.22, 0.82, 0.22, 1), darkSteel);
    termHousing.position.set(SCREEN.x, SCREEN.y, SCREEN.z - 0.122);
    termHousing.castShadow = true;
    termHousing.receiveShadow = true;

    let monCanvas: HTMLCanvasElement | null = null;
    let monTex: THREE.Texture;
    if (typeof document !== 'undefined') {
      monCanvas = document.createElement('canvas');
      monCanvas.width = 512;
      monCanvas.height = 280;
      drawBulkheadMonitor(monCanvas, 80, false);
      monTex = new THREE.CanvasTexture(monCanvas);
      monTex.colorSpace = THREE.SRGBColorSpace;
      ownedTextures.add(monTex);
    } else {
      monTex = new THREE.DataTexture(new Uint8Array([36, 12, 12, 255]), 1, 1);
      monTex.needsUpdate = true;
      ownedTextures.add(monTex);
    }
    const termScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.63),
      ownMat(new THREE.MeshBasicMaterial({ map: monTex })),
    );
    termScreen.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
    root.add(termHousing, termScreen);

    deck1Bulkhead = {
      doorGroup,
      doorLeaf,
      beaconDomeMaterial,
      monitor: termScreen,
      ...fittings,
      setDeskPower(powered) {
        termScreen.material.color.setHex(powered ? 0xffffff : 0x020609);
        const ctx = monCanvas?.getContext('2d');
        if (!ctx || !powered) return;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#062128';
        ctx.fillRect(0, 0, 512, 280);
        ctx.fillStyle = '#6cdce2';
        ctx.font = 'bold 23px monospace';
        ctx.fillText('01   /   LIFT SURVEILLANCE', 22, 38);
        for (const [i, label] of ['CAR', 'APPROACH', 'SHAFT', 'LANDING'].entries()) {
          const x = 22 + (i % 2) * 240;
          const y = 58 + Math.floor(i / 2) * 106;
          ctx.fillStyle = i ? '#123c47' : '#99e4dc';
          ctx.fillRect(x, y, 226, 94);
          ctx.fillStyle = i ? '#9ddad9' : '#062128';
          ctx.fillText('0' + (i + 1) + '  ' + label, x + 18, y + 54);
        }
        monTex.needsUpdate = true;
      },
      setStatus(integrityPct, breached) {
        termScreen.material.color.setHex(0xffffff);
        if (monCanvas) {
          drawBulkheadMonitor(monCanvas, integrityPct, breached);
          monTex.needsUpdate = true;
        }
      },
      setBreached(breached, flight) {
        if (breached) {
          // Torn off and thrown across Deck 1 (D10). The door group is unrotated, so its local offsets are world ones.
          const ox = doorGroup.position.x;
          const oz = doorGroup.position.z;
          const t = flight ?? DOOR_SETTLE_S;
          const hitX = DOOR_IMPACT.x - 0.12 - ox;
          const hitZ = DOOR_IMPACT.z - oz;
          if (t < DOOR_FLIGHT_S) {
            // In the air: out of the frame, a low arc, yawing and tumbling as it goes.
            const k = t / DOOR_FLIGHT_S;
            doorLeaf.position.set(0.09 + (hitX - 0.09) * k, Math.sin(k * Math.PI) * 0.45 + 0.05 * k, hitZ * k);
            doorLeaf.rotation.set(0.35 * k, 0.5 * k, -0.25 * k);
          } else {
            // Off Flight 1A's side, its foot stays by the flight and it topples back west, slapping down flat on the deck
            // (the leaf stands from its foot, so a quarter turn about Z lays it out west of it), rocking still.
            const k = Math.min(1, (t - DOOR_FLIGHT_S) / (DOOR_SETTLE_S - DOOR_FLIGHT_S));
            const fall = Math.min(1, k * 1.6) ** 2;
            const rock = k > 0.62 ? (1 - k) * Math.sin((k - 0.62) * 40) * 0.05 : 0;
            doorLeaf.position.set(hitX - 0.15, 0.05 + 0.05 * fall, hitZ + 0.2 * fall);
            doorLeaf.rotation.set(0.35 * (1 - fall), 0.5 + 0.3 * fall, -0.25 + (Math.PI / 2 + 0.25) * fall - rock);
          }
        } else {
          doorLeaf.position.set(0.09, 0, 0);
          doorLeaf.rotation.set(0, 0, 0);
        }
        if (monCanvas) {
          drawBulkheadMonitor(monCanvas, breached ? 0 : 80, breached);
          monTex.needsUpdate = true;
        }
      },
    };
  }

  // 5. Instanced open metal-grate treads for all non-collapsible flights (8 Flight As + 4 lower Flight Bs = 12 flights)
  const collapsibleSet = new Set<number>(COLLAPSIBLE_FLIGHT_B_DECKS);
  const staticFlightCount = DECK_COUNT + (DECK_COUNT - collapsibleSet.size); // 8 + 4 = 12 flights
  const totalTreads = staticFlightCount * STEPS_PER_FLIGHT;
  const treadMesh = new THREE.InstancedMesh(metricPlane(FLIGHT_WIDTH - 0.14, STEP_TREAD - 0.05), grateMat, totalTreads);
  const nosingMesh = new THREE.InstancedMesh(slab(FLIGHT_WIDTH - 0.1, 0.024, 0.036, 0.5), yellowRail, totalTreads);
  const treadFrameL = new THREE.InstancedMesh(slab(FLIGHT_WIDTH - 0.1, 0.052, 0.046, 1), darkSteel, totalTreads);
  for (const im of [treadMesh, nosingMesh, treadFrameL]) {
    im.castShadow = true;
    im.receiveShadow = true;
  }

  // Dedicated collapsible outer Flight B groups (`8, 7, 6, 5`), each pivoted at its top north hinge (`topY`)
  const flightBGroups = new Map<CollapsibleFlightDeck, THREE.Group>();
  const flightSparkMaterials = new Map<CollapsibleFlightDeck, THREE.MeshBasicMaterial>();
  for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) {
    const grp = new THREE.Group();
    grp.name = cd === 8 ? 'stairwell_flight_8b' : `stairwell_flight_${cd}b`;
    grp.position.set(FLIGHT_B_CENTER_X, cd * DECK_HEIGHT, FLIGHT_Z_NORTH);
    root.add(grp);
    flightBGroups.set(cd, grp);

    const sparkMat = ownMat(
      new THREE.MeshBasicMaterial({
        color: 0xffb85c,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    flightSparkMaterials.set(cd, sparkMat);
  }
  const flight8BGroup = flightBGroups.get(8)!;

  const postTransforms: THREE.Matrix4[] = [];
  // The sloping rail passes the centre of a tread half a rise below its top edge.
  const postOnStep = (x: number, y: number, z: number) => {
    const h = 1.02 - STEP_RISE / 2;
    postTransforms.push(new THREE.Matrix4().makeScale(1, h / 1.02, 1).setPosition(x, y + h / 2, z));
  };
  const rotXNeg90 = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  let treadIdx = 0;

  // The exposed top landing catches Giles's beam at grazing incidence. A
  // scuffed finish keeps the reflected hotspot off the edge of the collapse.
  const topGrate = ownMat(grateMat.clone());
  if (topGrate instanceof THREE.MeshStandardMaterial) {
    topGrate.color.multiplyScalar(0.66);
    topGrate.roughness = 1;
    topGrate.roughnessMap = null;
    topGrate.metalness = 0.42;
  }
  const addLandingFrameAndGrate = (
    xMin: number,
    xMax: number,
    zMin: number,
    zMax: number,
    y: number,
    rails: { northToX?: number; south?: boolean; west?: boolean; east?: boolean; southToX?: number; inspection?: boolean },
  ): void => {
    const w = xMax - xMin;
    const d = zMax - zMin;
    const cx = (xMin + xMax) / 2;
    const cz = (zMin + zMax) / 2;

    // Open-grate walking surface sits +6 mm proud of perimeter support beams so zero coplanar faces z-fight!
    if (rails.inspection) {
      // A load-rated viewing pane inset in the inspection bay. Dense grating here
      // hides the door as soon as the player looks down at a steep angle.
      const pane = new THREE.Mesh(metricPlane(w - 0.12, d - 0.12), ownMat(new THREE.MeshStandardMaterial({
        color: 0x478687, roughness: 0.19, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false,
      })));
      pane.rotation.x = -Math.PI / 2;
      pane.position.set(cx, y, cz);
      structure.add(pane);
      for (const x of [xMin + 0.18, xMax - 0.18]) {
        const edge = new THREE.Mesh(slab(0.22, 0.046, d - 0.19), darkSteel);
        edge.position.set(x, y - 0.018, cz);
        const stripe = new THREE.Mesh(slab(0.034, 0.012, d - 0.19), yellowRail);
        stripe.position.set(x, y + 0.012, cz);
        structure.add(edge, stripe);
      }
      for (const z of [zMin + 0.18, zMax - 0.18]) {
        const clamp = new THREE.Mesh(slab(w - 0.59, 0.046, 0.18), brushedSteel);
        clamp.position.set(cx, y - 0.018, z);
        structure.add(clamp);
      }
    } else {
      const grate = new THREE.Mesh(metricPlane(w - 0.12, d - 0.12), y === DECK_COUNT * DECK_HEIGHT ? topGrate : grateMat);
      grate.rotation.x = -Math.PI / 2;
      grate.position.set(cx, y, cz);
      grate.castShadow = true;
      grate.receiveShadow = true;
      structure.add(grate);
    }

    const beamH = SLAB_THICKNESS - 0.008;
    const beamY = y - 0.008 - beamH / 2;
    const beamT = 0.09;
    const nBeam = new THREE.Mesh(slab(w, beamH, beamT, 1), darkSteel);
    nBeam.position.set(cx, beamY, zMin + beamT / 2);
    const sBeam = new THREE.Mesh(slab(w, beamH, beamT, 1), darkSteel);
    sBeam.position.set(cx, beamY, zMax - beamT / 2);
    const wBeam = new THREE.Mesh(slab(beamT, beamH, d - beamT * 2, 1), darkSteel);
    wBeam.position.set(xMin + beamT / 2, beamY, cz);
    const eBeam = new THREE.Mesh(slab(beamT, beamH, d - beamT * 2, 1), darkSteel);
    eBeam.position.set(xMax - beamT / 2, beamY, cz);
    for (const b of [nBeam, sBeam, wBeam, eBeam]) {
      b.castShadow = true;
      b.receiveShadow = true;
    }
    structure.add(nBeam, sBeam, wBeam, eBeam);

    const addEdgeRail = (a: THREE.Vector3, b: THREE.Vector3): void => {
      structure.add(barBetween(new THREE.Vector3(a.x, y + 1.02, a.z), new THREE.Vector3(b.x, y + 1.02, b.z), 0.036, yellowRail));
      structure.add(barBetween(new THREE.Vector3(a.x, y + 0.52, a.z), new THREE.Vector3(b.x, y + 0.52, b.z), 0.023, yellowRail));
      const dist = a.distanceTo(b);
      const segs = Math.max(1, Math.round(dist / 1.25));
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = THREE.MathUtils.lerp(a.x, b.x, t);
        const pz = THREE.MathUtils.lerp(a.z, b.z, t);
        postTransforms.push(new THREE.Matrix4().makeTranslation(px, y + 0.51, pz));
      }
    };
    if (rails.west) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMin + 0.06), new THREE.Vector3(xMin + 0.06, 0, zMax - 0.06));
    if (rails.east) addEdgeRail(new THREE.Vector3(xMax - 0.06, 0, zMin + 0.06), new THREE.Vector3(xMax - 0.06, 0, zMax - 0.06));
    if (rails.south) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMax - 0.06), new THREE.Vector3((rails.southToX ?? xMax) - 0.06, 0, zMax - 0.06));
    if (rails.northToX) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMin + 0.06), new THREE.Vector3(rails.northToX - 0.06, 0, zMin + 0.06));
  };

  for (let d = 1; d <= DECK_COUNT; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const midY = baseY + HALF_DECK_HEIGHT;
    const topY = baseY + DECK_HEIGHT;

    // --- Flight A (inner, X = +2.2): climbs South from (Z = -3.2, baseY) to (Z = +1.6, midY) ---
    // Each tread is drawn at its collider's top, so feet stand on the grate, not above it.
    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const y = baseY + (s + 1) * STEP_RISE;
      const z = FLIGHT_Z_NORTH + (s + 0.5) * STEP_TREAD;
      m4.makeTranslation(FLIGHT_A_CENTER_X, y, z).multiply(rotXNeg90);
      treadMesh.setMatrixAt(treadIdx, m4);
      // Front safety nosing sits strictly ahead of grate edge; support frame sits 6 mm below grate plane!
      m4.makeTranslation(FLIGHT_A_CENTER_X, y + 0.006, z - STEP_TREAD * 0.48);
      nosingMesh.setMatrixAt(treadIdx, m4);
      m4.makeTranslation(FLIGHT_A_CENTER_X, y - 0.035, z - STEP_TREAD * 0.44);
      treadFrameL.setMatrixAt(treadIdx, m4);
      treadIdx++;

      if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
        if (d !== 1 || s > 0) postOnStep(FLIGHT_A_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, y, z);
        postOnStep(FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2 - 0.06, y, z);
      }
    }
    for (const edgeX of [FLIGHT_A_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2 - 0.06]) {
      const openStart = d === 1 && edgeX < FLIGHT_A_CENTER_X;
      const railZ = FLIGHT_Z_NORTH + (openStart ? 2 * STEP_TREAD : 0);
      const railY = baseY + (openStart ? 2 * STEP_RISE : 0);
      if (openStart) root.add(barBetween(
        new THREE.Vector3(edgeX, railY, railZ), new THREE.Vector3(edgeX, railY + 1.02, railZ), 0.028, yellowRail,
      ));
      structure.add(
        barBetween(
          new THREE.Vector3(edgeX, baseY - 0.06, FLIGHT_Z_NORTH),
          new THREE.Vector3(edgeX, midY - 0.06, FLIGHT_Z_SOUTH),
          0.065,
          darkSteel,
        ),
        barBetween(
          new THREE.Vector3(edgeX, railY + 1.02, railZ),
          new THREE.Vector3(edgeX, midY + 1.02, FLIGHT_Z_SOUTH),
          0.036,
          yellowRail,
        ),
        barBetween(
          new THREE.Vector3(edgeX, railY + 0.52, railZ),
          new THREE.Vector3(edgeX, midY + 0.52, FLIGHT_Z_SOUTH),
          0.019,
          yellowRail,
        ),
      );
    }

    // --- South Mid-Landing (y = midY, X: +1.1..+5.9, Z: +1.6..+4.4) ---
    addLandingFrameAndGrate(midWest(d), 5.9, FLIGHT_Z_SOUTH, 4.4, midY, { west: true, south: true, ...(d === 7 ? { northToX: 1.1 } : {}) });

    // --- Flight B (outer, X = +4.8): climbs North from (Z = +1.6, midY) to (Z = -3.2, topY) ---
    const collapseGroup = flightBGroups.get(d as CollapsibleFlightDeck);
    if (collapseGroup) {
      const pivotX = FLIGHT_B_CENTER_X;
      const pivotY = topY;
      const pivotZ = FLIGHT_Z_NORTH;
      const treadGeoB = metricPlane(FLIGHT_WIDTH - 0.14, STEP_TREAD - 0.05);
      const nosingGeoB = slab(FLIGHT_WIDTH - 0.1, 0.024, 0.036, 0.5);
      const frameGeoB = slab(FLIGHT_WIDTH - 0.1, 0.052, 0.046, 1);
      const postHeight = 1.02 - STEP_RISE / 2;
      const postGeoB = new THREE.CylinderGeometry(0.026, 0.026, postHeight, 8);
      for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
        const ly = midY + (s + 1) * STEP_RISE - pivotY;
        const lz = FLIGHT_Z_SOUTH - (s + 0.5) * STEP_TREAD - pivotZ;
        const tread = new THREE.Mesh(treadGeoB, grateMat);
        tread.rotation.x = -Math.PI / 2;
        tread.position.set(0, ly, lz);
        tread.castShadow = true;
        tread.receiveShadow = true;
        const nosing = new THREE.Mesh(nosingGeoB, yellowRail);
        nosing.position.set(0, ly + 0.006, lz + STEP_TREAD * 0.48);
        nosing.castShadow = true;
        const frame = new THREE.Mesh(frameGeoB, darkSteel);
        frame.position.set(0, ly - 0.035, lz + STEP_TREAD * 0.44);
        collapseGroup.add(tread, nosing, frame);
        if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
          const post = new THREE.Mesh(postGeoB, yellowRail);
          post.position.set(-FLIGHT_WIDTH / 2 + 0.06, ly + postHeight / 2, lz);
          post.castShadow = true;
          collapseGroup.add(post);
        }
      }
      for (const lx of [-FLIGHT_WIDTH / 2 + 0.06, FLIGHT_WIDTH / 2 - 0.06]) {
        collapseGroup.add(
          barBetween(
            new THREE.Vector3(lx, midY - 0.06 - pivotY, FLIGHT_Z_SOUTH - pivotZ),
            new THREE.Vector3(lx, -0.06, 0),
            0.065,
            d === DECK_COUNT ? rustAccentMat : darkSteel,
          ),
        );
      }
      // Corroded gusset hanger plates on Flight 8B foreshadowing its structural shear
      if (d === DECK_COUNT) {
        for (const lx of [-FLIGHT_WIDTH / 2 + 0.08, FLIGHT_WIDTH / 2 - 0.08]) {
          const gusset = new THREE.Mesh(slab(0.14, 0.28, 0.34, 1), rustAccentMat);
          gusset.position.set(lx, -0.14, 0.16);
          collapseGroup.add(gusset);
        }
      }
      // Spark-flash emissive bar along hinge & outer stringer so each domino shear visibly flashes in the dark shaft
      const sparkMat = flightSparkMaterials.get(d as CollapsibleFlightDeck)!;
      const sparkBar = new THREE.Mesh(new THREE.BoxGeometry(FLIGHT_WIDTH - 0.2, 0.08, 0.22), sparkMat);
      sparkBar.position.set(0, -0.04, 0.14);
      collapseGroup.add(sparkBar);

      const railLx = FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06 - pivotX;
      collapseGroup.add(
        barBetween(
          new THREE.Vector3(railLx, midY + 1.02 - pivotY, FLIGHT_Z_SOUTH - pivotZ),
          new THREE.Vector3(railLx, 1.02, 0),
          0.036,
          yellowRail,
        ),
        barBetween(
          new THREE.Vector3(railLx, midY + 0.52 - pivotY, FLIGHT_Z_SOUTH - pivotZ),
          new THREE.Vector3(railLx, 0.52, 0),
          0.019,
          yellowRail,
        ),
      );
    } else {
      for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
        const y = midY + (s + 1) * STEP_RISE;
        const z = FLIGHT_Z_SOUTH - (s + 0.5) * STEP_TREAD;
        m4.makeTranslation(FLIGHT_B_CENTER_X, y, z).multiply(rotXNeg90);
        treadMesh.setMatrixAt(treadIdx, m4);
        m4.makeTranslation(FLIGHT_B_CENTER_X, y + 0.006, z + STEP_TREAD * 0.48);
        nosingMesh.setMatrixAt(treadIdx, m4);
        m4.makeTranslation(FLIGHT_B_CENTER_X, y - 0.035, z + STEP_TREAD * 0.44);
        treadFrameL.setMatrixAt(treadIdx, m4);
        treadIdx++;

        if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
          postOnStep(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, y, z);
        }
      }
      for (const edgeX of [FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, FLIGHT_B_CENTER_X + FLIGHT_WIDTH / 2 - 0.06]) {
        structure.add(
          barBetween(
            new THREE.Vector3(edgeX, midY - 0.06, FLIGHT_Z_SOUTH),
            new THREE.Vector3(edgeX, topY - 0.06, FLIGHT_Z_NORTH),
            0.065,
            darkSteel,
          ),
        );
      }
      structure.add(
        barBetween(
          new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, midY + 1.02, FLIGHT_Z_SOUTH),
          new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, topY + 1.02, FLIGHT_Z_NORTH),
          0.036,
          yellowRail,
        ),
        barBetween(
          new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, midY + 0.52, FLIGHT_Z_SOUTH),
          new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, topY + 0.52, FLIGHT_Z_NORTH),
          0.019,
          yellowRail,
        ),
      );
    }

    // --- Upper North Main Deck Landing (y = topY = Deck d+1) + Open-Grate Lift Access Bridge ---
    // Deck 9 is the top: no Flight A climbs on from its south edge, so that edge is railed to the centre rail (D10).
    addLandingFrameAndGrate(1.1, 5.9, -5.9, FLIGHT_Z_NORTH, topY, d === DECK_COUNT ? { south: true, southToX: TOP_RAIL_TO_X } : {});
    const overlook = d + 1 === 4;
    addLandingFrameAndGrate(-3.6, 1.1, -5.9, bridgeEnd, topY, { west: true, south: true, southToX: overlook ? bayWest : 1.1 });
    if (overlook) addLandingFrameAndGrate(bayWest, 1.1, bridgeEnd, bayEnd, topY, { west: true, south: true, inspection: true });

    // --- Inner-Column Trunk Riser Appliance (`X = INNER_COLUMN_X`, overhanging the 7m x 9m open shaft!) ---
    const liveLedMat = ownMat(
      new THREE.MeshStandardMaterial({
        color: 0xffc668,
        emissive: 0xffa634,
        emissiveIntensity: 1.6,
        roughness: 0.3,
      }),
    );
    const faultLedMat = ownMat(
      new THREE.MeshStandardMaterial({
        color: 0x3a0808,
        emissive: 0xff1e14,
        emissiveIntensity: 0, // Ignites dimly to 1.35 ONLY once smashed!
        roughness: 0.35,
      }),
    );
    // Riser decks only (1, 3, 5, 7): on the west face of the inner column at the foot of Flight A, hung over the shaft.
    const riserIdx = (RISER_DECKS as readonly number[]).indexOf(d);
    if (riserIdx >= 0) {
      const appKind: 'breaker_cabinet' | 'transformer_box' = riserIdx % 2 === 0 ? 'breaker_cabinet' : 'transformer_box';
      const appPos: [number, number, number] = [INNER_COLUMN_X - 0.11, baseY + 1.28, d === 1 ? FLIGHT_Z_SOUTH : FLIGHT_Z_NORTH];
      // yaw = -PI/2 turns local +Z into world -X, straight out over the open shaft.
      const appYaw = -Math.PI / 2;
      const beaconMat = ownMat(
        new THREE.MeshStandardMaterial({ color: 0x5a3200, emissive: 0xff9a1f, emissiveIntensity: 0, roughness: 0.25 }),
      );
      const builtApp = buildPowerAppliance(appKind, darkSteel, brushedSteel, hazardMat, liveLedMat, faultLedMat, beaconMat);
      builtApp.group.position.fromArray(appPos);
      builtApp.group.rotation.y = appYaw;
      builtApp.group.scale.setScalar(RISER_BOX_SCALE);
      // Local +Z is world -X here: the light sits inside the housing, out over the shaft from the backplate.
      const lightPosition: [number, number, number] = [appPos[0] - 0.2 * RISER_BOX_SCALE, appPos[1], appPos[2]];
      root.add(builtApp.group);
      appliances.push({
        deck: d,
        kind: appKind,
        position: appPos,
        yaw: appYaw,
        group: builtApp.group,
        separableParts: builtApp.separableParts,
        liveLedMaterial: liveLedMat,
        faultLedMaterial: faultLedMat,
        beaconMaterial: beaconMat,
        lightPosition,
      });
    }

    // --- Baffled Per-Deck Angled Down-and-Across Sconces (recessed diffuser inside dark steel cowl -> zero floating white brick!) ---
    const tubeMat = ownMat(
      new THREE.MeshStandardMaterial({
        color: d === 1 ? 0xcfe8f8 : 0x193539,
        emissive: d === 1 ? 0x8cc4e4 : 0x81f4e4,
        emissiveIntensity: 1.15,
        roughness: d === 1 ? 0.3 : 0.73,
      }),
    );
    const deckLights: THREE.SpotLight[] = [];
    const deckBaseIntensities: number[] = [];
    const deckEmissives: THREE.MeshStandardMaterial[] = riserIdx >= 0 ? [tubeMat, liveLedMat] : [tubeMat];
    const deckBaseEmissives: number[] = riserIdx >= 0 ? [1.15, 1.6] : [1.15];
    if (d === 1) for (const material of lobbyCircuit) {
      deckEmissives.push(material);
      deckBaseEmissives.push(material.emissiveIntensity);
    }

    const addDeckSconce = (
      atPos: [number, number, number],
      aim: [number, number, number],
      color: number,
      intensity: number,
      distance: number,
      angle: number,
      castShadow: boolean,
    ): THREE.SpotLight | null => {
      if (d === 1) {
        const onEast = atPos[0] > 2.5;
        const onWest = atPos[0] < -2.5;
        const cowl = new THREE.Group();
        cowl.position.set(atPos[0], atPos[1], atPos[2]);
        if (onWest) cowl.rotation.y = Math.PI;
        else if (!onEast) cowl.rotation.y = Math.PI / 2;

        // Shielded industrial cowl: top visor, side cheeks, and recessed downward-angled lens
        const back = new THREE.Mesh(slab(0.1, 0.2, 0.88, 1), darkSteel);
        back.position.set(0.18, 0.02, 0);
        const visor = new THREE.Mesh(slab(0.24, 0.04, 0.9, 1), darkSteel);
        visor.position.set(0.08, 0.11, 0);
        visor.rotation.z = 0.28;
        visor.castShadow = true;
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.74), tubeMat);
        lens.position.set(0.1, 0.01, 0);
        cowl.add(back, visor, lens);
        if (!onEast && !onWest) {
          const drop = baseY + 3.91 - atPos[1];
          const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.07, drop, 0.13), darkSteel);
          hanger.position.set(0.17, drop / 2, 0);
          cowl.add(hanger);
        }
        root.add(cowl);
      }

      if (!createLights) return null;
      const spot = new THREE.SpotLight(color, intensity, distance, angle, 0.62, 1.85);
      spot.position.fromArray(atPos);
      spot.target.position.fromArray(aim);
      root.add(spot, spot.target);
      if (castShadow) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.radius = 3.0;
        spot.shadow.bias = -0.0005;
        spot.shadow.normalBias = 0.02;
        spot.shadow.camera.near = 0.25;
        spot.shadow.camera.far = distance;
      }
      lights.push(spot);
      deckLights.push(spot);
      deckBaseIntensities.push(intensity);
      return spot;
    };

    const shadowsOn = shadowDeckSet.has(d);
    if (d === 1) {
      addDeckSconce([5.72, baseY + 3.12, -0.8], [1.15, baseY + 0.35, -0.8], 0xa6d2ee, 68, 9, 1, shadowsOn);
      addDeckSconce([5.72, midY + 2.52, 3.4], [1.55, midY - 0.15, 1.3], 0xc9e7fa, 42, 8.2, 0.94, false);
    } else if (createLights) {
      for (const slot of lightSlots) {
        if (slot.deck !== d) continue;
        const [x, y, z] = slot.pos;
        addDeckSconce([x, y, z], [x + slot.aim[0], y + slot.aim[1], z + slot.aim[2]],
          slot.color, slot.intensity, slot.range, THREE.MathUtils.degToRad(slot.cone), shadowsOn && slot.shadow);
      }
    }
    if (d === 1 && includeLobbyHeroLight) {
      for (const lamp of lobbyLamps) addDeckSconce(lamp.pos, lamp.target, lamp.color, lamp.intensity, lamp.range, 1.01, false);
      addDeckSconce([-2, 3.45, -3.35], [-1.6, 1.3, -5.8], 0xcde6ed, 14, 12.0, 1.02, true);
      addDeckSconce([0.85, 3.45, 2.85], [-2.45, 1.25, -1.65], 0xffebd0, 33, 10.5, 0.98, false);
    }

    decks.push({
      deck: d,
      lights: deckLights,
      baseIntensities: deckBaseIntensities,
      emissiveMaterials: deckEmissives,
      baseEmissives: deckBaseEmissives,
    });
    deckPower.set(d, 1);
  }

  const updateSpill = dressDescent(root, plating, darkSteel, yellowRail, decks.slice(1).map((deck) => deck.emissiveMaterials[0]!), texture, ownMat);
  const workLens = decks[7]!.emissiveMaterials[0]!;
  const haze = dressShaft(root, { ...paint, dark: darkSteel, steel: brushedSteel, rust: rustAccentMat, own: ownMat }, postTransforms, workLens);
  const updateShaft = () => {
    updateSpill();
    haze.value = 0.12 * workLens.emissiveIntensity;
  };
  updateShaft();
  batchStructure(structure);
  for (const flight of flightBGroups.values()) batchStructure(flight);
  treadMesh.instanceMatrix.needsUpdate = true;
  nosingMesh.instanceMatrix.needsUpdate = true;
  treadFrameL.instanceMatrix.needsUpdate = true;
  root.add(treadMesh, nosingMesh, treadFrameL);

  const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.023, 0.023, 1.02, 8), yellowRail, postTransforms.length);
  postTransforms.forEach((mat, i) => postMesh.setMatrixAt(i, mat));
  postMesh.castShadow = true;
  postMesh.receiveShadow = true;
  postMesh.instanceMatrix.needsUpdate = true;
  root.add(postMesh);

  let liftFaultLight: THREE.SpotLight | null = null;
  if (createLights) {
    liftFaultLight = new THREE.SpotLight(0xffac5d, 4.2, 9.5, 0.85, 0.68, 1.7);
    liftFaultLight.position.set(LIFT_CENTER_X + 0.5, 3.85, -3.25);
    liftFaultLight.target.position.set(LIFT_CENTER_X, 1.35, LIFT_WALL_Z);
    root.add(liftFaultLight, liftFaultLight.target);
    lights.push(liftFaultLight);
  }

  const setDeckPower = (deck: number, level: number): void => {
    const clamped = Math.max(0, Math.min(1, level));
    deckPower.set(deck, clamped);
    const spec = decks.find((x) => x.deck === deck);
    if (!spec) return;
    spec.lights.forEach((l, i) => {
      l.intensity = spec.baseIntensities[i]! * clamped;
    });
    spec.emissiveMaterials.forEach((em, i) => {
      em.emissiveIntensity = spec.baseEmissives[i]! * clamped;
    });
    updateShaft();
    const app = appliances.find((a) => a.deck === deck);
    if (app) {
      app.faultLedMaterial.emissiveIntensity = clamped <= 0.02 ? 1.35 : 0;
    }
  };

  const getDeckPower = (deck: number): number => deckPower.get(deck) ?? 0;

  const dispose = (): void => {
    const geometries = new Set<THREE.BufferGeometry>();
    root.traverse((o) => {
      const mObj = o as THREE.Mesh;
      if (mObj.isMesh && mObj.geometry) geometries.add(mObj.geometry);
    });
    for (const g of geometries) g.dispose();
    for (const t of ownedTextures) t.dispose();
    for (const mat of ownedMaterials) mat.dispose();
    for (const l of lights) l.dispose();
    root.clear();
  };

  return {
    root,
    updateShaft,
    lights,
    decks,
    appliances,
    liftFaultLight,
    deckNine,
    flight8BGroup,
    flightBGroups,
    flightSparkMaterials,
    deck1Bulkhead,
    setDeckPower,
    getDeckPower,
    dispose,
  };
}
