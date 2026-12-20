import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { normalFromHeight, scratchField } from '../../render/tex/generators.ts';

// The tile edges meet in world UVs. Vary the period independently of the four-metre grid.
const SIZE = 512;
function field(rng: Rng, columns: number, rows = columns) {
  const grid = Float32Array.from({ length: columns * rows }, () => rng.next());
  const at = (x: number, y: number) => grid[(y % rows) * columns + x % columns]!;
  return (x: number, y: number) => {
    const u = x * columns / SIZE, v = y * rows / SIZE;
    const i = Math.floor(u), j = Math.floor(v);
    const a = u - i, b = v - j;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b)
      + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

type Finish = 'paint' | 'wax' | 'glass';
const maps = new Map<Finish, THREE.DataTexture>();
function wear(kind: Finish) {
  const cached = maps.get(kind);
  if (cached) return cached;
  const rng = new Rng(kind);
  const patches = field(rng, 7), flecks = field(rng, 79), tide = field(rng, 28);
  const streaks = field(rng, 231, 14);
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      const grain = rng.next();
      const cloud = patches(x, y) * 0.45 + tide(x, y) * 0.29 + flecks(x, y) * 0.18 + grain * 0.08;
      const run = streaks(x, y);
      if (kind === 'paint') {
        // Oxide blooms around the skirting, smaller chips where the paint has lifted.
        const foot = Math.max(0, 1 - y / 93);
        const salt = cloud + 0.18 * run + foot * 0.25;
        const chip = THREE.MathUtils.smoothstep(salt, 0.81, 0.94);
        const value = 230 - 140 * (cloud - 0.25) - 50 * run - foot * 64 + (grain - 0.5) * 36;
        pixels[i] = value + chip * 74;
        pixels[i + 1] = value - chip * 27;
        pixels[i + 2] = value - chip * 49;
      } else {
        // The floor has polished tracks interrupted by dull scuffs. The glass has
        // a wiped centre and a narrow line of residue inside the frame.
        const edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
        const film = Math.max(0, 1 - edge / 26);
        pixels[i + 1] = kind === 'wax'
          ? 121 + 61 * THREE.MathUtils.smoothstep(cloud, 0.26, 0.78) + 19 * (grain - 0.5)
          : 18 + cloud * 53 + 124 * film * run + 120 * Math.max(0, run - 0.74);
      }
      pixels[i + 3] = 255;
    }
  }
  // Fine drag marks interrupt the reflection without drawing black lines in the colour map.
  if (kind === 'wax') {
    for (let n = 0; n < 570; n++) {
      const x = rng.int(0, SIZE - 1), y = rng.int(0, SIZE - 1);
      const angle = rng.range(0, Math.PI * 2), length = rng.int(2, 29);
      for (let j = 0; j < length; j++) {
        const u = Math.round(x + Math.cos(angle) * j + SIZE) % SIZE;
        const v = Math.round(y + Math.sin(angle) * j + SIZE) % SIZE;
        pixels[(v * SIZE + u) * 4 + 1] = rng.int(142, 218);
      }
    }
  }
  const map = new THREE.DataTexture(new Uint8Array(pixels.buffer), SIZE, SIZE);
  if (kind !== 'glass') {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / 3.29, kind === 'paint' ? 1 / 4 : 1 / 3.29);
  }
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  maps.set(kind, map);
  return map;
}

const paint = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
export function wornPaint(source: THREE.MeshStandardMaterial) {
  let mat = paint.get(source);
  if (!mat) {
    mat = source.clone();
    mat.map = wear('paint');
    mat.roughness *= 0.82;
    mat.color.multiply(new THREE.Color(0.77, 0.94, 0.98));
    paint.set(source, mat);
  }
  return mat;
}

const floors = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
export function wornWax(source: THREE.MeshStandardMaterial) {
  let mat = floors.get(source);
  if (!mat) {
    mat = source.clone();
    mat.roughnessMap = wear('wax');
    mat.roughness = 0.7;
    mat.normalScale.multiplyScalar(0.5);
    mat.color.multiplyScalar(1.8);
    floors.set(source, mat);
  }
  return mat;
}

