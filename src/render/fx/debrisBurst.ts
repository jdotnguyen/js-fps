import * as THREE from 'three';
import { landingTime } from './sparks.ts';

/**
 * Debris blown out of a doorway (openspec ep02-audit-audio-vo D4; research-wing "The lobby fire bursts out of the
 * doorway"): one GPU `Points` system of dark chunks and a few glowing embers, thrown ballistically in a cone along a
 * direction. A piece comes to rest where it reaches the floor under its start, lies there and fades out at the end of its
 * life. Cosmetic only: no bodies, no collision, nothing that can touch the player, and no per-frame work beyond a uniform.
 */

declare module '../../core/events.ts' {
  interface EventMap {
    /**
     * A burst of debris from (x, y, z) along (dx, dy, dz) (normalised here), `count` pieces (default 60) at about
     * `speed` m/s (default 6). `embers: false` throws dark chunks only (crumbling concrete). Drawn only while playing; a
     * skipped scene draws none.
     */
    'fx:debris': { x: number; y: number; z: number; dx: number; dy: number; dz: number; count?: number; speed?: number; embers?: boolean };
  }
}

export const MAX_DEBRIS = 384;
const GRAVITY = 9.8;
/** Seconds a piece fades out over at the end of its life. */
export const DEBRIS_FADE = 1.2;
/** One piece in this many is a glowing ember rather than a dark chunk. */
const EMBER_EVERY = 3;

const VERT = /* glsl */ `
uniform float uTime;
uniform float uScale;
attribute vec3 aStart;
attribute vec3 aVel;
attribute vec4 aInfo; // birth, life, size, rest height
attribute vec2 aKind; // spall (-1), char (0) or ember (1), shade
varying vec2 vSpin;
varying float vAlpha;
varying float vHeat;
varying vec2 vKind;
void main() {
  float t = uTime - aInfo.x;
  // Where it reaches the rest height on the way down, it stops there.
  float a = 0.5 * ${GRAVITY.toFixed(1)};
  float c = aStart.y - aInfo.w;
  float disc = aVel.y * aVel.y + 4.0 * a * c;
  float land = disc >= 0.0 ? (aVel.y + sqrt(disc)) / (2.0 * a) : 1e6;
  float tm = min(t, land);
  vec3 p = aStart + aVel * tm + vec3(0.0, -a * tm * tm, 0.0);
  p.y = max(p.y, aInfo.w + 0.01);
  bool dead = t < 0.0 || t > aInfo.y;
  vAlpha = dead ? 0.0 : clamp((aInfo.y - t) / ${DEBRIS_FADE.toFixed(2)}, 0.0, 1.0);
  vHeat = aKind.x > 0.5 ? clamp(1.0 - t / 1.6, 0.0, 1.0) : 0.0;
  vKind = aKind;
  // Airborne chips tumble, then hold their landing angle on the ground.
  float angle = aKind.y * 31.0 + tm * (aVel.x * 5.0 + aVel.z * 3.0);
  vSpin = vec2(cos(angle), sin(angle));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  if (aKind.x < -0.5) vAlpha *= smoothstep(0.18, 0.55, -mv.z);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = dead ? 0.0 : aInfo.z * uScale / max(-mv.z, 0.05);
}`;

const FRAG = /* glsl */ `
varying vec2 vSpin;
varying float vAlpha;
varying float vHeat;
varying vec2 vKind;
void main() {
  if (vAlpha <= 0.0) discard;
  if (vKind.x < -0.5) {
    vec2 p = mat2(vSpin, vec2(-vSpin.y, vSpin.x)) * (gl_PointCoord - 0.5);
    p.y *= 1.15 + fract(vKind.y * 17.0) * 1.45;
    if (abs(p.x) > 0.39 || abs(p.y + p.x * 0.28) > 0.32 || p.x - p.y > 0.43 || p.y - p.x > 0.54) discard;
    float facet = p.y < p.x * 0.38 - 0.12 ? 1.7 : (p.x > 0.2 ? 0.42 : 1.0);
    gl_FragColor = vec4(vec3(0.18, 0.15, 0.12) * (0.28 + vKind.y) * facet, vAlpha);
    return;
  }
  vec2 c = abs(gl_PointCoord - 0.5);
  // A rough chunk: a square with one corner cut by its shade, an ember a round dot.
  if (vKind.x > 0.5) { if (dot(c, c) > 0.2) discard; }
  else if (c.x + c.y * (0.6 + vKind.y) > 0.62) discard;
  vec3 chunk = vec3(0.22, 0.21, 0.2) + vKind.y * vec3(0.3, 0.29, 0.27);
  vec3 ember = mix(vec3(0.25, 0.08, 0.03), vec3(1.0, 0.45, 0.1) * 3.0, vHeat);
  gl_FragColor = vec4(vKind.x > 0.5 ? ember : chunk, vAlpha);
}`;

