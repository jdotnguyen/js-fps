import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PieceBuilder, type PieceDef, type SurfaceMaterial, type Vec3 } from './types.ts';
import { RELAY_STATION_PROPS } from './relayStation.ts';

/**
 * Episode 3 Ocean Glass Skybridge & Surface Relay kit pieces (openspec ep03-skybridge-and-relay D1):
 * - `skybridge_tube`: 24 m arched 270-degree ocean-glass skybridge spanning B01_skybridge (`4m x 24m`, height `4.4m`).
 * - `relay_booth_partition`: 12 m laminated observation-glass divider separating H01_relay_gallery and H02_hale_booth, with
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

/** Pure walkable deck & side glass-curb collision boxes for `skybridge_tube` (piece space, z in [-12, 12]). */
export function skybridgeTubeCollision(): SkybridgeColliderSpec[] {
  const halfL = SKYBRIDGE_LENGTH / 2;
  return [
    // Continuous floor deck across the 24 m span
    { min: [-2.0, -0.25, -halfL], max: [2.0, 0, halfL], surface: 'grate', tag: 'skybridge:floor' },
    // West and East glazed hull walls (leaving 3.2 m clear walkable interior width)
    { min: [-2.1, 0, -halfL], max: [-1.62, SKYBRIDGE_HEIGHT, halfL], surface: 'metal', tag: 'skybridge:wall_w' },
    { min: [1.62, 0, -halfL], max: [2.1, SKYBRIDGE_HEIGHT, halfL], surface: 'metal', tag: 'skybridge:wall_e' },
    // Mid-bridge structural schematic console plinth tucked flush on the East curb
    { min: [1.1, 0, -0.65], max: [1.62, 1.25, 0.65], surface: 'metal', tag: 'skybridge:map_pedestal' },
  ];
}

