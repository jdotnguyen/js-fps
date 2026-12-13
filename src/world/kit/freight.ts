import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { ManualCaster, shadowCasters } from '../../render/shadowCasters.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { post, slab } from './shapes.ts';
import { bloodTextureMaterial } from './transit.ts';
import { freightSign } from './signage.ts';
import { movingFrame, looseCargo, stock } from './ep02/freight/rackwork.ts';
import { chuteConsole } from './ep02/freight/dispatch.ts';
import { MOTES, PUFF, StalkerTremor, dustGroup, impactFelt, type PoseSample } from './ep02/freight/tremor.ts';
import { PieceBuilder, boolParam, numParam, strParam, type LatchedPhysicsHandle, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';

/**
 * Episode 2 Port Wing Freight Storage kit pieces (openspec ep02-freight-storage).
 * The research wing fits painted receiving bays to the same moving frames and cargo.
 * - 4.8 m tall × 7.0 m long clean racks
 * - Giant rotating ceiling exhaust fan on a down-rod, its real blades casting the shadow of a warm ceiling spot
 * - Elevated +2.2 m two-stair Mezzanine Motor Control Booth
 * - Clean crisp TAG signage (`freight_sign`), clean dispatch grille, hopper, chute cover
 * - Cutscene 1 dragged crewman body & 132-decal instanced blood massacre (3 draw calls)
 */

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/**
 * The ceiling fan's dimensions in `freight_fan`-local metres (design D8). The rotor hangs on a down-rod so its blades
 * turn at y = 5.0: above the 4.8 m racks, and a lamp-to-floor / lamp-to-blade ratio of about 3.4, so a 0.3 m blade
 * throws a band about 1 m wide. The hoist-clearance test reads these.
 */
export const FREIGHT_FAN = {
  ceilingY: 7.18,
  lightY: 7.06,
  rotorY: 5.0,
  hubRadius: 0.1,
  bladeLength: 2.04,
  bladeWidth: 0.3,
  /** Blade centre from the axis; the tip is at `bladeCenter + bladeLength / 2`. */
  bladeCenter: 1.16,
  rodRadius: 0.04,
} as const;

/** Hoist cradle poses in `freight_hoist`-local coordinates (piece placed at [14, 0, 10]). */
export const HOIST_POSES = {
  /**
   * Idle parked west-north above the racks on initial bright arrival, its girders (x 8.5-9.5) west of the fan's duct ring
   * (x 9.67 on): the bridge runs at the ring's height, so a pose over the fan pushes the girders through it.
   */
  arrival: { x: -5.0, z: -4.2, pitch: 0.14, roll: -0.14 },
  /** Sweeps across the 4.8 m rack rows and Rack S-E partial reveal lane when power restores. */
  reveal_sweep: { x: 5.8, z: 3.4, pitch: -0.22, roll: 0.24 },
  /** Parked beside the east apron after clearing the interlock. */
  parked: { x: 8.6, z: 2.2, pitch: -0.16, roll: 0.2 },
} as const;

export type HoistPoseKey = 'arrival' | 'reveal_sweep' | 'park_sweep' | 'parked';

export interface FreightHoistPayload {
  pose: HoistPoseKey;
  instant?: boolean;
}

export interface FreightGrillePayload {
  open: boolean;
  instant?: boolean;
}

/** Something slammed into the closed grille from the hall (ep02-freight-followups D8): its bars shake, `strength` 0..1. */
export interface FreightGrilleSlamPayload {
  strength: number;
}

export interface FreightControlsPayload {
  hoist: 'idle' | 'sweeping' | 'parked';
  grille: 'locked' | 'ready' | 'opening' | 'open';
  denied?: boolean;
}

export interface FreightChuteLampPayload {
  state: 'idle' | 'warning' | 'cooldown';
}

export interface FreightPowerPayload {
  /** Mains: every hall light on. False leaves the station on backup lighting. */
  on: boolean;
  /**
   * Essential systems only (design 12): the station stays on backup, but the fan turns and its light is lit
   * (the set piece drives `freight_fan_light` itself through the level's per-light control).
   */
  essential?: boolean;
  instant?: boolean;
}

/** Cutscene 2's flask on the glass cart (design 13): whole, or shards on the floor. */
export interface FreightShuttersPayload {
  open: boolean;
  instant?: boolean;
}

/**
 * The cabin reveal's one clock (ep02-freight-sound-and-escape D2): `time` is seconds since the shutters were fully up,
 * sent each frame of the hold (0..`FREIGHT_BREATH.hold`); -1 cancels (a skip, a reset, a restore) and clears what it drew.
 * The rig (`applyFreightBreath`) and the pane's condensation both read it, so they agree with each other and with the
 * sound, and play the same with the sound muted or missing.
 */
export interface FreightBreathPayload {
  time: number;
}

/**
 * Something heavy shifts overhead in the dark (D1's single overhead shift): the suspended Lane 3 load sways on its
 * slings and sheds dust off its top. `strength` 0..1 (default 1). Optional: nothing else sends it.
 */
export interface FreightOverheadShiftPayload {
  strength?: number;
}

/** The hold's beats (s from the shutters fully up), as design D2's table times them. */
export const FREIGHT_BREATH = {
  /** Shutter stop and Josh's startle settle: the creature is still. */
  settle: 0.3,
  /** Slow nasal intake to here: chest and shoulders rise. */
  inhaleEnd: 1.2,
  /** Low chest and throat vibration under the held air, to here. */
  throatEnd: 2.0,
  /** Two short sniffs, each starting here. */
  sniffs: [2.12, 2.42] as readonly number[],
  /** The sniffs and head tilt are over by here. */
  sniffEnd: 2.7,
  /** Heavy exhale to here: shoulders sink, condensation blooms on the pane. */
  exhaleEnd: 3.7,
  /** Listening silence to the end of the hold. */
  hold: 4,
  /** The performance hands back to the gait over this long (s) after the hold. */
  release: 0.25,
} as const;

/** The condensation's bloom on the pane, 0..1 opacity and 0..1 spread, at reveal `time` (it outlasts the hold, then evaporates). */
export const CONDENSATION = {
  /** It forms from this time (just into the exhale) to `full`, holds to the exhale's end, then evaporates by `gone`. */
  from: 2.78,
  full: 3.45,
  gone: 6.4,
} as const;

export function freightCondensation(time: number): { opacity: number; spread: number } {
  const { from, full, gone } = CONDENSATION;
  if (!(time >= from) || time >= gone) return { opacity: 0, spread: 0 };
  if (time < full) {
    const k = smoothstep((time - from) / (full - from));
    return { opacity: k, spread: 0.45 + 0.55 * k };
  }
  if (time <= FREIGHT_BREATH.exhaleEnd) return { opacity: 1, spread: 1 };
  // Evaporating: it thins from the edges in, fastest at first.
  const k = (time - FREIGHT_BREATH.exhaleEnd) / (gone - FREIGHT_BREATH.exhaleEnd);
  const left = (1 - k) * (1 - k);
  return { opacity: left, spread: 0.62 + 0.38 * (1 - k) };
}

/**
 * The Mezzanine's measures (piece-local; the piece stands at [26, 0, 11.2]): the deck, its south edge (the south stair is
 * gone), the deck columns, the north stair's sides (x0 on the hall side), the catwalk along the cabin's west face, the
 * window and its shutters' roll time (s).
 */
export const MEZZANINE = {
  deckY: 2.2,
  south: 3.16,
  columns: [-3.55, -1.65, 1.65, 2.9],
  stair: { x0: 0.55, x1: 1.75 },
  catwalk: { x0: -2.1, x1: -0.5 },
  window: { sill: 3.25, head: 4.95, halfZ: 2.8 },
  shutterRoll: 1.6,
} as const;

export interface FreightBloodPayload {
  visible: boolean;
}

export interface FreightLaneCagePayload {
  smashed: boolean;
  instant?: boolean;
}

/**
 * The hopper lamp (`freight_hopper_lamp`): `kick` adds swing (rad/s; positive swings it north, toward the hopper), `sway`
 * sets it swinging at that amplitude (rad) at once (a restore), `still` stops it hanging straight.
 */
export interface FreightHopperLampPayload {
  /** Which lamp (its `lamp` param: `north`, `south`, `stair_n`); every lamp when left out. */
  lamp?: string;
  kick?: number;
  /** Hang it again (if fallen) swinging this wide (rad), or hanging still. */
  sway?: number;
  still?: boolean;
  /** Its chain snaps: it drops to the floor and lies there, still lit (`fallen`: already lying there). */
  fall?: boolean;
  fallen?: boolean;
}

/** How long a snapped hanging lamp takes to hit the floor (s): its shade's rim from the pivot down to `floorY`. */
export function hopperLampFallTime(pivotY: number, drop: number, floorY = 0): number {
  return Math.sqrt((2 * Math.max(0, pivotY - drop - floorY)) / 9.81);
}

export interface FreightRackKnockPayload {
  id: string;
  knocked: boolean;
  instant?: boolean;
}

const smoothstep = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

function setEmissive(mat: THREE.MeshStandardMaterial, hex: number, intensity: number): void {
  mat.color.setHex(hex);
  mat.emissive.setHex(hex);
  mat.emissiveIntensity = intensity;
}

// `freight_sign` and its panel material moved to `signage.ts` (shared sign kit, ep01-wayfinding-signs D4); same params.

/**
 * Towering clean TAG pallet rack (default 7.0 m × 1.6 m × 4.8 m, 4 tiers).
 * When `knockId` is set, the frame hinges along a bottom rail so the Stalker can slam it down (`freight:rack_knock`)
 * while 10 shelf crates & drums release into Rapier physics. `fall` names the side it goes over: `north` (-z, the
 * default) tips it onto the next row, `south` (+z) lays it flat on the floor of the aisle there, about 4.8 m out
 * (stalker-weight-and-clearance D6).
 * `beamBay` (static racks; a bay index from the -x end) stocks that bay's bottom shelf with sheets stored on edge, long
 * side along z, instead of crates: light from a lamp across the north lane passes between them (Cutscene 1's shadow,
 * ep02-freight-storage design 11) while a look along the aisle, at a slant, meets sheet after sheet. A rack with one
 * leaves no shelf bare.
 */
function freightRack(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const len = numParam(p, 'length', 7.0);
  const depth = numParam(p, 'depth', 1.6);
  const height = numParam(p, 'height', 4.8);
  const knockId = strParam(p, 'knockId', '');
  // -1: it goes over to -z (north); 1: to +z (south).
  const fallSign = strParam(p, 'fall', 'north') === 'south' ? 1 : -1;
  const beamBay = numParam(p, 'beamBay', -1);
  const halfX = len / 2;
  const halfZ = depth / 2;
  const colW = 0.12;
  const bays = Math.max(2, Math.round(len / 2.3));

  // Keep the lane barrier under the first pallet but open a sightline above it.
  if (!knockId && p.receiving === true) {
    pb.solid(-3.5, 0, -0.8, -1.14, 1.45, 0.8, 'metal');
    pb.solid(-1.14, 0, -0.8, 3.5, 4.8, 0.8, 'metal');
    const out = pb.build();
    stock(out, p);
    return out;
  }

  if (!knockId) {
    // Static spotless rack (merged for low draw calls).
    for (let i = 0; i <= bays; i++) {
      const x = -halfX + 0.08 + ((len - 0.16) * i) / bays;
      for (const z of [-halfZ + 0.08, halfZ - 0.08]) {
        pb.add(slab(colW, height, colW), m.paintDark, at(x, height / 2, z));
      }
    }
    for (const sign of [-1, 1]) {
      const x = sign * (halfX - 0.08);
      pb.add(slab(0.14, 1.15, depth - 0.06), m.hazardClean, at(sign * (halfX - 0.03), 0.58, 0));
      for (const sy of [...[1.38, 2.6, 3.82].filter((y) => y < height - 0.2), height - 0.06]) {
        pb.add(slab(0.06, 0.08, depth - 0.14), m.steelBrushed, at(x, sy, 0));
      }
      // Cross braces zig-zag between the beams, as far up as the rack reaches.
      if (height - 0.08 >= 2.58) pb.add(cylinderBetween(V(x, 1.4, -halfZ + 0.1), V(x, 2.58, halfZ - 0.1), 0.024), m.steelBrushed);
      if (height - 0.08 >= 3.8) pb.add(cylinderBetween(V(x, 2.62, halfZ - 0.1), V(x, 3.8, -halfZ + 0.1), 0.024), m.steelBrushed);
      if (height - 0.08 > 4.14) pb.add(cylinderBetween(V(x, 3.84, -halfZ + 0.1), V(x, height - 0.08, halfZ - 0.1), 0.024), m.steelBrushed);
    }
    // A lower rack (the docking bay's, under its 4.5 m ceiling) keeps only the tiers its height clears with cargo on them.
    const shelfYs = [0.16, 1.38, 2.6, 3.82].filter((y) => y + 0.95 <= height);
    const bayW = (len - 0.24) / bays;
    for (let si = 0; si < shelfYs.length; si++) {
      const sy = shelfYs[si]!;
      for (const z of [-halfZ + 0.08, halfZ - 0.08]) {
        pb.add(slab(len - 0.04, 0.11, 0.07), m.hazardClean, at(0, sy, z));
      }
      pb.add(slab(len - 0.18, 0.04, depth - 0.2), m.steelDark, at(0, sy + 0.05, 0));
      for (let bi = 0; bi < bays; bi++) {
        if (beamBay < 0 && (si === 1 || si === 2) && rng.chance(0.22)) continue;
        const cx = -halfX + 0.12 + bayW * (bi + 0.5);
        const palletY = sy + 0.07;
        pb.add(slab(bayW - 0.24, 0.08, depth - 0.24), m.cleanSlate, at(cx, palletY + 0.04, 0));
        const cargoY = palletY + 0.08;
        if (si === 0 && bi === beamBay) {
          // Sheets on edge, 0.42 m apart: a lamp's light from the north passes, a slant look meets them (see above).
          const sheets = 5;
          for (let k = 0; k < sheets; k++) {
            const h = [0.86, 0.94, 0.78, 0.92, 0.84][k]!;
            const sx = cx + (k - (sheets - 1) / 2) * 0.42;
            pb.add(slab(0.035, h, depth - 0.36), k % 2 === 0 ? m.steelBrushed : m.cleanSlate, at(sx, cargoY + h / 2, 0, 0, 0, (k - 2) * 0.012));
          }
          continue;
        }
        if (rng.chance(0.3)) {
          for (const dx of [-0.42, 0.4]) {
            pb.add(post(0.27, 0.84, 12), rng.chance(0.5) ? m.cleanTeal : m.steelBrushed, at(cx + dx, cargoY, rng.range(-0.14, 0.14)));
          }
        } else {
          const w1 = rng.range(0.72, 0.92);
          const h1 = rng.range(0.62, 0.88);
          const d1 = rng.range(0.68, 0.94);
          pb.add(rounded(w1, h1, d1, 0.03), rng.chance(0.55) ? m.cleanTeal : m.cleanWall, at(cx - 0.42, cargoY + h1 / 2, rng.range(-0.1, 0.1), 0, rng.range(-0.05, 0.05), 0));
          const w2 = rng.range(0.62, 0.82);
          const h2 = rng.range(0.5, 0.82);
          const d2 = rng.range(0.66, 0.9);
          pb.add(rounded(w2, h2, d2, 0.03), rng.chance(0.5) ? m.cleanWall : m.cleanSlate, at(cx + 0.46, cargoY + h2 / 2, rng.range(-0.1, 0.1), 0, rng.range(-0.05, 0.05), 0));
        }
      }
    }
    pb.solid(-halfX, 0, -halfZ, halfX, height, halfZ, 'metal');
    return pb.build();
  }

  // Dynamic tippable rack with real Rapier latched shelf cargo!
  const rackRoot = new THREE.Group();
  rackRoot.name = `freight-rack-knock:${knockId}`;
  const pivot = new THREE.Group();
  // Hinge along the bottom rail on the side it falls to, so turning it a quarter about x lays it down that way.
  pivot.position.set(0, 0, fallSign * halfZ);
  const frame = new THREE.Group();
  frame.position.set(0, 0, -fallSign * halfZ);
  pivot.add(frame);
  rackRoot.add(pivot);

  const shelfYs = [0.16, 1.38, 2.6, 3.82];
  const bayW = (len - 0.24) / bays;
  const painted = p.painted === true;
  if (painted) {
    movingFrame(frame, knockId);
  } else {
    const addMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      frame.add(mesh);
    };

    for (let i = 0; i <= bays; i++) {
      const x = -halfX + 0.08 + ((len - 0.16) * i) / bays;
      for (const z of [-halfZ + 0.08, halfZ - 0.08]) {
        addMesh(slab(colW, height, colW), m.paintDark, x, height / 2, z);
      }
    }
    for (const sign of [-1, 1]) {
      const x = sign * (halfX - 0.08);
      addMesh(slab(0.14, 1.15, depth - 0.06), m.hazardClean, sign * (halfX - 0.03), 0.58, 0);
      for (const sy of [1.38, 2.6, 3.82, height - 0.06]) {
        addMesh(slab(0.06, 0.08, depth - 0.14), m.steelBrushed, x, sy, 0);
      }
    }
    for (const sy of shelfYs) {
      for (const z of [-halfZ + 0.08, halfZ - 0.08]) {
        addMesh(slab(len - 0.04, 0.11, 0.07), m.hazardClean, 0, sy, z);
      }
      addMesh(slab(len - 0.18, 0.04, depth - 0.2), m.steelDark, 0, sy + 0.05, 0);
    }
    // Bottom tier static pallet cargo (stays bolted to frame).
    for (let bi = 0; bi < bays; bi++) {
      const cx = -halfX + 0.12 + bayW * (bi + 0.5);
      addMesh(slab(bayW - 0.24, 0.08, depth - 0.24), m.cleanSlate, cx, 0.27, 0);
      addMesh(rounded(0.86, 0.72, 0.88, 0.03), m.cleanTeal, cx - 0.4, 0.67, 0);
      addMesh(rounded(0.76, 0.64, 0.82, 0.03), m.cleanWall, cx + 0.44, 0.63, 0);
    }
  }
  pb.dynamic(rackRoot);

  // 10 real Rapier latched dynamic crates & steel drums seated on shelves 1..3 -> spill dynamically on knockdown!
  interface SpillItem {
    mesh: THREE.Group;
    home: [number, number, number];
    impulse: [number, number, number];
    spin: [number, number, number];
    handle: LatchedPhysicsHandle | null;
  }
  const spills: SpillItem[] = [];
  let spillIdx = 0;
  const spillSlots: Array<{ si: number; bi: number; xOff: number }> = [];
  for (let si = 1; si <= 3; si++) {
    for (let bi = 0; bi < bays; bi++) {
      spillSlots.push({ si, bi, xOff: si % 2 === 0 ? -0.35 : 0.35 });
    }
  }
  spillSlots.push({ si: 2, bi: 1, xOff: 0.68 });
  for (const { si, bi, xOff } of spillSlots) {
    const sy = shelfYs[si]!;
    const cx = -halfX + 0.12 + bayW * (bi + 0.5) + xOff;
    const isDrum = (si + bi + spillIdx) % 3 === 0;
    const w = isDrum ? 0.52 : rng.range(0.68, 0.86);
    const h = isDrum ? 0.82 : rng.range(0.54, 0.76);
    const d = isDrum ? 0.52 : rng.range(0.62, 0.78);
    const item = new THREE.Group();
    item.name = `prop:${knockId}_cargo_${spillIdx}`;
    item.userData['propId'] = `${knockId}_cargo_${spillIdx}`;
    // This colour draw precedes the seeded offsets and release impulses.
    const alternate = rng.chance(0.5);
    if (painted) {
      looseCargo(item, spillIdx, w, h, d, isDrum, alternate);
    } else if (isDrum) {
      const cyl = new THREE.Mesh(post(w * 0.5, h, 12), alternate ? m.cleanTeal : m.steelBrushed);
      cyl.position.y = -h / 2;
      const ring = new THREE.Mesh(post(w * 0.515, 0.08, 12), m.hazardClean);
      ring.position.y = -0.04;
      item.add(cyl, ring);
    } else {
      const box = new THREE.Mesh(rounded(w, h, d, 0.03), alternate ? m.cleanWall : m.cleanTeal);
      const strap = new THREE.Mesh(slab(w + 0.02, 0.07, d + 0.02), m.hazardClean);
      item.add(box, strap);
    }
    const home: [number, number, number] = [cx, sy + 0.1 + h / 2, rng.range(-0.18, 0.18)];
    item.position.set(home[0], home[1], home[2]);
    const entry: SpillItem = {
      mesh: item,
      home,
      impulse: [rng.range(-1.8, 1.8), rng.range(0.4, 1.6), fallSign * (rng.range(4.2, 7.6) + si * 1.1)],
      spin: [fallSign < 0 ? rng.range(-4.5, -1.5) : rng.range(1.5, 4.5), rng.range(-2.2, 2.2), rng.range(-2.4, 2.4)],
      handle: null,
    };
    pb.latchedProp({
      id: `${knockId}_cargo_${spillIdx}`,
      object: item,
      mass: isDrum ? 3.2 : 2.6,
      localColliders: [{ min: [-w / 2, -h / 2, -d / 2], max: [w / 2, h / 2, d / 2] }],
      sound: isDrum ? 'metal' : 'thud',
      bind: (handle) => {
        entry.handle = handle;
      },
    });
    spills.push(entry);
    spillIdx++;
  }

  const uprightCol = pb.solid(-halfX, 0, -halfZ, halfX, height, halfZ, 'metal');
  // North: it comes to rest against the next row, its footprint 2.8 m into the north lane, leaving that lane's far half
  // passable. South: it lies flat across the aisle floor, its full height out (D6).
  const fallenCol = fallSign < 0
    ? pb.solid(-halfX, 0, -halfZ - 2.55, halfX, 1.55, -halfZ + 0.25, 'metal')
    : pb.solid(-halfX, 0, halfZ - 0.25, halfX, 1.55, halfZ + height - 0.05, 'metal');
  // How far over it ends (rad): the north one leans on its neighbour; the south one lies on the floor.
  const fallenAngle = fallSign < 0 ? Math.PI * 0.485 : Math.PI * 0.497;
  fallenCol.setEnabled(false);

  // Dust shed off its shelves as it goes over and thrown up along its length where it lands (D5). Outside the hinge, so
  // it stays where it was thrown; seeded from the id, never from the piece's draws (its cargo's impulses depend on those).
  let dustSeed = 7;
  for (const ch of knockId) dustSeed = (Math.imul(dustSeed, 31) + ch.charCodeAt(0)) >>> 0;
  const dust = dustGroup(`freight-rack-dust:${knockId}`, 160, dustSeed);
  pb.dynamic(dust.group);
  /** -1 none; 0 falling, shelves not shed yet; 1 shed; 2 landed. */
  let dustStage = -1;
  let dustClock = 0;
  const hingePoint = (x: number, y: number, out: THREE.Vector3): THREE.Vector3 => {
    // A point of the upright frame (x along it, y up, on its centre line) where the hinge has turned it now.
    const c = Math.cos(pivot.rotation.x);
    const s = Math.sin(pivot.rotation.x);
    const z = -fallSign * halfZ;
    return out.set(x, y * c - z * s, fallSign * halfZ + y * s + z * c);
  };
  const dustAt = new THREE.Vector3();
  const shedDust = (): void => {
    for (const y of [2.6, 3.82, height - 0.1]) {
      hingePoint(0, y, dustAt);
      dust.pool.emit(dustClock, { at: dustAt, spread: { x: halfX * 0.92, y: 0.08, z: 0.35 }, count: 22, vel: { x: 0, y: -0.15, z: fallSign * 0.7 }, jitter: 0.35, ...MOTES });
    }
  };
  const landingDust = (): void => {
    hingePoint(0, height * 0.9, dustAt);
    dustAt.y = Math.max(0.15, dustAt.y);
    dust.pool.emit(dustClock, { at: dustAt, spread: { x: halfX, y: 0.1, z: 0.45 }, count: 16, vel: { x: 0, y: 0.35, z: fallSign * 0.55 }, jitter: 0.45, ...PUFF, life: [1.8, 3.0] });
    hingePoint(0, height * 0.5, dustAt);
    dust.pool.emit(dustClock, { at: dustAt, spread: { x: halfX * 0.95, y: 0.25, z: 0.6 }, count: 60, vel: { x: 0, y: 0.5, z: 0 }, jitter: 0.6, ...MOTES });
  };

  const FALL_DURATION = 0.68;
  let knocked = false;
  let progress = 0;
  let released = false;
  /**
   * Without physics (`release` refuses), the cargo stays on its shelves and goes over with the rack rather than hanging
   * where the shelves stood: each item follows the pivot's turn from the upright pose.
   */
  let cargoRides = false;
  const uprightPivotInv = new THREE.Matrix4();
  const turn = new THREE.Matrix4();
  const itemPose = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const scratchScale = new THREE.Vector3();
  const rideCargo = (): void => {
    pivot.updateMatrixWorld(true);
    turn.multiplyMatrices(pivot.matrixWorld, uprightPivotInv);
    for (const s of spills) {
      const base = s.handle;
      const parent = s.mesh.parent;
      if (!base || !parent) continue;
      parent.updateWorldMatrix(true, false);
      itemPose.compose(base.basePos, base.baseQuat, one).premultiply(parent.matrixWorld).premultiply(turn);
      itemPose.premultiply(new THREE.Matrix4().copy(parent.matrixWorld).invert());
      itemPose.decompose(s.mesh.position, s.mesh.quaternion, scratchScale);
      s.mesh.updateMatrixWorld(true);
    }
  };
  const releaseCargo = (): void => {
    released = true;
    pivot.rotation.x = 0;
    pivot.updateMatrixWorld(true);
    uprightPivotInv.copy(pivot.matrixWorld).invert();
    cargoRides = false;
    for (const s of spills) if (s.handle && !s.handle.release(s.impulse, s.spin)) cargoRides = true;
  };

  const syncRack = (): void => {
    const ease = Math.min(1, progress * progress);
    pivot.rotation.x = fallSign * ease * fallenAngle;
    uprightCol.setEnabled(!knocked);
    fallenCol.setEnabled(knocked && progress >= 0.4);
    if (cargoRides) rideCargo();
  };

  const applyKnock = (want: boolean, instant = false): void => {
    if (want && !knocked && !instant && progress < 1) dustStage = 0;
    if (!want || instant) {
      dustStage = -1;
      dust.pool.clear();
    }
    knocked = want;
    if (!want) {
      progress = 0;
      released = false;
      cargoRides = false;
      syncRack();
      for (const s of spills) {
        // Once the level has the item, it hangs from the room's group: back to the pose the level recorded for it
        // there, not its place in the rack's own frame (which would put it at the level's origin).
        if (s.handle) {
          s.mesh.position.copy(s.handle.basePos);
          s.mesh.quaternion.copy(s.handle.baseQuat);
        } else {
          s.mesh.position.set(s.home[0], s.home[1], s.home[2]);
          s.mesh.rotation.set(0, 0, 0);
        }
        s.handle?.latchAtObject();
      }
      return;
    }
    if (instant) {
      if (!released) releaseCargo();
      progress = 1;
      syncRack();
    } else if (!released) {
      releaseCargo();
      syncRack();
    }
  };

  pb.on('freight:rack_knock', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightRackKnockPayload>;
    if (rec.id !== knockId || typeof rec.knocked !== 'boolean') return;
    applyKnock(rec.knocked, rec.instant === true);
  });
  pb.on('level:reset', () => applyKnock(false, true));
  pb.tick((t, dt) => {
    dustClock = t;
    dust.pool.update(t);
    if (!knocked || progress >= 1) return;
    progress = Math.min(1, progress + dt / FALL_DURATION);
    syncRack();
    if (dustStage === 0 && progress >= 0.12) {
      dustStage = 1;
      shedDust();
    }
    if (dustStage === 1 && progress >= 1) {
      dustStage = 2;
      landingDust();
    }
  });

  syncRack();
  return pb.build();
}

