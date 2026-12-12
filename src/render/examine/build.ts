/**
 * Examinable object models (change `examine-objects` D1, D2, D6): an object id to a three.js model with one named node
 * per part at its rest pose, a shared animator that eases each part toward its logical state using the motion in the
 * object's definition, the object's own faint light, its notice faces, and a `dispose()` that frees everything it made.
 *
 * Motion, in the part node's parent space (object space for top-level parts):
 * - press: sinks `travel` along `axis` (a latch stays down; a spring press is shown by `pulse()`),
 * - twist: turns 360 / notches degrees per notch about `axis` through the node's origin, the short way round,
 * - slide: runs `travel` along `axis`,
 * - hinge: swings `angle` degrees about `axis` through the node's origin (the builder puts the node on the hinge line),
 * - take: lifts `travel` along `axis`, then hides (unless the builder keeps it, as the padlock's shackle).
 */
import * as THREE from 'three';
import { EXAMINE_OBJECTS } from '../../data/examine/index.ts';
import type { ExamineObjectDef, ExaminePart } from '../../data/types/examine.ts';
import { loadPhotoTextures } from '../textures.ts';
import { PHOTO_SLOTS } from '../tex/manifest.ts';
import { EXAMINE_TEXTURE_SLOTS, ExamineKit, type ExamineTextures, type ObjectRig } from './kit.ts';
import { EXAMINE_BUILDERS } from './objects/index.ts';

export { EXAMINE_TEXTURE_SLOTS, type ExamineTextures } from './kit.ts';

/** What the animator reads each frame; `ExamineLogic` fits it. */
export interface ExamineView {
  state(part: string): number;
  visible(part: string): boolean;
}

/** A notice part's face, in object space, for the controller's facing test (D9). */
export interface ExamineNoticeFace {
  part: string;
  /** Outward unit normal (the definition's `face`). */
  normal: THREE.Vector3;
  /** A point on the face, for a debug marker or a facing ray. */
  centre: THREE.Vector3;
  /** Degrees off the camera axis the face may be. */
  cone: number;
  /** Dialogue line id. */
  line: string;
}

export interface ExamineModel {
  readonly def: ExamineObjectDef;
  /** Add this to the held slot: it holds `object` and `light` and does not turn. */
  readonly group: THREE.Group;
  /** The object; the controller turns this (a trackball about its own centre). Its parts are named descendants. */
  readonly object: THREE.Group;
  /** The object's own faint light (D1), fixed beside the eye in `group` so turning the object moves its highlights. The
   *  caller puts it on the viewmodel layer. */
  readonly light: THREE.PointLight;
  /** Part id to its node, for every part but notices. */
  readonly parts: ReadonlyMap<string, THREE.Object3D>;
  readonly notices: readonly ExamineNoticeFace[];
  /** Radius of the object's bounding sphere about its centre (metres). */
  readonly radius: number;
  /** The part a raycast hit belongs to (the nearest named part above the mesh), or null for the body. */
  partOf(hit: THREE.Object3D): string | null;
  /** The meshes that belong to a part (not its child parts), e.g. for a rim on the targeted part. */
  meshesOf(part: string): readonly THREE.Mesh[];
  /** Eases every part toward the view's states; call once per frame. */
  animate(view: ExamineView, dt: number): void;
  /** Puts every part straight at the view's states (on raising the object, after a restore). */
  snap(view: ExamineView): void;
  /** Shows a spring press sinking and coming back up. */
  pulse(part: string): void;
  /** Triangles drawn (every mesh, visible or not). */
  triangles(): number;
  /** Frees every geometry, material, texture and canvas the model made (photo textures passed in stay the caller's). */
  dispose(): void;
}

/** Seconds of the ease's time constant (settles in about 0.15 s, D2); a take lifts a little slower so it reads. */
const TAU = 0.045;
const TAU_TAKE = 0.07;
/** A taken part hides once it has lifted this far along its travel. */
const TAKE_HIDE = 0.96;

/** The object's light: warm-neutral, faint, about a hand above-left of the object toward the eye (tuned in the sandbox). */
export const EXAMINE_LIGHT = { color: 0xfff1e2, intensity: 0.32, distance: 1.1, decay: 2, offset: [-0.13, 0.16, 0.24] as const };

