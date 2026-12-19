import * as THREE from 'three';

/** Legs 0-2 run front to back on the right (+X), 3-5 on the left, as `buildDiver` names them. */
const SIDE = [1, 1, 1, -1, -1, -1] as const;
const ROW = [0, 1, 2, 0, 1, 2] as const;
/** Alternating tripods: right front, right rear and left middle step together. */
const TRIPOD = [0, 0.5, 0, 0.5, 0, 0.5] as const;
/** Share of a stride a foot spends on the ground, and the swing either side of upright (rad). */
const DUTY = 0.62;
const STRIDE = 0.21;
/** The neck sits where the hood meets the body. */
const NECK = new THREE.Vector3(0, 1.0, 0.72);
/** The toe in a leg's frame, before its side is applied. */
const TOE = new THREE.Vector3(0.7, -0.86, 0);
/** The vein material is the only one `buildDiver` lights at this strength. */
const VEIN_GLOW = 0.65;

const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

/**
 * Poses the Shepherd built by `buildDiver`: six legs, a hood on a neck pivot, blue veins that
 * pulse, and skin that reads wet out of the water. Each pose sets targets; `apply` eases to them.
 */
export class ShepherdRig {
  readonly root: THREE.Object3D;
  readonly neck = new THREE.Group();
  private readonly legs: (THREE.Object3D | null)[];
  private readonly aim = Array.from({ length: 6 }, () => ({ swing: 0, lift: 0 }));
  private readonly look = { yaw: 0, pitch: 0, roll: 0 };
  private readonly veins: THREE.MeshStandardMaterial[] = [];
  private readonly skins = new Map<THREE.MeshStandardMaterial, number>();
  private readonly planted = [true, true, true, true, true, true];
  private gait = 0;
  private kick = 0;

