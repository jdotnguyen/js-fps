import type { CreditsScene } from '../app/creditsRun.ts';
import data from '../data/episodes/ep04/cinematic/surface_packets.json' with { type: 'json' };

interface Receiver {
  parent: HTMLElement;
  ctx: AudioContext;
  voice: AudioNode;
  ambience: AudioNode;
  baseUrl: string;
  reducedMotion(): boolean;
}

const staticTrack = 'assets/audio/ambience/bed-radio-static.mp3';
const tap = 'assets/audio/ambience/oneshot-phone-speaker.mp3';
const fail = 'assets/audio/cinematic/phone-call-end.mp3';

function paint(g: CanvasRenderingContext2D, t: number, reduced: boolean) {
  const ink = '#dcf5ef';
  const cyan = '#63e1d1';
  const amber = '#ffae68';
  const wash = g.createRadialGradient(520, 320, 25, 520, 320, 810);
  wash.addColorStop(0, '#103039');
  wash.addColorStop(1, '#010508');
  g.fillStyle = wash;
  g.fillRect(0, 0, 1280, 720);
  function label(value: string, x: number, y: number, size = 20, color = ink) {
    g.fillStyle = color;
    g.font = '600 ' + size + 'px Consolas, monospace';
    g.fillText(value, x, y);
  }
  label('SURFACE  /  RX  07', 96, 95, 21, cyan);
  label(data.source, 494, 95);
  label(data.operator, 1002, 95, 20, cyan);
  g.fillStyle = '#427078';
  g.fillRect(96, 117, 1088, 2);
  if (t < 6) {
    const count = reduced ? 7 : Math.min(7, 1 + Math.floor(t * 2.5));
    label('DISTRESS   /   SURFACE RELAY', 96, 202, 24, cyan);
    label('0' + count + ' / 07', 96, 365, 108);
    label(count === 7 ? 'PACKETS RECEIVED' : 'RECEIVING', 690, 354, 34, cyan);
    for (const [i, packet] of data.packets.entries()) {
      const x = 96 + 157 * i;
      g.fillStyle = i < count ? cyan : '#294650';
      g.fillRect(x, 472, 140, 9);
      label(packet.time, x, 535, 22, i < count ? ink : '#588284');
    }
  } else {
    label('TO    JOSH BURRILL', 240, 191, 28, cyan);
    for (const [i, message] of data.earlier.entries()) label(message, 240, 256 + i * 46, 24, '#9bb6b8');
    if (t > 10) {
      g.fillStyle = '#163e47';
      g.fillRect(211, 402, 860, 98);
      label(data.reply, 240, 457, 26);
      label(t < 14 ? 'SENDING…' : data.delivery, 824, 561, 30, t < 14 ? cyan : amber);
    }
  }
  if (!reduced && t > 19) {
    g.fillStyle = 'rgba(0,0,0,' + Math.min(1, t - 19) + ')';
    g.fillRect(0, 0, 1280, 720);
  }
}

/** Post-roll receipt only. The calls stay in Signals and Medbay. */
export function createSurfacePackets(o: Receiver): CreditsScene {
  const { ctx } = o;
  const buffers = new Map<string, AudioBuffer>();
  const loader = new AbortController();
  let prepared: Promise<void> | undefined;
  let bed: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let close: (() => void) | undefined;
  const prepare = () => prepared ??= Promise.all([
    staticTrack, tap, fail,
  ].map(async file => {
    try {
      const response = await fetch(o.baseUrl + file, { signal: loader.signal });
      if (!response.ok) return;
      const buf = await ctx.decodeAudioData(await response.arrayBuffer());
      if (!loader.signal.aborted) buffers.set(file, buf);
    } catch {
      // The receipt and phone display still work without the sound.
    }
  })).then(() => {});

  function start(seconds: number) {
    void prepare().then(() => startReceiver(seconds));
  }
  function startReceiver(seconds: number) {
    const noise = buffers.get(staticTrack);
    if (!noise || bed || loader.signal.aborted) return;
    bed = ctx.createBufferSource();
    bed.buffer = noise;
    bed.loop = true;
    gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.057, ctx.currentTime + seconds);
    bed.connect(gain).connect(o.ambience);
    bed.start();
  }
  function fadeOut(seconds: number) {
    if (!bed || !gain) return;
    const source = bed;
    const volume = gain;
    const now = ctx.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setValueAtTime(volume.gain.value, now);
    volume.gain.linearRampToValueAtTime(0, now + seconds);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
    source.stop(now + seconds);
    bed = undefined;
  }

  async function play(signal: AbortSignal): Promise<void> {
    await prepare();
    if (signal.aborted || loader.signal.aborted) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:black;z-index:12;pointer-events:none';
    const g = canvas.getContext('2d');
    if (!g) return;
    o.parent.appendChild(canvas);
    await new Promise<void>(resolve => {
      const start = performance.now();
      let frame = 0;
      let sent = false, failed = false;
      const active = new Set<AudioBufferSourceNode>();
      function phone(file: string) {
        const buffer = buffers.get(file);
        if (!buffer) return;
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(o.ambience);
        active.add(node);
        node.onended = () => { active.delete(node); node.disconnect(); };
        node.start();
      }
      function finish() {
        signal.removeEventListener('abort', finish);
        cancelAnimationFrame(frame);
        for (const node of active) { node.stop(); node.disconnect(); }
        active.clear();
        canvas.remove();
        close = undefined;
        resolve();
      }
      function render(now: number) {
        const t = (now - start) / 1000;
        if (t >= 20) return finish();
        if (!sent && t >= 10) { sent = true; phone(tap); }
        if (!failed && t >= 14) { failed = true; phone(fail); }
        paint(g!, t, o.reducedMotion());
        frame = requestAnimationFrame(render);
      }
      close = finish;
      signal.addEventListener('abort', finish, { once: true });
      render(start);
    });
  }

  return {
    prepare,
    carry: { start, fadeOut },
    afterCards: play,
    dispose() {
      loader.abort();
      close?.();
      fadeOut(0);
      buffers.clear();
    },
  };
}