export class DebrisBurst {
  readonly points: THREE.Points;
  private readonly start = new Float32Array(MAX_DEBRIS * 3);
  private readonly vel = new Float32Array(MAX_DEBRIS * 3);
  private readonly info = new Float32Array(MAX_DEBRIS * 4);
  private readonly kind = new Float32Array(MAX_DEBRIS * 2);
  private readonly material: THREE.ShaderMaterial;
  private cursor = 0;
  private time = 0;
  private readonly floorAt: (x: number, z: number) => number;
  private readonly random: () => number;

  /** `floorAt(x, z)`: the height a piece comes to rest at under its start. */
  constructor(floorAt: (x: number, z: number) => number, random: () => number = Math.random) {
    this.floorAt = floorAt;
    this.random = random;
    for (let k = 0; k < MAX_DEBRIS; k++) this.info[k * 4] = -1e6;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_DEBRIS * 3), 3));
    g.setAttribute('aStart', new THREE.BufferAttribute(this.start, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aVel', new THREE.BufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aKind', new THREE.BufferAttribute(this.kind, 2).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 } },
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.name = 'debris';
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
  }

  /** Throw `count` pieces from `at` in a cone about `dir` at about `speed` m/s; with `embers` false, no glowing ones. */
  burst(at: THREE.Vector3Like, dir: THREE.Vector3Like, count = 60, speed = 6, embers = true): void {
    const d = new THREE.Vector3(dir.x, dir.y, dir.z);
    if (d.lengthSq() < 1e-6) d.set(0, 1, 0);
    d.normalize();
    // Two axes across the cone.
    const side = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(side, d).normalize();
    const n = Math.min(MAX_DEBRIS, Math.max(1, Math.floor(count)));
    const rest = this.floorAt(at.x, at.z);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const k = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_DEBRIS;
      const ember = embers && i % EMBER_EVERY === 0;
      const spread = 0.55;
      const s = speed * (0.45 + this.random() * 0.75);
      v.copy(d)
        .addScaledVector(side, (this.random() * 2 - 1) * spread)
        .addScaledVector(up, (this.random() * 2 - 1) * spread * 0.8)
        .normalize()
        .multiplyScalar(s);
      const life = ember ? 1.2 + this.random() * 1.2 : 4 + this.random() * 3;
      const size = ember ? 0.015 + this.random() * 0.015 : 0.025 + this.random() * 0.06;
      this.start.set([at.x + (this.random() - 0.5) * 0.6, at.y + (this.random() - 0.5) * 0.6, at.z], k * 3);
      this.vel.set([v.x, v.y, v.z], k * 3);
      this.info.set([this.time, life, size, rest], k * 4);
      this.kind.set([embers ? (ember ? 1 : 0) : -1, this.random()], k * 2);
    }
    const g = this.points.geometry;
    for (const name of ['aStart', 'aVel', 'aInfo', 'aKind']) (g.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
  }

  update(dt: number, viewportHeight: number, fovDeg: number): void {
    this.time += dt;
    this.material.uniforms['uTime']!.value = this.time;
    this.material.uniforms['uScale']!.value = viewportHeight / (2 * Math.tan((fovDeg * Math.PI) / 360));
  }

  /** Pieces still drawn (tests). */
  get alive(): number {
    let n = 0;
    for (let k = 0; k < MAX_DEBRIS; k++) {
      const age = this.time - this.info[k * 4]!;
      if (age >= 0 && age <= this.info[k * 4 + 1]!) n++;
    }
    return n;
  }

  /** Where piece `k` comes to rest (tests): its landing on the rest height, the same sum the shader does. */
  restOf(k: number): { x: number; y: number; z: number } {
    const [x, y, z] = [this.start[k * 3]!, this.start[k * 3 + 1]!, this.start[k * 3 + 2]!];
    const [vx, vy, vz] = [this.vel[k * 3]!, this.vel[k * 3 + 1]!, this.vel[k * 3 + 2]!];
    const ground = this.info[k * 4 + 3]!;
    const t = landingTime(y, vy, ground);
    return Number.isFinite(t) ? { x: x + vx * t, y: ground, z: z + vz * t } : { x, y, z };
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
