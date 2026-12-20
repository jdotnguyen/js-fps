import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { paint, type BodyGeometry } from './bodyGeometry.ts';
import { JOINT_INDEX } from './skeleton.ts';

/** Bring the long, shoulder-weighted cards up behind the ears. Keep their
 * original atlas and alpha cutouts, but let the shorter hair turn with the skull. */
function gatherHair(body: BodyGeometry): void {
  const neck = new THREE.Vector3(...body.jointOffsets.head!);
  const chest = new THREE.Vector3(...body.jointOffsets.neck!).add(neck);
  for (const part of body.parts) {
    if (part.surface !== 'PackedMaterial002') continue;
    const g = part.geometry, pos = g.getAttribute('position');
    const index = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
    const origin = part.bone === 'chest' ? chest : part.bone === 'neck' ? neck : new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(origin);
      const tuck = THREE.MathUtils.smoothstep(-p.y, -0.053, 0.115);
      p.x *= 1 - 0.23 * tuck;
      p.z += 0.085 * tuck;
      if (p.y < 0.036) p.y = 0.036 + (p.y - 0.036) * 0.47;
      pos.setXYZ(i, p.x, p.y, p.z);
      index.setXYZW(i, JOINT_INDEX.head, 0, 0, 0);
      weights.setXYZW(i, 1, 0, 0, 0);
    }
    part.bone = 'head';
  }
}

type Point = [number, number, number];

/** Swept, tapered locks in head-local millimetres. All the strands share the
 * existing body material and one indexed mesh with the rest of the uniform. */
export function styleHair(body: BodyGeometry): void {
  gatherHair(body);
  const rng = new Rng('castell');
  const vertices: number[] = [], triangles: number[] = [], shades: number[] = [];
  const sides = 5;
  const lock = (points: Point[], width: number, tone: number) => {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const segments = points.length + 6;
    const frames = path.computeFrenetFrames(segments, false);
    const centers = path.getSpacedPoints(segments);
    const first = vertices.length / 3;
    const tip = new THREE.Vector3();
    for (let j = 0; j <= segments; j++) {
      const t = j / segments, center = centers[j]!;
      const r = width * (0.75 + 0.28 * Math.sin(t * Math.PI)) * (1 - 0.98 * t ** 3);
      for (let k = 0; k < sides; k++) {
        const a = k * 2 * Math.PI / sides;
        tip.copy(center).addScaledVector(frames.normals[j]!, r * Math.cos(a))
          .addScaledVector(frames.binormals[j]!, r * Math.sin(a) * 0.69);
        vertices.push(tip.x / 1000, tip.y / 1000, tip.z / 1000);
        shades.push(tone * (0.6 + 0.5 * Math.sin(t * 2.2)) * (k === 1 ? 1.32 : 1));
        if (j === segments) continue;
        const u = first + j * sides + k, v = first + j * sides + (k + 1) % sides;
        triangles.push(u, v, u + sides, v, v + sides, u + sides);
      }
    }
  };
  // Off-centre part, a broad sweep over each temple and loose tips at the jaw.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const f = i / 9, depth = 60 * f;
      lock([[12, 136 + 44 * f, -121 + depth], [12 + s * 32, 154 + 38 * f, -135 + depth],
        [s * (61 + 14 * f), 132 + 34 * f, -128 + depth], [s * (78 + 14 * f), 96, -106 + depth],
        [s * (74 + 24 * f), 56, -87 + depth], [s * (99 + rng.range(-7, 9)), 29, -72 + depth],
        [s * (100 + rng.range(-15, 14)), 15 + rng.range(-24, 9), -46 + depth]], rng.range(2, 5.8), rng.range(0.69, 1.28));
    }
    for (let i = 0; i < 8; i++) {
      const z = -68 + i * 15;
      lock([[s * 65, 123, z - 25], [s * 88, 90, z - 21], [s * 96, 56, z],
        [s * 90, 7, z + 14], [s * 70, -29, z + 18], [s * 46, -16, z + 8]], rng.range(5, 9), rng.range(0.65, 1.1));
    }
    for (let i = 0; i < 5; i++) {
      const x = 56 + 4 * i;
      lock([[s * x, 125, -109], [s * x, 95, -136 + i * 3], [s * (x - 5), 57, -119 + i * 4],
        [s * (x + 16), 37, -102], [s * (x + 17), rng.range(-19, 21), -92]], rng.range(0.7, 2.2), rng.range(0.82, 1.6));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  const base = new THREE.Color(0x482d22);
  let i = 0;
  body.parts.push({ bone: 'head', layer: 'body', geometry: paint(g, (_, c) => {
    c.copy(base).multiplyScalar(shades[i++]!);
    return 0;
  }) });
}
