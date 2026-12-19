/**
 * Episode 5's credits picture, the last shift (docs/ep05-story.md): Kessler's crew alive in snapshots beside the roll over
 * a shift's murmur, thinning out until only the hydrophone is left; after the roll, three knocks, four in reply, silence.
 */
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { Rng } from '../core/rng.ts';
import type { CreditsRollPicture } from './credits.ts';

export interface LastShiftOptions {
  /** The canvas goes in `parent` just before `before` (the overlay's stage): over the visor, under the roll. */
  parent: HTMLElement;
  before: Element;
  /** Where its sound plays; null plays it silent (the captions still show). */
  audio: { ctx: BaseAudioContext; out: AudioNode } | null;
  reducedMotion: () => boolean;
}

type Place = 'lockers' | 'mess' | 'workshop' | 'desk' | 'door' | 'party' | 'lab' | 'platform';
/** One snapshot: where, its handwritten caption, how many are in it, and what is overheard while it shows. */
interface Shot { place: Place; caption: string; people: number; heard?: string }

const SHOTS: readonly Shot[] = [
  { place: 'lockers', caption: 'Lockers · 05:50', people: 5, heard: '“Who\'s had my boots? These are a nine.”' },
  { place: 'mess', caption: 'Coffee (allegedly)', people: 4, heard: '“That\'s yesterday\'s pot, Colm. I can taste it.”' },
  { place: 'workshop', caption: 'Frank · tool crib', people: 2, heard: '“Who\'s got my nineteen? It was right here.” — Frank' },
  { place: 'desk', caption: 'Evan, nights', people: 1, heard: '“Night lot have had the biscuits again.” — Evan' },
  { place: 'door', caption: 'Dr Ward · Lab 2', people: 2, heard: '“Hold the door? Thank you.” — Helen' },
  { place: 'party', caption: 'Frank · 40!', people: 7, heard: '“Forty, Frank! Come on, speech!”' },
  { place: 'lab', caption: 'Borehole 4 · 37 hrs', people: 1 },
  { place: 'desk', caption: 'Hydrophone 2', people: 1 },
  { place: 'platform', caption: '06:00 · crew change', people: 3 },
];

/** Shot `i` shows from `start(i)` to `start(i + 2)` of the roll's way: further apart as it goes, so the pictures thin out. */
const start = (i: number): number => 0.02 + 0.78 * Math.pow(i / SHOTS.length, 1.3);
const until = (i: number): number => (i + 2 < SHOTS.length ? start(i + 2) : 0.86);
/** The ending, in seconds after the roll has run out; the trace shows `SPAN` seconds across the screen. */
const [NEAR, FAR] = [[2, 2.55, 3.1], [5.3, 5.95, 6.6, 7.25]];
const [SILENT_AT, GONE_AT, ENDS_AT, SPAN] = [8.6, 11, 13, 6];
/** A print, and the picture on it. */
const [PW, PH, IW, IH] = [512, 412, 476, 320];
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
type Rect = readonly [fill: string, x: number, y: number, w: number, h: number];
const rows = (n: number, f: (i: number) => Rect[]): Rect[] => Array.from({ length: n }, (_, i) => f(i)).flat();
const MESS: Rect[] = [['#e8d9a8', 60, 22, 120, 7], ['#e8d9a8', 300, 22, 120, 7], ['#7a6a50', 0, 240, IW, 30], ...rows(7, (i) => [['#eee8d6', 30 + i * 64, 228, 12, 14]])];
/** Each room behind the people, in a few blocks. */
const SETS: Readonly<Record<Place, readonly Rect[]>> = {
  lockers: [...rows(9, (i) => [['#5d6a66', i * 54, 30, 50, 220], ['#00000044', i * 54 + 17, 48, 16, 3], ['#00000044', i * 54 + 17, 56, 16, 3]]), ['#6b5a40', 0, 224, IW, 14]],
  mess: MESS,
  workshop: [['#7c6f55', 20, 24, IW - 40, 150], ...rows(14, (i) => [['#2a2722', 38 + i * 30, 46 + (i % 3) * 9, 5, 60 + ((i * 37) % 50)]]), ['#4a4a44', 0, 232, IW, 24]],
  desk: [['#26302e', 250, 70, 190, 120], ['#0d1a14', 260, 80, 170, 100], ['#4a4a44', 180, 196, IW, 22]],
  door: [['#596560', 150, 20, 180, 270], ['#38403d', 166, 36, 148, 254], ['#d8e8e0', 216, 74, 48, 52]],
  party: [...MESS, ...rows(12, (i) => [[['#c0503a', '#e3b341', '#4f7fa0'][i % 3]!, i * 40 + 5, 10 + (i % 2) * 4, 30, 16]]), ['#e3dcc4', 148, 56, 180, 40], ['#efe6d0', 200, 222, 76, 20]],
  lab: [['#c7ccc4', 330, 30, 110, 220], ['#9aa29c', 336, 40, 98, 200], ['#5a5e58', 0, 220, IW, 22], ['#ffc47866', 190, 140, 100, 100], ['#e6efe8', 222, 160, 36, 58]],
  platform: [['#050606', 20, 96, 200, 150], ['#1c1a14', 290, 50, 150, 40], ['#c9a640', 0, 246, IW, 6], ['#5b4630', 270, 256, 38, 30], ['#5b4630', 320, 262, 30, 24], ['#5b4630', 400, 256, 38, 30]],
};
const smooth = (a: number, b: number, x: number): number => ((k) => k * k * (3 - 2 * k))(Math.min(1, Math.max(0, (x - a) / (b - a))));
/** A knock on the trace, `d` seconds after it. */
const packet = (d: number): number => (d < 0 ? 0 : Math.exp(-d * 7) * Math.sin(d * Math.PI * 12));
/** `grad` running evenly through `colors`. */
const stops = (grad: CanvasGradient, ...colors: string[]): CanvasGradient => (colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c)), grad);