// Keep the photo or paint colour at its original scale. Only the fine relief and
// polish repeat at this shorter interval. R = mottling, G = roughness, B = scratches,
// A = clustered breaks in the finish along exposed bevels.
function detailMaps(tiled: boolean) {
  const rng = new Rng(tiled ? 'buffed' : 'stippling');
  const broad = field(rng, 6), pits = field(rng, 98), medium = field(rng, 29);
  const scratches = scratchField(SIZE, tiled ? 640 : 330, 312, 3, tiled ? 62 : 31);
  const packed = new Uint8ClampedArray(SIZE * SIZE * 4);
  const height = new Float32Array(SIZE * SIZE);
  const joint = (n: number) => Math.abs(n * 3 - Math.round(n * 3 / SIZE) * SIZE) / 3;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const grain = rng.next() - 0.5, patch = broad(x, y) - 0.5, flake = pits(x, y) - 0.5;
      const wear = 0.54 * patch + 0.46 * (medium(x, y) - 0.5);
      const seam = tiled ? Math.max(0, 1 - Math.min(joint(x), joint(y)) / 2.3) : 0;
      const scuff = scratches[i]! * (0.6 + wear);
      const chip = THREE.MathUtils.smoothstep(wear + flake * 0.66 + grain * 0.33 + seam * 0.25, 0.43, 0.63);
      height[i] = grain * 0.11 + flake * 0.35 - chip * 0.33 - scuff * 0.27 - seam * 0.42;
      packed[4 * i] = 128 + 59 * wear + 46 * flake + 42 * grain - 108 * seam;
      packed[4 * i + 1] = 133 + 138 * wear + 44 * flake + 81 * scuff + 98 * chip + 48 * seam;
      packed[4 * i + 2] = tiled ? 100 * chip + 100 * scuff : 127 * chip + 114 * scuff;
      packed[4 * i + 3] = 118 + 147 * wear + 99 * flake + 53 * grain + 135 * scuff;
    }
  }
  const tile = (bytes: Uint8Array<ArrayBuffer>) => {
    const t = new THREE.DataTexture(bytes, SIZE, SIZE);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.setScalar(tiled ? 1 / 1.5 : 1);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return { roughness: tile(new Uint8Array(packed.buffer)), normal: tile(normalFromHeight(height, SIZE, 2)) };
}

// A subclass keeps the finish on the room merger's vertex-colour clones. Control
// lamp highlights separately from the softer reflection of the active room capture.
class PatinaMaterial extends THREE.MeshStandardMaterial {
  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    // In this axis-aligned kit, only the rounded edges turn between the principal
    // faces. Use the geometry normals before the normal map or camera transform.
    shader.vertexShader = 'varying float vBevel;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 axes = abs(normal);
      vBevel = smoothstep(0.026, 0.235, 1.0 - max(axes.x, max(axes.y, axes.z)));
    `);
    const finish = settings[this.userData.surface as Surface];
    shader.uniforms.uFloorWax = new THREE.Uniform(this.userData.surface === 'floor');
    shader.uniforms.uFinish = new THREE.Uniform(new THREE.Vector3(finish.wear, finish.glint, finish.reflection));
    shader.fragmentShader = 'varying float vBevel;\nuniform vec3 uFinish;\nuniform bool uFloorWax;\n' + shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      #ifdef USE_ROUGHNESSMAP
        diffuseColor.rgb *= 2.0 * texelRoughness.r;
        if (uFloorWax) {
          // Three tiles per repeat. Slightly different wax build-up on each tile
          // breaks up the window reflection without repeating at cell boundaries.
          vec2 tile = floor(vRoughnessMapUv * 3.0);
          float film = fract(52.982 * fract(dot(tile, vec2(0.06711, 0.00584)))) - 0.5;
          diffuseColor.rgb *= 1.09 + film * vec3(0.28, 0.23, 0.16);
          roughnessFactor += 0.11 * film;
        }
        float rubbed = smoothstep(0.17, 0.79, vBevel);
        float fleck = smoothstep(0.53, 0.66, texelRoughness.a + 0.32 * texelRoughness.b);
        float exposed = uFinish.x * rubbed * (0.055 + 0.88 * fleck);
        vec3 baseCoat = mix(vec3(0.56, 0.365, 0.19), vec3(0.64, 0.59, 0.48), metalness * 0.65);
        diffuseColor.rgb = mix(diffuseColor.rgb, baseCoat, clamp(texelRoughness.b * 0.55 + exposed, 0.0, 1.0));
        roughnessFactor = mix(roughnessFactor, 0.23 + 0.22 * fleck, 0.65 * rubbed);
      #endif
    `).replace('#include <lights_fragment_maps>', `
      #include <lights_fragment_maps>
      #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
        radiance *= uFinish.z;
      #endif
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      reflectedLight.directSpecular *= uFinish.y;
    `);
  }
}

