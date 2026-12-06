/**
 * The Security Room on stage (openspec ep02-ending-and-credits D1, D8): the office and the hallway set off-frame, both
 * built from the level kit's pieces in the station's finishes; the dressing and the dim lights; Priya, the `priya` cast
 * body with the look of Episode 1's CAM 04 stinger (fully turned, her standing slump, her own walk); and the monitor's
 * feed, a second camera in the same scene rendered through the camera-feeds CCTV look at 10 fps and 320x180.
 *
 * The stage draws nothing itself: the scene (securityRoom.ts) renders it. `dispose` frees what it built.
 */
import * as THREE from 'three';
import { castSpec } from '../actors/castLooks.ts';
import type { BodyModelLibrary } from '../actors/bodyModelLibrary.ts';
import type { GoreSystem } from '../actors/gore.ts';
import { Humanoid, type HumanoidContext } from '../actors/humanoid.ts';
import type { MocapLibrary } from '../actors/mocap.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { Rng } from '../core/rng.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { CameraFeeds, FEED_FPS, FEED_SIZE, type Feed, type FeedDraw } from '../render/cameraFeed.ts';
import type { Materials } from '../render/materials.ts';
import type { KitRegistry } from '../world/registry.ts';
import { buildShell } from '../world/shell.ts';
import { CELL, type PieceOutput } from '../world/kit/types.ts';
import type { SecurityRoomData } from './securityRoomData.ts';
import type { ShotSample } from './securityRoomTimeline.ts';

const NO_GORE = {} as GoreSystem;
const deg = THREE.MathUtils.degToRad;

/** Priya as the CAM 04 stinger left her: fully turned, standing in her slump (kills.json `convertedRise`). */
export const PRIYA_INFECTION = 3;
export const PRIYA_POSE = 'slumpedStand';
/** Where on her the monitor's camera holds when it tracks her: about her chest, so the zoom keeps her face in frame. */
const FEED_TRACK_HEIGHT = 1.35;
/** How fast her gait follows the walk the timeline sets (the default 4/s would slide her feet as she sets out). */
const GAIT_ACCEL = 12;
/** The office's own security camera (`midRoll.cctv`): its feed's id, and its size, sharp enough over the whole view. */
export const CCTV_FEED = 'office_cctv';
const CCTV_SIZE = { w: FEED_SIZE.w * 3, h: FEED_SIZE.h * 3 };

export interface SecurityRoomStageAssets {
  materials: Materials;
  registry: Pick<KitRegistry, 'create'>;
  /** The loaded `priya` body model; without it (tests) she is the procedural body. */
  bodies?: BodyModelLibrary;
  /** A clip library holding her pack. */
  mocap?: MocapLibrary;
  /** How her body loads its clip pack (tests; the game's loads the bundled one). */
  loadMocapPack?: HumanoidContext['loadMocapPack'];
}

