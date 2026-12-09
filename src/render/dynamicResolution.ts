/**
 * Dynamic resolution (render-quality spec "Dynamic resolution holds the frame rate" and "keeps a floor";
 * mac-gpu-performance D4). `ResolutionGovernor` decides a render scale, a fraction of the tier's pixel ratio, from real
 * frame intervals; `RenderScale` applies it to the renderer and the post chain.
 */

export interface GovernorConfig {
  /** Scale step, as a fraction of the tier's pixel ratio. */
  step: number;
  /** Frames are judged in windows this long (ms of frames counted); the scale changes at most once a window. */
  windowMs: number;
  /** A window steps down when at least this share of its frames missed. */
  downShare: number;
  /** A frame missed when it took more than this times the target. */
  missFactor: number;
  /** A window whose median frame took more than this times the target steps down twice. */
  heavyFactor: number;
  /** Good frames (ms) before the first step up, and after a step down forced by load. */
  upAfterMs: number;
  /** The longest wait before another step up after failed ones. */
  maxBackoffMs: number;
  /** Frames longer than this are hitches (a compile, a stream) and are ignored. */
  hitchMs: number;
  /**
   * Where the GPU's own frame time is known: a window whose GPU median is under this times the target is not held up
   * by the GPU (the CPU or the display is), and lowering resolution would only cost sharpness, so it does not step down.
   */
  gpuBoundFactor: number;
}

export const GOVERNOR_DEFAULTS: Readonly<GovernorConfig> = Object.freeze({
  step: 1 / 16,
  windowMs: 500,
  downShare: 0.25,
  missFactor: 1.2,
  heavyFactor: 1.5,
  upAfterMs: 2000,
  maxBackoffMs: 32000,
  hitchMs: 100,
  gpuBoundFactor: 0.8,
});

/**
 * The lowest scale for a tier's pixel ratio: 60% of it, but never a ratio below 1 when the tier is above 1; 80% when the
 * tier is 1 or less.
 */
export function scaleFloor(tierRatio: number): number {
  if (!(tierRatio > 0)) return 1;
  if (tierRatio > 1) return Math.min(1, Math.max(1, 0.6 * tierRatio) / tierRatio);
  return 0.8;
}

/** Sharpening strength for a scale (render-quality spec "Sharpening while scaled"): none at 1, at most 0.6. */
export function sharpenStrength(scale: number): number {
  return Math.min(0.6, Math.max(0, 1.6 * (1 - scale)));
}

export class ResolutionGovernor {
  private readonly cfg: GovernorConfig;
  private current = 1;
  private floorScale = 0.6;
  private windowFrames: number[] = [];
  private windowGpu: number[] = [];
  private windowMs = 0;
  private goodMs = 0;
  private waitMs: number;
  /** The last change was a step up and no window has judged it yet. */
  private probing = false;
  /** Skip the frame right after a change: the targets were just reallocated. */
  private skipNext = false;

  constructor(cfg: Partial<GovernorConfig> = {}) {
    this.cfg = { ...GOVERNOR_DEFAULTS, ...cfg };
    this.waitMs = this.cfg.upAfterMs;
  }

  get scale(): number {
    return this.current;
  }

  get floor(): number {
    return this.floorScale;
  }

  /** The current wait (ms of good frames) before the next step up. */
  get upWaitMs(): number {
    return this.waitMs;
  }

  setFloor(floor: number): void {
    this.floorScale = Math.min(1, Math.max(0.05, floor));
    this.current = Math.max(this.current, this.floorScale);
  }

  /** Back to full scale with no history (dynamic resolution turned off, or a new session). */
  reset(): void {
    this.current = 1;
    this.windowFrames = [];
    this.windowGpu = [];
    this.windowMs = 0;
    this.goodMs = 0;
    this.waitMs = this.cfg.upAfterMs;
    this.probing = false;
    this.skipNext = false;
  }

