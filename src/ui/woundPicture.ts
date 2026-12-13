import { STITCH_COUNT, cutLine, stitchMarks } from '../game/woundStitch.ts';

/**
 * The painted layers of the stitching scene (openspec ep03-left-outside D5): skin, wound, torn coat and blood, shaded per
 * pixel from height fields on the CPU, so the cut really closes where a stitch is pulled and nothing is fetched. All of it
 * is made here by code. `prepare` is a generator so the caller can spread the work over frames.
 */

/** Pixels of the painted frame, and how many of them one unit of wound space covers. */
export const PIC_W = 1120;
export const PIC_H = 630;
export const PIC_SCALE = 400;

const toX = (px: number): number => (px - PIC_W / 2) / PIC_SCALE;
const toY = (py: number): number => (py - PIC_H / 2) / PIC_SCALE;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Value noise on a fixed lattice: deterministic, so the wound is the same every time. */
const LATTICE = 256;
const lattice = ((): Float32Array => {
  const out = new Float32Array(LATTICE * LATTICE);
  let s = 0x2f6b51;
  for (let i = 0; i < out.length; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0;
    out[i] = ((s ^ (s >>> 13)) >>> 0) / 0xffffffff;
  }
  return out;
})();

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let fx = x - xi;
  let fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const m = LATTICE - 1;
  const r0 = (yi & m) * LATTICE;
  const r1 = ((yi + 1) & m) * LATTICE;
  const c0 = xi & m;
  const c1 = (xi + 1) & m;
  const a = lattice[r0 + c0]!;
  const b = lattice[r0 + c1]!;
  const c = lattice[r1 + c0]!;
  const d = lattice[r1 + c1]!;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

const fbm = (x0: number, y0: number, octaves: number): number => {
  let x = x0 * 0.83 - y0 * 0.56;
  let y = x0 * 0.56 + y0 * 0.83;
  let v = 0;
  let amp = 0.5;
  let sum = 0;
  for (let o = 0; o < octaves; o++) {
    v += amp * noise(x, y);
    sum += amp;
    // Each octave is turned, so the lattice never lines up into visible squares.
    const t = x * 1.62 - y * 1.23 + 17.1;
    y = x * 1.23 + y * 1.62 + 5.7;
    x = t;
    amp *= 0.5;
  }
  return v / sum;
};

/** How far the cut gapes at `x`, as a share of its open width, with each stitch `closure[i]` (0..1) pulled. */
export function gapAt(x: number, closure: readonly number[]): number {
  let shut = 0;
  for (let i = 0; i < STITCH_COUNT; i++) {
    const c = closure[i] ?? 0;
    if (c <= 0) continue;
    const d = (x - stitchMarks(i).in.x) / 0.21;
    shut = 1 - (1 - shut) * (1 - c * Math.exp(-d * d * d * d));
  }
  return 1 - 0.93 * shut;
}

const CUT_END = 0.8;

export interface PictureOptions {
  /** Reduced gore: a clean cut with no blood, grime where the blood was. */
  reduced: boolean;
}

/** A layer's pixels; the caller puts them on canvases. */
export class WoundPicture {
  readonly reduced: boolean;
  /** Static fields, one value per pixel. */
  private readonly lump = new Float32Array(PIC_W * PIC_H);
  private readonly pore = new Float32Array(PIC_W * PIC_H);
  private readonly tissue = new Float32Array(PIC_W * PIC_H);
  private readonly cloth = new Float32Array(PIC_W * PIC_H);
  private readonly edgeUp = new Float32Array(PIC_W);
  private readonly edgeDown = new Float32Array(PIC_W);

  constructor(options: PictureOptions) {
    this.reduced = options.reduced;
    for (let px = 0; px < PIC_W; px++) {
      const x = toX(px);
      this.edgeUp[px] = 0.75 + 0.5 * fbm(x * 9 + 40, 3.3, 3);
      this.edgeDown[px] = 0.75 + 0.5 * fbm(x * 8 + 90, 8.1, 3);
    }
  }

