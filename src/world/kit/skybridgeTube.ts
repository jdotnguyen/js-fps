import * as THREE from 'three';
import { pipeUnion } from './ceilingServices.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { lathe } from './shapes.ts';

const PI = Math.PI;
const V = THREE.Vector3;
const HALF = PI / 2;

/** Rolled tread plate. The joints are physical, so the pattern runs continuously
 * up to the edge of each sheet. Reuse the height signal for roughness and relief. */
function deckPlate(): THREE.MeshStandardMaterial {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x % 16 - 7.5;
      const v = y % 16 - 7.5;
      const direction = ((x >> 4) + (y >> 4)) % 2 ? 1 : -1;
      const tread = Math.max(0, 1 - Math.hypot((u - direction * v) / 10, (u + direction * v) / 3.5));
      const wear = Math.sin(PI / 64 * (x + 8 * Math.sin(y * PI / 32))) * 9;
      const grit = Math.sin(x * 125 + y * 917 + x * y * 0.13) * 13;
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 134 + 100 * tread + wear + grit;
      pixels[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.25);
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: 'bridge_tread', map, color: 0x626163, metalness: 0.52, roughness: 0.66,
    roughnessMap: map, bumpMap: map, bumpScale: 0.0028,
  });
}

/** The two work lights throw forward onto the locks. Keep the third over the chart. */
export function bridgeLampPositions(length: number): number[] {
  const end = length / 2 - 2.65;
  return [-end, 0, end];
}

/** The bridge is one pressure tube, 24 m unless `length` says otherwise (whole 4 m cells). Its origin is on the walking
 * surface, +Z at the Signals end, -Z at the gallery. The side restraints retain their original
 * collision envelope and leave the eastern schematic and the vent clear. */