/**
 * Giant overhead clean industrial ceiling exhaust fan casting TRUE physical dynamic shadows
 * (real ceiling support cross-beams, duct ring, compact hub, and 5 spinning blades — zero fake cookie).
 *
 * Params (the research wing's Specimen Vault reuses it, spec research-wing "Dark vaults with their creatures pacing"): `speed`, the
 * rotor's turn rate (rad/s, default 1.65); `color`, the lamp face and shaft colour (default #ffc278); `glow`, the lamp
 * face's emissive strength (default 4.4); `shaft`, the light shaft's opacity (default 0.06); `mains`: false keeps it
 * turning through freight storage's `freight:power` cuts (default true: it follows them); `gain`, its whoosh loop's
 * gain (default 0.72). Lift the whole fan with the
 * prop's `pos` y to hang it under a higher ceiling.
 */
function freightFan(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const runSpeed = numParam(p, 'speed', 1.65);
  const lampColor = new THREE.Color(strParam(p, 'color', '#ffc278'));
  const lampGlowIntensity = numParam(p, 'glow', 4.4);
  const shaftRun = numParam(p, 'shaft', 0.06);
  const followsMains = boolParam(p, 'mains', true);
  const ceilingY = FREIGHT_FAN.ceilingY;
  const ringY = 6.46;

  // Visual-only housing (duct ring, cross-beams, down-rod): `noShadow` keeps it out of the lamp's shadow map. A point
  // light enlarges a shadow by (light-to-floor) / (light-to-caster), so anything this close to the lamp would throw a
  // huge band across the hall (openspec ep02-freight-storage D8). Merged to one mesh per material.
  const housing = (parts: ReadonlyArray<readonly [THREE.BufferGeometry, THREE.Matrix4]>, material: THREE.Material): THREE.Mesh => {
    const geoms = parts.map(([g, matrix]) => g.applyMatrix4(matrix));
    const mesh = new THREE.Mesh(mergeGeometries(geoms, false)!, material);
    for (const g of geoms) g.dispose();
    mesh.userData['noShadow'] = true;
    return mesh;
  };
  const segments = 16;
  const ringR = 2.45;
  const ringSlate: Array<readonly [THREE.BufferGeometry, THREE.Matrix4]> = [];
  const ringHazard: Array<readonly [THREE.BufferGeometry, THREE.Matrix4]> = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const nx = Math.cos(a) * ringR;
    const nz = Math.sin(a) * ringR;
    ringSlate.push([slab(1.02, 0.58, 0.16), at(nx, ringY, nz, 0, -a + Math.PI / 2, 0)]);
    ringHazard.push([slab(1.0, 0.08, 0.22), at(nx, ringY - 0.29, nz, 0, -a + Math.PI / 2, 0)]);
  }
  pb.dynamic(housing(ringSlate, m.cleanSlate));
  pb.dynamic(housing(ringHazard, m.hazardClean));
  pb.dynamic(
    housing(
      [
        [slab(4.9, 0.12, 0.09), at(0, 6.54, 0)],
        [slab(0.09, 0.12, 4.9), at(0, 6.54, 0)],
      ],
      m.steelBrushed,
    ),
  );
  pb.dynamic(
    housing(
      [
        [slab(4.8, 0.08, 0.07), at(0, 6.54, 0, 0, Math.PI / 4, 0)],
        [slab(4.8, 0.08, 0.07), at(0, 6.54, 0, 0, -Math.PI / 4, 0)],
      ],
      m.paintDark,
    ),
  );

  // Bright warm high-bay lamp glowing ABOVE the housing & spinning blades (emissive-only -> castShadow = false).
  const lampGlow = fixtureMaterial(lampColor, lampGlowIntensity);
  const lampMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.05, 24), lampGlow);
  lampMesh.position.set(0, ceilingY - 0.04, 0);
  pb.dynamic(lampMesh);

  // Rotating 5-blade steel rotor hung on a down-rod so the blades turn at y = 5.0 (about 3.4x shadow scale, above the
  // 4.8 m racks). Only the rotor casts: the blades and the small hub. Child 0 of the root, so tests find it.
  const root = new THREE.Group();
  root.name = 'freight-fan-root';
  const rotor = new THREE.Group();
  rotor.position.set(0, FREIGHT_FAN.rotorY, 0);
  const hub = new THREE.Mesh(post(FREIGHT_FAN.hubRadius, 0.16, 16), m.paintDark);
  hub.position.y = -0.06;
  hub.castShadow = true;
  rotor.add(hub);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 5;
    const blade = new THREE.Mesh(slab(FREIGHT_FAN.bladeLength, 0.045, FREIGHT_FAN.bladeWidth), m.steelBrushed);
    blade.position.set(FREIGHT_FAN.bladeCenter, 0, 0);
    blade.rotation.x = 0.22;
    blade.castShadow = true;
    arm.add(blade);
    rotor.add(arm);
  }
  root.add(rotor);
  // Down-rod from the ceiling to the hub. Visual only: its shadow would stretch without limit toward the lamp.
  const rod = new THREE.Mesh(cylinderBetween(V(0, FREIGHT_FAN.rotorY + 0.1, 0), V(0, ceilingY, 0), FREIGHT_FAN.rodRadius, 10), m.paintDark);
  rod.name = 'freight-fan-rod';
  rod.userData['noShadow'] = true;
  root.add(rod);

  // Subtle atmospheric warm volumetric shaft pouring down from the fan (fades out during blackout).
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: lampColor.clone() }, uOpacity: { value: shaftRun } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float topFade = smoothstep(1.0, 0.8, vUv.y);
        float bottomFade = smoothstep(0.0, 0.42, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.7);
        gl_FragColor = vec4(uColor, topFade * bottomFade * edge * uOpacity);
      }
    `,
  });
  // From the lamp face (y = 6.95, radius 1.5 m) to just above the floor, widening at the lamp's cone rate.
  const shaftTop = 6.95;
  const shaftBottom = 0.2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 5.2, shaftTop - shaftBottom, 24, 1, true), shaftMat);
  shaft.position.set(0, (shaftTop + shaftBottom) / 2, 0);
  shaft.castShadow = false;
  root.add(shaft);
  pb.dynamic(root);

  // Mount the spotlight at the ceiling, ABOVE the rotor (y = 7.06), so the real blades cast the dynamic shadows.
  pb.light([0, FREIGHT_FAN.lightY, 0], 'ceiling', 0, undefined, { aim: [0, -1, 0], emissive: lampGlow });

  // Register rotor as a dynamic shadow caster so ShadowPool redraws while turning and freezes cleanly at 0 rpm!
  const worldCenter = new THREE.Vector3();
  const rotorCaster = new ManualCaster((out) => {
    if (!root.parent || !rotor.visible) return false;
    rotor.getWorldPosition(worldCenter);
    out.set(worldCenter, 2.8);
    return true;
  });
  shadowCasters.add(rotorCaster);

  const FAN_RUN_SPEED = runSpeed;
  let targetSpeed = FAN_RUN_SPEED;
  let speed = FAN_RUN_SPEED;
  let targetShaft = shaftRun;
  pb.on('freight:power', (payload) => {
    if (!followsMains || !payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightPowerPayload>;
    // The fan is an essential system: it turns on mains and on the partial supply (design 12).
    const on = rec.on === true || rec.essential === true;
    targetSpeed = on ? FAN_RUN_SPEED : 0;
    targetShaft = on ? shaftRun : 0.004;
    if ((payload as Partial<FreightPowerPayload>).instant) {
      speed = targetSpeed;
      shaftMat.uniforms['uOpacity']!.value = targetShaft;
      rotorCaster.bump();
    }
  });
  pb.on('level:reset', () => {
    targetSpeed = FAN_RUN_SPEED;
    speed = FAN_RUN_SPEED;
    targetShaft = shaftRun;
    shaftMat.uniforms['uOpacity']!.value = shaftRun;
    rotorCaster.bump();
  });
  pb.tick((_t, dt) => {
    if (targetSpeed === 0) {
      // Viscous + bearing friction brings the giant blades and their real shadows to a decisive dead stop (~1.6 s).
      speed = Math.max(0, speed - (0.55 + speed * 1.2) * dt);
    } else {
      speed += (targetSpeed - speed) * Math.min(1, dt * 1.5);
    }
    if (speed > 0) {
      rotor.rotation.y = (rotor.rotation.y + speed * dt) % (Math.PI * 2);
      rotorCaster.bump();
    }
    const curOp = shaftMat.uniforms['uOpacity']!.value as number;
    shaftMat.uniforms['uOpacity']!.value = curOp + (targetShaft - curOp) * Math.min(1, dt * 2.4);
  });

  // Positional rhythmic giant fan whoosh loop (fades out automatically when fan stops).
  pb.soundLoop({
    sound: 'freightFanLoop',
    pos: [0, FREIGHT_FAN.rotorY + 0.2, 0],
    gain: numParam(p, 'gain', 0.72),
    maxDist: 28,
    reverb: 0.35,
    bus: 'ambience',
    active: () => speed > 0.08,
  });

  return pb.build();
}

/** Clean West Dispatch portal & sheltered entry counter (connects to `freight_exit_vestibule` behind the grille). */
function freightDispatch(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();

  // Clean brushed-steel exit portal jambs & overhead roller housing bridging all the way to the vestibule seam (x = -3.0).
  for (const sign of [-1, 1]) {
    const z = sign * 1.56;
    pb.add(slab(3.24, 4.1, 0.22), m.cleanSlate, at(-1.37, 2.05, z));
    pb.add(slab(0.3, 3.15, 0.28), m.hazardClean, at(0.12, 1.575, sign * 1.48));
    // Side wall spandrels sealing the 4 m cell edge outside the portal jambs.
    pb.add(slab(0.246, 4.1, 0.34), m.cleanSlate, at(-2.875, 2.05, sign * 1.83));
  }
  pb.add(slab(3.27, 1.0, 3.36), m.cleanSlate, at(-1.36, 3.6, 0));
  pb.add(slab(0.56, 1.0, 3.26), m.steelBrushed, at(0.06, 3.6, 0));
  pb.add(slab(0.08, 0.14, 2.86), m.hazardClean, at(0.34, 3.12, 0));
  // Upper bulkhead closing the height step above the 3.6 m vestibule ceiling up to the 7.2 m freight hall ceiling.
  pb.add(slab(0.246, 3.15, 4.0), m.cleanSlate, at(-2.875, 5.675, 0));

  // Clean floor threshold plate (vestibule beyond x = -3.0 is an open attached room).
  pb.add(slab(2.92, 0.03, 2.8), m.steelDark, at(-1.46, 0.015, 0));

  // Clean waist-high Dispatch Counter north of the exit (world x = 1.5..2.1, z = 6.5..8.35).
  pb.add(slab(0.56, 1.06, 1.84), m.cleanWall, at(0.75, 0.53, -2.58));
  pb.add(slab(0.64, 0.06, 1.92), m.steelBrushed, at(0.75, 1.08, -2.58));
  for (const z of [-3.44, -2.58, -1.72]) {
    pb.add(slab(0.08, 2.9, 0.08), m.steelBrushed, at(0.75, 2.55, z));
  }
  pb.add(slab(0.12, 0.12, 1.9), m.steelBrushed, at(0.75, 2.68, -2.58));
  pb.add(slab(0.14, 0.14, 1.9), m.steelBrushed, at(0.75, 3.9, -2.58));

  pb.solid(-3.0, 0, -2.0, 0.26, 4.05, -1.42, 'metal');
  pb.solid(-3.0, 0, 1.42, 0.26, 4.05, 2.0, 'metal');
  pb.solid(0.45, 0, -3.52, 1.06, 1.12, -1.65, 'metal');
  return pb.build();
}

function freightGrille(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const id = strParam(p, 'id', 'freight_grille');

  const grilleRoot = new THREE.Group();
  grilleRoot.name = `prop:${id}`;
  grilleRoot.userData['propId'] = id;
  const shutter = new THREE.Group();
  shutter.name = `${id}-shutter`;

  for (const z of [-1.28, -0.45, 0.45, 1.28]) {
    const bar = new THREE.Mesh(slab(0.06, 3.04, 0.05), m.steelBrushed);
    bar.position.set(0, 1.52, z);
    shutter.add(bar);
  }
  for (let i = 0; i < 14; i++) {
    const slat = new THREE.Mesh(slab(0.08, 0.12, 2.74), i === 0 ? m.hazardClean : m.cleanSlate);
    slat.position.set(0, 0.1 + i * 0.215, 0);
    shutter.add(slat);
  }
  grilleRoot.add(shutter);
  pb.dynamic(grilleRoot);

  // Prominent red/green exit status lamp visible from the +2.2 m Mezzanine 25 m away.
  const lampMat = fixtureMaterial(0xff2618, 3.4);
  const lampGroup = new THREE.Group();
  const housing = new THREE.Mesh(slab(0.14, 0.34, 0.92), m.paintDark);
  housing.position.set(0.28, 3.24, 0);
  const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.8), lampMat);
  beacon.position.set(0.36, 3.24, 0);
  lampGroup.add(housing, beacon);
  for (const sign of [-1, 1]) {
    const sideLamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.1), lampMat);
    sideLamp.position.set(0.3, 2.42, sign * 1.48);
    lampGroup.add(sideLamp);
  }
  pb.dynamic(lampGroup);

  // A see-through partition (its bars and slats): it muffles sound lightly and never blocks the view (ep02-freight-followups D9).
  const blocker = pb.solid(-0.18, 0, -1.38, 0.18, 3.05, 1.38, 'metal', 'glass');

  // Dust shaken out of the roller housing and the threshold when something hits the bars (D5): appended after the shutter
  // and the lamp, which the research wing's refit finds by their places among the piece's children.
  const dust = dustGroup('freight-grille-dust', 112, 0x67a1);
  pb.dynamic(dust.group);
  let clock = 0;

  const OPEN_Y = 2.76;
  const RAISE_DURATION = 1.65;
  let targetOpen = false;
  let progress = 0;
  /** A slam's shake (D8): how hard (0..1) and how long ago (s). */
  let slam = 0;
  let slamTime = 0;
  const SLAM_DECAY = 0.75;

  const syncVisual = (): void => {
    const ease = smoothstep(progress);
    const shudder = progress > 0.02 && progress < 0.98 ? Math.sin(progress * 44) * 0.012 : 0;
    // The bars bow away from the hall (local -x) and rattle along the opening, dying away.
    const fade = slam > 0 ? slam * Math.max(0, 1 - slamTime / SLAM_DECAY) ** 2 : 0;
    shutter.position.y = ease * OPEN_Y;
    shutter.position.x = shudder - fade * (0.06 + 0.035 * Math.sin(slamTime * 70));
    shutter.position.z = fade * 0.022 * Math.sin(slamTime * 53);
    blocker.setEnabled(!(targetOpen && progress >= 0.72));
    if (targetOpen) setEmissive(lampMat, 0x22ff78, 3.6);
    else setEmissive(lampMat, 0xff2618, 3.4);
  };

  const apply = (open: boolean, instant = false): void => {
    targetOpen = open;
    if (instant) progress = open ? 1 : 0;
    syncVisual();
  };

  pb.on('freight:grille', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightGrillePayload>;
    if (typeof rec.open === 'boolean') apply(rec.open, rec.instant === true);
  });
  pb.on('freight:grille_slam', (payload) => {
    const rec = payload as Partial<FreightGrilleSlamPayload> | null;
    slam = Math.max(0, Math.min(1, typeof rec?.strength === 'number' ? rec.strength : 1));
    slamTime = 0;
    syncVisual();
    if (slam <= 0) return;
    // Out of the housing over the opening, thrown back with the bars, and a low puff off the threshold.
    dust.pool.emit(clock, { at: { x: 0.05, y: 3.12, z: 0 }, spread: { x: 0.2, y: 0.08, z: 1.3 }, count: Math.round(64 * slam), vel: { x: -0.3, y: 0, z: 0 }, jitter: 0.35, ...MOTES });
    dust.pool.emit(clock, { at: { x: 0.05, y: 3.02, z: 0 }, spread: { x: 0.15, y: 0.06, z: 1.1 }, count: Math.round(6 * slam), vel: { x: -0.15, y: -0.05, z: 0 }, jitter: 0.12, ...PUFF });
    dust.pool.emit(clock, { at: { x: 0.12, y: 0.14, z: 0 }, spread: { x: 0.25, y: 0.05, z: 1.2 }, count: Math.round(5 * slam), vel: { x: 0.25, y: 0.12, z: 0 }, jitter: 0.15, ...PUFF });
  });
  pb.on('level:reset', () => {
    slam = 0;
    dust.pool.clear();
    apply(false, true);
  });
  pb.tick((t, dt) => {
    clock = t;
    dust.pool.update(t);
    if (slam > 0) {
      slamTime += dt;
      if (slamTime >= SLAM_DECAY) slam = 0;
      syncVisual();
    }
    const goal = targetOpen ? 1 : 0;
    if (Math.abs(progress - goal) < 1e-4) return;
    const step = dt / RAISE_DURATION;
    progress = goal > progress ? Math.min(1, progress + step) : Math.max(0, progress - step);
    syncVisual();
  });

  syncVisual();
  return pb.build();
}

let condensationTex: THREE.Texture | null = null;
/** A breath's fog on glass, as an alpha map: a soft patch wider than tall, ragged at its rim, beaded with fine droplets. */
function condensationTexture(): THREE.Texture {
  if (condensationTex) return condensationTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 11;
    const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 9; i++) {
      const x = 64 + (rnd() - 0.5) * 34;
      const y = 62 + (rnd() - 0.5) * 20;
      const r = 20 + rnd() * 24;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${(0.3 + rnd() * 0.2).toFixed(2)})`);
      g.addColorStop(0.6, 'rgba(255,255,255,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
    for (let i = 0; i < 140; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 42;
      ctx.fillStyle = `rgba(255,255,255,${(0.22 + rnd() * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(64 + Math.cos(a) * d * 1.2, 62 + Math.sin(a) * d * 0.8, 0.6 + rnd() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  condensationTex = new THREE.CanvasTexture(canvas);
  return condensationTex;
}

/**
 * Fog on the pane: pale, rough, and faintly self-lit, since from inside the cabin (no light of its own) it is seen by the
 * light it scatters from outside. Its opacity is the bloom's; one per cabin.
 */
function condensationMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xc9d1d4,
    emissive: 0x262c2f,
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    alphaMap: condensationTexture(),
  });
  mat.name = 'freight-cabin-condensation';
  return mat;
}

/** Elevated +2.2 m clean two-stair Mezzanine Motor Control Booth (placed at [26, 0, 10]). */
/**
 * The Mezzanine (ep02-freight-storage design 16): a deck at `MEZZANINE.deckY` with the Control Cabin on it, reached only by
 * the north stair. The cabin's west window looks down the hall over a catwalk along its face (`MEZZANINE.catwalk`, from
 * the north landing), behind roll-up shutters that stay down until `01 RESTORE POWER`: `freight:shutters` { open,
 * instant? } rolls them up from the bottom in `MEZZANINE.shutterRoll` s (the set piece times the reveal on it).
 */
function freightMezzanine(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const DECK_Y = MEZZANINE.deckY;
  const DECK_S = MEZZANINE.south;
  const deckMid = (DECK_S - 3.82) / 2;
  const deckLen = DECK_S + 3.82;

  // 1. Columns and the deck (local x = -0.5..3.72, z = -3.82..DECK_S, top at y = 2.20).
  pb.add(slab(4.24, 0.22, deckLen - 0.18), m.cleanSlate, at(1.61, DECK_Y - 0.11, deckMid));
  pb.add(slab(4.26, 0.08, deckLen - 0.14), m.hazardClean, at(1.61, DECK_Y - 0.22, deckMid));
  pb.add(slab(4.12, 0.04, deckLen - 0.3), m.steelDark, at(1.61, DECK_Y + 0.02, deckMid));
  // Support H-columns under the mezzanine overhang.
  for (const lz of MEZZANINE.columns) {
    pb.add(slab(0.26, DECK_Y - 0.2, 0.26), m.paintDark, at(-0.32, (DECK_Y - 0.2) / 2, lz));
    pb.add(slab(0.32, 0.9, 0.32), m.hazardClean, at(-0.32, 0.45, lz));
    pb.solid(-0.48, 0, lz - 0.16, -0.16, DECK_Y, lz + 0.16, 'metal');
  }
  // Walkable mezzanine deck floor collider.
  pb.solid(-0.5, DECK_Y - 0.26, -3.82, 3.74, DECK_Y, DECK_S, 'metal');

  // 2. The north stair, the only way up (10 steps × 0.20 m rise × 0.34 m tread -> +2.20 m deck), descending toward -z.
  const STEPS = 10;
  const RISE = DECK_Y / (STEPS + 1); // 0.20 m per riser (well below motor stepHeight 0.35 m)
  const TREAD = 0.34;
  // 1.2 m wide, its hall-side edge (x0) kept: the gap between its wall-side rail and the hall wall behind it is 1.88 m, wide
  // enough for the Stalker's 1.44 m body (stalker-weight-and-clearance D1).
  const STAIR_X0 = MEZZANINE.stair.x0;
  const STAIR_X1 = MEZZANINE.stair.x1;
  const STAIR_CX = (STAIR_X0 + STAIR_X1) / 2;
  const STAIR_W = STAIR_X1 - STAIR_X0;
  for (let i = 0; i < STEPS; i++) {
    const topY = DECK_Y - (i + 1) * RISE;
    const minZ = -(3.82 + (i + 1) * TREAD);
    const maxZ = -(3.82 + i * TREAD);
    const cz = (minZ + maxZ) / 2;
    pb.add(slab(STAIR_W, RISE, TREAD + 0.04), m.steelBrushed, at(STAIR_CX, topY - RISE / 2, cz));
    pb.add(slab(STAIR_W - 0.08, 0.025, 0.05), m.hazardClean, at(STAIR_CX, topY + 0.01, minZ + 0.03));
    pb.solid(STAIR_X0, Math.max(0, topY - RISE - 0.12), minZ, STAIR_X1, topY, maxZ, 'metal');
  }
  // Side stringer beams & safety handrails along both sides of the stair.
  const zTop = -3.82;
  const zBot = -(3.82 + STEPS * TREAD);
  // Leave room to turn from the cabin onto the catwalk. The old gap between
  // jamb and rail was 0.66 m, narrower than Josh's 0.70 m diameter.
  const railStart = zTop - TREAD;
  const railEnd = zBot;
  const railTop = (z: number) => 0.96 + DECK_Y * (z - zBot) / (zTop - zBot);
  for (const rx of [STAIR_X0 - 0.04, STAIR_X1 + 0.04]) {
    pb.add(cylinderBetween(V(rx, DECK_Y - 0.1, zTop), V(rx, 0.05, zBot), 0.055), m.cleanSlate);
    pb.add(cylinderBetween(V(rx, railTop(railStart), railStart), V(rx, railTop(railEnd), railEnd), 0.03), m.steelBrushed);
    for (const f of [0, 0.32, 0.65, 0.98]) {
      const z = railStart + (railEnd - railStart) * f;
      pb.add(post(0.026, 1.06, 8), m.steelBrushed, at(rx, railTop(z) - 1.06, z));
    }
    // Both the motor and thrown objects see the slope. Half-tread sections
    // bound the error at the top of the tube to about 5 cm.
    const sections = 2 * (STEPS - 1);
    for (let i = 0; i < sections; i++) {
      const high = railStart - i * TREAD / 2;
      const low = high - TREAD / 2;
      pb.solid(rx - 0.045, Math.max(0, railTop(low) - 1.13), low,
        rx + 0.045, railTop((low + high) / 2) + 0.03, high, 'metal');
    }
  }
  // Continue the landing to the open side of the first tread. Its painted
  // edge shows the turn past the window and keeps the step down visible.
  const apronWidth = STAIR_X0 - MEZZANINE.catwalk.x0;
  const apronX = STAIR_X0 - apronWidth / 2;
  pb.add(slab(apronWidth, 0.12, TREAD), m.steelDark, at(apronX, DECK_Y - 0.06, zTop - TREAD / 2));
  pb.add(slab(apronWidth, 0.025, 0.065), m.hazardClean, at(apronX, DECK_Y, railStart + 0.035));
  pb.solid(MEZZANINE.catwalk.x0, DECK_Y - 0.12, railStart, STAIR_X0, DECK_Y, zTop, 'grate');

  // 3. The catwalk along the cabin's west face, off the north landing: an unrailed grating deck level with the Mezzanine's,
  // knee braces down to the deck's columns, and three floodlights along its outer edge angled diagonally down into the hall.
  const CW_X0 = MEZZANINE.catwalk.x0;
  const CW_X1 = MEZZANINE.catwalk.x1;
  const cwMid = (CW_X0 + CW_X1) / 2;
  const cwW = CW_X1 - CW_X0;
  pb.add(slab(cwW, 0.05, deckLen), m.steelDark, at(cwMid, DECK_Y - 0.025, deckMid));
  pb.add(slab(0.12, 0.2, deckLen), m.paintDark, at(CW_X0 + 0.06, DECK_Y - 0.15, deckMid));
  pb.add(slab(0.05, 0.06, deckLen), m.hazardClean, at(CW_X0 + 0.015, DECK_Y - 0.03, deckMid));
  for (let z = -3.6; z < DECK_S; z += 0.6) pb.add(slab(cwW, 0.08, 0.05), m.paintDark, at(cwMid, DECK_Y - 0.13, z));
  pb.solid(CW_X0, DECK_Y - 0.2, -3.82, CW_X1 + 0.02, DECK_Y, DECK_S, 'grate');
  for (const lz of MEZZANINE.columns) {
    pb.add(cylinderBetween(V(-0.36, 1.55, lz), V(CW_X0 + 0.1, DECK_Y - 0.2, lz), 0.04), m.paintDark);
  }

  // Three auxiliary spotlights mounted symmetrically along the outer edge of the catwalk, facing diagonally down into the hall.
  const spotColor = new THREE.Color(0xffcfa0);
  const spotCones: Array<{ glow: THREE.MeshStandardMaterial; cone: THREE.Mesh; uOpacity: { value: number } }> = [];
  const downAxis = V(0, -1, 0);
  for (const [lz, ax, ay, az] of [
    [-1.9, -0.8, -0.6, -0.06],
    [0, -0.82, -0.57, 0],
    [1.9, -0.8, -0.6, 0.06],
  ] as const) {
    const aim = V(ax, ay, az).normalize();
    const spotX = CW_X0 - 0.16;
    const spotY = DECK_Y - 0.08;
    pb.add(slab(0.04, 0.16, 0.22), m.steelDark, at(CW_X0 - 0.02, DECK_Y - 0.12, lz));
    pb.add(slab(0.045, 0.04, 0.24), m.hazardClean, at(CW_X0 - 0.02, DECK_Y - 0.05, lz));
    pb.add(cylinderBetween(V(CW_X0 - 0.03, DECK_Y - 0.11, lz), V(spotX + 0.02, spotY + 0.04, lz), 0.02), m.steelBrushed);

    const head = new THREE.Group();
    head.position.set(spotX, spotY, lz);
    head.quaternion.setFromUnitVectors(downAxis, aim);
    const body = new THREE.Mesh(rounded(0.22, 0.13, 0.3, 0.02), m.paintDark);
    body.position.set(0, 0.04, 0);
    body.userData['noShadow'] = true;
    const visor = new THREE.Mesh(slab(0.24, 0.07, 0.02), m.steelBrushed);
    visor.position.set(-0.08, -0.02, 0);
    visor.userData['noShadow'] = true;
    const glow = fixtureMaterial(spotColor, 2.2);
    const lens = new THREE.Mesh(slab(0.18, 0.016, 0.25), glow);
    lens.position.set(0, -0.03, 0);
    lens.userData['noShadow'] = true;
    const lensNode = new THREE.Group();
    lensNode.position.set(0, -0.05, 0);
    const uOpacity = { value: 0 };
    const coneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: spotColor.clone() }, uOpacity },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalV = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float topFade = smoothstep(1.0, 0.82, vUv.y);
          float bottomFade = smoothstep(0.0, 0.45, vUv.y);
          float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.75);
          gl_FragColor = vec4(uColor, topFade * bottomFade * edge * uOpacity);
        }
      `,
    });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 2.1, 4.4, 18, 1, true), coneMat);
    cone.position.set(0, -2.24, 0);
    cone.castShadow = false;
    cone.visible = false;
    head.add(body, visor, lens, lensNode, cone);
    pb.dynamic(head);
    pb.light([spotX, spotY, lz], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], follow: lensNode, followAim: true, emissive: glow });
    spotCones.push({ glow, cone, uOpacity });
  }

  // Two uplights sit on the catwalk deck outside the window, aimed up and a little toward the glass so the Stalker behind it is lit from below; none of it spills into the cabin.
  const upGlow = fixtureMaterial(spotColor, 2.2);
  for (const lz of [-0.95, 0.95]) {
    pb.add(slab(0.26, 0.08, 0.26), m.steelDark, at(-1.3, DECK_Y + 0.04, lz));
    pb.add(slab(0.18, 0.012, 0.18), upGlow, at(-1.3, DECK_Y + 0.086, lz));
    pb.light([-1.3, DECK_Y + 0.12, lz], 'wall', 0, undefined, { aim: [0.3, 1, 0], emissive: upGlow });
  }

  // 4. The Control Cabin on the deck (y = 2.2..5.45, z = -3.15..3.15): the north doorway onto the landing; the south one is
  // walled up with the south stair gone.
  pb.add(slab(4.24, 0.26, 6.4), m.cleanSlate, at(1.61, DECK_Y + 3.22, 0));
  // West console bulkhead (y = 2.2..3.25), the panoramic window (3.25..4.95) and the fascia over it.
  pb.add(slab(0.62, 1.04, 6.32), m.cleanWall, at(-0.14, DECK_Y + 0.52, 0));
  pb.add(slab(0.72, 0.06, 6.36), m.steelBrushed, at(-0.12, DECK_Y + 1.05, 0));
  pb.add(slab(0.56, 0.64, 6.36), m.cleanSlate, at(-0.14, DECK_Y + 2.98, 0));
  pb.add(slab(0.08, 0.1, 6.24), m.hazardClean, at(-0.44, DECK_Y + 2.68, 0));
  // Corner pillars flanking the window, and the doorway pillars.
  for (const sign of [-1, 1]) {
    pb.add(slab(0.52, 2.2, 0.36), m.steelBrushed, at(-0.14, DECK_Y + 2.15, sign * 2.98));
    pb.add(slab(0.72, 3.2, 0.36), m.cleanSlate, at(3.32, DECK_Y + 1.6, sign * 2.98));
    pb.solid(-0.46, DECK_Y + 1.05, sign > 0 ? 2.78 : -3.16, 0.18, DECK_Y + 3.25, sign > 0 ? 3.16 : -2.78, 'metal');
    pb.solid(2.94, DECK_Y, sign > 0 ? 2.78 : -3.16, 3.7, DECK_Y + 3.25, sign > 0 ? 3.16 : -2.78, 'metal');
  }
  pb.solid(-0.48, DECK_Y, -3.16, 0.24, DECK_Y + 1.08, 3.16, 'metal');
  pb.add(slab(2.84, 3.1, 0.16), m.cleanWall, at(1.54, DECK_Y + 1.55, 2.98));
  pb.add(slab(2.84, 0.1, 0.18), m.hazardClean, at(1.54, DECK_Y + 0.05, 2.98));
  pb.solid(0.12, DECK_Y, 2.9, 2.96, DECK_Y + 3.1, 3.06, 'metal');

  // The window's glass (the Stalker's breath is heard through it), and the shutters outside it, coiled in a housing under
  // the fascia. Their bottom edge rises from the sill to the head as they roll up.
  const { sill, head: winHead, halfZ } = MEZZANINE.window;
  const glass = new THREE.Mesh(slab(0.02, winHead - sill, halfZ * 2), m.glass);
  glass.position.set(-0.4, (sill + winHead) / 2, 0);
  glass.name = 'freight-cabin-glass';
  glass.userData['noShadow'] = true;
  pb.dynamic(glass);
  pb.solid(-0.43, sill, -halfZ, -0.37, winHead, halfZ, 'metal');
  pb.add(slab(0.18, 0.24, halfZ * 2 + 0.2), m.paintDark, at(-0.52, winHead + 0.09, 0));
  const shutter = new THREE.Group();
  shutter.name = 'freight-cabin-shutter';
  shutter.position.set(-0.5, winHead, 0);
  const slatH = 0.1;
  const slats: THREE.BufferGeometry[] = [];
  for (let y = 0; y < winHead - sill - 1e-3; y += slatH) {
    slats.push(slab(0.03, slatH - 0.012, halfZ * 2).translate(0, -y - slatH / 2, 0));
    slats.push(slab(0.04, 0.012, halfZ * 2).translate(-0.005, -y - 0.006, 0));
  }
  shutter.add(new THREE.Mesh(mergeGeometries(slats)!, m.steelBrushed));
  pb.add(slab(0.05, 0.05, halfZ * 2), m.hazardClean, at(-0.5, sill - 0.04, 0));
  pb.dynamic(shutter);
  let shutterOpen = 0;
  let shutterTarget = 0;
  const placeShutter = (): void => {
    shutter.scale.y = Math.max(0.004, 1 - shutterOpen);
    shutter.visible = shutterOpen < 0.999;
  };
  placeShutter();
  pb.on('freight:shutters', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightShuttersPayload>;
    shutterTarget = rec.open ? 1 : 0;
    if (rec.instant) shutterOpen = shutterTarget;
    placeShutter();
  });
  pb.tick((_t, dt) => {
    if (shutterOpen === shutterTarget) return;
    const step = dt / MEZZANINE.shutterRoll;
    shutterOpen = shutterTarget > shutterOpen ? Math.min(shutterTarget, shutterOpen + step) : Math.max(shutterTarget, shutterOpen - step);
    placeShutter();
  });

  // The Stalker's breath on the glass (ep02-freight-sound-and-escape D2): as it exhales, a faint patch of condensation
  // blooms on the hall face of the pane below its snout, outlasts the hold and evaporates. It forms where the creature
  // stands (`freight:stalker_pose`) and stays where it formed. Clear of the shutters' travel and of the creature itself.
  const breathGroup = new THREE.Group();
  breathGroup.name = 'freight-cabin-breath';
  const bloomMat = condensationMaterial();
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.62), bloomMat);
  bloom.name = 'freight-cabin-condensation';
  bloom.rotation.y = -Math.PI / 2;
  bloom.position.set(-0.4 - 0.013, (sill + winHead) / 2, 0);
  bloom.visible = false;
  bloom.renderOrder = 1;
  bloom.userData['noShadow'] = true;
  breathGroup.add(bloom);
  pb.dynamic(breathGroup);
  let breathT = -1;
  let breathFed = false;
  let bloomPlaced = false;
  let stalkerKnown = false;
  const stalkerAt = new THREE.Vector3();
  const bloomLocal = new THREE.Vector3();
  const clearBreath = (): void => {
    breathT = -1;
    breathFed = false;
    bloomPlaced = false;
    bloom.visible = false;
    bloomMat.opacity = 0;
  };
  const placeBloom = (): void => {
    // Its exhale lands on the glass a little below the snout, which stands about 1.9 m over its feet.
    let z = 0;
    let y = DECK_Y + 1.9;
    if (stalkerKnown) {
      breathGroup.updateWorldMatrix(true, false);
      breathGroup.worldToLocal(bloomLocal.copy(stalkerAt));
      z = bloomLocal.z;
      y = bloomLocal.y + 1.9;
    }
    bloom.position.z = Math.max(-halfZ + 0.45, Math.min(halfZ - 0.45, z));
    bloom.position.y = Math.max(sill + 0.32, Math.min(winHead - 0.3, y));
    bloomPlaced = true;
  };
  const showBloom = (t: number): void => {
    const c = freightCondensation(t);
    if (c.opacity <= 0.002) {
      bloom.visible = false;
      return;
    }
    if (!bloomPlaced) placeBloom();
    bloom.visible = true;
    bloomMat.opacity = 0.34 * c.opacity;
    bloom.scale.set(c.spread, 0.75 + 0.25 * c.spread, 1);
  };
  pb.on('freight:breath', (payload) => {
    const t = (payload as Partial<FreightBreathPayload> | null)?.time;
    if (typeof t !== 'number' || !Number.isFinite(t)) return;
    if (t < 0) {
      clearBreath();
      return;
    }
    // A repeat start runs the clock back: the new breath forms where the creature now stands.
    if (t < breathT - 0.5) bloomPlaced = false;
    breathT = t;
    breathFed = true;
    showBloom(t);
  });
  pb.on('freight:stalker_pose', (payload) => {
    const rec = payload as Partial<PoseSample> | null;
    if (!rec?.active || !rec.at) return;
    stalkerAt.set(rec.at.x, rec.at.y, rec.at.z);
    stalkerKnown = true;
  });
  pb.on('level:reset', () => {
    clearBreath();
    stalkerKnown = false;
  });
  pb.tick((_t, dt) => {
    if (breathT < 0) return;
    if (breathFed) {
      breathFed = false;
      return;
    }
    // The clock stops at the end of the hold: from the exhale on, the bloom evaporates on its own time.
    if (breathT < FREIGHT_BREATH.exhaleEnd) return;
    breathT += dt;
    if (breathT >= CONDENSATION.gone) clearBreath();
    else showBloom(breathT);
  });
  // Clean glowing TAG exterior header & under-deck strips so the elevated Mezzanine reads across the warehouse;
  // inside the cabin, only the control consoles themselves glow.
  const boothBeacon = fixtureMaterial(0x7beeff, 2.8);
  const frontStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 5.6), boothBeacon);
  frontStrip.position.set(-0.45, DECK_Y + 3.26, 0);
  const underStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 5.2), fixtureMaterial(0xffc985, 2.0));
  underStrip.position.set(1.1, DECK_Y - 0.26, 0);
  pb.dynamic(frontStrip);
  pb.dynamic(underStrip);

  // Two clean physical control consoles on the mezzanine desk (z = -0.82 Power/Hoist, z = +0.82 Release Grille).
  const parkLamp = fixtureMaterial(0xffaa2a, 2.6);
  const releaseLamp = fixtureMaterial(0xff3020, 2.6);
  const parkLever = new THREE.Group();
  const releaseButton = new THREE.Group();

  const buildControl = (z: number, lampMat: THREE.MeshStandardMaterial, actuator: THREE.Group, isLever: boolean): void => {
    pb.add(rounded(0.24, 0.12, 0.78, 0.015), m.steelBrushed, at(0.08, DECK_Y + 1.0, z));
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.048, 0.4), lampMat);
    led.position.set(0.21, DECK_Y + 1.03, z);
    pb.dynamic(led);
    actuator.position.set(0.16, DECK_Y + 1.06, z);
    if (isLever) {
      const stick = new THREE.Mesh(slab(0.11, 0.032, 0.045), m.hazardClean);
      stick.position.set(0.04, 0.01, 0);
      actuator.add(stick);
    } else {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 14), lampMat);
      cap.position.set(0, 0.02, 0);
      actuator.add(cap);
    }
    pb.dynamic(actuator);
  };
  buildControl(-0.82, parkLamp, parkLever, true);
  buildControl(0.82, releaseLamp, releaseButton, false);

  let state: FreightControlsPayload = { hoist: 'idle', grille: 'locked' };
  let denyFlash = 0;

  const refresh = (t = 0): void => {
    if (state.hoist === 'parked') {
      setEmissive(parkLamp, 0x22ff78, 2.8);
      parkLever.rotation.z = -0.55;
    } else if (state.hoist === 'sweeping') {
      const pulse = 1.6 + 1.4 * (0.5 + 0.5 * Math.sin(t * 10));
      setEmissive(parkLamp, 0x45d8ff, pulse);
      parkLever.rotation.z = -0.3;
    } else {
      setEmissive(parkLamp, 0xffaa2a, 2.6);
      parkLever.rotation.z = 0.35;
    }

    if (denyFlash > 0) {
      const blink = Math.sin(denyFlash * 28) > 0 ? 4.2 : 0.4;
      setEmissive(releaseLamp, 0xff2214, blink);
    } else if (state.grille === 'open') {
      setEmissive(releaseLamp, 0x22ff78, 3.0);
    } else if (state.grille === 'opening') {
      const pulse = 1.8 + 1.4 * (0.5 + 0.5 * Math.sin(t * 12));
      setEmissive(releaseLamp, 0x38f2a2, pulse);
    } else if (state.grille === 'ready') {
      const pulse = 2.0 + 0.8 * (0.5 + 0.5 * Math.sin(t * 5));
      setEmissive(releaseLamp, 0xffbe2e, pulse);
    } else {
      setEmissive(releaseLamp, 0xff3020, 2.4);
    }
  };

  pb.on('freight:controls', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightControlsPayload>;
    if (rec.hoist && rec.grille) {
      state = { hoist: rec.hoist, grille: rec.grille };
      if (rec.denied) denyFlash = 0.75;
      refresh();
    }
  });
  pb.on('level:reset', () => {
    state = { hoist: 'idle', grille: 'locked' };
    denyFlash = 0;
    refresh();
    shutterOpen = 0;
    shutterTarget = 0;
    placeShutter();
  });
  pb.tick((t, dt) => {
    if (denyFlash > 0) denyFlash = Math.max(0, denyFlash - dt);
    if (denyFlash > 0 || state.hoist === 'sweeping' || state.grille === 'ready' || state.grille === 'opening') {
      refresh(t);
    }
    for (const sc of spotCones) {
      const level = Math.max(0, Math.min(1, sc.glow.emissiveIntensity / 2.2));
      sc.uOpacity.value = level * 0.07;
      sc.cone.visible = level > 0.01;
    }
  });

  // Clean control booth electrical hum loop.
  pb.soundLoop({ sound: 'freightBoothHum', pos: [1.0, DECK_Y + 1.4, 0], gain: 0.45, maxDist: 16, reverb: 0.2, bus: 'ambience' });

  return pb.build();
}

