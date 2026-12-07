import { Rng } from '../../core/rng.ts';
import { CRACK_VARIANTS } from '../../render/glassCrack.ts';

// Layout of the `glass_cracks` overlay (spec level-kit "Cracked glass stays on its pane",
// openspec ep02-playtest-fixes D3, ep03-skybridge-and-relay D2):
// pane-wide laminated stress fractures (impact hubs + jagged branches propagating toward the frame mullions +
// connecting craze webs), every vertex and mark lying wholly inside the pane rectangle.

export type CrackState = 'intact' | 'hairline' | 'cracked' | 'critical' | 'shattered' | 'breached';
export type VisibleCrackState = 'hairline' | 'cracked' | 'critical' | 'shattered';

export const VISIBLE_CRACK_STATES: readonly VisibleCrackState[] = ['hairline', 'cracked', 'critical', 'shattered'];

/** Margin (m) kept inside the pane's frame so fractures never bleed onto mullions, sill, or header. */
export const PANE_CRACK_INSET = 0.02;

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

export interface FractureHub {
  /** Impact centre in pane-local metres (origin at pane centre, +y up). */
  readonly x: number;
  readonly y: number;
  /** Frosted crush core radius (m). */
  readonly radius: number;
}

export interface FractureStroke {
  /** Polyline vertices in pane-local metres (origin at pane centre, +y up). */
  readonly points: ReadonlyArray<readonly [number, number]>;
  /** Relative line weight (0.5 = fine craze, 1.0 = secondary, 1.8 = primary stress crack). */
  readonly weight: number;
  /** Alpha opacity (0..1). */
  readonly alpha: number;
}

export interface PaneFracturePlan {
  readonly width: number;
  readonly height: number;
  readonly hubs: readonly FractureHub[];
  readonly strokes: readonly FractureStroke[];
}

function clampToPane(x: number, y: number, halfW: number, halfH: number): readonly [number, number] {
  return [Math.max(-halfW, Math.min(halfW, x)), Math.max(-halfH, Math.min(halfH, y))];
}

/**
 * Pure pane-wide laminated fracture layout (impact hubs, pane-spanning stress fractures, bridging cracks, and
 * concentric craze arcs). Every hub disc and polyline vertex lies strictly within the pane rectangle inset by
 * `PANE_CRACK_INSET` on each edge.
 */
