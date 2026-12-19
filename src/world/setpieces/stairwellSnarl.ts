import * as THREE from 'three';
import { fbm3 } from '../../actors/noise3.ts';
import { fbm } from '../../render/tex/noise.ts';
import { FACE_AXIS, GRASP, SLIP } from '../deckNineFall.ts';
import { STAIRWELL_HEAD_SCALE } from './stairwellBuild.ts';

const { sin, cos, abs, exp, PI } = Math;
const smooth = THREE.MathUtils.smoothstep;
const bump = (x: number, y: number) => exp(-x * x - y * y);
type Point = [x: number, y: number, z: number, tint: number, shade: number];

// Fine creases run across the stretched skin. The same tile modulates pigment and relief.
function skinTexture(): THREE.DataTexture {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size;
    const v = Math.floor(i / size) / size;
    const warp = fbm(u, v, 5, 6, 3, 41);
    const pores = fbm(u, v + warp * 0.13, 19, 42, 3, 58);
    const h = Math.min(255, 70 + 180 * pores + 58 * warp);
    pixels.set([h, h, h, 255], i * 4);
  }
  const tile = new THREE.DataTexture(pixels, size, size);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.generateMipmaps = true;
  tile.minFilter = THREE.LinearMipmapLinearFilter;
  tile.magFilter = THREE.LinearFilter;
  tile.needsUpdate = true;
  return tile;
}