/** Clean safety-yellow enamel for the Reject Hopper: the clean wall photo set (its grain and roughness), tinted. One per material set. */
const hopperYellowCache = new WeakMap<Materials, THREE.MeshStandardMaterial>();
function hopperYellow(m: Materials): THREE.MeshStandardMaterial {
  let mat = hopperYellowCache.get(m);
  if (!mat) {
    mat = m.cleanWall.clone();
    mat.name = 'freight-hopper-yellow';
    mat.color.set(0xffc21a);
    mat.metalness = Math.min(mat.metalness, 0.15);
    hopperYellowCache.set(m, mat);
  }
  return mat;
}

/**
 * The Reject Hopper's boxes in hopper-local metres (size, centre, finish): the bin's base, floor, walls and hazard stripe,
 * the chute's walls and its hazard collar. Its blood is projected onto these (`HOPPER_BLOOD`).
 */
const HOPPER_BOXES: ReadonlyArray<{ size: readonly [number, number, number]; at: readonly [number, number, number]; finish: 'yellow' | 'floor' | 'hazard' }> = [
  { size: [2.68, 0.48, 2.46], at: [0, 0.24, -0.3], finish: 'yellow' },
  { size: [2.4, 0.08, 2.18], at: [0, 0.52, -0.3], finish: 'floor' },
  { size: [2.7, 0.76, 0.16], at: [0, 0.88, 0.85], finish: 'yellow' },
  { size: [2.7, 0.76, 0.16], at: [0, 0.88, -1.45], finish: 'yellow' },
  { size: [0.16, 0.76, 2.44], at: [-1.27, 0.88, -0.3], finish: 'yellow' },
  { size: [0.16, 0.76, 2.44], at: [1.27, 0.88, -0.3], finish: 'yellow' },
  { size: [2.74, 0.14, 0.08], at: [0, 1.22, 0.94], finish: 'hazard' },
  { size: [1.78, 4.05, 0.14], at: [0, 5.12, 0.74], finish: 'yellow' },
  { size: [1.78, 4.05, 0.14], at: [0, 5.12, -1.36], finish: 'yellow' },
  { size: [0.14, 4.05, 2.2], at: [-0.84, 5.12, -0.31], finish: 'yellow' },
  { size: [0.14, 4.05, 2.2], at: [0.84, 5.12, -0.31], finish: 'yellow' },
  { size: [1.94, 0.22, 2.34], at: [0, 3.14, -0.31], finish: 'hazard' },
];

