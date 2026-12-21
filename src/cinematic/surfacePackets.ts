import type { CreditsScene } from '../app/creditsRun.ts';
import data from '../data/episodes/ep04/cinematic/surface_packets.json' with { type: 'json' };

type Daylight = Awaited<ReturnType<typeof import('./roadDaylight.ts').prepareDaylight>>;
interface Receiver {
  sessionGone?: () => Promise<void>;
  evening?: import('../game/eveningResult.ts').EveningResult | undefined;
  parent: HTMLElement;
  ctx: AudioContext;
  voice: AudioNode;
  ambience: AudioNode;
  baseUrl: string;
  reducedMotion(): boolean;
}

const staticTrack = 'assets/audio/ambience/bed-radio-static.mp3';
const feed = 'assets/audio/ambience/oneshot-relay-click-1.mp3';
const tap = 'assets/audio/ambience/oneshot-phone-speaker.mp3';
const fail = 'assets/audio/cinematic/phone-call-end.mp3';

function paint(g: CanvasRenderingContext2D, t: number, reduced: boolean, daylight?: Daylight) {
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
  if (t < 7) {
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
    label('TO    JOSH BURRILL', 96, 185, 26, cyan);
    if (daylight) g.drawImage(daylight.portrait, 817, 166, 364, 228);
    const earlier = [data.earlier[0]!,data.earlier[1]!, '10 missed calls', data.earlier[2]!];
    for (const [i,message] of earlier.entries()) {
      label(['21:48','21:53','23:21','23:30'][i]!,96,248+i*42,21,cyan);
      label(message,190,248+i*42,23,'#c6d7d9');
    }
    label('06:12',96,441,21,cyan);
    label(data.warning.slice(0,data.warning.indexOf('you said')),190,441,23);
    label(data.warning.slice(data.warning.indexOf('you said')),190,478,23,amber);
    if (t >= 16) {
      g.fillStyle = '#163e47';
      g.fillRect(106, 519, 1070, 78);
      label(data.reply, 149, 566, 26);
      label(t < 20 ? 'SENDING…' : data.delivery, 927, 652, 30, t < 20 ? cyan : amber);
    }
  }
  if (!reduced && t > 23) {
    g.fillStyle = 'rgba(0,0,0,' + Math.min(1, t - 23) + ')';
    g.fillRect(0, 0, 1280, 720);
  }
}

/** Post-roll receipt only. The calls stay in Signals and Medbay. */
export function createSurfacePackets(o: Receiver): CreditsScene {
  const { ctx } = o;
  const buffers = new Map<string, AudioBuffer>();
  const loader = new AbortController();
  let prepared: Promise<void> | undefined;
  let daylight: Daylight | undefined;
  // Prepare in parallel with the roll. The session may still own its renderer during the lift.
  if (o.sessionGone) void o.sessionGone().then(async () => {
    if (loader.signal.aborted) return;
    const {prepareDaylight} = await import('./roadDaylight.ts');
    const stills = await prepareDaylight(o.evening,loader.signal);
    if (!loader.signal.aborted) daylight = stills;
  }).catch(error => { if (!loader.signal.aborted) console.warn('Daylight set unavailable',error); });
  let bed: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let close: (() => void) | undefined;
  const prepare = () => prepared ??= Promise.all([
    staticTrack, tap, feed, fail,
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
      const shots = daylight;
      let sent = false, failed = false, feeder = false;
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
        const receipt = t - (shots ? 6 : 0);
        if (receipt >= 24) return finish();
        if (!sent && receipt >= 16) { sent = true; phone(tap); }
        if (!feeder && receipt >= 18) { feeder = true; phone(feed); }
        if (!failed && receipt >= 20) { failed = true; phone(fail); }
        if (shots && receipt < 0) {
          const shot = shots.view(t, o.reducedMotion());
          g!.drawImage(shot,0,0,1280,720);
        } else paint(g!, receipt, o.reducedMotion(), shots);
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
      daylight = undefined;
    },
  };
}
