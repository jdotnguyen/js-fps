/**
 * The blade creature shrieks for as long as it is alive: every few seconds, from wherever it stands, in every scene it
 * is shown in (the Lab B drop, the R06 hunt, Priya's death in R08, the R09/R10 flood, the R11 fight). A shriek the
 * R06 hunt already cued (`heard`, src/ai/huntShrieks.ts) counts, so the two never stack, and a scripted scream
 * performance plays its own sound, so none comes on top of it. A dead or hidden body is silent.
 *
 * Pure logic; the caller supplies the bodies each frame and the `play` function, which keeps this testable without
 * Web Audio.
 */

/** Seconds between one creature's shrieks (min, max). */
export const BLADE_SHRIEK_GAP: readonly [number, number] = [2.6, 4.2];
/** Seconds after it is first shown before a creature's first shriek (min, max). */
export const BLADE_FIRST_SHRIEK: readonly [number, number] = [0.2, 0.9];
/**
 * Playback gain of every blade shriek, the constant ones and the R06 hunt's. Loud on purpose (user, 2026-12-03): the
 * distance falloff (reference 1.2 m) leaves about a fifth of it at 5 m, and the master limiter catches the peaks up close.
 */
export const BLADE_SHRIEK_GAIN = 4.5;
/**
 * Distance (m) a shriek carries at full gain before it falls off (the engine's `refDistance`, 1.2 for other sounds).
 * Louder again (user, 2026-12-03): past the limiter, more gain only squashes, so the shriek carries further instead. At
 * 12 m it still plays at about half its gain.
 */
export const BLADE_SHRIEK_CARRY = 6;
/** Furthest a creature can be from the listener and still shriek (m): one staged in a later room stays quiet. */
export const BLADE_SHRIEK_RANGE = 32;

/** What the voice needs to know about a creature body; a `Humanoid` with a blade rig fits as is. */
export interface BladeVoiceBody {
  readonly alive: boolean;
  /** True while a scripted creature performance (the scream) is playing. */
  readonly performancePlaying: boolean;
  readonly group: {
    readonly visible: boolean;
    readonly parent: BladeVoiceBody['group'] | null;
    /** World transform; its translation is where the creature stands. */
    readonly matrixWorld: { readonly elements: ArrayLike<number> };
    readonly type?: string;
  };
}

export interface BladeShriek {
  x: number;
  y: number;
  z: number;
  rate: number;
}

export interface BladeVoiceOptions {
  play: (s: BladeShriek) => void;
  rng?: () => number;
}

/** True when the body is in a scene and neither it nor anything above it is hidden. */
export function bladeShown(group: BladeVoiceBody['group']): boolean {
  let o: BladeVoiceBody['group'] | null = group;
  while (o) {
    if (!o.visible) return false;
    if (!o.parent) return o.type === 'Scene';
    o = o.parent;
  }
  return false;
}

export class BladeVoice {
  private readonly playFn: (s: BladeShriek) => void;
  private readonly rng: () => number;
  /** Seconds until each creature's next shriek; a creature absent from here has not been heard since it was shown. */
  private readonly next = new Map<BladeVoiceBody, number>();

  constructor(opts: BladeVoiceOptions) {
    this.playFn = opts.play;
    this.rng = opts.rng ?? Math.random;
  }

  private between(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng();
  }

  /** A shriek from `body` just played elsewhere (the R06 hunt's burst or coil): the next one waits a full gap. */
  heard(body: BladeVoiceBody): void {
    this.next.set(body, this.between(BLADE_SHRIEK_GAP));
  }

  update(dt: number, bodies: Iterable<BladeVoiceBody>, listener: { x: number; y: number; z: number }): void {
    const seen = new Set<BladeVoiceBody>();
    for (const b of bodies) {
      if (!b.alive || !bladeShown(b.group)) continue;
      seen.add(b);
      let left = this.next.get(b) ?? this.between(BLADE_FIRST_SHRIEK);
      // Its scream is playing its own sound: the next shriek waits until a gap after it.
      if (b.performancePlaying) {
        this.next.set(b, Math.max(left, this.between(BLADE_SHRIEK_GAP)));
        continue;
      }
      left -= dt;
      if (left <= 0) {
        const m = b.group.matrixWorld.elements;
        const x = m[12]!;
        const y = m[13]!;
        const z = m[14]!;
        const far = Math.hypot(x - listener.x, y - listener.y, z - listener.z) > BLADE_SHRIEK_RANGE;
        if (!far) this.playFn({ x, y: y + 1.6, z, rate: 0.92 + this.rng() * 0.14 });
        left = this.between(BLADE_SHRIEK_GAP);
      }
      this.next.set(b, left);
    }
    // Gone, dead or hidden: shown again later, it starts over with a quick first shriek.
    for (const b of this.next.keys()) if (!seen.has(b)) this.next.delete(b);
  }

  reset(): void {
    this.next.clear();
  }
}