/** Someone from the chest up: shoulders, face, hair. */
function figure(g: CanvasRenderingContext2D, x: number, y: number, s: number, rng: Rng): void {
  const pick = (list: string): string => list.split(' ')[Math.floor(rng.next() * list.split(' ').length)]!;
  const [cloth, skin, hair] = ['#3d5560 #6b5a40 #48604c #7a4a3a #c9c3ae #9a7a35 #31404f', '#d5ab8c #c4906f #a8735a #8a5a42 #66412f', '#1d1613 #33231a #5b3c24 #8a6436 #6e6a64'].map(pick) as [string, string, string];
  for (const [fill, dy, rx, ry, from] of [[cloth, 0, 46, 96, Math.PI], [skin, 124, 21, 27, 0], [hair, 136, 23, 17, Math.PI]] as const) {
    Object.assign(g, { fillStyle: fill }).beginPath();
    g.ellipse(x, y - dy * s, rx * s, ry * s, 0, from, Math.PI * 2);
    g.fill();
  }
}

function paint(shot: Shot, index: number): HTMLCanvasElement {
  const c = Object.assign(document.createElement('canvas'), { width: PW, height: PH });
  const g = c.getContext('2d');
  if (!g) return c;
  const rng = new Rng(`last-shift-${index}`);
  const fill = (style: string | CanvasGradient, x = 0, y = 0, w = IW, h = IH): void => Object.assign(g, { fillStyle: style }).fillRect(x, y, w, h);
  const radial = (x: number, y: number, r0: number, r1: number, ...colors: string[]): CanvasGradient => stops(g.createRadialGradient(x, y, r0, IW / 2, IH / 2, r1), ...colors);
  fill('#ece3cf', 0, 0, PW, PH);
  g.save();
  g.translate(18, 18);
  g.rect(0, 0, IW, IH);
  g.clip();
  g.filter = 'blur(0.8px)';
  fill(shot.place === 'platform' ? '#2c2e2a' : '#77745f');
  for (const rect of [['#2a2925', 0, IH * 0.78, IW, IH] as const, ...SETS[shot.place]]) fill(...rect);
  // What blocks cannot draw: the desk's trace, the banner and the departure board.
  Object.assign(g, { strokeStyle: '#8fe0a0', textAlign: 'center', font: `bold 26px ${MONO}`, fillStyle: shot.place === 'party' ? '#7a2e22' : '#f2a640' });
  if (shot.place === 'party' || shot.place === 'platform') g.fillText(shot.place === 'party' ? 'HAPPY 40TH' : '06:00 KD', shot.place === 'party' ? 238 : 365, shot.place === 'party' ? 85 : 78);
  g.beginPath();
  for (let x = 0; x <= 170 && shot.place === 'desk'; x += 4) g.lineTo(260 + x, 130 + Math.sin(x * 0.4) * (x > 96 && x < 128 ? 26 : 3));
  g.stroke();
  for (let k = 0; k < shot.people; k++) {
    const x = shot.people === 1 ? 140 : (IW * (k + 0.5)) / shot.people + (rng.next() - 0.5) * 24;
    figure(g, x, IH + 8 + rng.next() * 24, 0.85 + rng.next() * 0.35, rng);
  }
  // An old print: sepia, a light leak, the vignette and grain.
  Object.assign(g, { filter: 'none', globalCompositeOperation: 'multiply' });
  fill('#d8b88a');
  g.globalCompositeOperation = 'screen';
  fill(radial(IW * rng.next(), 0, 0, IW * 0.7, 'rgba(255, 150, 70, 0.32)', 'rgba(255, 150, 70, 0)'));
  g.globalCompositeOperation = 'source-over';
  fill(radial(IW / 2, IH / 2, IH * 0.35, IW * 0.65, 'rgba(20, 12, 6, 0)', 'rgba(20, 12, 6, 0.55)'));
  for (let i = 0; i < 2200; i++) fill(rng.next() < 0.5 ? '#160d0540' : '#fff0d030', rng.next() * IW, rng.next() * IH, 1.4, 1.4);
  g.restore();
  Object.assign(g, { fillStyle: '#2b2a36', textAlign: 'left', font: '30px "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive' }).fillText(shot.caption, 34, 384, IW - 30);
  return c;
}

