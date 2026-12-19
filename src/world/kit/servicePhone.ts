import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { PieceBuilder } from './types.ts';
import { canvasTex } from './conservatory.ts';

/** Wall phone and the run of duct directly above it, facing -Z. */
export function servicePhone() {
  const b = new PieceBuilder();
  const enamel = (color: number, metalness = 0.18) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.48 });
  const orange = enamel(0xf36819);
  orange.emissive.setHex(0x7f2604);
  const rubber = enamel(0x141a1c);
  const metal = enamel(0x93a7a6, 0.68);
  const trim = enamel(0x374649, 0.56);
  const led = enamel(0xffbf68);
  led.emissive.setHex(0xff5400);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material, bevel = 0.007) =>
    b.add(rounded(w, h, d, bevel, 2), material, at(x, y, z));
  box(0, 1.53, -0.05, 0.53, 0.76, 0.095, trim, 0.026);
  box(0, 1.53, -0.133, 0.48, 0.71, 0.145, orange, 0.035);
  box(0.076, 1.49, -0.21, 0.22, 0.295, 0.022, rubber);
  const label = canvasTex(512, 128, c => {
    c.fillStyle = '#1a2627';
    c.fillRect(0, 0, 512, 128);
    c.font = 'bold 81px Arial';
    c.fillStyle = '#fff5db';
    c.fillText('SIGNALS', 33, 94);
  });
  b.add(new THREE.PlaneGeometry(0.34, 0.085), new THREE.MeshStandardMaterial({ map: label }), at(0, 1.797, -0.207, 0, Math.PI));
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    box(0.012 + col * 0.064, 1.586 - row * 0.064, -0.23, 0.051, 0.05, 0.025, metal);
  }
  for (let i = 0; i < 6; i++) box(0.077, 1.239 + i * 0.014, -0.207, 0.145, 0.008, 0.006, trim, 0.002);
  for (const y of [1.31, 1.65]) box(-0.123, y, -0.226, 0.135, 0.055, 0.092, trim);
  const indicator = box(0.079, 1.7, -0.213, 0.148, 0.037, 0.022, led);
  box(0, 2.21, -0.045, 0.047, 0.67, 0.049, metal);
  for (const y of [1.99, 2.4]) box(0, y, -0.048, 0.101, 0.026, 0.065, trim);
  const handset = new THREE.Group();
  const grip = new THREE.Mesh(rounded(0.069, 0.39, 0.065, 0.024), rubber);
  grip.position.y = 0.188;
  handset.add(grip);
  for (const y of [0, 0.371]) {
    const end = new THREE.Mesh(rounded(0.124, 0.104, 0.132, 0.034), rubber);
    end.position.set(0, y, 0.035);
    handset.add(end);
  }
  handset.name = 'signals-handset';
  // The receiver swings from the socket once it drops.
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), rubber);
  const up = new THREE.Vector3(0, 1, 0);
  const socket = new THREE.Vector3(-0.11, 1.19, -0.18);
  const line = new THREE.Vector3();
  // A wedge bracket faces the handset toward the airlock. Keep the overhead duct flush.
  const housing = new THREE.Group();
  housing.rotation.y = 0.83;
  housing.position.z = -0.195;
  housing.add(...b.object.children);
  // Level.integrate merges every mesh under a static root. Keep the animated
  // parts on a separate direct child with the same local frame as the phone.
  const moving = b.dynamic(housing.clone(false));
  moving.add(handset, cord, indicator);
  b.object.add(housing);
  box(0, 1.57, -0.1, 0.19, 0.6, 0.2, trim);
  const duct = b.dynamic(new THREE.Group());
  const panels: THREE.Group[] = [];
  box(-0.96, 2.83, -0.29, 3.12, 0.48, 0.58, trim);
  for (let i = 0; i < 5; i++) {
    const x = 0.28 - i * 0.62;
    const panel = new THREE.Group();
    panel.position.set(x, 2.57, -0.3);
    const skin = new THREE.Mesh(rounded(0.598, 0.054, 0.59, 0.009), metal);
    skin.position.x = -0.299;
    panel.add(skin);
    for (let j = 0; j < 7; j++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.027, 0.008, 0.41), rubber);
      slot.position.set(-0.093 - j * 0.068, -0.028, 0);
      panel.add(slot);
    }
    box(x, 2.82, -0.598, 0.041, 0.51, 0.025, metal);
    panels.push(panel);
    duct.add(panel);
  }

  const pose = (time: number) => {
    const ringing = time >= 0 && time < 2.25;
    const elapsed = Math.max(0, time - 2.25);
    const pulse = ringing && time % 0.85 < 0.54;
    led.emissiveIntensity = pulse ? 3 : 0.06;
    const drop = Math.min(1, elapsed * elapsed * 8);
    const swing = Math.sin(elapsed * 5) * Math.exp(-elapsed * 1.6);
    handset.position.set(-0.123 + 0.17 * swing, 1.3 - drop * 0.61 + (pulse ? Math.sin(time * 75) * 0.009 : 0), -0.318 - drop * 0.047);
    handset.rotation.z = drop * 3.04 + 0.37 * swing;
    line.subVectors(handset.position, socket);
    cord.position.copy(socket).addScaledVector(line, 0.5);
    cord.scale.y = line.length();
    cord.quaternion.setFromUnitVectors(up, line.normalize());
    panels.forEach((panel, index) => {
      const phase = (time - 1.03 - (4 - index) * 0.26) / 0.32;
      panel.rotation.z = index === 0 && time >= 2.25
        ? 0.68 * Math.min(1, elapsed * 12) + Math.sin(elapsed * 29) * 0.21 * Math.exp(-elapsed * 4)
        : 0.16 * Math.sin(Math.PI * THREE.MathUtils.clamp(phase, 0, 1));
    });
  };
  pose(-1);
  b.on('signals:phone_pose', p => pose((p as { time: number }).time));
  return b.build();
}
