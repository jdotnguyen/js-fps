import * as THREE from 'three';
import { makeMuzzleFlash, MUZZLE_FLASH_TIME } from '../actors/squadPistol.ts';
import type { NpcActor } from '../ai/npcActor.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

/** A rigid copy of the rifle in bind space. Share the loaded meshes' buffers and
 * textures, leaving Jay's arms, skeleton and first-person animation alone. */
export function upperRifle(model: THREE.Object3D) {
  const prop = new THREE.Group();
  prop.name = 'ud_katie_rifle';
  const art = new THREE.Group();
  const materials = new Map<THREE.Material, THREE.Material>();
  model.traverse(node => {
    // Only the three rigid parts use this material. Clone it once so Jay's
    // custom first-person blood and flashlight shaders stay on his viewmodel.
    if (!(node instanceof THREE.SkinnedMesh) || node.material.name !== 'Material') return;
    const material = materials.get(node.material) ?? node.material.clone();
    materials.set(node.material, material);
    const mesh = new THREE.Mesh(node.geometry, material);
    mesh.castShadow = true;
    art.add(mesh);
  });
  if (!art.children.length) return null;
  const bounds = new THREE.Box3().setFromObject(art);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = 0.76 / size.z;
  art.rotation.y = Math.PI;
  art.scale.setScalar(scale);
  art.position.set((bounds.min.x + bounds.max.x) / 2, -bounds.max.y + size.y * 0.25, bounds.min.z + size.z * 0.4).multiplyScalar(scale);
  const flash = makeMuzzleFlash();
  flash.position.set(0, -0.015, -0.46);
  prop.add(art, flash);
  // Only the rigid parts belong in Security. Both copies share Katie's buffers and materials.
  const stock = new THREE.Group();
  for (const side of [-1, 1]) {
    const upright = new THREE.Group();
    upright.add(art.clone());
    upright.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    upright.position.set(side * 0.263, 0.4 * size.z * scale, 0);
    stock.add(upright);
  }
  let latch: THREE.Object3D | undefined;
  function mount(room: THREE.Object3D) {
    room.getObjectByName('ud_rifle_mount')?.add(stock);
    latch = room.getObjectByName('ud_rifle_latch');
  }
  function locker(equipped: boolean, progress: number) {
    stock.visible = !equipped;
    if (latch) latch.position.y = THREE.MathUtils.lerp(1.035, 0.492,
      equipped ? 1 : THREE.MathUtils.smoothstep(progress, 0, 0.85));
  }
  const left = new THREE.Vector3();
  const right = new THREE.Vector3();
  let carrier: NpcActor | null = null;
  let aiming: SetPieceEnemy | null = null;
  let cooldown = 0;
  let flashTime = 0;

  function stow() {
    if (carrier && aiming) {
      const { handTargets } = carrier.body;
      if (handTargets.L === left) handTargets.L = null;
      if (handTargets.R === right) handTargets.R = null;
      carrier.resetPose();
      carrier.body.setHeldItem(undefined);
      carrier.turnTo(null);
    }
    flash.visible = false;
    flashTime = 0;
    aiming = null;
    prop.removeFromParent();
    carrier = null;
  }

  function update(actor: NpcActor | null, enemy: SetPieceEnemy | null, dt: number, o: UpperSession) {
    if (!enemy?.alive) enemy = null;
    if (actor !== carrier || (aiming && !enemy)) stow();
    if (!actor) return;
    carrier = actor;
    const body = actor.body;
    if (!enemy || enemy.id === 'ud_novak') {
      // Carry the rifle on the sling while searching.
      if (!prop.parent) {
        body.bones.chest.add(prop);
        prop.position.set(0, 0.015, 0.21);
        prop.rotation.set(0, Math.PI / 2, 1.03, 'ZXY');
        prop.rotateZ(Math.PI / 2);
      }
      return;
    }
    if (enemy !== aiming) {
      aiming = enemy;
      cooldown = 0.85;
      // Use the squad's braced stance and finger curls without also drawing the sidearm.
      body.setHeldItem(null);
      actor.resetPose('aim_pistol');
      body.group.add(prop);
    }
    const at = enemy.feet();
    const dx = at.x - actor.position.x;
    const dz = at.z - actor.position.z;
    const angle = Math.atan2(-dx, -dz) - body.heading;
    const distance = Math.hypot(dx, dz);
    cooldown -= dt;
    flashTime -= dt;
    flash.visible = flashTime > 0;
    prop.position.set(0.105, 1.37, -0.33 + (flash.visible ? 0.025 : 0));
    prop.rotation.set(Math.atan2(at.y - actor.position.y - 0.12, distance), Math.atan2(0.105, distance), 0, 'YXZ');
    body.handTargets.R = prop.localToWorld(right.set(0.025, -0.055, 0.075));
    body.handTargets.L = prop.localToWorld(left.set(-0.045, -0.02, -0.21));
    if (cooldown > 0 || Math.cos(angle) < 0.985 || body.speed > 0.1) return;
    // Hold fire when Jay steps between her and the pursuer.
    const px = o.player.body.x - actor.position.x;
    const pz = o.player.body.z - actor.position.z;
    const along = px * dx + pz * dz;
    if (along > 0 && along < distance * distance && Math.abs(px * dz - pz * dx) < 0.38 * distance) return;
    cooldown = 0.65;
    flashTime = MUZZLE_FLASH_TIME;
    flash.visible = true;
    o.sound('rifleShot', actor.position);
    o.assistGuard(enemy.id, 32);
  }
  return {
    update, stow, prop, mount, locker,
    dispose() {
      stock.removeFromParent();
      stow();
      for (const material of materials.values()) material.dispose();
    },
  };
}