/** One blood decal on the hopper: a projector at `p` looking down `-n`, `w` x `h` m, `depth` m deep, spun `spin` rad. */
interface HopperBloodSpot {
  tex: string;
  p: THREE.Vector3;
  n: THREE.Vector3;
  w: number;
  h: number;
  depth: number;
  spin: number;
}

/**
 * Where the hopper's blood goes (ep02-freight-storage design 11, second pass): it is soaked, over every face the hall
 * can see. Flat faces take boxes shallower than the steel is thick, so the blood never shows through on the far side;
 * the edges (the bin's lip and corners, the collar) take boxes straddling the edge on its bisector, so the blood runs
 * over the edge and down both faces. The bin is sprayed from above, into its floor and up its inner walls.
 */
function hopperBloodSpots(rng: Rng): HopperBloodSpot[] {
  const out: HopperBloodSpot[] = [];
  const all = [...MASSACRE_POOLS, ...MASSACRE_SMEARS, ...MASSACRE_SPATTERS, ...MASSACRE_DROPS, ...MASSACRE_LEAKS];
  const pickOf = (list: readonly string[]): string => list[Math.floor(rng.range(0, list.length)) % list.length]!;
  const up = Math.PI / 2;
  // A smear dragged up a face, a run down it, a spray across it: by texture kind.
  const vertical = (n: THREE.Vector3, at: (u: number, v: number) => THREE.Vector3, count: number, size: [number, number], depth: number, lowBias = 1): void => {
    for (let i = 0; i < count; i++) {
      const kind = i % 5;
      const tex = kind === 0 || kind === 3 ? pickOf(MASSACRE_SMEARS) : kind === 1 ? pickOf(MASSACRE_LEAKS) : kind === 2 ? pickOf(MASSACRE_SPATTERS) : pickOf(all);
      const w = rng.range(size[0], size[1]);
      const h = kind === 1 ? w * rng.range(1.3, 2.0) : w * rng.range(0.6, 1.1);
      const spin = kind === 0 || kind === 3 ? up + rng.range(-0.25, 0.25) : kind === 1 ? rng.range(-0.08, 0.08) : rng.range(0, Math.PI * 2);
      out.push({ tex, p: at(rng.range(-1, 1), Math.pow(rng.range(0, 1), lowBias)), n: n.clone(), w, h, depth, spin });
    }
  };
  const V3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  // The bin's front (and its hazard stripe), its sides, and its lip and top corners, wrapped.
  vertical(V3(0, 0, 1), (u, v) => V3(u * 1.25, 0.08 + v * 1.12, 0.93), 46, [0.32, 0.85], 0.12, 1.6);
  for (const sx of [-1, 1]) vertical(V3(sx, 0, 0), (u, v) => V3(sx * 1.35, 0.08 + v * 1.12, -0.3 + u * 1.1), 16, [0.3, 0.75], 0.12, 1.4);
  for (let i = 0; i < 14; i++) {
    out.push({ tex: pickOf([...MASSACRE_SMEARS, ...MASSACRE_LEAKS, ...MASSACRE_SPATTERS]), p: V3(rng.range(-1.2, 1.2), 1.26, 0.93), n: V3(0, 1, 1).normalize(), w: rng.range(0.4, 0.8), h: rng.range(0.35, 0.6), depth: 0.26, spin: rng.range(-0.3, 0.3) });
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) out.push({ tex: pickOf([...MASSACRE_LEAKS, ...MASSACRE_SPATTERS]), p: V3(sx * 1.35, 1.26, rng.range(-1.3, 0.8)), n: V3(sx, 1, 0).normalize(), w: rng.range(0.35, 0.7), h: rng.range(0.3, 0.55), depth: 0.26, spin: rng.range(-0.3, 0.3) });
    out.push({ tex: pickOf(MASSACRE_SPATTERS), p: V3(sx * 1.35, rng.range(0.3, 1.1), 0.93), n: V3(sx, 0, 1).normalize(), w: rng.range(0.35, 0.6), h: rng.range(0.4, 0.7), depth: 0.3, spin: rng.range(0, Math.PI * 2) });
  }
  // Into the bin from above: its floor, its inner walls and the tops of its walls.
  for (let i = 0; i < 22; i++) {
    const tex = i % 3 === 0 ? pickOf(MASSACRE_POOLS) : i % 3 === 1 ? pickOf(MASSACRE_SMEARS) : pickOf([...MASSACRE_DROPS, ...MASSACRE_SPATTERS]);
    const sc = rng.range(0.45, 1.0);
    out.push({ tex, p: V3(rng.range(-0.95, 0.95), 0.92, rng.range(-1.15, 0.55)), n: V3(0, 1, 0), w: sc, h: sc * rng.range(0.8, 1.3), depth: 0.9, spin: rng.range(0, Math.PI * 2) });
  }
  // The chute: its face (thickest low, where it was hauled in), its sides, and the collar at its foot, wrapped.
  vertical(V3(0, 0, 1), (u, v) => V3(u * 0.78, 3.3 + v * 3.4, 0.81), 26, [0.35, 0.8], 0.1, 1.8);
  for (const sx of [-1, 1]) vertical(V3(sx, 0, 0), (u, v) => V3(sx * 0.91, 3.3 + v * 2.6, -0.31 + u * 0.95), 7, [0.3, 0.7], 0.1, 1.6);
  for (let i = 0; i < 14; i++) {
    const front = i % 2 === 0;
    out.push({
      tex: pickOf([...MASSACRE_SMEARS, ...MASSACRE_LEAKS, ...MASSACRE_SPATTERS]),
      p: front ? V3(rng.range(-0.9, 0.9), 3.25, 0.86) : V3(rng.range(-0.75, 0.75), 3.2, 0.82),
      n: front ? V3(0, 1, 1).normalize() : V3(0, 0, 1),
      w: rng.range(0.35, 0.7),
      h: rng.range(0.3, 0.55),
      depth: front ? 0.22 : 0.12,
      spin: rng.range(-0.35, 0.35),
    });
  }
  return out;
}