/** Walkable navigation spine down the centre of `skybridge_tube` (piece space). */
export function skybridgeTubeWaypoints(): SkybridgeWaypoint[] {
  return [
    { id: 'bridge_south', pos: [0, 0, 10.8] },
    { id: 'bridge_s_mid', pos: [0, 0, 5.5] },
    { id: 'bridge_center', pos: [-0.25, 0, 0] },
    { id: 'bridge_n_mid', pos: [0, 0, -5.5] },
    { id: 'bridge_north', pos: [0, 0, -10.8] },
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

function makeRelayConsoleTexture(status: 'locked' | 'ready' | 'flushed'): THREE.Texture {
  return makeCanvasTex(512, 256, (ctx) => {
    ctx.fillStyle = '#061216';
    ctx.fillRect(0, 0, 512, 256);
    const border = status === 'locked' ? '#d9483b' : status === 'ready' ? '#f0b84a' : '#3ee6b8';
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);

    ctx.fillStyle = '#d4eef7';
    ctx.font = 'bold 24px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('SURFACE DISTRESS RELAY // DECK 9', 22, 42);

    ctx.font = 'bold 19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = status === 'flushed' ? '#4ef2c4' : '#f0b84a';
    ctx.fillText(`TOKYO CARRIER HOLD: ${status === 'flushed' ? 'SEVERED' : 'ACTIVE (1.9s)'}`, 22, 92);
    ctx.fillStyle = status === 'flushed' ? '#4ef2c4' : '#e88b5a';
    ctx.fillText(`QUEUED DISTRESS CALLS: ${status === 'flushed' ? '0 / 7 (TRANSMITTED)' : '7 HELD'}`, 22, 132);

    // Mini oscilloscope waveform preview
    ctx.strokeStyle = status === 'flushed' ? '#4ef2c4' : status === 'ready' ? '#62e0ff' : '#d9483b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 22; x <= 490; x += 6) {
      const t = (x - 22) / 468;
      const amp = status === 'locked' ? 6 : status === 'ready' ? 16 : 20;
      const freq = status === 'flushed' ? 3.5 : 7.0;
      const y = 180 + Math.sin(t * Math.PI * 2 * freq) * amp;
      if (x === 22) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = border;
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    const footer =
      status === 'locked'
        ? 'LOCAL LOCKOUT: DIRECTOR HALE BOOTH (H02)'
        : status === 'ready'
          ? 'FLOOD INTERLOCK TRIPPED · PRESS [E] TO TUNE'
          : 'BUOY DEPLOYED · SURFACE CHANNEL OPEN';
    ctx.fillText(footer, 22, 232);
  });
}

function makeSkybridgeMapScreenTexture(): THREE.Texture {
  return makeCanvasTex(512, 256, (ctx) => {
    ctx.fillStyle = '#07151c';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#48b8d8';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = '#bfefff';
    ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('B01 SKYBRIDGE // HULL TELEMETRY', 22, 42);
    ctx.fillStyle = '#7cd4ea';
    ctx.font = '18px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('DEPTH: 3,808M  EXT PRESSURE: 38.4 MPa', 22, 84);
    ctx.fillText('SOUTH: C01 CONSERVATORY DOME', 22, 122);
    ctx.fillText('NORTH: H01 RELAY GALLERY / H02 BOOTH', 22, 156);
    ctx.fillStyle = '#f2b852';
    ctx.fillText('NOTICE: H02 BOOTH SEALED · MANUAL LOCK', 22, 198);
    ctx.fillStyle = '#d4eef7';
    ctx.fillText('PRESS [E] TO INSPECT FULL SCHEMATIC', 22, 232);
  });
}

const skybridgeTubePiece: PieceDef = {
  id: 'skybridge_tube',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'skybridge_tube_root';

    const steelDark = new THREE.MeshStandardMaterial({ color: 0x1e2930, roughness: 0.6, metalness: 0.7 });
    const steelRib = new THREE.MeshStandardMaterial({ color: 0x384a56, roughness: 0.46, metalness: 0.78 });
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x2a343b, roughness: 0.56, metalness: 0.62 });
    const guideStripMat = new THREE.MeshStandardMaterial({
      color: 0xffc876,
      emissive: 0xffa642,
      emissiveIntensity: 1.9,
      roughness: 0.25,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x5c9db4,
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 1. Grated deck plates, side curbs, and glowing amber guide rails along the 24 m span
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, SKYBRIDGE_LENGTH), grateMat);
    deck.position.set(0, -0.05, 0);
    deck.receiveShadow = true;
    g.add(deck);

    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, SKYBRIDGE_LENGTH), steelDark);
      curb.position.set(sx * 1.82, 0.36, 0);
      curb.castShadow = true;
      curb.receiveShadow = true;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, SKYBRIDGE_LENGTH - 0.6), steelRib);
      rail.position.set(sx * 1.56, 1.02, 0);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, SKYBRIDGE_LENGTH - 0.8), guideStripMat);
      strip.position.set(sx * 1.58, 0.16, 0);
      g.add(curb, rail, strip);
    }

    // 2. 7 heavy arched steel pressure-hull ribs every 4 m + overhead longitudinal spine
    const archRadius = 1.92;
    const archCenterY = 2.35;
    for (let z = -12; z <= 12; z += 4) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14;
        const a = Math.PI - u * Math.PI; // -X to +X over the top
        const rx = Math.cos(a) * archRadius;
        const ry = archCenterY + Math.sin(a) * (SKYBRIDGE_HEIGHT - archCenterY - 0.12);
        pts.push(new THREE.Vector3(rx, ry, z));
      }
      const ribCurve = new THREE.CatmullRomCurve3(pts);
      const arch = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 20, 0.11, 8, false), steelRib);
      arch.castShadow = true;
      g.add(arch);

      for (const sx of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, archCenterY, 0.24), steelRib);
        pillar.position.set(sx * archRadius, archCenterY / 2, z);
        pillar.castShadow = true;
        g.add(pillar);
      }
    }

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, SKYBRIDGE_LENGTH), steelDark);
    spine.position.set(0, SKYBRIDGE_HEIGHT - 0.14, 0);
    g.add(spine);

    // 3. 270-degree translucent ocean-glass shell (side panes + curved arched glass vault)
    for (const sx of [-1, 1]) {
      const sidePane = new THREE.Mesh(new THREE.PlaneGeometry(SKYBRIDGE_LENGTH, archCenterY - 0.7), glassMat);
      sidePane.position.set(sx * 1.88, 0.7 + (archCenterY - 0.7) / 2, 0);
      sidePane.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(sidePane);
    }
    const vaultGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(archRadius + 0.04, archRadius + 0.04, SKYBRIDGE_LENGTH, 20, 1, true, -Math.PI / 2, Math.PI),
      glassMat,
    );
    vaultGlass.rotation.x = Math.PI / 2;
    vaultGlass.position.set(0, archCenterY, 0);
    g.add(vaultGlass);

    // 4. Mid-bridge hull telemetry pedestal on the East curb (paired with `ep03_skybridge_map` document screen)
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.08, 0.96), steelDark);
    ped.position.set(1.36, 0.54, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    const mapScreenMat = new THREE.MeshBasicMaterial({ map: makeSkybridgeMapScreenTexture() });
    const mapScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.44), mapScreenMat);
    mapScreen.position.set(1.12, 1.12, 0);
    mapScreen.rotation.y = -Math.PI / 2;
    mapScreen.rotation.z = 0;
    g.add(ped, mapScreen);

    // Overhead light slots along the spine beam
    for (const lz of [-8, 0, 8]) {
      b.light([0, SKYBRIDGE_HEIGHT - 0.35, lz], 'ceiling', 0, undefined, { aim: [0, -1, 0], cone: 65 });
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
      for (const z of [-8, 0, 8]) {
        const zone = new THREE.Object3D();
        zone.name = 'ocean-zone';
        zone.userData['oceanZone'] = { width: 7.5, depth: 12, flicker: false };
        zone.position.set(side.x, 2.2, z);
        zone.rotation.y = side.yaw;
        b.dynamic(zone);
      }
    }

    for (const c of skybridgeTubeCollision()) {
      b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
    }
    for (const wp of skybridgeTubeWaypoints()) {
      b.nav(wp.pos[0], wp.pos[1], wp.pos[2]);
    }

    return b.build();
  },
};

