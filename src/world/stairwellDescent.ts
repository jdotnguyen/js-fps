import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { slab } from './kit/shapes.ts';
import type { lobbyPaint } from './stairwellDetail.ts';

type Texture = Parameters<typeof lobbyPaint>[0];
type Own = Parameters<typeof lobbyPaint>[1];

/** Seamed and riveted wall plating. Damp and oxide run down from each row of fixings. */
export function descentSteel(texture: Texture, own: Own): THREE.MeshStandardMaterial {
  const map = texture(1024, 1024, (c) => {
    let seed = 811;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    c.fillStyle = '#798887';
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 650; i++) {
      const x = rand() * 1024, y = rand() * 1024, r = 16 + rand() * 85;
      const wash = c.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, i % 4 ? '#152e3221' : '#a75f3625');
      wash.addColorStop(1, '#15373100');
      c.fillStyle = wash;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (const x of [0, 512]) {
      c.fillStyle = '#192021';
      c.fillRect(x, 0, 5, 1024);
      c.fillRect(x, 0, 512, 6);
      c.fillStyle = '#bec2b5';
      c.fillRect(x + 5, 0, 2, 1024);
      c.fillRect(x, 6, 512, 2);
      for (const dx of [21, 496]) {
        for (let i = 0; i < 7; i++) {
          const y = 26 + i * 162;
          for (let n = 0; n < 15; n++) {
            c.fillStyle = n % 3 ? '#582c1219' : '#28211e1f';
            c.fillRect(x + dx + rand() * 14 - 8, y, 1 + rand() * 3, 9 + rand() ** 3 * 115);
          }
          c.fillStyle = '#242726';
          c.fillRect(x + dx - 5, y - 5, 11, 11);
          c.fillStyle = '#b9b7a2';
          c.fillRect(x + dx - 4, y - 5, 8, 4);
        }
      }
    }
    for (let i = 0; i < 22000; i++) {
      c.fillStyle = i % 3 ? '#301b1659' : '#dfdac13f';
      c.fillRect(rand() * 1024, rand() * 1024, 1 + rand() * 2, 1 + rand() ** 6 * 7);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.25, 1 / 2.15);
  map.anisotropy = 4;
  return own(new THREE.MeshStandardMaterial({
    map, metalness: 0.24, roughness: 0.59, bumpMap: map, bumpScale: 0.004,
  }));
}

/** Middle courses only. No collision, no additional lights. The original circuit owns every glass diffuser. */
export function dressDescent(root: THREE.Group, steel: THREE.MeshStandardMaterial, dark: THREE.Material,
  rail: THREE.MeshStandardMaterial, glass: THREE.MeshStandardMaterial[], texture: Texture, own: Own): void {
  const amber = own(rail.clone());
  amber.color.setHex(0xec7627);
  amber.roughness = 0.51;
  const atlas = texture(1024, 1536, (c) => {
    c.fillStyle = '#ffb540';
    c.font = '900 346px Arial';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    for (let n = 0; n < 7; n++) {
      const x = (n % 2) * 512;
      const y = Math.floor(n / 2) * 384;
      c.fillText('0' + (n + 2), x + 256, y + 207);
      for (const cut of [160, 351]) c.clearRect(x + cut, y, 11, 384);
    }
    for (let i = 0; i < 7300; i++) c.clearRect(i * 283 % 1024, (i * 71 + i * i) % 1536, 1 + i % 5, 1 + i % 8);
  });
  atlas.anisotropy = 4;
  const ochre = own(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, roughness: 0.84 }));
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (m: THREE.Material, g: THREE.BufferGeometry) => {
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(g);
  };
  const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    add(m, slab(w, h, d, 1).translate(x, y, z));
  const upright = (m: THREE.Material, x: number, y: number, z: number, r: number, h: number) =>
    add(m, new THREE.CylinderGeometry(r, r, h, 10).translate(x, y, z));
  const stamp = (n: number, x: number, y: number, z: number, angle: number, width: number) => {
    const g = new THREE.PlaneGeometry(width, width * 0.77);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) + n % 2) / 2, (uv.getY(i) + 3 - Math.floor(n / 2)) / 4);
    }
    add(ochre, g.rotateY(angle).translate(x, y, z));
  };
  // Glazed bulkhead ovals sit in a metal backplate with criss-crossing guard bars.
  const lamp = (lens: THREE.Material, x: number, y: number, z: number, yaw: number) => {
    const place = (m: THREE.Material, g: THREE.BufferGeometry) => add(m, g.rotateY(yaw).translate(x, y, z));
    place(dark, new THREE.BoxGeometry(0.319, 0.498, 0.056).translate(0, 0, 0.03));
    place(lens, new THREE.SphereGeometry(1, 12, 10).scale(0.114, 0.211, 0.099).translate(0, 0, 0.056));
    for (const offset of [-0.13, 0, 0.13]) {
      const r = offset === 0 ? 0.132 : 0.11;
      place(dark, new THREE.TorusGeometry(r, 0.011, 4, 10, Math.PI).rotateX(Math.PI / 2).translate(0, offset, 0.052));
    }
    for (const side of [-1, 1]) {
      place(dark, new THREE.TorusGeometry(0.221, 0.01, 4, 12, Math.PI)
        .scale(1, 0.52, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0.056 * side, 0, 0.055));
    }
  };
  const east = Math.PI / 2;
  // Running trunks alongside the north landing, at the inner switchback and across the void.
  for (const [x, z, dx, dz] of [[3.08, -5.89, 0.134, 0], [1.023, -1.88, 0, 0.122], [-5.89, -0.78, 0, 0.139], [0.61, 5.86, 0.152, 0]] as const) {
    for (const i of [-1, 0, 1]) upright(amber, x + dx * i, 18, z + dz * i, 0.048, 28);
    for (let y = 4.18; y < 32; y += 2) {
      box(dark, x, y, z, 0.142 + dx * 2, 0.073, 0.142 + dz * 2);
      for (const i of [-1, 0, 1]) upright(steel, x + dx * i, y, z + dz * i, 0.062, 0.13);
    }
  }
  box(steel, 1.034, 18, -2.68, 0.21, 28, 1.18);
  for (let n = 0; n < glass.length; n++) {
    const base = 4 + n * 4;
    const lens = glass[n]!;
    // From the last steps, the turn past the riser, and the lift bridge respectively.
    stamp(n, 4.46, base + 1.34, -5.992, 0, 2.53);
    stamp(n, 1.15, base + 1.72, -2.68, east, 1.22);
    stamp(n, -5.99, base + 1.34, -2.55, east, 2.99);
    lamp(lens, 1.139, base + 2.62, -2.68, east);
    lamp(lens, 4.46, base + 2.76, -5.997, 0);
    lamp(lens, -5.997, base + 2.76, -2.55, east);
    lamp(lens, 5.997, base + 3.77, 0.84, -east);
    lamp(lens, 2.42, base + 3.55, 5.997, Math.PI);
    // Angle straps and bolted stringer plates at the landing. The outer flights remain free to shear.
    for (const y of [base + 0.13, base + 2.17, base + 3.79]) {
      box(dark, 1.044, y, -2.68, 0.229, 0.084, 1.204);
      for (const z of [-3.16, -2.2]) box(steel, 1.17, y, z, 0.036, 0.049, 0.049);
    }
    box(steel, -1.21, base - 0.123, -3.395, 4.57, 0.217, 0.073);
    box(steel, 1.129, base + 1.84, 2.98, 0.099, 0.29, 2.74);
    for (const x of [1.125, 3.268]) {
      add(steel, slab(0.071, 0.192, 5.188, 1).rotateX(-Math.atan2(2, 4.8)).translate(x, base + 0.942, -0.8));
      for (let j = 0; j < 5; j++) {
        const u = (2 * j + 0.5) / 10;
        box(dark, x, base + 2 * u + 0.02, -3.2 + 4.8 * u, 0.09, 0.19, 0.107);
      }
    }
  }
  for (const [material, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.receiveShadow = true;
    root.add(mesh);
    for (const part of parts) part.dispose();
  }
}
