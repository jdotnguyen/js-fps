import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getSignalLock } from '../../game/signalLock.ts';
import { numParam, PieceBuilder, type PieceDef, type SurfaceMaterial, type Vec3 } from './types.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { bridgeLampPositions, buildPressureTube } from './skybridgeTube.ts';
import { buildBridgeOcean } from './skybridgeOcean.ts';
import { dressPressureSeal } from './relayAftermath.ts';
import { RELAY_STATION_PROPS } from './relayStation.ts';

/**
 * Episode 3 Ocean Glass Skybridge & Surface Relay kit pieces (openspec ep03-skybridge-and-relay D1):
 * - `skybridge_tube`: arched 270-degree ocean-glass skybridge spanning B01_skybridge (24 m unless `length`; Episode 03
 *   uses 20 m, its south cell being the front office, height `4.4m`).
 * - `relay_booth_partition`: 4 m laminated observation-glass divider separating H01_relay_gallery and H02_hale_booth, with
 *   depth gauges on its booth face and the local interlock switch and lamp on its gallery face.
 * - `relay_signal_console`: Surface Relay oscilloscope console gated by Hale's booth flood interlock.
 * - `relay_buoy_rig`: exterior abyssal distress buoy launch cradle & ascending blinking beacon outside H01's north glass.
 */

export const SKYBRIDGE_LENGTH = 24.0;
export const SKYBRIDGE_HALF_W = 1.9;
export const SKYBRIDGE_HEIGHT = 4.4;

export interface SkybridgeColliderSpec {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly surface: SurfaceMaterial;
  readonly tag: string;
}

export interface SkybridgeWaypoint {
  readonly id: string;
  readonly pos: Vec3;
}

/**
 * Pure walkable deck & side glass-curb collision boxes for `skybridge_tube` (piece space, z in [-length/2, length/2]).
 * Episode 03's bridge is 20 m since the front office took its first cell (ep03-rootworks-to-relay D5).
 */
export function skybridgeTubeCollision(length = SKYBRIDGE_LENGTH): SkybridgeColliderSpec[] {
  const halfL = length / 2;
  return [
    // Continuous floor deck across the span
    { min: [-2.0, -0.25, -halfL], max: [2.0, 0, halfL], surface: 'grate', tag: 'skybridge:floor' },
    // West and East glazed hull walls (leaving 3.2 m clear walkable interior width)
    { min: [-2.1, 0, -halfL], max: [-1.62, SKYBRIDGE_HEIGHT, halfL], surface: 'metal', tag: 'skybridge:wall_w' },
    { min: [1.62, 0, -halfL], max: [2.1, SKYBRIDGE_HEIGHT, halfL], surface: 'metal', tag: 'skybridge:wall_e' },
    // Mid-bridge structural schematic console plinth tucked flush on the East curb
    { min: [1.1, 0, -0.51], max: [1.62, 1.38, 0.51], surface: 'metal', tag: 'skybridge:map_pedestal' },
  ];
}

/** Walkable navigation spine down the centre of `skybridge_tube` (piece space). */
export function skybridgeTubeWaypoints(length = SKYBRIDGE_LENGTH): SkybridgeWaypoint[] {
  const end = length / 2 - 1.2;
  const mid = end / 2;
  return [
    { id: 'bridge_south', pos: [0, 0, end] },
    { id: 'bridge_s_mid', pos: [0, 0, mid] },
    { id: 'bridge_center', pos: [-0.25, 0, 0] },
    { id: 'bridge_n_mid', pos: [0, 0, -mid] },
    { id: 'bridge_north', pos: [0, 0, -end] },
  ];
}

function makeCanvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const fb = new THREE.DataTexture(new Uint8Array([10, 28, 34, 255]), 1, 1);
  fb.needsUpdate = true;
  return fb;
}

const relayLock = getSignalLock('relay_tokyo_hold');