const settings = {
  floor: { relief: 0.32, roughness: 0.62, wear: 0, glint: 0.49, reflection: 4.7 },
  ceiling: { relief: 1.55, roughness: 1, wear: 0, glint: 0.82, reflection: 3.2 },
  wall: { relief: 1.08, roughness: 0.94, wear: 0.70, glint: 0.68, reflection: 3.8 },
  trim: { relief: 0.40, roughness: 0.56, wear: 0.88, glint: 0.92, reflection: 5.4 },
  vinyl: { relief: 0.34, roughness: 0.74, wear: 0.62, glint: 0.72, reflection: 4.4 },
  wood: { relief: 0.46, roughness: 0.78, wear: 0.95, glint: 0.72, reflection: 3.8 },
};
type Surface = keyof typeof settings;
const detail = new Map<boolean, ReturnType<typeof detailMaps>>();
function sharedDetail(tiled: boolean) {
  let maps = detail.get(tiled);
  if (!maps) detail.set(tiled, maps = detailMaps(tiled));
  return maps;
}

/** Matching polish for projected light on the tiled floor, in world metre UVs. */
export const floorPolish = () => sharedDetail(true).roughness;

const finishes = new WeakMap<THREE.MeshStandardMaterial, Map<Surface, PatinaMaterial>>();
export function patina(source: THREE.MeshStandardMaterial, surface: Surface) {
  let variants = finishes.get(source);
  if (!variants) finishes.set(source, variants = new Map());
  const cached = variants.get(surface);
  if (cached) return cached;
  const maps = sharedDetail(surface === 'floor' || surface === 'ceiling');
  const mat = new PatinaMaterial().copy(source);
  mat.userData.surface = surface;
  mat.name = source.name + '-patina-' + surface;
  mat.roughnessMap = maps.roughness;
  mat.normalMap = maps.normal;
  // Reuse the floor's texture data at the office ceiling's 25 cm tile pitch.
  if (surface === 'ceiling') {
    mat.normalMap = maps.normal.clone();
    mat.roughnessMap = maps.roughness.clone();
    mat.normalMap.repeat.multiplyScalar(2);
    mat.roughnessMap.repeat.multiplyScalar(2);
  }
  mat.normalScale.setScalar(settings[surface].relief);
  mat.roughness = settings[surface].roughness;
  if (surface === 'trim') mat.metalness = 0.45;
  if (surface === 'wall') mat.color.multiply(new THREE.Color(0.88, 1.02, 1.08));
  variants.set(surface, mat);
  return mat;
}

const panes = new WeakMap<THREE.MeshPhysicalMaterial, THREE.MeshPhysicalMaterial>();
/** The green channel leaves the middle optically clear and collects residue along the seals. */
export function pressureGlassFinish() {
  const map = wear('glass');
  return { alphaMap: map, roughnessMap: map, clearcoatRoughnessMap: map };
}

export function wipedGlass(source: THREE.MeshPhysicalMaterial) {
  let mat = panes.get(source);
  if (!mat) {
    mat = source.clone();
    mat.alphaMap = mat.roughnessMap = wear('glass');
    mat.opacity = 0.42;
    mat.roughness = 0.87;
    mat.clearcoat = 0.4;
    mat.envMapIntensity = 1.15;
    panes.set(source, mat);
  }
  return mat;
}