  /** Fill the static fields a few rows at a time. */
  *prepare(): Generator<void, void, void> {
    for (let py = 0; py < PIC_H; py++) {
      const y = toY(py);
      for (let px = 0; px < PIC_W; px++) {
        const x = toX(px);
        const i = py * PIC_W + px;
        this.lump[i] = fbm(x * 2.2 + 9, y * 2.2 + 4, 4);
        // Skin's fine grain: crossing creases broken up by noise, and pores between them.
        const u = x + 0.025 * noise(x * 14, y * 14);
        const v = y + 0.025 * noise(x * 14 + 50, y * 14);
        const crease =
          Math.abs(noise(u * 74 + v * 41, v * 70 - u * 38) - 0.5) + 0.8 * Math.abs(noise(u * 66 - v * 72 + 70, v * 61 + u * 69 + 20) - 0.5);
        this.pore[i] = crease - 0.7 * smooth(0.76, 0.94, noise(x * 71 - y * 60 + 11, y * 73 + x * 58 + 3));
        this.tissue[i] = fbm(x * 26 + 3 * noise(x * 7, y * 7), y * 44 + 30, 3);
        // The torn opening in the coat: distance inside the cloth, negative over skin.
        const ragged = 0.1 * (fbm(x * 3.1 + 7, y * 3.1 + 2, 4) - 0.5) + 0.05 * (noise(x * 24, y * 24) - 0.5);
        this.cloth[i] = Math.hypot(x / 1.12, (y + 0.02) / 0.6) - 1 + ragged * 2.4;
      }
      if (py % 4 === 3) yield;
    }
  }