function makeRelayConsoleTexture(status: 'locked' | 'ready' | 'flushed'): THREE.Texture {
  return makeCanvasTex(512, 256, (ctx) => {
    const border = status === 'locked' ? '#ff985d' : status === 'ready' ? '#ffcd72' : '#a1ffc5';
    const green = '#7dff85';
    const glow = ctx.createRadialGradient(256, 156, 20, 256, 156, 258);
    glow.addColorStop(0, '#123e26');
    glow.addColorStop(1, '#06110d');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#bbfbd4';
    ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('SURFACE DISTRESS RELAY // DECK 9', 22, 31);
    ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = green;
    ctx.fillText(`TOKYO CARRIER HOLD: ${status === 'flushed' ? 'SEVERED' : 'ACTIVE (1.9s)'}`, 22, 60);
    ctx.fillStyle = border;
    const { packets } = relayLock;
    const delivery = status === 'flushed' ? `${packets} OF ${packets} TRANSMITTED` : `${packets} HELD`;
    ctx.fillText(`DISTRESS PACKETS: ${delivery}`, 22, 83);

    ctx.fillStyle = '#327d4c';
    for (let i = 0; i <= 24; i++) ctx.fillRect(16 + i * 20, 97, 1, 121);
    for (let i = 0; i <= 6; i++) ctx.fillRect(16, 97 + i * 20, 481, 1);
    ctx.strokeStyle = green;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 16; x <= 496; x++) {
      const t = (x - 16) / 480;
      const amp = status === 'locked' ? 28 : status === 'ready' ? 41 : 32;
      const cycle = t * Math.PI * 2;
      const noise = 0.22 * Math.sin(cycle * 52) + 0.1 * Math.sin(cycle * 106);
      const peak = Math.sin(cycle * 7) * (0.4 + 0.7 * Math.pow(Math.cos(cycle * 14), 6));
      const y = 157 + amp * (status === 'flushed' ? Math.sin(cycle * 4) : peak + noise);
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.shadowColor = '#36fa52';
    ctx.shadowBlur = 9;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#03130929';
    for (let y = 98; y <= 217; y += 3) ctx.fillRect(16, y, 481, 1);
    ctx.fillStyle = border;
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    const footer =
      status === 'locked'
        ? 'LOCAL LOCKOUT: DIRECTOR HALE BOOTH (H02)'
        : status === 'ready'
          ? 'FLOOD INTERLOCK TRIPPED · READY TO TUNE'
          : 'BUOY DEPLOYED · SURFACE CHANNEL OPEN';
    ctx.fillText(footer, 22, 244);
  });
}

function makeSkybridgeMapScreenTexture(): THREE.Texture {
  return makeCanvasTex(512, 256, (ctx) => {
    ctx.fillStyle = '#041921';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#98e5f6';
    ctx.font = 'bold 25px monospace';
    ctx.fillText('09   /   SKYBRIDGE', 20, 39);
    ctx.font = '18px monospace';
    ctx.fillText('38.4 MPa EXT', 353, 38);
    ctx.fillRect(20, 55, 472, 2);
    // Facing east, the relay is to the left. Match the view through the tube.
    ctx.fillRect(66, 110, 380, 5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px monospace';
    for (const [x, id, label] of [[66, 'H01', 'RELAY'], [256, 'B01', 'YOU ARE HERE'], [446, 'E03', 'SIGNALS']] as const) {
      ctx.fillStyle = x === 256 ? '#ffbc58' : '#98e5f6';
      ctx.fillRect(x - 10, 102, 20, 20);
      ctx.fillText(id, x, 91);
      ctx.fillText(label, x, 157);
    }
    ctx.fillStyle = '#123d49';
    ctx.fillRect(0, 184, 512, 72);
    ctx.fillStyle = '#beeff8';
    ctx.fillText('INSPECT DECK SCHEMATIC', 256, 230);
    ctx.fillStyle = 'rgba(0, 9, 12, 0.24)';
    for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 512, 1);
  });
}

function routePlate(north: boolean): THREE.Mesh {
  const map = makeCanvasTex(384, 256, ctx => {
    ctx.fillStyle = '#0b1d26';
    ctx.fillRect(0, 0, 384, 256);
    ctx.fillStyle = '#e3f1e8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 128px monospace';
    ctx.fillText(north ? 'H01' : 'E03', 192, 123);
    ctx.fillStyle = north ? '#ffc161' : '#86d4e1';
    ctx.fillRect(0, 154, 384, 102);
    ctx.fillStyle = '#10202a';
    ctx.font = 'bold 55px monospace';
    ctx.fillText(north ? 'RELAY' : 'SIGNALS', 192, 224);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.558, 0.372), new THREE.MeshBasicMaterial({ map }));
}

