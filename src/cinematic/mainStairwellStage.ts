import * as THREE from 'three';
import { castSpec } from '../actors/castLooks.ts';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { firstPose } from '../data/types/cinematic.ts';
import type { Emote } from '../data/types/dialogue.ts';
import { CameraFeeds, FEED_FPS, FEED_SIZE, type FeedDraw } from '../render/cameraFeed.ts';
import { createFeedGl, type FeedGl } from '../render/cameraFeedGl.ts';
import { buildStairwellTower, type StairwellTower } from '../world/stairwellTower.ts';
import { ActorRig } from './actorRig.ts';
import type { MainStairwellAssets } from './mainStairwellAssets.ts';
import type { MainStairwellScene } from './mainStairwellData.ts';
import type { MainStairwellSample } from './mainStairwellTimeline.ts';
import type { CinematicStage, CutView } from './player.ts';
import type { CameraSample } from './timeline.ts';

/**
 * Episode 3's Main Stairwell on stage (openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec):
 * - Mounts the canonical 8-deck, 12m x 12m open-grate switchback stairwell tower (`src/world/stairwellTower.ts`)
 *   with always-closed LIFT 01 doors, corner power appliances on every deck, and angled down-and-across
 *   per-deck dynamic lighting.
 * - Adds Deck 1's armored concourse pressure door (`DECK 1 · CONCOURSE ACCESS`), overhead red warning beacon,
 *   and wall surveillance terminal on the West wall (`X = -5.88`).
 * - Off-stage CCTV station hallway (around X = +40, 4.8m wide x 3.8m tall x 22m long) where the real 3D
 *   Vault A Stalker sprints full-stride toward the corner-mounted CCTV camera.
 */

const NO_GORE = {} as GoreSystem;
const deg = THREE.MathUtils.degToRad;
const MONITOR_ID = 'stairwell_cam';
const DOOR_REST_X = -5.88;

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const fallback = new THREE.DataTexture(new Uint8Array([48, 54, 60, 255]), 1, 1);
  fallback.needsUpdate = true;
  return fallback;
}

function makeStationWallTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#333e48';
    ctx.fillRect(0, 0, 512, 310);
    ctx.fillStyle = '#b98828';
    ctx.fillRect(0, 310, 512, 16);
    ctx.fillStyle = '#1a2127';
    ctx.fillRect(0, 326, 512, 8);
    ctx.fillStyle = '#222a32';
    ctx.fillRect(0, 334, 512, 178);
    ctx.strokeStyle = '#182026';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function makeHallFloorTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#252e36';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#161c22';
    ctx.lineWidth = 4;
    for (let y = 0; y <= 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#1a2128';
    ctx.fillRect(0, 0, 72, 512);
    ctx.fillRect(440, 0, 72, 512);
    ctx.fillStyle = '#a88432';
    ctx.fillRect(72, 0, 10, 512);
    ctx.fillRect(430, 0, 10, 512);
    ctx.fillStyle = '#c89d38';
    for (let y = 20; y < 512; y += 96) {
      ctx.fillRect(250, y, 12, 52);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  return tex;
}

function makeSignTexture(top: string, bottom: string, accent = '#c88c22', bg = '#18222a'): THREE.Texture {
  return canvasTex(512, 128, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 116, 512, 12);
    ctx.fillStyle = '#e7f0f6';
    ctx.font = 'bold 32px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(top, 256, 50);
    ctx.fillStyle = '#a5bccb';
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(bottom, 256, 88);
  });
}

function drawStatusCanvas(canvas: HTMLCanvasElement, alert: boolean, integrity: number): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = alert ? '#210709' : '#08171a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = alert ? '#e03535' : '#2e8896';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = alert ? '#ff5555' : '#8de0e8';
  ctx.fillText(integrity < 100 ? 'BULKHEAD COMPROMISED' : alert ? 'MOTION ALERT · CAM 02' : 'DECK 1 · SECURITY FEED', 18, 30);
  ctx.textAlign = 'right';
  ctx.fillStyle = integrity < 100 ? '#ff3b30' : '#b7f5d0';
  ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText(`INTEGRITY ${integrity}%`, w - 18, 30);
  ctx.fillStyle = '#12181d';
  ctx.fillRect(18, 56, w - 36, 16);
  ctx.fillStyle = integrity < 100 ? '#ff3b30' : alert ? '#e67e22' : '#3dd6a3';
  ctx.fillRect(18, 56, ((w - 36) * integrity) / 100, 16);
}