interface Sound { ctx: BaseAudioContext; master: GainNode; murmur: GainNode; hiss: GainNode; knocks: AudioBuffer[]; sources: AudioBufferSourceNode[] }

class LastShift implements CreditsRollPicture {
  private readonly canvas = Object.assign(document.createElement('canvas'), { className: 'credits-visor', ariaHidden: 'true' });
  private readonly photos = new Map<number, HTMLCanvasElement>();
  private readonly loading = new AbortController();
  private readonly sound: Sound | null = null;
  /** The levels last asked of the murmur and the hiss, so a frame does not queue a change it has already made. */
  private readonly asked = [-1, -1];
  private t = 0;
  private endedAt: number | null = null;
  private disposed = false;
  private readonly opts: LastShiftOptions;

  constructor(opts: LastShiftOptions) {
    this.opts = opts;
    opts.parent.insertBefore(this.canvas, opts.before);
    if (!opts.audio) return;
    const { ctx, out } = opts.audio;
    const [master, murmur, hiss] = [new GainNode(ctx), new GainNode(ctx, { gain: 0 }), new GainNode(ctx, { gain: 0 })] as const;
    murmur.connect(master).connect(out);
    hiss.connect(master);
    this.sound = { ctx, master, murmur, hiss, knocks: [], sources: [] };
    // The shift's murmur rises under the headline cards; the hydrophone's hiss waits for the roll to thin out.
    this.level([0.45, 0], 2.5);
    void this.decode('ambCommons').then((buf) => this.play(buf, murmur, true));
    void this.decode('coldOpenStatic').then((buf) => this.play(buf, hiss, true));
    for (const n of [0, 1]) void this.decode('metalKnock', n).then((buf) => void (buf && this.sound?.knocks.push(buf)));
  }

  /** A sample decoded, or null once it failed or the credits closed. */
  private decode(name: 'ambCommons' | 'coldOpenStatic' | 'metalKnock', n = 0): Promise<AudioBuffer | null> {
    const entry: string | readonly string[] = SAMPLE_URLS[name];
    return fetch(import.meta.env.BASE_URL + (typeof entry === 'string' ? entry : entry[n]!), { signal: this.loading.signal })
      .then(async (res) => this.sound!.ctx.decodeAudioData(await res.arrayBuffer()))
      .catch((err: unknown) => {
        if (!this.disposed) console.warn('[credits] last shift sound skipped', err);
        return null;
      });
  }