interface PartAnim {
  def: ExaminePart;
  node: THREE.Object3D;
  restPos: THREE.Vector3;
  restQuat: THREE.Quaternion;
  axis: THREE.Vector3;
  /** Shown value: press/slide/hinge/take 0..1, twist in notches (continuous, not wrapped). */
  value: number;
  goal: number;
  stay: boolean;
  pulsing: boolean;
  meshes: THREE.Mesh[];
}

const _q = new THREE.Quaternion();

function applyPose(a: PartAnim): void {
  const p = a.def;
  a.node.position.copy(a.restPos);
  a.node.quaternion.copy(a.restQuat);
  switch (p.kind) {
    case 'press':
    case 'slide':
    case 'take':
      a.node.position.addScaledVector(a.axis, (p.travel ?? 0) * a.value);
      break;
    case 'hinge':
      a.node.quaternion.premultiply(_q.setFromAxisAngle(a.axis, THREE.MathUtils.degToRad(p.angle ?? 0) * a.value));
      break;
    case 'twist':
      a.node.quaternion.premultiply(_q.setFromAxisAngle(a.axis, ((Math.PI * 2) / (p.notches as number)) * a.value));
      break;
    case 'notice':
      break;
  }
}

/** Twist goal: the continuous notch nearest `current` that reads `state` (so 9 -> 0 turns one notch forward). */
function twistGoal(current: number, state: number, notches: number): number {
  let d = (state - current) % notches;
  if (d > notches / 2) d -= notches;
  if (d <= -notches / 2) d += notches;
  return current + d;
}

