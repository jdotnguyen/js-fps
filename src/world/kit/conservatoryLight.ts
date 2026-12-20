import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/rng.ts';
import { FOREST_Y } from './conservatoryLayout.ts';
import { BANK_SPACING, GROW_BANK } from './conservatoryCrown.ts';

type Beam = { from: THREE.Vector3; to: THREE.Vector3 };
type Source = Beam & { circuit: number; radius: number; tint: number; brightness: number };
export interface DomeSources {
  ocean: Beam[];
  sun: Beam;
  spots: Beam[];
  crossing: Beam[];
  /** Circuit order is also the component order of uPower. Exterior lamps remain on. */
  circuits: readonly [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
}

// Broad pools shared by the merged garden and the instanced trees. Measure
// height from the soil so a shaft crosses the leaves and the path below them.
export const gardenSun = /* glsl */ `
  vec2 gardenProjection(vec3 bed) {
    return bed.xz + vec2(.72, -.49) * bed.y;
  }
  float clearing(vec2 p) {
    float gap = sin(dot(p, vec2(1.38, .67))) * cos(dot(p, vec2(-.72, 1.83)));
    gap += .41 * sin(dot(p, vec2(2.37, -3.15)));
    return smoothstep(-.46, .83, gap);
  }
`;

// The borders are built in bed space. Merged furniture and paths are in dome space.
export function filterDaylight(mat: THREE.MeshStandardMaterial, power: THREE.Vector4, floor = 0): void {
  const varying = 'varying vec3 vGarden;\n';
  mat.customProgramCacheKey = () => 'garden-daylight';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDomePower = { value: power };
    shader.uniforms.uGardenOffset = { value: floor };
    shader.vertexShader = varying + 'uniform float uGardenOffset;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvGarden = position + vec3(0., uGardenOffset, 0.);');
    shader.fragmentShader = varying + 'uniform vec4 uDomePower;\n' + gardenNoise + gardenSun +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uvSun = gardenProjection(vGarden + vec3(0., ${(-FOREST_Y).toFixed(2)}, 0.));
      float gap = clearing(uvSun);
      // The smaller openings have a soft penumbra. Rotate each scale to avoid
      // lining the shadow edges up with the seams in the paving.
      vec2 leaf = mat2(.8, -.6, .6, .8) * uvSun;
      float clusters = leafNoise(leaf * 1.24);
      float spray = leafNoise(uvSun * vec2(4.1, 6.2) + clusters);
      float tips = leafNoise(leaf * vec2(13., 21.) + spray * .6);
      float canopy = .225 * gap + .27 * clusters + .3 * spray + .205 * tips;
      float sun = smoothstep(.466, .615, canopy);
      float core = smoothstep(.57, .745, canopy);
      float openAir = smoothstep(3.25, 4.25, distance(vGarden.xz, vec2(-12.5, 9.0)));
      float shade = smoothstep(2.0, 3.0, length(vGarden.xz - vec2(12.5, 5.2)));
      vec3 nGarden = inverseTransformDirection(normal, viewMatrix);
      float sky = mix(.19, 1., openAir * shade) * smoothstep(-.79, .12, nGarden.y);
      float daylight = clamp(uDomePower.x, 0., 1.);
      // Preserve veins and petal colour where the real lamp already hits.
      float incident = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
      float warmth = sky * daylight / (1. + incident * .62);
      vec3 light = mix(vec3(.47, .58, .73), vec3(2.27, 1.43, .83), sun);
      light += vec3(1.42, .73, .24) * core;
      outgoingLight *= mix(vec3(1.), light, warmth);
      outgoingLight += diffuseColor.rgb * vec3(.51, .285, .09) * (sun + core) * warmth;
      #ifdef GARDEN_BORDER
        // Keep pale, overlapping petals below the bloom threshold. Preserve
        // the specular glints on the darker waxy foliage around them.
        float pale = smoothstep(.11, .34, min(diffuseColor.b, diffuseColor.g));
        float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight /= 1. + pale * .72 * max(0., peak - .51);
      #endif
      #ifdef GARDEN_PAVING
        // Irrigation water collects in the smoother pits. Catch the reflection of
        // the warm bank and cool skylight on facets facing the viewer.
        float wet = (1. - smoothstep(.24, .59, roughnessFactor)) * smoothstep(.52, .96, nGarden.y);
        vec3 eye = normalize(vViewPosition);
        float fresnel = pow(1. - clamp(dot(eye, normal), 0., 1.), 3.);
        vec3 reflected = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
        vec3 skyColor = mix(vec3(.075, .25, .42), vec3(1.18, .67, .23), sun);
        vec3 bank = normalize(vec3(${GROW_BANK.join(', ')}) - vGarden);
        float glint = max(dot(reflected, bank), 0.);
        outgoingLight *= 1. - wet * .25;
        outgoingLight += wet * (skyColor * fresnel * daylight +
          vec3(1., .57, .18) * (.54 * pow(glint, 42.) + 2.6 * pow(glint, 220.)) * uDomePower.y * (.13 + sun));
      #else
        // Keep pale vertical trim from flaring out under overlapping lights.
        outgoingLight /= 1. + daylight * sky * .22 * max(0., incident - .64);
      #endif
      #include <opaque_fragment>`);
  };
}

