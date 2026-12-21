import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';

const { PI } = Math;

/** Episode props shared by the playable visit and the cast motion sandbox. */
export function nickProps(parent: THREE.Object3D) {
  const root = new THREE.Group();
  root.visible = false;
  parent.add(root);
  function part(parent: THREE.Object3D, color: number, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function takeaway(label: number) {
    const bag = new THREE.Group();
    root.add(bag);
    part(bag, 0xba8862, 0.185, 0.27, 0.246, 0, -0.226, 0);
    for (const z of [-0.044, 0.044]) part(bag, 0x835a42, 0.009, 0.108, 0.009, 0, -0.052, z);
    part(bag, 0x835a42, 0.009, 0.01, 0.1);
    part(bag, label, 0.188, 0.062, 0.141, 0, -0.201, 0);
    return bag;
  }
  const left = takeaway(0xae4633),
    right = takeaway(0x266970);
  const letter = part(root, 0xefe1c5, 0.246, 0.304, 0.003);
  for (let i = 0; i < 7; i++) part(letter, 0x575556, 0.183, 0.004, 0.001, 0, 0.102 - i * 0.024, 0.002);
  const phone = part(root, 0x232432, 0.078, 0.154, 0.011);
  part(phone, 0x74a6a8, 0.071, 0.132, 0.002, 0, 0, 0.006);
  const wallet = part(root, 0x563726, 0.094, 0.027, 0.119, -5.626, 0.81, 4.069);
  wallet.rotation.y = 0.16;
  part(wallet, 0xb78659, 0.095, 0.003, 0.12, 0, 0.002, 0);
  const dart = part(root, 0xcdc4b3, 0.007, 0.007, 0.154);
  for (const angle of [0, PI / 2]) part(dart, 0x224da8, 0.032, 0.002, 0.031, 0, 0, 0.062).rotation.z = angle;
  const coat = new THREE.Group();
  root.add(coat);
  coat.position.set(-6.15, 0.937, 5.52);
  part(coat, 0x304d66, 0.467, 0.108, 0.169);
  for (const k of [-1, 1]) {
    part(coat, 0x294764, 0.242, 0.64, 0.097, k * 0.11, -0.287, 0.039).rotation.z = k * 0.075;
    part(coat, 0x38516a, 0.126, 0.568, 0.13, k * 0.215, -0.232, 0.102).rotation.z = k * 0.134;
    part(coat, 0xe5d5ac, 0.223, 0.066, 0.18, k * 0.082, 0.036).rotation.z = k * 0.16;
  }
  const a = new THREE.Vector3(),
    b = new THREE.Vector3();
  return {
    update(h: Humanoid | undefined, indoor: boolean, carries: boolean, holdingDart: boolean, hasWallet = false) {
      root.visible = indoor || !!h?.group.visible;
      coat.visible = indoor;
      wallet.visible = indoor && !hasWallet;
      left.visible = right.visible = !!h && carries;
      letter.visible = h?.poseName === 'nickRead';
      phone.visible = h?.poseName === 'nickPhone';
      dart.visible = !!h && holdingDart;
      if (!h || !(carries || letter.visible || phone.visible || dart.visible)) return;
      h.bones.hand_L.localToWorld(a.set(0, -0.076, 0));
      h.bones.hand_R.localToWorld(b.set(0, -0.076, 0));
      left.position.copy(a);
      right.position.copy(b);
      left.rotation.y = right.rotation.y = h.heading;
      letter.position.lerpVectors(a, b, 0.5);
      letter.scale.x = Math.min(1.3, a.distanceTo(b) / 0.246);
      letter.rotation.set(-0.49, h.heading, 0, 'YXZ');
      phone.position.copy(b);
      phone.rotation.set(-0.3, h.heading, 0, 'YXZ');
      dart.position.copy(b);
      dart.position.y += 0.01;
      dart.rotation.y = h.heading;
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    },
  };
}
