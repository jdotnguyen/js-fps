import * as THREE from 'three';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { PieceBuilder } from './types.ts';
import { canvasTex, hash } from './conservatory.ts';
import { wornPaint } from './wornFinish.ts';
import { intakeDuct, ventLeaf } from './ventHardware.ts';
import { lightTray } from './lightFixtures.ts';

/** Scraped enamel at the casing edges and vertical streaks under the grille. */
function paintedSheet(width: number, height: number, color: string) {
  const map = canvasTex(width, height, c => {
    c.fillStyle = color;
    c.fillRect(0, 0, width, height);
    // Runoff collects under the duct. Smaller chips cluster around the exposed edges.
    for (let i = 0; i < 95; i++) {
      const x = hash(i + 130) * width;
      const y = hash(i + 400) ** 3 * height;
      const w = 3 + hash(i + 751) * 18;
      const h = (0.04 + hash(i + 1285) * 0.4) * height;
      const streak = c.createLinearGradient(x, y, x, y + h);
      streak.addColorStop(0, '#331f1342');
      streak.addColorStop(1, '#39261300');
      c.fillStyle = streak;
      c.fillRect(x, y, w, h);
      for (let j = 0; j < 34; j++) {
        const seed = i * 34 + j;
        c.fillStyle = j % 3 ? '#211f1977' : '#f2d59894';
        c.fillRect(x + hash(seed) * w, y + hash(seed + 190) ** 3 * h * 0.42, 1 + hash(seed + 50) * 4, 2 + hash(seed + 800) * 8);
      }
    }
    for (let i = 0; i < width * 16; i++) {
      const x = hash(i + 1) * width;
      const y = hash(i + 30001) * height;
      const edge = Math.min(x, y, width - x, height - y);
      c.fillStyle = i % 2 ? '#382717' : '#eee7ca';
      c.globalAlpha = edge < 10 ? 0.68 : 0.14;
      c.fillRect(x, y, 1 + hash(i + 40001) * 3, edge < 10 ? 2 : hash(i + 50001) * 24);
    }
    c.globalAlpha = 1;
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.57, metalness: 0.22 });
}