export class MainStairwellStage implements CinematicStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 120);
  readonly tower: StairwellTower;
  readonly giles: ActorRig;
  readonly okafor: ActorRig;
  readonly feeds: CameraFeeds;
  readonly radioProp: THREE.Group;
  readonly doorGroup: THREE.Group;
  readonly terminalScreen: THREE.Mesh;

  private readonly assets: MainStairwellAssets;
  private readonly lights: THREE.Light[] = [];
  private readonly beaconLight: THREE.SpotLight;
  private readonly beaconDomeMat: THREE.MeshStandardMaterial;
  private readonly terminalLight: THREE.PointLight;
  private readonly statusCanvas: HTMLCanvasElement | null;
  private readonly statusTex: THREE.Texture;
  private readonly dustPoints: THREE.Points;
  private readonly dustBaseY: Float32Array;
  private readonly stalkerRoot: THREE.Group | null;
  private feedGl: FeedGl | null = null;
  private statusKey = '';
  private lastStridePose = '';
  private time = 0;
  private disposed = false;

  constructor(assets: MainStairwellAssets, data: MainStairwellScene) {
    this.assets = assets;
    this.scene.background = new THREE.Color(0x04070a);
    this.scene.fog = new THREE.FogExp2(0x05090d, 0.02);

    const poses = new PoseLibrary(loadPoseFile(posesJson));
    const hctx: HumanoidContext = { poses, gore: NO_GORE, bodyModels: assets.bodies, mocap: assets.mocap };

    // Mount the canonical 8-deck, 12m x 12m open-grate switchback stairwell tower
    // Shadow-cast on Decks 1-3 + lobby hero spot + beacon = 5 native shadow spots total (safe for WebGL texture units).
    this.tower = buildStairwellTower({ shadowDecks: [1, 2, 3], includeLobbyHeroLight: true });
    this.scene.add(this.tower.root);

    const built = this.buildDeck1PropsAndCctvHallway();
    this.doorGroup = built.doorGroup;
    this.terminalScreen = built.terminalScreen;
    this.beaconLight = built.beaconLight;
    this.beaconDomeMat = built.beaconDomeMat;
    this.terminalLight = built.terminalLight;
    this.statusCanvas = built.statusCanvas;
    this.statusTex = built.statusTex;
    this.dustPoints = built.dustPoints;
    this.dustBaseY = built.dustBaseY;

    const makeActor = (id: 'giles' | 'okafor'): ActorRig => {
      const mark = data.staging.cast[id]!;
      const pose = firstPose(data, id);
      const body = new Humanoid({ ...castSpec(id, id), role: 'npc', pose }, hctx);
      body.group.position.fromArray(mark.position);
      body.setHeading(deg(mark.yaw));
      body.group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      this.scene.add(body.group);
      return new ActorRig(body, poses, pose, mark.body ?? null, []);
    };
    this.giles = makeActor('giles');
    this.okafor = makeActor('okafor');

    // Attach handheld radio prop to Okafor's right hand so it sits naturally with his body instead of floating.
    this.radioProp = this.buildRadioProp();
    const rightHand = this.okafor.body.bones.hand_R;
    if (rightHand) {
      this.radioProp.position.set(0.02, -0.05, 0.03);
      rightHand.add(this.radioProp);
    } else {
      this.radioProp.position.fromArray(data.staging.marks['radio']!);
      this.scene.add(this.radioProp);
    }

    // Off-stage Vault A Stalker for the live CCTV corridor feed.
    if (assets.stalker) {
      this.stalkerRoot = assets.stalker.root;
      this.stalkerRoot.position.fromArray(data.stalkerFeed.from);
      this.stalkerRoot.rotation.y = 0; // faces +Z toward the CCTV camera
      assets.stalker.rig.setPose('charge_run');
      assets.stalker.rig.resetSprings();
      assets.stalker.rig.update(0);
      this.scene.add(this.stalkerRoot);
    } else {
      this.stalkerRoot = null;
    }

    const forward: FeedDraw = {
      scene: (f, c) => this.feedGl?.scene(f, c),
      look: (f, t) => this.feedGl?.look(f, t),
    };
    this.feeds = new CameraFeeds({ root: this.scene, draw: forward });
    const cam = data.stalkerFeed.camera;
    this.feeds.apply(MONITOR_ID, {
      state: 'live',
      from: { x: cam.from[0], y: cam.from[1], z: cam.from[2] },
      lookAt: { x: cam.lookAt[0], y: cam.lookAt[1], z: cam.lookAt[2] },
      fullscreen: false,
      label: cam.label,
      fov: cam.fov,
      fps: FEED_FPS,
      size: { w: FEED_SIZE.w, h: FEED_SIZE.h },
      look: 'monitor',
    });
    const screenMat = this.terminalScreen.material as THREE.MeshStandardMaterial;
    if ('roughness' in screenMat) {
      screenMat.roughness = 1;
      screenMat.metalness = 0;
    }
  }

  bindFeedRenderer(renderer: THREE.WebGLRenderer): void {
    if (this.feedGl || this.disposed) return;
    if (typeof (renderer as Partial<THREE.WebGLRenderer>).getDrawingBufferSize !== 'function') return;
    this.feedGl = createFeedGl({ renderer, scene: this.scene });
    this.feedGl.warm();
    this.feeds.update(1, 0);
  }

  setCamera(sample: CameraSample, aspect: number): void {
    this.camera.fov = sample.fov;
    this.camera.aspect = aspect;
    this.camera.position.fromArray(sample.position);
    this.camera.lookAt(...sample.target);
    this.camera.updateProjectionMatrix();
  }

  speak(speaker: string, text: string, emote: Emote | null, seconds: number, id: string): void {
    if (speaker === 'engineer') this.giles.body.speak(text, emote, seconds, id);
    else if (speaker === 'medic') this.okafor.body.speak(text, emote, seconds, id);
  }

  cut(view: CutView): void {
    if (view.cast['giles']) this.giles.cut(view.cast['giles'], this.camera.position);
    if (view.cast['okafor']) this.okafor.cut(view.cast['okafor'], this.camera.position);
  }

  frame(sample: MainStairwellSample, t: number): void {
    if (sample.view) {
      if (sample.view.cast['giles']) this.giles.look(sample.view.cast['giles']);
      if (sample.view.cast['okafor']) this.okafor.look(sample.view.cast['okafor']);
    }
    this.radioProp.visible = sample.holdingRadio;
    this.doorGroup.position.x = DOOR_REST_X + sample.doorRattle;

    this.beaconLight.intensity = sample.beacon * 34;
    this.beaconDomeMat.emissiveIntensity = 0.2 + sample.beacon * 3.4;
    if (this.tower.liftFaultLight) {
      this.tower.liftFaultLight.intensity = sample.liftLamp * 15 * this.tower.getDeckPower(1);
    }

    if (sample.terminalAlert) {
      this.terminalLight.color.setHex(0xff3828);
      this.terminalLight.intensity = sample.integrity < 100 ? 4.2 : 3.2;
    } else {
      this.terminalLight.color.setHex(0x4cb8c8);
      this.terminalLight.intensity = 1.6;
    }
    const key = `${sample.terminalAlert ? 1 : 0}:${sample.integrity}`;
    if (key !== this.statusKey) {
      this.statusKey = key;
      if (this.statusCanvas) {
        drawStatusCanvas(this.statusCanvas, sample.terminalAlert, sample.integrity);
        this.statusTex.needsUpdate = true;
      }
    }

    const mat = this.dustPoints.material as THREE.PointsMaterial;
    mat.opacity = sample.dust * 0.55;
    this.dustPoints.visible = sample.dust > 0.02;
    if (this.dustPoints.visible) {
      const pos = this.dustPoints.geometry.attributes['position'] as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = this.dustBaseY[i]! - ((t * (0.55 + (i % 5) * 0.14) + i * 0.43) % 7.5);
        pos.setY(i, y < 0.2 ? y + 7.5 : y);
      }
      pos.needsUpdate = true;
    }

    // Drive the Vault A Stalker in a rapid full-stride sprint down the wide hallway
    if (this.stalkerRoot && this.assets.stalker) {
      this.stalkerRoot.visible = sample.stalker.active;
      this.stalkerRoot.position.fromArray(sample.stalker.position);
      if (sample.stalker.active) {
        const phase = Math.floor(t * 7.2) % 2;
        const stridePose = phase === 0 ? 'charge_pump_l' : 'charge_pump_r';
        if (stridePose !== this.lastStridePose) {
          this.lastStridePose = stridePose;
          this.assets.stalker.rig.setPose(stridePose);
        }
        this.stalkerRoot.position.y = Math.abs(Math.sin(t * 11.3)) * 0.14;
        this.stalkerRoot.rotation.z = Math.sin(t * 11.3) * 0.06;
      }
    }
  }

  update(dt: number): void {
    this.time += dt;
    this.giles.step(dt, this.camera.position);
    this.okafor.step(dt, this.camera.position);
    if (this.assets.stalker && this.stalkerRoot?.visible) {
      this.assets.stalker.rig.update(dt);
    }
    this.feeds.update(dt, this.time);
  }

  settle(): void {
    this.giles.settle(this.camera.position);
    this.okafor.settle(this.camera.position);
  }

  reveal(): () => void {
    const wasRadio = this.radioProp.visible;
    const wasDust = this.dustPoints.visible;
    const wasStalker = this.stalkerRoot?.visible ?? false;
    this.radioProp.visible = true;
    this.dustPoints.visible = true;
    if (this.stalkerRoot) this.stalkerRoot.visible = true;
    return () => {
      this.radioProp.visible = wasRadio;
      this.dustPoints.visible = wasDust;
      if (this.stalkerRoot) this.stalkerRoot.visible = wasStalker;
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.feeds.dispose();
    this.feedGl?.dispose();
    this.feedGl = null;
    this.radioProp.removeFromParent();
    this.giles.body.dispose();
    this.giles.body.group.removeFromParent();
    this.okafor.body.dispose();
    this.okafor.body.group.removeFromParent();
    this.stalkerRoot?.removeFromParent();
    this.tower.root.removeFromParent();
    this.tower.dispose();

    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.scene.traverse((o) => {
      const mObj = o as THREE.Mesh;
      if (!mObj.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine) return;
      geometries.add(mObj.geometry);
      for (const m of Array.isArray(mObj.material) ? mObj.material : [mObj.material]) {
        if (!m) continue;
        materials.add(m);
        for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
      }
    });
    for (const g of geometries) g.dispose();
    for (const t of textures) t.dispose();
    for (const m of materials) m.dispose();
    for (const l of this.lights) l.dispose();
    this.scene.clear();
  }

  private buildRadioProp(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.145, 0.036),
      new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.72, metalness: 0.35 }),
    );
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.006, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.6, metalness: 0.5 }),
    );
    ant.position.set(0.018, 0.13, 0);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.008, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x35e070, emissive: 0x22cc55, emissiveIntensity: 2.2 }),
    );
    led.position.set(-0.016, 0.052, 0.018);
    g.add(body, ant, led);
    return g;
  }

  private buildDeck1PropsAndCctvHallway() {
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x222c35, roughness: 0.68, metalness: 0.55 });
    const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x4b5864, roughness: 0.45, metalness: 0.72 });
    const stationWall = new THREE.MeshStandardMaterial({ map: makeStationWallTexture(), roughness: 0.76, metalness: 0.2 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x3d4b57, roughness: 0.55, metalness: 0.65 });
    const yellowRail = new THREE.MeshStandardMaterial({ color: 0xcf9b2e, roughness: 0.5, metalness: 0.3 });
    const hallFloorMat = new THREE.MeshStandardMaterial({ map: makeHallFloorTexture(), roughness: 0.68, metalness: 0.25 });

    // Heavy armored pressure door (`DECK 1 · CONCOURSE ACCESS`) on the West wall (X = -5.88, Z = -1.6, facing +X)
    const doorGroup = new THREE.Group();
    doorGroup.position.set(DOOR_REST_X, 0, -1.6);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.55, 1.85), darkSteel);
    doorLeaf.position.set(0, 1.275, 0);
    doorLeaf.castShadow = true;
    doorLeaf.receiveShadow = true;
    const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 2.15), trim);
    doorFrameTop.position.set(0.04, 2.62, 0);
    doorFrameTop.castShadow = true;
    doorFrameTop.receiveShadow = true;
    const doorSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.48, 0.36),
      new THREE.MeshStandardMaterial({ map: makeSignTexture('DECK 1 · CONCOURSE ACCESS', 'ARMORED BULKHEAD · SEALED'), roughness: 0.45 }),
    );
    doorSign.position.set(0.11, 1.78, 0);
    doorSign.rotation.y = Math.PI / 2;
    doorSign.receiveShadow = true;
    const doorLatch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.12), yellowRail);
    doorLatch.position.set(0.12, 1.15, -0.58);
    doorLatch.castShadow = true;
    doorGroup.add(doorLeaf, doorFrameTop, doorSign, doorLatch);
    this.scene.add(doorGroup);

    // Overhead red warning beacon above the armored door (X = -5.78, Y = 2.82, Z = -1.6)
    const beaconDomeMat = new THREE.MeshStandardMaterial({ color: 0x881414, emissive: 0xff2218, emissiveIntensity: 0.2, roughness: 0.25 });
    const beaconDome = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), beaconDomeMat);
    beaconDome.position.set(-5.78, 2.82, -1.6);
    this.scene.add(beaconDome);

    // Wall surveillance terminal beside the door (X = -5.88, Y = 1.48, Z = +0.55, facing +X)
    const termHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.66, 0.76), trim);
    termHousing.position.set(-5.88, 1.48, 0.55);
    termHousing.castShadow = true;
    termHousing.receiveShadow = true;
    this.scene.add(termHousing);

    const terminalScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    terminalScreen.name = `feed:${MONITOR_ID}`;
    terminalScreen.position.set(-5.79, 1.56, 0.55);
    terminalScreen.rotation.y = Math.PI / 2;
    this.scene.add(terminalScreen);

    let statusCanvas: HTMLCanvasElement | null = null;
    let statusTex: THREE.Texture;
    if (typeof document !== 'undefined') {
      statusCanvas = document.createElement('canvas');
      statusCanvas.width = 512;
      statusCanvas.height = 84;
      drawStatusCanvas(statusCanvas, false, 100);
      statusTex = new THREE.CanvasTexture(statusCanvas);
      statusTex.colorSpace = THREE.SRGBColorSpace;
    } else {
      statusTex = new THREE.DataTexture(new Uint8Array([16, 40, 48, 255]), 1, 1);
      statusTex.needsUpdate = true;
    }
    const statusMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.1),
      new THREE.MeshBasicMaterial({ map: statusTex }),
    );
    statusMesh.position.set(-5.79, 1.32, 0.55);
    statusMesh.rotation.y = Math.PI / 2;
    this.scene.add(statusMesh);

    // Falling dust particles drifting down the vertical shaft during rumble & door impacts
    const count = 120;
    const dustPos = new Float32Array(count * 3);
    const dustBaseY = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      dustPos[i * 3] = -5.2 + ((i * 73) % 100) * 0.095;
      dustBaseY[i] = 0.5 + ((i * 41) % 100) * 0.075;
      dustPos[i * 3 + 1] = dustBaseY[i]!;
      dustPos[i * 3 + 2] = -5.0 + ((i * 59) % 100) * 0.095;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0xb9c7d2, size: 0.032, transparent: true, opacity: 0, depthWrite: false }),
    );
    dustPoints.visible = false;
    this.scene.add(dustPoints);

    // Dynamic lights belonging to the cutscene props (tower owns all 8 decks' angled down-and-across sconces)
    const addLight = <T extends THREE.Light>(l: T): T => {
      this.lights.push(l);
      this.scene.add(l);
      return l;
    };

    const beaconLight = new THREE.SpotLight(0xff2014, 0, 14, 1.12, 0.58, 1.7);
    beaconLight.position.set(-5.62, 2.78, -1.6);
    beaconLight.target.position.set(-1.3, 0.95, -0.5);
    beaconLight.castShadow = true;
    beaconLight.shadow.mapSize.set(1024, 1024);
    beaconLight.shadow.radius = 3.5;
    beaconLight.shadow.bias = -0.0005;
    beaconLight.shadow.normalBias = 0.02;
    beaconLight.shadow.camera.near = 0.2;
    beaconLight.shadow.camera.far = 14;
    this.scene.add(beaconLight.target);
    addLight(beaconLight);

    const terminalLight = addLight(new THREE.PointLight(0x4cb8c8, 1.6, 5.0, 2));
    terminalLight.position.set(-4.85, 1.25, 0.55);

    // Whisper-low ambient floor (0.05) so killed lower decks genuinely go pitch black while lit decks pop
    addLight(new THREE.HemisphereLight(0x3a5268, 0x070a0e, 0.05));

    // Wide, proper Thalassa station hallway at X = 40 for the live Stalker CCTV feed (4.8m wide x 3.8m tall x 22m long)
    const cx = 40;
    const hw = 4.8;
    const hh = 3.8;
    const hl = 22;
    const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(hw, hl), hallFloorMat);
    cFloor.rotation.x = -Math.PI / 2;
    cFloor.position.set(cx, 0, -hl / 2);
    const cCeil = new THREE.Mesh(new THREE.PlaneGeometry(hw, hl), darkSteel);
    cCeil.rotation.x = Math.PI / 2;
    cCeil.position.set(cx, hh, -hl / 2);
    const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, hh, hl), stationWall);
    cLeft.position.set(cx - hw / 2, hh / 2, -hl / 2);
    const cRight = new THREE.Mesh(new THREE.BoxGeometry(0.18, hh, hl), stationWall);
    cRight.position.set(cx + hw / 2, hh / 2, -hl / 2);
    const cBack = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 0.18), darkSteel);
    cBack.position.set(cx, hh / 2, -hl);
    this.scene.add(cFloor, cCeil, cLeft, cRight, cBack);

    for (let z = -3; z >= -20; z -= 4.2) {
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.28, hh, 0.34), trim);
      pL.position.set(cx - hw / 2 + 0.16, hh / 2, z);
      const pR = pL.clone();
      pR.position.x = cx + hw / 2 - 0.16;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(hw, 0.28, 0.36), trim);
      beam.position.set(cx, hh - 0.14, z);
      this.scene.add(pL, pR, beam);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.07, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xe6faf0, emissive: 0xa6e8c8, emissiveIntensity: 2.3 }),
      );
      strip.position.set(cx, hh - 0.05, z - 2.1);
      this.scene.add(strip);
      const l = addLight(new THREE.PointLight(0xbbeed4, 14.5, 13, 1.4));
      l.position.set(cx, hh - 0.45, z - 2.1);
    }
    for (const z of [-6.0, -14.4]) {
      const sideDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 1.35), brushedSteel);
      sideDoorL.position.set(cx - hw / 2 + 0.12, 1.15, z);
      const sideDoorR = sideDoorL.clone();
      sideDoorR.position.x = cx + hw / 2 - 0.12;
      this.scene.add(sideDoorL, sideDoorR);
    }
    for (const ox of [-1.85, 1.85]) {
      const hPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, hl, 8), trim);
      hPipe.rotation.x = Math.PI / 2;
      hPipe.position.set(cx + ox, hh - 0.32, -hl / 2);
      this.scene.add(hPipe);
    }

    return { doorGroup, terminalScreen, beaconLight, beaconDomeMat, terminalLight, statusCanvas, statusTex, dustPoints, dustBaseY };
  }
}
