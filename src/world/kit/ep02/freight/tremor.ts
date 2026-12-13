import * as THREE from 'three';

/**
 * How the warehouse feels the Stalker (ep02-freight-sound-and-escape D3, D5; spec freight-storage "The warehouse
 * communicates mass and intent"). Read from the set piece's per-frame `freight:stalker_pose`, so every fitting, shelf and
 * dust fall answers the creature's real position and nothing is scripted twice. Cosmetic only: no bodies, no colliders.
 *
 * - `StalkerTremor` follows the pose stream: how hard its gait shakes the floor (0 standing still, so a listening pause
 *   is still), and the heavy contacts it reports once each (a drop off the catwalk, a hard stop against a rack or the bars).
 * - `DustPool` is one GPU `Points` system per piece: motes sifting off steel and soft puffs, drawn only while any live.
 */

export interface PoseSample {
  active: boolean;
  at: { x: number; y: number; z: number };
}

/** A heavy contact, where it happened (world metres) and how hard (0..1). */
export interface TremorImpact {
  x: number;
  y: number;
  z: number;
  strength: number;
  kind: 'landing' | 'stop';
}

export const TREMOR = {
  /** Below this ground speed (m/s) it is standing: no shake, so listening is still. */
  walk: 0.3,
  /** Ground speed (m/s) of a full-strength shake (its charge). */
  run: 4.5,
  /** Share of a full shake a slow prowl already gives (its steps are heavy at any pace). */
  prowl: 0.3,
  /** A footfall shakes fully within `near` m and fades out by `reach` m. */
  near: 1.2,
  reach: 5.5,
  /** An impact is felt fully within `impactNear` m and fades out by `impactReach` m. */
  impactNear: 1.5,
  impactReach: 9,
  /** Up this high over the floor (m) it is off the floor (the catwalk); back down to `landAt`, falling at least `landFall` m/s, it has landed. */
  landFrom: 1.0,
  landAt: 0.35,
  landFall: 3.5,
  /** A hard stop: from at least `stopFrom` m/s to at most `stopTo` m/s within `stopWindow` s. */
  stopFrom: 3.2,
  stopTo: 1.0,
  stopWindow: 0.35,
  /** No second impact within this long (s) of one. */
  cooldown: 0.6,
  /** A jump this far (m) between samples is a placement, not movement. */
  teleport: 3.0,
  /** No sample for this long (s): the hunter is not out. */
  silence: 0.3,
} as const;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** How much of a footfall's shake reaches `d` m from the body (1 near, 0 beyond `TREMOR.reach`). */
export function footfallFalloff(d: number): number {
  return 1 - smooth(TREMOR.near, TREMOR.reach, d);
}

/** How much of an impact of `strength` is felt `d` m away. */
export function impactFelt(strength: number, d: number): number {
  return strength * (1 - smooth(TREMOR.impactNear, TREMOR.impactReach, d));
}

export class StalkerTremor {
  /** Where the body is (world metres), while `active`. */
  readonly position = new THREE.Vector3();
  private pending: PoseSample | null = null;
  private has = false;
  private out = false;
  private quiet = 0;
  private speed = 0;
  private fall = 0;
  private fallAge = Infinity;
  private fastFor = Infinity;
  private fastPeak = 0;
  private elevated = false;
  private cooldown = 0;

  /** `floorY`: the hall floor's world height. */
  private readonly floorY: number;
  constructor(floorY = 0) { this.floorY = floorY; }

  /** The latest pose (from `freight:stalker_pose`); `step` reads it. */
  push(sample: PoseSample | null | undefined): void {
    if (!sample || typeof sample !== 'object' || !sample.at) return;
    this.pending = { active: sample.active === true, at: { x: sample.at.x, y: sample.at.y, z: sample.at.z } };
  }

  /** True while the hunter is out and moving through the hall. */
  get active(): boolean {
    return this.out;
  }

  /** Ground speed (m/s), smoothed. */
  get groundSpeed(): number {
    return this.out ? this.speed : 0;
  }