/** Builds the model of a definition; `textures` are the photo sets to draw from (missing slots use flat fallbacks). */
export function buildExamineModel(def: ExamineObjectDef, textures: ExamineTextures = {}): ExamineModel {
  const builder = EXAMINE_BUILDERS[def.id];
  if (builder === undefined) throw new Error(`examine object "${def.id}" has no model builder in render/examine/objects/`);
  const kit = new ExamineKit(textures, def.id);
  const object = new THREE.Group();
  object.name = def.id;
  let rig: ObjectRig;
  try {
    rig = builder(kit, object, def);
  } catch (err) {
    kit.dispose();
    throw err;
  }

  const anims = new Map<string, PartAnim>();
  for (const p of def.parts) {
    if (p.kind === 'notice') continue;
    const r = rig.parts[p.id];
    if (r === undefined) {
      kit.dispose();
      throw new Error(`examine object "${def.id}": its model has no node for part "${p.id}"`);
    }
    r.node.name = p.id;
    const axis = new THREE.Vector3(...(p.axis ?? [0, 1, 0])).normalize();
    anims.set(p.id, {
      def: p,
      node: r.node,
      restPos: r.node.position.clone(),
      restQuat: r.node.quaternion.clone(),
      axis,
      value: 0,
      goal: 0,
      stay: r.stay === true,
      pulsing: false,
      meshes: [],
    });
  }
  for (const id of Object.keys(rig.parts)) {
    if (!anims.has(id)) {
      kit.dispose();
      throw new Error(`examine object "${def.id}": its model names part "${id}", which the definition does not have`);
    }
  }

  // Each mesh belongs to its nearest part node; tag it for raycasts and rims.
  const nodeToPart = new Map<THREE.Object3D, string>();
  for (const [id, a] of anims) nodeToPart.set(a.node, id);
  const nearestPart = (o: THREE.Object3D | null): string | null => {
    for (let at = o; at !== null && at !== object; at = at.parent) {
      const id = nodeToPart.get(at);
      if (id !== undefined) return id;
    }
    return null;
  };
  object.traverse((o) => {
    o.frustumCulled = false;
    if (!(o instanceof THREE.Mesh)) return;
    const id = nearestPart(o);
    o.userData.examinePart = id;
    if (id !== null) (anims.get(id) as PartAnim).meshes.push(o);
  });

  // Centre the object on its bounding sphere so the trackball turns it about its middle.
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const centre = sphere.center.clone();
  for (const child of object.children) child.position.sub(centre);
  for (const a of anims.values()) if (a.node.parent === object) a.restPos.sub(centre);

  const notices: ExamineNoticeFace[] = def.parts
    .filter((p) => p.kind === 'notice')
    .map((p) => {
      const normal = new THREE.Vector3(...(p.face as [number, number, number])).normalize();
      const at = rig.notices?.[p.id];
      const point = at !== undefined ? at.clone().sub(centre) : normal.clone().multiplyScalar(sphere.radius * 0.8);
      return { part: p.id, normal, centre: point, cone: p.cone as number, line: p.line as string };
    });

  const group = new THREE.Group();
  group.name = `examine_${def.id}`;
  group.add(object);
  const light = new THREE.PointLight(EXAMINE_LIGHT.color, EXAMINE_LIGHT.intensity, EXAMINE_LIGHT.distance, EXAMINE_LIGHT.decay);
  light.name = `examine_${def.id}_light`;
  light.castShadow = false;
  light.position.set(...EXAMINE_LIGHT.offset);
  group.add(light);

  const setGoals = (view: ExamineView): void => {
    for (const [id, a] of anims) {
      const state = view.state(id);
      if (a.def.kind === 'twist') a.goal = twistGoal(a.goal, state, a.def.notches as number);
      else if (a.def.kind === 'press' && a.def.latch !== true) a.goal = a.pulsing ? 1 : 0;
      else a.goal = state;
    }
  };
  const setVisible = (view: ExamineView, a: PartAnim, id: string): void => {
    if (a.def.kind === 'take' && view.state(id) === 1) a.node.visible = a.stay || a.value < TAKE_HIDE;
    else a.node.visible = view.visible(id);
  };

  let disposed = false;
  return {
    def,
    group,
    object,
    light,
    parts: new Map([...anims].map(([id, a]) => [id, a.node])),
    notices,
    radius: sphere.radius,
    partOf: (hit) => nearestPart(hit),
    meshesOf: (part) => anims.get(part)?.meshes ?? [],
    animate(view, dt) {
      setGoals(view);
      for (const [id, a] of anims) {
        const tau = a.def.kind === 'take' ? TAU_TAKE : TAU;
        const k = 1 - Math.exp(-Math.max(0, dt) / tau);
        a.value += (a.goal - a.value) * k;
        if (Math.abs(a.goal - a.value) < 1e-3) a.value = a.goal;
        if (a.pulsing && a.value > 0.95) a.pulsing = false;
        if (a.def.kind === 'twist' && a.value === a.goal) {
          // Keep the continuous value small once settled.
          const n = a.def.notches as number;
          const wrapped = ((a.value % n) + n) % n;
          a.value = wrapped;
          a.goal = wrapped;
        }
        applyPose(a);
        setVisible(view, a, id);
      }
    },
    snap(view) {
      for (const a of anims.values()) {
        a.pulsing = false;
        a.goal = 0;
        a.value = 0;
      }
      setGoals(view);
      for (const [id, a] of anims) {
        a.value = a.goal;
        applyPose(a);
        setVisible(view, a, id);
      }
    },
    pulse(part) {
      const a = anims.get(part);
      if (a !== undefined && a.def.kind === 'press' && a.def.latch !== true) a.pulsing = true;
    },
    triangles() {
      let n = 0;
      object.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        n += (g.index !== null ? g.index.count : g.getAttribute('position').count) / 3;
      });
      return n;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      kit.dispose();
      light.dispose();
      group.clear();
    },
  };
}

/** Builds an object by id from `data/examine/`. */
export function buildExamineObject(id: string, textures: ExamineTextures = {}): ExamineModel {
  const def = EXAMINE_OBJECTS[id];
  if (def === undefined) throw new Error(`no examine object "${id}"`);
  return buildExamineModel(def, textures);
}

/** Loads the photo slots the objects draw from; a slot that fails is left out (its fallback is drawn). */
export async function loadExamineTextures(baseUrl: string, anisotropy = 8): Promise<ExamineTextures> {
  const out: ExamineTextures = {};
  await Promise.all(
    EXAMINE_TEXTURE_SLOTS.map(async (slot) => {
      try {
        out[slot] = await loadPhotoTextures(PHOTO_SLOTS[slot], baseUrl, anisotropy);
      } catch (err) {
        console.warn(`[examine] texture '${slot}' failed to load; drawing its fallback`, err);
      }
    }),
  );
  return out;
}

/** Frees textures from `loadExamineTextures` (only once no model built from them is drawn). */
export function disposeExamineTextures(textures: ExamineTextures): void {
  for (const set of Object.values(textures)) {
    if (set === undefined) continue;
    for (const t of [set.map, set.normalMap, set.orm]) {
      const img = t.image as { close?: () => void } | null;
      if (img !== null && typeof img.close === 'function') img.close();
      t.dispose();
    }
  }
}
