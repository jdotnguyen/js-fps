import { Rng } from '../core/rng.ts';
import type { LightData } from '../data/types/level.ts';

/** Keep advancing the existing level stream for legacy rooms. */
export function detailStream(rng: Rng, legacy: string, identity?: string): Rng {
  const child = rng.fork(legacy);
  return identity ? new Rng(identity) : child;
}

export class FixtureSources {
  private readonly slots = new Map<string, number[]>();

  add(key: string, start: number, end: number): void {
    if (end === start) return;
    if (this.slots.has(key)) throw new Error('Duplicate fixture source ' + key);
    this.slots.set(key, Array.from({ length: end - start }, (_, i) => start + i));
  }

  resolve(mount: NonNullable<LightData['mount']>, slots: readonly { kind: string }[], claimed: Set<number>): number {
    const index = this.slots.get(mount.source)?.[mount.emitter];
    if (index === undefined || slots[index]?.kind !== mount.kind || claimed.has(index)) {
      throw new Error('Missing, mismatched or already claimed fixture ' + mount.source + '#' + mount.emitter + ' (' + mount.kind + ')');
    }
    return index;
  }
}