export class SecurityRoomStage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.05, 60);
  readonly priya: Humanoid;
  /** The dead guard at the desk, when the staging has one. */
  readonly corpse: Humanoid | null = null;
  readonly feeds: CameraFeeds;
  /** The desk monitor's screen: its middle and the way it faces, for the shots that fill the frame with it. */
  private readonly screen = { centre: new THREE.Vector3(), normal: new THREE.Vector3(0, 0, 1) };
  private readonly aim = new THREE.Vector3();
  private readonly ticks: Array<(t: number, dt: number) => void> = [];
  private readonly lights: THREE.Light[] = [];
  private time = 0;
  /** Which set she was last put in: moving her to the other is a jump, not a walk. */
  private placed: ShotSample['priya']['where'] | null = null;
  private readonly forward = new THREE.Vector3();
  /** The CCTV feed is live: the shot is seen through it. */
  private cctvLive = false;
  private disposed = false;

  private readonly data: SecurityRoomData;

  constructor(data: SecurityRoomData, assets: SecurityRoomStageAssets, draw: FeedDraw) {
    this.data = data;
    this.scene.background = new THREE.Color(0x000000);
    const rng = new Rng('security room');
    const add = (out: PieceOutput, matrix: THREE.Matrix4): void => {
      out.object.applyMatrix4(matrix);
      this.scene.add(out.object);
      if (out.tick) this.ticks.push(out.tick);
    };
    for (const room of data.rooms) {
      for (const piece of buildShell(room.layout, new Set())) {
        for (const cell of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
          const params = { height: room.height, area: room.palette, ...(piece.params ?? {}) };
          const out = assets.registry.create(piece.kit, params, rng.fork(`${room.id}:${piece.kit}:${cell.join(',')}`), assets.materials);
          add(out, new THREE.Matrix4().makeRotationY(deg(piece.rot ?? 0)).setPosition(cell[0] * CELL, 0, cell[2] * CELL));
        }
      }
    }
    for (const prop of data.dressing) {
      const room = data.rooms.find((r) => r.layout.cells.some(([x, z]) => Math.abs(prop.pos[0] - x * CELL) <= CELL / 2 && Math.abs(prop.pos[2] - z * CELL) <= CELL / 2));
      const params = { ceiling: (room?.height ?? 3.2) - prop.pos[1], ...(room ? { area: room.palette } : {}), ...(prop.params ?? {}) };
      const out = assets.registry.create(prop.kit, params, rng.fork(`${prop.kit}:${prop.pos.join(',')}`), assets.materials);
      add(out, new THREE.Matrix4().makeRotationY(deg(prop.rot ?? 0)).setPosition(...prop.pos));
    }
    this.addLights();

    const ctx: HumanoidContext = {
      poses: new PoseLibrary(loadPoseFile(posesJson)),
      gore: NO_GORE,
      ...(assets.bodies ? { bodyModels: assets.bodies } : {}),
      ...(assets.mocap ? { mocap: assets.mocap } : {}),
      ...(assets.loadMocapPack ? { loadMocapPack: assets.loadMocapPack } : {}),
    };
    this.priya = new Humanoid({ ...castSpec('priya', 'priya'), role: 'npc', infection: PRIYA_INFECTION, pose: PRIYA_POSE }, ctx);
    this.scene.add(this.priya.group);
    if (data.corpse) {
      const c = data.corpse;
      const body = new Humanoid({ ...castSpec('security', 'security_room_guard'), model: c.model, role: 'corpse', pose: c.pose }, ctx);
      body.group.position.fromArray(c.at);
      body.setHeading(deg(c.yaw));
      this.corpse = body;
      this.scene.add(body.group);
    }

    const c = data.camera;
    this.camera.fov = c.fov;
    this.camera.position.fromArray(c.from);
    this.camera.lookAt(...c.lookAt);
    this.camera.updateProjectionMatrix();

    this.feeds = new CameraFeeds({ root: this.scene, draw });
    const f = data.feed;
    this.feeds.apply(f.monitor, {
      state: 'live',
      from: { x: f.from[0], y: f.from[1], z: f.from[2] },
      lookAt: { x: f.lookAt[0], y: f.lookAt[1], z: f.lookAt[2] },
      fullscreen: false,
      label: f.label,
      fov: f.fov,
      fps: FEED_FPS,
      size: { w: FEED_SIZE.w, h: FEED_SIZE.h },
      look: 'monitor',
    });
    // The corner's view through the office's camera: off (nothing rendered) until a shot asks for it.
    const cctv = data.midRoll.cctv;
    if (cctv) {
      this.feeds.apply(CCTV_FEED, {
        state: 'off',
        from: { x: c.from[0], y: c.from[1], z: c.from[2] },
        lookAt: { x: c.lookAt[0], y: c.lookAt[1], z: c.lookAt[2] },
        fullscreen: true,
        label: cctv.label,
        fov: c.fov,
        fps: cctv.fps,
        size: CCTV_SIZE,
        look: 'surveillance',
      });
    }
    const screen = this.scene.getObjectByName(`feed:${f.monitor}`);
    if (screen) {
      this.scene.updateMatrixWorld(true);
      new THREE.Box3().setFromObject(screen).getCenter(this.screen.centre);
      this.screen.normal.set(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(new THREE.Quaternion()));
      // Facing the room, whichever way the piece built its plane.
      if (this.screen.normal.dot(this.aim.fromArray(c.from).sub(this.screen.centre)) < 0) this.screen.normal.negate();
    }
  }

  /** The dim red emergency lamp, the monitors' glow, a trace of fill, and the hallway's ceiling lights. */
  private addLights(): void {
    const l = this.data.lights;
    const point = (spec: { pos: readonly number[]; color: string; candela: number }, distance: number): void => {
      const light = new THREE.PointLight(spec.color, spec.candela, distance, 2);
      light.position.fromArray(spec.pos);
      this.lights.push(light);
      this.scene.add(light);
    };
    point(l.emergency, 9);
    point(l.monitors, 5);
    for (const h of l.hall) point(h, 10);
    const fill = new THREE.HemisphereLight(0x8090a0, 0x101010, l.ambient);
    this.lights.push(fill);
    this.scene.add(fill);
  }

  /** Pose the shot: the camera, and Priya where the timeline has her. */
  apply(sample: ShotSample, dt: number): void {
    const cam = sample.camera;
    if (cam.screen !== undefined) {
      this.camera.position.copy(this.screen.centre).addScaledVector(this.screen.normal, cam.screen);
      this.camera.lookAt(this.screen.centre);
    } else {
      this.camera.position.fromArray(cam.from);
      this.camera.lookAt(...cam.lookAt);
    }
    if (this.camera.fov !== cam.fov) {
      this.camera.fov = cam.fov;
      this.camera.updateProjectionMatrix();
    }
    const p = sample.priya;
    const body = this.priya;
    if (p.where !== this.placed) {
      // Into the other set: a jump with planted feet reset, never a walk across the map.
      body.group.position.fromArray(p.at);
      body.setHeading(p.heading);
      this.placed = p.where;
    }
    const walking = p.speed > 0;
    body.steer(walking ? this.forward.set(-Math.sin(p.heading), 0, -Math.cos(p.heading)) : null, dt, { maxSpeed: walking ? p.speed : 0, accel: GAIT_ACCEL });
    body.group.position.fromArray(p.at);
    if (!walking) body.turnHeading(p.heading);
    body.lookTarget = p.look ? this.camera.position : null;
    this.aimFeed(sample.feed);
    const cctv = sample.cctv === true && this.feeds.get(CCTV_FEED) !== undefined;
    if (cctv !== this.cctvLive) {
      this.cctvLive = cctv;
      this.feeds.apply(CCTV_FEED, { state: cctv ? 'live' : 'off', from: null, lookAt: null, fullscreen: true });
    }
  }

  /** The office camera loses its signal (its static, the CCTV's pale green grain) or gets it back; only while it is live. */
  cctvStatic(on: boolean): void {
    const feed = this.cctvLive ? this.feeds.get(CCTV_FEED) : undefined;
    const state = on ? 'static' : 'live';
    if (feed && feed.state !== state) this.feeds.apply(CCTV_FEED, { state, from: null, lookAt: null, fullscreen: true });
  }

  /** The office camera's feed while the shot is seen through it (draw it over the whole view), else null. */
  get cctv(): Feed | null {
    return this.cctvLive ? (this.feeds.get(CCTV_FEED) ?? null) : null;
  }

  /** The monitor's camera: zoomed as the shot has it, and kept on Priya's chest when it tracks her. */
  private aimFeed(s: ShotSample['feed']): void {
    const feed = this.feeds.get(this.data.feed.monitor);
    if (!feed) return;
    const lens = feed.camera;
    if (lens.fov !== s.fov) {
      lens.fov = s.fov;
      lens.updateProjectionMatrix();
    }
    if (s.track) this.aim.copy(this.priya.group.position).setY(this.priya.group.position.y + FEED_TRACK_HEIGHT);
    else this.aim.fromArray(this.data.feed.lookAt);
    lens.lookAt(this.aim);
    lens.updateMatrixWorld(true);
  }

  /** Advance the room's screens, Priya, and the feed (it renders when its 10 fps frame is due). */
  update(dt: number): void {
    this.time += dt;
    for (const tick of this.ticks) tick(this.time, dt);
    this.priya.update(dt, this.camera.position);
    this.corpse?.update(dt, this.camera.position);
    this.feeds.update(dt, this.time);
  }

  /** Free everything built: the feed's targets, Priya's body, the pieces' geometry and materials, and the lights. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.feeds.dispose();
    this.priya.dispose();
    this.priya.group.removeFromParent();
    this.corpse?.dispose();
    this.corpse?.group.removeFromParent();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Line).isLine) return;
      geometries.add(mesh.geometry);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (m) materials.add(m);
    });
    // Kit materials may be cached for the next level: dispose only lets go of their GPU copies here, and their
    // textures keep their images. The scene's own surface finishes are freed with the assets.
    for (const g of geometries) g.dispose();
    for (const m of materials) {
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) (v as THREE.Texture).dispose();
      m.dispose();
    }
    for (const light of this.lights) light.dispose();
    this.scene.clear();
    this.ticks.length = 0;
  }
}
