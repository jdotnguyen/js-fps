import * as THREE from 'three';
import { IMPACT, SETTLED } from '../deckNineFall.ts';
import { hairMotion } from './stairwellHairMotion.ts';

const { sin, cos } = Math;
const smooth = THREE.MathUtils.smoothstep;
type Point = [number, number, number];

function generator(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Four densities of matted fibres. Each hair has its own length, slope and
// glints. Mipmaps preserve partial coverage when the creature is far away.
function strands(): THREE.DataTexture {
  const random = generator(9382);
  const width = 512, height = 512;
  const pixels = new Uint8Array(width * height * 4);
  for (let strip = 0; strip < 4; strip++) {
    const count = [62, 42, 24, 10][strip]!;
    for (let i = 0; i < count; i++) {
      const group = i % 5;
      const x = 64 + (random() + random() - 1) * 20 + (group - 2) * 13;
      const sweep = random() * 9 - 4.5;
      const phase = random() * 6.28;
      const length = 0.72 + random() * 0.28;
      const shade = 0.22 + random() * 0.64;
      const radius = 0.72 + random() * 1.55;
      for (let y = 0; y < height * length; y++) {
        const t = y / height;
        const fade = 1 - smooth(t / length, 0.88, 1);
        const clump = 64 + (group - 2) * 8 + 6 * sin(11 * t + group);
        const centre = THREE.MathUtils.lerp(x, clump, 0.88 * smooth(t, 0.09, 0.52))
          + sweep * t + 2 * sin(10 * t + phase) + 1.3 * sin(25 * t + phase);
        const sheen = 255 * shade * (0.67 + 0.33 * sin(27 * t + phase));
        for (let u = Math.floor(centre - radius); u <= centre + radius; u++) {
          if (u < 2 || u >= 126) continue;
          const a = 255 * fade * Math.max(0, 1 - Math.abs(u - centre) / radius);
          const p = (y * width + strip * 128 + u) * 4;
          if (a > pixels[p + 3]!) {
            pixels[p] = pixels[p + 1] = pixels[p + 2] = sheen;
            pixels[p + 3] = a;
          }
        }
      }
    }
  }
  const map = new THREE.DataTexture(pixels, width, height);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Flat strips in the snarl's centimetre frame. Draw the nape first, the
// fringe last. Individual fibres break up each edge and trail off at the tips.
function hairCards() {
  const random = generator(7821);
  const jitter = () => 2 * random() - 1;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const centre = new THREE.Vector3(), across = new THREE.Vector3(), p = new THREE.Vector3();
  const steps = 24;
  const cards: { start: number; response: number }[] = [];
  function card(path: Point[], angle: number, width: number, strip: number): void {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x + 2, y, z)));
    const start = positions.length / 3;
    const response = jitter();
    if (path[path.length - 1]![1] < -30) cards.push({ start, response });
    for (let row = 0; row <= steps; row++) {
      const t = row / steps;
      curve.getPoint(t, centre);
      const direction = angle + 0.22 * sin(9 * t + 5 * response);
      across.set(cos(direction), 0, -sin(direction));
      const half = width * (0.48 + 0.06 * sin(17 * t + response)) * (1 - 0.56 * smooth(t, 0.44, 1));
      for (const side of [-1, 1]) {
        p.copy(centre).addScaledVector(across, side * half);
        positions.push(p.x, p.y, p.z);
        const u = side * (response > 0 ? 1 : -1);
        uvs.push((strip + 0.5 + 0.48 * u) / 4, t);
      }
      if (row < steps) {
        const i = start + row * 2;
        indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
    }
  }

  // Islands of surviving hair around the nape and temples. Leave the
  // crown and the right side of the forehead exposed between the roots.
  for (const [angle, count, length] of [
    [-2.96, 4, 91], [-2.31, 3, 72], [-1.62, 5, 122], [-1.08, 2, 84],
    [2.75, 3, 66], [2.04, 4, 116], [1.39, 2, 88],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const theta = angle + 0.12 * jitter();
      const x = sin(theta), z = cos(theta);
      const fall = length + 22 * jitter();
      card([
        [-3 + 18 * x, 28, -5 + 18 * z],
        [-3 + 28 * x, 32 + 3 * jitter(), -5 + 29 * z],
        [-3 + 35 * x, 13, -3 + 37 * z],
        [-2 + 33 * x + 2 * jitter(), -8, -2 + 37 * z],
        [31 * x + jitter() * 3, -32, 39 * z],
        [33 * x + jitter() * 7, -fall * 0.7, 39 * z + jitter() * 3],
        [37 * x + jitter() * 10, -fall, 42 * z + jitter() * 6],
      ], theta, 12 + random() * 6, i % 3);
    }
  }

  // The remaining fringe sticks across the sockets in diagonal clumps.
  // Ends stop above the lip even with the jaw open.
  for (const [root, brow, count] of [[-21, -16, 4], [-18, -5, 5], [-12, 8, 3], [19, 16, 2]] as const) {
    for (let i = 0; i < count; i++) {
      const x = brow + 4 * jitter();
      const edge = Math.abs(x) / 21;
      card([
        [root, 29, 7],
        [root + 3 * jitter(), 35 - 3 * edge, 17],
        [root * 0.7 + 0.3 * x, 28 - 2 * edge, 30 - 9 * edge],
        [x - 4 + 2 * jitter(), 20, 40 - 9 * edge * edge],
        [x + jitter(), 12, 49 - 13 * edge],
        [x + 4 * jitter(), 2 - 3 * edge + jitter(), 48 - 6 * edge],
      ], x * 0.018, 10 + 3 * random(), i % 3);
    }
  }

  // Long matted locks flank the snarl. Each tuft has a common root and
  // a ragged end, with a few fine strands surviving past the broken ends.
  for (const [root, cheek, count, length] of [
    [-21, -30, 5, 144], [-15, -20, 6, 125], [-10, 21, 5, 143],
    [21, 27, 3, 84], [26, 35, 2, 122],
  ] as const) {
    const side = Math.sign(cheek);
    const k = (Math.abs(cheek) - 20) / 16;
    for (let i = 0; i < count; i++) {
      const stray = i === count - 1;
      const edge = cheek + 3 * jitter();
      const depth = 2.2 * jitter();
      const end = length + 18 * jitter() + (stray ? 12 : 0);
      const sway = (stray ? 12 : 5) * jitter();
      card([
        [root, 28, 2],
        [root + 3 * jitter(), 38 - 8 * k + jitter(), 10],
        [root + 4 * jitter(), 30 - 5 * k + jitter(), 30 - k * 13 + depth],
        [side * (4 + 24 * k) + 3 * jitter(), 18 + 2 * jitter(), 41 - k * 16 + depth],
        [side * (9 + 23 * k) + 2 * jitter(), 7 + jitter(), 45 - k * 21 + depth],
        [edge, -5, 43 - k * 22 + depth],
        [edge + 3 * jitter(), -24, 41 - k * 12 + depth],
        [edge + sway, -44, 40 - k * 14 + 4 * jitter()],
        [edge + sway + 4 * jitter(), -end * 0.76, 39 - k * 14 + 6 * jitter()],
        [edge + 9 * jitter(), -end, 36 - k * 10 + 8 * jitter()],
      ], side * k * 0.72, 9 + random() * 6, stray ? 3 : i % 2);
    }
  }
  // A heavier surviving section at the left temple fans across the eye.
  // Keep the opposite side broken up with a few thin, trailing strands.
  for (const [root, side, count] of [[-22, -1, 9], [14, 1, 4]] as const) {
    for (let i = 0; i < count; i++) {
      const spread = i / (count - 1);
      const x = side * (19 + 13 * spread);
      const end = 110 + 54 * random();
      const strand = side > 0 || i % 3 === 0;
      const sway = 9 * jitter();
      card([
        [root, 26, -6],
        [root + 4 * jitter(), 36 + 2 * jitter(), 8],
        [root + 5 * jitter(), 30 - spread * 3, 24 - spread * 9],
        [side * (8 + 20 * spread) + 3 * jitter(), 20, 40 - spread * 12],
        [side * (11 + 18 * spread) + 2 * jitter(), 9, 48 - spread * 13],
        [x, -6, 46 - spread * 12],
        [x + 2 * jitter(), -26, 44 - spread * 11],
        [x + sway, -54, 46 - spread * 10],
        [x + sway + 4 * jitter(), -end * 0.75, 41 - spread * 8 + 5 * jitter()],
        [x + 11 * jitter(), -end, 36 - spread * 7 + 9 * jitter()],
      ], side * spread * 0.5, 9 + random() * 6, strand ? 2 : 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 120;
  return { geometry, cards, steps };
}

/** One transparent draw owned by Stalker.dispose. Only the free ends move. */
export function fitStairwellHair(face: THREE.Object3D, light: THREE.Vector2): (dt: number, collapseTime: number) => void {
  const material = new THREE.MeshStandardMaterial({
    map: strands(), color: 0x17171b, roughness: 0.41, side: THREE.DoubleSide,
    transparent: true, depthWrite: false, alphaTest: 0.025, forceSinglePass: true,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uStairLight = { value: light };
    shader.fragmentShader = 'uniform vec2 uStairLight;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 N = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 R = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normal), viewMatrix);
      float cold = saturate(dot(R, normalize(vec3(-0.65, 0.72, -0.25))));
      float warm = saturate(dot(R, normalize(vec3(0.68, 0.66, 0.35))));
      float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
      vec3 sky = vec3(0.31, 0.48, 0.61) * (0.05 + 0.11 * rim + 0.6 * pow(cold, 32.));
      vec3 lamp = vec3(1., 0.55, 0.24) * (0.35 * rim * saturate(N.x + N.z) + 0.66 * pow(warm, 35.));
      float sheen = saturate(157. * diffuseColor.g);
      outgoingLight = (0.29 * outgoingLight + sky * uStairLight.x + lamp * uStairLight.y) * (0.12 + 0.78 * sheen * sheen);
      #include <opaque_fragment>
    `);
  };
  const { geometry, cards, steps } = hairCards();
  const hair = new THREE.Mesh(geometry, material);
  hair.name = 'stairwell_stalker_hair';
  face.add(hair);
  const swing = hairMotion(face, geometry, cards, steps);
  // The treads arrest the loose ends on contact, before the body rebounds.
  return (dt, collapseTime) => {
    const rebound = THREE.MathUtils.clamp((collapseTime - IMPACT) / (SETTLED - IMPACT), 0, 1);
    swing(dt, (1 - rebound) ** 3);
  };
}
