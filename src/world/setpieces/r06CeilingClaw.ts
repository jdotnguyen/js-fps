import * as THREE from 'three';
import type { PreparedBodyModel } from '../../actors/bodyModel.ts';
import type { JointName } from '../../actors/skeleton.ts';
import type { EventName } from '../../core/events.ts';
import type { SetPiece, SetPieceBodyModels } from './types.ts';

/**
 * R06 entry threshold ceiling-duct claw lunge (action-flow-and-r11-climax D2).
 * Reuses the real Voss monster (`necromorph` / `lab_creature`) right arm + bone scythe blade
 * geometry and textures with zero extra lights so there is no shader-compile hitch on trigger.
 */
const ROOM = 'R06';
const EVENT = 'setpiece:r06_claw';
const MODEL_ID = 'necromorph';
const DUCT_POS: readonly [number, number, number] = [0, 3.45, 29.0];
const ARM_SCALE = 1.32;
/** Parked high above the ceiling slab while idle (stays `visible = true` so its shader is already warm). */
const PARKED_Y = 2.05;

const LUNGE_END = 0.16;
const SWIPE_END = 0.72;
const RETRACT_END = 1.08;

interface ClawRig {
  upper: THREE.Group;
  forearm: THREE.Group;
  hand: THREE.Group;
  ownedGeometries: THREE.BufferGeometry[];
  ownedMaterials: THREE.Material[];
}

function buildFallbackRig(): ClawRig {
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const flesh = new THREE.MeshStandardMaterial({ color: 0x3b181a, roughness: 0.45, metalness: 0.08, emissive: 0x180909, emissiveIntensity: 0.3 });
  const bone = new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 0.35, metalness: 0.1, emissive: 0x241a14, emissiveIntensity: 0.35 });
  ownedMaterials.push(flesh, bone);

  const upper = new THREE.Group();
  const upperGeo = new THREE.CylinderGeometry(0.11, 0.085, 0.34, 8);
  ownedGeometries.push(upperGeo);
  const upperMesh = new THREE.Mesh(upperGeo, flesh);
  upperMesh.position.set(0, -0.17, 0);
  upper.add(upperMesh);

  const forearm = new THREE.Group();
  forearm.position.set(0.016, -0.268, 0);
  const foreGeo = new THREE.CylinderGeometry(0.08, 0.06, 0.50, 8);
  ownedGeometries.push(foreGeo);
  const foreMesh = new THREE.Mesh(foreGeo, flesh);
  foreMesh.position.set(0, -0.25, 0);
  forearm.add(foreMesh);
  upper.add(forearm);

  const hand = new THREE.Group();
  hand.position.set(0.029, -0.478, 0);
  const bladeGeo = new THREE.ConeGeometry(0.05, 0.62, 6);
  ownedGeometries.push(bladeGeo);
  const bladeMesh = new THREE.Mesh(bladeGeo, bone);
  bladeMesh.position.set(-0.04, -0.31, -0.03);
  bladeMesh.rotation.set(Math.PI - 0.1, 0, -0.18);
  hand.add(bladeMesh);
  forearm.add(hand);

  return { upper, forearm, hand, ownedGeometries, ownedMaterials };
}

