import * as THREE from 'three';

// Seat-space hand orientations. The elbow lifts the hand from above the table
// to the mouth, rolling the index edge of the grip toward the diner.
function orientation(x: number, y: number, z: number): THREE.Quaternion {
  const rad = THREE.MathUtils.degToRad;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z)));
}

export const TOAST_REST = orientation(103, 12, -16);
export const TOAST_RAISED = orientation(167, 16, -26);

/**
 * The two scans have one bone per hand. On equip, bend the fingers of this
 * instance's skin around the knuckle row. The index pinches against the thumb
 * while the free fingers curl further. Restore the original skin on release.
 */
export function curlToastFingers(
  meshes: readonly THREE.SkinnedMesh[], wrist: THREE.Vector3, scale: number, model: string | null,
): (() => void) | undefined {
  if (model !== 'npc02' && model !== 'office1') return;
  const office = model === 'office1';
  const restore: (() => void)[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const mesh of meshes) {
    const indices = mesh.geometry.getAttribute('skinIndex');
    const pos = mesh.geometry.getAttribute('position');
    const normal = mesh.geometry.getAttribute('normal');
    const saved: number[] = [];
    for (let i = 0; i < indices.count; i++) {
      if (mesh.skeleton.bones[indices.getX(i)]?.name !== 'hand_R') continue;
      p.fromBufferAttribute(pos, i).sub(wrist).divideScalar(scale);
      const length = -p.y - 0.101;
      if (length <= 0) continue;
      n.fromBufferAttribute(normal, i);
      saved.push(i, pos.getX(i), pos.getY(i), n.x, n.y);

      // In hand space -Y runs along the fingers, -X into the palm. Bend
      // along a circular arc, preserving thickness and rotating the normals.
      // Follow the splay of the scan. Keep the bend consistent across each
      // fingertip, blending only in the gaps so a nail cannot twist sideways.
      const across = p.z - length * (office ? 0.065 : 0.12);
      const { smoothstep } = THREE.MathUtils;
      const curvature = office
        ? 2 + 6 * smoothstep(across, -0.013, -0.009) + 8 * smoothstep(across, 0.007, 0.012) + 5 * smoothstep(across, 0.029, 0.034)
        : 6 + 7 * smoothstep(across, 0.011, 0.016) + 7 * smoothstep(across, 0.029, 0.034) + 6 * smoothstep(across, 0.048, 0.053);
      const centre = (office ? -0.017 : 0.011) - 1 / curvature;
      const c = Math.cos(length * curvature);
      const s = Math.sin(length * curvature);
      const radius = p.x - centre;
      pos.setXY(i, wrist.x + scale * (centre + radius * c), wrist.y - scale * (0.101 + radius * s));
      normal.setXY(i, n.x * c + n.y * s, n.y * c - n.x * s);
    }
    if (!saved.length) continue;
    pos.needsUpdate = normal.needsUpdate = true;
    restore.push(() => {
      for (let j = 0; j < saved.length; j += 5) {
        pos.setXY(saved[j]!, saved[j + 1]!, saved[j + 2]!);
        normal.setXY(saved[j]!, saved[j + 3]!, saved[j + 4]!);
      }
      pos.needsUpdate = normal.needsUpdate = true;
    });
  }
  return () => { for (const reset of restore) reset(); };
}