const skybridgeTubePiece: PieceDef = {
  id: 'skybridge_tube',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'skybridge_tube_root';
    const length = numParam(p, 'length', SKYBRIDGE_LENGTH);
    if (length < 12 || length % 4 !== 0) throw new Error(`skybridge_tube: length is a whole number of 4 m cells from 12 m, not ${length}`);
    const lampAt = length / 2 - 4;
    // The duct has its own travelling sound. Leave a gap for the pass.
    let passing = false;
    b.on('signals:duct_at', p => { passing = !!(p as { at: unknown }).at; });
    b.on('level:reset', () => { passing = false; });
    for (const side of [-1, 1]) {
      b.soundLoop({ sound: 'glassCurrent', pos: [side * 2, 2.5, side * length * 0.23],
        gain: 0.46, rate: side > 0 ? 1.12 : 0.93, maxDist: 8, active: () => !passing });
    }

    const sea = buildBridgeOcean();
    g.add(buildPressureTube(length), sea.root);
    b.tick(t => sea.update(t));

    // Mid-bridge hull telemetry pedestal on the East curb (paired with `ep03_skybridge_map` document screen)
    const mapScreenMat = new THREE.MeshBasicMaterial({ map: makeSkybridgeMapScreenTexture() });
    const mapScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.44), mapScreenMat);
    mapScreen.name = 'skybridge:schematic';
    mapScreen.position.set(1.1, 1.12, 0);
    mapScreen.rotation.y = -Math.PI / 2;
    g.add(mapScreen);
    for (const end of [-1, 1]) {
      const plate = routePlate(end < 0);
      plate.position.set(-1.395 * end, 2.285, end * (length / 2 - 0.4));
      plate.rotation.y = end < 0 ? 0 : Math.PI;
      g.add(plate);
    }

    // Keep the crew readable on Low and when the adjacent rooms own the shadow pool.
    for (const z of bridgeLampPositions(length)) {
      b.light([0, 3.48, z], 'ceiling', 0, undefined, {
        aim: [0, -1, Math.sign(z) * 0.38], cone: 65, fill: { share: 0.55, ahead: 0.52 }, embedded: true,
      });
    }

    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);

    // Real exterior-ocean zones on East & West glass flanks (-Z points outward into open ocean so fish swim outside the glass!)
    for (const side of [
      { x: 2.35, yaw: -Math.PI / 2 },
      { x: -2.35, yaw: Math.PI / 2 },
    ]) {
      for (const z of [-lampAt, 0, lampAt]) {
        const zone = new THREE.Object3D();
        zone.name = 'ocean-zone';
        zone.userData['oceanZone'] = { width: 7.5, depth: 12, flicker: false };
        zone.position.set(side.x, 2.2, z);
        zone.rotation.y = side.yaw;
        b.dynamic(zone);
      }
    }

    for (const c of skybridgeTubeCollision(length)) {
      b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
    }
    for (const wp of skybridgeTubeWaypoints(length)) {
      b.nav(wp.pos[0], wp.pos[1], wp.pos[2]);
    }

    return b.build();
  },
};

/** Where the partition's local interlock (switch and lamp) sits on its gallery face, piece space (ep03-relay-finale-polish D3). */
export const PARTITION_INTERLOCK_Z = -1.8;

