import * as THREE from 'three';
import { applyStairwellBlood } from './stairwellBlood.ts';
import { scalpProjection, scalpTexture } from './stairwellScalp.ts';
import { fbm } from '../../render/tex/noise.ts';

/** A seamless film of water in skin UVs. Green is roughness, alpha carries
 * pore shading and red/blue add fine relief to the original normal map. */
function wetSkin(): THREE.DataTexture {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) {
    const u = (i % size) / size;
    const v = Math.floor(i / size) / size;
    const film = fbm(u, v, 5, 4, 3, 37);
    const pore = fbm(u + film * 0.14, v, 36, 13, 3, 81);
    height[i] = pore + 0.5 * film;
    pixels[i * 4 + 1] = 255 * (0.14 + 0.23 * film + 0.17 * pore);
    pixels[i * 4 + 3] = 255 * pore;
  }
  const sample = (x: number, y: number) => height[(x + size) % size + ((y + size) % size) * size]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      pixels[i] = 128 + 90 * (sample(x - 1, y) - sample(x + 1, y));
      pixels[i + 2] = 128 + 90 * (sample(x, y - 1) - sample(x, y + 1));
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.repeat.set(5, 5);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The cable, Giles and the creature stand within a metre of one another. Light
 * the wet edges on the creature itself so the glints don't blow out the cable.
 * This rig owns its materials for the lifetime of this encounter.
 */
