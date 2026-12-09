/**
 * Wound slots on a body (squad-hit-reactions D8): claw streaks and bite marks the body shader draws from the hit-mark
 * atlas, placed in bind-pose body space so they ride the skin through any pose. Six per body; a seventh replaces the
 * oldest. Ages advance on game time only (no update while paused), so a paused game holds them.
 *
 * This module keeps the slots and writes them into the body's uniforms; `bodyMaterial.ts` draws them.
 */
import * as THREE from 'three';
import { MARK_ATLAS, MARK_CELLS } from '../render/hitMarks.ts';

export const WOUND_SLOTS = 6;
/** Seconds a wound takes to dry from wet red to brown (the shader reads the age). */
export const WOUND_DRY = 20;
/** Seconds after which a wound starts to fade, and by which it is gone. */
export const WOUND_FADE = [60, 90] as const;
/** Seconds the streaks take to draw on along the swing (the atlas's A channel). */
export const WOUND_DRAW_ON = 0.12;

/** Directional secondary blood-drench slots per body (visceral-gore-overhaul D6): GPU-only, zero texture allocations. */
export const DRENCH_SLOTS = 2;
export const DRENCH_DRY = 25;
export const DRENCH_FADE = [75, 100] as const;

export type WoundKind = 'claw' | 'bite';

/**
 * Angle of each swipe cell's rake in the atlas, in cell pixels (x right, y down), as `scripts/hit-marks-build.ts` draws
 * them (`swipe()` shapes). The wound turns the cell so the rake runs along the swing.
 */
export const SWIPE_ANGLES = [0.78, 0.62, 0.98, 0.74] as const;

/** The uniforms the wound slots write (a slice of `BodyUniforms`). */
export interface WoundUniforms {
  /** Per slot: bind-pose centre xyz; w the half side of the atlas cell on the body (m). */
  uWound: THREE.IUniform<THREE.Vector4[]>;
  /** Per slot: bind-pose cell u axis xyz; w the atlas cell index (row × cols + col), plus 8 if mirrored. */
  uWoundAxis: THREE.IUniform<THREE.Vector4[]>;
  /** Per slot: bind-pose outward normal xyz; w strength 0..1 (0 = empty, skipped by the shader). */
  uWoundNormal: THREE.IUniform<THREE.Vector4[]>;
  /** Per slot: seconds since the wound was made. */
  uWoundAge: THREE.IUniform<Float32Array>;
  /** 1 in reduced gore: dark scuffs and tears, no red. */
  uWoundDark: THREE.IUniform<number>;
  /** Per drench slot: bind-pose outward splash direction xyz; w current strength 0..1 (0 = empty). */
  uDrenchDir: THREE.IUniform<THREE.Vector4[]>;
  /** Per drench slot: x = bind-pose height centre (m), y = vertical spread (m), z = pattern seed offset, w = 0. */
  uDrenchBand: THREE.IUniform<THREE.Vector4[]>;
  /** Per drench slot: seconds since the drench landed. */
  uDrenchAge: THREE.IUniform<Float32Array>;
}