  /** How hard its gait shakes the floor under it now, 0..1 (0 while it stands, so its listening is still). */
  get gait(): number {
    if (!this.out || this.speed < TREMOR.walk) return 0;
    return TREMOR.prowl + (1 - TREMOR.prowl) * clamp01((this.speed - TREMOR.walk) / (TREMOR.run - TREMOR.walk));
  }

  /** The gait's shake felt `d` m away. */
  shakeAtDistance(d: number): number {
    return this.gait * footfallFalloff(d);
  }

  /** Advance by `dt` s; returns the heavy contact this step reported, if any. */
  step(dt: number): TremorImpact | null {
    if (!(dt > 0)) return null;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    const s = this.pending;
    this.pending = null;
    if (!s) {
      this.quiet += dt;
      if (this.quiet > TREMOR.silence) this.stand();
      return null;
    }
    this.quiet = 0;
    if (!s.active) {
      this.stand();
      return null;
    }
    const { x, y, z } = s.at;
    if (!this.has || !this.out) {
      this.place(x, y, z);
      return null;
    }
    const dx = x - this.position.x;
    const dz = z - this.position.z;
    const dy = y - this.position.y;
    const d = Math.hypot(dx, dz);
    if (d > TREMOR.teleport || Math.abs(dy) > TREMOR.teleport) {
      this.place(x, y, z);
      return null;
    }
    this.position.set(x, y, z);
    this.speed += (d / dt - this.speed) * Math.min(1, dt * 10);
    // Falling speed: the fastest drop in the last quarter second.
    const drop = -dy / dt;
    if (drop >= this.fall || this.fallAge > 0.25) {
      this.fall = Math.max(0, drop);
      this.fallAge = 0;
    } else {
      this.fallAge += dt;
    }
    if (this.speed >= TREMOR.stopFrom) {
      this.fastFor = 0;
      this.fastPeak = Math.max(this.fastPeak, this.speed);
    } else if (Number.isFinite(this.fastFor)) {
      this.fastFor += dt;
      if (this.fastFor > TREMOR.stopWindow) this.clearFast();
    }
    const up = y - this.floorY;
    if (up >= TREMOR.landFrom) this.elevated = true;
    if (this.elevated && up <= TREMOR.landAt) {
      this.elevated = false;
      if (this.fall >= TREMOR.landFall && this.cooldown <= 0) {
        this.cooldown = TREMOR.cooldown;
        this.clearFast();
        return { x, y, z, strength: 1, kind: 'landing' };
      }
    }
    if (Number.isFinite(this.fastFor) && this.speed <= TREMOR.stopTo) {
      const peak = this.fastPeak;
      this.clearFast();
      if (this.cooldown <= 0) {
        this.cooldown = TREMOR.cooldown;
        return { x, y, z, strength: Math.max(0.35, Math.min(1, (peak - 2) / 4)), kind: 'stop' };
      }
    }
    return null;
  }

  /** Forget it (a reset, a restore). */
  reset(): void {
    this.pending = null;
    this.has = false;
    this.cooldown = 0;
    this.stand();
  }

  private place(x: number, y: number, z: number): void {
    this.position.set(x, y, z);
    this.has = true;
    this.out = true;
    this.speed = 0;
    this.fall = 0;
    this.fallAge = Infinity;
    this.elevated = y - this.floorY >= TREMOR.landFrom;
    this.clearFast();
  }

  private stand(): void {
    this.out = false;
    this.speed = 0;
    this.fall = 0;
    this.fallAge = Infinity;
    this.elevated = false;
    this.clearFast();
  }

  private clearFast(): void {
    this.fastFor = Infinity;
    this.fastPeak = 0;
  }
}