export function lightStairwellStalker(root: THREE.Object3D, light: THREE.Vector2, face: THREE.Object3D): (dt: number) => void {
  const seen = new Set<THREE.MeshStandardMaterial>();
  const bloodTime = { value: 0 };
  const infection = scalpTexture();
  let film: THREE.DataTexture | undefined;
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    // The fitted brow overlaps the skull right at the broken hairline.
    // Both surfaces sample the same patch in face space.
    const projection = node === face ? new THREE.Matrix4()
      : node instanceof THREE.SkinnedMesh ? scalpProjection(node, face) : null;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!(mat instanceof THREE.MeshStandardMaterial) || seen.has(mat)) continue;
      seen.add(mat);
      const body = node instanceof THREE.SkinnedMesh;
      if (body) {
        // The GLB defaults to a fully metallic surface. Let the water reflect
        // the lights independently of the underlying pigment.
        mat.metalness = 0;
        mat.roughness = 1;
        film ??= wetSkin();
        mat.roughnessMap = film;
        // The body owns the shared map for Stalker.dispose. Its relief is
        // applied below in face space, never through the default body UVs.
        mat.bumpMap = infection;
        mat.bumpScale = 0;
        mat.normalScale.multiplyScalar(1.35);
      }
      const previous = mat.onBeforeCompile.bind(mat);
      const key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + (body ? '|stairwell-wet-skin' : '|stairwell-sidelight')
        + (projection ? '|scalp|blood' : '');
      mat.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer);
        shader.uniforms.uStairLight = { value: light };
        if (body) {
          shader.fragmentShader = '#define STAIRWELL_SKIN\n' + shader.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            vec4 film = texture2D(roughnessMap, vRoughnessMapUv);
            // Keep the vein and tendon values, pulling the pale pink and yellow
            // areas together into one burnt umber hide.
            float pigment = dot(diffuseColor.rgb, vec3(0.32, 0.55, 0.13));
            diffuseColor.rgb = (vec3(0.005, 0.003, 0.002) +
              pigment * vec3(0.20, 0.094, 0.042) + diffuseColor.rgb * 0.018) * (0.4 + film.a * 1.2);
          `).replace('#include <roughnessmap_fragment>', `
            float roughnessFactor = roughness * film.g;
          `).replace('#include <normal_fragment_maps>', `
            #include <normal_fragment_maps>
            #ifdef USE_NORMALMAP_TANGENTSPACE
              normal = normalize(normal + tbn * vec3((film.rb - 0.5) * 0.76, 0.0));
            #endif
          `);
        }
        if (projection) {
          shader.uniforms.uToScalp = { value: projection };
          shader.uniforms.uInfection = { value: infection };
          shader.vertexShader = 'uniform mat4 uToScalp; varying vec3 vScalp;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', `
              #include <begin_vertex>
              vec3 skull = (uToScalp * vec4(position, 1.)).xyz;
              vScalp.xy = 0.5 + vec2(skull.x, skull.z + 0.5 * (36. - skull.y)) / 88.;
              vScalp.z = smoothstep(18., 25., skull.y);
            `);
          shader.fragmentShader = '#define STAIRWELL_SCALP\nuniform sampler2D uInfection; varying vec3 vScalp;\n' +
            shader.fragmentShader.replace('#include <normal_fragment_maps>', `
              #include <normal_fragment_maps>
              vec4 lesion = texture2D(uInfection, vScalp.xy);
              lesion.gba *= vScalp.z;
              vec3 raw = vec3(0.225, 0.016, 0.012) * (0.52 + lesion.r);
              diffuseColor.rgb = mix(diffuseColor.rgb, raw, lesion.g);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.16, 0.069), lesion.b);
              diffuseColor.rgb *= 1. - 0.95 * lesion.a;
              roughnessFactor = mix(roughnessFactor, 0.62, lesion.b);
              // Add relief over the GLB normal map and the brow's fine creases.
              float relief = (lesion.r - 0.5) * vScalp.z * 1.8;
              normal = perturbNormalArb(-vViewPosition, normal, vec2(dFdx(relief), dFdy(relief)), faceDirection);
            `);
        }
        shader.fragmentShader = 'uniform vec2 uStairLight;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          // World-space directions keep the hot edge on the side facing the
          // broken conduit as the player moves around the landing.
          vec3 nStair = transformDirectionByInverseViewMatrix(normal, viewMatrix);
          vec3 eye = normalize(vViewPosition);
          float grazing = 1.0 - saturate(dot(normal, eye));
          float wet = grazing * grazing * grazing;
          float cold = saturate(dot(nStair, normalize(vec3(-0.8, 0.65, 0.22))));
          float warm = saturate(dot(nStair, normalize(vec3(0.58, 0.52, 0.88))));
          vec3 skin = sqrt(max(diffuseColor.rgb, vec3(0.0)));
          vec3 bounce = vec3(0.085, 0.15, 0.18) * (0.22 + cold) * skin;
          vec3 strip = vec3(0.09, 0.16, 0.22) * cold * (0.055 + wet);
          vec3 sparks = vec3(1.0, 0.42, 0.11) * warm * (0.105 * skin + 1.62 * wet);
          // Retain the skin texture where the warm spill and Giles's beam overlap.
          outgoingLight *= mix(vec3(1.), vec3(0.59, 0.54, 0.46), uStairLight.y);
          #ifdef STAIRWELL_SKIN
            float sheen = 1.0 - smoothstep(0.17, 0.5, film.g);
            float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
            outgoingLight *= vec3(0.76, 0.6, 0.48) / (1.0 + 0.68 * peak);
          #else
            // The fitted muzzle has painted shadows inside the throat and
            // much brighter enamel. Only the skin between them gets the film.
            float enamel = smoothstep(0.13, 0.29, diffuseColor.g);
            float tissue = smoothstep(0.006, 0.052, diffuseColor.r) * (1.0 - enamel);
            float sheen = 0.45 * tissue;
            outgoingLight *= mix(vec3(0.38, 0.28, 0.22), vec3(1.0), enamel);
            bounce *= tissue;
            sparks *= 0.66 * tissue;
            strip *= tissue;
          #endif
          #ifdef STAIRWELL_SCALP
            sheen *= 1. - saturate(lesion.a + lesion.b);
            outgoingLight *= 1. - 0.88 * lesion.a;
          #endif
          // Reflections from the strip and torn conduit move across the
          // shoulder and knuckles as the head turns and the arm loads up.
          vec3 reflected = transformDirectionByInverseViewMatrix(reflect(-eye, normal), viewMatrix);
          float glint = saturate(dot(reflected, normalize(vec3(0.68, 0.66, 0.35))));
          float sky = saturate(dot(reflected, normalize(vec3(-0.65, 0.72, -0.25))));
          strip += vec3(0.53, 0.64, 0.76) * sheen * (0.056 * pow(sky, 11.0) + 0.61 * pow(sky, 88.0));
          sparks += vec3(1.0, 0.62, 0.34) * sheen * (0.21 * pow(glint, 10.0) + 1.65 * pow(glint, 96.0));
          outgoingLight += (bounce + strip) * uStairLight.x + sparks * uStairLight.y;
          #ifdef STAIRWELL_SCALP
            outgoingLight *= mix(vec3(1.), vec3(1., 0.38, 0.3), lesion.g);
          #endif
          #include <opaque_fragment>
          `,
        );
        if (projection) applyStairwellBlood(shader, body, bloodTime);
      };
      mat.needsUpdate = true;
    }
  });
  return dt => { bloodTime.value += dt; };
}
