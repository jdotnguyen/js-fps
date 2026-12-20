import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';

// Mina's assistant mesh has individually modelled fingers but only one bone per
// hand. Sculpt the contact shape once, in wrist bind space, on a private copy.
// Never edit the shared cast mesh (the same model works the front desk in Ep 1).
export function writingHands(body: Humanoid): () => void {
  if (body.modelId !== 'assistant' || body.handBones?.length) return () => {};
  const restore: (() => void)[] = [];
  const v = new THREE.Vector3();
  for (const mesh of body.group.children) {
    if (!(mesh instanceof THREE.SkinnedMesh)) continue;
    const original: THREE.BufferGeometry = mesh.geometry;
    const skinIndex = original.getAttribute('skinIndex'), position = original.getAttribute('position');
    const left = mesh.skeleton.bones.indexOf(body.bones.hand_L);
    const right = mesh.skeleton.bones.indexOf(body.bones.hand_R);
    if (!skinIndex || left < 0 || right < 0) continue;
    let shape: THREE.BufferGeometry | undefined;
    for (const joint of [left, right]) {
      const wrist = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[joint]!, mesh.bindMatrix);
      const bind = wrist.clone().invert();
      for (let i = 0; i < position.count; i++) {
        if (skinIndex.getX(i) !== joint) continue;
        v.fromBufferAttribute(position, i).applyMatrix4(wrist);
        const { x, y, z } = v;
        if (joint === left) {
          // Open the thumb and flatten the finger pads against the paper.
          if (x <= 0.018) continue;
          v.x = 0.018 + 0.005 * Math.tanh((x - 0.018) / 0.005);
        } else if (z < -0.039 && x < -0.015) {
          const pinch = THREE.MathUtils.smoothstep(-y, 0.065, 0.123);
          v.x -= 0.022 * pinch;
          v.z += 0.034 * pinch;
          v.y -= 0.014 * pinch;
        } else {
          // Curl from the knuckle row along an arc, leaving the index more
          // extended than the other fingers so the pencil rests on the middle.
          const length = -y - 0.109;
          if (length <= 0) continue;
          const radius = THREE.MathUtils.lerp(0.047, 0.035, THREE.MathUtils.smoothstep(z, -0.028, 0));
          const angle = length / radius;
          v.x = (radius + x) * Math.cos(angle) - radius;
          v.y = -0.109 - (radius + x) * Math.sin(angle);
          v.z *= 1 - 0.21 * THREE.MathUtils.smoothstep(length, 0, 0.065);
        }
        shape ??= original.clone();
        v.applyMatrix4(bind);
        shape.getAttribute('position').setXYZ(i, v.x, v.y, v.z);
      }
    }
    if (!shape) continue;
    shape.computeVertexNormals();
    mesh.geometry = shape;
    restore.push(() => {
      mesh.geometry = original;
      shape.dispose();
    });
  }
  return () => restore.forEach(release => release());
}
