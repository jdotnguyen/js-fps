import type * as THREE from 'three';
import type { PACER_CREATURES } from '../../data/types/level.ts';

/**
 * The bodies of scenery creatures (spec scenery-creatures, openspec ep02-vault-checkpoint D5): the existing creatures,
 * each walked on its own gait along a lap, with no AI. Loaded on demand so a level without pacers imports none of this.
 */

export type PacerCreature = (typeof PACER_CREATURES)[number];

export interface PacerBody {
  readonly root: THREE.Object3D;
  /** Stand at `at` facing `yaw` (radians), every limb planted. */
  place(at: THREE.Vector3, yaw: number): void;
  /** Sit at `at` facing `yaw`, if its rig can; it then never walks, and roars sitting. */
  sit?(at: THREE.Vector3, yaw: number): void;
  /** Walk `path` (floor points, from where it stands) at `speed` m/s. */
  walk(path: THREE.Vector3[], speed: number): void;
  /** It has finished its walk and stands still. */
  readonly standing: boolean;
  /** Act a roar, if its rig has one. */
  roar(): void;
  /** One step of its gait and rig. */
  update(dt: number): void;
  dispose(): void;
}

async function juggernautBody(baseUrl: string): Promise<PacerBody | null> {
  const { loadJuggernaut } = await import('./juggernaut.ts');
  const j = await loadJuggernaut(baseUrl);
  if (!j) return null;
  j.root.name = 'pacer:juggernaut';
  let seated = false;
  return {
    root: j.root,
    place: (at, yaw) => {
      seated = false;
      j.stand(at, yaw);
    },
    sit: (at, yaw) => {
      seated = true;
      j.sit(at, yaw);
    },
    walk: (path, speed) => j.gait.walk(path, speed),
    get standing() {
      return j.gait.standing;
    },
    roar: () => {
      const act = seated ? 'roar_sit' : 'roar_walk';
      if (j.acts.names().includes(act)) j.act(act);
    },
    update: (dt) => j.update(dt),
    dispose: () => j.dispose(),
  };
}

async function stalkerBody(baseUrl: string): Promise<PacerBody | null> {
  const { loadStalker } = await import('./stalker.ts');
  const s = await loadStalker(baseUrl);
  if (!s) return null;
  s.root.name = 'pacer:stalker';
  return {
    root: s.root,
    place: (at, yaw) => s.gait.placeAt(at, yaw),
    walk: (path, speed) => s.gait.prowl(path, speed),
    get standing() {
      return !s.gait.active;
    },
    roar: () => undefined,
    update: (dt) => s.update(dt),
    dispose: () => s.dispose(),
  };
}

/**
 * Load one creature's body, or null (the loader has warned) when its model cannot be loaded. It is lit by lamps alone,
 * never by the fill of the room the player watches it from, and given its room's `box` only by lamps inside it (spec
 * scenery-creatures).
 */
export async function loadPacerBody(creature: PacerCreature, baseUrl: string, box?: THREE.Box3): Promise<PacerBody | null> {
  const body = await (creature === 'juggernaut' ? juggernautBody(baseUrl) : stalkerBody(baseUrl));
  if (body) {
    const { lampLitOnly } = await import('./lampLit.ts');
    lampLitOnly(body.root, box);
  }
  return body;
}
