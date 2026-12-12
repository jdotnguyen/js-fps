/**
 * The held examined object on the three.js side (change `examine-objects` D1, D3-D5, D9): builds the model, hands it to
 * the viewmodel's examine slot, turns it as a damped trackball, casts the centre ray at its parts, tests notice faces
 * against the camera, and draws the rim and glint. `ExamineController` drives it through `ExamineStage`.
 *
 * The models and their builder load on first use (or `preload()`), so they stay out of the session's own chunk.
 */
import * as THREE from 'three';
import type { ExamineStage, ExamineStageView } from '../../game/examine/controller.ts';
import { pickNearest, type PickHit, type PickPoint } from '../../game/examine/pick.ts';
import type { HeldExamine } from '../viewmodel/viewmodel.ts';
import type { ExamineModel, ExamineTextures } from './build.ts';
import { examineFit } from './fit.ts';
import { ExamineRim, RIM_TAG } from './rim.ts';

export interface ExamineHeldDeps {
  camera: THREE.PerspectiveCamera;
  /** The viewmodel's examine slot. */
  viewmodel: {
    setHeldExamine(hold: HeldExamine | null, instant?: boolean): void;
    readonly examineRaised: number;
  };
  /** Where the photo textures load from (`import.meta.env.BASE_URL`) and their anisotropy. */
  baseUrl: string;
  anisotropy?: number;
  /** Turn rate scale (the mouse sensitivity setting) and whether vertical look is inverted. */
  look?: () => { sensitivity: number; invertY: boolean };
}

/** Radians per look pixel at sensitivity 1: about three times the view's own, so a short swipe turns the object over. */
export const TURN_PER_PIXEL = 0.0065;
/** Seconds of the turn's damping (light: it follows the hand closely). */
const TURN_TAU = 0.045;
/** The light reaches this many fit radii past the object's centre, so it lights the object and next to nothing behind it. */
const LIGHT_REACH = 2.5;
/** three.js's range window on a point light at distance `d` with range `range`. */
const lightWindow = (d: number, range: number): number => Math.max(0, 1 - (d / range) ** 4) ** 2;

const _q = new THREE.Quaternion();
const _n = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const _ndc = new THREE.Vector2();
const _p = new THREE.Vector3();
const _c = new THREE.Vector3();
const _h = new THREE.Vector3();
const _w = new THREE.Vector3();
/** Where on a mesh's bounds the magnetism samples (D4): its centre and six points part way out along its own axes. */
const SAMPLE_INSET = 0.35;
const SAMPLES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
];

export class ExamineHeld implements ExamineStage {
  private readonly d: ExamineHeldDeps;
  private lib: typeof import('./build.ts') | null = null;
  private textures: ExamineTextures | null = null;
  private loading: Promise<ExamineTextures> | null = null;
  private model: ExamineModel | null = null;
  /** The object asked for while its textures load. */
  private pending: { object: string; view: ExamineStageView } | null = null;
  private hold: HeldExamine | null = null;
  private readonly rim = new ExamineRim();
  private readonly ray = new THREE.Raycaster();
  private readonly pickable: THREE.Mesh[] = [];
  /** Turn still to apply (radians about the camera's up and right). */
  private yaw = 0;
  private pitch = 0;
  private time = 0;
  private disposed = false;

  constructor(deps: ExamineHeldDeps) {
    this.d = deps;
  }

  /** Load the builder and the photo textures ahead of the first use (a level with examinables). */
  preload(): Promise<ExamineTextures> {
    this.loading ??= import('./build.ts').then(async (lib) => {
      const t = await lib.loadExamineTextures(this.d.baseUrl, this.d.anisotropy ?? 8);
      if (this.disposed) {
        lib.disposeExamineTextures(t);
        return {};
      }
      this.lib = lib;
      this.textures = t;
      return t;
    });
    return this.loading;
  }

  /**
   * The builder and the textures, once loaded: the level's world copies of its examinables (D10) are built from the same
   * ones, so the photo textures are in memory once. They stay this stage's (freed with it).
   */
  async library(): Promise<{ lib: typeof import('./build.ts'); textures: ExamineTextures } | null> {
    const textures = await this.preload();
    return this.lib !== null ? { lib: this.lib, textures } : null;
  }

  /** The model held (tests, the debug hook). */
  get held(): ExamineModel | null {
    return this.model;
  }

  open(object: string, view: ExamineStageView): void {
    this.dropModel(true);
    this.pending = { object, view };
    if (this.lib !== null) this.build();
    else void this.preload().then(() => this.build());
  }