const gardenNoise = /* glsl */ `
  float leafHash(vec2 p) {
    vec3 v = fract(p.xyx * vec3(.1031, .11369, .13787));
    v += dot(v, v.yzx + 19.19);
    return fract((v.x + v.y) * v.z);
  }
  float leafNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(leafHash(i), leafHash(i + vec2(1, 0)), f.x),
               mix(leafHash(i + vec2(0, 1)), leafHash(i + vec2(1, 1)), f.x), f.y);
  }
`;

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
    float end = smoothstep(0., 0.68, vShaft.y) * (1. - smoothstep(0.94, 1., vShaft.y));
    float spokes = 0.73 + 0.16 * cos(62.83185 * vShaft.x) + 0.11 * cos(119.38052 * vShaft.x);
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

export function buildDomeLight({ ocean, sun, spots, crossing, circuits }: DomeSources) {
  const sources: Source[] = ocean.map(beam => ({ ...beam, circuit: -1, radius: 4.8, tint: 0x61ccff, brightness: 0.23 }));
  sources.push({ ...sun, circuit: 0, radius: 6.8, tint: 0xffdd93, brightness: 0.16 });
  const [x, y, z] = GROW_BANK;
  for (const offset of [-BANK_SPACING, 0, BANK_SPACING]) {
    sources.push({
      from: new THREE.Vector3(x, y - 0.21, z + offset),
      to: new THREE.Vector3(-1, -1.1, z + offset - 3.6),
      circuit: 1, radius: 1.93, tint: 0xffc472, brightness: 0.215,
    });
  }
  for (const beam of crossing) {
    sources.push({ ...beam, circuit: 1, radius: 1.48, tint: 0xffcd83, brightness: 0.28 });
  }
  spots.forEach((beam, i) => sources.push({ ...beam, circuit: 2 + i, radius: 4.5, tint: 0x95d7ff, brightness: 0.098 }));

  // Narrow openings between branches split the indoor lamps into streaks.
  // Keep them in the same mesh and off the exterior and emergency circuits.
  const lamps = sources.filter(s => s.circuit === 1);
  const gaps = new Rng('canopy-gaps');
  for (const lamp of lamps) {
    const axis = lamp.to.clone().sub(lamp.from);
    const side = new THREE.Vector3(axis.z, 0, -axis.x).normalize();
    for (const centre of [-.61, -.16, .53]) {
      const offset = centre + gaps.range(-.18, .18);
      const width = gaps.range(.12, .43);
      const intensity = gaps.range(.044, .134);
      const from = lamp.from.clone().addScaledVector(side, offset * .18);
      const to = lamp.to.clone().addScaledVector(side, offset);
      sources.push({ from, to, circuit: 1, radius: width, tint: 0xffdf9b, brightness: intensity });
    }
  }

  const rng = new Rng('cons-suspended-mist');
  const xyz: number[] = [];
  const light: number[] = [];
  const cones: THREE.BufferGeometry[] = [];
  for (const { from, to, radius, tint, brightness, circuit } of sources) {
    const v = to.clone().sub(from);
    const length = v.length();
    const orientation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), v.normalize());
    const streak = radius < 1;
    const cone = new THREE.CylinderGeometry(streak ? .045 : circuit === 1 ? .29 : .15, radius, length, 22, 1, true);
    cone.translate(0, -length / 2, 0).applyQuaternion(orientation).translate(from.x, from.y, from.z);
    const col = new THREE.Color(tint).multiplyScalar(brightness);
    const count = cone.getAttribute('position').count;
    const source = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
    for (let i = 0; i < count; i++) source.setXYZW(i, col.r, col.g, col.b, circuit);
    cone.setAttribute('aSource', source);
    cones.push(cone);
    if (streak) continue;
    const n = circuit < 0 ? 126 : circuit === 0 ? 290 : 180;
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
float cap = smoothstep(1.2, 9., p.y);
// Keep the dark water between the survey lamps. Each lamp grazes the cap,
// breaking up into fine streaks across the water above the swimming shoal.
vec2 water = p.xz * vec2(0.36, 1.35);
float drift = leafNoise(water * 0.33);
float scatter = leafNoise(water * 1.9 + drift * 2.);
float bank = cos(atan(p.x, p.z) * 8. + 0.11 * p.y + drift * 1.32);
float pool = mix(0.24 + drift * 0.27, smoothstep(-0.33, 1., bank), smoothstep(4., 16., length(p.xz))) * smoothstep(8., 20., p.y);
float sheen = pow(scatter, 4.) * (0.25 + 0.75 * drift);
vec3 sea = vec3(.001, .037, .105) + vec3(.001, .095, .18) * (0.2 + 0.6 * drift);
sea += vec3(.004, .19, .28) * pool * (.44 + drift);
sea += vec3(.05, .47, .53) * sheen * (0.15 + pool);
gl_FragColor.rgb = mix(gl_FragColor.rgb, sea, cap);
gl_FragColor.rgb += vec3(0.035, 0.14, 0.21) * (grazing + 0.24 * thread) + vec3(1.0, 0.41, 0.087) * warm;
gl_FragColor.a = clamp(gl_FragColor.a + 0.31 * cap + 0.26 * grazing + 0.3 * warm, 0.0, 0.56);`;

export function setGlassReflections(glass: THREE.MeshStandardMaterial, power: THREE.Vector4): void {
  glass.forceSinglePass = true;
  // The ocean pass already accounts for the water column behind this pane.
  glass.fog = false;
  glass.onBeforeCompile = shader => {
    shader.uniforms.uDomePower = { value: power };
    shader.uniforms.uBank = { value: new THREE.Vector3(...GROW_BANK) };
    const varying = 'varying vec3 vPanePosition;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanePosition = position;');
    shader.fragmentShader = varying + gardenNoise + 'uniform vec3 uBank;\nuniform vec4 uDomePower;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', GLASS_SHEEN_FRAGMENT);
  };
}