  /** Play `buffer` into `to` at `at` on the audio clock (at once by default). */
  private play(buffer: AudioBuffer | null | undefined, to: AudioNode, loop = false, at = 0, playbackRate = 1): void {
    if (!this.sound || !buffer || this.disposed) return;
    const src = new AudioBufferSourceNode(this.sound.ctx, { buffer, loop, playbackRate });
    src.connect(to);
    src.start(at);
    this.sound.sources.push(src);
  }

  /** Move the murmur and the hiss towards `values`. */
  private level(values: readonly number[], seconds: number): void {
    values.forEach((v, i) => {
      if (!this.sound || Math.abs(this.asked[i]! - v) < 0.005) return;
      this.asked[i] = v;
      (i ? this.sound.hiss : this.sound.murmur).gain.setTargetAtTime(v, this.sound.ctx.currentTime, seconds);
    });
  }

  frame(p: number, dt: number): void {
    this.t += dt;
    const end = this.endedAt === null ? null : performance.now() / 1000 - this.endedAt;
    if (this.sound && end === null) this.level([0.45 * (1 - smooth(0.45, 0.8, p)), 0.3 * smooth(0.55, 0.9, p)], 0.7);
    this.draw(p, end);
  }

  finish(signal: AbortSignal): Promise<void> {
    this.endedAt = performance.now() / 1000;
    const s = this.sound;
    if (s) {
      const now = s.ctx.currentTime;
      s.murmur.gain.setTargetAtTime(0, now, 0.3);
      s.hiss.gain.setTargetAtTime(0.34, now, 0.3);
      s.hiss.gain.setTargetAtTime(0, now + SILENT_AT, 0.15);
      // Three close by; four answer from deeper down, duller and quieter.
      const deep = new BiquadFilterNode(s.ctx, { type: 'lowpass', frequency: 480 });
      deep.connect(new GainNode(s.ctx, { gain: 0.55 })).connect(s.master);
      NEAR.forEach((at, i) => this.play(s.knocks[i % 2] ?? s.knocks[0], s.master, false, now + at, 0.95));
      FAR.forEach((at, i) => this.play(s.knocks[i % 2] ?? s.knocks[0], deep, false, now + at, 0.68));
    }
    return new Promise((resolve) => {
      const id = setTimeout(resolve, ENDS_AT * 1000);
      signal.addEventListener('abort', () => void (clearTimeout(id), resolve()), { once: true });
    });
  }

