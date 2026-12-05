import { Rng } from '../../core/rng.ts';
import { CRACK_VARIANTS } from '../../render/glassCrack.ts';

// Layout of the `glass_cracks` overlay (spec level-kit "Cracked glass stays on its pane", openspec ep02-playtest-fixes D3):
// a few impact marks, each the gore system's crack decal, every one lying wholly inside the pane rectangle.

export type CrackState = 'cracked' | 'shattered';

export interface CrackMark {
  /** Centre on the pane (m from the pane's centre; +y up). */
  x: number;
  y: number;
  /** Side of the square decal (m). */
  size: number;
  /** Roll about the pane's normal (rad). */
  roll: number;
  /** Which of the shared crack textures. */
  variant: number;
}

/**
 * The marks for a pane `width` x `height` m: 3-6 for a crack, 8-12 larger ones for shattered glass. A mark is kept away
 * from the pane's edge by its whole corner radius, so however it is rolled it stays on the glass and never reaches the
 * frame, sill, header or wall around it.
 */
export function crackLayout(seed: number, state: CrackState, width: number, height: number): CrackMark[] {
  const rng = new Rng(`glass-cracks-${seed}-${state}`);
  const count = state === 'cracked' ? rng.int(3, 6) : rng.int(8, 12);
  const [lo, hi] = state === 'cracked' ? [0.5, 0.9] : [0.7, 1.2];
  // The decal's corners lie size / sqrt(2) from its centre at worst.
  const fit = Math.min(width, height) / Math.SQRT2;
  const marks: CrackMark[] = [];
  for (let i = 0; i < count; i++) {
    const size = Math.min(rng.range(lo, hi), fit);
    const r = size / Math.SQRT2;
    marks.push({
      x: rng.range(-(width / 2 - r), width / 2 - r),
      y: rng.range(-(height / 2 - r), height / 2 - r),
      size,
      roll: rng.range(0, Math.PI * 2),
      variant: Math.floor(rng.range(0, CRACK_VARIANTS)),
    });
  }
  return marks;
}

/** The four corners of a mark's decal on the pane, rolled about its centre (pane-local x, y). */
export function markCorners(m: CrackMark): Array<[number, number]> {
  const c = Math.cos(m.roll);
  const s = Math.sin(m.roll);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
    const lx = (a * m.size) / 2;
    const ly = (b * m.size) / 2;
    return [m.x + lx * c - ly * s, m.y + lx * s + ly * c] as [number, number];
  });
}
