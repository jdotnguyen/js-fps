import * as THREE from 'three';
import type { ImpactMaterial } from '../../actors/motor.ts';

const colour = { glass: 0xc9efff, metal: 0xffbc6b, concrete: 0xc1bab0, wood: 0xd29960 };
const forward = new THREE.Vector3(0, 0, 1);

/** A fixed ring of surface marks and ballistic chips shared across all weapons. */
export class BulletMarks {
  private readonly mark = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8),
    new THREE.MeshBasicMaterial({ color: 0x241f1d, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 64);
  private readonly chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1),
    new THREE.MeshBasicMaterial(), 96);
  private readonly temp = new THREE.Object3D();
  private readonly pieces = Array.from({ length: 96 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, length: 0 }));
  private cursor = 0;
  private slot = 0;

  constructor(scene: THREE.Scene) {
    for (const mesh of [this.mark, this.chips]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  }

  hit(point: THREE.Vector3, normal: THREE.Vector3, kind: ImpactMaterial) {
    const t = this.temp;
    if (kind !== 'glass') {
      t.position.copy(point).addScaledVector(normal, 0.005);
      t.quaternion.setFromUnitVectors(forward, normal);
      t.scale.setScalar(kind === 'concrete' ? 0.048 : 0.027);
      t.updateMatrix();
      this.mark.setMatrixAt(this.slot++ % 64, t.matrix);
      this.mark.count = Math.min(this.slot, 64);
      this.mark.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < 12; i++) {
      const slot = this.cursor++ % this.pieces.length;
      const c = this.pieces[slot]!;
      c.p.copy(point);
      c.v.randomDirection().addScaledVector(normal, 1.2).multiplyScalar(0.5 + Math.random() * 1.7);
      c.t = 0.22 + Math.random() * 0.33;
      c.length = kind === 'wood' ? 0.072 : kind === 'metal' ? 0.034 : 0.018;
      this.chips.setColorAt(slot, new THREE.Color(colour[kind]));
    }
    this.chips.instanceColor!.needsUpdate = true;
  }

  update(dt: number) {
    let count = 0;
    const t = this.temp;
    for (let index = 0; index < this.pieces.length; index++) {
      const c = this.pieces[index]!;
      if (c.t <= 0) continue;
      c.v.y -= 9.8 * dt;
      c.p.addScaledVector(c.v, dt);
      c.t -= dt;
      t.position.copy(c.p);
      t.rotation.set(c.t * 17, c.v.x * 4, c.t * 21);
      t.scale.set(0.011, c.length, 0.012).multiplyScalar(THREE.MathUtils.clamp(c.t * 6, 0, 1));
      t.updateMatrix();
      this.chips.setMatrixAt(index, t.matrix);
      count = index + 1;
    }
    this.chips.count = count;
    if (count) this.chips.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const mesh of [this.mark, this.chips]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