/**
 * The hopper's blood as real decals (`DecalGeometry`) projected onto its boxes: each follows the steel it lands on and
 * wraps over the edges its box straddles, with no gap to float on. Merged into one mesh per texture, hidden until
 * `freight:blood`. `userData`: `decals` (how many landed) and `wrapped` (how many cover more than one face).
 */
function hopperBlood(rng: Rng): THREE.Group {
  const parts = HOPPER_BOXES.map((b) => slab(b.size[0], b.size[1], b.size[2]).applyMatrix4(at(b.at[0], b.at[1], b.at[2])));
  const target = new THREE.Mesh(mergeGeometries(parts, false)!);
  for (const g of parts) g.dispose();
  target.updateMatrixWorld(true);
  const helper = new THREE.Object3D();
  const byTex = new Map<string, THREE.BufferGeometry[]>();
  let decals = 0;
  let wrapped = 0;
  const n = new THREE.Vector3();
  for (const spot of hopperBloodSpots(rng)) {
    helper.position.copy(spot.p);
    // A projector looking straight down a vertical normal needs another up to look from.
    helper.up.set(0, 1, 0);
    if (Math.abs(spot.n.y) > 0.99) helper.up.set(0, 0, -1);
    helper.lookAt(n.copy(spot.p).add(spot.n));
    helper.rotateZ(spot.spin);
    const g = new DecalGeometry(target, spot.p, helper.rotation.clone(), new THREE.Vector3(spot.w, spot.h, spot.depth));
    const pos = g.getAttribute('position');
    if (!pos || pos.count === 0) {
      g.dispose();
      continue;
    }
    decals++;
    const normals = g.getAttribute('normal');
    const faces = new Set<string>();
    for (let i = 0; i < normals.count; i++) faces.add(`${Math.round(normals.getX(i))},${Math.round(normals.getY(i))},${Math.round(normals.getZ(i))}`);
    if (faces.size > 1) wrapped++;
    const list = byTex.get(spot.tex) ?? [];
    list.push(g);
    byTex.set(spot.tex, list);
  }
  target.geometry.dispose();
  const root = new THREE.Group();
  root.name = 'freight-hopper-blood';
  root.visible = false;
  for (const [tex, list] of byTex) {
    const mesh = new THREE.Mesh(mergeGeometries(list, false)!, bloodTextureMaterial('smear', 'freight_hopper', tex));
    for (const g of list) g.dispose();
    mesh.name = `freight-hopper-blood:${tex}`;
    mesh.userData['noShadow'] = true;
    mesh.renderOrder = 2;
    root.add(mesh);
  }
  root.userData['decals'] = decals;
  root.userData['wrapped'] = wrapped;
  return root;
}

function freightHopper(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const yellow = hopperYellow(m);
  for (const b of HOPPER_BOXES) {
    pb.add(slab(b.size[0], b.size[1], b.size[2]), b.finish === 'yellow' ? yellow : b.finish === 'floor' ? m.steelDark : m.hazardClean, at(b.at[0], b.at[1], b.at[2]));
  }
  // Soaked once Cutscene 1 has been (`freight:blood`, with the floor's blood in `freight_blood_massacre`).
  const blood = hopperBlood(rng);
  pb.dynamic(blood);
  pb.on('freight:blood', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const vis = (payload as Partial<FreightBloodPayload>).visible;
    if (typeof vis === 'boolean') blood.visible = vis;
  });
  pb.on('level:reset', () => {
    blood.visible = false;
  });

  const beaconMat = fixtureMaterial(0x704210, 0.5);
  const beaconGroup = new THREE.Group();
  const mount = new THREE.Mesh(slab(0.72, 0.24, 0.24), m.paintDark);
  mount.position.set(0, 2.86, 0.88);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.16), beaconMat);
  lamp.position.set(0, 2.86, 1.02);
  beaconGroup.add(mount, lamp);
  pb.dynamic(beaconGroup);

  let state: FreightChuteLampPayload['state'] = 'idle';
  const sync = (t = 0): void => {
    if (state === 'warning') {
      const on = Math.sin(t * 24) >= 0;
      setEmissive(beaconMat, on ? 0xffa61a : 0x552200, on ? 4.8 : 0.35);
    } else if (state === 'cooldown') {
      setEmissive(beaconMat, 0xcc3814, 1.1);
    } else {
      setEmissive(beaconMat, 0x805018, 0.55);
    }
  };

  pb.on('freight:chute_lamp', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const s = (payload as Partial<FreightChuteLampPayload>).state;
    if (s === 'idle' || s === 'warning' || s === 'cooldown') {
      state = s;
      sync();
    }
  });
  pb.on('level:reset', () => {
    state = 'idle';
    sync();
  });
  pb.tick((t) => {
    if (state === 'warning') sync(t);
  });

  // Hollow pneumatic chute air-draft loop.
  pb.soundLoop({ sound: 'freightChuteHum', pos: [0, 2.4, 0.2], gain: 0.45, maxDist: 18, reverb: 0.35, bus: 'ambience' });

  pb.solid(-1.36, 0, -1.55, 1.36, 1.3, 0.96, 'metal');
  return pb.build();
}

function freightChuteSwitch(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();

  pb.add(slab(2.3, 0.08, 0.72), m.steelBrushed, at(0, 1.0, 0));
  pb.add(slab(2.22, 0.96, 0.58), m.cleanSlate, at(0, 0.48, 0.02));
  pb.add(slab(2.26, 0.12, 0.06), m.hazardClean, at(0, 0.92, -0.34));

  pb.add(rounded(0.92, 0.58, 0.36, 0.02), m.cleanSlate, at(0, 1.33, -0.06));
  const ledMat = fixtureMaterial(0x28eb8a, 2.5);
  const switchBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12), ledMat);
  switchBtn.rotation.x = Math.PI / 2;
  switchBtn.position.set(0, 1.18, -0.25);
  chuteConsole(pb, ledMat);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.186, 0.04, 0.04), ledMat);
  strip.position.set(0, 1.58, -0.24);
  pb.dynamic(switchBtn);
  pb.dynamic(strip);

  let state: FreightChuteLampPayload['state'] = 'idle';
  const sync = (t = 0): void => {
    if (state === 'warning') {
      const on = Math.sin(t * 24) >= 0;
      setEmissive(ledMat, on ? 0xffa61a : 0x603008, on ? 3.8 : 0.4);
    } else if (state === 'cooldown') {
      setEmissive(ledMat, 0xff3b22, 1.5);
    } else {
      setEmissive(ledMat, 0x28eb8a, 2.5);
    }
  };

  pb.on('freight:chute_lamp', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const s = (payload as Partial<FreightChuteLampPayload>).state;
    if (s === 'idle' || s === 'warning' || s === 'cooldown') {
      state = s;
      sync();
    }
  });
  pb.on('level:reset', () => {
    state = 'idle';
    sync();
  });
  pb.tick((t) => {
    if (state === 'warning') sync(t);
  });

  pb.solid(-1.15, 0, -0.36, 1.15, 1.04, 0.36, 'metal');
  pb.solid(-0.46, 1.04, -0.25, 0.46, 1.62, 0.14, 'metal');
  return pb.build();
}

function freightSpool(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(post(0.075, 0.018, 14), m.steelBrushed, at(0, 0, 0));
  pb.add(post(0.048, 0.104, 12), m.hazardClean, at(0, 0.018, 0));
  pb.add(post(0.075, 0.018, 14), m.steelBrushed, at(0, 0.122, 0));
  pb.solid(-0.075, 0, -0.075, 0.075, 0.14, 0.075, 'metal');
  return pb.build();
}