  /**
   * Feed one rendered frame's interval. `active` is false while the game is paused, in a menu, loading or frozen: those
   * frames are ignored. `gpuMs`, the GPU's own time for the frame where the browser reports it, keeps a frame held up
   * elsewhere from costing resolution. Returns true when the scale changed.
   */
  frame(frameMs: number, targetMs: number, active: boolean, gpuMs: number | null = null): boolean {
    if (!active || !(frameMs > 0) || frameMs > this.cfg.hitchMs || !(targetMs > 0)) return false;
    if (this.skipNext) {
      this.skipNext = false;
      return false;
    }
    this.windowFrames.push(frameMs);
    if (gpuMs !== null && gpuMs > 0) this.windowGpu.push(gpuMs);
    this.windowMs += frameMs;
    if (this.windowMs < this.cfg.windowMs) return false;

    const frames = this.windowFrames;
    const gpu = this.windowGpu.sort((a, b) => a - b);
    const elapsed = this.windowMs;
    this.windowFrames = [];
    this.windowGpu = [];
    this.windowMs = 0;
    const misses = frames.filter((f) => f > targetMs * this.cfg.missFactor).length;
    const sorted = [...frames].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    const wasProbing = this.probing;
    this.probing = false;

    // Known GPU time well under the target: the GPU is not what is missing frames, so the window counts as good.
    const gpuIdle = gpu.length > frames.length / 2 && gpu[Math.floor(gpu.length / 2)]! < targetMs * this.cfg.gpuBoundFactor;
    if (misses / frames.length >= this.cfg.downShare && !gpuIdle) {
      this.goodMs = 0;
      // A step up that made frames miss doubles the wait before the next try; a drop under load resets it.
      this.waitMs = wasProbing ? Math.min(this.cfg.maxBackoffMs, this.waitMs * 2) : this.cfg.upAfterMs;
      const steps = median > targetMs * this.cfg.heavyFactor ? 2 : 1;
      return this.set(this.current - steps * this.cfg.step);
    }
    this.goodMs += elapsed;
    if (this.current < 1 && this.goodMs >= this.waitMs) {
      this.goodMs = 0;
      this.probing = true;
      return this.set(this.current + this.cfg.step);
    }
    return false;
  }

  private set(scale: number): boolean {
    const next = Math.min(1, Math.max(this.floorScale, scale));
    if (Math.abs(next - this.current) < 1e-6) return false;
    this.current = next;
    this.skipNext = true;
    return true;
  }
}

/** What `RenderScale` drives; the session supplies it. */
export interface RenderScaleHost {
  renderer: { setPixelRatio(ratio: number): void; getPixelRatio(): number };
  post: { setSize(width: number, height: number, pixelRatio: number, tierRatio?: number): void; setSharpen(strength: number): void };
  /** The tier's pixel ratio (the display's, limited by the tier's cap). */
  tierRatio(): number;
  /** The Dynamic resolution setting. */
  enabled(): boolean;
  /** The frame target, ms: the cap's interval, or 60 fps with no cap. */
  targetMs(): number;
  /** The GPU's time for the last frames (ms), where the browser reports it; null otherwise. */
  gpuMs?(): number | null;
  /** The canvas's CSS size. */
  size(): { width: number; height: number };
}

/** The frame target for a frame-rate cap (0 = none): the game never lowers resolution to chase more than 60 fps. */
export function frameTargetMs(cap: number): number {
  return 1000 / (cap > 0 ? cap : 60);
}

/**
 * Applies a render scale: the renderer's pixel ratio becomes the tier's times the scale, the post chain follows, and
 * sharpening runs while the scale is below 1. `pin` (the performance overlay's) overrides the governor.
 */
export class RenderScale {
  /** A fixed scale from the performance overlay, or null for automatic. */
  pin: number | null = null;
  private readonly host: RenderScaleHost;
  readonly governor: ResolutionGovernor;
  private applied = 1;
  private tier = 1;

  constructor(host: RenderScaleHost, governor = new ResolutionGovernor()) {
    this.host = host;
    this.governor = governor;
  }

  /** The scale in use, as a fraction of the tier's pixel ratio. */
  get scale(): number {
    return this.applied;
  }

  get tierRatio(): number {
    return this.tier;
  }

  /** Set the pixel ratio and size the post chain (a settings change, a resize, or a new scale). */
  apply(): void {
    this.tier = this.host.tierRatio();
    this.governor.setFloor(scaleFloor(this.tier));
    if (!this.host.enabled()) this.governor.reset();
    const scale = this.pin ?? (this.host.enabled() ? this.governor.scale : 1);
    this.applied = scale;
    const ratio = this.tier * scale;
    if (Math.abs(this.host.renderer.getPixelRatio() - ratio) > 1e-6) this.host.renderer.setPixelRatio(ratio);
    const { width, height } = this.host.size();
    this.host.post.setSize(width, height, ratio, this.tier);
    this.host.post.setSharpen(sharpenStrength(scale));
  }

  /** Feed one rendered frame (`frameDt` seconds); `active` while playing. Applies a changed scale at once. */
  frame(frameDt: number, active: boolean): void {
    if (this.pin !== null || !this.host.enabled()) return;
    if (this.governor.frame(frameDt * 1000, this.host.targetMs(), active, this.host.gpuMs?.() ?? null)) this.apply();
  }
}
