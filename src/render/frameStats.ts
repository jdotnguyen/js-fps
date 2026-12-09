/**
 * Frame-interval statistics for the performance overlay (performance-overlay spec "The overlay reports the frame").
 * A ring of the last `capacity` real frame intervals (ms); the readings are computed on demand, a few times a second.
 */
export interface FrameReading {
  /** Frames a second over the ring (1000 / mean interval). */
  fps: number;
  /** Mean frame interval, ms. */
  meanMs: number;
  /** 1% low: 1000 / the mean of the slowest 1% of intervals (at least one interval). */
  low1: number;
  /** Intervals in the ring. */
  count: number;
}

export class FrameStats {
  private readonly ring: Float64Array;
  private head = 0;
  private size = 0;
  private readonly scratch: Float64Array;
  readonly capacity: number;

  constructor(capacity = 600) {
    this.capacity = capacity;
    this.ring = new Float64Array(capacity);
    this.scratch = new Float64Array(capacity);
  }

  /** Record one frame interval in ms. Non-finite or non-positive values are ignored. */
  push(ms: number): void {
    if (!(ms > 0) || !Number.isFinite(ms)) return;
    this.ring[this.head] = ms;
    this.head = (this.head + 1) % this.capacity;
    if (this.size < this.capacity) this.size++;
  }

  clear(): void {
    this.head = 0;
    this.size = 0;
  }

  read(): FrameReading {
    const n = this.size;
    if (n === 0) return { fps: 0, meanMs: 0, low1: 0, count: 0 };
    let sum = 0;
    for (let i = 0; i < n; i++) sum += this.ring[i]!;
    const meanMs = sum / n;
    const sorted = this.scratch.subarray(0, n);
    sorted.set(this.ring.subarray(0, n));
    sorted.sort();
    const worst = Math.max(1, Math.floor(n / 100));
    let worstSum = 0;
    for (let i = n - worst; i < n; i++) worstSum += sorted[i]!;
    return { fps: 1000 / meanMs, meanMs, low1: 1000 / (worstSum / worst), count: n };
  }
}
