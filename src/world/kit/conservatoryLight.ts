import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/rng.ts';
import { BANK_SPACING, GROW_BANK } from './conservatoryCrown.ts';

type Beam = { from: THREE.Vector3; to: THREE.Vector3 };
type Source = Beam & { circuit: number; radius: number; tint: number; brightness: number };
export interface DomeSources {
  ocean: Beam[];
  sun: Beam;
  spots: Beam[];
  /** Circuit order is also the component order of uPower. Exterior lamps remain on. */
  circuits: readonly [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
}

// Soft scatter in the mist, strongest along the optical axis. The cage casts a few
// narrow rays into each shaft. Each beam is drawn once, even looking up from within.
const beamVertex = /* glsl */ `
  attribute vec4 aSource;
  uniform vec4 uPower;
  varying vec3 vLight;
  varying vec2 vShaft;
  varying vec3 vEye;
  varying vec3 vSurface;
  void main() {
    vLight = aSource.rgb * (aSource.a < 0.0 ? 1.0 : uPower[int(max(aSource.a, 0.0))]);
    vShaft = uv;
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    vSurface = normalMatrix * normal;
    vEye = -eye.xyz;
    gl_Position = projectionMatrix * eye;
  }`;
const beamFragment = /* glsl */ `
  varying vec3 vLight;
  varying vec2 vShaft;
  varying vec3 vEye;
  varying vec3 vSurface;
  void main() {
    float depth = length(vEye);
    float face = abs(dot(normalize(vEye), normalize(vSurface)));
    float end = smoothstep(0., 0.92, vShaft.y) * (1. - smoothstep(0.96, 1., vShaft.y));
    float spokes = 0.67 + 0.2 * cos(62.83185 * vShaft.x) + 0.13 * cos(119.38052 * vShaft.x);
    float strength = face * face * end * spokes * smoothstep(0.4, 2.5, depth);
    gl_FragColor = vec4(vLight * strength, 1.0);
  }`;

// Particles are actual points in the cone, not screen noise or snow on its surface.
// Keep them above the tree line in the water, off the shelf visible from the walkway.
const motesVertex = /* glsl */ `
  uniform vec4 uPower;
  uniform float uTime;
  attribute vec4 aSource;
  varying vec3 vLight;
  void main() {
    float ocean = aSource.a < 0. ? 1. : 0.;
    vec3 p = position;
    float phase = dot(position, vec3(4.3, 0.51, 2.8));
    float drift = uTime * 0.37 + phase;
    p += vec3(sin(drift), sin(drift * 0.68), cos(drift)) * (0.14 + ocean * 0.26);
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    float d = length(eye.xyz);
    float power = ocean > 0. ? 1. : uPower[int(max(aSource.a, 0.0))];
    vLight = aSource.rgb * power * smoothstep(1.4, 3.5, d) * (0.71 + 0.29 * sin(drift * 1.7));
    gl_Position = projectionMatrix * eye;
    gl_PointSize = clamp((13. + 36. * ocean) / max(1., d), 1.2, 3.8);
  }`;
const motesFragment = /* glsl */ `
  varying vec3 vLight;
  void main() {
    vec2 r = gl_PointCoord * 2.0 - 1.0;
    gl_FragColor = vec4(vLight * max(0., 1. - dot(r, r)), 1.);
  }`;

export function buildDomeLight({ ocean, sun, spots, circuits }: DomeSources) {
  const sources: Source[] = ocean.map(beam => ({ ...beam, circuit: -1, radius: 4.8, tint: 0x61ccff, brightness: 0.23 }));
  sources.push({ ...sun, circuit: 0, radius: 6.8, tint: 0xffb249, brightness: 0.065 });
  const [x, y, z] = GROW_BANK;
  for (const offset of [-BANK_SPACING, 0, BANK_SPACING]) {
    sources.push({
      from: new THREE.Vector3(x, y - 0.21, z + offset),
      to: new THREE.Vector3(-1, -1.1, z + offset - 3.6),
      circuit: 1, radius: 2.76, tint: 0xffa540, brightness: 0.23,
    });
  }
  spots.forEach((beam, i) => sources.push({ ...beam, circuit: 2 + i, radius: 4.5, tint: 0x95d7ff, brightness: 0.098 }));

  const rng = new Rng('cons-suspended-mist');
  const xyz: number[] = [];
  const light: number[] = [];
  const cones: THREE.BufferGeometry[] = [];
  for (const { from, to, radius, tint, brightness, circuit } of sources) {
    const v = to.clone().sub(from);
    const length = v.length();
    const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), v.normalize());
    const cone = new THREE.CylinderGeometry(circuit === 1 ? 0.29 : 0.15, radius, length, 22, 1, true);
    cone.translate(0, -length / 2, 0).applyQuaternion(orientation).translate(from.x, from.y, from.z);
    const col = new THREE.Color(tint).multiplyScalar(brightness);
    const count = cone.getAttribute('position').count;
    const source = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
    for (let i = 0; i < count; i++) source.setXYZW(i, col.r, col.g, col.b, circuit);
    cone.setAttribute('aSource', source);
    cones.push(cone);
    const n = circuit < 0 ? 126 : circuit === 0 ? 290 : 76;
    for (let i = 0; i < n; i++) {
      const along = 0.04 + rng.next() * (circuit < 0 ? 0.64 : 0.91);
      const r = radius * along * Math.sqrt(rng.next());
      const a = rng.next() * 2 * Math.PI;
      const p = new THREE.Vector3(r * Math.cos(a), -along * length, r * Math.sin(a)).applyQuaternion(orientation).add(from);
      const scale = (0.35 + rng.next() * 2) * (1 - along);
      xyz.push(p.x, p.y, p.z);
      light.push(col.r * scale, col.g * scale, col.b * scale, circuit);
    }
  }
  const power = new THREE.Vector4(1, 1, 0, 0);
  const uniforms = { uPower: { value: power }, uTime: { value: 0 } };
  const options = { uniforms, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
  const beams = new THREE.Mesh(mergeGeometries(cones)!, new THREE.ShaderMaterial({
    ...options, name: 'cons_scatter', side: THREE.BackSide, vertexShader: beamVertex, fragmentShader: beamFragment,
  }));
  for (const cone of cones) cone.dispose();
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  cloud.setAttribute('aSource', new THREE.Float32BufferAttribute(light, 4));
  const motes = new THREE.Points(cloud, new THREE.ShaderMaterial({
    ...options, name: 'cons_motes', vertexShader: motesVertex, fragmentShader: motesFragment,
  }));
  beams.name = 'conservatory_dome:mist';
  motes.name = 'conservatory_dome:motes';
  for (const o of [beams, motes]) {
    o.userData.skipGtao = true;
    o.renderOrder = 2;
    o.frustumCulled = true;
  }
  return {
    beams, motes, power,
    update(time: number) {
      uniforms.uTime.value = time;
      for (let i = 0; i < circuits.length; i++) power.setComponent(i, circuits[i]!.emissiveIntensity / 8);
    },
  };
}

