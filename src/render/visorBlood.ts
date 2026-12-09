import { Vector3, Vector4, type Camera } from 'three';

export const VISOR_CLEAR_RADIUS = 0.22;
export const VISOR_SLOTS = 4;
const REACH = 2.2;

/** Each slot carries its centre in screen heights from the sight, age, and coverage. */
export class VisorBlood {
  readonly slots = Array.from({ length: VISOR_SLOTS }, () => new Vector4(0, 0, 0, 0));
  private next = 0;
  private readonly local = new Vector3();

  splash(camera: Camera, point: Vector3, intensity: number, aspect: number, sever: boolean): number {
    if (!sever && intensity < 0.65) return 0;
    const p = camera.worldToLocal(this.local.copy(point));
    const distance = p.length();
    if (!distance || distance >= REACH || -p.z / distance <= 0.15) return 0;
    const strength = Math.min(1, (1 - distance / REACH) * intensity);
    const side = Math.abs(p.x) > 0.04 ? Math.sign(p.x) : (this.next % 2 ? -1 : 1);
    const vertical = Math.abs(p.y) > 0.04 ? Math.sign(p.y) : (this.next < 2 ? 1 : -1);
    this.slots[this.next]!.set(side * aspect * (0.22 + Math.random() * 0.16), vertical * (0.30 + Math.random() * 0.09), 0, strength);
    this.next = (this.next + 1) % VISOR_SLOTS;
    return strength;
  }

  update(dt: number): void {
    for (const slot of this.slots) {
      if (!slot.w) continue;
      slot.z += Math.max(0, dt);
      if (slot.z >= 4.5) slot.w = 0;
    }
  }

  clear(): void {
    for (const slot of this.slots) slot.w = 0;
    this.next = 0;
  }
}
