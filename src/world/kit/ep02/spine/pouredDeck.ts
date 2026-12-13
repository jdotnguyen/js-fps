import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { trackAnisotropy } from '../../../../render/anisotropy.ts';
import { at } from '../../geom.ts';
import { resolvePalette } from '../../palettes.ts';
import { slab } from '../../shapes.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';

// One continuous pour across W2. The main run occupies x 86..90, z 50..86.
// Two west turns reach x 82 at z 52 and 72. Keep a single world-space map and
// material across the junctions so neither the grain nor the highlights restart.
const WEST = 82;
const SOUTH = 86;
const SPAN = 8;
const RUN = 36;
const AISLE = 88;
const TURNS = [52, 72] as const;
const ALBEDO_PX = 16;
const ROUGHNESS_PX = 32;

// Sample a seeded lattice in metres. Precompute the knots once per scale.
function noise(rng: Rng, dx: number, dz = dx) {
  const stride = Math.ceil(SPAN / dx) + 1;
  const knots = new Float32Array(stride * (Math.ceil(RUN / dz) + 1));
  for (let i = 0; i < knots.length; i++) knots[i] = rng.next() - 0.5;
  return (x: number, z: number) => {
    const u = (x - WEST) / dx, v = (SOUTH - z) / dz;
    const i = Math.floor(u), j = Math.floor(v);
    const fx = u - i, fz = v - j;
    const s = fx * fx * (3 - 2 * fx), t = fz * fz * (3 - 2 * fz);
    const k = j * stride + i;
    const a = knots[k]! * (1 - s) + knots[k + 1]! * s;
    const b = knots[k + stride]! * (1 - s) + knots[k + stride + 1]! * s;
    return a + (b - a) * t;
  };
}

// Distance from the nearest walking line. The west skirting fades out at each
// opening, but the east skirting continues straight through both junctions.
function trafficDistance(x: number, z: number) {
  return x >= AISLE ? x - AISLE : Math.min(AISLE - x, Math.abs(z - TURNS[0]), Math.abs(z - TURNS[1]));
}

const byte = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
const smooth = THREE.MathUtils.smoothstep;

function texture(data: Uint8Array, px: number, format: THREE.PixelFormat) {
  const t = new THREE.DataTexture(data, SPAN * px, RUN * px, format);
  // RepeatWrapping on S selects metre UVs in AoMergeBuilder. Upward faces
  // project to (x, -z), so the first row is the southern threshold.
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(1 / SPAN, 1 / RUN);
  t.offset.set(-WEST / SPAN, SOUTH / RUN);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return trackAnisotropy(t);
}

// Short heel drags dull the polish. Stamp into the green channel before
// converting it to roughness. No decals or temporary full-size wear mask.
function scuffs(rg: Uint8Array) {
  const rng = new Rng('spine-scuffs');
  const px = ROUGHNESS_PX;
  function drag(x: number, z: number, across: boolean) {
    const length = rng.range(0.09, 0.66) * px;
    const lean = rng.range(-0.45, 0.45);
    const strength = rng.range(0.04, 0.19);
    for (let i = 0; i < length; i++) {
      const u = Math.floor((x - WEST) * px + (across ? i : lean * i));
      const v = Math.floor((SOUTH - z) * px + (across ? lean * i : i));
      if (u < 0 || u >= SPAN * px || v < 0 || v >= RUN * px) continue;
      const k = 2 * (v * SPAN * px + u) + 1;
      rg[k] = Math.max(rg[k]!, byte(255 * strength * Math.sin(Math.PI * i / length)));
    }
  }
  for (let i = 0; i < 580; i++) drag(AISLE + rng.range(-1.52, 1.52), rng.range(SOUTH - RUN, SOUTH), false);
  for (const z of TURNS) {
    for (let i = 0; i < 72; i++) drag(rng.range(WEST, AISLE), z + rng.range(-1.22, 1.22), true);
  }
}