const relayBoothPartitionPiece: PieceDef = {
  id: 'relay_booth_partition',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'relay_booth_partition_root';
    // Loop occlusion is authored. Keep the source behind the partition and off until the struggle ends.
    let flooded = false;
    b.on('relay:state', p => {
      const { state } = p as { state: string };
      flooded = state === 'relay_ready' || state === 'buoy_launched';
    });
    b.on('level:reset', () => { flooded = false; });
    b.soundLoop({ sound: 'waterLap', pos: [0.85, 1.05, 0], gain: 0.31, rate: 0.72, cutoff: 620,
      maxDist: 7, reverb: 0.08, active: () => flooded });

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x222d34, roughness: 0.56, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3e505c, roughness: 0.44, metalness: 0.78 });
    const boltMat = new THREE.MeshStandardMaterial({ color: 0x6b7a82, roughness: 0.38, metalness: 0.88 });
    const markMat = new THREE.MeshStandardMaterial({ color: 0xd8dcd2, roughness: 0.6, emissive: 0x303830, emissiveIntensity: 0.4 });
    // Laminated pressure glass: two thin leaves with a faint green edge between them, each nearly clear, so Hale's face
    // and the waterline read through it from the gallery.
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x9ccad6,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.052,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xff6b52, emissive: 0xff3b24, emissiveIntensity: 2.4, roughness: 0.25 });

    const rail = new THREE.MeshStandardMaterial({ color: 0xa07438, roughness: 0.43, metalness: 0.62 });
    const spanZ = 4.0;
    const height = 3.5;
    const sillH = 0.80;
    // Lower knee wall with its bolted cap, and the upper transom header
    b.add(new THREE.BoxGeometry(0.24, sillH, spanZ), steelMat, new THREE.Matrix4().makeTranslation(0, sillH / 2, 0));
    b.add(new THREE.BoxGeometry(0.4, 0.08, spanZ), trimMat, new THREE.Matrix4().makeTranslation(0, sillH + 0.04, 0));
    b.add(new THREE.BoxGeometry(0.28, 1.25, spanZ), steelMat, new THREE.Matrix4().makeTranslation(0, height - 0.625, 0));
    b.add(new THREE.BoxGeometry(0.4, 0.1, spanZ), trimMat, new THREE.Matrix4().makeTranslation(0, height - 1.25 - 0.05, 0));
    for (let z = -1.75; z < 2; z += 0.5) {
      for (const x of [-0.16, 0.16]) b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), boltMat, new THREE.Matrix4().makeTranslation(x, sillH + 0.095, z));
    }

    // Scuffed handrail on the dry side, with two returns around the interlock.
    for (const [start, stop] of [[-1.63, 1.83]] as const) {
      b.add(new THREE.CylinderGeometry(0.027, 0.027, stop - start, 12), rail, at(-0.172, 0.61, (start + stop) / 2, Math.PI / 2));
      for (const z of [start, (start + stop) / 2, stop]) {
        b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.085, 8), rail, at(-0.145, 0.61, z, 0, 0, Math.PI / 2));
      }
    }
    for (const z of [0]) {
      b.add(rounded(0.041, 0.364, 0.86, 0.019, 1), trimMat, at(-0.126, 0.367, z));
      for (let i = 0; i < 7; i++) b.add(new THREE.BoxGeometry(0.038, 0.021, 0.73), steelMat, at(-0.144, 0.244 + i * 0.04, z, 0, 0, 0.38));
    }

    // Two pressure mullions framing a single observation bay, each with a depth gauge on its booth face
    for (const mz of [-1.88, 1.88]) {
      b.add(new THREE.BoxGeometry(0.26, height, 0.22), trimMat, new THREE.Matrix4().makeTranslation(0, height / 2, mz));
      for (let i = 0; i <= 4; i++) {
        const y = sillH + 0.1 + i * 0.25;
        const long = i % 4 === 0;
        b.add(new THREE.BoxGeometry(0.012, long ? 0.03 : 0.018, long ? 0.2 : 0.11), markMat, new THREE.Matrix4().makeTranslation(0.136, y, mz + (long ? 0 : -0.045)));
      }
    }

    const paneH = height - 1.25 - sillH;
    for (const x of [0.085]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(spanZ - 0.2, paneH), glassMat);
      pane.position.set(x, sillH + paneH / 2, 0);
      pane.rotation.set(0, Math.PI / 2, -0.058, 'ZXY');
      pane.renderOrder = 3;
      g.add(pane);
    }

    // Sloping pressure gasket, bolted kick panels and a boxed return beside the door.
    const gasket = new THREE.MeshStandardMaterial({ color: 0x10171c, roughness: 0.81 });
    for (const y of [sillH + 0.1, height - 1.36]) {
      b.add(new THREE.BoxGeometry(0.25, 0.06, 3.96), gasket, at(0.04, y, 0));
      b.add(new THREE.BoxGeometry(0.044, 0.028, 3.96), rail, at(-0.155, y - 0.045, 0));
    }
    for (const z of [-1.88, 1.88]) {
      b.add(new THREE.BoxGeometry(0.36, 1.32, 0.12), gasket, at(0.085, 1.52, z, 0, 0, -0.058));
      for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 6), boltMat, at(-0.136, 0.98 + 0.283 * i, z, 0, 0, Math.PI / 2));
    }
    for (let i = 0; i < 4; i++) {
      const z = i - 1.5;
      b.add(rounded(0.06, 0.67, 0.95, 0.025), trimMat, at(-0.124, 0.39, z));
      b.add(new THREE.BoxGeometry(0.03, 0.042, 0.94), rail, at(-0.165, 0.67, z));
    }
    const downlight = new THREE.MeshStandardMaterial({ color: 0xffdeb1, emissive: 0xffba6b, emissiveIntensity: 1.6 });
    b.add(rounded(0.48, 0.112, 1.08, 0.044), steelMat, at(-0.04, 2.29, 0.22));
    b.add(rounded(0.32, 0.024, 0.94, 0.008), downlight, at(-0.04, 2.224, 0.22));
    b.light([-0.02, 2.18, 0.22], 'wall', 0, undefined, { aim: [0.14, -1, 0.5], cone: 68, embedded: true, emissive: downlight });
    // Local interlock on the gallery face: a switch box with its release lever and the lamp above it.
    b.add(new THREE.BoxGeometry(0.12, 0.42, 0.3), steelMat, new THREE.Matrix4().makeTranslation(-0.19, 1.3, PARTITION_INTERLOCK_Z));
    b.add(new THREE.BoxGeometry(0.02, 0.5, 0.36), trimMat, new THREE.Matrix4().makeTranslation(-0.13, 1.3, PARTITION_INTERLOCK_Z));
    const cageAt = new THREE.Matrix4().compose(new THREE.Vector3(-0.27, 1.62, PARTITION_INTERLOCK_Z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), new THREE.Vector3(1, 1, 1));
    b.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8, 1, true), boltMat, cageAt);
    const lever = new THREE.Group();
    lever.position.set(-0.26, 1.42, PARTITION_INTERLOCK_Z);
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.03), boltMat);
    stick.position.set(0, -0.1, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.14), new THREE.MeshStandardMaterial({ color: 0xa3241b, roughness: 0.5 }));
    grip.position.set(0, -0.2, 0);
    lever.add(stick, grip);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 14), lampMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(-0.27, 1.62, PARTITION_INTERLOCK_Z);
    lamp.userData['noShadow'] = true;
    g.add(lever, lamp);

    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);

    dressPressureSeal(b);
    // Full solid barrier sealing H02_hale_booth off from H01_relay_gallery
    b.solid(-0.18, 0, -2, 0.18, height, 2, 'metal');

    let ready = false;
    let released = false;
    let leverAngle = 0;
    const setStatus = (status: string, instant: boolean): void => {
      ready = status === 'ready';
      released = ready || status === 'flushed';
      lampMat.color.setHex(ready ? 0x5cf5c8 : released ? 0x72baff : 0xff6b52);
      lampMat.emissive.setHex(ready ? 0x2ad9a6 : released ? 0x3988cb : 0xff3b24);
      if (instant) {
        leverAngle = released ? -1.2 : 0;
        lever.rotation.z = leverAngle;
      }
    };
    // The green switch and the scope operate the same latch and retain the same dial settings.
    b.interact({
      id: 'relay_wall_switch',
      prompt: 'Operate Surface Relay Signal Lock',
      box: { min: [-0.54, 1.04, PARTITION_INTERLOCK_Z - 0.21], max: [-0.12, 1.79, PARTITION_INTERLOCK_Z + 0.21] },
      enabled: () => ready,
      use: (emit) => emit('signal:open', { id: 'relay_signal_console', lockId: relayLock.id }),
    });
    b.on('relay:console_state', (payload) => setStatus((payload as { status: string }).status, false));
    b.on('level:reset', () => setStatus('locked', true));
    b.tick((_t, dt) => {
      // The lever drops as the interlock releases.
      const target = released ? -1.2 : 0;
      if (leverAngle === target) return;
      leverAngle = target < leverAngle ? Math.max(target, leverAngle - dt * 4) : Math.min(target, leverAngle + dt * 4);
      lever.rotation.z = leverAngle;
    });

    return b.build();
  },
};

