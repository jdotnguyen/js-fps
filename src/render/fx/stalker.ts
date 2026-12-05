import * as THREE from 'three';
import type { LimbKind } from '../../actors/creature/gait.ts';
import { HybridGait, type BlowKind, type StalkerCue, type SwingArm } from '../../actors/creature/hybridGait.ts';
import type { LimbSide } from '../../actors/creature/limbIk.ts';
import type { CreatureRig } from '../../actors/creature/rig.ts';
import { SequencePlayer } from '../../actors/creature/sequences.ts';
import { createStalkerRig, STALKER_DEF, STALKER_POSES } from '../../actors/creature/stalker.ts';

/**
 * The blind, jawless Stalker creature (Episode 2 Port Wing mini-boss; openspec rig-stalker D5, D6).
 * Loaded on `public/assets/models/infected/rusher.glb` directly in its bind pose via `CreatureRig`, scaled to
 * `STALKER_DEF.height` metres in `standing_prowl`, and driven by `HybridGait` (`prowl`, `coil`, `bound`, `sweep`, `search`,
 * `charge`, and scripted moves: `move`, `lunge`, `shoulderCharge`).
 */

export const STALKER_URL = STALKER_DEF.model;

export type StalkerModelLoader = (url: string) => Promise<{ scene: THREE.Object3D }>;

const gltfLoader: StalkerModelLoader = async (url) => {
  const { createGltfLoader } = await import('../gltf.ts');
  return (await createGltfLoader()).loadAsync(url);
};

export class Stalker {
  readonly root: THREE.Group;
  readonly rig: CreatureRig;
  readonly gait: HybridGait;
  readonly acts: SequencePlayer;
  /** Called on each foot or right-hand touchdown. */
  onFootfall: ((side: LimbSide, kind: LimbKind, at: THREE.Vector3) => void) | null = null;
  /** Called on movement/action cues (`coil`, `bound`, `sweep`, `armSwing`, `snap`, `search`, `charge`, `lunge`, `strike`). */
  onCue: ((cue: StalkerCue, at: THREE.Vector3) => void) | null = null;
  /** Called once per blow a move lands: a lunge's strike (the claw hand) or a shoulder-charge's impact (the lead shoulder). */
  onBlow: ((kind: BlowKind, at: THREE.Vector3) => void) | null = null;
  /** Called mid-arc on each claw swing of a flail, with the claw and the swing's direction (stalker-weight-and-clearance D5). */
  onSwing: ((arm: SwingArm, claw: THREE.Vector3, dir: THREE.Vector3) => void) | null = null;
  /**
   * A kill holds the body (stalker-motion-and-kills D8): its own controller (`FreightHunter`) gives no orders while this is
   * set, but still calls `update`.
   */
  busy = false;
  /**
   * Runs at the start of every `update` (the kill adapter's walking, turning and looking, D5), and `late` after the gait
   * and before the rig solves (a held claw's reach, which the gait's own arm handling would otherwise undo).
   */
  driver: { update(dt: number): void; late?(dt: number): void } | null = null;

  constructor(scene: THREE.Object3D) {
    scene.updateMatrixWorld(true);
    this.rig = createStalkerRig(scene);
    this.rig.setPose(STALKER_DEF.heightPose);
    this.rig.update(0);
    const box = new THREE.Box3();
    scene.traverse((c) => {
      if (!(c instanceof THREE.Mesh)) return;
      c.frustumCulled = false;
      c.castShadow = true;
      c.receiveShadow = true;
      if (c instanceof THREE.SkinnedMesh) {
        const v = new THREE.Vector3();
        const count = c.geometry.attributes.position!.count;
        for (let i = 0; i < count; i++) {
          c.getVertexPosition(i, v);
          v.applyMatrix4(c.matrixWorld);
          box.expandByPoint(v);
        }
      } else {
        box.expandByObject(c);
      }
    });
    const scale = STALKER_DEF.height / Math.max(0.01, box.max.y - box.min.y);
    // Center horizontally on the standing feet midpoint (not the bounding box, which the 1.28 m right arm skews).
    const footL = this.rig.limb('leg.L').contactPoint(new THREE.Vector3());
    const footR = this.rig.limb('leg.R').contactPoint(new THREE.Vector3());
    const midX = (footL.x + footR.x) * 0.5;
    const midZ = (footL.z + footR.z) * 0.5;
    scene.scale.setScalar(scale);
    scene.position.set(-midX * scale, -box.min.y * scale, -midZ * scale);
    this.root = new THREE.Group();
    this.root.name = 'stalker';
    this.root.add(scene);
    this.root.updateMatrixWorld(true);
    this.rig.setPose(STALKER_DEF.standPose ?? null);
    this.rig.resetSprings();
    this.rig.update(0);
    this.gait = new HybridGait(this.rig, this.root);
    this.gait.onTouchdown = (side, at, kind) => this.onFootfall?.(side, kind, at);
    this.gait.onCue = (cue, at) => this.onCue?.(cue, at);
    this.gait.onBlow = (kind, at) => this.onBlow?.(kind, at);
    this.gait.onSwing = (arm, claw, dir) => this.onSwing?.(arm, claw, dir);
    this.acts = new SequencePlayer(this.rig, STALKER_POSES);
    this.gait.acts = this.acts;
  }

  act(sequence: string): void {
    this.acts.play(sequence);
  }

  update(dt: number): void {
    this.driver?.update(dt);
    this.acts.update(dt);
    this.gait.update(dt);
    this.driver?.late?.(dt);
    this.rig.update(dt);
    this.gait.postUpdate();
  }

  dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    const skeletons = new Set<THREE.Skeleton>();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      geometries.add(o.geometry);
      if (o instanceof THREE.SkinnedMesh) skeletons.add(o.skeleton);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        materials.add(m);
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) textures.add(value);
      }
    });
    for (const g of geometries) g.dispose();
    for (const s of skeletons) s.dispose();
    for (const t of textures) t.dispose();
    for (const m of materials) m.dispose();
    this.root.removeFromParent();
  }
}

/** Load and prepare the Stalker, or null (with a warning) when its model cannot be loaded. */
export async function loadStalker(baseUrl = '/', load: StalkerModelLoader = gltfLoader): Promise<Stalker | null> {
  const url = baseUrl.replace(/\/?$/, '/') + STALKER_URL;
  try {
    return new Stalker((await load(url)).scene);
  } catch (err) {
    console.warn(`[stalker] failed to load ${STALKER_URL}`, err);
    return null;
  }
}