  /**
   * Paint skin, wound and coat over `rect` into `out` (the whole frame's pixels). `closure` is how far each stitch is
   * pulled. Repainting only the few centimetres around a stitch is cheap enough to do while it is being pulled.
   */
  paint(out: ImageData, closure: readonly number[], rect = { x: 0, y: 0, w: PIC_W, h: PIC_H }): void {
    const x0 = Math.max(0, Math.floor(rect.x));
    const y0 = Math.max(0, Math.floor(rect.y));
    const x1 = Math.min(PIC_W, Math.ceil(rect.x + rect.w));
    const y1 = Math.min(PIC_H, Math.ceil(rect.y + rect.h));
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (w <= 1 || h <= 1) return;
    const height = new Float32Array(w * h);
    const gaps = new Float32Array(w);
    const line = new Float32Array(w);
    const shape = new Float32Array(w);
    for (let c = 0; c < w; c++) {
      const x = toX(x0 + c);
      line[c] = cutLine(x);
      const k = Math.abs(x) / CUT_END;
      shape[c] = k >= 1 ? 0 : Math.pow(1 - k * k, 0.7);
      gaps[c] = gapAt(x, closure);
    }
    const open = this.reduced ? 0.028 : 0.105;
    for (let r = 0; r < h; r++) {
      const py = Math.min(PIC_H - 1, y0 + r);
      const y = toY(py);
      for (let c = 0; c < w; c++) {
        const px = Math.min(PIC_W - 1, x0 + c);
        const i = py * PIC_W + px;
        const cloth = this.cloth[i]!;
        const d = y - line[c]!;
        const half = open * shape[c]! * gaps[c]! * (d < 0 ? this.edgeUp[px]! : this.edgeDown[px]!) + 0.0035 * shape[c]!;
        let z = 0.05 * this.lump[i]! + 0.0016 * this.pore[i]!;
        const a = Math.abs(d);
        if (shape[c]! > 0) {
          // The lips stand up where the cut gapes, and pucker where a stitch holds them.
          const out01 = a - half;
          if (out01 >= 0) z += 0.026 * shape[c]! * Math.exp(-out01 / 0.045) * (0.4 + 0.6 * gaps[c]!) - 0.012 * shape[c]! * Math.exp(-out01 / 0.012);
          else {
            const t = a / half;
            z += (0.026 * (0.4 + 0.6 * gaps[c]!) - 0.012) * shape[c]!;
            z -= (this.reduced ? 0.25 : 0.62) * half * Math.sqrt(1 - t * t) - 0.013 * this.tissue[i]! * (1 - t * t);
          }
        }
        if (cloth > 0) z = 0.1 + 0.05 * this.lump[i]! + 0.05 * Math.min(1, cloth * 9) + 0.004 * Math.sin((px + py) * 1.15) * Math.sin(py * 0.6);
        height[r * w + c] = z;
      }
    }
    const data = out.data;
    for (let r = 0; r < h - 1; r++) {
      const py = y0 + r;
      const y = toY(py);
      for (let c = 0; c < w - 1; c++) {
        const px = x0 + c;
        const x = toX(px);
        const i = py * PIC_W + px;
        const k = r * w + c;
        const z = height[k]!;
        // Light from above and to the left, as a headlamp held over the shoulder.
        let nx = -(height[k + 1]! - z) * PIC_SCALE;
        let ny = -(height[k + w]! - z) * PIC_SCALE;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        nx *= inv;
        ny *= inv;
        const nz = inv;
        const lx = -0.42 - x * 0.22;
        const ly = -0.55 - y * 0.3;
        const ll = 1 / Math.sqrt(lx * lx + ly * ly + 0.72);
        const diff = Math.max(0, (nx * lx + ny * ly + nz * 0.8485) * ll);
        const hz = nz * 0.96 + (nx * -0.17 + ny * -0.22);
        const lump = this.lump[i]!;
        const tissue = this.tissue[i]!;
        const cloth = this.cloth[i]!;
        const d = y - line[c]!;
        const a = Math.abs(d);
        const half = open * shape[c]! * gaps[c]! * (d < 0 ? this.edgeUp[px]! : this.edgeDown[px]!) + 0.0035 * shape[c]!;
        let R: number;
        let G: number;
        let B: number;
        let gloss = 0.1;
        let tight = 18;
        if (cloth > 0) {
          // Sage twill, soaked near the tear.
          const weave = 0.86 + 0.14 * Math.sin((px + py) * 1.15);
          const soak = this.reduced ? 0 : smooth(0.5, 0.05, cloth * 1.9 + 0.7 * (lump - 0.5) + 0.3 * smooth(0.25, -0.35, y));
          const frayed = smooth(0.03, 0, cloth);
          R = (0.34 + 0.12 * frayed) * weave;
          G = (0.37 + 0.12 * frayed) * weave;
          B = (0.28 + 0.1 * frayed) * weave;
          R += (0.085 - R) * soak;
          G += (0.008 - G) * soak;
          B += (0.008 - B) * soak;
          gloss = 0.03 + 0.12 * soak;
        } else {
          // Fair skin: mottled, freckled, pressed white and red round the cut, bruised further out.
          const mottled = lump - 0.5;
          const freckle = smooth(0.7, 0.8, noise(x * 15 + 33, y * 15 + 12)) * 0.22;
          R = 0.66 - 0.1 * mottled - 0.14 * freckle;
          G = 0.41 - 0.14 * mottled - 0.2 * freckle;
          B = 0.3 - 0.1 * mottled - 0.18 * freckle;
          const near = shape[c]! > 0 ? Math.exp(-Math.max(0, a - half) / 0.1) : Math.exp(-Math.hypot(Math.abs(x) - CUT_END, d) / 0.08);
          const sore = near * (this.reduced ? 0.35 : 0.75);
          G *= 1 - 0.55 * sore;
          B *= 1 - 0.5 * sore;
          const bruise = smooth(0.52, 0.72, fbm(x * 2.6 + 61, y * 3.4 + 19, 3)) * Math.exp(-(a * a) / 0.1) * (this.reduced ? 0.25 : 0.6);
          R *= 1 - 0.42 * bruise;
          G *= 1 - 0.5 * bruise;
          B *= 1 - 0.22 * bruise;
          // The coat's shadow on the skin.
          const shade = 1 - 0.75 * smooth(-0.16, 0, cloth);
          R *= shade;
          G *= shade;
          B *= shade;
          gloss = 0.16 + 0.25 * sore;
          if (!this.reduced) {
            // What the gauze leaves behind: a thin stain in the creases.
            const stain = smooth(0.4, 0.75, lump * 0.6 + tissue * 0.5) * Math.exp(-a / 0.3) * 0.5;
            R *= 1 - 0.25 * stain;
            G *= 1 - 0.72 * stain;
            B *= 1 - 0.7 * stain;
          }
          if (shape[c]! > 0 && a < half) {
            const t = a / half;
            if (this.reduced) {
              R = 0.36;
              G = 0.15;
              B = 0.12;
              gloss = 0.08;
            } else {
              // From the rim down: a pale line of skin, yellow fat in lobes, then dark wet muscle along its grain.
              const deep = smooth(0.9, 0.35, t + 0.3 * (tissue - 0.5));
              const fat = smooth(0.93, 0.82, t) * (1 - deep);
              const grain = 0.62 + 0.76 * tissue;
              R = 0.62 * (1 - deep) + 0.25 * deep * grain;
              G = 0.3 * (1 - deep) + 0.018 * deep * grain;
              B = 0.24 * (1 - deep) + 0.016 * deep * grain;
              R += (0.6 - R) * fat * 0.5;
              G += (0.27 * grain - G) * fat * 0.5;
              B += (0.1 - B) * fat * 0.5;
              const wall = 1 - 0.5 * smooth(0.5, 1, t) * (d < 0 ? 1 : 0.3);
              R *= wall;
              G *= wall;
              B *= wall;
              gloss = 0.85 * smooth(1, 0.8, t);
              tight = 46;
            }
            // The last pixel or two blends into the lip, so the edge is not a row of dots.
            const rim = smooth((half - 0.005) / half, 1, t) * 0.7;
            R += (0.55 - R) * rim;
            G += (0.24 - G) * rim;
            B += (0.18 - B) * rim;
          }
        }
        const spec = gloss * Math.pow(clamp01(hz), tight);
        // Light bleeds through skin, so its shadows go red rather than black.
        const lr = 0.16 + 1.02 * diff;
        const lg = 0.1 + 1.0 * diff;
        const lb = 0.1 + 0.96 * diff;
        const fall = Math.max(0, 1 - 0.42 * (x * x * 0.7 + y * y * 1.8));
        const o = i * 4;
        data[o] = tone((R * lr + spec * 0.95) * fall);
        data[o + 1] = tone((G * lg + spec * 0.9) * fall);
        data[o + 2] = tone((B * lb + spec * 0.84) * fall);
        data[o + 3] = 255;
      }
    }
  }

