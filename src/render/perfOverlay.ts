import * as THREE from 'three';
import { FrameStats } from './frameStats.ts';
import { GpuTimer, type TimerGl } from './gpuTimer.ts';
import type { Post, PostSwitch } from './post.ts';

/**
 * The performance overlay (performance-overlay spec; mac-gpu-performance D1-D3). Loaded only with `?perf` or `?debug`.
 * A fixed DOM panel with the frame rate, 1% low, frame time, drawing size and render ratio, GPU time per post pass
 * where the browser reports it, and Alt+1..8 switches that turn single passes off for the session. Nothing it
 * switches is saved.
 */

/** What the overlay reads and switches; the session supplies it. */
export interface PerfHost {
  renderer: THREE.WebGLRenderer;
  post: Post;
  scene: THREE.Object3D;
  quality(): string;
  frameCap(): number;
  /** The water system's reflection switch, if the level has water. */
  water: { reflectionOff: boolean } | null;
  /** Dynamic resolution: the current scale, the tier's ratio, and the overlay's pin (null = automatic). */
  scale: { readonly scale: number; readonly tierRatio: number; pin: number | null; apply(): void } | null;
  /** Extra sections to time outside the post chain: `target[method]` is wrapped while the overlay is open. */
  timed: ReadonlyArray<{ label: string; target: object | null | undefined; method: string }>;
}

export interface PerfOverlay {
  /** Call once per rendered frame with the real frame interval (seconds). */
  frame(frameDt: number): void;
  /** The GPU time of the timed sections (ms), or null where the browser gives no GPU timings. */
  gpuMs(): number | null;
  /** True while shadow-map redraws are switched off: the session skips its per-frame shadow updates. */
  readonly shadowsFrozen: boolean;
  /** Re-apply the switches after the session reapplied its settings (a tier change). */
  reapply(): void;
  dispose(): void;
}

type SwitchId = PostSwitch | 'water' | 'foliage' | 'shadows';
const SWITCHES: ReadonlyArray<{ id: SwitchId; key: string; label: string }> = [
  { id: 'ao', key: '1', label: 'ambient occlusion' },
  { id: 'fog', key: '2', label: 'volumetric fog' },
  { id: 'bloom', key: '3', label: 'bloom' },
  { id: 'smaa', key: '4', label: 'anti-aliasing' },
  { id: 'water', key: '5', label: 'water reflection' },
  { id: 'foliage', key: '6', label: 'foliage' },
  { id: 'shadows', key: '7', label: 'shadow redraws' },
];
const POST_SWITCHES: ReadonlySet<SwitchId> = new Set<SwitchId>(['ao', 'fog', 'bloom', 'smaa']);
/** Alt+8 cycles the render scale: automatic, then these fractions of the tier's pixel ratio. */
const PINS: ReadonlyArray<number | null> = [null, 1, 0.75, 0.5];
const REFRESH_MS = 500;

