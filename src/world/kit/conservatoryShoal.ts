import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { EXTERIOR_GLSL, exteriorUniforms } from '../../render/fx/exteriorLight.ts';

/** Larger fish in the pool of the inspection lamps above the crown. The ordinary
 * window fish are hand-sized and only readable close to the waist-height panes. */
export function silverFish(): THREE.BufferGeometry {
  const xyz: number[] = [];
  const colors: number[] = [];
  const triangles: number[] = [];
  // Length, half-height, half-width at each station along the body. +X is the head.
  const sections = [[-0.67, 0.036, 0.033], [-0.44, 0.092, 0.077], [0, 0.18, 0.14],
    [0.32, 0.208, 0.154], [0.62, 0.152, 0.13], [0.81, 0.069, 0.076], [0.88, 0.014, 0.014]] as const;
  const sides = 10;
  for (let s = 0; s < sections.length; s++) {
    const [x, h, width] = sections[s]!;
    for (let j = 0; j < sides; j++) {
      const a = j / sides * Math.PI * 2;
      const up = Math.cos(a);
      xyz.push(x, up * h, Math.sin(a) * width);
      const silver = up < -0.2 ? 0.43 : up < 0.79 ? 0.18 : 0.044;
      colors.push(silver * 0.53, silver * 0.87, silver);
      if (s === 0) continue;
      const u = s * sides + j;
      const v = s * sides + (j + 1) % sides;
      triangles.push(u - sides, v - sides, u, v - sides, v, u);
    }
  }
  const fin = (...points: [number, number, number][]): void => {
    const start = xyz.length / 3;
    for (const p of points) {
      xyz.push(...p);
      colors.push(0.032, 0.089, 0.139);
    }
    for (let i = 2; i < points.length; i++) triangles.push(start, start + i - 1, start + i);
  };
  for (const sign of [-1, 1]) {
    fin([-0.61, 0, 0], [-0.82, 0.23 * sign, 0], [-1.11, 0.35 * sign, 0], [-0.87, 0, 0]);
    fin([0.36, -0.036, 0.12 * sign], [0.01, -0.2, 0.29 * sign], [0.13, 0.018, 0.113 * sign]);
  }
  fin([0.35, 0.17, 0], [-0.08, 0.345, 0], [-0.22, 0.118, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uRadii;
  uniform float uKnee;
  varying vec3 vScale;
  varying vec2 vDepth;
  void main() {
    vec3 p = position;
    float phase = instanceMatrix[3].x * 0.53 + instanceMatrix[3].y;
    float beat = uTime * 5.2 + phase - 3.3 * p.x;
    p.z += sin(beat) * 0.22 * pow(clamp(0.48 - p.x * 0.63, 0., 1.), 2.);
    vec3 local = (instanceMatrix * vec4(p, 1.)).xyz;
    vec4 world = modelMatrix * vec4(local, 1.);
    vec3 toEye = cameraPosition - world.xyz;
    float distanceToEye = length(toEye);
    vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vec3 halfAngle = normalize(normalize(toEye) + normalize(vec3(-0.4, -0.7, 0.33)));
    float glint = pow(clamp(abs(dot(n, halfAngle)), 0., 1.), 16.);
    vScale = color * vec3(0.42, 0.83, 1.) * (0.51 + 0.23 * sin(0.38 * local.x + 0.24 * local.z)) +
      vec3(0.28, 0.64, 0.97) * glint * 0.66;
    // Intersect the sightline with the glass ellipsoid. Only the section above
    // the cap travels through seawater. The rest crosses the indoor air.
    vec3 q = (local - vec3(0., uKnee, 0.)) / uRadii.xyx;
    vec3 direction = (normalize(toEye) * mat3(modelMatrix)) / uRadii.xyx;
    float a = dot(direction, direction);
    float b = dot(q, direction);
    float c = dot(q, q) - 1.;
    float wet = (-b - sqrt(max(0., b * b - a * c))) / a;
    vDepth = vec2(clamp(wet, 0., distanceToEye), distanceToEye);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const fragmentShader = /* glsl */ `
  varying vec3 vScale;
  varying vec2 vDepth;
  ${EXTERIOR_GLSL}
  void main() {
    gl_FragColor = vec4(mix(mix(vScale, uWaterColor, waterFog(vDepth.x)), uMistColor, mistFog(vDepth.y)), 1.);
  }`;

/** One school across all panes. Each formation follows a continuous elliptical path
 * with independent offsets and a small roll through its turns. */
export function crownShoal(radius: number, height: number, knee: number) {
  const rng = new Rng('cons-silversides');
  const total = 23;
  const material = new THREE.ShaderMaterial({
    name: 'cons_silversides',
    uniforms: {
      ...exteriorUniforms, uTime: { value: 0 }, uRadii: { value: new THREE.Vector2(radius, height - knee) }, uKnee: { value: knee },
    },
    vertexShader, fragmentShader, side: THREE.DoubleSide, vertexColors: true,
  });
  const fish = new THREE.InstancedMesh(silverFish(), material, total);
  fish.name = 'conservatory_dome:shoal';
  fish.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fish.boundingSphere = new THREE.Sphere(new THREE.Vector3(1.5, height + 3.6, -12), 25);
  const tracks = Array.from({ length: total }, (_, i) => ({
    phase: (i < 15 ? -0.28 : 2.27) - (i % 15) * 0.047 + rng.next() * 0.1,
    rx: 15 + 3.6 * rng.next(),
    rz: 5 + 4.1 * rng.next(),
    y: height + 1.8 + 3.1 * rng.next(),
    scale: 0.86 + rng.next() * 0.49,
  }));
  const pose = new THREE.Object3D();
  const update = (t: number): void => {
    material.uniforms.uTime!.value = t;
    for (let i = 0; i < total; i++) {
      const track = tracks[i]!;
      const theta = t * 0.043 + track.phase;
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      pose.position.set(1.5 + track.rx * s, track.y + Math.sin(t * 0.39 + i) * 0.28, -12 - track.rz * c);
      pose.rotation.set(0.16 * s, Math.atan2(-track.rz * s, track.rx * c), Math.cos(t * 0.39 + i) * 0.065, 'YXZ');
      pose.scale.setScalar(track.scale);
      pose.updateMatrix();
      fish.setMatrixAt(i, pose.matrix);
    }
    fish.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { fish, update };
}