  private build(): void {
    const p = this.pending;
    const lib = this.lib;
    if (p === null || lib === null || this.disposed) return;
    this.pending = null;
    const model = lib.buildExamineObject(p.object, this.textures ?? {});
    const fit = examineFit(model);
    model.snap(p.view);
    // The object's own light reaches just past its far side (D1: it lights the object, not the room).
    const { EXAMINE_LIGHT } = lib;
    const off = new THREE.Vector3(...EXAMINE_LIGHT.offset).length();
    model.light.distance = off + fit.rest * LIGHT_REACH;
    // As bright on the object as at the sandbox's range.
    model.light.intensity = EXAMINE_LIGHT.intensity * lightWindow(off, EXAMINE_LIGHT.distance) / Math.max(0.2, lightWindow(off, model.light.distance));
    this.model = model;
    this.yaw = this.pitch = 0;
    this.pickable.length = 0;
    model.object.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData[RIM_TAG] === true) return;
      const m = o.material as THREE.Material;
      // See-through panes (the ID holder's window) are looked through, not targeted.
      if (m.transparent && m.opacity < 0.5) return;
      this.pickable.push(o);
    });
    const hold: HeldExamine = { root: model.group, radius: fit.rest, reach: fit.reach, onLowered: () => this.free(model, hold) };
    this.hold = hold;
    this.d.viewmodel.setHeldExamine(hold);
  }

  close(instant: boolean): void {
    this.pending = null;
    this.dropModel(instant);
  }

  /** Lower the held model; it is freed once the viewmodel has it out of view. */
  private dropModel(instant: boolean): void {
    if (this.model === null) return;
    this.rim.clear();
    this.model = null;
    this.hold = null;
    this.pickable.length = 0;
    this.d.viewmodel.setHeldExamine(null, instant);
  }

  private free(model: ExamineModel, hold: HeldExamine): void {
    if (this.hold === hold) {
      this.hold = null;
      this.model = null;
      this.rim.clear();
    }
    model.dispose();
  }

  raised(): number {
    return this.model !== null ? this.d.viewmodel.examineRaised : 0;
  }

  turn(dx: number, dy: number): void {
    const look = this.d.look?.() ?? { sensitivity: 1, invertY: false };
    const k = TURN_PER_PIXEL * look.sensitivity;
    this.yaw += dx * k;
    this.pitch += dy * k * (look.invertY ? -1 : 1);
  }

  update(dt: number, view: ExamineStageView): void {
    this.time += dt;
    this.rim.update(this.time);
    const model = this.model;
    if (model === null) return;
    // A free trackball (D3): mouse right turns the front to the right (about the camera's up), mouse up tips it up (about
    // the camera's right), eased over TURN_TAU so a flick reads as a hand, not a snap.
    const k = 1 - Math.exp(-Math.max(0, dt) / TURN_TAU);
    const y = this.yaw * k;
    const p = this.pitch * k;
    this.yaw -= y;
    this.pitch -= p;
    if (y !== 0) model.object.quaternion.premultiply(_q.setFromAxisAngle(Y, y));
    if (p !== 0) model.object.quaternion.premultiply(_q.setFromAxisAngle(X, p));
    model.object.quaternion.normalize();
    model.animate(view, dt);
  }

  pick(actable?: (part: string) => boolean): string | null {
    const model = this.model;
    if (model === null || this.pickable.length === 0) return null;
    model.group.updateWorldMatrix(true, true);
    this.ray.near = 0;
    this.ray.far = 2;
    const shown = this.pickable.filter((m) => shownFrom(m, model.group));
    const cast = (x: number, y: number): PickHit | null => {
      this.ray.setFromCamera(_ndc.set(x, y), this.d.camera);
      const hit = this.ray.intersectObjects(shown, false)[0];
      if (hit === undefined) return null;
      const part = model.partOf(hit.object);
      if (part === null) return null;
      // The struck face's normal in world space against the ray: a face turned to the eye (D4).
      const facing = hit.face == null || _w.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).dot(this.ray.ray.direction) < 0;
      return { part, facing };
    };
    if (actable === undefined) return cast(0, 0)?.part ?? null;
    // Under the centre, else the nearest actable part in view within the reach (game/examine/pick.ts).
    const camera = this.d.camera;
    const points = function* (): Generator<PickPoint> {
      for (const mesh of shown) {
        const part = model.partOf(mesh);
        if (part === null || !actable(part)) continue;
        const geo = mesh.geometry;
        if (geo.boundingBox === null) geo.computeBoundingBox();
        const box = geo.boundingBox as THREE.Box3;
        box.getCenter(_c);
        box.getSize(_h).multiplyScalar(0.5 * SAMPLE_INSET);
        for (const [sx, sy, sz] of SAMPLES) {
          _p.set(_c.x + sx * _h.x, _c.y + sy * _h.y, _c.z + sz * _h.z).applyMatrix4(mesh.matrixWorld).project(camera);
          if (_p.z < -1 || _p.z > 1) continue;
          yield { part, x: _p.x, y: _p.y };
        }
      }
    };
    return pickNearest({ cast, points: points(), actable, aspect: camera.aspect });
  }

  facing(part: string): boolean {
    const model = this.model;
    if (model === null) return false;
    const face = model.notices.find((n) => n.part === part);
    if (face === undefined) return false;
    // The face's normal in camera space: the slot (camera-aligned but for the raise pitch and breath), then the object.
    _q.identity();
    if (model.group.parent !== null) _q.copy(model.group.parent.quaternion);
    _q.multiply(model.group.quaternion).multiply(model.object.quaternion);
    _n.copy(face.normal).applyQuaternion(_q);
    return _n.z >= Math.cos(THREE.MathUtils.degToRad(face.cone));
  }

  highlight(target: string | null, glint: string | null): void {
    const model = this.model;
    this.rim.set(model !== null ? (part) => model.meshesOf(part) : null, model !== null ? target : null, model !== null ? glint : null);
  }

  pulse(part: string): void {
    this.model?.pulse(part);
  }

  dispose(): void {
    this.disposed = true;
    this.pending = null;
    this.dropModel(true);
    this.rim.dispose();
    if (this.textures !== null) this.lib?.disposeExamineTextures(this.textures);
    this.textures = null;
  }
}

/** Every node from the mesh up to `root` is visible (hidden parts and taken ones are not targeted). */
function shownFrom(mesh: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = mesh; o !== null; o = o.parent) {
    if (!o.visible) return false;
    if (o === root) return true;
  }
  return true;
}
