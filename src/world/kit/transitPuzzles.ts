import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { flashingState } from '../../render/flashing.ts';
import { CanvasScreen, SCREEN_FONT } from '../../render/screens.ts';
import { at, rounded } from './geom.ts';
import { resolvePalette } from './palettes.ts';
import { slab } from './shapes.ts';
import {
  PieceBuilder,
  numParam,
  strParam,
  type LatchedPhysicsHandle,
  type PieceDef,
  type PieceOutput,
  type PieceParams,
} from './types.ts';

/**
 * Reusable interactive transit-wing puzzle kit pieces (openspec r11-terminal-puzzle-and-battery-swap):
 * - `wall_terminal`: compact recessed CRT circuit-routing terminal (`offline` / `ready` / `solved`); with a
 *   `switchboardId` it opens that command switchboard instead (terminal-switchboard spec, openspec
 *   ep02-keeper-and-track-escape D2)
 * - `battery_dock`: wall-mounted power-cell dock with animated release/auto-lock lever and Rapier-dropped dead cell
 * - `power_cell`: pickupable glowing industrial battery canister (shares geometry builder with dock + viewmodel)
 */

const flatCache = new Map<string, THREE.MeshStandardMaterial>();
function flatMat(key: string, color: number, roughness = 0.5, metalness = 0.3): THREE.MeshStandardMaterial {
  let mat = flatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mat.name = `puzzle-${key}`;
    mat.userData['flat'] = true;
    flatCache.set(key, mat);
  }
  return mat;
}

/**
 * Build a reusable chunky industrial power-cell canister mesh (centered at X=0, Z=0, resting at Y=0, height ~0.34 m).
 * Merges parts by material (5 draw calls total) and is shared by `power_cell` pickups, `battery_dock` (dead & live),
 * and the first-person held-prop viewmodel.
 */