/** A few elongated lamp reflections, moving with the eye. No extra camera, framebuffer or
 * reflection probe. Keep the clear centre of the pane dark enough for the exterior to read. */
export const GLASS_SHEEN_FRAGMENT = /* glsl */ `
#include <opaque_fragment>
vec3 viewGlass = normalize(vViewPosition);
float grazing = pow(1.0 - clamp(abs(dot(viewGlass, normal)), 0.0, 1.0), 4.0);
vec3 reflected = inverseTransformDirection(reflect(-viewGlass, normal), viewMatrix);
vec3 p = vPanePosition;
float drips = 0.5 + 0.5 * sin(atan(p.x, p.z) * 1280. + 0.023 * p.y);
float thread = pow(drips, 32.) * (0.5 + 0.5 * sin(p.x * 1.5 + p.z * 1.7 + p.y * 0.52));
float warm = 0.;
for (int i = -1; i <= 1; i++) {
  vec3 direction = normalize(uBank + vec3(0., 0., float(i) * ${BANK_SPACING.toFixed(2)}) - p);
  float gloss = clamp(dot(reflected, direction), 0., 1.);
  warm += pow(gloss, 1200.) * 0.6 + pow(gloss, 95.) * 0.08;
}
warm *= uDomePower.y;
// Cool bounce from the lamps grazing the upper glazing. Fade it entirely before
// the knee wall, where the shelf and the unlit water should show through clearly.
float cap = smoothstep(7., 22., p.y);
float falloff = 0.64 + 0.36 * cos(atan(p.x, p.z) * 8. + p.y * 0.055);
gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.014, 0.082, 0.125) * falloff, cap * 0.84);
gl_FragColor.rgb += vec3(0.035, 0.14, 0.21) * (grazing + 0.24 * thread) + vec3(1.0, 0.41, 0.087) * warm;
gl_FragColor.a = clamp(gl_FragColor.a + 0.24 * cap + 0.26 * grazing + 0.3 * warm, 0.0, 0.62);`;

export function setGlassReflections(glass: THREE.MeshStandardMaterial, power: THREE.Vector4): void {
  glass.forceSinglePass = true;
  glass.onBeforeCompile = shader => {
    shader.uniforms.uDomePower = { value: power };
    shader.uniforms.uBank = { value: new THREE.Vector3(...GROW_BANK) };
    const varying = 'varying vec3 vPanePosition;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanePosition = position;');
    shader.fragmentShader = varying + 'uniform vec3 uBank;\nuniform vec4 uDomePower;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', GLASS_SHEEN_FRAGMENT);
  };
}
