import * as THREE from 'three';
import { UD_COMMONS_WINDOW as pane } from '../world/kit/commonsWindow.ts';
import { WALL_T } from '../world/kit/types.ts';

const sample = new THREE.Vector3();

/** Project the seated figure through both sides of the deep reveal. Acquire on the face,
 * then keep her present until even the edges of the bench occupant leave the view. */
export function boothVisible(camera: THREE.PerspectiveCamera, seat: THREE.Vector3, seen: boolean) {
  const eye = camera.position;
  if (eye.z >= pane.z || seat.z <= pane.z) return false;
  camera.updateMatrixWorld();
  const margin = seen ? 0.09 : -0.015;
  function through(x: number, y: number) {
    for (const z of [pane.z - WALL_T, pane.z + WALL_T]) {
      const t = (z - eye.z) / (seat.z - eye.z);
      const px = eye.x + (x - eye.x) * t;
      const py = eye.y + (y - eye.y) * t;
      if (Math.abs(px - pane.x) > pane.width / 2 + margin || py < pane.sill - margin || py > pane.head + margin) return false;
    }
    sample.set(x, y, seat.z).project(camera);
    return Math.abs(sample.z) <= 1 && Math.abs(sample.x) <= 1 + margin && Math.abs(sample.y) <= 1 + margin;
  }
  if (through(seat.x, seat.y + 1.18)) return true;
  if (!seen) return false;
  for (const dx of [-0.38, 0, 0.38]) {
    for (const dy of [0.15, 0.8, 1.4]) if (through(seat.x + dx, seat.y + dy)) return true;
  }
  return false;
}
