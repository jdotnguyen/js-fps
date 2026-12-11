import * as THREE from 'three';
import { flamePatch, type FlamePatch } from '../../kit/fire.ts';

/**
 * The flames on the burning Stalker (ep03-conservatory-blackout D8): a few patches of the kit's fire that follow its
 * bones. They are built with the dome and hidden until the blast, and bring no light of their own.
 */

/** The bones that burn: how wide and how tall each patch of flame is (m). */
const PATCHES: ReadonlyArray<{ bone: RegExp; width: number; height: number }> = [
  { bone: /^Bone_SM_Spine2/, width: 0.95, height: 1.5 },
  { bone: /^Bone_SM_Pelvis/, width: 0.8, height: 1.15 },
  { bone: /^Bone_SM_Head/, width: 0.5, height: 0.85 },
  { bone: /^Bone_SM_ForeArm_R/, width: 0.5, height: 0.8 },
  { bone: /^Bone_SM_ForeArm_L/, width: 0.5, height: 0.8 },
];

/** The blast's fireball: it swells and is gone this fast (s), and stands this big over the tank's open valve (m). */
const BURST = { rise: 0.14, seconds: 0.95, width: 3.2, height: 4.2 } as const;

export class BurningBody {
  private readonly patches: FlamePatch[];
  private readonly burst: FlamePatch;
  private body: THREE.Object3D | null = null;
  private bones: (THREE.Object3D | null)[] = [];
  private readonly at = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    this.patches = PATCHES.map((p, i) => flamePatch(p.width, p.height, `stalker-${i}`));
    this.burst = flamePatch(BURST.width, BURST.height, 'tank-burst');
    for (const p of [...this.patches, this.burst]) parent.add(p.mesh);
  }

  /** The fireball at `at` (the parent's space), `t` seconds after the blast; returns how big it is (0..1). */
  blast(t: number, at: Readonly<{ x: number; y: number; z: number }>): number {
    const k = t < BURST.rise ? t / BURST.rise : Math.max(0, 1 - (t - BURST.rise) / (BURST.seconds - BURST.rise));
    this.burst.mesh.position.set(at.x, at.y, at.z);
    this.burst.set(t * 1.6, k);
    return k;
  }

  /** Burn on `body` at `heat` (0..1), `t` seconds in. */
  update(t: number, heat: number, body: THREE.Object3D): void {
    if (this.body !== body) {
      this.body = body;
      this.bones = PATCHES.map((p) => {
        let found: THREE.Object3D | null = null;
        body.traverse((o) => {
          if (!found && p.bone.test(o.name)) found = o;
        });
        return found;
      });
    }
    this.patches.forEach((p, i) => {
      const bone = this.bones[i];
      p.set(t, bone ? heat : 0);
      if (!bone) return;
      bone.getWorldPosition(this.at);
      this.at.y -= 0.15;
      p.mesh.position.copy(p.mesh.parent ? p.mesh.parent.worldToLocal(this.at) : this.at);
    });
  }

  out(): void {
    for (const p of [...this.patches, this.burst]) p.set(0, 0);
    this.body = null;
  }

  dispose(): void {
    for (const p of [...this.patches, this.burst]) {
      p.mesh.removeFromParent();
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
  }
}