export function buildPowerCellMesh(opts: { live: boolean; name?: string }): THREE.Group {
  const g = new THREE.Group();
  g.name = opts.name ?? (opts.live ? 'power_cell_live' : 'power_cell_dead');

  const bodyMat = flatMat(opts.live ? 'cell-body-live' : 'cell-body-dead', opts.live ? 0x26323a : 0x1e1c1c, opts.live ? 0.48 : 0.72, 0.35);
  const bumperMat = flatMat('cell-bumper', 0x151a1f, 0.65, 0.25);
  const handleMat = flatMat(opts.live ? 'cell-handle-live' : 'cell-handle-dead', opts.live ? 0xd99b26 : 0x4b4338, 0.45, 0.3);
  const terminalMat = flatMat('cell-copper', 0xb87638, 0.35, 0.8);
  const barMat = opts.live ? fixtureMaterial(0x3aff96, 2.6) : fixtureMaterial(0x521818, 0.18);
  barMat.name = opts.live ? 'cell-charge-bar-live' : 'cell-charge-bar-dead';

  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4): void => {
    const clean = geo.index ? geo.toNonIndexed() : geo;
    if (m) clean.applyMatrix4(m);
    if (clean !== geo) geo.dispose();
    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(clean);
  };

  // Lower & upper protective rubberized bumpers
  addPart(rounded(0.22, 0.045, 0.18, 0.012), bumperMat, at(0, 0.0225, 0));
  addPart(rounded(0.22, 0.045, 0.18, 0.012), bumperMat, at(0, 0.275, 0));
  // Main armored core casing
  addPart(rounded(0.2, 0.22, 0.16, 0.01), bodyMat, at(0, 0.15, 0));
  // Side cooling ribs
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      addPart(slab(0.014, 0.022, 0.12), bumperMat, at(sx * 0.104, 0.095 + i * 0.055, 0));
    }
  }
  // Copper contact lugs on top collar
  for (const sx of [-0.055, 0.055]) {
    addPart(new THREE.CylinderGeometry(0.014, 0.014, 0.028, 10), terminalMat, at(sx, 0.31, 0));
  }
  // Industrial carry bail handle across the top
  addPart(slab(0.14, 0.022, 0.024), handleMat, at(0, 0.335, 0));
  for (const sx of [-0.065, 0.065]) {
    addPart(slab(0.02, 0.05, 0.024), handleMat, at(sx, 0.31, 0));
  }
  // Front & back charge indicator bars (3 bright glowing emerald cells when live, dim charred red when dead)
  for (const sz of [-0.083, 0.083]) {
    addPart(slab(0.125, 0.15, 0.008), bumperMat, at(0, 0.15, sz * 0.96));
    for (let i = 0; i < 3; i++) {
      addPart(slab(0.095, 0.032, 0.01), barMat, at(0, 0.102 + i * 0.048, sz));
    }
  }

  for (const [mat, list] of buckets) {
    const merged = list.length === 1 ? list[0]! : mergeGeometries(list, false);
    if (list.length > 1) {
      for (const geo of list) geo.dispose();
    }
    if (merged) {
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${g.name}_${mat.name}`;
      g.add(mesh);
    }
  }
  return g;
}

// ----------------------------------------------------------------------------- wall_terminal

type WallTerminalState = 'offline' | 'ready' | 'solved';

function wallTerminal(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const id = strParam(p, 'id', 'wall_terminal');
  const defaultPuzzle = strParam(p, 'puzzleId', 'r11_phase1');
  const label = strParam(p, 'label', 'PHASE 01 PATCH');
  const switchboardId = strParam(p, 'switchboardId', '');
  let puzzleId = defaultPuzzle;
  let state: WallTerminalState = 'offline';

  const bodyMat = pal.doorPanel;
  const trimMat = pal.trim;
  const darkMat = flatMat('wterm-dark', 0x0d1317, 0.65, 0.25);

  // Wall-mounted steel cabinet (back at z=0, projects forward along -Z into the room; y=0..0.72).
  pb.add(rounded(0.62, 0.72, 0.22, 0.02), bodyMat, at(0, 0.36, -0.11));
  // CRT hood overhang and bezel frame
  pb.add(slab(0.58, 0.045, 0.09), trimMat, at(0, 0.68, -0.24));
  for (const sx of [-0.28, 0.28]) {
    pb.add(slab(0.04, 0.38, 0.06), trimMat, at(sx, 0.48, -0.23));
  }
  // Angled lower keypad ledge + keys
  pb.add(rounded(0.54, 0.06, 0.14, 0.012), trimMat, at(0, 0.15, -0.24, 0.26, 0, 0));
  pb.add(slab(0.42, 0.018, 0.08), darkMat, at(0, 0.185, -0.245, 0.26, 0, 0));
  // Side conduit stub into wall
  pb.add(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 10), pal.pipeAccent, at(0.24, -0.1, -0.05));

  // Status indicator lamp
  const ledMat = fixtureMaterial(0xd98424, 0.7);
  ledMat.name = 'wall-terminal-led';
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), ledMat);
  led.name = 'wall_terminal_led';
  led.position.set(0.22, 0.62, -0.225);
  pb.dynamic(led);

  // Recessed glowing CRT CanvasScreen
  const drawScreen = (ctx: CanvasRenderingContext2D, t: number, w: number, h: number): void => {
    ctx.fillStyle = state === 'offline' ? '#070b0d' : '#04120c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = state === 'solved' ? '#39ff9e' : state === 'ready' ? '#4cffaa' : '#6e4e1c';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = state === 'offline' ? '#9e7532' : '#7effbc';
    ctx.font = `700 18px ${SCREEN_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, w / 2, 42);

    if (state === 'offline') {
      ctx.fillStyle = '#c48329';
      ctx.font = `700 26px ${SCREEN_FONT}`;
      ctx.fillText('LOCKED', w / 2, 102);
      ctx.fillStyle = '#7a633d';
      ctx.font = `600 15px ${SCREEN_FONT}`;
      ctx.fillText('AWAITING DIAGNOSTIC', w / 2, 140);
    } else if (state === 'ready') {
      const blink = flashingState.reduced || Math.sin(t * 5) > -0.2;
      ctx.fillStyle = blink ? '#46ffaa' : '#1d6946';
      ctx.font = `800 26px ${SCREEN_FONT}`;
      ctx.fillText(switchboardId ? 'OVERRIDE READY' : 'PATCH READY', w / 2, 98);
      ctx.fillStyle = '#c9ffe4';
      ctx.font = `700 17px ${SCREEN_FONT}`;
      ctx.fillText(switchboardId ? '[E] OVERRIDE' : '[E] ROUTE CIRCUIT', w / 2, 142);
    } else {
      ctx.fillStyle = '#46ffaa';
      ctx.font = `800 28px ${SCREEN_FONT}`;
      ctx.fillText('ONLINE', w / 2, 102);
      ctx.fillStyle = '#9effd0';
      ctx.font = `600 15px ${SCREEN_FONT}`;
      ctx.fillText(switchboardId ? 'OVERRIDES ENGAGED' : 'PHASE RELAY ENGAGED', w / 2, 142);
    }
  };

  let screen: CanvasScreen | null = null;
  let screenMesh: THREE.Mesh;
  if (typeof document !== 'undefined') {
    screen = new CanvasScreen(256, 192, drawScreen, 1.8, 4);
    screen.material.name = 'wall-terminal-crt';
    screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), screen.material);
  } else {
    const fallback = fixtureMaterial(0x143828, 0.4);
    fallback.name = 'wall-terminal-crt-headless';
    screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), fallback);
  }
  screenMesh.name = 'wall_terminal_screen';
  screenMesh.position.set(0, 0.46, -0.224);
  screenMesh.rotation.y = Math.PI;
  pb.dynamic(screenMesh);

  let lastTime = 0;

  const applyLed = (t: number): void => {
    if (state === 'solved') {
      ledMat.color.setHex(0x38ff9a);
      ledMat.emissive.setHex(0x38ff9a);
      ledMat.emissiveIntensity = 2.4;
    } else if (state === 'ready') {
      const pulse = flashingState.reduced ? 0.7 : 0.5 + 0.5 * Math.sin(t * 5.5);
      ledMat.color.setHex(0x46ffaa);
      ledMat.emissive.setHex(0x46ffaa);
      ledMat.emissiveIntensity = 1.1 + 1.5 * pulse;
    } else {
      ledMat.color.setHex(0xd98424);
      ledMat.emissive.setHex(0xd98424);
      ledMat.emissiveIntensity = 0.65;
    }
  };

  const setState = (next: WallTerminalState): void => {
    state = next;
    applyLed(lastTime);
    screen?.update(lastTime + 1);
    screenMesh.userData['terminalState'] = state;
  };
  setState('offline');

  pb.on('terminal:enable', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (rec && typeof rec['id'] === 'string' && rec['id'] !== id) return;
    if (rec && typeof rec['puzzleId'] === 'string') puzzleId = rec['puzzleId'];
    if (state !== 'solved') setState('ready');
  });

  pb.on('terminal:solved', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (rec && typeof rec['id'] === 'string' && rec['id'] !== id) return;
    setState('solved');
  });

  pb.on('terminal:set', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!rec) return;
    if (typeof rec['id'] === 'string' && rec['id'] !== id) return;
    const s = rec['state'];
    if (s === 'offline' || s === 'ready' || s === 'solved') setState(s);
  });

  // A switchboard terminal mirrors its board: scripts and restores set it with `switchboard:state`, and completing the
  // board turns it online.
  pb.on('switchboard:state', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!rec || rec['id'] !== id) return;
    const s = rec['state'];
    if (s === 'offline' || s === 'ready' || s === 'solved') setState(s);
  });

  pb.on('switchboard:completed', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (rec && rec['id'] === id) setState('solved');
  });

  pb.on('level:reset', () => {
    puzzleId = defaultPuzzle;
    setState('offline');
  });

  pb.tick((t) => {
    lastTime = t;
    applyLed(t);
    screen?.update(t);
  });

  pb.solid(-0.32, 0, -0.28, 0.32, 0.74, 0.02, 'metal');
  pb.interact({
    id: `terminal:${id}`,
    prompt: switchboardId ? 'Use override terminal' : 'Use relay terminal',
    box: { min: [-0.42, -0.05, -0.5], max: [0.42, 0.8, 0.05] },
    enabled: () => state === 'ready',
    use: (emit) => {
      if (state !== 'ready') return;
      if (switchboardId) emit('switchboard:open', { id, switchboardId });
      else emit('terminal:open', { id, puzzleId });
    },
  });

  return pb.build();
}

