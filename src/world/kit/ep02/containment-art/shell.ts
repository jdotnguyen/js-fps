import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at, boxUv } from '../../geom.ts';
import { resolvePalette } from '../../palettes.ts';
import { fittings } from '../../researchBay.ts';
import { numParam, PieceBuilder, type PieceDef } from '../../types.ts';

// A single 13 m repeat spans the largest vault in both directions. The level
// merger projects these in metres, so casting seams never reset the pattern.
function coatings() {
  const size = 768;
  const random = new Rng('containment / oxide');
  const field = new Float32Array(size * size);
  for (let grid = 4; grid <= 512; grid *= 2) {
    const noise = Float32Array.from({ length: grid * grid }, () => random.range(-1, 1));
    const scale = grid / size;
    const amplitude = grid === 4 ? 0.63 : grid > 128 ? 0.37 : 0.49;
    for (let y = 0; y < size; y++) {
      const iy = Math.floor(y * scale);
      const a = iy * grid, b = ((iy + 1) % grid) * grid;
      const v = y * scale - iy;
      for (let x = 0; x < size; x++) {
        const ix = Math.floor(x * scale), j = (ix + 1) % grid, u = x * scale - ix;
        const top = noise[a + ix]! * (1 - u) + noise[a + j]! * u;
        const bottom = noise[b + ix]! * (1 - u) + noise[b + j]! * u;
        const index = y * size + x;
        field[index] = field[index]! + (top * (1 - v) + bottom * v) * amplitude;
      }
    }
  }
  const albedo = new Uint8ClampedArray(size * size * 4);
  const surface = new Uint8ClampedArray(size * size * 4);
  const bumps = new Uint8ClampedArray(size * size * 4);
  // Short drag marks cut through the oxide. Run each cut through the same
  // height field as the roughness so scratches break up specular highlights.
  for (let i = 0; i < 2050; i++) {
    const x = random.range(0, size), y = random.range(0, size);
    const a = random.range(-0.38, 0.38) + (i % 3 === 0 ? Math.PI / 2 : 0);
    const length = random.range(2, i % 7 ? 14 : 42);
    const strength = random.range(-0.76, 0.63);
    for (let j = 0; j < length; j++) {
      const u = Math.floor(x + j * Math.cos(a) + size) % size;
      const v = Math.floor(y + j * Math.sin(a) + size) % size;
      const n = u + v * size;
      field[n] = field[n]! + strength * Math.sin(j / length * Math.PI);
    }
  }
  for (let i = 0; i < field.length; i++) {
    const n = field[i]!;
    const pit = Math.max(0, -n - 1.12);
    const k = 191 + 32 * n + random.range(-9, 9);
    albedo.set([k + 64 * pit, k - 46 * pit, k - 98 * pit, 255], i * 4);
    surface.set([255, 161 - n * 42 + pit * 60, 215 - 90 * pit, 255], i * 4);
    const dx = field[i % size === size - 1 ? i + 1 - size : i + 1]! - n;
    const dy = field[(i + size) % field.length]! - n;
    bumps.set([128 - 33 * dx + random.range(-8, 8), 128 - 33 * dy + random.range(-12, 12), 255, 255], i * 4);
  }
  function texture(data: Uint8ClampedArray) {
    const tex = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.setScalar(1 / 13);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  const map = texture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = texture(surface), normalMap = texture(bumps);
  // A separate fine grain at 512 texels/m breaks up the reflection of a
  // nearby lamp. The colour and wear still span the entire room.
  normalMap.repeat.setScalar(1 / 1.5);
  function paint(color: number, metalness = 0.38, roughness = 0.68, relief = 0.36) {
    const mat = new THREE.MeshStandardMaterial({
      color, map, roughnessMap, roughness, metalnessMap: roughnessMap,
      metalness, normalMap, normalScale: new THREE.Vector2(relief, relief),
    });
    mat.name = 'vault-' + color.toString(16);
    return mat;
  }
  const plate = paint(0x999693, 0.34, 0.73), green = paint(0x698775, 0.31, 0.56);
  const nickel = paint(0xd1b99f, 0.7, 0.46);
  // Bake the reflected warm light under the observation desk and window
  // lip into their paint. Never share this bounce with the isolated vault.
  function bounced(source: THREE.MeshStandardMaterial, tint: number) {
    const enamel = source.clone();
    enamel.name += '-office';
    enamel.emissiveMap = map;
    enamel.emissive.setHex(tint);
    return enamel;
  }
  return {
    plate, green, nickel, sole: paint(0x81868e, 0.43, 0.35, 0.28),
    ivory: paint(0xc6b6a3, 0.17, 0.73),
    base: paint(0x606539, 0.19, 0.7, 0.61), red: paint(0xd12920, 0.39, 0.46),
    amber: paint(0xe59539, 0.58, 0.5),
    office: { plate: bounced(plate, 0x31261e), green: bounced(green, 0x26261b), nickel: bounced(nickel, 0x3b2f24) },
  };
}

const sets = new WeakMap<Materials, ReturnType<typeof coatings>>();
export function finishes(m: Materials) {
  let set = sets.get(m);
  if (!set) sets.set(m, set = coatings());
  return set;
}

// Clusters of primer chips along exposed lips. The shoals thin out towards
// the intact paint. Only the faces which can catch the light need detail.
export function chips(pb: PieceBuilder, rng: Rng, mat: THREE.Material, x: number, y: number, z: number,
  length: number, vertical = false, depth = 0.032, count = 18, reverse = false) {
  const faces: number[] = [];
  for (let i = 0; i < count; i++) {
    const drift = Math.min(length / 6, rng.range(0.015, 0.083));
    const centre = rng.range(drift, length - drift);
    for (let j = 0; j < 10; j++) {
      const u = centre + rng.range(-drift, drift);
      const v = rng.range(-1, 1) * depth * rng.range(0, 1);
      const a = x + (vertical ? v : u), b = y + (vertical ? u : v);
      const w = rng.range(0.001, 0.014), h = rng.range(0.002, 0.009);
      faces.push(a, b, z, a + w, b + h, z, a + 1.6 * w, b - h * 0.25, z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(faces, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(faces.length / 3 * 2), 2));
  g.computeVertexNormals();
  pb.add(g, mat, reverse ? at(0, 0, 2 * z, 0, Math.PI) : undefined);
}

const floor: PieceDef = {
  id: 'vault_screed', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { floorSurface } = resolvePalette(p, m);
    const { sole } = finishes(m);
    pb.add(boxUv(4, 0.194, 4), m.steelDark, at(0, -0.103, 0));
    for (const x of [-1, 1]) pb.add(boxUv(1.996, 0.035, 4), sole, at(x, -0.0175, 0));
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

function wall(id: string, plant: boolean): PieceDef {
  return {
    id, family: 'structure', footprint: [1, 1],
    generate(p, rng, m) {
      const pb = new PieceBuilder();
      const { box, rod } = fittings(pb, m);
      const { plate, ivory, base, nickel, green } = finishes(m);
      const height = numParam(p, 'height', 4);
      box(m.steelDark, 4, height + 0.1, 0.157, 0, height / 2, -1.9215);
      const lower = plant ? 0.86 : 0.172;
      for (const s of [-1, 1]) {
        box(plant ? base : green, 1.991, lower, 0.064, s, lower / 2, -1.815);
        box(plant ? ivory : plate, 1.992, height - lower - 0.006, 0.054, s, (height + lower) / 2, -1.821);
        for (const x of [s - 0.931, s + 0.931]) {
          for (const y of [lower + 0.066, height - 0.089]) rod(x, y, -1.808, x, y, -1.762, 0.019, nickel);
        }
      }
      box(m.steelDark, 4, 0.062, 0.045, 0, 0.031, -1.784);
      if (!plant) {
        // Replaceable service sheets meet the lower impact panel at the
        // same datum as the sliding bulkhead head.
        for (const s of [-1, 1]) {
          box(green, 1.897, 0.062, 0.029, 1.037 * s, 2.429, -1.782);
          box(m.steelDark, 1.897, 0.014, 0.031, 1.037 * s, 2.39, -1.782);
          box(plate, 1.896, height - 2.491, 0.026, s * 1.037, (height + 2.482) / 2, -1.785);
          for (const x of [0.148, 1.93]) {
            rod(s * x, 2.433, -1.789, s * x, 2.433, -1.755, 0.017, nickel);
          }
        }
        box(m.steelDark, 0.155, height, 0.052, 0, height / 2, -1.782);
        box(green, 0.107, height, 0.036, 0, height / 2, -1.77);
        for (const s of [-1, 1]) box(nickel, 0.006, height, 0.023, s * 0.052, height / 2, -1.7615);
        for (let y = 0.27; y < height; y += 0.74) rod(0, y, -1.785, 0, y, -1.75, 0.024, nickel);
      }
      // Inner walls face +Z. Rotate the corrosion flecks to that face.
      chips(pb, rng, nickel, -1.99, lower - 0.012, -1.777, 3.98, false, 0.021, plant ? 44 : 23, true);
      pb.solid(-2, 0, -2, 2, height, -1.75);
      pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
      return pb.build();
    },
  };
}

export const shell = [floor, wall('wall_pen_cast', false), wall('wall_gate_cast', true)];