  /** The blood over it all (grime with reduced gore), to be rubbed away: its own pixels with alpha. */
  *paintBlood(out: ImageData): Generator<void, void, void> {
    const data = out.data;
    const thick = (x: number, y: number): number => {
      const sway = 0.06 * noise(x * 6, y * 3 + 9);
      const flow = fbm(x * 4.2 + sway * 8, y * 2.6 + 12, 3);
      // Runs: the same across their length, so they are streaks down the skin.
      const run = noise((x + sway) * 13 + 60, 4.5 + y * 0.6);
      const body = 1.1 - Math.hypot(x / 1.02, (y - 0.03) / 0.44) * 1.05;
      const down = smooth(0.05, 0.35, y) * smooth(0.55, 0.75, run) * 0.75;
      return body + 1.1 * (flow - 0.5) + down;
    };
    for (let py = 0; py < PIC_H; py++) {
      const y = toY(py);
      for (let px = 0; px < PIC_W; px++) {
        const x = toX(px);
        const i = py * PIC_W + px;
        const o = i * 4;
        const t = thick(x, y) * (this.cloth[i]! > 0 ? Math.max(0, 1 - this.cloth[i]! * 9) : 1);
        if (t <= 0.02) continue;
        if (this.reduced) {
          const g = 0.5 + 0.5 * this.lump[i]!;
          const a = smooth(0.05, 0.6, t) * (0.45 + 0.5 * smooth(0.3, 0.7, this.tissue[i]!));
          data[o] = tone(0.085 * g);
          data[o + 1] = tone(0.078 * g);
          data[o + 2] = tone(0.068 * g);
          data[o + 3] = a * 225;
          continue;
        }
        const e = 2 / PIC_SCALE;
        const surf = (tt: number, xx: number, yy: number): number => Math.sqrt(Math.max(0, tt)) * 0.05 + 0.019 * fbm(xx * 8 + 8, yy * 5.5, 3);
        const h0 = surf(t, x, y);
        let nx = -(surf(thick(x + e, y), x + e, y) - h0) / e;
        let ny = -(surf(thick(x, y + e), x, y + e) - h0) / e;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        nx *= inv;
        ny *= inv;
        const hz = inv * 0.94 + nx * -0.2 + ny * -0.27;
        const spec = Math.pow(clamp01(hz), 90) * 0.55 * smooth(0.12, 0.3, t);
        const thin = smooth(0.5, 0.05, t);
        const lit = 0.45 + 0.75 * Math.max(0, inv * 0.8 - nx * 0.35 - ny * 0.45);
        data[o] = tone((0.082 + 0.15 * thin) * lit + spec);
        data[o + 1] = tone((0.003 + 0.012 * thin) * lit + spec * 0.86);
        data[o + 2] = tone((0.003 + 0.01 * thin) * lit + spec * 0.8);
        data[o + 3] = smooth(0.02, 0.16, t) * 252;
      }
      if (py % 4 === 3) yield;
    }
  }

  /** The frame's rectangle a stitch's pull changes. */
  static stitchRect(i: number): { x: number; y: number; w: number; h: number } {
    const m = stitchMarks(i).in;
    return { x: PIC_W / 2 + (m.x - 0.34) * PIC_SCALE, y: PIC_H / 2 - 0.27 * PIC_SCALE, w: 0.7 * PIC_SCALE, h: 0.56 * PIC_SCALE };
  }
}

/** Linear light to an 8-bit screen value, with a soft shoulder so wet highlights do not clip flat. */
function tone(v: number): number {
  if (v <= 0) return 0;
  const s = v < 0.7 ? v : 0.7 + 0.3 * (1 - Math.exp(-(v - 0.7) / 0.3));
  return 255 * Math.pow(s, 1 / 2.2);
}
