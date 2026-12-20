import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, cylinderBetween, rounded, type MergeBuilder } from './geom.ts';
import type { PieceBuilder, Vec3 } from './types.ts';
import { canvasTex } from './conservatory.ts';

// Local +X looks out of the sliding doors towards the potting shed. Leave the
// centre of the terrace open so the player can walk right up to the counter.
const X = -12.5, Y = -1.12, Z = 9;
const radius = 5.9;
const tau = Math.PI * 2;
const lampX = -0.38, lampY = 2.318, lampSpacing = 1.18;
const pendants = [-lampSpacing, 0, lampSpacing];
const stoolX = 0.43;
const stools = [-0.93, 0.93];
const stoolLegs = [-1, 1].flatMap(i => [-1, 1].map(j => ({
  footX: stoolX + i * 0.16, footZ: j * 0.16, topX: stoolX + i * 0.106, topZ: j * 0.106,
})));
const chairOffset = 0.71;
const feet = [-1, 1].flatMap(i => [-1, 1].map(j => [i * 0.211, j * 0.206] as const));

// Along the windows the chairs sit tangent to the glass, leaving a continuous
// strip of terrace on the garden side. The book opens toward the +X seat.
function terrace(degrees: number, setting: 'reading' | 'coffee') {
  const angle = THREE.MathUtils.degToRad(degrees);
  return { x: 4.61 * Math.cos(angle), z: 4.61 * Math.sin(angle), yaw: -angle - tau / 4, setting, outside: true };
}
const tables = [
  terrace(33, 'reading'), terrace(-33, 'coffee'), terrace(73, 'coffee'), terrace(-73, 'coffee'),
  { x: 1.4, z: -2.78, yaw: -0.46, setting: 'coffee', outside: false },
  { x: 1.4, z: 2.78, yaw: 0.46, setting: 'notebook', outside: false },
] as const;
const seats = (table: typeof tables[number]) => table.setting === 'reading' ? [1] : [-1, 1];

function terrazzo(rng: Rng): THREE.Texture {
  return canvasTex(1024, 1024, c => {
    c.fillStyle = '#92745a';
    c.fillRect(0, 0, 1024, 1024);
    for (let u = 0; u < 1024; u += 64) {
      for (let v = 0; v < 1024; v += 64) {
        c.fillStyle = 'rgba(255,225,180,' + rng.range(0.01, 0.21) + ')';
        c.fillRect(u + 1, v + 1, 62, 62);
      }
    }
    for (let i = 0; i < 48000; i++) {
      c.fillStyle = i % 3 ? '#573b252a' : '#ffebcd60';
      c.fillRect(rng.next() * 1024, rng.next() * 1024, rng.range(0.5, 3), rng.range(0.5, 2));
    }
    for (let i = 0; i < 1024; i += 64) {
      c.fillStyle = '#513221b0';
      c.fillRect(i, 0, 1.5, 1024);
      c.fillRect(0, i, 1024, 1.5);
      c.fillStyle = '#f2d2a246';
      c.fillRect(i + 2, 0, 1, 1024);
      c.fillRect(0, i + 2, 1024, 1);
    }
    // Bake pendant pools and contact shadows in local metres.
    c.translate(512, 512);
    c.scale(512 / radius, 512 / radius);
    function pool(x: number, z: number, r: number, color: string) {
      const g = c.createRadialGradient(x, z, 0, x, z, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'transparent');
      c.fillStyle = g;
      c.fillRect(x - r, z - r, r * 2, r * 2);
    }
    pool(-1, 0, 5, '#38230c90');
    for (const z of pendants) pool(0.52, z, 1.25, '#ffb14c90');
    for (const z of stools) {
      // The pendants are emissive. Project each stool away from the closest
      // pendant and soften the shadow as the leg rises off the terrazzo.
      const lampZ = Math.sign(z) * lampSpacing;
      const spread = 0.754 / (lampY - 0.754);
      pool(stoolX + (stoolX - lampX) * spread, z + (z - lampZ) * spread, 0.52, '#28170e93');
      pool(stoolX, z, 0.45, '#200f077c');
      for (const { footX, footZ, topX, topZ } of stoolLegs) {
        for (let i = 1; i <= 8; i++) {
          const t = i / 8, scale = t * 0.7 / (lampY - t * 0.7);
          const u = THREE.MathUtils.lerp(footX, topX, t), v = z + THREE.MathUtils.lerp(footZ, topZ, t);
          pool(u + (u - lampX) * scale, v + (v - lampZ) * scale, 0.04 + 0.07 * t, '#180d0744');
        }
        pool(footX, z + footZ, 0.106, '#170903ef');
      }
    }
    for (let i = 0; i < 26; i++) pool(-0.64, i * 0.14 - 1.75, 0.93, '#25180753');
    for (let i = 12; i <= 148; i++) pool(3.91 * Math.cos(tau * i / 160), 3.91 * Math.sin(tau * i / 160), 0.44, '#23170985');
    for (const table of tables) {
      c.save();
      c.translate(table.x, table.z);
      c.rotate(-table.yaw);
      pool(0, 0, 0.95, '#281b0de0');
      pool(0, 0, 0.51, '#1d0c04fc');
      for (const s of seats(table)) {
        const cx = s * chairOffset;
        pool(cx, 0, 0.49, '#251307eb');
        for (const [dx, dz] of feet) pool(cx + dx, dz, 0.13, '#170903fa');
      }
      c.restore();
    }
  });
}

