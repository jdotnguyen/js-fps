import type { CreditsScene } from '../app/creditsRun.ts';
import receipt from '../data/episodes/ep03/dialogue/buoy_receipt.json' with { type: 'json' };

/** The ocean and beacon continue from the ascent through the roll. Recovery answers on black. */
export interface RelayBuoySceneOptions {
  parent: HTMLElement;
  audio: { ctx: AudioContext; out: AudioNode; voice: AudioNode };
  baseUrl: string;
  reducedMotion: () => boolean;
  subtitles: () => boolean;
}

const PRELUDE_SECONDS = 6.5;
const PING_PERIOD = 5.2;
const REPLY = receipt.lines[0]!;

export function createRelayBuoyScene(opts: RelayBuoySceneOptions): CreditsScene {
  const { ctx, out, voice } = opts.audio;
  const loader = new AbortController();
  let loadPromise: Promise<void> | null = null;
  let ocean: AudioBuffer | null = null;
  let ping: AudioBuffer | null = null;
  let squelch: AudioBuffer | null = null;
  let reply: AudioBuffer | null = null;
  const loops = new Map<AudioBufferSourceNode, GainNode>();
  let stageEl: HTMLElement | null = null;
  let rafId: number | null = null;
  let disposed = false;
  let fading = false;
  let finishReply: (() => void) | undefined;

  const cleanupVisual = (): void => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    stageEl?.remove();
    stageEl = null;
  };

  const load = async (path: string): Promise<AudioBuffer | null> => {
    try {
      const res = await fetch(opts.baseUrl.replace(/\/?$/, '/') + path, { signal: loader.signal });
      if (res.ok) return await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      // Keep the other tracks and the caption if one recording is unavailable.
    }
    return null;
  };
  const prepare = (): Promise<void> => loadPromise ??= Promise.all([
    load('assets/audio/ambience/bed-sub-deep-sea.mp3'),
    load('assets/audio/ambience/oneshot-sub-sonar-ping.mp3'),
    load('assets/audio/ambience/oneshot-radio-squelch.mp3'),
    load(REPLY.audio),
  ]).then(buffers => {
    if (disposed) return;
    [ocean, ping, squelch, reply] = buffers;
    // Include the quiet between calls in the loop. Scrolling faster cannot speed up the beacon.
    if (ping) {
      const loop = ctx.createBuffer(ping.numberOfChannels, Math.ceil(ping.sampleRate * PING_PERIOD), ping.sampleRate);
      for (let ch = 0; ch < ping.numberOfChannels; ch++) loop.copyToChannel(ping.getChannelData(ch), ch);
      ping = loop;
    }
  });

  const startCarry = (fadeIn: number): void => {
    const start = (): void => {
      if (disposed || fading || loops.size) return;
      const now = ctx.currentTime;
      const loop = (buffer: AudioBuffer, gain: number, cutoff: number, delay: number): void => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = cutoff;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(gain, now + Math.max(0.05, fadeIn));
        src.connect(lp);
        lp.connect(g);
        g.connect(out);
        loops.set(src, g);
        src.onended = () => {
          src.disconnect();
          lp.disconnect();
          g.disconnect();
          loops.delete(src);
        };
        src.start(now + delay);
      };
      if (ocean) loop(ocean, 0.72, 620, 0);
      if (ping) loop(ping, 0.36, 2200, 0.85);
    };
    if (ocean || ping) start();
    else void prepare().then(start);
  };

  const fadeOutCarry = (seconds: number): void => {
    if (fading) return;
    fading = true;
    const now = ctx.currentTime;
    const end = now + Math.max(0.05, seconds);
    for (const [src, g] of loops) {
      const level = g.gain.value;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(level, now);
      g.gain.linearRampToValueAtTime(0, end);
      src.stop(end);
    }
  };

  const answer = async (signal: AbortSignal): Promise<void> => {
    if (disposed || signal.aborted) return;
    fadeOutCarry(0.65);
    await prepare();
    if (disposed || signal.aborted) return;
    return new Promise(resolve => {
      const caption = document.createElement('div');
      caption.className = 'credits-scene-subtitles';
      const row = document.createElement('p');
      row.className = 'subtitle radio';
      row.textContent = '[Radio] ' + REPLY.text;
      caption.appendChild(row);
      caption.hidden = true;
      opts.parent.appendChild(caption);

      // Leave an empty beat where the next ping should have been.
      const at = 1.45;
      const end = at + Math.max(REPLY.minDuration, reply?.duration ?? 0);
      const start = performance.now();
      const active: AudioBufferSourceNode[] = [];
      const filters: BiquadFilterNode[] = [];
      const play = (buffer: AudioBuffer, when: number, bus: AudioNode): void => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(bus);
        active.push(src);
        src.start(ctx.currentTime + when);
      };
      if (squelch) play(squelch, at - 0.45, out);
      if (reply) {
        const high = ctx.createBiquadFilter();
        high.type = 'highpass';
        high.frequency.value = 320;
        const low = ctx.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 3200;
        high.connect(low);
        low.connect(voice);
        filters.push(high, low);
        play(reply, at, high);
      }
      const finish = (): void => {
        signal.removeEventListener('abort', finish);
        finishReply = undefined;
        for (const node of active) { node.stop(); node.disconnect(); }
        for (const node of filters) node.disconnect();
        caption.remove();
        cleanupVisual();
        resolve();
      };
      finishReply = finish;
      signal.addEventListener('abort', finish, { once: true });
      const tick = (now: number): void => {
        const t = (now - start) / 1000;
        if (t >= end + 1.15) return finish();
        caption.hidden = t < at || t >= end + 0.25 || (!!reply && !opts.subtitles());
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    });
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
    afterCards: answer,
    carry: {
      start: startCarry,
      fadeOut: fadeOutCarry,
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      loader.abort();
      finishReply?.();
      cleanupVisual();
      ocean = ping = squelch = reply = null;
      if (!fading) for (const src of loops.keys()) src.stop();
    },
  };
}
