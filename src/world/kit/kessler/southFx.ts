import * as THREE from 'three';

/** A round sprite, white at the centre and clear at the edge. */
export function softDot(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const fade = ctx.createRadialGradient(half, half, 0, half, half, half);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.35, 'rgba(255,255,255,.55)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export interface Puff {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Seconds. */
  life: number;
  size: number;
  /** Metres of growth a second. */
  grow: number;
  /** Upward acceleration: negative falls. */
  lift: number;
  /** Velocity lost a second, as a rate. */
  drag: number;
  /** Peak colour; additive, so darker is fainter. */
  r: number; g: number; b: number;
  /** Lowest height: the floor, or a water surface. */
  floor: number;
  /** Dies on reaching the floor and reports it (drips, sparks); otherwise rolls along it. */
  splash: boolean;
}
type Live = Puff & { age: number };

/**
 * Dust, vapour, drips and sparks for the Kessler set pieces: one additive instanced quad per
 * puff, turned to face the eye. A single draw call for the whole room.
 */
export class Puffs {
  readonly mesh: THREE.InstancedMesh;
  /** A splashing puff reached its floor at (x, z). */
  onLand: ((x: number, z: number, size: number) => void) | null = null;
  private readonly live: Live[] = [];
  private readonly max: number;
  private readonly dummy = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly map: THREE.CanvasTexture;

  constructor(max = 160) {
    this.max = max;
    this.map = softDot();
    const material = new THREE.MeshBasicMaterial({
      map: this.map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, max);
    this.mesh.name = 'south-puffs';
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, this.tint.setRGB(0, 0, 0));
  }

  emit(p: Partial<Puff> & { x: number; y: number; z: number }): void {
    if (this.live.length >= this.max) this.live.shift();
    this.live.push({
      vx: 0, vy: 0, vz: 0, life: 2, size: 0.3, grow: 0, lift: 0, drag: 0,
      r: 0.3, g: 0.3, b: 0.3, floor: 0.02, splash: false, ...p, age: 0,
    });
  }

  clear(): void {
    this.live.length = 0;
    this.mesh.count = 0;
  }

  update(dt: number, eye: THREE.Vector3): void {
    let n = 0;
    for (let i = 0; i < this.live.length; i++) {
      const p = this.live[i]!;
      p.age += dt;
      if (p.age >= p.life) continue;
      const keep = Math.exp(-p.drag * dt);
      p.vx *= keep;
      p.vz *= keep;
      p.vy = p.vy * keep + p.lift * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floor) {
        if (p.splash) {
          this.onLand?.(p.x, p.z, p.size);
          p.age = p.life;
          continue;
        }
        p.y = p.floor;
        p.vy = 0;
      }
      this.live[n++] = p;
    }
    this.live.length = n;
    for (let i = 0; i < n; i++) {
      const p = this.live[i]!;
      const k = p.age / p.life;
      const fade = Math.min(1, p.age / 0.12) * (1 - k) ** 1.4;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.lookAt(eye);
      this.dummy.scale.setScalar(p.size + p.grow * p.age);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tint.setRGB(p.r * fade, p.g * fade, p.b * fade));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.map.dispose();
    this.mesh.dispose();
  }
}

/**
 * A painted display laid over a prop's own screen. It repaints only when its key changes, and
 * draws a hair in front of the surface beneath it without fighting it for depth.
 */
export class CanvasScreen {
  readonly material: THREE.MeshBasicMaterial;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private key = '';

  constructor(width: number, height: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    });
  }

  paint(key: string, draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void): void {
    if (key === this.key) return;
    this.key = key;
    this.ctx.save();
    draw(this.ctx, this.canvas.width, this.canvas.height);
    this.ctx.restore();
    this.texture.needsUpdate = true;
  }

  /** Paint again on the next call, whatever its key. */
  stale(): void {
    this.key = '';
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
  }
}