let maps: { color: THREE.DataTexture; gloss: THREE.DataTexture } | undefined;
function pourMaps() {
  if (maps) return maps;
  const rng = new Rng('spine-pour');
  const cloud = noise(rng, 2.3, 2.9);
  const stone = noise(rng, 0.58);
  const fleck = noise(rng, 0.13);
  const polish = noise(rng, 1.05, 0.83);
  const trowel = noise(rng, 0.34, 0.105);

  // Warm grey cement. Broad changes in tint need less resolution than
  // the broken edges of a lamp reflection in the polished topcoat.
  const rgba = new Uint8Array(SPAN * RUN * ALBEDO_PX ** 2 * 4);
  let n = 0;
  for (let j = 0; j < RUN * ALBEDO_PX; j++) {
    const z = SOUTH - (j + 0.5) / ALBEDO_PX;
    for (let i = 0; i < SPAN * ALBEDO_PX; i++) {
      const x = WEST + (i + 0.5) / ALBEDO_PX;
      const tint = cloud(x, z), grain = stone(x, z);
      const edge = smooth(trafficDistance(x, z) + 0.18 * grain, 1.25, 1.91);
      const tone = (0.95 + 0.25 * tint + 0.15 * grain + 0.12 * fleck(x, z)) * (1 - 0.23 * edge);
      rgba[n++] = byte(93 * tone * (1 + 0.07 * tint));
      rgba[n++] = byte(86 * tone);
      rgba[n++] = byte(79 * tone * (1 - 0.07 * tint));
      rgba[n++] = 255;
    }
  }

  // Roughness reads green. A narrow satin margin catches dust against
  // the walls. The same mineral mottling breaks up both tint and gloss.
  const rg = new Uint8Array(SPAN * RUN * ROUGHNESS_PX ** 2 * 2);
  scuffs(rg);
  n = 1;
  for (let j = 0; j < RUN * ROUGHNESS_PX; j++) {
    const z = SOUTH - (j + 0.5) / ROUGHNESS_PX;
    for (let i = 0; i < SPAN * ROUGHNESS_PX; i++, n += 2) {
      const x = WEST + (i + 0.5) / ROUGHNESS_PX;
      const d = trafficDistance(x, z) + 0.18 * stone(x, z);
      const rough = 0.185 + 0.04 * smooth(d, 0.55, 1.28) + 0.28 * smooth(d, 1.25, 1.91)
        + 0.12 * polish(x, z) + 0.105 * trowel(x, z) + 0.08 * fleck(x, z) + 0.05 * (rng.next() - 0.5);
      rg[n] = byte(Math.max(0.095, rough) * 255 + rg[n]!);
    }
  }
  const color = texture(rgba, ALBEDO_PX, THREE.RGBAFormat);
  color.colorSpace = THREE.SRGBColorSpace;
  maps = { color, gloss: texture(rg, ROUGHNESS_PX, THREE.RGFormat) };
  return maps;
}

// Use the study's concrete grain under the polish. Painted concrete has
// distinctive long gouges that recur every three metres in grazing light.
const pours = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
function pour(floor: THREE.MeshStandardMaterial) {
  let mat = pours.get(floor);
  if (!mat) {
    const { color, gloss } = pourMaps();
    mat = new THREE.MeshStandardMaterial({
      name: 'spine-pour', map: color, roughnessMap: gloss, roughness: 1, metalness: 0,
      normalMap: floor.normalMap, normalScale: floor.normalScale.clone().multiplyScalar(0.42), envMapIntensity: 1.5,
    });
    pours.set(floor, mat);
  }
  return mat;
}

export const pouredDeck: PieceDef = {
  id: 'spine_poured_deck', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { floorSurface } = resolvePalette(p, m);
    // Leave the top continuous below the separate 4 mm lane paint and trails.
    // Only the exposed slab needs subdivisions for contact shading.
    pb.add(slab(4, 0.12, 4, 1, 4), m.paintDark, at(0, -0.14, 0));
    pb.add(slab(4, 0.08, 4), pour(m.concreteFloor), at(0, -0.04, 0));
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    // Like corridor_deck: it sounds like the substrate and grips like the sealed satin coat.
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};