// ----------------------------------------------------------------------------- battery_dock

export type BatteryDockState = 'locked_dead' | 'empty_open' | 'locked_live';

const LEVER_OPEN_RAD = (78 * Math.PI) / 180;
const LEVER_OPEN_SPEED = 4.2; // rad/s (~0.32 s)
const LEVER_LOCK_SPEED = 5.6; // rad/s (~0.24 s crisp auto-lock)

function batteryDock(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const id = strParam(p, 'id', 'battery_dock');
  const bayY = numParam(p, 'bayY', 0.22);

  const housingMat = pal.doorPanel;
  const trimMat = pal.trim;
  const innerMat = flatMat('dock-inner', 0x0c1115, 0.78, 0.35);
  const busbarMat = flatMat('dock-busbar', 0xc27a34, 0.32, 0.85);
  const leverBarMat = flatMat('dock-lever-bar', 0x6f7b84, 0.38, 0.72);
  const gripMat = flatMat('dock-lever-grip', 0xd99b26, 0.55, 0.15);

  // Outer industrial wall chassis around the recessed battery bay (width 0.58, height 0.80, depth 0.26).
  // Back plate
  pb.add(slab(0.58, 0.8, 0.04), housingMat, at(0, 0.4, -0.02));
  // Left & right thick side cheeks framing the bay
  for (const sx of [-0.22, 0.22]) {
    pb.add(rounded(0.14, 0.8, 0.24, 0.015), housingMat, at(sx, 0.4, -0.14));
  }
  // Top header & bottom sill shelf
  pb.add(rounded(0.58, 0.18, 0.25, 0.015), housingMat, at(0, 0.71, -0.14));
  pb.add(rounded(0.58, 0.18, 0.25, 0.015), housingMat, at(0, 0.09, -0.14));
  // Hazard stripe strip across the upper faceplate
  pb.add(slab(0.46, 0.035, 0.015), m.hazard, at(0, 0.65, -0.268));
  // Recessed bay dark inner wall & copper power busbars
  pb.add(slab(0.3, 0.44, 0.02), innerMat, at(0, bayY + 0.18, -0.045));
  for (const sx of [-0.075, 0.075]) {
    pb.add(slab(0.032, 0.28, 0.025), busbarMat, at(sx, bayY + 0.18, -0.06));
  }
  // Upper & lower flange trim ribs
  pb.add(slab(0.6, 0.03, 0.27), trimMat, at(0, 0.8, -0.145));
  pb.add(slab(0.6, 0.03, 0.27), trimMat, at(0, 0.015, -0.145));

  // Status LED beacon (blinking red when faulted/empty, solid green when live)
  const ledMat = fixtureMaterial(0xff2c24, 1.8);
  ledMat.name = 'battery-dock-led';
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), ledMat);
  led.name = 'battery_dock_led';
  led.position.set(0.19, 0.73, -0.275);
  pb.dynamic(led);

  // Mechanical locking lever pivoted on the right side cheek (+X), crossing in front of the bay (-Z)
  const leverPivot = new THREE.Group();
  leverPivot.name = 'battery_dock_lever';
  leverPivot.position.set(0.24, bayY + 0.2, -0.265);
  const hingeCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 12), trimMat);
  hingeCyl.rotation.x = Math.PI / 2;
  leverPivot.add(hingeCyl);
  // Retaining steel crossbar extending left (-X) across the battery bay face
  const bar = new THREE.Mesh(rounded(0.46, 0.042, 0.026, 0.008), leverBarMat);
  bar.position.set(-0.23, 0, -0.015);
  leverPivot.add(bar);
  // Chunky amber rubberized pull handle at the far left tip
  const handle = new THREE.Mesh(rounded(0.11, 0.072, 0.052, 0.014), gripMat);
  handle.position.set(-0.44, 0, -0.032);
  leverPivot.add(handle);
  pb.dynamic(leverPivot);

  // Seated live cell (hidden until inserted)
  const liveCell = buildPowerCellMesh({ live: true, name: 'dock_live_cell' });
  liveCell.position.set(0, bayY + 0.01, -0.155);
  liveCell.visible = false;
  pb.dynamic(liveCell);

  // Latched dead cell (starts seated in bay; releases dynamically on lever pull!)
  // Pivot is centered on the dead cell so Rapier rigid-body rotation tumbles naturally around its center of mass.
  const deadCell = new THREE.Group();
  deadCell.name = 'dock_dead_cell';
  deadCell.position.set(0, bayY + 0.18, -0.165);
  deadCell.rotation.order = 'YXZ';
  const deadMesh = buildPowerCellMesh({ live: false, name: 'dock_dead_cell_mesh' });
  deadMesh.position.set(0, -0.17, 0);
  deadCell.add(deadMesh);

  let physics: LatchedPhysicsHandle | null = null;
  let physicsOwned = false;
  pb.latchedProp({
    id: `${id}_dead_cell`,
    object: deadCell,
    mass: 4.5,
    localColliders: [{ min: [-0.11, -0.17, -0.09], max: [0.11, 0.17, 0.09] }],
    sound: 'metal',
    bind: (handle) => {
      physics = handle;
    },
  });

  // State machine
  let state: BatteryDockState = 'locked_dead';
  let enabled = false;
  let playerHasCell = false;
  let leverAngle = 0;
  let leverTarget = 0;
  let pendingLockSfx = false;
  let dropBallistic = false;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let vrx = 0;
  let vrz = 0;
  let dropSoundPlayed = false;

  const defaultPos = new THREE.Vector3(0, bayY + 0.18, -0.165);
  const defaultQuat = new THREE.Quaternion();
  const basePos = (): THREE.Vector3 => physics?.basePos ?? defaultPos;
  const baseQuat = (): THREE.Quaternion => physics?.baseQuat ?? defaultQuat;
  const baseYaw = (): number => physics?.baseYaw ?? 0;
  const floorY = (): number => physics?.floorY ?? 0;

  const syncMetadata = (): void => {
    leverPivot.userData['dockState'] = state;
    leverPivot.userData['dockEnabled'] = enabled;
    leverPivot.userData['leverAngle'] = leverAngle;
  };

  const resetDeadCellToBay = (): void => {
    deadCell.position.copy(basePos());
    deadCell.rotation.order = 'YXZ';
    deadCell.rotation.set(0, baseYaw(), 0);
    deadCell.visible = true;
    dropBallistic = false;
    physicsOwned = false;
  };

  const settleDeadCellOnFloor = (): void => {
    const bp = basePos();
    const out = new THREE.Vector3(0.08, 0, -0.55).applyQuaternion(baseQuat());
    deadCell.position.set(bp.x + out.x, floorY() + 0.09, bp.z + out.z);
    deadCell.rotation.order = 'YXZ';
    deadCell.rotation.set(Math.PI / 2, baseYaw() + 0.42, 0.18);
    deadCell.visible = true;
    dropBallistic = false;
    physicsOwned = false;
  };

  const applyLed = (t: number): void => {
    if (state === 'locked_live') {
      ledMat.color.setHex(0x38ff8c);
      ledMat.emissive.setHex(0x38ff8c);
      ledMat.emissiveIntensity = 2.6;
    } else {
      const blink = flashingState.reduced ? 0.8 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 7));
      ledMat.color.setHex(0xff2c24);
      ledMat.emissive.setHex(0xff2c24);
      ledMat.emissiveIntensity = 0.7 + 1.8 * blink;
    }
  };

  const setState = (next: BatteryDockState, instant: boolean): void => {
    state = next;
    pendingLockSfx = false;
    if (next === 'locked_dead') {
      liveCell.visible = false;
      leverTarget = 0;
      if (instant) leverAngle = 0;
      leverPivot.rotation.z = -leverAngle;
      resetDeadCellToBay();
      physics?.latchAtObject();
    } else if (next === 'empty_open') {
      liveCell.visible = false;
      leverTarget = LEVER_OPEN_RAD;
      if (instant) {
        leverAngle = LEVER_OPEN_RAD;
        leverPivot.rotation.z = -leverAngle;
        settleDeadCellOnFloor();
        physics?.placeAtObject();
      } else {
        // Play lever release SFX + drop dead cell dynamically via Rapier (or ballistic fallback).
        pb.soundAt('batteryLeverPull', [0, bayY + 0.2, -0.28], { gain: 1.8 });
        dropSoundPlayed = false;
        const ok = physics?.release([0.4, -0.35, -3.4], [-4.5, 1.3, 2.1]) ?? false;
        if (ok) {
          physicsOwned = true;
          dropBallistic = false;
          // Play heavy battery drop impact slightly after release as it hits the deck.
          pb.soundAt('batteryDrop', [0, 0.12, -0.55], { gain: 1.65 });
          dropSoundPlayed = true;
        } else {
          physicsOwned = false;
          dropBallistic = true;
          const vel = new THREE.Vector3(0.18, -0.2, -1.15).applyQuaternion(baseQuat());
          vx = vel.x;
          vy = vel.y;
          vz = vel.z;
          vrx = 4.6;
          vrz = 2.1;
        }
      }
    } else {
      // locked_live
      liveCell.visible = true;
      leverTarget = 0;
      if (instant) {
        leverAngle = 0;
        leverPivot.rotation.z = 0;
        settleDeadCellOnFloor();
        physics?.placeAtObject();
      } else {
        pb.soundAt('batteryInsert', [0, bayY + 0.18, -0.22], { gain: 1.8 });
        pendingLockSfx = true;
      }
    }
    applyLed(0);
    syncMetadata();
  };

  setState('locked_dead', true);

  pb.on('dock:enable', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (rec && typeof rec['id'] === 'string' && rec['id'] !== id) return;
    enabled = true;
    syncMetadata();
  });

  pb.on('dock:set', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!rec) return;
    if (typeof rec['id'] === 'string' && rec['id'] !== id) return;
    const s = rec['state'];
    if (s === 'locked_dead' || s === 'empty_open' || s === 'locked_live') {
      if (s === 'locked_live') enabled = true;
      setState(s, rec['instant'] === true);
    }
  });

  pb.on('cell:held', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!rec) return;
    playerHasCell = rec['held'] === true;
  });

  pb.on('level:reset', () => {
    enabled = false;
    playerHasCell = false;
    setState('locked_dead', true);
  });

  pb.tick((t, dt) => {
    applyLed(t);
    const step = Math.min(dt, 0.05);
    // Smooth lever animation (swings up on pull, snaps automatically down on live-cell insertion).
    if (Math.abs(leverAngle - leverTarget) > 1e-4) {
      const speed = leverTarget > leverAngle ? LEVER_OPEN_SPEED : LEVER_LOCK_SPEED;
      const dir = Math.sign(leverTarget - leverAngle);
      leverAngle += dir * speed * step;
      if ((dir > 0 && leverAngle >= leverTarget) || (dir < 0 && leverAngle <= leverTarget)) {
        leverAngle = leverTarget;
        if (pendingLockSfx && leverTarget === 0) {
          pendingLockSfx = false;
          pb.soundAt('batteryLeverLock', [0, bayY + 0.2, -0.28], { gain: 1.9 });
        }
      }
      // Rotate about local Z (negative rotates left-extending lever arm upward!)
      leverPivot.rotation.z = leverAngle === 0 ? 0 : -leverAngle;
      syncMetadata();
    } else if (pendingLockSfx && leverTarget === 0) {
      pendingLockSfx = false;
      pb.soundAt('batteryLeverLock', [0, bayY + 0.2, -0.28], { gain: 1.9 });
    }

    // Deterministic ballistic fallback when ?physics=off
    if (dropBallistic && !physicsOwned) {
      vy -= 9.8 * step;
      deadCell.position.x += vx * step;
      deadCell.position.y += vy * step;
      deadCell.position.z += vz * step;
      deadCell.rotation.x += vrx * step;
      deadCell.rotation.z += vrz * step;
      const restY = floorY() + 0.09;
      if (deadCell.position.y <= restY) {
        deadCell.position.y = restY;
        if (!dropSoundPlayed) {
          dropSoundPlayed = true;
          pb.soundAt('batteryDrop', [0, 0.12, -0.55], { gain: 1.65 });
        }
        if (Math.abs(vy) > 0.7) {
          vy = -vy * 0.28;
          vx *= 0.45;
          vz *= 0.45;
          vrx *= 0.35;
          vrz *= 0.35;
        } else {
          deadCell.rotation.x = Math.PI / 2;
          dropBallistic = false;
        }
      }
    }
  });

  pb.solid(-0.3, 0, -0.28, 0.3, 0.82, 0.02, 'metal');
  pb.interact({
    id: `dock:${id}`,
    prompt: () => {
      if (state === 'locked_dead') return 'Pull release lever';
      if (state === 'empty_open') return playerHasCell ? 'Insert power cell' : 'Needs fresh power cell';
      return 'Power cell locked';
    },
    box: { min: [-0.4, -0.05, -0.52], max: [0.4, 0.85, 0.05] },
    enabled: () => enabled && state !== 'locked_live',
    use: (emit) => {
      if (!enabled) return;
      if (state === 'locked_dead') {
        // Order-independent: pulling the lever ALWAYS works first, even if Jay already picked up the spare cell.
        setState('empty_open', false);
        emit('dock:opened', { id });
      } else if (state === 'empty_open' && playerHasCell) {
        playerHasCell = false;
        setState('locked_live', false);
        emit('cell:held', { held: false });
        emit('dock:powered', { id });
      }
    },
  });

  return pb.build();
}

