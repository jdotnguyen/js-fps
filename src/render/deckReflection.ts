import * as THREE from 'three';
import { surfaceSampling } from './surfaceVariation.ts';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Low-resolution planar topcoat. The opaque deck and lane paint still own depth and direct lighting. */
export function deckReflection(width: number, depth: number, normal: THREE.Texture) {
  const reflection = new Reflector(new THREE.PlaneGeometry(width, depth), {
    textureWidth: 768, textureHeight: 432, multisample: 0,
    shader: {
      name: 'Deck topcoat',
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
        grain: { value: null },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 projected;
        varying vec3 world;
        void main() {
          projected = textureMatrix * vec4(position, 1.);
          world = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }
      `,
      fragmentShader: surfaceSampling + `
        uniform sampler2D tDiffuse, grain;
        varying vec4 projected;
        varying vec3 world;
        void main() {
          vec2 uv = projected.xy / projected.w;
          vec2 ripple = surfaceSample(grain, world.xz * 0.42).rg - 0.5;
          ripple += 0.32 * (surfaceSample(grain, world.xz * 1.8).rg - 0.5);
          vec2 tap = uv + ripple * vec2(0.09, 0.34);
          vec3 reflected = textureLod(tDiffuse, tap, 2.1).rgb;
          reflected += 0.31 * (textureLod(tDiffuse, tap - vec2(0., 0.013), 2.9).rgb
                            + textureLod(tDiffuse, tap + vec2(0., 0.013), 2.9).rgb);
          float grazing = 1. - abs(normalize(cameraPosition - world).y);
          gl_FragColor = vec4(reflected * 1.15, 0.09 + 0.42 * pow(grazing, 3.));
        }
      `,
    },
  });
  const target = reflection.getRenderTarget();
  target.texture.generateMipmaps = true;
  target.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const material = reflection.material as THREE.ShaderMaterial;
  material.uniforms.grain!.value = normal;
  material.transparent = true;
  material.depthWrite = false;
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.y = 0.006;
  // The game draws glass and other overlays in a separate pass with all opaque objects masked
  // out. Capture the reflection before the pass split so it can see the room and the people.
  const capture = reflection.onBeforeRender.bind(reflection);
  reflection.onBeforeRender = () => {};
  return {
    plane: reflection,
    update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
      reflection.updateWorldMatrix(true, false);
      camera.updateMatrixWorld();
      capture(renderer, scene, camera, reflection.geometry, material, reflection.parent as THREE.Group);
    },
  };
}