function freightHoist(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();

  // Clean overhead runway I-beams spanning X (-11.8..11.2) at north/south edges (z = ±8.6), y = 6.65 (clears 4.8 m racks cleanly).
  for (const sign of [-1, 1]) {
    const z = sign * 8.6;
    pb.add(slab(23.2, 0.28, 0.24), m.cleanSlate, at(-0.2, 6.65, z));
    pb.add(slab(23.2, 0.08, 0.36), m.steelBrushed, at(-0.2, 6.5, z));
    for (const x of [-10, -4, 2, 8]) {
      pb.add(slab(0.18, 0.48, 0.26), m.steelBrushed, at(x, 6.96, z));
    }
  }

  const hoistRoot = new THREE.Group();
  hoistRoot.name = 'freight-hoist-root';
  const bridge = new THREE.Group();
  bridge.name = 'freight-hoist-bridge';
  hoistRoot.add(bridge);

  for (const dx of [-0.36, 0.36]) {
    const girder = new THREE.Mesh(slab(0.24, 0.4, 17.6), m.hazardClean);
    girder.position.set(dx, 6.32, 0);
    bridge.add(girder);
  }
  const endTruckN = new THREE.Mesh(slab(1.1, 0.34, 0.44), m.cleanSlate);
  endTruckN.position.set(0, 6.42, -8.6);
  const endTruckS = endTruckN.clone();
  endTruckS.position.z = 8.6;
  bridge.add(endTruckN, endTruckS);

  const trolley = new THREE.Group();
  trolley.name = 'freight-hoist-trolley';
  const carriage = new THREE.Mesh(rounded(1.24, 0.42, 1.38, 0.04), m.cleanSlate);
  carriage.position.set(0, 5.98, 0);
  trolley.add(carriage);
  for (const dx of [-0.42, 0.42]) {
    const cable = new THREE.Mesh(cylinderBetween(V(dx, 5.8, 0), V(dx, 5.38, 0), 0.022), m.cable);
    trolley.add(cable);
  }
  const cradleBar = new THREE.Mesh(slab(1.16, 0.16, 0.42), m.hazardClean);
  cradleBar.position.set(0, 5.36, 0);
  trolley.add(cradleBar);

  const lampNode = new THREE.Group();
  lampNode.name = 'freight-hoist-worklight';
  lampNode.position.set(0, 5.22, 0);
  const cage = new THREE.Mesh(rounded(0.42, 0.18, 0.42, 0.03), m.cleanSlate);
  cage.position.set(0, 0.04, 0);
  const lampGlow = fixtureMaterial(0xffc078, 3.6);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.32), lampGlow);
  lens.position.set(0, -0.05, 0);
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0xffc078) }, uOpacity: { value: 0.16 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        float topFade = smoothstep(1.0, 0.82, vUv.y);
        float bottomFade = smoothstep(0.0, 0.45, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewPos))), 1.8);
        gl_FragColor = vec4(uColor, topFade * bottomFade * edge * uOpacity);
      }
    `,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 2.5, 4.9, 20, 1, true), coneMat);
  cone.position.set(0, -2.48, 0);
  lampNode.add(cage, lens, cone);
  trolley.add(lampNode);
  bridge.add(trolley);
  pb.dynamic(hoistRoot);

  pb.light([0, 5.22, 0], 'pendant', 0, undefined, { follow: lampNode, followAim: true, emissive: lampGlow });

  type HoistCoords = { x: number; z: number; pitch: number; roll: number };
  let cur: HoistCoords = { ...HOIST_POSES.arrival };
  let start: HoistCoords = { ...cur };
  let target: HoistCoords = { ...cur };
  let elapsed = 0;
  let duration = 0;
  let moving = false;

  const applyPose = (p: HoistCoords): void => {
    bridge.position.x = p.x;
    trolley.position.z = p.z;
    lampNode.rotation.set(p.pitch, 0, p.roll);
  };

  const goTo = (pose: HoistPoseKey, instant = false): void => {
    const dest =
      pose === 'arrival'
        ? HOIST_POSES.arrival
        : pose === 'reveal_sweep'
          ? HOIST_POSES.reveal_sweep
          : HOIST_POSES.parked;
    if (instant) {
      cur = { ...dest };
      start = { ...dest };
      target = { ...dest };
      elapsed = 0;
      duration = 0;
      moving = false;
      applyPose(cur);
      return;
    }
    start = { ...cur };
    target = { ...dest };
    elapsed = 0;
    duration = pose === 'reveal_sweep' ? 3.8 : 4.2;
    moving = true;
  };

  pb.on('freight:hoist', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightHoistPayload>;
    if (rec.pose === 'arrival' || rec.pose === 'reveal_sweep' || rec.pose === 'park_sweep' || rec.pose === 'parked') {
      goTo(rec.pose, rec.instant === true);
    }
  });
  pb.on('freight:power', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    // The hoist's work light is not essential: it stays dark on the partial supply (design 12).
    const on = (payload as Partial<FreightPowerPayload>).on === true;
    cone.visible = on;
  });
  pb.on('level:reset', () => {
    cone.visible = true;
    goTo('arrival', true);
  });

  pb.tick((_t, dt) => {
    if (duration <= 0) return;
    elapsed = Math.min(duration, elapsed + dt);
    const k = smoothstep(elapsed / duration);
    cur = {
      x: start.x + (target.x - start.x) * k,
      z: start.z + (target.z - start.z) * k,
      pitch: start.pitch + (target.pitch - start.pitch) * k,
      roll: start.roll + (target.roll - start.roll) * k,
    };
    applyPose(cur);
    if (elapsed >= duration) {
      duration = 0;
      moving = false;
    }
  });

  // Electric gantry drive hum active while hoist is moving.
  pb.soundLoop({ sound: 'freightHoistMotor', pos: [0, 5.8, 0], gain: 0.7, maxDist: 28, reverb: 0.35, bus: 'sfx', active: () => moving });

  applyPose(cur);
  return pb.build();
}

function freightTote(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const id = strParam(p, 'id', 'freight_bin');
  const grp = new THREE.Group();
  grp.name = `prop:${id}`;
  grp.userData['propId'] = id;

  const body = new THREE.Mesh(rounded(0.68, 0.36, 0.48, 0.03), m.cleanTeal);
  body.position.set(0, 0.18, 0);
  const lid = new THREE.Mesh(rounded(0.72, 0.07, 0.52, 0.02), m.cleanSlate);
  lid.position.set(0, 0.385, 0);
  const band = new THREE.Mesh(slab(0.7, 0.08, 0.5), m.hazardClean);
  band.position.set(0, 0.22, 0);
  grp.add(body, lid, band);
  pb.dynamic(grp);
  return pb.build();
}

/** Real photographic CC0 blood textures from `public/assets/textures/blood/` (shared with R08 and R16). */
const MASSACRE_POOLS = ['pool_01', 'pool_02', 'pool_03', 'pool_04', 'pool_05'] as const;
const MASSACRE_SMEARS = ['smear_01', 'smear_02', 'smear_03', 'smear_04'] as const;
const MASSACRE_SPATTERS = ['spatter_01', 'spatter_02', 'spatter_03', 'spatter_04', 'spatter_05'] as const;
const MASSACRE_DROPS = ['drop_01', 'drop_02', 'drop_03'] as const;
const MASSACRE_LEAKS = ['leak_01', 'leak_02', 'leak_03'] as const;

/** Where the Reject Hopper (`pos: [15.5, 0, 0]`) sits relative to the massacre piece (`pos: [15.5, 0, 6.6]`). */
const HOPPER_FROM_MASSACRE = V(0, 0, -6.6);

/**
 * A flat surface that takes blood decals, in hopper-local metres: `c` its centre, `n` its outward normal (an axis),
 * `up` the in-plane direction that is "up" for a decal (`u = up x n` is across), and `hu` / `hv` the half extents
 * across / up that stay clear of the surface's edges and of anything proud of it (design D10). Every number here is
 * read off a box of `freightHopper` or off the north wall's panel fronts (`panelWall`: panels 0.06 m proud of z = -1.75);
 * the test raycasts the built level to prove the decals land on those surfaces.
 */
interface BloodFace {
  name: string;
  c: [number, number, number];
  n: [number, number, number];
  up: [number, number, number];
  hu: number;
  hv: number;
}

const UP_Y: [number, number, number] = [0, 1, 0];

/** North wall panels (z = -1.69) in the gap and beside the hopper: upper panels y 1.37-2.47, lower y 0.32-1.32. */
const NORTH_WALL_FACES: readonly BloodFace[] = [
  { name: 'north wall, upper centre', c: [0, 1.92, -1.69], n: [0, 0, 1], up: UP_Y, hu: 0.4, hv: 0.5 },
  { name: 'north wall, upper east', c: [1.0, 1.92, -1.69], n: [0, 0, 1], up: UP_Y, hu: 0.4, hv: 0.5 },
  { name: 'north wall, upper west', c: [-1.0, 1.92, -1.69], n: [0, 0, 1], up: UP_Y, hu: 0.4, hv: 0.5 },
  { name: 'north wall, upper far east', c: [2.0, 1.92, -1.69], n: [0, 0, 1], up: UP_Y, hu: 0.4, hv: 0.5 },
  { name: 'north wall, lower far east', c: [2.0, 0.82, -1.69], n: [0, 0, 1], up: UP_Y, hu: 0.4, hv: 0.45 },
];

/**
 * `w` x `h` decal spun `spin` about `n`, shrunk if needed so its rotated rectangle fits inside `face` and shifted so
 * its centre lies inside what is left: a decal never overhangs the face it is stamped on.
 */
function fitOnFace(face: BloodFace, cu: number, cv: number, w: number, h: number, spin: number): { cu: number; cv: number; w: number; h: number } {
  const cs = Math.abs(Math.cos(spin));
  const sn = Math.abs(Math.sin(spin));
  const ru = (w * cs + h * sn) / 2;
  const rv = (w * sn + h * cs) / 2;
  const k = Math.min(1, face.hu / ru, face.hv / rv);
  const ku = ru * k;
  const kv = rv * k;
  return {
    cu: Math.max(-(face.hu - ku), Math.min(face.hu - ku, cu)),
    cv: Math.max(-(face.hv - kv), Math.min(face.hv - kv, cv)),
    w: w * k,
    h: h * k,
  };
}

/**
 * Massacre aftermath (`pos: [15.5, 0, 6.6]`): instanced photographic CC0 blood decals running continuously from the
 * W/E Row-2 gap straight NORTH to the Reject Hopper (`world z = 8.4 -> 0.0`), and up the hopper on its real faces only:
 * the bin's front and lip, its inside and floor, the chute face and its inner lip, drips into the bin, and the north
 * wall's panels behind the gap (design D10). Hopper and wall decals sit 2-5 mm proud of their face.
 */
function freightBloodMassacre(_p: PieceParams, rng: Rng): PieceOutput {
  const pb = new PieceBuilder();
  const root = new THREE.Group();
  root.name = 'freight-blood-massacre';
  root.visible = false;

  const plane = new THREE.PlaneGeometry(1, 1);
  const dummy = new THREE.Object3D();

  const buckets = new Map<string, { variant: string; matrices: THREE.Matrix4[]; tex?: string }>();
  const stamp = (
    variant: string,
    texName: string,
    pos: [number, number, number],
    rot: [number, number, number],
    sx: number,
    sy: number,
  ): void => {
    let b = buckets.get(texName);
    if (!b) {
      b = { variant, matrices: [] };
      buckets.set(texName, b);
    }
    dummy.position.set(pos[0], pos[1], pos[2]);
    dummy.rotation.set(rot[0], rot[1], rot[2]);
    dummy.scale.set(sx, sy, 1);
    dummy.updateMatrix();
    b.matrices.push(dummy.matrix.clone());
  };

  // Stamp on a flat face (hopper-local numbers): fitted inside it, `layer` 0-3 stacked 1 mm apart so overlaps never z-fight.
  const hopperDecals: Array<{ variant: string; texName: string; m: THREE.Matrix4 }> = [];
  const faceUp = new THREE.Vector3();
  const faceN = new THREE.Vector3();
  const faceU = new THREE.Vector3();
  const faceU2 = new THREE.Vector3();
  const faceV2 = new THREE.Vector3();
  let layer = 0;
  const onFace = (face: BloodFace, variant: string, texName: string, cu: number, cv: number, w: number, h: number, spin: number): void => {
    faceN.set(...face.n);
    faceUp.set(...face.up);
    faceU.crossVectors(faceUp, faceN);
    const fit = fitOnFace(face, cu, cv, w, h, spin);
    const cs = Math.cos(spin);
    const sn = Math.sin(spin);
    faceU2.copy(faceU).multiplyScalar(cs).addScaledVector(faceUp, sn);
    faceV2.copy(faceUp).multiplyScalar(cs).addScaledVector(faceU, -sn);
    const proud = 0.002 + 0.001 * (layer++ % 4);
    const pos = new THREE.Vector3(...face.c)
      .addScaledVector(faceU, fit.cu)
      .addScaledVector(faceUp, fit.cv)
      .addScaledVector(faceN, proud)
      .add(HOPPER_FROM_MASSACRE);
    const mat = new THREE.Matrix4().makeBasis(faceU2.clone().multiplyScalar(fit.w), faceV2.clone().multiplyScalar(fit.h), faceN.clone());
    mat.setPosition(pos);
    hopperDecals.push({ variant, texName, m: mat });
  };
  const pick = <T,>(list: readonly T[], i: number): T => list[i % list.length]!;

  // Drag path in local coords (origin [15.5, 0, 6.6]):
  // Starts at W/E gap (-1.7, +1.6) -> curves into center cross-aisle (0.0, +0.4) -> drags STRAIGHT NORTH to Hopper (0.0, -5.8).
  const dragPoint = (t: number): [number, number, number] => {
    if (t < 0.28) {
      const k = t / 0.28;
      const x = -1.7 + 1.7 * k;
      const z = 1.6 - 1.2 * k;
      return [x, z, Math.atan2(-1.2, 1.7)];
    }
    const k = (t - 0.28) / 0.72;
    const x = Math.sin(k * Math.PI * 1.5) * 0.32;
    const z = 0.4 - 6.0 * k;
    return [x, z, -Math.PI / 2];
  };

  // 1. 76 heavy overlapping floor pools from the W/E gap all the way to the Hopper mouth.
  for (let i = 0; i < 76; i++) {
    const t = i / 75;
    const [bx, bz] = dragPoint(t);
    const lx = bx + rng.range(-1.1, 1.1);
    const lz = bz + rng.range(-0.75, 0.75);
    const tex = MASSACRE_POOLS[i % MASSACRE_POOLS.length]!;
    const s = rng.range(0.8, 2.05);
    const spin = rng.range(0, Math.PI * 2);
    const aspect = rng.range(0.8, 1.25);
    if (Math.abs(lx) < 1.34 && lz < -5.67) continue; // under the hopper's base: never seen
    stamp('pool', tex, [lx, 0.008 + (i % 10) * 0.001, lz], [-Math.PI / 2, 0, spin], s, s * aspect);
  }

  // 2. 72 thick directional body-drag smears running all the way north into the Hopper.
  for (let i = 0; i < 72; i++) {
    const t = i / 71;
    const [bx, bz, ang] = dragPoint(t);
    const lx = bx + rng.range(-0.55, 0.55);
    const lz = bz + rng.range(-0.35, 0.35);
    const tex = MASSACRE_SMEARS[i % MASSACRE_SMEARS.length]!;
    stamp(
      'smear',
      tex,
      [lx, 0.014 + (i % 8) * 0.0009, lz],
      [-Math.PI / 2, 0, -ang + rng.range(-0.22, 0.22)],
      rng.range(1.25, 2.5),
      rng.range(0.7, 1.45),
    );
  }

  // 3. 60 arterial floor + rack-end spatters along both Row 1 & Row 2 rack ends facing the cross-aisle.
  for (let i = 0; i < 60; i++) {
    const tex = MASSACRE_SPATTERS[i % MASSACRE_SPATTERS.length]!;
    if (i < 16) {
      // Splashed onto Row 2 (z = -0.1..+1.3) and Row 1 (z = -4.7..-3.3) rack ends at local x = ±2.18.
      const eastRack = i % 2 === 0;
      const row1 = i >= 8;
      const x = eastRack ? 2.18 : -2.18;
      const z = row1 ? rng.range(-4.7, -3.3) : rng.range(-0.1, 1.3);
      const sc = rng.range(0.6, 1.35);
      stamp('spatter', tex, [x, rng.range(0.25, 2.1), z], [0, eastRack ? -Math.PI / 2 : Math.PI / 2, rng.range(0, Math.PI * 2)], sc, sc);
    } else {
      const [bx, bz] = dragPoint(rng.range(0, 1));
      const sc = rng.range(0.65, 1.65);
      stamp(
        'spatter',
        tex,
        [bx + rng.range(-1.6, 1.6), 0.017 + (i % 7) * 0.0009, bz + rng.range(-1.1, 1.1)],
        [-Math.PI / 2, 0, rng.range(0, Math.PI * 2)],
        sc,
        sc,
      );
    }
  }

  // 4. 32 blood drop clusters scattering outward along the whole drag corridor.
  for (let i = 0; i < 32; i++) {
    const tex = MASSACRE_DROPS[i % MASSACRE_DROPS.length]!;
    const lx = rng.range(-2.3, 2.3);
    const lz = rng.range(-6.0, 2.4);
    const sc = rng.range(0.55, 1.25);
    stamp('drop', tex, [lx, 0.02 + (i % 5) * 0.0009, lz], [-Math.PI / 2, 0, rng.range(0, Math.PI * 2)], sc, sc);
  }

  // 5. Four leaks down the rack ends beside the hopper's approach.
  for (let i = 0; i < 4; i++) {
    const tex = MASSACRE_LEAKS[i % MASSACRE_LEAKS.length]!;
    const eastRack = i % 2 === 0;
    const x = eastRack ? 2.17 : -2.17;
    const w = rng.range(0.5, 0.95);
    const h = rng.range(1.0, 1.8);
    stamp('leak', tex, [x, h * 0.5 + rng.range(0.05, 0.45), rng.range(-0.05, 1.22)], [0, eastRack ? -Math.PI / 2 : Math.PI / 2, rng.range(-0.08, 0.08)], w, h);
  }

  // 6. The north wall behind the hopper (design D10); the hopper's own blood is projected onto it (`hopperBlood`).
  const leak = (face: BloodFace, i: number, h0: number, h1: number): void => {
    onFace(face, 'leak', pick(MASSACRE_LEAKS, i), rng.range(-face.hu, face.hu), rng.range(-face.hv, face.hv), rng.range(0.35, 0.8), rng.range(h0, h1), rng.range(-0.08, 0.08));
  };
  const spatter = (face: BloodFace, i: number, s0: number, s1: number): void => {
    const sc = rng.range(s0, s1);
    onFace(face, 'spatter', pick(MASSACRE_SPATTERS, i), rng.range(-face.hu, face.hu), rng.range(-face.hv, face.hv), sc, sc, rng.range(0, Math.PI * 2));
  };

  // North wall: spatter and runs on the panels behind the gap.
  NORTH_WALL_FACES.forEach((face, fi) => {
    const n = fi < 4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      if (i === 0) leak(face, fi + i, 0.5, 0.95);
      else spatter(face, fi + i, 0.3, 0.6);
    }
  });

  for (const d of hopperDecals) {
    const key = `hopper:${d.texName}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { variant: d.variant, matrices: [], tex: d.texName };
      buckets.set(key, bucket);
    }
    bucket.matrices.push(d.m);
  }

  let total = 0;
  for (const [key, bucket] of buckets) {
    const texName = bucket.tex ?? key;
    const mat = bloodTextureMaterial(bucket.variant, 'freight_massacre', texName);
    const mesh = new THREE.InstancedMesh(plane, mat, bucket.matrices.length);
    mesh.name = bucket.tex ? `freight-blood-hopper:${texName}` : `freight-blood:${texName}`;
    for (let i = 0; i < bucket.matrices.length; i++) {
      mesh.setMatrixAt(i, bucket.matrices[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    root.add(mesh);
    total += bucket.matrices.length;
  }

  root.userData['bloodCount'] = total;
  pb.dynamic(root);

  pb.on('freight:blood', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const vis = (payload as Partial<FreightBloodPayload>).visible;
    if (typeof vis === 'boolean') root.visible = vis;
  });
  pb.on('level:reset', () => {
    root.visible = false;
  });
  return pb.build();
}

/** Spotless clean warehouse architecture: steel roof trusses, perimeter columns, crisp yellow lane stripes, sealed loading bays. */
function freightShellDressing(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  // Placed at hall center [14, 0, 10] (hall inner walls: x = -15.75..+15.75, z = -11.75..+11.75, y = 0..7.2).

  // 1. Clean overhead steel roof trusses & perimeter wall H-columns with crisp hazard base guards.
  for (const x of [-12, -6, 0, 6, 12]) {
    pb.add(slab(0.28, 0.34, 23.4), m.cleanSlate, at(x, 7.0, 0));
    pb.add(slab(0.18, 0.14, 23.4), m.steelBrushed, at(x, 6.72, 0));
    for (const sign of [-1, 1]) {
      const z = sign * 11.58;
      pb.add(slab(0.34, 7.1, 0.32), m.cleanSlate, at(x, 3.55, z));
      pb.add(slab(0.4, 1.15, 0.38), m.hazardClean, at(x, 0.58, z));
    }
  }
  for (const z of [-6, 0, 6]) {
    pb.add(slab(31.2, 0.22, 0.2), m.steelBrushed, at(0, 7.02, z));
  }

  // 2. Clean painted floor safety lanes framing the Center Spine & Center Cross-Aisle.
  for (const sign of [-1, 1]) {
    pb.add(slab(22.4, 0.014, 0.14), m.hazardClean, at(-0.15, 0.007, sign * 2.15));
  }
  for (const lx of [-0.5, 3.5]) {
    pb.add(slab(0.14, 0.014, 21.0), m.hazardClean, at(lx, 0.007, 0));
  }
  // Clean hazard aprons in front of Exit Grille & North Reject Hopper (at [15.5, 0, 0] -> local [1.5, 0, -10]).
  pb.add(slab(1.5, 0.015, 3.1), m.hazardClean, at(-11.4, 0.008, 0));
  pb.add(slab(3.4, 0.015, 1.4), m.hazardClean, at(1.5, 0.008, -8.35));

  // 3. Two clean sealed heavy loading-bay shutters on the North & South walls.
  for (const [lx, lz, flip] of [
    [-8.5, -11.68, 1],
    [1.5, 11.68, -1],
  ] as const) {
    pb.add(slab(4.4, 3.8, 0.18), m.cleanSlate, at(lx, 1.9, lz));
    for (let i = 0; i < 8; i++) {
      pb.add(slab(3.9, 0.34, 0.08), i === 0 ? m.hazardClean : m.steelBrushed, at(lx, 0.26 + i * 0.44, lz + flip * 0.09));
    }
    pb.add(slab(4.6, 0.24, 0.28), m.hazardClean, at(lx, 3.88, lz + flip * 0.06));
    const sealedLed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.08), fixtureMaterial(0xff3020, 2.0));
    sealedLed.position.set(lx, 4.12, lz + flip * 0.14);
    pb.dynamic(sealedLed);
  }

  // The hall is a working plant on mains: engines thrum in its east corners (the loading side), silent once the mains
  // fail (`freight:power` on; the partial supply after Cutscene 2 runs only the fan).
  let mains = true;
  pb.on('freight:power', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    mains = (payload as Partial<FreightPowerPayload>).on === true;
  });
  pb.on('level:reset', () => {
    mains = true;
  });
  for (const z of [-8.4, 8.4]) {
    pb.soundLoop({ sound: 'freightEngineLoop', pos: [13.2, 1.4, z], gain: 0.62, maxDist: 24, reverb: 0.4, bus: 'ambience', active: () => mains });
  }
  return pb.build();
}

function freightPalletStack(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(slab(1.65, 0.12, 1.35), m.cleanSlate, at(0, 0.06, 0));
  pb.add(rounded(0.76, 0.72, 0.74, 0.03), rng.chance(0.5) ? m.cleanTeal : m.cleanWall, at(-0.38, 0.48, -0.1, 0, rng.range(-0.07, 0.07), 0));
  pb.add(rounded(0.68, 0.56, 0.68, 0.03), rng.chance(0.5) ? m.cleanWall : m.cleanSlate, at(0.4, 0.4, 0.16, 0, rng.range(-0.08, 0.08), 0));
  pb.add(post(0.24, 0.8, 12), m.steelBrushed, at(0.42, 0.12, -0.34));
  pb.add(slab(1.68, 0.05, 1.38), m.hazardClean, at(0, 0.14, 0));
  pb.solid(-0.84, 0, -0.7, 0.84, 0.94, 0.7, 'metal');
  return pb.build();
}

function freightCart(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(slab(2.0, 0.12, 1.02), m.steelDark, at(0, 0.24, 0));
  pb.add(slab(2.06, 0.07, 1.08), m.hazardClean, at(0, 0.2, 0));
  for (const sx of [-0.75, 0.75]) {
    for (const sz of [-0.38, 0.38]) {
      pb.add(post(0.11, 0.14, 10), m.rubber, at(sx, 0.04, sz, 0, 0, Math.PI / 2));
    }
  }
  for (const sz of [-0.42, 0.42]) pb.add(post(0.025, 0.76, 8), m.steelBrushed, at(0.95, 0.28, sz));
  pb.add(cylinderBetween(V(0.95, 1.02, -0.44), V(0.95, 1.02, 0.44), 0.026), m.steelBrushed);
  pb.add(rounded(0.84, 0.62, 0.76, 0.03), m.cleanTeal, at(-0.42, 0.61, 0));
  pb.add(rounded(0.68, 0.48, 0.72, 0.03), m.cleanWall, at(0.38, 0.54, 0.04));
  pb.solid(-1.04, 0, -0.54, 1.04, 1.04, 0.54, 'metal');
  return pb.build();
}

