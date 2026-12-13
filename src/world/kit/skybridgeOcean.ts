import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { applyExterior, EXTERIOR_GLSL, exteriorUniforms } from '../../render/fx/exteriorLight.ts';
import { silverFish } from './conservatoryShoal.ts';
import { at, cylinderBetween, MergeBuilder } from './geom.ts';

const TAU = Math.PI * 2;
const V = THREE.Vector3;

/** Outlying pressure stacks on the shelf, in the tube's local coordinates.
 * Keep the west stacks north of Signals and the eastern one south of the booth. */
function pressureStacks(): THREE.Group {
  const mb = new MergeBuilder();
  const lit = (name: string, emissive: number, intensity: number) =>
    applyExterior(new THREE.MeshStandardMaterial({
      name, color: 0x18303b, roughness: 0.78, metalness: 0.51, emissive, emissiveIntensity: intensity,
    }));
  const shell = lit('bridge_towers', 0x22567c, 0.72);
  const shadow = lit('bridge_steel', 0x0e2c40, 0.68);
  const windows = lit('bridge_windows', 0x90e6ff, 1.48);
  const amber = lit('bridge_markers', 0xff7735, 1.64);
  const beam = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => mb.add(cylinderBetween(a, b, r, 6), shadow);
  const stack = (x: number, z: number, r: number, top: number): void => {
    const round = (m: THREE.Material, radius: number, y: number, h: number): void =>
      mb.add(new THREE.CylinderGeometry(radius, radius, h, 16), m, at(x, y, z));
    round(shell, r * 0.81, top - 14, 28);
    round(shadow, r * 0.93, top - 1.4, 2.6);
    for (let i = 0; i < 5; i++) {
      const y = top - i * 3.8;
      round(shadow, r * 1.05, y, 0.38);
      round(shell, r * 1.075, y + 0.13, 0.087);
      for (let j = 0; j < 20; j++) {
        const a = TAU * j / 20;
        const s = Math.sin(a);
        const c = Math.cos(a);
        if (i === 0 || i === 2) {
          const p = r * (i === 0 ? 0.936 : 0.82);
          if (j % 6 !== 1) mb.add(new THREE.BoxGeometry(r * 0.188, i ? 0.17 : 0.35, 0.09),
            j % 6 === 0 ? amber : windows, at(x + s * p, y - 1.12, z + c * p, 0, a));
        }
        if (j % 2 === 1) continue;
        mb.add(new THREE.BoxGeometry(0.12, 3.8, 0.16), shadow, at(x + r * s, y - 1.9, z + r * c, 0, a));
        if (i === 0) continue;
        beam(new V(x + r * s, y - 0.12, z + r * c),
          new V(x + r * Math.sin(a + TAU / 10), y - 3.78, z + r * Math.cos(a + TAU / 10)), 0.064);
      }
    }
    mb.add(new THREE.SphereGeometry(r * 0.81, 16, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.7, 1), shell, at(x, top, z));
    round(shadow, 0.147, top + 2.5, 5);
    round(amber, 0.126, top + 5.04, 0.29);
    for (const side of [-1, 1]) {
      const offset = side * r * 1.18;
      mb.add(new THREE.CylinderGeometry(0.26, 0.34, 20, 8), shadow, at(x, top - 8, z + offset));
      for (const y of [-3.8, 0]) mb.add(new THREE.BoxGeometry(0.33, 0.24, r * 0.53), shell, at(x, top + y, z + offset * 0.87));
      mb.add(new THREE.CylinderGeometry(0.275, 0.275, 0.16, 8), windows, at(x, top + 1.71, z + offset));
    }
  };
  stack(-12.8, -7.5, 3, 6.6);
  stack(-14.2, -18.6, 3.9, 9.8);
  stack(11.7, -6.7, 3.15, 4.9);
  stack(16.3, 6.5, 4.2, 8.7);
  const stacks = mb.build('bridge:pressure-stacks');
  stacks.traverse(o => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.userData.noShadow = true;
  });
  return stacks;
}

/** Two pairs of schools, turning inside the water between the stacks and
 * the pressure tube. Swim and tail beat stay on the GPU, sharing one draw. */
export function buildBridgeOcean() {
  const root = pressureStacks();
  const clock = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    name: 'bridge_shoals', side: THREE.DoubleSide, vertexColors: true,
    uniforms: { ...exteriorUniforms, uTime: clock },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vColor;
      varying vec2 vDepth;
      void main() {
        // Instance translations encode signed horizontal radius, height, and phase.
        vec3 track = instanceMatrix[3].xyz;
        float side = sign(track.x);
        float phase = track.z + uTime * 0.115;
        float s = sin(phase), c = cos(phase);
        float run = side < 0. ? 5.6 : 8.1;
        float beat = uTime * 4.9 + track.x + track.y;
        vec3 centre = vec3(side * 5.97 + track.x * s, track.y + 0.18 * sin(beat * .17),
                           (side < 0. ? -4. : 0.) + run * c);
        vec3 forward = normalize(vec3(track.x * c, 0.16 * cos(beat * .17), -run * s));
        vec3 right = normalize(cross(forward, vec3(0., 1., 0.)));
        vec3 p = position;
        p.z += sin(beat - p.x * 3.2) * 0.23 * pow(max(0., .45 - p.x * .52), 2.);
        vec3 local = centre + mat3(forward, cross(right, forward), right) * (p * instanceMatrix[0].x);
        vec4 world = modelMatrix * vec4(local, 1.);
        float eye = length(cameraPosition - world.xyz);
        vDepth = vec2(min(eye, abs(local.x)-1.91), eye);
        vColor = color * vec3(.07,.22,.3) * (.64 + .32 * sin(track.z * 4.1 + phase));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying vec2 vDepth;
      ${EXTERIOR_GLSL}
      void main() {
        gl_FragColor = vec4(mix(mix(vColor, uWaterColor, waterFog(vDepth.x)), uMistColor, mistFog(vDepth.y)), 1.);
      }`,
  });
  const rng = new Rng('bridge-shoal');
  const fish = new THREE.InstancedMesh(silverFish(), mat, 112);
  fish.name = 'bridge:shoals';
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < fish.count; i++) {
    const school = Math.floor(i / 28);
    const side = school < 2 ? -1 : 1;
    const phase = (school % 2 ? Math.PI : 0) + 0.81 + (rng.next() + rng.next() - 1) * 0.88;
    const y = 2.6 + 0.42 * Math.sin(phase * 3) + (rng.next() + rng.next() - 1) * 1.93;
    matrix.makeScale(0.2 + rng.next() * 0.21, 1, 1).setPosition(side * (0.86 + rng.next() * 1.8), y, phase);
    fish.setMatrixAt(i, matrix);
  }
  fish.boundingSphere = new THREE.Sphere(new V(0, 2.4, -1), 15);
  fish.userData.noShadow = true;
  root.add(fish);
  return { root, update: (t: number) => { clock.value = t; } };
}