  constructor(root: THREE.Object3D) {
    this.root = root;
    const hood = root.getObjectByName('hood');
    this.neck.name = 'neck';
    this.neck.position.copy(NECK);
    root.add(this.neck);
    if (hood) {
      this.neck.add(hood);
      hood.position.copy(NECK).negate();
    }
    this.legs = SIDE.map((_, i) => root.getObjectByName('leg' + i) ?? null);
    root.traverse(child => {
      if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshStandardMaterial)) return;
      const m = child.material;
      if (m.emissiveIntensity === VEIN_GLOW) {
        if (!this.veins.includes(m)) this.veins.push(m);
      } else if (!this.skins.has(m)) this.skins.set(m, m.roughness);
    });
  }

  private set(i: number, swing: number, lift: number): void {
    this.aim[i]!.swing = swing;
    this.aim[i]!.lift = lift;
  }

  /** Weightless: the legs trail and paddle in a wave from front to back. */
  swim(t: number, effort: number): void {
    for (let i = 0; i < 6; i++) {
      const phase = t * 2.1 - ROW[i]! * 0.95 + (SIDE[i]! < 0 ? 0.3 : 0);
      this.set(i, 0.62 + 0.3 * effort * Math.sin(phase), 0.18 + 0.12 * Math.cos(phase));
    }
  }

  /** Tripod gait over the metres walked this step. Returns the legs that came down. */
  walk(metres: number, fold: number): number[] {
    this.gait += metres * 1.9;
    const down: number[] = [];
    for (let i = 0; i < 6; i++) {
      const p = (((this.gait + TRIPOD[i]!) % 1) + 1) % 1;
      const stance = p < DUTY;
      let swing: number;
      let lift = fold;
      if (stance) swing = -STRIDE + (2 * STRIDE * p) / DUTY;
      else {
        const s = (p - DUTY) / (1 - DUTY);
        swing = STRIDE - 2 * STRIDE * s * s * (3 - 2 * s);
        lift += 0.36 * Math.sin(Math.PI * s);
      }
      this.set(i, swing + (ROW[i]! - 1) * 0.07, lift);
      if (stance && !this.planted[i] && metres > 0) down.push(i);
      this.planted[i] = stance;
    }
    return down;
  }

  /** Planted on all six, weight shifting. */
  stand(t: number, fold: number): void {
    for (let i = 0; i < 6; i++) {
      this.set(i, (ROW[i]! - 1) * 0.12 + 0.025 * Math.sin(t * 0.7 + i), fold + 0.02 * Math.sin(t * 0.9 + i * 1.3));
      this.planted[i] = true;
    }
  }

  /** Head down from an opening: the rear legs grip above, the front pair reach. */
  hang(t: number, reach: number): void {
    for (let i = 0; i < 6; i++) {
      const row = ROW[i]!;
      const wave = Math.sin(t * 1.6 + i * 1.1);
      if (row === 2) this.set(i, 1.3 + 0.03 * wave, 0.28);
      else if (row === 1) this.set(i, 0.45 + 0.08 * wave, 0.5);
      else this.set(i, -0.55 - 0.3 * reach + 0.1 * wave, 0.2 + 0.18 * reach + 0.08 * wave);
    }
  }

  /** Shot: the legs give and splay as the body goes down. */
  collapse(k: number): void {
    for (let i = 0; i < 6; i++) this.set(i, (ROW[i]! - 1) * 0.5 * k, 0.08 * (1 - k) + 0.8 * k);
  }

  /** Where the neck should turn, in the animal's own frame (rad). */
  attend(yaw: number, pitch: number, roll = 0): void {
    this.look.yaw = clamp(yaw, -0.8, 0.8);
    this.look.pitch = clamp(pitch, -0.45, 0.65);
    this.look.roll = clamp(roll, -0.35, 0.35);
  }

  /** Turn the neck toward a world point, weighted. */
  attendTo(point: THREE.Vector3, weight: number, roll = 0): void {
    const p = this.root.worldToLocal(point.clone()).sub(NECK);
    const yaw = Math.atan2(p.x, Math.max(0.2, p.z));
    const pitch = Math.atan2(-p.y, Math.hypot(p.x, p.z));
    this.attend(yaw * weight, pitch * weight, roll);
  }

  /** A sharp nod of the hood: its click. */
  click(strength = 1): void {
    this.kick = 0.16 * strength;
  }

  /** Ease the legs and neck toward their targets. A rate of Infinity snaps. */
  apply(dt: number, rate = 10): void {
    const k = rate === Infinity ? 1 : 1 - Math.exp(-rate * dt);
    this.legs.forEach((leg, i) => {
      if (!leg) return;
      const aim = this.aim[i]!;
      leg.rotation.x += (aim.swing - leg.rotation.x) * k;
      leg.rotation.z += (SIDE[i]! * aim.lift - leg.rotation.z) * k;
    });
    this.kick = damp(this.kick, 0, 14, dt);
    this.neck.rotation.y += (this.look.yaw - this.neck.rotation.y) * Math.min(1, k * 0.5);
    this.neck.rotation.x += (this.look.pitch + this.kick - this.neck.rotation.x) * Math.min(1, k * (this.kick > 0.01 ? 2 : 0.5));
    this.neck.rotation.z += (this.look.roll - this.neck.rotation.z) * Math.min(1, k * 0.4);
  }

  /** Blue veins breathe; `level` 1 is their built glow. */
  pulse(t: number, level: number): void {
    const glow = VEIN_GLOW * level * (0.78 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.7)));
    for (const m of this.veins) m.emissiveIntensity = glow;
  }

  /** 0 in water, 1 streaming wet in air. */
  wet(w: number): void {
    for (const [m, rough] of this.skins) m.roughness = rough + (0.32 - rough) * w;
  }

  /** A toe's world position. */
  toe(i: number, out: THREE.Vector3): THREE.Vector3 {
    const leg = this.legs[i];
    out.set(TOE.x * SIDE[i]!, TOE.y, TOE.z);
    return leg ? leg.localToWorld(out) : this.root.localToWorld(out);
  }

  /** Back to the built pose, its veins and skin as they were. */
  rest(): void {
    for (const a of this.aim) a.swing = a.lift = 0;
    this.look.yaw = this.look.pitch = this.look.roll = 0;
    this.kick = 0;
    this.apply(0, Infinity);
    this.neck.rotation.set(0, 0, 0);
    this.pulse(0, 1);
    this.wet(0);
  }
}
