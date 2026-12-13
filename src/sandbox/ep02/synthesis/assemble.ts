import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { entrance, lab, spine } from '../../../data/episodes/ep02/studies/synthesis/room.ts';
import { type Materials } from '../../../render/materials.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { CollisionWorld } from '../../../world/collision.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { at } from '../../../world/kit/geom.ts';
import { buildDoor } from '../../../world/kit/doors.ts';
import { colliderAo } from '../../../world/kit/colliderAo.ts';
import { AoMergeBuilder, withVertexColors } from '../../../world/kit/merge.ts';
import { transformBox, type BoxSpec } from '../../../world/kit/types.ts';

export function assemble(scene: THREE.Scene, m: Materials) {
  const registry = new KitRegistry({ glb: {} });
  const solids = new CollisionWorld();
  const blocks: BoxSpec[] = [];
  const lamps: { light: THREE.PointLight | THREE.SpotLight; color: number; power: number }[] = [];
  const bulbs = new Map<THREE.MeshStandardMaterial, number>();
  const finishes = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const ticks: ((t: number, dt: number) => void)[] = [];
  const ambient = new THREE.HemisphereLight(0xfff4e5, 0xb0a099);
  scene.add(ambient);
  let breached = false;
  m.glass.opacity = 0.069;
  m.glass.envMapIntensity = 0.53;
  m.glass.roughness = 0.22;
  // Satin finish on the work surfaces, local to this sandbox.
  const brushed = m.steelBrushed.clone();
  brushed.metalness = 0.32;
  brushed.roughness = 0.46;
  brushed.color.setHex(0xfff9ed);
  const benchKit = { ...m, steelBrushed: brushed };
  const door = buildDoor('glass_slide', 3.6, () => breached ? 'locked' : 'open',
    new Rng('D_W2_W3'), m, { front: 'dock', back: 'dock' });
  ticks.push(time => door.tick(time));
  const pivot = at(...entrance.pos, 0, THREE.MathUtils.degToRad(entrance.rot!));
  const closed = transformBox(door.closedBox, pivot);
  door.frame.object.add(door.leaves);
  door.frame.object.applyMatrix4(pivot);
  scene.add(door.frame.object);
  for (const box of door.frame.colliders) blocks.push(transformBox(box, pivot));

  function lamp(pos: THREE.Vector3, color: number, power: number, radius: number, shadows = false) {
    const light = shadows ? new THREE.SpotLight(color, power, radius, 1.18, 0.72)
      : new THREE.PointLight(color, power, radius);
    if (light instanceof THREE.SpotLight) {
      light.target.position.copy(pos).y = 0;
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.normalBias = 0.008;
      scene.add(light.target);
    }
    light.position.copy(pos);
    scene.add(light);
    lamps.push({ light, color, power });
  }

  for (const pieces of [lab, spine]) {
    const merge = new AoMergeBuilder();
    for (const { kit, pos, rot, params } of pieces) {
      const part = registry.create(kit, params ?? {}, new Rng(kit + pos.join('/')), kit.startsWith('synthesis_') ? benchKit : m);
      const matrix = at(...pos, 0, THREE.MathUtils.degToRad(rot ?? 0));
      part.object.applyMatrix4(matrix);
      for (const box of part.colliders) {
        const bounds = transformBox(box, matrix);
        solids.add(bounds, kit);
        blocks.push(bounds);
      }
      for (const slot of part.lightSlots) {
        const point = new THREE.Vector3(...slot.pos).applyMatrix4(matrix);
        if (slot.emissive) {
          const bulb = withVertexColors(slot.emissive) as THREE.MeshStandardMaterial;
          bulbs.set(bulb, bulb.emissiveIntensity);
        }
        if (kit === 'synthesis_island') lamp(point, 0xffbb61, 0.43, 1.43);
        else if (kit === 'synthesis_hood') lamp(point, 0xffbf83, 1.6, 2.08);
        else if (kit === 'synthesis_alcove') lamp(point.add(new THREE.Vector3(-0.08, 0, -0.94)), 0xffce99, 1.13, 2.4);
        else if (pieces === spine) {
          if (slot.kind === 'wall') lamp(point, 0xff9e51, 2.5, 3.7);
          else if (pos[2] === 76 || pos[2] === 80) lamp(point, 0xffc382, 9, 8.3);
        } else if (pos[0] === 94.8 || pos[0] === 100) {
          lamp(point, 0xffe5c8, 13, 6.7, true);
        } else lamp(point, 0xffdbaf, 5.5, 6.5);
      }
      // Leave the instrument hierarchy intact for raycasting, liquid animation and the real close-up.
      if (['chem_synthesizer', 'door_sign', 'console', 'tag_poster', 'notice_board', 'bio_wash_station'].includes(kit)) {
        scene.add(part.object);
        if (part.tick) ticks.push(part.tick);
      } else {
        part.object.traverseVisible(child => {
          if (child instanceof THREE.Mesh) merge.addMesh(child);
        });
      }
    }
    const shadow = colliderAo(solids);
    const shell = merge.build(pieces === lab ? 'lab' : 'spine', (p, n) => 0.22 + 0.78 * shadow(p, n));
    shell.traverse(child => {
      if (!(child instanceof THREE.Mesh) || child.material.transparent) return;
      child.castShadow = child.receiveShadow = true;
      const mat = child.material;
      if (mat instanceof THREE.MeshStandardMaterial && mat.map?.wrapS === THREE.RepeatWrapping && mat.normalMap) {
        if (!finishes.has(mat)) finishes.set(mat, variedSurface(mat));
        child.material = finishes.get(mat)!;
      }
    });
    scene.add(shell);
  }

  function lighting(alarm: boolean) {
    breached = alarm;
    door.setOpen(alarm ? 0 : 1);
    door.tick(performance.now() / 1000);
    scene.environmentIntensity = alarm ? 0.07 : 0.41;
    ambient.intensity = alarm ? 0.12 : 0.38;
    for (const { light, color, power } of lamps) {
      light.color.setHex(alarm ? 0xff3a2a : color);
      light.intensity = power * (alarm ? 0.61 : 1);
    }
    for (const [mat, value] of bulbs) mat.emissiveIntensity = alarm ? 0.08 : value;
  }

  function clear(x: number, z: number, radius: number) {
    const inside = ({ min, max }: BoxSpec) => max[1] > 0.14 && min[1] < 1.8 &&
      x > min[0] - radius && x < max[0] + radius && z > min[2] - radius && z < max[2] + radius;
    return !(breached && inside(closed)) && !blocks.some(inside);
  }
  return { clear, solids, lighting, ticks };
}