// ----------------------------------------------------------------------------- power_cell

function powerCellProp(p: PieceParams, _rng: Rng, _m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const id = strParam(p, 'id', 'power_cell');

  const root = buildPowerCellMesh({ live: true, name: `power_cell_${id}` });
  pb.dynamic(root);

  let enabled = false;
  let collected = false;

  const sync = (): void => {
    root.visible = !collected;
    root.userData['cellEnabled'] = enabled;
    root.userData['cellCollected'] = collected;
  };
  sync();

  pb.on('cell:enable', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (rec && typeof rec['id'] === 'string' && rec['id'] !== id) return;
    enabled = true;
    sync();
  });

  pb.on('cell:set', (payload) => {
    const rec = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
    if (!rec) return;
    if (typeof rec['id'] === 'string' && rec['id'] !== id) return;
    if (typeof rec['collected'] === 'boolean') collected = rec['collected'];
    if (typeof rec['enabled'] === 'boolean') enabled = rec['enabled'];
    sync();
  });

  pb.on('level:reset', () => {
    enabled = false;
    collected = false;
    sync();
  });

  pb.interact({
    id: `cell:${id}`,
    prompt: 'Pick up power cell',
    box: { min: [-0.26, -0.05, -0.26], max: [0.26, 0.44, 0.26] },
    enabled: () => enabled && !collected,
    use: (emit) => {
      if (!enabled || collected) return;
      collected = true;
      sync();
      pb.soundAt('batteryPickup', [0, 0.18, 0], { gain: 1.8 });
      emit('cell:picked', { id });
      emit('cell:held', { held: true });
    },
  });

  return pb.build();
}

function propDef(id: string, generate: (p: PieceParams, rng: Rng, m: Materials) => PieceOutput): PieceDef {
  return { id, family: 'prop', footprint: [1, 1], generate };
}

export const TRANSIT_PUZZLE_PROPS: PieceDef[] = [
  propDef('wall_terminal', wallTerminal),
  propDef('battery_dock', batteryDock),
  propDef('power_cell', powerCellProp),
];