export function paneFractureLayout(seed: number, state: CrackState, width: number, height: number): PaneFracturePlan {
  if (state === 'intact' || state === 'breached') {
    return { width, height, hubs: [], strokes: [] };
  }
  const rng = new Rng(`glass-pane-fracture-${seed}-${state}`);
  const inset = Math.min(PANE_CRACK_INSET, width * 0.08, height * 0.08);
  const halfW = Math.max(0.01, width / 2 - inset);
  const halfH = Math.max(0.01, height / 2 - inset);
  const minDim = Math.min(width, height);

  const cfg =
    state === 'hairline'
      ? { hubs: 1, rays: [7, 10] as const, rings: 1, branchChance: 0.14, reach: 0.58, weightScale: 0.72, alphaScale: 0.78 }
      : state === 'cracked'
        ? { hubs: 2, rays: [12, 16] as const, rings: 3, branchChance: 0.24, reach: 0.86, weightScale: 1.0, alphaScale: 0.9 }
        : state === 'critical'
          ? { hubs: 3, rays: [15, 20] as const, rings: 4, branchChance: 0.34, reach: 0.98, weightScale: 1.18, alphaScale: 0.96 }
          : { hubs: 4, rays: [18, 24] as const, rings: 5, branchChance: 0.42, reach: 1.0, weightScale: 1.32, alphaScale: 1.0 };

  const hubs: FractureHub[] = [];
  const strokes: FractureStroke[] = [];
  const maxCore = Math.min(halfW, halfH) * 0.35;

  for (let h = 0; h < cfg.hubs; h++) {
    const radius = Math.min(maxCore, minDim * rng.range(state === 'hairline' ? 0.025 : 0.04, state === 'shattered' ? 0.095 : 0.07));
    // Spread multiple hubs across the pane rather than clustering in one spot.
    const bandMin = -halfW + radius + (h / cfg.hubs) * Math.max(0, (halfW - radius) * 2 * 0.75);
    const bandMax = Math.min(halfW - radius, bandMin + Math.max(0.05, (halfW - radius) * 0.9));
    const hx = cfg.hubs === 1 ? rng.range(-halfW * 0.45, halfW * 0.45) : rng.range(Math.min(bandMin, bandMax), Math.max(bandMin, bandMax));
    const hy = rng.range(-(halfH - radius) * 0.65, (halfH - radius) * 0.65);
    const [cx, cy] = clampToPane(hx, hy, Math.max(0, halfW - radius), Math.max(0, halfH - radius));
    hubs.push({ x: cx, y: cy, radius });
  }

  // Propagate long jagged stress rays from each hub across the pane toward the frame edges.
  const maxSpan = Math.hypot(width, height) * cfg.reach;
  for (const hub of hubs) {
    const rayCount = rng.int(cfg.rays[0], cfg.rays[1]);
    for (let i = 0; i < rayCount; i++) {
      let a = (i / rayCount) * Math.PI * 2 + rng.range(-0.14, 0.14);
      let x = hub.x + Math.cos(a) * hub.radius * 0.45;
      let y = hub.y + Math.sin(a) * hub.radius * 0.45;
      [x, y] = clampToPane(x, y, halfW, halfH);
      const targetLen = rng.range(maxSpan * 0.28, maxSpan * 0.68);
      const pts: Array<readonly [number, number]> = [[x, y]];
      let walked = 0;
      const stepBase = Math.max(0.06, minDim * 0.09);

      while (walked < targetLen) {
        const step = rng.range(stepBase * 0.65, stepBase * 1.45);
        a += rng.range(-0.18, 0.18);
        const nx = x + Math.cos(a) * step;
        const ny = y + Math.sin(a) * step;
        const [cx, cy] = clampToPane(nx, ny, halfW, halfH);
        pts.push([cx, cy]);
        walked += step;

        if (rng.chance(cfg.branchChance) && walked > stepBase) {
          // Spawn a secondary craze branch angling off the main fracture.
          let ba = a + (rng.chance(0.5) ? 1 : -1) * rng.range(0.42, 1.05);
          let bx = cx;
          let by = cy;
          const bPts: Array<readonly [number, number]> = [[bx, by]];
          const bSteps = rng.int(2, 5);
          for (let k = 0; k < bSteps; k++) {
            ba += rng.range(-0.28, 0.28);
            const [nbx, nby] = clampToPane(bx + Math.cos(ba) * rng.range(stepBase * 0.5, stepBase * 1.2), by + Math.sin(ba) * rng.range(stepBase * 0.5, stepBase * 1.2), halfW, halfH);
            bPts.push([nbx, nby]);
            bx = nbx;
            by = nby;
            if (Math.abs(bx) >= halfW - 1e-4 || Math.abs(by) >= halfH - 1e-4) break;
          }
          if (bPts.length >= 2) {
            strokes.push({ points: bPts, weight: 0.72 * cfg.weightScale, alpha: 0.75 * cfg.alphaScale });
          }
        }

        x = cx;
        y = cy;
        if (Math.abs(x) >= halfW - 1e-4 || Math.abs(y) >= halfH - 1e-4) break;
      }

      if (pts.length >= 2) {
        strokes.push({ points: pts, weight: rng.range(1.15, 1.75) * cfg.weightScale, alpha: 0.94 * cfg.alphaScale });
      }
    }

    // Broken concentric stress rings around each impact hub.
    for (let r = 0; r < cfg.rings; r++) {
      const rr = hub.radius * (1.35 + r * 1.35) + minDim * 0.04 * r;
      const segs = 28;
      let arc: Array<readonly [number, number]> = [];
      for (let s = 0; s <= segs; s++) {
        const ang = (s / segs) * Math.PI * 2;
        const px = hub.x + Math.cos(ang) * rr * rng.range(0.92, 1.08);
        const py = hub.y + Math.sin(ang) * rr * rng.range(0.92, 1.08);
        const inside = Math.abs(px) <= halfW && Math.abs(py) <= halfH;
        if (inside && rng.chance(0.78)) {
          arc.push([px, py]);
        } else {
          if (arc.length >= 2) strokes.push({ points: arc, weight: 0.85 * cfg.weightScale, alpha: (0.86 - r * 0.1) * cfg.alphaScale });
          arc = [];
        }
      }
      if (arc.length >= 2) strokes.push({ points: arc, weight: 0.85 * cfg.weightScale, alpha: (0.86 - r * 0.1) * cfg.alphaScale });
    }
  }

  // Connect neighbouring impact hubs with jagged pane-spanning tension cracks so the glass reads as one unified sheet.
  for (let i = 0; i < hubs.length - 1; i++) {
    const a = hubs[i]!;
    const b = hubs[i + 1]!;
    const steps = 8;
    const bridge: Array<readonly [number, number]> = [[a.x, a.y]];
    for (let k = 1; k < steps; k++) {
      const u = k / steps;
      const jx = a.x + (b.x - a.x) * u + rng.range(-0.08, 0.08) * minDim;
      const jy = a.y + (b.y - a.y) * u + rng.range(-0.08, 0.08) * minDim;
      bridge.push(clampToPane(jx, jy, halfW, halfH));
    }
    bridge.push([b.x, b.y]);
    strokes.push({ points: bridge, weight: 1.65 * cfg.weightScale, alpha: 0.96 * cfg.alphaScale });
  }

  return { width, height, hubs, strokes };
}

/**
 * Localized decal mark layout (retained for compatibility and single-impact callers): every mark lies wholly inside
 * the pane rectangle.
 */
export function crackLayout(seed: number, state: CrackState, width: number, height: number): CrackMark[] {
  if (state === 'intact' || state === 'breached') return [];
  const rng = new Rng(`glass-cracks-${seed}-${state}`);
  const count =
    state === 'hairline'
      ? rng.int(1, 2)
      : state === 'cracked'
        ? rng.int(3, 6)
        : state === 'critical'
          ? rng.int(6, 9)
          : rng.int(8, 12);
  const [lo, hi] =
    state === 'hairline'
      ? [0.35, 0.65]
      : state === 'cracked'
        ? [0.5, 0.9]
        : state === 'critical'
          ? [0.65, 1.05]
          : [0.7, 1.2];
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
