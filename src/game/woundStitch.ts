/**
 * The rules of the wound stitching scene (wound-stitching spec; openspec ep03-left-outside D5, D6), with no picture and no
 * sound in them. Steps run in one order: wipe the blood, pinch the bleed, five stitches, tie off. Nothing here can fail:
 * a stitch pulled while she breathes in makes her flinch and is placed again, and nothing finished is ever undone.
 * Positions are in the wound's own space: x runs along the cut from -1 to 1, y across it on the same scale.
 */

export const STITCH_COUNT = 5;

/** One breath: in, then out. A stitch is pulled through as she breathes out. */
export const BREATH_IN = 1.7;
export const BREATH_OUT = 2.5;
const BREATH = BREATH_IN + BREATH_OUT;

/** How long the pull on one stitch, the pinch and the knot are held. */
export const PULL_SECONDS = 0.85;
export const PINCH_SECONDS = 1.6;
export const TIE_SECONDS = 1.5;
/** A pull that runs a little into the next breath in still counts. */
export const PULL_GRACE = 0.3;
/** Nothing can be placed for this long after a flinch. */
export const FLINCH_SECONDS = 0.8;

/** How near a mark the hand has to be. Generous: the scene is about the breath, not aim. */
export const MARK_RADIUS = 0.13;
const WIPE_RADIUS = 0.2;
const WIPE_COLS = 15;
const WIPE_ROWS = 7;
const WIPE_HALF_W = 0.98;
const WIPE_HALF_H = 0.36;
/** The share of the blood to wipe; the last smears go by themselves. */
export const WIPE_ENOUGH = 0.82;

export type StitchStep = 'wipe' | 'pinch' | 'stitch' | 'tie' | 'done';
/** Inside one stitch: the needle in at the near mark, out at the far one, then the pull. */
export type NeedlePhase = 'in' | 'out' | 'pull';

/**
 * Progress cues for the room behind the player (D6). Each fires once, in this order, whatever the speed: when its step
 * begins, so the last is the moment the fourth stitch is finished.
 */
export const STITCH_CUES = ['wipe', 'pinch', 'stitch1', 'stitch2', 'stitch3', 'stitch4', 'stitch5'] as const;
export type StitchCue = (typeof STITCH_CUES)[number];

export type StitchEvent =
  | { kind: 'cue'; cue: StitchCue }
  | { kind: 'wiped' | 'pinched' | 'tied' | 'done' }
  | { kind: 'pierce' | 'through' | 'pulled' | 'flinch'; stitch: number };

export interface StitchInput {
  /** The hand, in wound space. */
  x: number;
  y: number;
  /** The one action (fire or interact) is held; `pressed` on the step it goes down. */
  held: boolean;
  pressed: boolean;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The cut is not straight: its middle line at `x`. The picture uses the same curve. */
export const cutLine = (x: number): number => 0.045 * Math.sin(x * 2.6 + 0.4) - 0.02 * x;

/** Where stitch `i` goes in (below the cut) and comes out (above it). */
export function stitchMarks(i: number): { in: Point; out: Point } {
  const x = -0.6 + (1.2 * i) / (STITCH_COUNT - 1);
  const y = cutLine(x);
  return { in: { x: x - 0.02, y: y + 0.2 }, out: { x: x + 0.02, y: y - 0.2 } };
}

export const BLEED: Point = { x: 0.22, y: cutLine(0.22) + 0.02 };
export const KNOT: Point = { x: stitchMarks(STITCH_COUNT - 1).out.x + 0.08, y: stitchMarks(STITCH_COUNT - 1).out.y - 0.02 };

const near = (a: Point, b: Point, r = MARK_RADIUS): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= r;

export class WoundStitch {
  step: StitchStep = 'wipe';
  /** Stitches finished. */
  stitches = 0;
  phase: NeedlePhase = 'in';
  /** 0..1 through the hold of the current pinch, pull or knot. */
  hold = 0;
  /** Seconds left of her flinch. */
  flinch = 0;
  /** Seconds into the scene's breathing. Starts at the top of a breath out. */
  private breathTime = BREATH_IN;
  private readonly cells = new Uint8Array(WIPE_COLS * WIPE_ROWS);
  private wipedCells = 0;
  private cuesFired = 0;
  private overrun = 0;
  private last: Point | null = null;
  private readonly out: StitchEvent[] = [];

  /** Share of the blood wiped, 0..1. */
  get wiped(): number {
    return this.step === 'wipe' ? this.wipedCells / this.cells.length : 1;
  }

  /** She is breathing out: the moment to pull. */
  get breathingOut(): boolean {
    return this.breathTime % BREATH >= BREATH_IN;
  }

  /** How full her chest is: 0 empty, 1 full. Smooth, for the picture. */
  get breath(): number {
    const t = this.breathTime % BREATH;
    const k = t < BREATH_IN ? t / BREATH_IN : 1 - (t - BREATH_IN) / BREATH_OUT;
    return k * k * (3 - 2 * k);
  }

  /** The mark the hand should go to now; null while wiping and once done. */
  get target(): Point | null {
    if (this.step === 'pinch') return BLEED;
    if (this.step === 'tie') return KNOT;
    if (this.step !== 'stitch') return null;
    const marks = stitchMarks(this.stitches);
    return this.phase === 'in' ? marks.in : marks.out;
  }

  /** Where blood is left, nearest to `from`: the hint (and the keyboard's pull) while wiping. */
  nearestBlood(from: Point): Point | null {
    if (this.step !== 'wipe') return null;
    let best: Point | null = null;
    let bestD = Infinity;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i]) continue;
      const c = cellAt(i);
      const d = Math.hypot(c.x - from.x, c.y - from.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best;
  }

