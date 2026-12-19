import * as THREE from 'three';
import type { PieceBuilder, Vec3 } from './types.ts';

export const STEAM_RADIUS = 0.82;

declare module '../../core/events.ts' {
  interface EventMap {
    'upper:steam': { isolated: boolean };
  }
}

/** Restore replays the same state as the swipe. Reset starts a live line again. */
export function bindSteam(b: PieceBuilder, update: (isolated: boolean) => void) {
  update(false);
  b.on('level:reset', () => update(false));
  b.on('upper:steam', payload => update((payload as { isolated: boolean }).isolated));
}

/** Billboarded curls, drawn in one pass. Floor steam starts as a jet and spreads
 * into the extractor's draught. The vent over a dryer gives off a lighter wisp. */
export function steam(b: PieceBuilder, pos: Vec3, jet: boolean) {
  const plane = new THREE.PlaneGeometry();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.instanceCount = jet ? 25 : 10;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, jet ? 1.2 : 0.4, 0), jet ? 2.6 : 1.3);
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: time, height: { value: jet ? 2.6 : 0.96 }, force: { value: jet ? 0.27 : 0.09 } },
    vertexShader: `
      uniform float clock, height, force;
      varying vec2 puff;
      varying float alpha;
      void main() {
        float i = float(gl_InstanceID);
        float a = fract(clock * (0.76 + 0.16 * sin(i * 1.8)) + i * 0.618);
        float phase = i * 5.7 + a * 3.1;
        vec3 p = vec3(0.13 * sin(phase), 0., 0.08 * cos(phase));
        p.y = height * a * (1.45 - 0.45 * a);
        p.xz += a * vec2(0.48 * sin(phase), 0.29 * cos(phase) + a * 0.46);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        mv.xy += position.xy * vec2(0.41 + a * 1.54, 0.72 + a);
        puff = mat2(cos(phase), -sin(phase), sin(phase), cos(phase)) * position.xy;
        alpha = force * smoothstep(0., 0.055, a) * (1. - smoothstep(0.22, 1., a))
          * smoothstep(0.04, 0.63, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 puff;
      varying float alpha;
      void main() {
        vec2 p = puff + 0.038 * sin(puff.yx * 19. + puff.xy * 7.);
        float density = 1. - smoothstep(0.01, 0.19, dot(p,p));
        gl_FragColor = vec4(0.56, 0.72, 0.78, density * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const cloud = b.dynamic(new THREE.Mesh(geometry, mat));
  cloud.position.set(...pos);
  cloud.userData.noShadow = true;
  cloud.raycast = () => {};
  b.tick(t => { time.value = t; });
  return cloud;
}
