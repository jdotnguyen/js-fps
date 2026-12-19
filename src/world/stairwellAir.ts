import * as THREE from 'three';
import { SHEAR_AT } from './deckNineFall.ts';

/** Dust rising from the two ends of each torn span. Sample the collapse
 * clock directly so a restart or a silent restore leaves no drifting cards. */
export function shearDust(texture: THREE.Texture) {
  const centres: number[] = [], uv: number[] = [], times: number[] = [], indices: number[] = [];
  for (const deck of [5, 6, 7, 8] as const) {
    for (let i = 0; i < 6; i++) {
      const first = centres.length / 3;
      const end = i % 2;
      const x = 3.8 + Math.floor(i / 2) * 0.76;
      const y = deck * 4 - 2.6 - end * 1.2 + 0.25 * (i % 3);
      for (let j = 0; j < 4; j++) {
        centres.push(x, y, end ? 1.36 : -2.66);
        times.push(SHEAR_AT[deck] + 0.07 * i, i * 1.37 + deck);
      }
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(centres, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('burst', new THREE.Float32BufferAttribute(times, 2));
  geometry.setIndex(indices);
  const clock = { value: 0 };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock, cloud: { value: texture } },
    vertexShader: `
      uniform float clock;
      attribute vec2 burst;
      varying vec2 vUv;
      varying float opacity;
      void main() {
        float age = max(0., clock - burst.x);
        float swell = 1. - exp(-age * 1.7);
        opacity = 0.25 * smoothstep(0., 0.45, age) * (1. - smoothstep(1., 4.7, age));
        vec3 centre = position + swell * vec3(0.32 * cos(burst.y), 0.7, -0.42 * sign(position.z));
        vec4 point = modelViewMatrix * vec4(centre, 1.);
        float a = burst.y + 0.12 * age;
        mat2 spin = mat2(cos(a), sin(a), -sin(a), cos(a));
        point.xy += spin * (uv - 0.5) * (0.45 + 2.7 * swell + age * 0.25) * step(0.001, opacity);
        gl_Position = projectionMatrix * point;
        vUv = uv;
      }`,
    fragmentShader: `
      uniform sampler2D cloud;
      varying vec2 vUv;
      varying float opacity;
      void main() {
        gl_FragColor = vec4(0.15, 0.31, 0.39, opacity * texture2D(cloud, vUv).a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'deck9_shear_dust';
  return { mesh, clock };
}

/** Dust in a practical beam. The cone runs down local -Y from the lens (uv.y=1).
 * Fade at grazing angles to avoid a solid outline against the dark stairwell. */
export function beamMaterial(tint: number) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(tint) }, power: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vFace;
      varying vec3 vEye;
      varying float vReach;
      void main() {
        vec4 point = modelViewMatrix * vec4(position, 1.);
        vEye = -point.xyz;
        vFace = normalMatrix * normal;
        vReach = uv.y;
        gl_Position = projectionMatrix * point;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float power;
      varying vec3 vFace;
      varying vec3 vEye;
      varying float vReach;
      void main() {
        float facing = max(0., dot(normalize(vEye), normalize(vFace)));
        float endFade = 1. - smoothstep(0.91, 1., vReach);
        float scatter = facing * facing * vReach * vReach * endFade;
        gl_FragColor = vec4(tint, scatter * power * smoothstep(0.3, 1., vEye.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