/** Build the hierarchical right arm (`upperArm_R -> foreArm_R -> hand_R`) directly from the loaded Voss creature model. */
function buildCreatureArmRig(model: PreparedBodyModel): ClawRig | null {
  const byJoint = (joint: JointName) => model.parts.filter((p) => p.joint === joint);
  const upperParts = byJoint('upperArm_R');
  const foreParts = byJoint('foreArm_R');
  const handParts = byJoint('hand_R');
  if (upperParts.length === 0 || foreParts.length === 0 || handParts.length === 0) return null;

  const ownedMaterials: THREE.Material[] = [];
  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const matFor = (surfaceKey: string): THREE.MeshStandardMaterial => {
    const cached = matCache.get(surfaceKey);
    if (cached) return cached;
    const s = model.surfaces[surfaceKey];
    const mat = new THREE.MeshStandardMaterial({
      color: s ? s.color.clone() : new THREE.Color(0xb8a89a),
      map: s?.map ?? null,
      normalMap: s?.normalMap ?? null,
      roughness: s ? Math.min(0.65, s.roughness) : 0.45,
      metalness: 0.06,
      alphaTest: s?.alphaTest ?? 0,
      side: s?.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      // Subtle warm wet-flesh lift so the arm and pale bone blade read clearly in backup light without adding any PointLight.
      emissive: new THREE.Color(0x22100e),
      emissiveIntensity: 0.35,
    });
    matCache.set(surfaceKey, mat);
    ownedMaterials.push(mat);
    return mat;
  };

  const attachParts = (group: THREE.Group, parts: PreparedBodyModel['parts']): void => {
    for (const part of parts) {
      // Shared geometry from BodyModelLibrary (do NOT dispose in this setpiece).
      const mesh = new THREE.Mesh(part.geometry, matFor(part.surface));
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  const upper = new THREE.Group();
  upper.name = 'r06-voss-upperArm-R';
  attachParts(upper, upperParts);

  const foreOff = model.jointOffsets['foreArm_R'];
  const forearm = new THREE.Group();
  forearm.name = 'r06-voss-foreArm-R';
  forearm.position.set(foreOff[0], foreOff[1], foreOff[2]);
  attachParts(forearm, foreParts);
  upper.add(forearm);

  const handOff = model.jointOffsets['hand_R'];
  const hand = new THREE.Group();
  hand.name = 'r06-voss-hand-R';
  hand.position.set(handOff[0], handOff[1], handOff[2]);
  attachParts(hand, handParts);
  forearm.add(hand);

  return { upper, forearm, hand, ownedGeometries: [], ownedMaterials };
}

function disposeRig(rig: ClawRig): void {
  for (const g of rig.ownedGeometries) g.dispose();
  for (const m of rig.ownedMaterials) m.dispose();
}

/**
 * R06 entry threshold ambush: Voss's mutated blade-creature arm plunges straight down out of `r06_entry_vent`
 * into eye height when `setpiece:r06_claw` fires, slashes its bone scythe wide across center-frame,
 * and violently yanks back up into the duct.
 */
export const r06CeilingClaw: SetPiece = {
  id: 'r06CeilingClaw',
  attach(level) {
    const room = level.roomGroup(ROOM);
    if (!room) return null;

    const root = new THREE.Group();
    root.name = 'r06-ceiling-claw';
    root.position.set(DUCT_POS[0], DUCT_POS[1], DUCT_POS[2]);
    // Always visible (parked high above the ceiling slab when idle) so WebGL compiles its shader at load, never mid-ambush.
    root.visible = true;
    room.add(root);

    const arm = new THREE.Group();
    arm.scale.setScalar(ARM_SCALE);
    root.add(arm);

    let rig: ClawRig = buildFallbackRig();
    arm.add(rig.upper);

    let active = false;
    let elapsed = 0;

    const park = (): void => {
      arm.position.set(0, PARKED_Y, 0);
      arm.rotation.set(0, 0, 0);
      rig.upper.rotation.set(0, 0, 0);
      rig.forearm.rotation.set(0, 0, 0);
      rig.hand.rotation.set(0, 0, 0);
    };

    const reset = (): void => {
      active = false;
      elapsed = 0;
      park();
    };
    reset();

    const mountBodyModels = (models: SetPieceBodyModels): void => {
      const prepared = models.get(MODEL_ID);
      if (!prepared) return;
      const next = buildCreatureArmRig(prepared);
      if (!next) return;
      arm.remove(rig.upper);
      disposeRig(rig);
      rig = next;
      arm.add(rig.upper);
      if (!active) park();
    };

    const trigger = (): void => {
      active = true;
      elapsed = 0;
      arm.position.set(0.28, 1.85, -0.08);
      arm.rotation.set(-0.1, 0, -0.35);
      rig.forearm.rotation.set(0.35, 0, 0.15);
      rig.hand.rotation.set(-0.2, 0, -0.15);
      level.events.emit('light:sparks', { x: DUCT_POS[0], y: DUCT_POS[1] - 0.1, z: DUCT_POS[2], strong: true });
    };

    const off = level.events.on(EVENT as EventName, trigger as never);

    return {
      setBodyModels: mountBodyModels,
      update(dt: number) {
        if (!active) return;
        elapsed += dt;

        if (elapsed <= LUNGE_END) {
          const u = elapsed / LUNGE_END;
          const ease = 1 - (1 - u) * (1 - u);
          // Plunge straight out of the ruptured ceiling duct so the forearm and curved bone scythe drop into eye level.
          arm.position.set(0.32 * ease, 1.85 - ease * 2.0, -0.45 * ease);
          arm.rotation.set(-0.08 - ease * 0.18, -0.15 * ease, -0.35 + ease * 0.08);
          // Elbow whips open as it drops, angling the blade forward toward the player.
          rig.forearm.rotation.set(0.35 - ease * 0.25, 0, 0.15 - ease * 0.1);
          rig.hand.rotation.set(-0.2 + ease * 0.35, 0.1 * ease, -0.12);
        } else if (elapsed <= SWIPE_END) {
          const u = (elapsed - LUNGE_END) / (SWIPE_END - LUNGE_END);
          const ease = u * u * (3 - 2 * u);
          const arc = Math.sin(u * Math.PI);
          // Wide vicious scythe slash from right to left across center-frame.
          arm.position.set(0.32 - ease * 0.72, -0.15 - arc * 0.14, -0.45 - arc * 0.38);
          arm.rotation.set(-0.26 + ease * 0.34, -0.15 + ease * 0.65, -0.27 + ease * 0.68);
          rig.forearm.rotation.set(0.10 + arc * 0.38, -0.15 * ease, 0.05 - ease * 0.25);
          rig.hand.rotation.set(0.15 + arc * 0.28, 0.1 + ease * 0.25, -0.12 + ease * 0.32);
        } else if (elapsed <= RETRACT_END) {
          const u = (elapsed - SWIPE_END) / (RETRACT_END - SWIPE_END);
          const ease = u * u;
          // Yank violently back up into the dark duct cavity.
          arm.position.set(-0.40 * (1 - ease), -0.15 + ease * (PARKED_Y + 0.15), -0.45 * (1 - ease));
          arm.rotation.set(0.08 * (1 - ease), 0.50 * (1 - ease), 0.41 * (1 - ease));
          rig.forearm.rotation.set(0.10 + ease * 0.45, -0.15 * (1 - ease), -0.20 * (1 - ease));
          rig.hand.rotation.set(0.15 * (1 - ease), 0.35 * (1 - ease), 0.20 * (1 - ease));
        } else {
          reset();
        }
      },
      reset,
      dispose() {
        off();
        room.remove(root);
        disposeRig(rig);
      },
    };
  },
};