// Two sculpts with identical topology. Dimensions are centimetres in the face frame:
// the existing skin reaches 31 cm in front of the head pivot, behind the throat.
function sculpt(open: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  // Blood coordinates stay attached to the same vertices through the roar.
  // X runs across the jaw, Y follows the surface from tooth to chin, Z masks it.
  const blood: number[] = [];
  const indices: number[] = [];
  const tint = new THREE.Color();
  function patch(
    cols: number, rows: number, point: (u: number, v: number) => Point,
    stain?: (x: number, u: number, v: number) => [number, number, number],
  ): void {
    const start = positions.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const [x, y, z, color, shade] = point(i / cols, j / rows);
        positions.push(x + 2, y, z);
        if (!open) {
          if (stain) blood.push(...stain(x, i / cols, j / rows));
          else blood.push(0, 0, 0);
          tint.setHex(color).multiplyScalar(shade);
          colors.push(tint.r, tint.g, tint.b);
          uvs.push((x + z * 0.29) / 36, (y - z * 0.38) / 36);
        }
        if (j === rows || i === cols) continue;
        const a = start + j * (cols + 1) + i;
        const b = a + cols + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }

  // The upper lip peels back while most of the travel comes from the lower jaw.
  const top = 1.8 + 2.5 * open;
  const bottom = -9 - 14 * open;
  const mid = (top + bottom) / 2;
  const height = (top - bottom) / 2;
  const width = 13.4 + 1.1 * open;
  // Section from the dark palate through the gum and rolled lip into the cheek.
  // [horizontal radius, vertical radius, projection, albedo]
  const profile = [
    [0, 0, 32.6, 0x050205],
    [width * 0.6, height * 0.63, 33.4, 0x14070b],
    [width - 1, height - 1, 35, 0x310f14],
    [width, height, 39, 0x682b2a],
    [width, height, 42.6, 0x421e20],
    [width + 0.5, height + 0.7, 43.6, 0x784b43],
    [width + 1.4, height + 1.5, 43.7, 0x796758],
    [width + 2.6, height + 2.8, 42.5, 0x493932],
    [width + 3.3, height + 3.6, 41, 0x372520],
    [width + 4.5, height + 5, 41.6, 0x77665c],
    [width + 5.8, height + 6.5, 39.6, 0x50453b],
    [width + 7.1, height + 8, 37.2, 0x3b322c],
    [width + 8.4, height + 9, 36.8, 0x6b5d53],
    [width + 9.8, height + 10, 31, 0x49413d],
    [width + 12, height + 11, 22, 0x584d47],
    [width + 14, height + 12, 3, 0x332b29],
  ] as const;
  patch(104, profile.length - 1, (u, v) => {
    const a = u * 2 * PI;
    const [rx, ry, depth, color] = profile[Math.round(v * (profile.length - 1))]!;
    const side = Math.sign(cos(a)) * abs(cos(a)) ** 0.76;
    const rise = Math.sign(sin(a)) * abs(sin(a)) ** 0.76;
    const grain = fbm3(10 * cos(a), 10 * sin(a), v * 15, 67);
    const fold = sin(31 * a + sin(7 * a) + 4 * v) * 0.49 + 0.55 * sin(11 * a) + 1.1 * grain;
    const flesh = smooth(v, 0.24, 0.66);
    const x = rx * side * (1 + 0.1 * rise) + flesh * (0.45 * fold + sin(4 * a));
    const y = mid + ry * rise + side * (0.72 + 0.5 * rise) + flesh * (0.4 * fold - 1.4 * cos(4 * a));
    const z = depth + flesh * (fold - 8 * side ** 2 - 1.8 * rise + sin(3 * a)) - 3 * side ** 2 * v;
    return [x, y, z, color, Math.max(0.08, 0.65 + fold * 0.24 + 0.4 * grain)];
  }, (x, u, v) => {
    // The gum meets the tooth roots at row 3. Only the lower roll is wet.
    const row = v * (profile.length - 1);
    return [x, (row - 3) * 1.4, smooth(-sin(2 * PI * u), 0.39, 0.78) * smooth(row, 1, 3)];
  });

  // Broad cheekbones and blind sockets under the inward-sloping brow. Sink the
  // perimeter into the original skull and wrinkle the skin across the bridge.
  patch(72, 44, (u, v) => {
    // Map the grid to an oval so even the corners end inside the skull.
    const dx = 1 - 2 * u;
    const dy = 2 * v - 1;
    const x = 24 * dx * Math.sqrt(1 - 0.5 * dy * dy);
    const y = 14 + 18 * dy * Math.sqrt(1 - 0.5 * dx * dx);
    const grain = fbm3(x * 0.45, y * 0.55, 1, 81);
    const d = abs(x);
    const orbit = y - 14.5 - 0.33 * (d - 11) + 0.55 * sin(x * 0.27) + grain;
    const socket = bump((d - 12) / 5.3, orbit / 2.7);
    const brow = bump((d - 11) / 6.5, (orbit - 3.5) / 1.8);
    const nose = bump(x / 6, (y - 9) / 6.8);
    const nostril = bump((d - 3.4) / 1.6, (y - 9 - d * 0.34) / 1.35);
    const furrows = 0.46 * sin(2.1 * x + y * 0.55 + grain) * bump(x / 8, (y - 16) / 6)
      + 0.48 * sin(2.6 * orbit + sin(x)) * bump((d - 14) / 6, (y - 12) / 7) + grain;
    const radius = Math.hypot(x / 24, (y - 14) / 18);
    const base = 35.7 - 0.022 * x * x - 0.036 * (y - 14) ** 2 - 16 * radius ** 6;
    const z = base + 2.7 * brow - 1.5 * socket + 10 * nose - 2.4 * nostril + furrows
      + 4 * bump((d - 16) / 6, (y - 7) / 4);
    const shade = 0.9 + 0.23 * brow + furrows * 0.2 + 0.33 * grain;
    return [x, y, z, 0x685c56, Math.max(0.1, shade) * (1 - 0.98 * socket) ** 3 * (1 - nostril) ** 4];
  });

  // The tongue stays low and behind the incisors, leaving the throat in shadow.
  patch(22, 10, (u, v) => {
    const x = 10 * (1 - 2 * u);
    const arch = 1 - (x / 10) ** 2;
    return [x, bottom + 6 * arch * v, 36 + 3.4 * arch * sin(PI * v) - 0.7 * bump(x / 2, v),
      0x883539, 0.08 + arch * (1 - v)];
  });

  // The crowns follow a horseshoe. Broader worn incisors, longer hooked
  // canines and dark roots tucked just behind the lip on both jaws.
  for (const sign of [1, -1]) {
    for (let i = 0; i < 10; i++) {
      const t = (i - 4.5) / 5;
      const canine = i === 1 || i === 8;
      const length = (canine ? 7.4 : 5.6) + 0.66 * sin(73 * i + sign);
      const base = mid + sign * height * (1 - abs(t) ** 3 * 0.37) + t * (0.72 + sign * 0.5);
      patch(10, 5, (u, v) => {
        const a = -sign * u * 2 * PI;
        const taper = (1 - (canine ? 0.64 : 0.28) * v) * (1 - smooth(v, 0.78, 1));
        const x = t * (width - 0.9) + 1.39 * cos(a) * taper - t * v * v * 0.68;
        const y = base + sign * (1.15 - length * v) + 0.22 * sin(a + i) * taper;
        const z = 40 + sign * 0.9 - 4.8 * t * t + 1.18 * sin(a) * taper - v * v;
        return [x, y, z, v < 0.3 ? 0x886249 : 0xe6cca0, (0.52 + 0.54 * v) * (1 - 0.48 * t * t)];
      }, sign < 0 && i >= 2 && i <= 6 ? (x, u, v) => {
        // Leave a sliver of enamel on each crown. The wet edge rises higher
        // on one side of the tooth and pools at its base.
        const edge = 0.64 + 0.14 * sin(4.3 * i) + 0.17 * cos(u * 2 * PI + i);
        const wet = 1 - smooth(v, edge - 0.17, edge + 0.15);
        return [x, -v * length, wet];
      } : undefined);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (!open) {
    geometry.setAttribute('bloodFlow', new THREE.Float32BufferAttribute(blood, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  }
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** One head-bound draw. Stalker.dispose owns it along with the imported skin. */
export function fitStairwellSnarl(head: THREE.Object3D) {
  const geometry = sculpt(0);
  const open = sculpt(1);
  geometry.morphAttributes.position = [open.getAttribute('position')];
  geometry.morphAttributes.normal = [open.getAttribute('normal')];
  const skin = skinTexture();
  const face = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.48, map: skin, bumpMap: skin, bumpScale: 0.006,
  }));
  // Use the painted occlusion to keep the throat dark under Giles's beam.
  // A little diffuse fill lets the enamel read under the shadow of the lip.
  face.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
      #include <lights_physical_fragment>
      float occlusion = smoothstep(0.004, 0.085, diffuseColor.g);
      material.specularColor *= occlusion;
      material.specularColorBlended *= occlusion;
      material.specularF90 *= occlusion;
      totalEmissiveRadiance += 0.38 * diffuseColor.rgb * smoothstep(0.08, 0.32, diffuseColor.g);
    `);
  };
  face.name = 'stairwell_stalker_snarl';
  const right = new THREE.Vector3(-0.36, 0.422, 0.875);
  const up = new THREE.Vector3().crossVectors(FACE_AXIS, right).normalize();
  right.crossVectors(up, FACE_AXIS);
  face.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, FACE_AXIS));
  face.scale.setScalar(0.01 * STAIRWELL_HEAD_SCALE / head.getWorldScale(new THREE.Vector3()).x);
  head.add(face);
  const update = (t: number) => {
    const catchRoar = smooth(t, 0, 0.23) - smooth(t, 0.43, GRASP);
    const lift = smooth(t, GRASP, GRASP + 0.48);
    const strain = smooth(t, 2.3, 2.79) - smooth(t, SLIP - 0.52, SLIP);
    const release = smooth(t, SLIP + 0.13, SLIP + 0.88);
    face.morphTargetInfluences![0] = 0.68 * catchRoar + (lift - 0.24 * strain) * (1 - release);
  };
  return { face, update };
}