  /** One step of play. Not called while the game is paused, so nothing advances then. Returns what happened, in order. */
  update(dt: number, input: StitchInput): readonly StitchEvent[] {
    this.out.length = 0;
    if (this.step === 'done') return this.out;
    if (this.cuesFired === 0) this.cue('wipe');
    this.breathTime += dt;
    this.flinch = Math.max(0, this.flinch - dt);
    if (this.step === 'wipe') this.wipe(input);
    else if (this.step === 'pinch') this.pinch(dt, input);
    else if (this.step === 'stitch') this.stitch(dt, input);
    else this.tie(dt, input);
    this.last = { x: input.x, y: input.y };
    return this.out;
  }

  /** Hold to skip: the same end as finishing, with no cue fired on the way. */
  skip(): void {
    this.step = 'done';
    this.stitches = STITCH_COUNT;
    this.phase = 'in';
    this.hold = 0;
    this.flinch = 0;
    this.cuesFired = STITCH_CUES.length;
  }

  private wipe(input: StitchInput): void {
    if (!input.held) return;
    // The whole stroke since the last step, so a fast hand leaves no gaps.
    const from = this.last ?? input;
    const n = Math.max(1, Math.ceil(Math.hypot(input.x - from.x, input.y - from.y) / (WIPE_RADIUS / 2)));
    for (let s = 1; s <= n; s++) {
      const x = from.x + ((input.x - from.x) * s) / n;
      const y = from.y + ((input.y - from.y) * s) / n;
      for (let i = 0; i < this.cells.length; i++) {
        if (this.cells[i]) continue;
        const c = cellAt(i);
        if (Math.hypot(c.x - x, c.y - y) > WIPE_RADIUS) continue;
        this.cells[i] = 1;
        this.wipedCells++;
      }
    }
    if (this.wipedCells < this.cells.length * WIPE_ENOUGH) return;
    this.out.push({ kind: 'wiped' });
    this.step = 'pinch';
    this.cue('pinch');
  }

  private pinch(dt: number, input: StitchInput): void {
    // Let go and the hold stays where it was: there is nothing to lose here.
    if (!input.held || !near(input, BLEED)) return;
    this.hold = Math.min(1, this.hold + dt / PINCH_SECONDS);
    if (this.hold < 1) return;
    this.hold = 0;
    this.out.push({ kind: 'pinched' });
    this.step = 'stitch';
    this.cue('stitch1');
  }

  private stitch(dt: number, input: StitchInput): void {
    if (this.flinch > 0) return;
    const i = this.stitches;
    const marks = stitchMarks(i);
    if (this.phase === 'in') {
      if (!input.pressed || !near(input, marks.in)) return;
      this.phase = 'out';
      this.out.push({ kind: 'pierce', stitch: i });
      return;
    }
    if (this.phase === 'out') {
      // A press at the far mark, or the hand dragged there with the button still down.
      if (!input.held || !near(input, marks.out)) return;
      this.phase = 'pull';
      this.hold = 0;
      this.overrun = 0;
      this.mustRelease = true;
      this.out.push({ kind: 'through', stitch: i });
      return;
    }
    if (this.mustRelease) {
      // The pull is a press of its own, so nobody pulls by accident while the needle is still coming out.
      if (!input.held) this.mustRelease = false;
      return;
    }
    if (!input.held) {
      this.hold = Math.max(0, this.hold - dt / PULL_SECONDS);
      this.overrun = 0;
      return;
    }
    if (!this.breathingOut) {
      this.overrun += dt;
      if (this.hold === 0 || this.overrun > PULL_GRACE) {
        this.flinchNow(i);
        return;
      }
    }
    this.hold = Math.min(1, this.hold + dt / PULL_SECONDS);
    if (this.hold < 1) return;
    this.hold = 0;
    this.stitches++;
    this.phase = 'in';
    this.out.push({ kind: 'pulled', stitch: i });
    if (this.stitches < STITCH_COUNT) this.cue(STITCH_CUES[2 + this.stitches]!);
    else {
      this.step = 'tie';
      this.mustRelease = true;
    }
  }

  private mustRelease = false;

  private flinchNow(stitch: number): void {
    this.flinch = FLINCH_SECONDS;
    this.phase = 'in';
    this.hold = 0;
    this.out.push({ kind: 'flinch', stitch });
  }

  private tie(dt: number, input: StitchInput): void {
    if (this.mustRelease) {
      if (!input.held) this.mustRelease = false;
      return;
    }
    if (!input.held || !near(input, KNOT)) return;
    this.hold = Math.min(1, this.hold + dt / TIE_SECONDS);
    if (this.hold < 1) return;
    this.step = 'done';
    this.out.push({ kind: 'tied' }, { kind: 'done' });
  }

  private cue(cue: StitchCue): void {
    // In order and once, however the step was reached.
    if (STITCH_CUES.indexOf(cue) !== this.cuesFired) return;
    this.cuesFired++;
    this.out.push({ kind: 'cue', cue });
  }
}

function cellAt(i: number): Point {
  const col = i % WIPE_COLS;
  const row = Math.floor(i / WIPE_COLS);
  return { x: -WIPE_HALF_W + (2 * WIPE_HALF_W * col) / (WIPE_COLS - 1), y: -WIPE_HALF_H + (2 * WIPE_HALF_H * row) / (WIPE_ROWS - 1) };
}
