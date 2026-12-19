import * as THREE from 'three';

/**
 * The watch share Jay’s security uniform. Reflective tabs and bands identify each officer. Each member keeps the same detail dead and risen (ep04-the-window-seat D2).
 */
export interface WatchKit {
  /** Armband on the left, right or both upper arms. */
  band: 'L' | 'R' | 'both';
  /** Insignia colour: gold for the watch, red for the officer in charge. */
  badge: 'gold' | 'red';
  /** Reflective hem stripe across the vest. */
  stripe: boolean;
}

export const WATCH_KITS: Readonly<Record<string, WatchKit>> = {
  ud_watch_a: { band: 'L', badge: 'gold', stripe: false },
  ud_watch_b: { band: 'R', badge: 'gold', stripe: true },
  ud_watch_c: { band: 'both', badge: 'gold', stripe: false },
  ud_watch_d: { band: 'L', badge: 'gold', stripe: true },
  ud_novak: { band: 'both', badge: 'red', stripe: true },
};

const TAG = 'ud_watch_kit';

type Bones = Partial<Record<string, THREE.Object3D>>;

/** Shared geometry and materials for one visit; `dispose` frees them. */
export function watchWardrobe() {
  const vestGeo = new THREE.CylinderGeometry(0.175, 0.165, 0.36, 14, 1, true);
  const panelGeo = new THREE.BoxGeometry(0.2, 0.1, 0.012);
  const stripeGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.03, 14, 1, true);
  const bandGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.07, 10, 1, true);
  const navy = new THREE.MeshStandardMaterial({ color: 0x18243d, roughness: 0.85, side: THREE.DoubleSide });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9ad35, roughness: 0.5, metalness: 0.2 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.55 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xc8d0c4, roughness: 0.3, emissive: 0x2a2e2a, side: THREE.DoubleSide });
  const owned = [vestGeo, panelGeo, stripeGeo, bandGeo, navy, gold, red, glow];

  function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, y: number, z = 0, sz = 1) {
    const m = new THREE.Mesh(geo, mat);
    m.name = TAG;
    m.position.set(0, y, z);
    m.scale.z = sz;
    m.castShadow = true;
    // Undo any bone scale so the kit keeps its size in metres.
    const s = parent.getWorldScale(new THREE.Vector3());
    m.scale.divide(new THREE.Vector3(s.x || 1, s.y || 1, s.z || 1));
    m.position.divide(new THREE.Vector3(s.x || 1, s.y || 1, s.z || 1));
    parent.add(m);
  }

  return {
    /** Dress a body's bones in its member's kit, once. False when the bones are not there yet. */
    dress(id: string, bones: Bones | null | undefined): boolean {
      const kit = WATCH_KITS[id];
      const chest = bones?.chest;
      if (!kit || !bones || !chest) return false;
      if (chest.children.some(c => c.name === TAG)) return true;
      const insignia = kit.badge === 'red' ? red : gold;
      const depth = 0.72;
      mesh(vestGeo, navy, chest, 0.05, 0, depth);
      // Insignia panel front and back: bold from either side, and right whichever way the rig faces.
      for (const side of [1, -1]) mesh(panelGeo, insignia, chest, 0.1, side * 0.175 * depth * 1.02);
      if (kit.stripe) mesh(stripeGeo, glow, chest, -0.08, 0, depth * 1.03);
      for (const side of kit.band === 'both' ? ['L', 'R'] : [kit.band]) {
        const arm = bones['upperArm_' + side];
        if (arm) mesh(bandGeo, insignia, arm, 0.1);
      }
      return true;
    },
    dispose() {
      for (const o of owned) o.dispose();
    },
  };
}