/** Where the partition's local interlock (switch and lamp) sits on its gallery face, piece space (ep03-relay-finale-polish D3). */
export const PARTITION_INTERLOCK_Z = 2.1;

const relayBoothPartitionPiece: PieceDef = {
  id: 'relay_booth_partition',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'relay_booth_partition_root';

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
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xff6b52, emissive: 0xff3b24, emissiveIntensity: 2.4, roughness: 0.25 });

    const spanZ = 12.0;
    const height = 5.0;
    const sillH = 0.96;
    // Lower knee wall with its bolted cap, and the upper transom header
    b.add(new THREE.BoxGeometry(0.24, sillH, spanZ), steelMat, new THREE.Matrix4().makeTranslation(0, sillH / 2, 0));
    b.add(new THREE.BoxGeometry(0.4, 0.08, spanZ), trimMat, new THREE.Matrix4().makeTranslation(0, sillH + 0.04, 0));
    b.add(new THREE.BoxGeometry(0.28, 1.25, spanZ), steelMat, new THREE.Matrix4().makeTranslation(0, height - 0.625, 0));
    b.add(new THREE.BoxGeometry(0.4, 0.1, spanZ), trimMat, new THREE.Matrix4().makeTranslation(0, height - 1.25 - 0.05, 0));
    for (let z = -spanZ / 2 + 0.25; z < spanZ / 2; z += 0.5) {
      for (const x of [-0.16, 0.16]) b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), boltMat, new THREE.Matrix4().makeTranslation(x, sillH + 0.095, z));
    }

    // 4 heavy vertical pressure mullions framing three wide observation bays, each with a depth gauge on its booth face
    for (const mz of [-5.88, -2.0, 2.0, 5.88]) {
      b.add(new THREE.BoxGeometry(0.26, height, 0.22), trimMat, new THREE.Matrix4().makeTranslation(0, height / 2, mz));
      if (Math.abs(mz) > 5) continue;
      for (let i = 0; i <= 11; i++) {
        const y = sillH + 0.1 + i * 0.25;
        const long = i % 4 === 0;
        b.add(new THREE.BoxGeometry(0.012, long ? 0.03 : 0.018, long ? 0.2 : 0.11), markMat, new THREE.Matrix4().makeTranslation(0.136, y, mz + (long ? 0 : -0.045)));
      }
    }

    const paneH = height - 1.25 - sillH;
    for (const x of [-0.035, 0.035]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(spanZ - 0.2, paneH), glassMat);
      pane.position.set(x, sillH + paneH / 2, 0);
      pane.rotation.y = Math.PI / 2;
      pane.renderOrder = 3;
      g.add(pane);
    }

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

    // Full solid barrier sealing H02_hale_booth off from H01_relay_gallery
    b.solid(-0.18, 0, -spanZ / 2, 0.18, height, spanZ / 2, 'metal');

    let released = false;
    let leverAngle = 0;
    const setReleased = (on: boolean, instant: boolean): void => {
      released = on;
      lampMat.color.setHex(on ? 0x5cf5c8 : 0xff6b52);
      lampMat.emissive.setHex(on ? 0x2ad9a6 : 0xff3b24);
      if (instant) {
        leverAngle = on ? -1.2 : 0;
        lever.rotation.z = leverAngle;
      }
    };
    b.on('relay:interlock_state', (payload) => setReleased(Boolean((payload as { unlocked?: boolean } | undefined)?.unlocked), false));
    b.on('level:reset', () => setReleased(false, true));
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

    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x202b32, roughness: 0.54, metalness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x455866, roughness: 0.42, metalness: 0.74 });
    let status: 'locked' | 'ready' | 'flushed' = 'locked';
    let screenTex = makeRelayConsoleTexture(status);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 0.76), chassisMat);
    base.position.set(0, 0.525, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.72, 0.46), trimMat);
    hood.position.set(0, 1.38, -0.1);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.62), screenMat);
    screen.position.set(0, 1.38, 0.14);
    screen.rotation.x = -0.18;
    g.add(base, hood, screen);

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
            : 'Surface Relay Transmitting (7/7 Sent)',
      box: { min: [-0.95, 0.4, -0.6], max: [0.95, 1.9, 0.75] },
      enabled: () => status === 'ready',
      use: (emit) => emit('signal:open', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' }),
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
    const buoyBodyMat = new THREE.MeshStandardMaterial({ color: 0xd8641c, roughness: 0.42, metalness: 0.35, emissive: 0x3a1204, emissiveIntensity: 0.4 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.5, metalness: 0.2 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xffd2a8,
      emissive: 0xff4c24,
      emissiveIntensity: 3.2,
      roughness: 0.2,
    });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xcfe8ff, emissiveIntensity: 2.6, roughness: 0.3 });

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
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), bandMat);
      band.position.y = y;
      buoy.add(band);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 16), cradleMat);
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
    b.light([1.2, 2.55, 0.45], 'wall', 0, undefined, { aim: [-0.8, -0.35, -0.45], emissive: lampMat, cone: 0.7 });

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
    b.on('level:reset', () => {
      launched = false;
      launchAge = 0;
      buoy.position.set(0, 1.9, 0);
      openClamps(0);
      beaconMat.emissiveIntensity = 1.2;
    });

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