/** Wall phone and the run of duct directly above it, facing -Z. */
export function servicePhone() {
  const b = new PieceBuilder();
  const enamel = (color: number, metalness = 0.18) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.48 });
  const orange = enamel(0xe56215);
  const rubber = enamel(0x141a1c);
  const metal = wornPaint(enamel(0xb9c4bf, 0.55));
  const trim = wornPaint(enamel(0x546568, 0.48));
  const led = enamel(0xffbf68);
  led.emissive.setHex(0xff5400);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, material: THREE.Material, bevel = 0.007) =>
    b.add(rounded(w, h, d, bevel, 2), material, at(x, y, z));
  box(0, 1.53, -0.05, 0.53, 0.76, 0.095, trim, 0.026);
  box(0, 1.53, -0.133, 0.48, 0.71, 0.145, orange, 0.035);
  const face = (x: number, y: number, z: number, w: number, h: number, mat: THREE.Material) =>
    b.add(new THREE.PlaneGeometry(w, h), mat, at(x, y, z, 0, Math.PI));
  const bolt = (x: number, y: number, z: number) => {
    b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10), metal, at(x, y, z, Math.PI / 2));
    box(x, y, z - 0.005, 0.017, 0.003, 0.002, rubber, 0.0005);
  };
  face(0, 1.53, -0.206, 0.431, 0.663, paintedSheet(320, 480, '#ed6b16'));
  for (const x of [-0.199, 0.199]) for (const y of [1.217, 1.843]) bolt(x, y, -0.208);
  box(0.076, 1.49, -0.21, 0.22, 0.295, 0.022, rubber);
  const label = canvasTex(512, 128, c => {
    c.fillStyle = '#1a2627';
    c.fillRect(0, 0, 512, 128);
    c.font = 'bold 81px Arial';
    c.fillStyle = '#fff5db';
    c.fillText('SIGNALS', 33, 94);
  });
  box(0, 1.797, -0.21, 0.356, 0.102, 0.01, metal, 0.004);
  face(0, 1.797, -0.216, 0.34, 0.085, new THREE.MeshStandardMaterial({ map: label }));
  const keys = new THREE.MeshStandardMaterial({ map: canvasTex(192, 256, c => {
    c.fillStyle = '#d7d0b5';
    c.fillRect(0, 0, 192, 256);
    c.fillStyle = '#282521';
    c.font = 'bold 36px monospace';
    c.textAlign = 'center';
    for (let i = 0; i < 12; i++) c.fillText('123456789*0#'.charAt(i), 32 + i % 3 * 64, 45 + Math.floor(i / 3) * 64);
  }) });
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const x = 0.14 - col * 0.064, y = 1.586 - row * 0.064;
    box(x, y, -0.23, 0.051, 0.05, 0.025, metal);
    const key = new THREE.PlaneGeometry(0.043, 0.043);
    const uv = key.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + col) / 3, (uv.getY(i) + 3 - row) / 4);
    b.add(key, keys, at(x, y, -0.243, 0, Math.PI));
  }
  for (let i = 0; i < 6; i++) box(0.077, 1.239 + i * 0.014, -0.207, 0.145, 0.008, 0.006, trim, 0.002);
  for (const y of [1.31, 1.65]) {
    box(-0.123, y, -0.226, 0.135, 0.055, 0.092, trim);
    for (const x of [-0.185, -0.061]) box(x, y + 0.012, -0.271, 0.019, 0.076, 0.077, metal);
  }
  const indicator = box(0.079, 1.7, -0.213, 0.148, 0.037, 0.022, led);
  const receiver = new MergeBuilder();
  const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  receiver.add(pipe([point(0, 0, 0), point(0, 0.1, -0.023), point(0, 0.27, -0.023), point(0, 0.371, 0)], 0.035), rubber);
  for (const y of [0, 0.371]) {
    receiver.add(new THREE.CylinderGeometry(0.065, 0.046, 0.104, 22), rubber, at(0, y, 0.022, Math.PI / 2));
    receiver.add(new THREE.TorusGeometry(0.056, 0.012, 6, 22), rubber, at(0, y, 0.075));
    for (let i = 0; i < 9; i++) receiver.add(new THREE.CircleGeometry(0.005, 7), trim,
      at(0.027 * Math.cos(i * 0.698), y + 0.027 * Math.sin(i * 0.698), 0.075));
  }
  const handset = receiver.build('signals-handset');
  handset.name = 'signals-handset';
  // The receiver swings from the socket once it drops.
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), rubber);
  const rings = new MergeBuilder();
  for (let i = 0; i < 27; i++) rings.add(new THREE.TorusGeometry(0.011, 0.004, 5, 9), metal, at(0, i / 28 - 0.46, 0, Math.PI / 2));
  cord.add(rings.build('armoured-flex'));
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
  box(0, 1.35, 0, 1.36, 2.36, 0.07, trim);
  // The diffuse return from the floor is strongest below the phone, where the hanging
  // receiver otherwise disappears into the box's own cast shadow.
  const backing = paintedSheet(640, 1120, '#507773');
  backing.emissiveMap = canvasTex(192, 336, c => {
    const pool = c.createRadialGradient(119, 231, 10, 119, 231, 124);
    pool.addColorStop(0, '#fff6cc');
    pool.addColorStop(0.5, '#a9c3ad');
    pool.addColorStop(1, '#000000');
    c.fillStyle = pool;
    c.fillRect(0, 0, 192, 336);
  });
  backing.emissive.setHex(0x869b8b);
  const lens = new THREE.MeshStandardMaterial({ color: 0x28231c, emissive: 0xfff2d9 });
  const bounce = (on: boolean) => {
    backing.emissiveIntensity = on ? 0.36 : 0;
    lens.emissiveIntensity = on ? 1 : 0;
  };
  bounce(true);
  b.dynamic(face(0, 1.35, -0.036, 1.334, 2.335, backing));
  b.on('signals:dark', p => bounce(!(p as { dark: boolean }).dark));
  b.on('level:reset', () => bounce(true));
  for (const x of [-0.63, 0.63]) for (const y of [0.26, 1.3, 2.39]) bolt(x, y, -0.039);
  // Terminate the directory conduit bundle above the angled bracket.
  box(-0.279, 2.02, -0.116, 0.44, 0.118, 0.18, trim);
  b.add(pipe([point(-0.19, 2, -0.145), point(-0.15, 1.93, -0.19), point(-0.07, 1.84, -0.26)], 0.034), rubber);
  // The existing hall light hangs off-axis to rake the duct and leave a shadow under the cradle.
  lightTray(b, at(-1.86, 3.045, -1.88), 0.47, 0.15, trim, metal, rubber, lens);
  box(-1.86, 3.17, -1.88, 0.42, 0.062, 0.16, rubber);
  b.light([-1.86, 2.92, -1.88], 'wall', 0, undefined, { embedded: true, emissive: lens, aim: [2.05, -2.1, 0.34], cone: 75, fill: true });
  const duct = b.dynamic(new THREE.Group());
  const panels: THREE.Group[] = [];
  intakeDuct(b, at(-1.259, 2.83, -0.29), 5, trim, metal, rubber);
  for (let i = 0; i < 5; i++) {
    // Keep the approaching edge on the hinge while the louvres buckle below the duct.
    const panel = new THREE.Group();
    panel.name = 'signals-duct';
    panel.position.set(-0.318 - i * 0.62, 2.57, -0.3);
    const leaf = ventLeaf(0.592, 0.57, metal, rubber, i === 0 ? 'bent' : 'deep');
    leaf.position.set(0.299, -0.014, 0);
    leaf.rotation.x = Math.PI / 2;
    panel.add(leaf);
    panels.push(panel);
    duct.add(panel);
  }

  const pose = (time: number) => {
    const ringing = time >= 0 && time < 2.25;
    const elapsed = Math.max(0, time - 2.25);
    const pulse = ringing && time % 0.85 < 0.54;
    led.emissiveIntensity = pulse ? 3 : 0;
    const drop = Math.min(1, elapsed * elapsed * 8);
    const swing = Math.sin(elapsed * 5) * Math.exp(-elapsed * 1.6);
    handset.position.set(-0.123 + 0.17 * swing, 1.3 - drop * 0.39 + (pulse ? Math.sin(time * 75) * 0.009 : 0), -0.355 - drop * 0.047);
    handset.rotation.set(0, -2.84 * drop, 2.8 * drop + 0.37 * swing);
    line.subVectors(handset.position, socket);
    cord.position.copy(socket).addScaledVector(line, 0.5);
    cord.scale.y = line.length();
    cord.quaternion.setFromUnitVectors(up, line.normalize());
    panels.forEach((panel, index) => {
      const phase = (time - 1.03 - (4 - index) * 0.26) / 0.32;
      panel.rotation.z = index === 0 && time >= 2.25
        ? -0.61 * Math.min(1, elapsed * 12) - Math.sin(elapsed * 29) * 0.19 * Math.exp(-elapsed * 4)
        : -0.16 * Math.sin(Math.PI * THREE.MathUtils.clamp(phase, 0, 1));
    });
  };
  pose(-1);
  b.on('signals:phone_pose', p => pose((p as { time: number }).time));
  return b.build();
}