/**
 * A work light clamped to a rack's front upright (Cutscene 1, ep02-freight-storage design 11): placed on the rack's
 * face, its clamp on the shelf beam at `clampY` (default `headY` - 0.34), it holds its head `headY` m up, a hand's width proud, and throws a shadow-casting beam along `aimX/aimY/aimZ`
 * (piece-local, default straight out along +z and a little down). Its clamp, arm and cable are all the fixture there is.
 */
function freightRackLamp(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const headY = numParam(p, 'headY', 2.0);
  const clampY = numParam(p, 'clampY', headY - 0.34);
  const aim = V(numParam(p, 'aimX', 0), numParam(p, 'aimY', -0.25), numParam(p, 'aimZ', 1)).normalize();
  const yaw = Math.atan2(aim.x, aim.z);
  const pitch = Math.atan2(-aim.y, Math.hypot(aim.x, aim.z));
  // Clamp plate on the upright, a stub arm out to a yoke, the head in the yoke.
  pb.add(slab(0.14, 0.2, 0.03), m.steelDark, at(0, clampY, 0.015));
  for (const dy of [-0.07, 0.07]) pb.add(cylinderBetween(V(-0.05, clampY + dy, 0.03), V(-0.05, clampY + dy, -0.06), 0.009), m.steelBrushed);
  pb.add(cylinderBetween(V(0, clampY + 0.04, 0.03), V(0, headY - 0.12, 0.1), 0.018), m.steelDark);
  pb.add(slab(0.3, 0.025, 0.04), m.steelDark, at(0, headY - 0.13, 0.1));
  pb.add(rounded(0.3, 0.22, 0.13, 0.02), m.hazard, at(0, headY, 0.14, pitch, yaw, 0));
  const glow = fixtureMaterial(0xfff0d8, 3.6);
  const lens = V(0, 0, 0.068).applyEuler(new THREE.Euler(pitch, yaw, 0));
  pb.add(slab(0.25, 0.17, 0.012), glow, at(lens.x, headY + lens.y, 0.14 + lens.z, pitch, yaw, 0));
  pb.add(cylinderBetween(V(0.1, headY - 0.06, 0.1), V(0.12, 0.02, 0.06), 0.007), m.cable);
  pb.light([lens.x, headY + lens.y, 0.16 + lens.z], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], emissive: glow });
  return pb.build();
}

/** The hopper lamp's tie frame height (on the 4.8 m racks' ends), its chain (m), and how it swings. */
const HOPPER_LAMP = {
  frameY: 4.87,
  drop: 1.6,
  /** The racks' inner ends from the lamp, east and west (the rows end at x 13.3 and start at 17.7, about x 15.5). */
  frameHalfX: 2.22,
  /** Swing it keeps once knocked, for the rest of the dark (rad), and how fast a wider swing dies down to it (1/s). */
  swayFloor: 0.3,
  damping: 0.11,
} as const;

/**
 * A warm enamel work lamp hung in the middle of the four racks round the Reject Hopper (`pos: [15.5, 0, 4.9]`,
 * ep02-freight-storage design 11): a tie frame across the four racks' inner ends, the lamp on a `HOPPER_LAMP.drop` m chain
 * from its middle. It is the hall's one backup light, dark on mains (the set piece lights it with the blackout). `freight:hopper_lamp` knocks it (Cutscene 1's slam) and it swings
 * north and south about the frame as a real pendulum, never dying below `swayFloor`: each north swing sweeps its pool
 * over the hopper.
 */
function freightHopperLamp(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { frameY, frameHalfX } = HOPPER_LAMP;
  const name = strParam(p, 'lamp', 'north');
  // `mount: ceiling` hangs it from a ceiling plate at `ceilingY` instead, where there are no racks to tie (over the
  // Mezzanine stairs), on a chain `drop` m long.
  const ceiling = strParam(p, 'mount', 'frame') === 'ceiling';
  const drop = numParam(p, 'drop', HOPPER_LAMP.drop);
  const ceilingY = numParam(p, 'ceilingY', FREIGHT_FAN.ceilingY);
  if (ceiling) {
    pb.add(slab(0.26, 0.04, 0.26), m.steelDark, at(0, ceilingY - 0.02, 0));
    pb.add(slab(0.12, 0.06, 0.12), m.steelBrushed, at(0, ceilingY - 0.07, 0));
  }
  // The tie frame: a beam along each pair of rack ends (north row to south row), and one across between them. A beam
  // rests only on racks that stay up: over a rack the Stalker can knock down (`knockId`) it stops short and cantilevers to
  // the cross beam instead (`westFrom`/`westTo`, `eastFrom`/`eastTo`, piece-local z; default the whole 5.4 m).
  if (!ceiling) {
    for (const [sx, side] of [[-1, 'west'], [1, 'east']] as const) {
      const z0 = numParam(p, `${side}From`, -2.7);
      const z1 = numParam(p, `${side}To`, 2.7);
      pb.add(slab(0.1, 0.14, z1 - z0), m.steelDark, at(sx * frameHalfX, frameY, (z0 + z1) / 2));
    }
    pb.add(slab(frameHalfX * 2, 0.14, 0.1), m.steelDark, at(0, frameY, 0));
    pb.add(slab(0.16, 0.06, 0.16), m.steelBrushed, at(0, frameY - 0.1, 0));
  }

  const pivotY = ceiling ? ceilingY - 0.1 : frameY - 0.13;
  const pivot = new THREE.Group();
  pivot.name = 'freight-hopper-lamp-pivot';
  pivot.position.set(0, pivotY, 0);
  const part = (g: THREE.BufferGeometry, mat: THREE.Material, y: number, ry = 0): THREE.Mesh => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(0, y, 0);
    mesh.rotation.y = ry;
    // The lamp hangs round its own light: none of it may shadow that light.
    mesh.userData['noShadow'] = true;
    pivot.add(mesh);
    return mesh;
  };
  const links = Math.round((drop - 0.2) / 0.07);
  for (let i = 0; i < links; i++) part(new THREE.TorusGeometry(0.022, 0.005, 4, 8), m.steelBrushed, -0.035 - i * 0.07, i % 2 ? Math.PI / 2 : 0);
  // An enamel dome shade lit warm inside, a socket, and the bulb at the shade's rim.
  const shadeTop = -drop + 0.2;
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 10), m.paintDark, shadeTop + 0.02);
  part(new THREE.CylinderGeometry(0.06, 0.3, 0.2, 20, 1, true), m.paintDark, shadeTop - 0.1);
  const glow = fixtureMaterial(0xffc98a, 3.2);
  const lining = glow.clone();
  lining.side = THREE.BackSide;
  lining.emissiveIntensity = 0.9;
  part(new THREE.CylinderGeometry(0.058, 0.29, 0.19, 20, 1, true), lining, shadeTop - 0.1);
  part(new THREE.SphereGeometry(0.065, 12, 8), glow, -drop + 0.03);
  const bulbNode = new THREE.Group();
  bulbNode.position.set(0, -drop + 0.02, 0);
  pivot.add(bulbNode);
  pb.dynamic(pivot);
  const chain = pivot.children.slice(0, links);
  // Where a snapped lamp comes down (piece-local floor height), and the torn chain lying in a heap beside it.
  const floorY = numParam(p, 'floorY', 0);
  const heap = new THREE.Group();
  heap.name = 'freight-hopper-lamp-chain-heap';
  for (let i = 0; i < 9; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 4, 8), m.steelBrushed);
    link.position.set(-0.32 - (i % 3) * 0.05 + Math.sin(i * 2.3) * 0.03, floorY + 0.006 + Math.floor(i / 3) * 0.008, -0.12 + Math.floor(i / 3) * 0.05);
    link.rotation.set(Math.PI / 2, 0, i * 0.9);
    link.userData['noShadow'] = true;
    heap.add(link);
  }
  heap.visible = false;
  pb.dynamic(heap);
  pb.light([0, pivotY - drop + 0.02, 0], 'pendant', 0, undefined, { follow: bulbNode, followAim: true, emissive: glow });

  // A pendulum on the chain, theta'' = -(g / L) sin(theta) - c theta', damped only while it swings wider than the floor.
  const g = 9.81;
  const len = drop - 0.05;
  let theta = 0;
  let omega = 0;
  let live = false;
  /** Falling after its chain snapped (m/s down), and lying on the floor once it lands. */
  let falling = false;
  let fallV = 0;
  let fallen = false;
  // Its shade's rim on the floor: the pivot this far above `floorY` when it lands.
  const landPivotY = floorY + drop;
  // The level places the pivot by its own position (the piece's place baked in): where it hangs, kept from the first move.
  let home: THREE.Vector3 | null = null;
  const placed = (): THREE.Vector3 => (home ??= pivot.position.clone());
  const hang = (): void => {
    falling = false;
    fallen = false;
    fallV = 0;
    pivot.position.copy(placed());
    pivot.rotation.set(0, 0, 0);
    for (const l of chain) l.visible = true;
    heap.visible = false;
  };
  /** On its side on the floor, its mouth turned out and down so the bulb still lights a low pool round it. */
  const lie = (): void => {
    falling = false;
    fallen = true;
    live = false;
    const tip = 1.3;
    const shadeY = -drop + 0.1;
    pivot.rotation.set(0, 0, tip);
    pivot.position.copy(placed()).add(new THREE.Vector3(0.18 + shadeY * Math.sin(tip), floorY + 0.27 - shadeY * Math.cos(tip) - pivotY, 0));
    for (const l of chain) l.visible = false;
    heap.visible = true;
  };
  const amplitude = (): number => {
    const e = 0.5 * omega * omega + (g / len) * (1 - Math.cos(theta));
    return Math.acos(Math.max(-1, Math.min(1, 1 - (e * len) / g)));
  };
  pb.on('freight:hopper_lamp', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightHopperLampPayload>;
    if (rec.lamp !== undefined && rec.lamp !== name) return;
    if (rec.fallen) {
      lie();
      return;
    }
    if (rec.fall) {
      if (falling || fallen) return;
      placed();
      falling = true;
      fallV = 0;
      return;
    }
    if (rec.still || typeof rec.sway === 'number') hang();
    else if (falling || fallen) return;
    if (rec.still) {
      theta = 0;
      omega = 0;
      live = false;
    }
    if (typeof rec.sway === 'number') {
      theta = rec.sway;
      omega = 0;
      live = true;
    }
    if (typeof rec.kick === 'number') {
      omega += rec.kick;
      live = true;
    }
    pivot.rotation.x = theta;
  });
  // It answers the Stalker's weight (ep02-freight-sound-and-escape D3, D5): a landing or a hard stop nearby sets it
  // swinging away from the blow, and heavy steps close by nudge it in time with their fall. Lying fallen, it stays put.
  const tremor = new StalkerTremor();
  const lampAt = new THREE.Vector3();
  let lampAtKnown = false;
  let stepPhase = 0;
  let stepSide = 1;
  pb.on('freight:stalker_pose', (payload) => tremor.push(payload as PoseSample));
  const feelTremor = (hit: ReturnType<StalkerTremor['step']>, dt: number): void => {
    if (!hit && !tremor.active) return;
    if (!lampAtKnown) {
      lampAt.copy(placed());
      pivot.parent?.localToWorld(lampAt);
      lampAt.y -= drop * 0.5;
      lampAtKnown = true;
    }
    if (hit) {
      const f = impactFelt(hit.strength, Math.hypot(hit.x - lampAt.x, hit.y - lampAt.y, hit.z - lampAt.z));
      if (f > 0.02) {
        omega += (Math.sign(lampAt.z - hit.z) || 1) * 0.5 * f;
        live = true;
      }
    }
    const p = tremor.position;
    const shake = tremor.shakeAtDistance(Math.hypot(p.x - lampAt.x, (p.y - lampAt.y) * 0.5, p.z - lampAt.z));
    if (shake <= 0.02) return;
    // About one heavy footfall a second at a prowl, two at a run.
    stepPhase += dt * (0.9 + 1.1 * tremor.gait);
    if (stepPhase < 1) return;
    stepPhase -= 1;
    stepSide = -stepSide;
    omega += stepSide * 0.07 * shake;
    live = true;
  };
  pb.on('level:reset', () => {
    theta = 0;
    omega = 0;
    live = false;
    tremor.reset();
    stepPhase = 0;
    hang();
  });
  pb.tick((_t, dt) => {
    const hit = tremor.step(dt);
    if (falling) {
      const h = Math.min(dt, 0.1);
      fallV += g * h;
      const land = placed().y - pivotY + landPivotY;
      pivot.position.y = Math.max(land, pivot.position.y - fallV * h);
      if (pivot.position.y <= land) lie();
      return;
    }
    if (!fallen) feelTremor(hit, dt);
    if (!live) return;
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 120);
      const c = amplitude() > HOPPER_LAMP.swayFloor ? HOPPER_LAMP.damping : 0;
      omega += (-(g / len) * Math.sin(theta) - c * omega) * h;
      theta += omega * h;
      left -= h;
    }
    pivot.rotation.x = theta;
  });
  return pb.build();
}

function freightBollard(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  pb.add(slab(0.32, 0.05, 0.32), m.cleanSlate, at(0, 0.025, 0));
  pb.add(post(0.1, 0.92, 12), m.hazardClean, at(0, 0.04, 0));
  pb.add(post(0.105, 0.14, 12), m.paintDark, at(0, 0.72, 0));
  pb.solid(-0.14, 0, -0.14, 0.14, 0.96, 0.14, 'metal');
  return pb.build();
}

const DEG = Math.PI / 180;

/**
 * Upright collision boxes (min x, min z, max x, max z; piece space) that approximate a `hw × hd` (half sizes) rectangle
 * yawed by `yaw` radians about the piece origin. Colliders are axis-aligned, so a yawed box becomes a staircase of
 * slabs `step` m wide, each as deep as the rectangle is at the slab's middle.
 */
function yawedFootprint(hw: number, hd: number, yaw: number, step = 0.4): Array<[number, number, number, number]> {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  if (Math.abs(s) < 1e-6) return [[-hw * Math.abs(c), -hd * Math.abs(c), hw * Math.abs(c), hd * Math.abs(c)]];
  // Piece-local (lx, lz) of a world point (x, z) is (x c - z s, x s + z c); it is inside while |lx| <= hw and |lz| <= hd.
  const reachX = hw * Math.abs(c) + hd * Math.abs(s);
  const n = Math.max(1, Math.ceil((2 * reachX) / step));
  const out: Array<[number, number, number, number]> = [];
  const interval = (a: number, k: number, half: number): [number, number] => {
    // |a + k z| <= half
    if (Math.abs(k) < 1e-9) return Math.abs(a) <= half ? [-Infinity, Infinity] : [Infinity, -Infinity];
    const u = (-half - a) / k;
    const v = (half - a) / k;
    return u < v ? [u, v] : [v, u];
  };
  for (let i = 0; i < n; i++) {
    const x0 = -reachX + (2 * reachX * i) / n;
    const x1 = -reachX + (2 * reachX * (i + 1)) / n;
    const xm = (x0 + x1) / 2;
    const [aLo, aHi] = interval(xm * c, -s, hw);
    const [bLo, bHi] = interval(xm * s, c, hd);
    const zLo = Math.max(aLo, bLo);
    const zHi = Math.min(aHi, bHi);
    if (zHi - zLo > 0.05) out.push([x0, zLo, x1, zHi]);
  }
  return out;
}

/** Piece-space matrix of a part `(x, y, z, rx, ry, rz)` after a roll about the low edge (x = -w/2), then a yaw about the origin. */
function leaned(w: number, yaw: number, tilt: number): (x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => THREE.Matrix4 {
  const lean = new THREE.Matrix4()
    .makeTranslation(-w / 2, 0, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(tilt))
    .multiply(new THREE.Matrix4().makeTranslation(w / 2, 0, 0));
  const base = at(0, 0, 0, 0, yaw, 0).multiply(lean);
  return (x, y, z, rx = 0, ry = 0, rz = 0) => base.clone().multiply(at(x, y, z, rx, ry, rz));
}

/**
 * Clean TAG shipping container / freight crate barrier (Lane 1 box and the Lane 4-5 blocks), shoved and jammed by the
 * Stalker's passage (design D9). `yaw` (deg) turns it off the grid, `tilt` (deg) rolls it so its +x edge rides up on a
 * crate. Dented panels and scuffs mark where it was hit. The collision boxes follow the yawed footprint.
 */
function freightBlockerBox(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const w = numParam(p, 'width', 3.6);
  const h = numParam(p, 'height', 2.45);
  const d = numParam(p, 'depth', 3.5);
  const yaw = numParam(p, 'yaw', 0) * DEG;
  const tilt = numParam(p, 'tilt', 0) * DEG;
  const lift = w * Math.sin(tilt);
  const put = leaned(w, yaw, tilt);

  // Spotless corrugated TAG shipping container with corner posts & clean yellow bumper skirt.
  pb.add(rounded(w - 0.06, h - 0.12, d - 0.06, 0.04), m.cleanSlate, put(0, h / 2, 0));
  pb.add(slab(w, 0.14, d), m.hazardClean, put(0, 0.07, 0));
  pb.add(slab(w + 0.02, 0.12, d + 0.02), m.steelBrushed, put(0, h - 0.06, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pb.add(slab(0.18, h, 0.18), m.paintDark, put(sx * (w / 2 - 0.09), h / 2, sz * (d / 2 - 0.09)));
    }
  }
  const ribs = Math.max(2, Math.floor(w / 0.65));
  for (let i = 0; i < ribs; i++) {
    const x = -w / 2 + 0.32 + ((w - 0.64) * i) / Math.max(1, ribs - 1);
    pb.add(slab(0.08, h - 0.34, d + 0.02), m.cleanTeal, put(x, h / 2, 0));
  }

  // Dents and scuffs on the two end faces (the Stalker hit them as it shoved): a buckled patch, a crease and a gouge.
  for (const side of [-1, 1]) {
    const fx = side * ((w - 0.06) / 2 + 0.005);
    for (let i = 0; i < 2; i++) {
      const dz = rng.range(-d / 2 + 0.55, d / 2 - 0.55);
      const dy = rng.range(0.6, h - 0.7);
      pb.add(rounded(0.05, rng.range(0.38, 0.62), rng.range(0.5, 0.8), 0.015), m.steelDark, put(fx, dy, dz, 0, 0, side * rng.range(0.1, 0.22)));
      pb.add(slab(0.03, 0.035, rng.range(0.5, 0.9)), m.paintDark, put(fx + side * 0.012, dy + rng.range(-0.1, 0.1), dz, 0, 0, rng.range(-0.3, 0.3)));
    }
    pb.add(slab(0.012, 0.05, rng.range(1.0, 1.5)), m.paintDark, put(fx + side * 0.008, rng.range(0.35, 0.6), 0));
  }

  // The raised edge rides up on a crate that was shoved under it.
  if (lift > 0.02) {
    pb.add(rounded(0.8, lift + 0.04, Math.min(d - 0.4, 1.0), 0.02), m.cleanWall, at(0, 0, 0, 0, yaw, 0).multiply(at(w / 2 - 0.55, (lift + 0.04) / 2 - 0.01, 0)));
  }

  for (const [x0, z0, x1, z1] of yawedFootprint(w / 2, d / 2, yaw)) {
    pb.solid(x0, 0, z0, x1, h + Math.max(0, lift), z1, 'metal');
  }
  return pb.build();
}

/**
 * Cargo spilled where a blocker was shoved: crates, totes and a drum, some on their sides, none overlapping (design D9).
 * `count` items within `spread` m of the origin. Only the knee-high pieces get collision.
 */
function freightSpill(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const count = Math.max(1, Math.round(numParam(p, 'count', 5)));
  const spread = numParam(p, 'spread', 1.2);
  const mats = [m.cleanTeal, m.cleanWall, m.cleanSlate, m.hazardClean];
  const placed: Array<{ x: number; z: number; r: number }> = [];
  for (let i = 0; i < count; i++) {
    const kind = i % 4; // crate, tote, drum on its side, small crate
    const sx = kind === 2 ? 0.8 : kind === 1 ? 0.62 : rng.range(0.5, 0.78);
    const sy = kind === 2 ? 0.46 : kind === 1 ? 0.3 : rng.range(0.4, 0.62);
    const sz = kind === 2 ? 0.46 : kind === 1 ? 0.42 : rng.range(0.5, 0.78);
    const r = Math.hypot(sx, sz) / 2 + 0.05;
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 24; tries++) {
      x = rng.range(-spread, spread);
      z = rng.range(-spread * 0.8, spread * 0.8);
      if (placed.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r)) break;
    }
    placed.push({ x, z, r });
    const yaw = rng.range(0, Math.PI);
    if (kind === 2) {
      // A drum lying on its side (its axis along the piece's yawed x).
      const drum = at(x, 0.23, z, 0, yaw, Math.PI / 2);
      pb.add(post(0.23, 0.8, 14), m.steelBrushed, drum.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.4, 0)));
      pb.add(post(0.236, 0.07, 14), m.hazardClean, drum.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.1, 0)));
    } else {
      // Flat, leaning on its edge, or tipped over onto a side.
      const mode = rng.range(0, 1);
      const roll = mode < 0.45 ? 0 : mode < 0.8 ? rng.range(0.22, 0.4) : Math.PI / 2;
      const rise = roll === 0 ? sy / 2 : roll === Math.PI / 2 ? sx / 2 : sy / 2 + Math.sin(roll) * sx * 0.35;
      pb.add(rounded(sx, sy, sz, 0.03), mats[(i + Math.floor(rng.range(0, 3))) % mats.length]!, at(x, rise, z, 0, yaw, roll));
      if (roll === 0) pb.add(slab(sx + 0.02, 0.05, sz + 0.02), m.steelBrushed, at(x, sy - 0.025, z, 0, yaw, 0));
    }
    const reach = Math.hypot(sx, sz) / 2;
    const top = kind === 2 ? 0.48 : Math.max(sy, 0.3);
    if (top >= 0.3) pb.solid(x - reach * 0.8, 0, z - reach * 0.8, x + reach * 0.8, top, z + reach * 0.8, 'metal');
  }
  return pb.build();
}