export function createPerfOverlay(host: PerfHost): PerfOverlay {
  const stats = new FrameStats(600);
  const timer = new GpuTimer(host.renderer.getContext() as unknown as TimerGl);
  const off = new Set<SwitchId>();
  const restores: Array<() => void> = [];
  let pinIndex = 0;
  let sinceRefresh = REFRESH_MS;

  // Time every pass of the chain, and the session's extra sections, by wrapping their methods.
  const wrap = (target: object, method: string, label: string): void => {
    const rec = target as Record<string, unknown>;
    const orig = rec[method];
    if (typeof orig !== 'function') return;
    rec[method] = function (this: unknown, ...args: unknown[]): unknown {
      timer.begin(label);
      try {
        return (orig as (...a: unknown[]) => unknown).apply(this, args);
      } finally {
        timer.end();
      }
    };
    restores.push(() => {
      rec[method] = orig;
    });
  };
  if (timer.available) {
    for (const { pass, label } of host.post.labelled) wrap(pass, 'render', label);
    for (const t of host.timed) if (t.target) wrap(t.target, t.method, t.label);
  }

  const panel = document.createElement('div');
  panel.setAttribute('data-perf-overlay', '');
  panel.style.cssText =
    'position:fixed;right:8px;top:8px;z-index:30;padding:8px 10px;background:rgba(0,0,0,0.72);color:#cfe;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;white-space:pre;pointer-events:none;border-radius:4px;';
  document.body.appendChild(panel);

  const setFoliage = (visible: boolean): void => {
    host.scene.traverse((o) => {
      if (o.name.startsWith('foliage_scatter:')) o.visible = visible;
    });
  };

  const apply = (): void => {
    const postOff = new Set<PostSwitch>();
    for (const id of off) if (POST_SWITCHES.has(id)) postOff.add(id as PostSwitch);
    host.post.setOff(postOff);
    if (host.water) host.water.reflectionOff = off.has('water');
    setFoliage(!off.has('foliage'));
  };

  const onKey = (e: KeyboardEvent): void => {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    const m = /^Digit([1-8])$/.exec(e.code);
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    if (m[1] === '8') {
      if (!host.scale) return;
      pinIndex = (pinIndex + 1) % PINS.length;
      host.scale.pin = PINS[pinIndex]!;
      host.scale.apply();
    } else {
      const sw = SWITCHES.find((s) => s.key === m[1]);
      if (!sw) return;
      if (off.has(sw.id)) off.delete(sw.id);
      else off.add(sw.id);
      apply();
    }
    sinceRefresh = REFRESH_MS;
  };
  addEventListener('keydown', onKey, true);

  const size = new THREE.Vector2();
  const refresh = (): void => {
    const r = stats.read();
    const renderer = host.renderer;
    renderer.getDrawingBufferSize(size);
    const cap = host.frameCap();
    const lines: string[] = [
      `${r.fps.toFixed(0).padStart(4)} fps   1% low ${r.low1.toFixed(0).padStart(3)}   ${r.meanMs.toFixed(1)} ms`,
      `quality ${host.quality()}   cap ${cap > 0 ? `${cap} fps` : 'off'}`,
      `drawing ${size.x}x${size.y}   ratio ${renderer.getPixelRatio().toFixed(2)} (display ${devicePixelRatio.toFixed(2)})`,
    ];
    if (host.scale) {
      const pin = host.scale.pin;
      lines.push(`render scale ${(host.scale.scale * 100).toFixed(0)}% of ${host.scale.tierRatio.toFixed(2)}   ${pin === null ? 'auto' : `pinned ${pin * 100}%`}`);
    }
    lines.push('');
    if (!timer.available) lines.push('GPU timings: not available in this browser');
    else {
      let total = 0;
      lines.push('GPU ms');
      for (const [label, ms] of timer.read()) {
        total += ms;
        lines.push(`  ${label.padEnd(18)} ${ms.toFixed(2).padStart(6)}`);
      }
      lines.push(`  ${'total'.padEnd(18)} ${total.toFixed(2).padStart(6)}`);
    }
    lines.push('');
    for (const s of SWITCHES) lines.push(`Alt+${s.key} ${off.has(s.id) ? 'OFF' : 'on '} ${s.label}`);
    if (host.scale) lines.push(`Alt+8 render scale: auto / 100 / 75 / 50%`);
    panel.textContent = lines.join('\n');
  };

  return {
    frame(frameDt) {
      timer.poll();
      stats.push(frameDt * 1000);
      sinceRefresh += frameDt * 1000;
      if (sinceRefresh >= REFRESH_MS) {
        sinceRefresh = 0;
        refresh();
      }
    },
    gpuMs() {
      if (!timer.available) return null;
      let total = 0;
      for (const ms of timer.read().values()) total += ms;
      return total > 0 ? total : null;
    },
    get shadowsFrozen() {
      return off.has('shadows');
    },
    reapply: apply,
    dispose() {
      removeEventListener('keydown', onKey, true);
      for (const r of restores.splice(0)) r();
      timer.dispose();
      panel.remove();
      if (off.has('foliage')) setFoliage(true);
    },
  };
}
