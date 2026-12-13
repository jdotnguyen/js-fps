import { Mesh } from 'three';
import { MergeBuilder } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';

// Flag-controlled props bypass the room merge. Keep one independently gated
// object per state while sharing geometry draws within each material.
export function batchFittings(pb: PieceBuilder, name: string) {
  const batch = new MergeBuilder();
  for (const part of [...pb.object.children]) {
    if (!(part instanceof Mesh) || part.userData.dynamic || Array.isArray(part.material)) continue;
    part.updateMatrix();
    batch.add(part.geometry, part.material, part.matrix);
    part.removeFromParent();
  }
  pb.object.add(...batch.build(name).children.slice());
}
