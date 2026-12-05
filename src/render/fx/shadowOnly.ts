import * as THREE from 'three';

/**
 * A body seen only by its shadow (research-wing "The Stalker's shadow at the lab door", openspec ep02-breach-hide-polish
 * D3). While on, every mesh under the root draws with a copy of its material that writes neither colour nor depth, so
 * the camera's passes leave no trace of it: no body, no smudge, nothing in the ambient-occlusion depth. The shadow
 * passes draw meshes with their own depth material and only ask that the material be visible, so it still casts its
 * shadow. Each mesh is marked `userData.shadowOnly`, so the frame split keeps it in the render the shadow maps are drawn
 * in (`AoSplit`, render/post.ts). The "never seen" rule then holds by construction. Off puts the materials back.
 */
export class ShadowOnlySwap {
  private readonly own = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private readonly copies = new Map<THREE.Material, THREE.Material>();
  private active = false;
  private readonly root: THREE.Object3D;

  constructor(root: THREE.Object3D) {
    this.root = root;
  }

  get on(): boolean {
    return this.active;
  }

  set(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    if (on) {
      this.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        this.own.set(mesh, mesh.material);
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => this.copy(m)) : this.copy(mesh.material);
        mesh.castShadow = true;
        mesh.userData['shadowOnly'] = true;
      });
    } else {
      for (const [mesh, material] of this.own) {
        mesh.material = material;
        delete mesh.userData['shadowOnly'];
      }
      this.own.clear();
    }
  }

  /** Put the materials back and free the copies. */
  dispose(): void {
    this.set(false);
    for (const m of this.copies.values()) m.dispose();
    this.copies.clear();
  }

  private copy(m: THREE.Material): THREE.Material {
    let c = this.copies.get(m);
    if (!c) {
      c = shadowOnlyMaterial(m);
      this.copies.set(m, c);
    }
    return c;
  }
}

/** A copy of `m` that writes no colour and no depth: drawn into shadow maps only. */
export function shadowOnlyMaterial(m: THREE.Material): THREE.Material {
  const c = m.clone();
  c.colorWrite = false;
  c.depthWrite = false;
  c.transparent = false;
  c.visible = true;
  c.name = `${m.name || 'material'} (shadow only)`;
  return c;
}