const relaySignalConsolePiece: PieceDef = {
  id: 'relay_signal_console',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'relay_signal_console_root';
    b.soundLoop({ sound: 'freightBoothHum', pos: [0, 0.72, 0], gain: 0.18, rate: 1.16,
      maxDist: 6, cutoff: 2100, reverb: 0.11 });

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x202b32, roughness: 0.54, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x455866, roughness: 0.42, metalness: 0.74 });
    let status: 'locked' | 'ready' | 'flushed' = 'locked';
    let screenTex = makeRelayConsoleTexture(status);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.76), chassisMat);
    base.position.set(0, 0.525, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const panel = new THREE.MeshStandardMaterial({ color: 0x737562, metalness: 0.49, roughness: 0.51 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x131718, roughness: 0.71 });
    const keys = new THREE.MeshStandardMaterial({ color: 0xa56831, emissive: 0xffa338, emissiveIntensity: 0.97 });
    const front = at(0, 1.396, 0.173, -0.18);
    const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, twist = 0): void => {
      b.add(geo, mat, front.clone().multiply(at(x, y, z, 0, 0, twist)));
    };
    part(rounded(1.54, 0.736, 0.44, 0.036), panel, 0, 0, -0.22);
    part(rounded(1.012, 0.58, 0.083, 0.041), chassisMat, -0.195, 0.046, 0.021);
    part(rounded(0.964, 0.532, 0.027, 0.013), rubber, -0.195, 0.046, 0.059);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.924, 0.487), screenMat);
    screen.applyMatrix4(front.clone().multiply(at(-0.195, 0.046, 0.075)));
    g.add(base, screen);

    const meterFace = new THREE.MeshBasicMaterial({ map: makeCanvasTex(192, 144, ctx => {
      ctx.fillStyle = '#e7ae6c';
      ctx.fillRect(0, 0, 192, 144);
      ctx.translate(96, 125);
      ctx.fillStyle = '#30231e';
      for (let i = -12; i <= 12; i++) {
        ctx.save();
        ctx.rotate(i * 0.071);
        ctx.fillStyle = i > 7 ? '#b42c16' : '#30231e';
        ctx.fillRect(-1.5, -109, 3, i % 3 ? 8 : 16);
        ctx.restore();
      }
      ctx.font = 'bold 20px monospace';
      ctx.fillText('dB', -12, -61);
    }) });
    for (const [x, y, angle] of [[0.42, 0.234, -0.38], [0.622, 0.234, 0.12], [0.42, 0.023, 0.43]] as const) {
      part(rounded(0.189, 0.184, 0.079, 0.011, 1), rubber, x, y, 0.019);
      part(new THREE.PlaneGeometry(0.154, 0.115), meterFace, x, y + 0.012, 0.06);
      part(new THREE.BoxGeometry(0.003, 0.067, 0.002), rubber, x - Math.sin(angle) * 0.034, y - 0.002, 0.062, angle);
      part(new THREE.BoxGeometry(0.046, 0.014, 0.01), trimMat, x, y - 0.066, 0.057);
    }
    const knob = (x: number, y: number, r: number): void => {
      part(new THREE.CylinderGeometry(r + 0.009, r + 0.009, 0.018, 20).rotateX(Math.PI / 2), trimMat, x, y, 0.008);
      part(new THREE.CylinderGeometry(r, r, 0.06, 12).rotateX(Math.PI / 2), rubber, x, y, 0.04);
      const angle = Math.sin(x * 37) * 1.5;
      part(new THREE.BoxGeometry(0.005, r * 0.65, 0.003), panel, x - Math.sin(angle) * r * 0.57, y + Math.cos(angle) * r * 0.57, 0.071, angle);
    };
    knob(0.619, 0.019, 0.059);
    for (let i = 0; i < 4; i++) knob(0.374 + i * 0.099, -0.151, 0.033);
    for (let i = 0; i < 6; i++) knob(0.08 + i * 0.116, -0.285, 0.026);
    for (let i = 0; i < 9; i++) {
      const x = -0.636 + 0.073 * i;
      part(new THREE.BoxGeometry(0.063, 0.058, 0.036), rubber, x, -0.298, 0.016);
      part(new THREE.BoxGeometry(0.047, 0.036, 0.028), i % 4 ? keys : trimMat, x, -0.298, 0.036);
    }
    for (const x of [-0.733, 0.733]) {
      for (let i = 0; i < 5; i++) part(new THREE.CylinderGeometry(0.011, 0.011, 0.015, 6).rotateX(Math.PI / 2), trimMat, x, -0.29 + i * 0.15, 0.004);
      for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(0.36, 0.019, 0.018), trimMat, at(x * 0.67, 0.47 + i * 0.044, 0.384));
    }

    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);
    b.solid(-0.82, 0, -0.4, 0.82, 1.72, 0.4, 'metal');

    const setStatus = (next: 'locked' | 'ready' | 'flushed'): void => {
      if (status === next) return;
      status = next;
      const tex = makeRelayConsoleTexture(status);
      screenMat.map = tex;
      screenMat.needsUpdate = true;
      screenTex.dispose();
      screenTex = tex;
    };

    b.interact({
      id: 'relay_signal_console',
      prompt: () =>
        status === 'locked'
          ? 'Surface Relay Locked (Booth H02 Override Active)'
          : status === 'ready'
            ? 'Operate Surface Relay Signal Lock'
            : `Surface Relay (${relayLock.packets}/${relayLock.packets} Sent)`,
      box: { min: [-0.95, 0.4, -0.6], max: [0.95, 1.9, 0.75] },
      enabled: () => status === 'ready',
      use: (emit) => emit('signal:open', { id: 'relay_signal_console', lockId: relayLock.id }),
    });

    b.on('relay:console_state', (payload) => {
      const p = payload as { status?: 'locked' | 'ready' | 'flushed' } | undefined;
      if (p?.status === 'locked' || p?.status === 'ready' || p?.status === 'flushed') {
        setStatus(p.status);
      }
    });
    b.on('level:reset', () => setStatus('locked'));

    return b.build();
  },
};

