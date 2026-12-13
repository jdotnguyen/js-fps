import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, cylinderBetween, type MergeBuilder } from './geom.ts';

/** The south path flares to meet the whole threshold. The mesh, footfall
 * surface and exclusion zones all follow the same curve in dome space. */
export function gardenSection(z: number) {
  const t = THREE.MathUtils.clamp((z - 5.2) / 17.6, 0, 1);
  const x = 1.24 * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t);
  const half = 1.1 + 1.3 * THREE.MathUtils.smoothstep(z, 18, 22.8);
  return { x, half, z };
}

export const gardenWalk = Array.from({ length: 45 }, (_, i) => gardenSection(5.2 + 0.4 * i));

function pave(mb: MergeBuilder, floor: number, stone: THREE.Material): void {
  const ribbon = new THREE.PlaneGeometry(1, 1, 1, gardenWalk.length - 1);
  const { position, uv } = ribbon.attributes;
  gardenWalk.forEach(({ x, half, z }, i) => {
    for (const side of [-1, 1]) {
      const u = x + side * half;
      const k = 2 * i + (side === 1 ? 1 : 0);
      position!.setXYZ(k, u, floor + 0.01, z);
      uv!.setXY(k, u / 2, -z / 2);
      if (i === 0) continue;
      const last = gardenWalk[i - 1]!;
      const v = last.x + side * last.half;
      const angle = Math.atan2(u - v, z - last.z);
      const edge = new THREE.BoxGeometry(0.15, 0.082, Math.hypot(u - v, z - last.z) + 0.024);
      mb.add(edge, stone, at((u + v) / 2 + side * 0.066, floor + 0.022, (z + last.z) / 2, 0, angle));
    }
  });
  ribbon.computeVertexNormals();
  mb.add(ribbon, stone);
}

/** The collection beds beside the south walk. Everything stays below the shins
 * and off the walking surface apart from the thin scatter of leaves. */
export function dressGardenPath(
  mb: MergeBuilder, floor: number, stone: THREE.Material, steel: THREE.Material, enamel: THREE.Material,
  texture: (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => THREE.Texture,
): void {
  pave(mb, floor, stone);
  const rng = new Rng('cons:planting');
  const brass = new THREE.MeshStandardMaterial({ name: 'cons_brass', color: 0xb78445, metalness: 0.63, roughness: 0.48 });
  const tag = new THREE.MeshStandardMaterial({
    name: 'cons_botanical_labels', roughness: 0.56,
    map: texture(256, 128, (c) => {
      c.fillStyle = '#d4cdb4';
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = '#194435';
      c.fillRect(0, 0, 256, 32);
      c.fillStyle = '#f2e6ce';
      c.font = 'bold 17px monospace';
      c.fillText('THALASSA  /  BOTANY', 10, 23);
      c.fillStyle = '#233729';
      c.font = 'bold 22px serif';
      c.fillText('Pteridophyta', 12, 63);
      c.font = '15px monospace';
      c.fillText('FERNS   •   BED 09', 12, 87);
      for (let i = 0; i < 87; i++) c.fillRect(12 + i * 2, 99, rng.range(0.5, 2.1), 15);
    }),
  });
  // Low copper irrigation header and staggered branch unions. Leave the
  // crossing at the centre, the way to the pump, and all five ramps open.
  for (const side of [-1, 1]) {
    const edge = (z: number): number => {
      const p = gardenSection(z);
      return p.x + (p.half + 0.36) * side;
    };
    for (const end of [-1, 1]) {
      for (let u = 6; u < 22; u += 0.5) {
        const a = u * end, b = (u + 0.5) * end;
        mb.add(cylinderBetween(new THREE.Vector3(edge(a), floor + 0.105, a), new THREE.Vector3(edge(b), floor + 0.105, b), 0.045, 8), steel);
      }
      for (let i = 0; i <= 8; i++) {
        const z = (6 + i * 2) * end;
        const x = edge(z);
        mb.add(new THREE.CylinderGeometry(0.062, 0.062, 0.09, 10), brass, at(x, floor + 0.105, z, Math.PI / 2));
        mb.add(new THREE.BoxGeometry(0.14, 0.075, 0.14), steel, at(x, floor + 0.038, z));
        if (i === 1 || i === 6) {
          mb.add(new THREE.CylinderGeometry(0.014, 0.019, 0.14, 8), brass, at(x, floor + 0.207, z));
          mb.add(new THREE.TorusGeometry(0.089, 0.012, 5, 16), brass, at(x, floor + 0.274, z, Math.PI / 2));
          for (const a of [0, Math.PI / 2]) mb.add(new THREE.BoxGeometry(0.17, 0.016, 0.016), brass, at(x, floor + 0.274, z, 0, a));
        }
      }
      for (const u of [9, 14, 20]) {
        const z = (u + rng.range(-0.8, 0.8)) * end;
        const x = edge(z);
        const yaw = -side * 0.93 + (end < 0 ? Math.PI : 0);
        mb.add(new THREE.BoxGeometry(0.021, 0.42, 0.021), steel, at(x, floor + 0.203, z));
        mb.add(new THREE.BoxGeometry(0.32, 0.165, 0.014), enamel, at(x, floor + 0.42, z, -0.53, yaw));
        mb.add(new THREE.PlaneGeometry(0.311, 0.156), tag, at(x, floor + 0.42, z, -0.53, yaw).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.008)));
      }
    }
  }

  // Folded windfall in small drifts. Batch each colour once, with a raised
  // central rib so the wet leaves catch the low emergency lights.
  for (const color of [0x6d5126, 0x73522e, 0x5e6822]) {
    const p: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < 275; i++) {
      const offset = rng.range(0.18, 1.07) * (rng.chance(0.5) ? 1 : -1);
      const z = rng.range(5.68, 22.55) * (rng.chance(0.5) ? 1 : -1);
      const { x: mid, half } = gardenSection(z);
      const x = mid + offset * half / 1.1;
      const a = rng.range(0, 2 * Math.PI);
      const length = rng.range(0.037, 0.108);
      const h = floor + 0.014 + rng.range(0, 0.005);
      const v = p.length / 3;
      const point = (u: number, w: number, y: number) => p.push(
        x + length * (u * Math.cos(a) + w * Math.sin(a)), h + y * length,
        z + length * (w * Math.cos(a) - u * Math.sin(a)),
      );
      point(-1, 0, 0.05);
      point(-0.17, 0.39, 0);
      point(0, 0, 0.14);
      point(1, 0, 0.1);
      point(-0.17, -0.39, 0);
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4, v + 2, v + 4, v);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mb.add(geo, new THREE.MeshStandardMaterial({ name: 'cons_windfall', color, roughness: 0.54 }));
  }
}
