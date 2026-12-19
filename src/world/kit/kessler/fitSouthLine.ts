import * as THREE from 'three';
import type { LevelData } from '../../../data/types/level.ts';
import { doorEdges } from '../../shell.ts';
import type { SetPieceLevel } from '../../setpieces/types.ts';
import { AoMergeBuilder } from '../merge.ts';
import { kesslerSurfaces } from './fittings.ts';
import { buildHabitat } from './habitat.ts';

/** Fit shell details to the assembled room cells and batch them for portal culling. */
export function fitSouthLine(level: SetPieceLevel, { rooms, doors }: LevelData) {
  const surfaces = kesslerSurfaces(level.materials);
  const edges = doorEdges(doors);
  for (const room of rooms) {
    const { id } = room;
    if (room.location || id === 'SL04' || id === 'SL07') continue;
    const fittings = buildHabitat(room, edges, surfaces);
    if (!fittings?.children.length) continue;
    const merge = new AoMergeBuilder();
    fittings.traverse(child => {
      if (child instanceof THREE.Mesh) merge.addMesh(child);
    });
    level.roomGroup(id)!.add(merge.build('south-fit-' + id, null));
  }
}