/** Seconds the buoy takes to climb out of sight above the relay (`relay_buoy_rig`). */
export const BUOY_ASCENT_S = 14;

const relayBuoyRigPiece: PieceDef = {
  id: 'relay_buoy_rig',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const root = new THREE.Group();
    root.name = 'relay_buoy_rig_root';

    const cradleMat = new THREE.MeshStandardMaterial({ color: 0x26343c, roughness: 0.62, metalness: 0.68 });
    const clampMat = new THREE.MeshStandardMaterial({ color: 0x9a8a3a, roughness: 0.55, metalness: 0.6 });
    const buoyBodyMat = new THREE.MeshStandardMaterial({ color: 0xd8641c, roughness: 0.42, metalness: 0.35, emissive: 0xd54c10, emissiveIntensity: 0.39 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.5, metalness: 0.2, emissive: 0x718696, emissiveIntensity: 0.44 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffd2a8,
      emissive: 0xff4c24,
      emissiveIntensity: 3.2,
      roughness: 0.2,
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xcfe8ff, emissiveIntensity: 2.6, roughness: 0.3 });

    // The launch well runs vertically past the window. Keep the quadrant
    // facing the console free of upright members along the buoy's flight path.
    const blue = new THREE.MeshStandardMaterial({
      color: 0x2f5169, roughness: 0.58, metalness: 0.56, emissive: 0x143a55, emissiveIntensity: 0.8,
    });
    const edge = new THREE.MeshBasicMaterial({ color: 0x50b8ed });
    const radius = 1.69;
    for (const y of [-3.1, 0.4, 5.38, 8.9, 12.4]) {
      b.add(new THREE.TorusGeometry(radius, 0.109, 8, 40), blue, at(0, y, 0, Math.PI / 2));
      b.add(new THREE.TorusGeometry(radius, 0.034, 6, 40), cradleMat, at(0, y - 0.14, 0, Math.PI / 2));
      b.add(new THREE.TorusGeometry(radius - 0.065, 0.015, 5, 40), edge, at(0, y + 0.083, 0, Math.PI / 2));
    }
    for (let i = 0; i < 10; i++) {
      if (i === 0 || i === 1 || i === 2) continue;
      const a = i * Math.PI / 5;
      const x = Math.sin(a) * radius;
      const z = Math.cos(a) * radius;
      b.add(new THREE.BoxGeometry(0.143, 18, 0.141), blue, at(x, 4.6, z, 0, a));
      b.add(new THREE.BoxGeometry(0.069, 18, 0.178), cradleMat, at(x, 4.6, z, 0, a));
      for (const y of [0.46, 5.4, 8.9]) {
        b.add(new THREE.BoxGeometry(0.25, 0.385, 0.26), blue, at(x, y, z, 0, a));
        b.add(new THREE.BoxGeometry(0.26, 0.048, 0.28), clampMat, at(x, y, z, 0, a));
      }
      if (i > 6) continue;
      b.add(cylinderBetween(new THREE.Vector3(x, 0.4, z),
        new THREE.Vector3(Math.sin(a + Math.PI / 5) * radius, 5.38, Math.cos(a + Math.PI / 5) * radius), 0.056), blue);
    }
    for (let i = 0; i < 25; i++) {
      b.add(new THREE.BoxGeometry(0.48, 0.036, 0.063), blue, at(-1.41, i * 0.33, -0.81, 0, Math.PI / 3));
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.06, 2.06, 16, 36, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vLocal;
        void main() { vLocal = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
      `,
      fragmentShader: `
        varying vec3 vLocal;
        void main() {
          float x = vLocal.x + .103 * vLocal.y;
          float streak = .6 + .14 * sin(x * 5.) + .085 * sin(x * 13.) + .032 * sin(x * 33.);
          float top = smoothstep(-6., 3.5, vLocal.y) * (1. - smoothstep(4., 8., vLocal.y));
          gl_FragColor = vec4(vec3(.006,.18,.41), top * streak);
        }
      `,
    }));
    shaft.position.y = 3.5;
    shaft.userData.noShadow = true;
    shaft.renderOrder = 1;
    root.add(shaft);
    // Cradle: a squat base ring on a plinth, with three clamp arms holding the buoy until it releases.
    // The plinth, cradle and lamp mast never move: merged with the room, so only the buoy and clamps cost draw calls.
    b.add(new THREE.CylinderGeometry(1.15, 1.3, 0.4, 16), cradleMat, new THREE.Matrix4().makeTranslation(0, 0.2, 0));
    b.add(new THREE.CylinderGeometry(0.7, 0.85, 1.1, 14), cradleMat, new THREE.Matrix4().makeTranslation(0, 0.95, 0));
    const clamps: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) {
      const pivot = new THREE.Group();
      const a = (i / 3) * Math.PI * 2;
      pivot.position.set(Math.sin(a) * 0.62, 1.5, Math.cos(a) * 0.62);
      pivot.rotation.y = a;
      const arm = new THREE.BoxGeometry(0.12, 1.1, 0.1).translate(0, 0.5, -0.12);
      const jaw = new THREE.BoxGeometry(0.16, 0.14, 0.24).translate(0, 1.02, -0.2);
      pivot.add(new THREE.Mesh(mergeGeometries([arm, jaw], false)!, clampMat));
      arm.dispose();
      jaw.dispose();
      root.add(pivot);
      clamps.push(pivot);
    }

    const buoy = new THREE.Group();
    buoy.name = 'relay_distress_buoy';
    buoy.position.set(0, 1.9, 0);
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.7, 16), buoyBodyMat);
    for (const y of [-0.45, 0.35]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(y < 0 ? 0.414 : 0.391, y < 0 ? 0.418 : 0.395, 0.1, 16), bandMat);
      band.position.y = y;
      buoy.add(band);
    }
    const hoops = [-0.57, 0.51, 0.82].map(y =>
      new THREE.TorusGeometry(0.394 - y * 0.035, 0.026, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0));
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      hoops.push(new THREE.TorusGeometry(0.17, 0.018, 5, 8, Math.PI / 2)
        .scale(1, 2, 1).translate(0.2, 0.83, 0).rotateY(a));
    }
    buoy.add(new THREE.Mesh(mergeGeometries(hoops, false)!, blue));
    for (const part of hoops) part.dispose();
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.36, 0.55, 16), buoyBodyMat);
    nose.position.set(0, 1.12, 0);
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), beaconMat);
    strobe.position.set(0, 1.5, 0);
    strobe.userData['noShadow'] = true;
    buoy.add(hull, nose, strobe);
    root.add(buoy);

    // Service lamp on a short mast beside the cradle, its head turned onto the buoy.
    b.add(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 8), cradleMat, new THREE.Matrix4().makeTranslation(1.4, 1.3, 0.6));
    const headAt = new THREE.Matrix4().compose(new THREE.Vector3(1.35, 2.6, 0.55), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, -0.9, 0)), new THREE.Vector3(1, 1, 1));
    b.add(new THREE.BoxGeometry(0.34, 0.22, 0.2), cradleMat, headAt);
    const lensAt = new THREE.Matrix4().compose(new THREE.Vector3(1.26, 2.58, 0.47), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, -0.9 + Math.PI, 0)), new THREE.Vector3(1, 1, 1));
    b.add(new THREE.PlaneGeometry(0.26, 0.15), lampMat, lensAt);
    b.light([1.2, 2.55, 0.45], 'wall', 0, undefined, { aim: [-0.8, -0.35, -0.45], emissive: lampMat, cone: 40, embedded: true });

    root.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(root);

    let launched = false;
    let launchAge = 0;
    const openClamps = (k: number): void => {
      for (const c of clamps) c.rotation.x = -0.9 * k;
    };

    b.on('relay:buoy_launch', (payload) => {
      const p = payload as { instant?: boolean } | undefined;
      launched = true;
      launchAge = p?.instant ? BUOY_ASCENT_S : 0;
      if (p?.instant) {
        buoy.position.y = 32.0;
        openClamps(1);
      }
    });
    const resetLaunch = (): void => {
      launched = false;
      launchAge = 0;
      buoy.position.set(0, 1.9, 0);
      openClamps(0);
      beaconMat.emissiveIntensity = 1.2;
    };
    b.on('level:reset', resetLaunch);
    b.on('relay:clear', resetLaunch);

    b.tick((t, dt) => {
      if (launched) {
        launchAge += dt;
        // The clamps swing back first; the buoy lifts once they clear, slowly, then climbs away into the dark.
        openClamps(Math.min(1, launchAge / 0.8));
        const lift = Math.max(0, launchAge - 0.9);
        const progress = Math.min(1, lift / (BUOY_ASCENT_S - 0.9));
        buoy.position.y = 1.9 + progress * progress * 34.0 + Math.min(lift, 1) * 0.3;
        buoy.position.x = Math.sin(launchAge * 1.4) * 0.45 * progress;
        const pulse = Math.sin(t * 9.5) > 0.15 ? 4.8 : 0.45;
        beaconMat.emissiveIntensity = pulse;
      } else {
        beaconMat.emissiveIntensity = 0.6 + 0.4 * Math.sin(t * 2.2);
      }
    });

    return b.build();
  },
};

export const SKYBRIDGE_PROPS: readonly PieceDef[] = [
  skybridgeTubePiece,
  relayBoothPartitionPiece,
  relaySignalConsolePiece,
  relayBuoyRigPiece,
  ...RELAY_STATION_PROPS,
];
