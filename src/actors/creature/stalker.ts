import type * as THREE from 'three';
import defJson from '../../data/creatures/stalker/creature.json' with { type: 'json' };
import posesJson from '../../data/creatures/stalker/poses.json' with { type: 'json' };
import { validateCreatureDef, validateCreaturePoses } from '../../data/types/creatures.ts';
import { CreatureRig } from './rig.ts';

/** The Stalker's rig data (openspec rig-stalker D6), validated once on import. */
export const STALKER_DEF = validateCreatureDef(defJson, 'data/creatures/stalker/creature.json');
export const STALKER_POSES = validateCreaturePoses(posesJson, 'data/creatures/stalker/poses.json');

/** Build the Stalker's rig on its model, loaded (and still) in its bind pose. */
export function createStalkerRig(model: THREE.Object3D): CreatureRig {
  return new CreatureRig(model, STALKER_DEF, STALKER_POSES, 'data/creatures/stalker');
}