let scrapeMat: THREE.MeshStandardMaterial | null = null;
/** Dark drag streaks with a pale metal edge, on a transparent ground (drawn once, shared by every scrape mark). */
function scrapeMaterial(): THREE.MeshStandardMaterial {
  if (scrapeMat) return scrapeMat;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let seed = 7;
    const rnd = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 9; i++) {
      const y = 14 + rnd() * 100;
      const t = 1.5 + rnd() * 5;
      const x0 = rnd() * 70;
      const x1 = canvas.width - rnd() * 90;
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(10,12,14,0)');
      g.addColorStop(0.12, `rgba(10,12,14,${0.55 + rnd() * 0.3})`);
      g.addColorStop(0.85, `rgba(10,12,14,${0.4 + rnd() * 0.3})`);
      g.addColorStop(1, 'rgba(10,12,14,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y + (rnd() - 0.5) * 6);
      ctx.stroke();
      ctx.strokeStyle = `rgba(190,198,204,${0.1 + rnd() * 0.12})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0 + 20, y - t * 0.7);
      ctx.lineTo(x1 - 20, y - t * 0.7);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(tex);
  scrapeMat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    roughness: 0.55,
    metalness: 0.2,
  });
  scrapeMat.name = 'freight-scrape';
  scrapeMat.userData['beforeFog'] = true;
  return scrapeMat;
}

/**
 * Floor scrape marks left by a shoved blocker: gouge bands along local +x for `len` m, a little scattered scuffing.
 * Turn it with the prop's `rot`. Decals only, no collision (design D9).
 */
function freightScrape(p: PieceParams, rng: Rng): PieceOutput {
  const pb = new PieceBuilder();
  const len = numParam(p, 'len', 3);
  const width = numParam(p, 'width', 1.4);
  const root = new THREE.Group();
  root.name = 'freight-scrape';
  const plane = new THREE.PlaneGeometry(1, 1);
  const mat = scrapeMaterial();
  const bands = Math.max(3, Math.round(len * 1.6));
  for (let i = 0; i < bands; i++) {
    const l = len * rng.range(0.45, 0.95);
    const wd = rng.range(0.16, 0.4);
    const mesh = new THREE.Mesh(plane, mat);
    mesh.rotation.set(-Math.PI / 2, 0, rng.range(-0.05, 0.05));
    mesh.scale.set(l, wd, 1);
    mesh.position.set(rng.range(0, len - l) + l / 2, 0.005 + i * 0.0004, rng.range(-width / 2, width / 2));
    root.add(mesh);
  }
  for (let i = 0; i < 4; i++) {
    const mesh = new THREE.Mesh(plane, mat);
    mesh.rotation.set(-Math.PI / 2, 0, rng.range(-0.5, 0.5));
    mesh.scale.set(rng.range(0.4, 0.9), rng.range(0.12, 0.28), 1);
    mesh.position.set(rng.range(0, len), 0.0055 + i * 0.0004, rng.range(-width * 0.7, width * 0.7));
    root.add(mesh);
  }
  pb.dynamic(root);
  return pb.build();
}

/**
 * Heavy clean rolling wire-mesh cargo cage blocking Lane 2's west mouth on arrival (`pos: [6.9, 0, 4.9]`), in front of the
 * player coming in from the entry hall: its crates hide Cutscene 1's work lamp down the lane (ep02-freight-storage design 11).
 * Shoved aside in Cutscene 1's blackout (`freight:lane_cage { smashed: true }`), opening the lane to the blood-soaked
 * path past the Reject Hopper to the Mezzanine.
 */
function freightLaneCage(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  // Rest pose: shoved off the grid (`yaw`, deg) with one side up on the rack's foot (`tilt`, deg); the smash adds to both.
  const restYaw = numParam(p, 'yaw', 0) * DEG;
  const restTilt = numParam(p, 'tilt', 0) * DEG;
  const root = new THREE.Group();
  root.name = 'freight-lane-cage';
  const cage = new THREE.Group();

  const w = 1.05;
  const h = 2.25;
  const d = 3.0;
  // Base trolley deck + casters.
  const deck = new THREE.Mesh(slab(w, 0.12, d), m.steelDark);
  deck.position.set(0, 0.18, 0);
  const skirt = new THREE.Mesh(slab(w + 0.04, 0.08, d + 0.04), m.hazardClean);
  skirt.position.set(0, 0.14, 0);
  cage.add(deck, skirt);
  for (const sx of [-0.38, 0.38]) {
    for (const sz of [-1.2, 0, 1.2]) {
      const wheel = new THREE.Mesh(post(0.09, 0.12, 10), m.rubber);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.09, sz);
      cage.add(wheel);
    }
  }
  // Vertical corner posts + steel wire-mesh crossbars + clean cargo crates stacked inside.
  for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) {
    for (const sz of [-d / 2 + 0.05, 0, d / 2 - 0.05]) {
      const col = new THREE.Mesh(slab(0.07, h - 0.22, 0.07), m.steelBrushed);
      col.position.set(sx, 0.22 + (h - 0.22) / 2, sz);
      cage.add(col);
    }
  }
  for (const ry of [0.72, 1.28, 1.82, h - 0.04]) {
    const barL = new THREE.Mesh(slab(0.05, 0.05, d), m.steelBrushed);
    barL.position.set(-w / 2 + 0.05, ry, 0);
    const barR = new THREE.Mesh(slab(0.05, 0.05, d), m.steelBrushed);
    barR.position.set(w / 2 - 0.05, ry, 0);
    cage.add(barL, barR);
  }
  for (const sz of [-0.85, 0.05, 0.92]) {
    const c1 = new THREE.Mesh(rounded(0.76, 0.74, 0.78, 0.03), sz === 0.05 ? m.cleanTeal : m.cleanWall);
    c1.position.set(0, 0.61, sz);
    const c2 = new THREE.Mesh(rounded(0.72, 0.62, 0.74, 0.03), m.cleanSlate);
    c2.position.set(0, 1.32, sz);
    cage.add(c1, c2);
  }
  root.add(cage);
  pb.dynamic(root);

  const blockers = yawedFootprint(0.58, 1.52, restYaw).map(([x0, z0, x1, z1]) =>
    pb.solid(x0, 0, z0, x1, h + Math.max(0, 0.58 * Math.sin(restTilt)), z1, 'metal'),
  );

  let smashed = false;
  let progress = 0;

  cage.rotation.order = 'YXZ';
  const sync = (): void => {
    const k = smoothstep(progress);
    // Shoved violently west-north out of Lane 2 & slightly askew against the NW rack end.
    cage.position.set(-k * 1.95, 0, -k * 0.55);
    cage.rotation.set(0, restYaw + k * 0.42, restTilt + k * 0.14);
    const open = smashed && progress >= 0.45;
    for (const b of blockers) b.setEnabled(!open);
  };

  pb.on('freight:lane_cage', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightLaneCagePayload>;
    if (typeof rec.smashed !== 'boolean') return;
    smashed = rec.smashed;
    if (rec.instant || !smashed) {
      progress = smashed ? 1 : 0;
      sync();
    }
  });
  pb.on('level:reset', () => {
    smashed = false;
    progress = 0;
    sync();
  });
  pb.tick((_t, dt) => {
    const goal = smashed ? 1 : 0;
    if (Math.abs(progress - goal) < 1e-4) return;
    progress = goal > progress ? Math.min(1, progress + dt / 0.55) : Math.max(0, progress - dt / 0.55);
    sync();
  });

  sync();
  return pb.build();
}

/**
 * Suspended heavy TAG cargo container hanging low across Lane 3 (center aisle under the fan, `pos: [14.2, 0, 11.1]`),
 * physically blocking straight center-aisle access to the Mezzanine on arrival.
 * When `01 RESTORE POWER / PARK HOIST` runs in Act 3, the overhead hoist winches it high (`+3.65 m`) and swings it east,
 * opening the wide center aisle for the Act 4 escape.
 */
function freightHoistContainer(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const root = new THREE.Group();
  root.name = 'freight-hoist-container';
  const load = new THREE.Group();

  const w = 1.45;
  const h = 2.45;
  const d = 6.1;
  const body = new THREE.Mesh(rounded(w, h, d, 0.05), m.cleanWall);
  body.position.set(0, 0.18 + h / 2, 0);
  const base = new THREE.Mesh(slab(w + 0.08, 0.14, d + 0.08), m.hazardClean);
  base.position.set(0, 0.18, 0);
  const top = new THREE.Mesh(slab(w + 0.06, 0.12, d + 0.06), m.steelBrushed);
  top.position.set(0, 0.18 + h, 0);
  load.add(body, base, top);
  for (const sz of [-2.4, -0.8, 0.8, 2.4]) {
    const rib = new THREE.Mesh(slab(w + 0.04, h - 0.12, 0.12), m.cleanSlate);
    rib.position.set(0, 0.18 + h / 2, sz);
    load.add(rib);
  }
  // Twin vertical hoist suspension chains up to the overhead gantry bridge.
  for (const sz of [-2.1, 2.1]) {
    for (const sx of [-0.55, 0.55]) {
      const chain = new THREE.Mesh(cylinderBetween(V(sx, 0.18 + h, sz), V(sx, 6.95, sz), 0.03), m.steelDark);
      load.add(chain);
    }
  }
  root.add(load);
  pb.dynamic(root);

  const blocker = pb.solid(-w / 2 - 0.08, 0, -d / 2 - 0.06, w / 2 + 0.08, 2.85, d / 2 + 0.06, 'metal');

  let lifted = false;
  let progress = 0;
  // The overhead shift (`freight:overhead_shift`, D1): the load swings a little on its slings about their top and sheds
  // dust off its roof. Cosmetic: the blocker stays where the load hangs.
  const dust = dustGroup('freight-hoist-load-dust', 96, 0x4c0a);
  pb.dynamic(dust.group);
  const SLING_TOP = 6.95;
  const SWAY_W = Math.sqrt(9.81 / 4.3);
  const SWAY_DAMP = 0.45;
  let swayX = 0;
  let swayXV = 0;
  let swayZ = 0;
  let swayZV = 0;
  let clock = 0;

  const sync = (): void => {
    const k = smoothstep(progress);
    const y = k * 3.55;
    // Turn about the slings' top, not the load's base: tip it, then slide it so that top stays put.
    const arm = Math.max(0.5, SLING_TOP - y);
    load.rotation.set(swayX, 0, swayZ);
    load.position.set(k * 2.4 + arm * Math.sin(swayZ), y + arm * (2 - Math.cos(swayX) - Math.cos(swayZ)), -arm * Math.sin(swayX));
    blocker.setEnabled(!(lifted && progress >= 0.55));
  };
  pb.on('freight:overhead_shift', (payload) => {
    const raw = (payload as Partial<FreightOverheadShiftPayload> | null)?.strength;
    const s = Math.max(0, Math.min(1, typeof raw === 'number' ? raw : 1));
    if (s <= 0) return;
    swayZV += 0.02 * s;
    swayXV -= 0.008 * s;
    const top = smoothstep(progress) * 3.55 + 0.18 + h + 0.08;
    const x = smoothstep(progress) * 2.4;
    dust.pool.emit(clock, { at: { x, y: top, z: 0 }, spread: { x: w * 0.42, y: 0.04, z: d * 0.46 }, count: Math.round(70 * s), vel: { x: 0.12, y: 0, z: 0 }, jitter: 0.3, ...MOTES, life: [3.2, 5.2] });
    dust.pool.emit(clock, { at: { x, y: top, z: 0 }, spread: { x: w * 0.4, y: 0.03, z: d * 0.4 }, count: Math.round(5 * s), jitter: 0.1, ...PUFF });
  });

  pb.on('freight:hoist', (payload) => {
    if (!payload || typeof payload !== 'object') return;
    const rec = payload as Partial<FreightHoistPayload>;
    if (!rec.pose) return;
    lifted = rec.pose !== 'arrival';
    if (rec.instant) {
      progress = lifted ? 1 : 0;
      sync();
    }
  });
  pb.on('level:reset', () => {
    lifted = false;
    progress = 0;
    swayX = swayXV = swayZ = swayZV = 0;
    dust.pool.clear();
    sync();
  });
  pb.tick((t, dt) => {
    clock = t;
    dust.pool.update(t);
    let moved = false;
    if (swayX !== 0 || swayXV !== 0 || swayZ !== 0 || swayZV !== 0) {
      const h = Math.min(dt, 0.1);
      swayXV += (-SWAY_W * SWAY_W * swayX - SWAY_DAMP * swayXV) * h;
      swayZV += (-SWAY_W * SWAY_W * swayZ - SWAY_DAMP * swayZV) * h;
      swayX += swayXV * h;
      swayZ += swayZV * h;
      if (Math.abs(swayX) + Math.abs(swayZ) < 2e-5 && Math.abs(swayXV) + Math.abs(swayZV) < 2e-5) swayX = swayXV = swayZ = swayZV = 0;
      moved = true;
    }
    const goal = lifted ? 1 : 0;
    if (Math.abs(progress - goal) >= 1e-4) {
      progress = goal > progress ? Math.min(1, progress + dt / 2.6) : Math.max(0, progress - dt / 2.6);
      moved = true;
    }
    if (moved) sync();
  });

  sync();
  return pb.build();
}

/** Small bright clean TAG steel canister pickable (`[E]`) and throwable via LMB to enrage & divert the Stalker. */
function freightCanister(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const id = strParam(p, 'id', 'freight_canister');
  const grp = new THREE.Group();
  grp.name = `prop:${id}`;
  grp.userData['propId'] = id;
  const body = new THREE.Mesh(post(0.11, 0.34, 14), m.steelBrushed);
  body.position.y = 0.01;
  const band = new THREE.Mesh(post(0.116, 0.09, 14), m.hazardClean);
  band.position.y = 0.14;
  const cap = new THREE.Mesh(post(0.06, 0.05, 10), m.paintDark);
  cap.position.y = 0.34;
  grp.add(body, band, cap);
  pb.dynamic(grp);
  pb.solid(-0.12, 0, -0.12, 0.12, 0.39, 0.12, 'metal');
  return pb.build();
}

const propDef = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });

export const FREIGHT_PROPS: readonly PieceDef[] = [
  propDef('freight_sign', freightSign),
  propDef('freight_rack', freightRack),
  propDef('freight_fan', freightFan),
  propDef('freight_dispatch', freightDispatch),
  propDef('freight_grille', freightGrille),
  propDef('freight_booth', freightMezzanine),
  propDef('freight_hopper', freightHopper),
  propDef('freight_chute_switch', freightChuteSwitch),
  propDef('freight_spool', freightSpool),
  propDef('freight_canister', freightCanister),
  propDef('freight_hoist', freightHoist),
  propDef('freight_tote', freightTote),
  propDef('freight_blood_massacre', freightBloodMassacre),
  propDef('freight_blocker_box', freightBlockerBox),
  propDef('freight_spill', freightSpill),
  propDef('freight_scrape', freightScrape),
  propDef('freight_lane_cage', freightLaneCage),
  propDef('freight_hoist_container', freightHoistContainer),
  propDef('freight_shell_dressing', freightShellDressing),
  propDef('freight_pallet_stack', freightPalletStack),
  propDef('freight_cart', freightCart),
  propDef('freight_rack_lamp', freightRackLamp),
  propDef('freight_hopper_lamp', freightHopperLamp),
  propDef('freight_bollard', freightBollard),
];
