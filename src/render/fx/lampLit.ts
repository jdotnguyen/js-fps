import * as THREE from 'three';

/**
 * Lit by lamps alone (spec scenery-creatures "A scenery creature is lit only by lamps"): a creature in a dark vault
 * takes light only from point and spot lights, the lamps that physically reach it. The level's ambient fill, its
 * directional key, its bounce probe and its reflection environment all follow the camera's room, so seen through the
 * observation glass they would light the vault's creature with the bright room the player stands in.
 *
 * Given a box (a `lampsOnly` room's cells), a lamp hanging outside it lights nothing either: the pooled fill lights
 * cast no shadows, so a neighbouring room's lamps would otherwise shine through the vault's walls. A light carried at the
 * eye (the player's flashlight, his muzzle flash) is no lamp hanging outside: it lights the vault from the doorway or the
 * hallway as it does inside. In the `inside` mode (a door into such a room) only the surface inside the box is treated
 * so: its face in the next room stays lit.
 */

/** Which fragments are lit by lamps alone: all of them, all of them and only by lamps in the box, or those in the box. */
export type LampLitMode = 'all' | 'box' | 'inside';

const DIR_ANCHOR = 'getDirectionalLightInfo( directionalLight, directLight );';
const POINT_ANCHOR = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
const SPOT_ANCHOR = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
const END_INCLUDE = '#include <lights_fragment_end>';
const BEGIN_INCLUDE = '#include <lights_fragment_begin>';
const MAIN = 'void main() {';

/** Indirect light zeroed just before three resolves it: ambient, hemisphere, probes and the environment. */
const NO_INDIRECT = `
#if defined( RE_IndirectDiffuse )
	if ( lampHere ) {
		irradiance = vec3( 0.0 );
		iblIrradiance = vec3( 0.0 );
	}
#endif
#if defined( RE_IndirectSpecular )
	if ( lampHere ) radiance = vec3( 0.0 );
#endif
`;

/** How near the eye (metres) a light hangs to count as carried: the flashlight sits about 0.4 m from it. */
export const HELD_LIGHT_RANGE = 0.8;

/**
 * Is a point (in view space) outside the box? The view matrix is rigid, so its inverse is its transpose. A lamp is
 * shut out when it is outside the box and not carried at the eye (`HELD_LIGHT_RANGE`; the eye is the view origin).
 */
const BOX_TEST = `
uniform vec3 lampBoxMin;
uniform vec3 lampBoxMax;
bool lampOutside( const in vec3 viewPos ) {
	vec3 world = transpose( mat3( viewMatrix ) ) * ( viewPos - viewMatrix[ 3 ].xyz );
	return any( lessThan( world, lampBoxMin ) ) || any( greaterThan( world, lampBoxMax ) );
}
bool lampShut( const in vec3 viewPos ) {
	return length( viewPos ) > ${HELD_LIGHT_RANGE.toFixed(2)} && lampOutside( viewPos );
}
`;

const ZERO = 'directLight.color = vec3( 0.0 );';

/**
 * The fragment shader with only lamps lighting it (see `LampLitMode`), or null when three's light chunks no longer have
 * the lines it changes (the material then stays as it was).
 */
export function lampLitFragment(fragment: string, beginChunk: string, mode: LampLitMode = 'all'): string | null {
  const box = mode !== 'all';
  if (!fragment.includes(BEGIN_INCLUDE) || !fragment.includes(END_INCLUDE) || !beginChunk.includes(DIR_ANCHOR)) return null;
  if (box && (!fragment.includes(MAIN) || !beginChunk.includes(POINT_ANCHOR) || !beginChunk.includes(SPOT_ANCHOR))) return null;
  // Three's lit materials carry the fragment's view-space position, negated, as vViewPosition.
  const here = mode === 'inside' ? '! lampOutside( - vViewPosition )' : 'true';
  let begin = `bool lampHere = ${here};\n${beginChunk}`.replace(DIR_ANCHOR, `${DIR_ANCHOR}\n\t\tif ( lampHere ) ${ZERO}`);
  if (box) {
    begin = begin
      .replace(POINT_ANCHOR, `${POINT_ANCHOR}\n\t\tif ( lampHere && lampShut( pointLight.position ) ) ${ZERO}`)
      .replace(SPOT_ANCHOR, `${SPOT_ANCHOR}\n\t\tif ( lampHere && lampShut( spotLight.position ) ) ${ZERO}`);
  }
  let out = fragment.replace(BEGIN_INCLUDE, begin).replace(END_INCLUDE, `${NO_INDIRECT}${END_INCLUDE}`);
  if (box) out = out.replace(MAIN, `${BOX_TEST}\n${MAIN}`);
  return out;
}

let warned = false;

/**
 * Give every lit material under `root` its own copy lit by lamps alone, and with `box` (world metres) only by lamps
 * inside it; with `inside`, only where the surface is inside the box (a door into a dark vault). The copies replace the
 * originals, which are disposed unless `keepOriginals` (materials the level shares between rooms); textures stay
 * shared, and disposing the body later disposes the copies.
 */
export function lampLitOnly(root: THREE.Object3D, box?: THREE.Box3, keepOriginals = false, inside = false): void {
  const mode: LampLitMode = !box ? 'all' : inside ? 'inside' : 'box';
  const copies = new Map<THREE.Material, THREE.Material>();
  const lit = (m: THREE.Material): THREE.Material => {
    if (!(m instanceof THREE.MeshStandardMaterial)) return m;
    let c = copies.get(m);
    if (!c) {
      const copy = m.clone();
      if (mode !== 'inside') copy.envMapIntensity = 0;
      // Any patch the original has runs first and keys the program with ours, as the murk does (water/murk.ts).
      const prior = m.onBeforeCompile;
      const defaultKey = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey;
      const priorKey = defaultKey ? prior.toString() : m.customProgramCacheKey();
      copy.onBeforeCompile = (shader, renderer) => {
        prior.call(copy, shader, renderer);
        const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
        const out = lampLitFragment(shader.fragmentShader, chunks['lights_fragment_begin'] ?? '', mode);
        if (out) {
          shader.fragmentShader = out;
          if (box) {
            shader.uniforms['lampBoxMin'] = { value: box.min };
            shader.uniforms['lampBoxMax'] = { value: box.max };
          }
        } else if (!warned) {
          warned = true;
          console.warn('[lamp-lit] three.js light chunks changed; scenery creatures and dark vaults keep the room fill');
        }
      };
      copy.customProgramCacheKey = () => `${priorKey}|lamp-lit-${mode}`;
      copies.set(m, copy);
      c = copy;
    }
    return c;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(lit) : lit(mesh.material);
  });
  if (!keepOriginals) for (const m of copies.keys()) m.dispose();
}