const DUST_VERT = /* glsl */ `
uniform float uTime;
uniform float uScale;
attribute vec3 aStart;
attribute vec4 aMove; // initial velocity (m/s), settle speed (m/s)
attribute vec4 aInfo; // birth, life, size (m), floor height
attribute vec2 aLook; // seed, alpha
varying float vAlpha;
void main() {
  float t = uTime - aInfo.x;
  bool dead = t < 0.0 || t > aInfo.y;
  float tc = max(t, 0.0);
  // Thrown off by the jolt, braked by the air, then sifting down at its settle speed with a slow drift.
  float drag = 2.4;
  vec3 p = aStart + aMove.xyz * (1.0 - exp(-drag * tc)) / drag;
  float s = aLook.x * 6.2832;
  p += vec3(sin(tc * 1.7 + s), 0.0, cos(tc * 1.3 + s * 1.7)) * 0.035 * min(tc, 1.0);
  p.y -= aMove.w * tc;
  p.y = max(p.y, aInfo.w + 0.01);
  float life = aInfo.y;
  vAlpha = dead ? 0.0 : aLook.y * smoothstep(0.0, 0.12, tc) * (1.0 - smoothstep(life * 0.55, life, tc));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = dead ? 0.0 : min(aInfo.z * uScale / max(-mv.z, 0.05), 96.0);
}`;

