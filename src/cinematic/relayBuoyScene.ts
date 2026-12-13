import type { CreditsScene } from '../app/creditsRun.ts';

/**
 * Episode 3's unique ambient-only credits scene (`relay_buoy`, end-credits spec, openspec
 * ep03-skybridge-and-relay D5):
 * - `carry`: plays pure deep-sea hull & abyssal ocean ambience (`bed-sub-deep-sea.mp3`) with zero music,
 *   which automatically holds the title menu theme silent and suppresses any score until the credits close.
 * - `prelude`: a 6.5 s quiet stillness shot outside the Relay Dome window watching the blinking distress buoy
 *   ascend into the pitch-black abyssal water before cutting cleanly into Episode 3's headline cards & roll.
 */

export interface RelayBuoySceneOptions {
  parent: HTMLElement;
  audio: { ctx: AudioContext; out: AudioNode };
  baseUrl: string;
  reducedMotion: () => boolean;
}

const PRELUDE_SECONDS = 6.5;
const AMBIENT_GAIN = 0.72;

export function createRelayBuoyScene(opts: RelayBuoySceneOptions): CreditsScene {
  let buffer: AudioBuffer | null = null;
  let loadPromise: Promise<void> | null = null;
  let source: AudioBufferSourceNode | null = null;
  let gainNode: GainNode | null = null;
  let filterNode: BiquadFilterNode | null = null;
  let stageEl: HTMLElement | null = null;
  let rafId: number | null = null;
  let disposed = false;
  let fading = false;

  const disconnectAudio = (): void => {
    source?.disconnect();
    source = null;
    gainNode?.disconnect();
    gainNode = null;
    filterNode?.disconnect();
    filterNode = null;
  };

  const cleanupVisual = (): void => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
    stageEl?.remove();
    stageEl = null;
  };

  const prepare = (): Promise<void> => {
    if (loadPromise) return loadPromise;
    const url = `${opts.baseUrl.replace(/\/?$/, '/')}assets/audio/ambience/bed-sub-deep-sea.mp3`;
    loadPromise = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((buf) => opts.audio.ctx.decodeAudioData(buf))
      .then((decoded) => {
        if (!disposed) buffer = decoded;
      })
      .catch(() => {
        // Ambient audio failure never blocks the credits roll.
      });
    return loadPromise;
  };

  const startCarry = (fadeIn: number): void => {
    if (disposed || fading || source) return;
    const run = (): void => {
      if (disposed || fading || source || !buffer) return;
      const ctx = opts.audio.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 620;

      const g = ctx.createGain();
      const now = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(AMBIENT_GAIN, now + Math.max(0.05, fadeIn));

      src.connect(lp);
      lp.connect(g);
      g.connect(opts.audio.out);
      src.start(now);

      source = src;
      filterNode = lp;
      gainNode = g;
    };
    if (buffer) run();
    else void prepare().then(run);
  };

  const fadeOutCarry = (seconds: number): void => {
    if (fading) return;
    fading = true;
    if (!gainNode || !source) return;
    const ctx = opts.audio.ctx;
    const now = ctx.currentTime;
    const end = now + Math.max(0.05, seconds);
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), now);
    gainNode.gain.linearRampToValueAtTime(0.0001, end);
    // CreditsRun disposes the picture immediately. Let the ocean finish fading under the menu.
    source.onended = disconnectAudio;
    source.stop(end);
  };

  const prelude = (signal: AbortSignal): Promise<void> =>
    new Promise((resolve) => {
      if (disposed || signal.aborted) return resolve();
      const wrap = document.createElement('div');
      wrap.className = 'relay-buoy-prelude';
      wrap.style.cssText =
        'position:fixed;inset:0;z-index:12;background:#02070c;display:flex;align-items:center;justify-content:center;pointer-events:none;';
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(640, window.innerWidth || 1280);
      canvas.height = Math.max(360, window.innerHeight || 720);
      canvas.style.cssText = 'width:100%;height:100%;display:block;';
      wrap.appendChild(canvas);
      opts.parent.appendChild(wrap);
      stageEl = wrap;

      const ctx = canvas.getContext('2d');
      const startMs = performance.now();
      const flakes = Array.from({ length: 48 }, (_, i) => ({
        x: ((i * 197) % 1000) / 1000,
        y: ((i * 353) % 1000) / 1000,
        r: 1 + (i % 3) * 0.7,
        speed: 0.006 + (i % 5) * 0.002,
      }));

      const finish = (): void => {
        signal.removeEventListener('abort', onAbort);
        cleanupVisual();
        resolve();
      };
      const onAbort = (): void => finish();
      signal.addEventListener('abort', onAbort, { once: true });

      const render = (nowMs: number): void => {
        if (disposed || signal.aborted) return finish();
        const elapsed = (nowMs - startMs) / 1000;
        const u = Math.min(1, elapsed / PRELUDE_SECONDS);

        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          // Deep abyssal ocean gradient
          const bg = ctx.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, '#04121b');
          bg.addColorStop(0.55, '#02090f');
          bg.addColorStop(1, '#010408');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Marine snow drifting gently downward
          ctx.fillStyle = 'rgba(148, 210, 228, 0.22)';
          const drift = opts.reducedMotion() ? 0 : elapsed;
          for (const f of flakes) {
            const fx = ((f.x + Math.sin(drift * 0.3 + f.y * 8) * 0.008) % 1) * w;
            const fy = ((f.y + drift * f.speed) % 1) * h;
            ctx.beginPath();
            ctx.arc(fx, fy, f.r, 0, Math.PI * 2);
            ctx.fill();
          }

          // Ascending distress buoy silhouette + blinking amber-red beacon
          const buoyX = w * 0.5 + (opts.reducedMotion() ? 0 : Math.sin(elapsed * 0.9) * 14);
          const buoyY = h * (0.74 - u * 0.46);
          const pulse = Math.sin(elapsed * 7.5) > 0.15 ? 1 : 0.22;
          const halo = ctx.createRadialGradient(buoyX, buoyY, 2, buoyX, buoyY, 68 * (0.65 + 0.35 * pulse));
          halo.addColorStop(0, `rgba(255, 118, 64, ${0.85 * pulse})`);
          halo.addColorStop(0.35, `rgba(230, 74, 38, ${0.32 * pulse})`);
          halo.addColorStop(1, 'rgba(230, 74, 38, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(buoyX, buoyY, 72, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 222, 190, ${0.9 * pulse})`;
          ctx.beginPath();
          ctx.arc(buoyX, buoyY, 4.5, 0, Math.PI * 2);
          ctx.fill();

          // Dark Relay Dome window mullion framing
          ctx.fillStyle = '#030609';
          ctx.fillRect(0, 0, w, h * 0.08);
          ctx.fillRect(0, h * 0.92, w, h * 0.08);
          ctx.fillRect(w * 0.24, 0, 14, h);
          ctx.fillRect(w * 0.76, 0, 14, h);

          // Subtle HUD telemetry footer
          ctx.fillStyle = 'rgba(130, 212, 228, 0.55)';
          ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
          ctx.fillText('SURFACE RELAY // 7 OF 7 DISTRESS PACKETS TRANSMITTED · BUOY ASCENT', w * 0.04, h * 0.965);
        }

        if (elapsed >= PRELUDE_SECONDS) return finish();
        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
    });

  return {
    prepare,
    prelude,
    carry: {
      start: startCarry,
      fadeOut: fadeOutCarry,
    },
    dispose() {
      disposed = true;
      cleanupVisual();
      buffer = null;
      if (!fading) {
        source?.stop();
        disconnectAudio();
      }
    },
  };
}
