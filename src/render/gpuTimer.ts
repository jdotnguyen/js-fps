/**
 * GPU time per labelled section, for the performance overlay (performance-overlay spec "GPU time per pass where the
 * browser reports it"; mac-gpu-performance D2). Uses `EXT_disjoint_timer_query_webgl2` when the context offers it:
 * one `TIME_ELAPSED` query per section, never nested, read back a few frames later from a pool. A frame the GPU
 * reports as disjoint (its timings unreliable) is dropped. Without the extension every call is a no-op and
 * `available` is false.
 */

/** The slice of a WebGL2 context the timer uses; a fake in tests. */
export interface TimerGl {
  getExtension(name: string): unknown;
  getParameter(pname: number): unknown;
  createQuery(): WebGLQuery | null;
  deleteQuery(q: WebGLQuery | null): void;
  beginQuery(target: number, q: WebGLQuery): void;
  endQuery(target: number): void;
  getQueryParameter(q: WebGLQuery, pname: number): unknown;
}

const TIME_ELAPSED_EXT = 0x88bf;
const GPU_DISJOINT_EXT = 0x8fbb;
const QUERY_RESULT = 0x8866;
const QUERY_RESULT_AVAILABLE = 0x8867;
/** Queries waiting for a result at most; past this the oldest are dropped (a timer nobody polls cannot grow). */
const MAX_PENDING = 256;
/** Weight of a new sample in a section's running average. */
const AVERAGE_WEIGHT = 0.1;
/** A section not timed for this many polls is dropped from the readings. */
const STALE_POLLS = 120;

interface Pending {
  label: string;
  query: WebGLQuery;
}

export class GpuTimer {
  readonly available: boolean;
  private readonly gl: TimerGl;
  private readonly free: WebGLQuery[] = [];
  private pending: Pending[] = [];
  private active: Pending | null = null;
  private readonly averages = new Map<string, { ms: number; seen: number }>();
  private polls = 0;

  constructor(gl: TimerGl) {
    this.gl = gl;
    this.available = gl.getExtension('EXT_disjoint_timer_query_webgl2') != null;
  }

  /** Start timing `label`; ends any section still open (sections never nest). */
  begin(label: string): void {
    if (!this.available) return;
    if (this.active) this.end();
    const query = this.free.pop() ?? this.gl.createQuery();
    if (!query) return;
    this.gl.beginQuery(TIME_ELAPSED_EXT, query);
    this.active = { label, query };
  }

  end(): void {
    if (!this.available || !this.active) return;
    this.gl.endQuery(TIME_ELAPSED_EXT);
    this.pending.push(this.active);
    this.active = null;
    while (this.pending.length > MAX_PENDING) this.free.push(this.pending.shift()!.query);
  }

  /** Collect finished queries into the running averages. Call once a frame, outside any section. */
  poll(): void {
    if (!this.available) return;
    this.polls++;
    const disjoint = Boolean(this.gl.getParameter(GPU_DISJOINT_EXT));
    const still: Pending[] = [];
    for (const p of this.pending) {
      if (!this.gl.getQueryParameter(p.query, QUERY_RESULT_AVAILABLE)) {
        still.push(p);
        continue;
      }
      if (!disjoint) {
        const ms = Number(this.gl.getQueryParameter(p.query, QUERY_RESULT)) / 1e6;
        const a = this.averages.get(p.label);
        if (a) {
          a.ms += (ms - a.ms) * AVERAGE_WEIGHT;
          a.seen = this.polls;
        } else this.averages.set(p.label, { ms, seen: this.polls });
      }
      this.free.push(p.query);
    }
    this.pending = still;
    for (const [label, a] of this.averages) if (this.polls - a.seen > STALE_POLLS) this.averages.delete(label);
  }

  /** Averaged GPU ms per section, in the order sections were first timed. */
  read(): ReadonlyMap<string, number> {
    const out = new Map<string, number>();
    for (const [label, a] of this.averages) out.set(label, a.ms);
    return out;
  }

  dispose(): void {
    if (this.active) this.end();
    for (const p of this.pending) this.gl.deleteQuery(p.query);
    for (const q of this.free) this.gl.deleteQuery(q);
    this.pending = [];
    this.free.length = 0;
    this.averages.clear();
  }
}