  private draw(p: number, end: number | null): void {
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const [w, h] = [this.opts.parent.clientWidth || innerWidth, this.opts.parent.clientHeight || innerHeight];
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(h * dpr))];
    if (this.canvas.width !== cw || this.canvas.height !== ch) Object.assign(this.canvas, { width: cw, height: ch });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Opaque over the visor, with the warm light of the shift, gone by the time only the hydrophone is left.
    Object.assign(g, { fillStyle: '#04080b' }).fillRect(0, 0, w, h);
    const warm = stops(g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.6), `rgba(150, 104, 52, ${(0.1 * (1 - smooth(0.5, 0.9, p))).toFixed(3)})`, 'rgba(5, 9, 12, 0)');
    Object.assign(g, { fillStyle: warm }).fillRect(0, 0, w, h);
    const still = this.opts.reducedMotion();
    const side = (w - Math.min(740, w * 0.88)) / 2;
    // Beside the roll where there is room; faint behind it on a narrow screen.
    const wide = side >= 200;
    SHOTS.forEach((shot, i) => {
      const k = (p - start(i)) / (until(i) - start(i));
      if (k < 0 || k > 1) return;
      const alpha = smooth(0, 0.18, k) * (1 - smooth(0.82, 1, k)) * (1 - (0.35 * i) / SHOTS.length);
      let photo = this.photos.get(i);
      if (!photo) this.photos.set(i, (photo = paint(shot, i)));
      const size = (wide ? Math.min(side * 0.8, h * 0.46, 440) : Math.min(w * 0.7, 420)) * (1 - (0.22 * i) / SHOTS.length);
      const sc = (size / PW) * (still ? 1 : 1 + 0.05 * k);
      const x = wide ? (i % 2 === 0 ? side / 2 : w - side / 2) : w / 2;
      const y = h * (still ? 0.5 : 0.62 - 0.22 * k);
      g.save();
      Object.assign(g, { globalAlpha: alpha * (wide ? 1 : 0.2), shadowColor: 'rgba(0, 0, 0, 0.65)', shadowBlur: 26, shadowOffsetY: 8 });
      g.translate(x, y);
      g.rotate((((i * 7919) % 13) / 13 - 0.5) * 0.12);
      g.drawImage(photo, (-PW / 2) * sc, (-PH / 2) * sc, PW * sc, PH * sc);
      Object.assign(g, { shadowColor: 'transparent', fillStyle: 'rgba(232, 222, 192, 0.5)' }).fillRect(-46 * sc, (-PH / 2 - 12) * sc, 92 * sc, 26 * sc);
      g.restore();
      if (!shot.heard || !wide) return;
      const heard = { globalAlpha: alpha * smooth(0.2, 0.35, k) * 0.8, fillStyle: '#e9dcc0', font: `italic 14px ${MONO}`, textAlign: 'center' };
      Object.assign(g, heard).fillText(shot.heard, x, y + (PH / 2) * sc + 34, side * 0.92);
      g.globalAlpha = 1;
    });
    this.trace(g, w, h, p, end);
  }

  /** The hydrophone, scrolling right to left with now at the right edge; flat once it has gone silent. */
  private trace(g: CanvasRenderingContext2D, w: number, h: number, p: number, end: number | null): void {
    const show = end === null ? 0.75 * smooth(0.45, 0.9, p) : 0.85 * (1 - smooth(GONE_AT, GONE_AT + 1.5, end));
    if (show <= 0.01) return;
    const y = h * (0.9 - 0.36 * (end === null ? 0 : smooth(0, 1.8, end)));
    const [x0, x1] = [w * 0.14, w * 0.86];
    const hush = end === null ? 1 : 1 - smooth(SILENT_AT, SILENT_AT + 0.8, end);
    g.save();
    Object.assign(g, { globalAlpha: show, strokeStyle: '#cfe8f0', fillStyle: '#cfe8f0', lineWidth: 1.4, shadowColor: 'rgba(160, 200, 255, 0.6)', shadowBlur: 8 });
    g.beginPath();
    for (let n = 0; n <= 240; n++) {
      const u = n / 240;
      const at = (end ?? -SPAN) - (1 - u) * SPAN;
      const tt = this.t - (1 - u) * SPAN;
      let v = (Math.sin(tt * 37.1) * 0.5 + Math.sin(tt * 61.7 + 1.3) * 0.3 + Math.sin(tt * 13.3) * 0.2) * 0.012 * h * hush;
      for (const k of NEAR) v += packet(at - k) * 0.12 * h;
      for (const k of FAR) v += packet(at - k) * 0.05 * h;
      g.lineTo(x0 + u * (x1 - x0), y - v);
    }
    g.stroke();
    Object.assign(g, { shadowBlur: 0, font: `11px ${MONO}`, textAlign: 'left' }).fillText('HYDROPHONE 2 · KESSLER DEEP', x0, y + 24);
    g.fillText('LIVE', x1 - 30, y + 24);
    Object.assign(g, { textAlign: 'center', font: `13px ${MONO}` });
    for (const [text, from, to] of end === null ? [] : ([['[ three knocks ]', 2, 4.8], ['[ four knocks answer, from deeper down ]', 5.3, 9.2]] as const)) {
      g.globalAlpha = show * smooth(from, from + 0.3, end!) * (1 - smooth(to - 0.4, to, end!));
      g.fillText(text, w / 2, y - h * 0.17);
    }
    Object.assign(g, { globalAlpha: show, fillStyle: '#e0533f' }).fillRect(x1 - 42, y + 16, 6, 6);
    g.restore();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loading.abort();
    // Every source listed has been started, so each can be stopped.
    for (const src of this.sound?.sources ?? []) src.stop();
    this.sound?.master.disconnect();
    for (const c of this.photos.values()) c.width = 0;
    this.photos.clear();
    this.canvas.remove();
  }
}

/** The `last_shift` roll picture for one showing of the credits. */
export function createLastShift(opts: LastShiftOptions): CreditsRollPicture {
  return new LastShift(opts);
}
