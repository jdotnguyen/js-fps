/**
 * The blade creature's footfalls (ep01-playthrough-audit D25): one step per stride of ground it covers, in every scene
 * it is shown in, scripted walks and kills included. Pure logic; the caller supplies the bodies and `play`.
 */
import { bladeShown, type BladeVoiceBody } from './bladeVoice.ts';

/** Metres walked per footfall. */
export const BLADE_STRIDE = 0.8;
/** Faster than this (m/s) the step is a running one. */
export const BLADE_RUN_SPEED = 2.5;
/** A move this long (m) in one frame is a placement, not walking. */
export const BLADE_STEP_TELEPORT = 1;
/** Furthest a footfall is played from the listener (m). */
export const BLADE_STEP_RANGE = 28;

export interface BladeStep {
  x: number;
  y: number;
  z: number;
  running: boolean;
}

export class BladeSteps {
  private readonly last = new Map<BladeVoiceBody, { x: number; z: number; walked: number }>();
  private readonly play: (s: BladeStep) => void;

  constructor(play: (s: BladeStep) => void) {
    this.play = play;
  }

  update(dt: number, bodies: Iterable<BladeVoiceBody>, listener: { x: number; y: number; z: number }): void {
    if (dt <= 0) return;
    const seen = new Set<BladeVoiceBody>();
    for (const b of bodies) {
      if (!b.alive || !bladeShown(b.group)) continue;
      seen.add(b);
      const m = b.group.matrixWorld.elements;
      const x = m[12]!;
      const y = m[13]!;
      const z = m[14]!;
      const p = this.last.get(b);
      if (!p) {
        this.last.set(b, { x, z, walked: BLADE_STRIDE / 2 });
        continue;
      }
      const d = Math.hypot(x - p.x, z - p.z);
      p.x = x;
      p.z = z;
      if (d > BLADE_STEP_TELEPORT) continue;
      p.walked += d;
      if (p.walked < BLADE_STRIDE) continue;
      p.walked %= BLADE_STRIDE;
      if (Math.hypot(x - listener.x, y - listener.y, z - listener.z) <= BLADE_STEP_RANGE) this.play({ x, y, z, running: d / dt > BLADE_RUN_SPEED });
    }
    for (const b of this.last.keys()) if (!seen.has(b)) this.last.delete(b);
  }
}