const DUST_FRAG = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c) * 4.0;
  if (r >= 1.0 || vAlpha <= 0.002) discard;
  float a = (1.0 - r) * (1.0 - r) * vAlpha;
  gl_FragColor = vec4(uColor, a);
}`;

type V3 = { x: number; y: number; z: number };

export interface DustEmit {
  /** Centre of the emitting volume and its half extents, in the pool's own space. */
  at: V3;
  spread: V3;
  count: number;
  /** Mean initial velocity (m/s) and how far each strays from it (m/s). */
  vel?: V3;
  jitter?: number;
  /** Settle speed range (m/s), life range (s), size range (m), alpha range. */
  settle?: readonly [number, number];
  life?: readonly [number, number];
  size?: readonly [number, number];
  alpha?: readonly [number, number];
  /** Floor height under it, in the pool's space (default 0). */
  floor?: number;
}

/** Motes sifting off steel: small, slow, long-lived. */
export const MOTES = { settle: [0.16, 0.36], life: [2.6, 4.6], size: [0.012, 0.03], alpha: [0.45, 0.8] } as const;
/** A soft puff of disturbed dust: large, faint, short-lived. */
export const PUFF = { settle: [0.02, 0.08], life: [1.4, 2.4], size: [0.22, 0.48], alpha: [0.08, 0.16] } as const;

/**
 * A pool of dust particles (one draw call, hidden while none is alive). Positions are in the space of whatever holds
 * `points`: a kit piece adds it to a dynamic group at its own origin and emits in piece metres. Times are the level clock.
 */
export class DustPool {
  readonly points: THREE.Points;
  private readonly start: Float32Array;
  private readonly move: Float32Array;
  private readonly info: Float32Array;
  private readonly look: Float32Array;
  private readonly material: THREE.ShaderMaterial;
  private readonly uTime = { value: 0 };
  private readonly uScale = { value: 600 };
  private cursor = 0;
  private epoch = 0;
  private until = -Infinity;
  private seed: number;
  private readonly bufferSize = new THREE.Vector2();

  readonly capacity: number;
  constructor(capacity = 96, color = 0x777065, seed = 1) {
    this.capacity = capacity;
    this.seed = (seed >>> 0) || 1;
    this.start = new Float32Array(capacity * 3);
    this.move = new Float32Array(capacity * 4);
    this.info = new Float32Array(capacity * 4);
    this.look = new Float32Array(capacity * 2);
    for (let k = 0; k < capacity; k++) this.info[k * 4] = -1e6;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(capacity * 3), 3));
    g.setAttribute('aStart', new THREE.BufferAttribute(this.start, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aMove', new THREE.BufferAttribute(this.move, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aLook', new THREE.BufferAttribute(this.look, 2).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: { uTime: this.uTime, uScale: this.uScale, uColor: { value: new THREE.Color(color) } },
      transparent: true,
      depthWrite: false,
    });
    this.material.name = 'freight-dust';
    this.points = new THREE.Points(g, this.material);
    this.points.name = 'freight-dust';
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    this.points.visible = false;
    this.points.userData['noShadow'] = true;
    // Point sizes are in metres: scale them by the drawing buffer's height and the camera's focal length.
    this.points.onBeforeRender = (renderer, _scene, camera) => {
      renderer.getDrawingBufferSize(this.bufferSize);
      const focal = (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5] ?? 1.5;
      this.uScale.value = this.bufferSize.y * 0.5 * focal;
    };
  }

  private rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private range(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rand();
  }

  /** Throw `e.count` particles at level time `now`. */
  emit(now: number, e: DustEmit): void {
    const n = Math.min(this.capacity, Math.max(0, Math.floor(e.count)));
    if (n === 0) return;
    // Nothing alive: restart the shader's clock here, so it never runs into float precision on a long session. The dead
    // keep births on the old clock, which the new one would reach again, so they are wiped first.
    if (now >= this.until) {
      this.epoch = now;
      for (let k = 0; k < this.capacity; k++) this.info[k * 4] = -1e6;
    }
    const born = now - this.epoch;
    const vel = e.vel ?? { x: 0, y: 0, z: 0 };
    const jitter = e.jitter ?? 0.25;
    const settle = e.settle ?? MOTES.settle;
    const life = e.life ?? MOTES.life;
    const size = e.size ?? MOTES.size;
    const alpha = e.alpha ?? MOTES.alpha;
    const floor = e.floor ?? 0;
    for (let i = 0; i < n; i++) {
      const k = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const l = this.range(life);
      this.start.set(
        [e.at.x + (this.rand() * 2 - 1) * e.spread.x, e.at.y + (this.rand() * 2 - 1) * e.spread.y, e.at.z + (this.rand() * 2 - 1) * e.spread.z],
        k * 3,
      );
      this.move.set(
        [vel.x + (this.rand() * 2 - 1) * jitter, vel.y + (this.rand() * 2 - 1) * jitter * 0.5, vel.z + (this.rand() * 2 - 1) * jitter, this.range(settle)],
        k * 4,
      );
      this.info.set([born, l, this.range(size), floor], k * 4);
      this.look.set([this.rand(), this.range(alpha)], k * 2);
      this.until = Math.max(this.until, now + l);
    }
    const g = this.points.geometry;
    for (const name of ['aStart', 'aMove', 'aInfo', 'aLook']) (g.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
    this.points.visible = true;
  }

  /** Advance to level time `now`; hides the system once the last particle has died. */
  update(now: number): void {
    if (!this.points.visible) return;
    this.uTime.value = now - this.epoch;
    if (now >= this.until) this.points.visible = false;
  }

  /** Kill every particle (a reset or a restore). */
  clear(): void {
    for (let k = 0; k < this.capacity; k++) this.info[k * 4] = -1e6;
    (this.points.geometry.getAttribute('aInfo') as THREE.BufferAttribute).needsUpdate = true;
    this.until = -Infinity;
    this.points.visible = false;
  }

  /** Particles alive at level time `now` (tests). */
  alive(now: number): number {
    const t = now - this.epoch;
    let n = 0;
    for (let k = 0; k < this.capacity; k++) {
      const age = t - this.info[k * 4]!;
      if (age >= 0 && age <= this.info[k * 4 + 1]!) n++;
    }
    return n;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
    this.points.removeFromParent();
  }
}

/**
 * A dust pool in its own dynamic group at the piece's origin: the level keeps it out of the room merge and moves it with
 * the piece, so emit positions are piece metres. `local(world)` turns a world point into piece metres.
 */
export function dustGroup(name: string, capacity: number, seed: number): { group: THREE.Group; pool: DustPool; local(p: V3, out: THREE.Vector3): THREE.Vector3 } {
  const group = new THREE.Group();
  group.name = name;
  group.userData.dynamic = true;
  const pool = new DustPool(capacity, 0x777065, seed);
  group.add(pool.points);
  return {
    group,
    pool,
    local(p, out) {
      group.updateWorldMatrix(true, false);
      return group.worldToLocal(out.set(p.x, p.y, p.z));
    },
  };
}