/** All opaque detail batches with the dome. The open glass arc stays out
 * of the shadow map and out of the entrance. */
export function dressCafe(b: PieceBuilder, mb: MergeBuilder, fern: THREE.Material): void {
  const rng = new Rng('conservatory:terrace');
  function finish(name: string, color: number, glow: number, metalness = 0.04, roughness = 0.54) {
    return new THREE.MeshStandardMaterial({
      name: 'cafe_' + name, color, emissive: color, emissiveIntensity: glow, metalness, roughness,
    });
  }
  const floor = finish('terrazzo', 0xc7bdab, 0.049, 0.04, 0.49);
  floor.map = floor.emissiveMap = terrazzo(rng);
  floor.bumpMap = floor.map;
  floor.bumpScale = 0.025;
  const shell = finish('ivory', 0xd2be9d, 0.08);
  const oak = finish('oak', 0xb97c44, 0.16);
  oak.map = oak.emissiveMap = canvasTex(512, 512, c => {
    c.fillStyle = '#fff6e2';
    c.fillRect(0, 0, 512, 512);
    const grain = new Rng('cafe:oak');
    for (let y = 0; y < 512; y++) {
      c.strokeStyle = y % 64 ? 'rgba(81,30,8,' + grain.range(0.03, 0.32) + ')' : '#743616';
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 512; x += 8) {
        c.lineTo(x, y + Math.sin(x / 48 + y / 32) * 2.5 + Math.cos(x / 37 + y / 41) + grain.next());
      }
      c.stroke();
    }
  });
  oak.bumpMap = oak.map;
  oak.bumpScale = 0.005;
  const brass = finish('brass', 0xc98a45, 0.15, 0.58, 0.3);
  const bronze = finish('bronze', 0x39221b, 0.14, 0.4);
  const teal = finish('glaze', 0x087870, 0.21, 0.23, 0.19);
  const tiles = finish('tiles', 0x0f6565, 0.12, 0.22, 0.19);
  tiles.map = tiles.emissiveMap = canvasTex(64, 256, c => {
    const wash = c.createLinearGradient(0, 0, 0, 256);
    wash.addColorStop(0, '#ffd195');
    wash.addColorStop(0.24, '#f6fff9');
    wash.addColorStop(0.91, '#8da9ad');
    wash.addColorStop(1, '#656f6e');
    c.fillStyle = wash;
    c.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 64) {
      c.fillStyle = '#463522';
      c.fillRect(0, y, 64, 2);
      c.fillRect(0, y, 2, 64);
      c.strokeStyle = '#fff3d4aa';
      c.strokeRect(1, y + 2, 61, 60);
    }
  });
  tiles.bumpMap = tiles.map;
  tiles.bumpScale = 0.008;
  const steel = finish('chrome', 0xb4b1a3, 0.12, 0.72, 0.22);
  const glow = finish('opal', 0xffa741, 1.1);
  const green = finish('foliage', 0x547327, 0.17);
  const vine = finish('ivy', 0x285429, 0.14);
  const lily = finish('lily', 0xff6716, 0.34);
  const cane = finish('cane', 0xf7d090, 0.12);
  cane.side = green.side = vine.side = THREE.DoubleSide;
  cane.map = canvasTex(256, 256, c => {
    c.fillStyle = '#3f2414';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 8) {
      c.fillStyle = '#b47738';
      c.fillRect(i, 0, 5, 256);
      for (let j = 0; j < 256; j += 8) {
        c.fillStyle = (i + j) % 16 ? '#f8cd8c' : '#a56433';
        c.fillRect(i, j, 7, 4);
        c.fillStyle = '#fff9c987';
        c.fillRect(i + 1, j, 6, 1);
      }
    }
  });
  cane.bumpMap = cane.map;
  cane.bumpScale = 0.055;

  type Mat = THREE.Material;
  // Build each place setting in table space, including its dishes and collision.
  function placement(frame: THREE.Matrix4) {
    const pose = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
      at(x, y, z, rx, ry, rz).premultiply(frame);
    const point = (x: number, y: number, z: number, yaw = 0) => pose(x, y, z, 0, yaw);
    function box(m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, bevel = 0) {
      mb.add(bevel ? rounded(w, h, d, bevel, 1) : new THREE.BoxGeometry(w, h, d), m, point(x, y, z, yaw));
    }
    function disc(m: Mat, x: number, y: number, z: number, r: number, h: number, bottom = r, n = 16) {
      mb.add(new THREE.CylinderGeometry(r, bottom, h, n), m, point(x, y, z));
    }
    function rod(m: Mat, p: Vec3, q: Vec3, r: number) {
      mb.add(cylinderBetween(new THREE.Vector3(...p), new THREE.Vector3(...q), r, 6), m, point(0, 0, 0));
    }
    function solid(x: number, z: number, w: number, d: number, height: number) {
      const p = new THREE.Vector3(x, 0, z).applyMatrix4(frame);
      b.solid(p.x - w / 2, Y, p.z - d / 2, p.x + w / 2, Y + height, p.z + d / 2, 'metal');
    }
    function coffee(x: number, y: number, z: number) {
      const rim = (m: Mat, r: number, h: number, thickness: number) =>
        mb.add(new THREE.TorusGeometry(r, thickness, 6, 32), m, pose(x, y + h, z, tau / 4));
      disc(shell, x, y + 0.009, z, 0.105, 0.016, 0.063, 32);
      rim(brass, 0.103, 0.017, 0.0018);
      rim(teal, 0.074, 0.017, 0.0015);
      disc(teal, x, y + 0.021, z, 0.037, 0.009, 0.034);
      disc(shell, x, y + 0.04, z, 0.055, 0.032, 0.034, 32);
      disc(shell, x, y + 0.076, z, 0.062, 0.04, 0.055, 32);
      rim(teal, 0.059, 0.083, 0.0028);
      rim(brass, 0.06, 0.096, 0.002);
      mb.add(new THREE.CircleGeometry(0.056, 32), crema, pose(x, y + 0.097, z, -tau / 4));
      mb.add(new THREE.TorusGeometry(0.023, 0.006, 6, 16), shell, point(x, y + 0.064, z + 0.066, tau / 4));
    }
    function blade(m: Mat, x: number, y: number, z: number, size: number, pitch: number, angle: number) {
      const leafPose = pose(x, y, z, pitch, angle, 0.26);
      mb.add(leaf, m, leafPose.scale(new THREE.Vector3(size * 0.43, size, size * 0.09)));
    }
    return { point, pose, box, disc, rod, solid, coffee, blade };
  }
  const { point, box, disc, rod, solid, coffee, blade } = placement(at(X, Y, Z));

  // Project the paved disc in plan so the baked light and shadows line up
  // with furniture. A set of parallel chords gives the round step a lip.
  const paving = new THREE.CylinderGeometry(radius, radius, 0.14, 96);
  const pos = paving.getAttribute('position');
  const uv = paving.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / (2 * radius), 0.5 - pos.getZ(i) / (2 * radius));
  mb.add(paving, floor, point(0, -0.07, 0));
  for (let i = 0; i < 32; i++) {
    const z = (i / 16 - 1) * radius;
    const x = Math.sqrt(radius ** 2 - (z + radius / 32) ** 2);
    b.solid(X - x, Y - 0.14, Z + z, X + x, Y, Z + z + radius / 16, 'concrete');
  }
  disc(brass, 0, -0.037, 0, radius + 0.006, 0.024, radius + 0.006, 96);
  disc(oak, 0, 3.19, 0, 4.93, 0.14, 4.93, 80);
  disc(shell, 0, 3.36, 0, 5, 0.34, 5, 80);
  disc(brass, 0, 3.18, 0, 4.99, 0.04, 4.99, 80);
  disc(bronze, 0, 3.55, 0, 4.94, 0.05, 4.94, 80);
  for (let i = 0; i < 40; i++) {
    const a = i * tau / 40;
    const x = Math.cos(a), z = Math.sin(a);
    box(bronze, 2.49 * x, 3.117, 2.49 * z, 4.8, 0.012, 0.015, -a);
    if (i % 2 === 0) disc(glow, 4.43 * x, 3.11, 4.43 * z, 0.076, 0.028);
    if (i < 3 || i > 37) continue;
    box(bronze, 3.91 * x, 1.56, 3.91 * z, 0.095, 3.12, 0.065, -a);
    if (i === 37) continue;
    const mid = a + tau / 80;
    const dx = Math.cos(mid), dz = Math.sin(mid);
    const rear = dx < -0.55;
    for (const y of [0.066, 3.02]) box(bronze, 3.9 * dx, y, 3.9 * dz, 0.1, 0.13, 0.63, -mid);
    if (rear) box(oak, 3.9 * dx, 1.57, 3.9 * dz, 0.09, 3.06, 0.62, -mid);
    // Half a panel per collision box keeps the curve close to the glass.
    for (let j = 0; j < 2; j++) {
      const x0 = X + 3.91 * Math.cos(a + j * tau / 80), x1 = X + 3.91 * Math.cos(a + (j + 1) * tau / 80);
      const z0 = Z + 3.91 * Math.sin(a + j * tau / 80), z1 = Z + 3.91 * Math.sin(a + (j + 1) * tau / 80);
      b.solid(Math.min(x0, x1) - 0.04, Y, Math.min(z0, z1) - 0.04,
        Math.max(x0, x1) + 0.04, Y + 3.13, Math.max(z0, z1) + 0.04, 'metal', rear ? undefined : 'glass');
    }
  }
  const glass = new THREE.MeshStandardMaterial({
    name: 'cafe_glass', color: 0x95cabb, roughness: 0.08, transparent: true, depthWrite: false, opacity: 0.105, side: THREE.DoubleSide,
  });
  const panes = b.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(3.91, 3.91, 2.96, 34, 1, true, tau * 13 / 40, tau * 34 / 40), glass));
  panes.position.set(X, Y + 1.56, Z);
  panes.renderOrder = 4;

  // Pale stone bar over fluted glazed tiles, with radiused ends and a brass kick.
  box(bronze, -0.69, 0.52, 0, 0.92, 1.04, 3.08);
  box(shell, -0.69, 1.082, 0, 1.1, 0.085, 3.09);
  for (const sign of [-1, 1]) {
    disc(teal, -0.69, 0.55, sign * 1.54, 0.465, 1.02, 0.465, 32);
    disc(shell, -0.69, 1.082, sign * 1.54, 0.55, 0.085, 0.55, 32);
  }
  solid(-0.69, 0, 1.03, 3.84, 1.12);
  for (let i = 0; i < 26; i++) {
    box(tiles, -0.22, 0.54, -1.5 + i * 0.12, 0.044, 0.94, 0.116);
  }
  for (const y of [0.07, 0.97]) box(brass, -0.192, y, 0, 0.052, 0.076, 3.11);
  box(glow, -0.181, 1.022, 0, 0.032, 0.022, 3.1);
  rod(brass, [0.02, 0.21, -1.58], [0.02, 0.21, 1.58], 0.025);
  for (const z of [-1.43, 0, 1.43]) rod(brass, [-0.24, 0.21, z], [0.02, 0.21, z], 0.022);

  // Rear shelving against the timber lining.
  box(bronze, -3.31, 1.45, 0, 0.12, 2.9, 3.54);
  box(oak, -3.06, 0.51, 0, 0.53, 1.02, 3.54);
  solid(-3.23, 0, 0.93, 3.54, 2.9);
  for (const z of [-1.76, -0.6, 0.6, 1.76]) box(brass, -3.06, 1.45, z, 0.49, 2.9, 0.04);
  for (const y of [1.04, 1.56, 2.08, 2.6]) {
    box(oak, -3.04, y, 0, 0.52, 0.05, 3.55);
    box(glow, -2.92, y - 0.028, 0, 0.09, 0.02, 3.47);
    if (y > 2.5) break;
    for (let k = 0; k < 3; k++) {
      if (y === 1.56 && k !== 1) {
        for (let i = 0; i < 11; i++) {
          const h = rng.range(0.24, 0.41);
          const m = i % 4 === 1 ? teal : i % 4 === 2 ? shell : oak;
          box(m, -2.99, y + 0.025 + h / 2, 1.18 * (k - 1) + i * 0.087 - 0.45, 0.27, h, 0.079);
        }
      } else {
        for (let i = -2; i <= 2; i++) {
          const z = 1.17 * (k - 1) + i * 0.206;
          const h = rng.range(0.16, 0.36);
          disc(i % 2 ? shell : teal, -3.02, y + 0.026 + h / 2, z, 0.08, h);
          disc(brass, -3.02, y + h + 0.04, z, 0.084, 0.03);
        }
      }
    }
  }

  const crema = finish('crema', 0xffffff, 0.08, 0, 0.32);
  crema.map = crema.emissiveMap = canvasTex(256, 256, c => {
    const g = c.createRadialGradient(130, 116, 46, 128, 128, 128);
    g.addColorStop(0, '#b36022');
    g.addColorStop(0.79, '#883909');
    g.addColorStop(0.95, '#e39448');
    g.addColorStop(1, '#512210');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#fff1cb';
    for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
      const w = 30 * Math.sin((i + 1) * 0.42);
      c.beginPath();
      c.ellipse(128 + side * w, 66 + i * 20, w * 1.22, 8, side * 0.33, 0, tau);
      c.fill();
    }
    c.fillRect(125, 42, 6, 166);
  });
  // Twin group heads, steam wand, grinder and the porcelain on top.
  box(bronze, -0.7, 1.37, -0.49, 0.29, 0.5, 0.87, 0, 0.035);
  box(steel, -0.56, 1.58, -0.49, 0.56, 0.18, 0.92, 0, 0.054);
  box(steel, -0.56, 1.155, -0.49, 0.56, 0.058, 0.92);
  box(bronze, -0.278, 1.582, -0.49, 0.016, 0.119, 0.815, 0, 0.007);
  for (const y of [1.51, 1.65]) box(brass, -0.279, y, -0.49, 0.02, 0.014, 0.82);
  const dial = (m: Mat, x: number, z: number, r: number) =>
    mb.add(new THREE.CylinderGeometry(r, r, 0.014, 16), m, at(X + x, Y + 1.58, Z + z, 0, 0, tau / 4));
  dial(brass, -0.259, -0.49, 0.054);
  dial(shell, -0.25, -0.49, 0.043);
  rod(bronze, [-0.24, 1.56, -0.49], [-0.24, 1.61, -0.51], 0.004);
  for (let i = 0; i < 19; i++) box(bronze, -0.439, 1.185, -0.9 + i * 0.045, 0.284, 0.003, 0.009);
  for (const z of [-0.87, -0.11]) {
    rod(steel, [-0.36, 1.53, z], [-0.23, 1.29, z], 0.009);
    disc(bronze, -0.23, 1.28, z, 0.016, 0.042);
  }
  for (const z of [-0.7, -0.3]) {
    for (let i = -2; i <= 2; i++) dial(i ? steel : glow, -0.26, z + i * 0.044, 0.014);
    disc(brass, -0.414, 1.455, z, 0.071, 0.09);
    rod(bronze, [-0.414, 1.43, z], [-0.237, 1.41, z + 0.09], 0.022);
    rod(oak, [-0.312, 1.418, z + 0.052], [-0.207, 1.407, z + 0.106], 0.027);
    coffee(-0.414, 1.184, z);
    for (let i = 0; i < 3; i++) disc(shell, -0.56, 1.709, z + 0.125 * (i - 1), 0.036, 0.079, 0.052);
  }
  disc(bronze, -0.65, 1.33, -1.21, 0.084, 0.41, 0.14);
  disc(bronze, -0.65, 1.64, -1.21, 0.15, 0.21, 0.077);
  for (const h of [1.18, 1.47, 1.53]) disc(brass, -0.65, h, -1.21, 0.102, 0.021);
  box(steel, -0.532, 1.436, -1.21, 0.116, 0.06, 0.085);
  disc(steel, -0.49, 1.388, -1.21, 0.038, 0.075);
  disc(steel, -0.65, 1.76, -1.21, 0.16, 0.035);
  // Brass-framed pastry display.
  for (const h of [1.15, 1.35, 1.55]) {
    box(h === 1.55 ? brass : shell, -0.66, h, 0.82, 0.59, 0.03, 0.96);
    if (h === 1.55) break;
    for (let i = -2; i <= 2; i++) {
      const z = 0.82 + i * 0.187;
      disc(shell, -0.55, h + 0.022, z, 0.087, 0.011, 0.063);
      if (h < 1.2) {
        disc(oak, -0.55, h + 0.061, z, 0.065, 0.066, 0.047, 12);
        for (let j = 0; j < 3; j++) disc(shell, -0.55, h + 0.099 + j * 0.015, z, 0.05 - j * 0.017, 0.021);
        mb.add(new THREE.SphereGeometry(0.016, 8, 5), lily, point(-0.55, h + 0.149, z));
      } else {
        for (let j = -2; j <= 2; j++) {
          const cut = Math.abs(j);
          const roll = new THREE.SphereGeometry(1, 10, 6).scale(0.062 - cut * 0.012, 0.047 - cut * 0.011, 0.024);
          mb.add(roll, oak, point(-0.56 + cut * 0.018, h + 0.069 - cut * 0.008, z + j * 0.031, j * 0.35));
        }
      }
    }
  }
  for (const x of [-0.917, -0.4]) for (const z of [0.36, 1.28]) disc(brass, x, 1.35, z, 0.016, 0.4);
  for (const h of [1.324, 1.527]) box(glow, -0.426, h, 0.82, 0.022, 0.01, 0.91);
  const display = b.dynamic(new THREE.Mesh(new THREE.BoxGeometry(0.504, 0.37, 0.905), glass));
  display.position.set(X - 0.655, Y + 1.35, Z + 0.82);
  display.renderOrder = 3;

  for (const z of pendants) {
    disc(bronze, lampX, 2.84, z, 0.014, 0.61);
    disc(brass, lampX, 2.56, z, 0.061, 0.12);
    mb.add(new THREE.SphereGeometry(0.224, 24, 14), glow, point(lampX, lampY, z));
  }
  // The centre pendant lights a standing order spot between the two stools.
  for (const z of stools) {
    disc(oak, stoolX, 0.754, z, 0.21, 0.06, 0.21, 24);
    disc(brass, stoolX, 0.705, z, 0.17, 0.046);
    for (const { footX, footZ, topX, topZ } of stoolLegs) {
      rod(brass, [footX, 0, z + footZ], [topX, 0.7, z + topZ], 0.018);
    }
    mb.add(new THREE.TorusGeometry(0.198, 0.014, 6, 18), brass, at(X + stoolX, Y + 0.27, Z + z, tau / 4));
    solid(stoolX, z, 0.42, 0.42, 0.78);
  }

  // An illustrated guide to the plants on the terrace, left open by its reader.
  const pages = finish('botany', 0xd7c7ae, 0.08);
  pages.map = pages.emissiveMap = canvasTex(512, 384, c => {
    const fold = c.createLinearGradient(0, 0, 512, 0);
    for (const [pos, color] of [[0, '#eed7b5'], [0.44, '#fff3dd'], [0.5, '#ad855e'], [0.56, '#fff3dd'], [1, '#eed7b5']] as const) {
      fold.addColorStop(pos, color);
    }
    c.fillStyle = fold;
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = '#483727';
    c.font = 'italic 22px serif';
    c.fillText('Lilium', 92, 53);
    c.fillRect(29, 70, 194, 2);
    const print = new Rng('cafe:herbarium');
    for (let i = 0; i < 22; i++) {
      if (i % 8 === 7) continue;
      for (let x = 30; x < 194; x += 25) c.fillRect(x, 91 + i * 12, print.range(10, 23), 4);
    }
    c.fillStyle = '#52682b';
    c.fillRect(376, 135, 4, 210);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.ellipse(378 + side * 32, 184 + j * 47 + side * 8, 12, 48, side * 0.8, 0, tau);
        c.fill();
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = tau * i / 6;
      c.fillStyle = i % 2 ? '#c94d19' : '#e88822';
      c.beginPath();
      c.ellipse(378 + Math.sin(a) * 39, 119 - Math.cos(a) * 39, 18, 42, a, 0, tau);
      c.fill();
    }
  });
  // Chip aggregate and a baked ring where the base of each vase meets the stone.
  const stone = finish('marble', 0xc3ac8b, 0.045, 0.03, 0.62);
  stone.map = canvasTex(512, 512, c => {
    c.fillStyle = '#f6eddd';
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7800; i++) {
      c.fillStyle = i % 3 ? '#74452260' : '#36221345';
      c.fillRect(512 * rng.next(), 512 * rng.next(), rng.range(0.3, 4), rng.range(0.5, 3));
    }
    // Cylinder cap UVs run along +Z and +X. Anchor the vase to the stone.
    const halo = c.createRadialGradient(166, 279, 29, 166, 279, 65);
    halo.addColorStop(0, '#241304d0');
    halo.addColorStop(1, 'transparent');
    c.fillStyle = halo;
    c.fillRect(0, 0, 512, 512);
  });
  stone.bumpMap = stone.map;
  stone.bumpScale = 0.008;
  const readingStone = stone.clone();
  readingStone.name = 'cafe_reading_table';
  readingStone.map = readingStone.bumpMap = canvasTex(512, 512, c => {
    c.drawImage(stone.map!.image as HTMLCanvasElement, 0, 0);
    for (const [x, y, radius] of [[332, 338, 54], [204, 388, 32]] as const) {
      const shade = c.createRadialGradient(x, y, radius * 0.64, x, y, radius * 1.6);
      shade.addColorStop(0, '#351903de');
      shade.addColorStop(1, '#35190300');
      c.fillStyle = shade;
      c.fillRect(0, 0, 512, 512);
    }
    c.translate(244, 156);
    c.rotate(0.1);
    c.shadowBlur = 20;
    c.shadowColor = '#271003';
    c.fillStyle = '#3a2819';
    c.fillRect(-87, -63, 174, 126);
  });
  const leaf = new THREE.SphereGeometry(1, 5, 3);
  // Cut flowers at the rounded end of the bar, with ivy trailing from the shelf above.
  disc(teal, -0.67, 1.258, 1.69, 0.096, 0.264, 0.133);
  disc(brass, -0.67, 1.39, 1.69, 0.103, 0.014);
  for (let j = 0; j < 13; j++) {
    const a = 2.4 * j, r = Math.sqrt(j) * 0.065;
    const x = -0.67 + r * Math.sin(a), z = 1.69 + r * Math.cos(a), y = 1.83 - r;
    rod(green, [-0.67, 1.36, 1.69], [x, y, z], 0.005);
    blade(green, x, y - 0.12, z, 0.124, 1.12, a);
    for (let i = 0; i < 6; i++) {
      const angle = i * tau / 6;
      blade(j % 3 ? shell : lily, x + Math.sin(angle) * 0.028, y, z + Math.cos(angle) * 0.028, 0.044, 1.03, angle);
    }
  }
  for (const side of [-1, 1]) {
    disc(oak, -2.91, 2.72, side * 1.57, 0.128, 0.185, 0.089);
    for (let i = 0; i < 17; i++) {
      blade(i % 2 ? green : vine, -2.72, 2.83 - 0.052 * i, side * 1.57 + Math.sin(7.4 * i) * 0.094,
        0.103 - i * 0.002, 0.73, 1.61 + Math.sin(i * 5.7));
    }
  }
  for (const table of tables) {
    const { point, pose, box, disc, rod, solid, coffee, blade } = placement(at(X + table.x, Y, Z + table.z, 0, table.yaw));
    const reading = table.setting === 'reading';
    disc(bronze, 0, 0.03, 0, 0.27, 0.06, 0.31);
    disc(brass, 0, 0.379, 0, 0.048, 0.66, 0.067);
    disc(brass, 0, 0.691, 0, 0.45, 0.033, 0.436, 36);
    disc(reading ? readingStone : stone, 0, 0.737, 0, 0.451, 0.059, 0.451, 36);
    solid(0, 0, 0.78, 0.78, 0.765);
    for (const s of seats(table)) {
      const cx = chairOffset * s;
      for (const [dx, dz] of feet) {
        rod(oak, [cx + dx, 0, dz], [cx + dx * 0.65, 0.448, dz * 0.665], 0.017);
      }
      disc(oak, cx, 0.432, 0, 0.234, 0.05, 0.223);
      disc(cane, cx, 0.462, 0, 0.215, 0.014);
      const arc = new THREE.CylinderGeometry(0.285, 0.235, 0.394, 14, 1, true, s * tau / 4 - 1.11, 2.22);
      mb.add(arc, cane, point(cx, 0.66, 0));
      for (const edge of [-1, 1]) {
        rod(oak, [cx + s * 0.1, 0.44, edge * 0.203], [cx + s * 0.13, 0.856, edge * 0.255], 0.017);
        rod(oak, [cx + s * 0.11, 0.668, edge * 0.233], [cx - s * 0.159, 0.622, edge * 0.204], 0.021);
        rod(oak, [cx - s * 0.159, 0.622, edge * 0.204], [cx - s * 0.115, 0.43, edge * 0.16], 0.017);
        disc(brass, cx + s * 0.109, 0.675, edge * 0.229, 0.022, 0.042);
      }
      mb.add(new THREE.TorusGeometry(0.285, 0.017, 6, 16, 2.22), oak, pose(cx, 0.855, 0, tau / 4, s > 0 ? 1.11 : Math.PI + 1.11));
      solid(cx, 0, 0.46, 0.46, 0.65);
      for (const side of [-1, 0, 1]) solid(cx + s * (side ? 0.185 : 0.25), side * 0.17, 0.17, 0.17, 0.866);
    }
    if (reading) {
      coffee(-0.145, 0.767, 0.134);
      rod(steel, [-0.029, 0.775, 0.107], [0.024, 0.775, 0.231], 0.006);
      disc(steel, 0.024, 0.774, 0.231, 0.018, 0.009);
    } else if (table.setting === 'coffee') {
      coffee(0.127, 0.767, 0.176);
      rod(steel, [0.227, 0.775, 0.062], [0.279, 0.775, 0.173], 0.006);
      disc(steel, 0.279, 0.774, 0.173, 0.018, 0.009);
    }
    disc(teal, -0.04, 0.844, -0.158, 0.033, 0.155, 0.059);
    for (let j = 0; j < 3; j++) {
      const tx = -0.04 + (j - 1) * 0.071;
      const ty = j === 1 ? 1.104 : 1.045;
      rod(green, [-0.04, 0.91, -0.158], [tx, ty, -0.158], 0.004);
      for (let i = 0; i < 5; i++) {
        const a = tau * i / 5;
        blade(lily, tx + 0.026 * Math.sin(a), ty, -0.158 + 0.026 * Math.cos(a), 0.046, 1.22, a);
      }
    }
    if (reading) {
      const guide = point(0.177, 0.772, -0.021, 1.47);
      mb.add(new THREE.BoxGeometry(0.329, 0.011, 0.254), teal, guide);
      mb.add(new THREE.BoxGeometry(0.314, 0.015, 0.241), shell, guide.clone().multiply(at(0, 0.012, 0)));
      const spread = new THREE.PlaneGeometry(0.315, 0.242, 20, 1);
      const surface = spread.getAttribute('position');
      for (let v = 0; v < surface.count; v++) {
        const t = Math.abs(surface.getX(v)) / 0.1575;
        surface.setZ(v, 0.016 * Math.sin(Math.PI * Math.sqrt(t)));
      }
      spread.computeVertexNormals();
      mb.add(spread, pages, guide.clone().multiply(at(0, 0.024, 0, -tau / 4)));
    } else if (table.setting === 'notebook') {
      box(teal, -0.2, 0.779, 0.073, 0.18, 0.022, 0.274, -0.29);
      box(shell, -0.2, 0.795, 0.073, 0.17, 0.013, 0.266, -0.29);
    }
    if (table.outside) {
      disc(brass, -0.233, 0.835, -0.092, 0.052, 0.136, 0.06);
      disc(glow, -0.233, 0.904, -0.092, 0.045, 0.009);
      for (let row = 0; row < 4; row++) for (let i = 0; i < 14; i++) {
        const a = tau * (i + row * 0.5) / 14;
        const r = 0.058 - row * 0.0014;
        mb.add(new THREE.BoxGeometry(0.006, 0.012, 0.012), glow,
          pose(-0.233 + r * Math.cos(a), 0.799 + row * 0.025, -0.092 + r * Math.sin(a), 0, -a)
            .multiply(at(0, 0, 0, tau / 8)));
      }
      for (const h of [0.778, 0.904]) {
        mb.add(new THREE.TorusGeometry(h < 0.8 ? 0.061 : 0.052, 0.004, 5, 20), bronze,
          pose(-0.233, h, -0.092, tau / 4));
      }
    }
  }
  // Each frond bends over the parapet. Vary the drape of the leaflets
  // independently of their azimuth so the long falls have a broken edge.
  for (let i = 0; i < 54; i++) {
    const a = i * tau / 54;
    const length = rng.range(0.3, 1.01);
    for (let n = 0; n < 6; n++) {
      const strip = new THREE.PlaneGeometry(1, 1, 1, 8);
      const vertices = strip.getAttribute('position');
      const overhang = rng.range(0.25, 0.66);
      const fall = length * rng.range(0.3, 1.17);
      const drift = rng.range(-0.44, 0.44);
      const lift = rng.range(0.25, 0.78);
      const width = rng.range(0.105, 0.19);
      for (let row = 0; row <= 8; row++) {
        const t = 1 - row / 8;
        const r = 4.88 + overhang * Math.sin(t * 1.82);
        const y = 3.58 + lift * Math.sin(t * Math.PI) - fall * t * t;
        for (let edge = 0; edge < 2; edge++) {
          const side = (2 * edge - 1) * width;
          vertices.setXYZ(row * 2 + edge, r + side * drift, y + side * 0.34, drift * t + side);
        }
      }
      strip.computeVertexNormals();
      mb.add(strip, fern, point(0, 0, 0, -a));
    }
  }
  for (let i = 0; i < 90; i++) {
    const a = tau * i / 90;
    const x = Math.cos(a), z = Math.sin(a);
    for (let j = 0; j < 6; j++) {
      const r = rng.range(4.39, 4.99);
      blade(j % 2 ? green : vine, x * r, rng.range(3.59, 3.81), z * r, rng.range(0.19, 0.42), rng.range(0.2, 1.5), rng.range(0, tau));
    }
    if (i % 5 < 3) {
      const h = rng.range(4.07, 4.43);
      rod(green, [4.7 * x, 3.58, 4.7 * z], [4.94 * x, h, 4.94 * z], 0.012);
      for (let j = 0; j < 6; j++) {
        const angle = j * tau / 6;
        blade(lily, 4.94 * x + 0.089 * Math.sin(angle), h + 0.054, 4.94 * z + 0.089 * Math.cos(angle), 0.12, 1, angle);
      }
    }
  }
}
