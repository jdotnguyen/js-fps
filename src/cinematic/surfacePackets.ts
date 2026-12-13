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
const take = (id: string) => 'assets/vo/' + id + '.mp3';
type Packet = typeof data.packets[number];

/** Each bar shows the actual peak in that slice of the recovered recording. */
function envelope(clip: AudioBuffer | undefined) {
  const samples = clip?.getChannelData(0);
  const bars = 232;
  return Array.from({ length: bars }, (_, i) => {
    if (!samples) return 0;
    let peak = 0;
    for (let j = Math.floor(i * samples.length / bars); j < (i + 1) * samples.length / bars; j++) {
      peak = Math.max(peak, Math.abs(samples[j]!));
    }
    return Math.sqrt(peak);
  });
}

function paint(g: CanvasRenderingContext2D, index: number, text: string, bars: number[], progress: number, reduced: boolean) {
  const packet = data.packets[index];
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
  for (let i = 0; i < data.packets.length; i++) {
    const x = 96 + 157 * i;
    const active = i === index;
    g.fillStyle = active ? amber : i < index ? cyan : '#294650';
    g.fillRect(x, 581, 143, active ? 7 : 3);
    label('0' + (i + 1) + '   ' + data.packets[i]!.time, x, 622, 19, active ? amber : i < index ? cyan : '#8ca7ac');
  }
  if (packet) {
    label('0' + (index + 1) + '   /   ' + packet.station, 96, 193, 34);
    label('PLAYBACK', 1070, 193, 21, amber);
    const cursor = reduced ? bars.length : bars.length * progress;
    for (let i = 0; i < bars.length; i++) {
      const height = 2 + bars[i]! * 144;
      g.fillStyle = i <= cursor ? cyan : '#48767e';
      g.fillRect(96 + i * 4.69, 309 - height / 2, 3, height);
    }
    if (!reduced) {
      g.fillStyle = amber;
      g.fillRect(96 + progress * 1088, 229, 2, 160);
    }
    label('TRANSCRIPT', 96, 434, 18, cyan);
  } else {
    label('LOCAL COPY SAVED    /    07 OF 07', 96, 193, 27, cyan);
    label('TO    JOSH BURRILL', 96, 305, 32);
    if (progress > 0.54) label(data.delivery, 96, 524, 23, amber);
  }
  let row = '';
  let y = packet ? 477 : 389;
  g.font = '600 27px Consolas, monospace';
  for (const word of text.split(' ')) {
    if (g.measureText(row + word).width > 1075) {
      label(row, 96, y, 27);
      y += 34;
      row = '';
    }
    row += word + ' ';
  }
  label(row, 96, y, 27);
  g.fillStyle = 'rgba(0,0,0,.08)';
  for (let y = 0; y < 720; y += 4) g.fillRect(0, y, 1280, 1);
}

/** An interrupted roll. The receiver survives the game teardown and uses the menu mix. */
export function createSurfacePackets(o: Receiver): CreditsScene {
  const { ctx } = o;
  const buffers = new Map<string, AudioBuffer>();
  const loader = new AbortController();
  let prepared: Promise<void> | undefined;
  let bed: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let close: (() => void) | undefined;
  const prepare = () => prepared ??= Promise.all([
    staticTrack,
    ...data.packets.flatMap(p => p.tail ? [take(p.audio), take(p.tail)] : [take(p.audio)]),
  ].map(async file => {
    try {
      const response = await fetch(o.baseUrl + file, { signal: loader.signal });
      if (!response.ok) return;
      const buf = await ctx.decodeAudioData(await response.arrayBuffer());
      if (!loader.signal.aborted) buffers.set(file, buf);
    } catch {
      // A missing recording still has its transcript, and never strands the roll.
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
    const cuts = data.packets.flatMap((p: Packet, index) => {
      const lines = [{ index, file: p.audio, text: p.transcript }];
      if (p.tail && p.second) lines.push({ index, file: p.tail, text: p.second });
      return lines;
    });
    cuts.push({ index: data.packets.length, file: '', text: data.reply });
    return new Promise<void>(resolve => {
      let voice: AudioBufferSourceNode | undefined;
      let frame = 0;
      function finish() {
        signal.removeEventListener('abort', finish);
        cancelAnimationFrame(frame);
        voice?.stop();
        voice?.disconnect();
        canvas.remove();
        close = undefined;
        resolve();
      }
      close = finish;
      signal.addEventListener('abort', finish, { once: true });

      function next() {
        const cut = cuts.shift();
        if (!cut) return finish();
        const clip = buffers.get(take(cut.file));
        const bars = envelope(clip);
        const seconds = Math.max(clip?.duration ?? 0, cut.file ? Math.max(2.4, cut.text.length / 20) : 5.8);
        const start = performance.now();
        if (clip) {
          const source = ctx.createBufferSource();
          source.buffer = clip;
          const filter = ctx.createBiquadFilter();
          filter.type = 'highpass';
          filter.frequency.value = 320;
          source.connect(filter).connect(o.voice);
          source.onended = () => {
            source.disconnect();
            filter.disconnect();
            if (voice === source) voice = undefined;
          };
          voice = source;
          source.start();
        }
        function render(now: number) {
          const elapsed = (now - start) / 1000;
          if (elapsed > seconds + 0.6 && (!voice || ctx.state !== 'running')) {
            voice?.stop();
            voice = undefined;
            return next();
          }
          paint(g!, cut!.index, cut!.text, bars, Math.min(1, elapsed / (clip?.duration || seconds)), o.reducedMotion());
          frame = requestAnimationFrame(render);
        }
        render(start);
      }
      next();
    });
  }

  return {
    prepare,
    carry: { start, fadeOut },
    midRoll: { at: 0.36, play },
    dispose() {
      loader.abort();
      close?.();
      fadeOut(0);
      buffers.clear();
    },
  };
}