export function buildPressureTube(length = 24): THREE.Group {
  const mb = new MergeBuilder();
  const half = length / 2;
  const steel = (name: string, color: number, roughness: number, metalness: number) =>
    new THREE.MeshStandardMaterial({ name, color, roughness, metalness });
  const iron = steel('bridge_rings', 0x424b51, 0.48, 0.6);
  const graphite = steel('bridge_gaskets', 0x19242b, 0.65, 0.42);
  const bright = steel('bridge_handrails', 0x8d8b82, 0.32, 0.68);
  const ivory = steel('bridge_services', 0xc4b59a, 0.5, 0.3);
  const ochre = steel('bridge_ochre', 0xd79534, 0.55, 0.17);
  const orange = steel('bridge_lifering', 0xd14b17, 0.59, 0.12);
  const emitter = new THREE.MeshStandardMaterial({
    name: 'bridge_warm', color: 0x352214, emissive: 0xffc988, emissiveIntensity: 1.42, roughness: 0.85,
  });
  const tread = deckPlate();
  const glass = new THREE.MeshStandardMaterial({
    name: 'bridge_glass', color: 0x091c26, emissive: 0x113a53, roughness: 0.28, metalness: 0.06,
    transparent: true, opacity: 0.29, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  // Broken, grazing glints from the real lamps. Preserve the view at normal incidence.
  glass.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vTube;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTube = position;');
    shader.fragmentShader = 'varying vec3 vTube;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      #include <opaque_fragment>
      vec3 eye = normalize(vViewPosition);
      vec3 r = transformDirectionByInverseViewMatrix(reflect(-eye, normal), viewMatrix);
      float graz = pow(max(0., 1. - abs(dot(eye,normal))), 3.);
      float side = sign(vTube.x);
      float along = vTube.z + r.z * min(12., 1.6 / max(.15,abs(r.x)));
      vec3 source = vec3(side * 1.54, 0.93, 4. * clamp(floor(along / 4. + .5), -2., 2.));
      float glint = pow(clamp(dot(r,normalize(source - vTube)),0.,1.),180.);
      float streak = 0.5 + 0.5 * sin(73.0 * vTube.z + 0.4 * vTube.y + sin(211.0 * vTube.z));
      float drift = vTube.z + side * vTube.y * .37;
      float pool = .48 + .17 * sin(drift * .94) + .09 * sin(drift * 2.13 + vTube.y) + .03 * cos(drift * 8.);
      gl_FragColor.rgb += vec3(.001,.095,.18) * pool * smoothstep(.25, 4., vTube.y);
      gl_FragColor.rgb += (0.04 + 0.23 * graz) * vec3(0.015, 0.11, 0.17) + glint * vec3(0.87, 0.49, 0.21) * streak;
      gl_FragColor.a += 0.14 * graz;
    `);
  };
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number): void =>
    mb.add(new THREE.BoxGeometry(w, h, d), mat, at(x, y, z));
  const along = (mat: THREE.Material, x: number, y: number, r: number, start = 0.02 - half, end = half - 0.02): void =>
    mb.add(new THREE.CylinderGeometry(r, r, end - start, 12), mat, at(x, y, (start + end) / 2, HALF));
  const pipe = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, radius: number): void =>
    mb.add(cylinderBetween(a, b, radius, 6), mat);

  // Double seals and bolt heads follow the hoop, including its straight legs.
  const radius = 1.91;
  const axis = 2.35;
  const hoop = (mat: THREE.Material, r: number, halfDepth: number, z: number, depth: number): void => {
    const profile: [number, number][] = [[r - halfDepth, -depth], [r + halfDepth, -depth], [r + halfDepth, depth], [r - halfDepth, depth], [r - halfDepth, -depth]];
    const frame = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32, HALF, PI);
    mb.add(frame, mat, at(0, axis, z, HALF));
    for (const s of [-1, 1]) box(mat, halfDepth * 2, axis, depth * 2, s * r, axis / 2, z);
  };
  // Rotating the open semicylinder toward -X places its arch above the axis.
  mb.add(new THREE.CylinderGeometry(radius, radius, length, 40, 1, true, -HALF, PI), glass, at(0, axis, 0, -HALF));
  for (const s of [-1, 1]) {
    mb.add(new THREE.PlaneGeometry(length, axis - 0.22), glass, at(s * radius, (axis + 0.22) / 2, 0, 0, HALF));
    box(graphite, 0.37, 0.24, length, s * 1.81, 0.11, 0);
    box(iron, 0.17, 0.045, length, s * 1.67, 0.241, 0);
    for (const offset of [1.09, 1.24]) box(ochre, offset < 1.1 ? 0.048 : 0.092, 0.007, length - 0.08, offset * s, 0.021, 0);
    along(bright, s * 1.585, 1.028, 0.036);
    along(iron, s * 1.585, 0.55, 0.021);
    for (let z = 1 - half; z <= half - 1; z += 2) box(iron, 0.056, 0.98, 0.056, s * 1.59, 0.53, z);
  }
  for (let z = 1 - half; z <= half - 1; z += 2) box(tread, 3.32, 0.125, 1.985, 0, -0.045, z);
  for (let z = 2 - half; z <= half - 2; z += 2) {
    hoop(iron, 1.905, 0.099, z, 0.069);
    hoop(graphite, 1.9, 0.084, z, 0.089);
    hoop(iron, 1.89, 0.065, z, 0.106);
    for (let i = 0; i < 15; i++) {
      const angle = i * PI / 14;
      mb.add(new THREE.CylinderGeometry(0.025, 0.025, 0.238, 6), bright,
        at(1.885 * Math.cos(angle), axis + 1.885 * Math.sin(angle), z, HALF));
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) mb.add(new THREE.CylinderGeometry(0.023, 0.023, 0.239, 6), bright, at(1.89 * s, 0.48 + j * 0.52, z, HALF));
      box(iron, 0.12, 1.03, 0.104, s * 1.59, 0.528, z);
      box(graphite, 0.21, 0.06, 0.23, s * 1.576, 0.056, z);
      pipe(iron, new V(1.63 * s, 0.24, z), new V(1.847 * s, 0.73, z), 0.044);
      if (z % 4 || (s === 1 && z === 0)) continue;
      const x = 1.49 * s;
      mb.add(rounded(0.16, 0.23, 0.19, 0.033, 1), graphite, at(s * 1.61, 0.85, z));
      mb.add(new THREE.CylinderGeometry(0.07, 0.068, 0.158, 10), emitter, at(x, 0.86, z));
      for (const y of [0.765, 0.845, 0.955]) mb.add(new THREE.CylinderGeometry(0.081, 0.081, y === 0.845 ? 0.009 : 0.026, 10), iron, at(x, y, z));
      for (const dz of [-0.044, 0.044]) box(iron, 0.009, 0.18, 0.009, x - s * 0.062, 0.86, z + dz);
    }
  }
  for (const z of [0.14 - half, half - 0.14]) hoop(graphite, 1.906, 0.105, z, 0.129);
  // Cable ladder, longitudinal glazing bars, flanged utilities and protected work lamps.
  box(graphite, 0.3, 0.1, length, 0, 4.095, 0);
  for (const s of [-1, 1]) along(iron, s * 1.378, 3.66, 0.054);
  for (const x of [-0.547, -0.33]) box(iron, 0.028, 0.083, length - 0.02, x, 3.947, 0);
  for (let i = 0; i < length * 4; i++) box(iron, 0.24, 0.018, 0.032, -0.44, 3.92, i / 4 + 0.12 - half);
  for (const x of [-0.51, -0.451, -0.392]) along(graphite, x, 3.966, 0.027);
  along(ivory, 0.793, 3.786, 0.127);
  along(bright, 0.52, 3.879, 0.049);
  for (const y of [0.324, 0.48]) along(iron, 1.74, y, 0.069);
  for (let z = 2 - half; z <= half - 2; z += 4) {
    pipeUnion(mb, new V(0.793, 3.786, z), new V(0, 0, 1), 0.127, iron, bright, graphite);
    for (const dz of [-0.44, -0.325]) along(orange, 0.793, 3.786, 0.13, z + dz, z + dz + 0.052);
    box(graphite, 0.09, 0.36, 0.094, 0.793, 3.99, z);
  }
  for (const z of bridgeLampPositions(length)) {
    mb.add(lathe([[0.18, 0], [0.185, 0.065], [0.1, 0.11], [0.09, 0.19]], 16), iron, at(0, 3.902, z));
    mb.add(new THREE.CylinderGeometry(0.142, 0.126, 0.243, 12), emitter, at(0, 3.791, z));
    for (let j = 0; j < 8; j++) {
      const a = PI * j / 4;
      box(iron, 0.013, 0.255, 0.013, 0.148 * Math.cos(a), 3.786, z + 0.148 * Math.sin(a));
    }
    for (const y of [3.655, 3.75, 3.853]) mb.add(new THREE.TorusGeometry(0.15, 0.009, 5, 14), iron, at(0, y, z, HALF));
    mb.add(new THREE.CylinderGeometry(0.144, 0.114, 0.032, 10), iron, at(0, 3.658, z));
  }
  // Keep the tread clear through the swept area of both doors. The inboard shoulders
  // carry the destination plates and caged vertical inspection lights beside the seals.
  for (const end of [-1, 1]) {
    const face = end * (half - 0.34);
    for (const s of [-1, 1]) {
      const x = s * 1.48;
      mb.add(rounded(0.165, 1.02, 0.12, 0.025, 1), graphite, at(x, 1.51, face));
      box(emitter, 0.06, 0.82, 0.022, x, 1.51, face - end * 0.065);
      for (const dy of [-0.36, -0.12, 0.12, 0.36]) {
        box(iron, 0.144, 0.017, 0.035, x, 1.51 + dy, face - end * 0.081);
      }
      // Two traction strips and short amber bars across each end of the lane.
      for (const gap of [0.74, 0.92]) {
        box(graphite, 1.01, 0.006, 0.119, s * 0.53, 0.021, end * (half - gap));
        for (let i = 0; i < 5; i++) {
          mb.add(new THREE.BoxGeometry(0.107, 0.004, 0.085), ochre,
            at(s * (0.12 + i * 0.195), 0.026, end * (half - gap), 0, -end * s * 0.45));
        }
      }
    }
    mb.add(rounded(0.66, 0.43, 0.11, 0.028, 1), iron, at(-1.395 * end, 2.285, face));
    for (const dx of [-0.3, 0.3]) {
      for (const dy of [-0.17, 0.17]) {
        mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 6), bright,
          at(-1.395 * end + dx, 2.285 + dy, face - end * 0.059, HALF));
      }
    }
  }

  // The monitor is recessed into a cast housing fastened to the east restraint.
  // Its front stays behind the map's interaction plane and inside the plinth collider.
  mb.add(rounded(0.43, 0.87, 0.93, 0.041, 2), graphite, at(1.375, 0.46, 0));
  mb.add(rounded(0.49, 0.52, 1.01, 0.04, 2), iron, at(1.36, 1.12, 0));
  mb.add(rounded(0.051, 0.471, 0.903, 0.016, 1), graphite, at(1.13, 1.12, 0));
  for (const s of [-1, 1]) {
    box(iron, 0.046, 0.81, 0.04, 1.156, 0.46, s * 0.394);
    box(orange, 0.031, 0.081, 0.053, 1.142, 0.754, s * 0.394);
    for (const y of [0.18, 0.68]) {
      mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.018, 6), bright, at(1.13, y, s * 0.394, 0, 0, HALF));
    }
  }
  for (let i = 0; i < 7; i++) box(iron, 0.025, 0.012, 0.51, 1.15, 0.3 + i * 0.026, 0);
  for (let i = 0; i < 3; i++) box(i ? bright : emitter, 0.025, 0.032, 0.063, 1.15, 0.724, 0.23 - i * 0.095);

  // Lifebuoy and loose grab line clipped onto the eastern rail, south of the map.
  const x = 1.47;
  const z = 6.45;
  mb.add(new THREE.TorusGeometry(0.326, 0.084, 10, 36), orange, at(x, 0.68, z, 0, HALF));
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + i * HALF;
    mb.add(new THREE.TorusGeometry(0.326, 0.087, 10, 5, 0.32), ivory, at(x, 0.68, z, 0, HALF, a - 0.16));
  }
  const points = Array.from({ length: 32 }, (_, i) => {
    const a = PI * i / 16;
    const r = 0.403 + Math.cos(a * 4) * 0.036;
    return new V(x - 0.067, 0.68 + Math.sin(a) * r, z + Math.cos(a) * r);
  });
  mb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 64, 0.011, 5, true), ochre);
  const hull = mb.build('skybridge');
  hull.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.userData.noShadow = o.material === glass || o.material === emitter || o.material === iron;
    if (o.material === glass) o.renderOrder = 3;
  });
  return hull;
}