/** Empty slots (w 0 everywhere: a Vector4 starts with w 1, which would read as a live slot). */
export function createWoundUniforms(): WoundUniforms {
  return {
    uWound: { value: Array.from({ length: WOUND_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uWoundAxis: { value: Array.from({ length: WOUND_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uWoundNormal: { value: Array.from({ length: WOUND_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uWoundAge: { value: new Float32Array(WOUND_SLOTS) },
    uWoundDark: { value: 0 },
    uDrenchDir: { value: Array.from({ length: DRENCH_SLOTS }, () => new THREE.Vector4(0, 1, 0, 0)) },
    uDrenchBand: { value: Array.from({ length: DRENCH_SLOTS }, () => new THREE.Vector4(1.2, 0.6, 0, 0)) },
    uDrenchAge: { value: new Float32Array(DRENCH_SLOTS) },
  };
}

/**
 * The matrix taking world space to a skinned mesh's bind-pose geometry space through one bone: the inverse of
 * `boneWorld × boneInverse × bindMatrix`, which is what skinning applies to a vertex weighted wholly to that bone.
 * Pass the mesh's own `bindMatrix` (in attached mode `bindMatrixInverse` is rewritten every frame; this does not use it).
 */
export function worldToBindMatrix(boneWorld: THREE.Matrix4, boneInverse: THREE.Matrix4, bindMatrix: THREE.Matrix4 | null, out = new THREE.Matrix4()): THREE.Matrix4 {
  out.multiplyMatrices(boneWorld, boneInverse);
  if (bindMatrix) out.multiply(bindMatrix);
  return out.invert();
}

/**
 * Move a bind-space centre along its normal onto the body's outermost surface there (skin or cloth), so the shader's
 * depth mask finds it: a hit point from the hit capsules can sit several centimetres inside or outside a bulky model.
 * Looks at vertices within `lateral` of the normal line, within `reach` along it, facing the same way. Returns false
 * (and leaves `centre`) if none qualifies.
 */
export function snapToSurface(
  centre: THREE.Vector3,
  normal: THREE.Vector3,
  meshes: ReadonlyArray<{ position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; normal?: THREE.BufferAttribute | THREE.InterleavedBufferAttribute }>,
  lateral: number,
  reach = 0.15,
): boolean {
  const n = normal.clone().normalize();
  let best = -Infinity;
  const lat2 = lateral * lateral;
  for (const { position: pos, normal: nrm } of meshes) {
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i) - centre.x;
      const dy = pos.getY(i) - centre.y;
      const dz = pos.getZ(i) - centre.z;
      const t = dx * n.x + dy * n.y + dz * n.z;
      if (t <= best || t > reach || t < -reach) continue;
      if (dx * dx + dy * dy + dz * dz - t * t > lat2) continue;
      if (nrm && nrm.getX(i) * n.x + nrm.getY(i) * n.y + nrm.getZ(i) * n.z < 0.3) continue;
      best = t;
    }
  }
  if (best === -Infinity) return false;
  centre.addScaledVector(n, best);
  return true;
}

/** How strongly a wound of this age shows, before its own strength: 1, then out over WOUND_FADE. */
export function woundFade(age: number): number {
  const [a, b] = WOUND_FADE;
  const t = Math.min(1, Math.max(0, (age - a) / (b - a)));
  return 1 - t * t * (3 - 2 * t);
}

/** How wet a wound of this age is (1 fresh, 0 dried); the shader runs the same curve. */
export function woundWetness(age: number): number {
  const t = Math.min(1, Math.max(0, age / WOUND_DRY));
  return 1 - t * t * (3 - 2 * t);
}

export interface WoundPlacement {
  kind: WoundKind;
  /** Bind-pose centre (on the surface). */
  centre: THREE.Vector3;
  /** Bind-pose swing direction: the streaks run along it, drawn in its sense. Need not be unit or tangent. */
  swing: THREE.Vector3;
  /** Bind-pose outward normal at the centre. Need not be unit. */
  normal: THREE.Vector3;
  /** Half the side of the atlas cell on the body (m); the art reaches 0.8 of it. */
  radius: number;
  /** 0..1 (default 1). */
  strength?: number;
}

const cellIndex = ([col, row]: readonly [number, number]): number => row * MARK_ATLAS.cols + col;

export class BodyWounds {
  private readonly base = new Float32Array(WOUND_SLOTS);
  private readonly born = new Float64Array(WOUND_SLOTS);
  private seq = 0;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpN = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();

  readonly uniforms: WoundUniforms;

  constructor(uniforms: WoundUniforms) {
    this.uniforms = uniforms;
  }

  /** Live wounds (strength above 0). */
  get count(): number {
    let n = 0;
    for (let i = 0; i < WOUND_SLOTS; i++) if (this.uniforms.uWoundNormal.value[i]!.w > 0) n++;
    return n;
  }

  /** Make a wound; returns its slot. An empty slot first, else the oldest is replaced. */
  add(p: WoundPlacement): number {
    const u = this.uniforms;
    let slot = -1;
    for (let i = 0; i < WOUND_SLOTS && slot < 0; i++) if (u.uWoundNormal.value[i]!.w <= 0) slot = i;
    if (slot < 0) {
      slot = 0;
      for (let i = 1; i < WOUND_SLOTS; i++) if (this.born[i]! < this.born[slot]!) slot = i;
    }
    const seq = ++this.seq;
    // Variant and mirror cycle with the wound count (no rng draws: seeded streams elsewhere stay as they were).
    const cells = p.kind === 'claw' ? MARK_CELLS.swipe : MARK_CELLS.bite;
    const variant = (seq * 3 + 1) % cells.length;
    const mirrored = seq % 2 === 0;
    const angle = p.kind === 'claw' ? SWIPE_ANGLES[variant]! : 0;

    const n = this.tmpN.copy(p.normal);
    if (n.lengthSq() < 1e-12) n.set(0, 0, -1);
    n.normalize();
    // The swing, laid flat on the skin; any tangent if it runs along the normal.
    const a = this.tmpA.copy(p.swing).addScaledVector(n, -p.swing.dot(n));
    if (a.lengthSq() < 1e-8) a.set(0, 1, 0).addScaledVector(n, -n.y);
    if (a.lengthSq() < 1e-8) a.set(1, 0, 0).addScaledVector(n, -n.x);
    a.normalize();
    // The cell's u axis, turned so its rake (pixel angle `angle`, v up in the texture) runs along the swing. The shader
    // takes v = n × u, so a rake at local angle φ is R_φ(u); unmirrored φ = -angle, mirrored (u flipped) φ = π + angle.
    const b = this.tmpB.crossVectors(n, a);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const axis = mirrored ? a.clone().multiplyScalar(-c).addScaledVector(b, s) : a.clone().multiplyScalar(c).addScaledVector(b, s);

    const strength = Math.min(1, Math.max(0, p.strength ?? 1));
    this.base[slot] = strength;
    this.born[slot] = seq;
    u.uWound.value[slot]!.set(p.centre.x, p.centre.y, p.centre.z, p.radius);
    u.uWoundAxis.value[slot]!.set(axis.x, axis.y, axis.z, cellIndex(cells[variant]!) + (mirrored ? 8 : 0));
    u.uWoundNormal.value[slot]!.set(n.x, n.y, n.z, strength);
    u.uWoundAge.value[slot] = 0;
    return slot;
  }

  /** Age every wound by `dt` seconds of game time; a wound past WOUND_FADE's end is gone. No time, no change. */
  update(dt: number): void {
    if (!(dt > 0)) return;
    const u = this.uniforms;
    for (let i = 0; i < WOUND_SLOTS; i++) {
      const nw = u.uWoundNormal.value[i]!;
      if (nw.w <= 0) continue;
      const age = u.uWoundAge.value[i]! + dt;
      u.uWoundAge.value[i] = age;
      nw.w = this.base[i]! * woundFade(age);
      if (nw.w <= 0) this.base[i] = 0;
    }
  }

  clear(): void {
    const u = this.uniforms;
    for (let i = 0; i < WOUND_SLOTS; i++) {
      u.uWoundNormal.value[i]!.w = 0;
      u.uWoundAge.value[i] = 0;
      this.base[i] = 0;
    }
  }

  setDark(dark: boolean): void {
    this.uniforms.uWoundDark.value = dark ? 1 : 0;
  }
}

export function drenchFade(age: number): number {
  const [a, b] = DRENCH_FADE;
  const t = Math.min(1, Math.max(0, (age - a) / (b - a)));
  return 1 - t * t * (3 - 2 * t);
}

export function drenchWetness(age: number): number {
  const t = Math.min(1, Math.max(0, age / DRENCH_DRY));
  return 1 - t * t * (3 - 2 * t);
}

export interface DrenchPlacement {
  /** Bind-pose outward direction toward the blood source. */
  dir: THREE.Vector3;
  /** Bind-pose vertical centre (m) and vertical spread (m). */
  height: number;
  spread: number;
  /** Splash strength 0..1. */
  strength: number;
}

/**
 * Manages the `DRENCH_SLOTS` per-body blood drench uniforms (visceral-gore-overhaul D6): recycles oldest slot first,
 * ages on game time only, and allocates zero textures.
 */
export class BodyDrench {
  private readonly base = new Float32Array(DRENCH_SLOTS);
  private readonly born = new Float64Array(DRENCH_SLOTS);
  private seq = 0;
  private readonly tmp = new THREE.Vector3();
  readonly uniforms: WoundUniforms;

  constructor(uniforms: WoundUniforms) {
    this.uniforms = uniforms;
  }

  get count(): number {
    let n = 0;
    for (let i = 0; i < DRENCH_SLOTS; i++) if (this.uniforms.uDrenchDir.value[i]!.w > 0) n++;
    return n;
  }

  maxStrength(): number {
    let best = 0;
    for (let i = 0; i < DRENCH_SLOTS; i++) best = Math.max(best, this.uniforms.uDrenchDir.value[i]!.w);
    return best;
  }

  maxWetness(): number {
    let best = 0;
    for (let i = 0; i < DRENCH_SLOTS; i++) {
      if (this.uniforms.uDrenchDir.value[i]!.w <= 0) continue;
      best = Math.max(best, drenchWetness(this.uniforms.uDrenchAge.value[i]!));
    }
    return best;
  }

  add(p: DrenchPlacement): number {
    const u = this.uniforms;
    let slot = -1;
    for (let i = 0; i < DRENCH_SLOTS && slot < 0; i++) if (u.uDrenchDir.value[i]!.w <= 0) slot = i;
    if (slot < 0) {
      slot = 0;
      for (let i = 1; i < DRENCH_SLOTS; i++) if (this.born[i]! < this.born[slot]!) slot = i;
    }
    const seq = ++this.seq;
    const d = this.tmp.copy(p.dir);
    if (d.lengthSq() < 1e-10) d.set(0, 1, 0);
    else d.normalize();
    const strength = Math.min(1, Math.max(0.05, p.strength));
    this.base[slot] = strength;
    this.born[slot] = seq;
    u.uDrenchDir.value[slot]!.set(d.x, d.y, d.z, strength);
    u.uDrenchBand.value[slot]!.set(p.height, Math.max(0.2, p.spread), (seq * 3.71) % 31.4, 0);
    u.uDrenchAge.value[slot] = 0;
    return slot;
  }

  update(dt: number): void {
    if (!(dt > 0)) return;
    const u = this.uniforms;
    for (let i = 0; i < DRENCH_SLOTS; i++) {
      const dirW = u.uDrenchDir.value[i]!;
      if (dirW.w <= 0) continue;
      const age = u.uDrenchAge.value[i]! + dt;
      u.uDrenchAge.value[i] = age;
      dirW.w = this.base[i]! * drenchFade(age);
      if (dirW.w <= 0) this.base[i] = 0;
    }
  }

  clear(): void {
    const u = this.uniforms;
    for (let i = 0; i < DRENCH_SLOTS; i++) {
      u.uDrenchDir.value[i]!.w = 0;
      u.uDrenchAge.value[i] = 0;
      this.base[i] = 0;
    }
  }
}
