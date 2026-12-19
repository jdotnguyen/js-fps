/**
 * Web Audio side of dialogue (spec voice-playback): plays recorded VO files when loaded (falling back
 * to procedural emotes) through one of three channels:
 *   local: HRTF PannerNode at the speaker's head (or centred if no position) + room reverb send.
 *   radio: band-pass 300-3400 Hz -> waveshaper -> compressor, squelch clicks, static bed.
 *   pa: a filtered wall speaker with a fixed grille position and a light room reflection.
 * Output goes to its own gain node, which the game connects to the engine's `voice` bus
 * (spec: openspec/specs/voice-playback, openspec/specs/audio-mix).
 */
import { Rng } from '../core/rng.ts';
import { yieldIdle } from '../core/yieldFrame.ts';
import { Biquad, fadeEdges, makeBuf, normalize, white, type Buf } from '../audio/dsp.ts';
import type { AudioEngine } from '../audio/engine.ts';
import { loudnessEnvelope } from '../audio/loudness.ts';
import { audioUrls, type DialogueLine, type Emote } from '../data/types/dialogue.ts';
import type { PlayRequest, VoicePlayback, VoicePlayer } from './speech.ts';
import { renderUtterance } from './vocalSynth.ts';
import { LOCAL_VOICE_REF_M, LOCAL_VOICE_ROLLOFF, MAX_PROJECTION_GAIN } from './projection.ts';

/** Low-pass cutoff for a voice with nothing in the way: effectively open. */
const OPEN_CUTOFF_HZ = 20000;
/** Time constant for propagation changes (gain and tone); settles in about 80 ms. */
const HEAR_RAMP_S = 0.027;

/** The part of AudioEngine dialogue needs. */
export interface AudioOut {
  readonly ctx: AudioContext;
  /** Where dialogue goes: the engine's `voice` bus in the game (or master in debug pages). */
  readonly master: AudioNode;
  /** Optional shared room reverb bus so local voices sit inside the current room. */
  readonly reverbIn?: AudioNode;
  /** The engine, when it can be held (game-pause): stops are then immediate, and leaving the moment drops the voices. */
  readonly hold?: Pick<AudioEngine, 'held' | 'track'>;
}

/** Short radio squelch: a click and a burst of filtered noise. */
export function renderSquelch(sr: number, rng: Rng): Buf {
  const out = makeBuf(sr, 0.09);
  const noise = white(rng);
  const bp = new Biquad('bandpass', 2200, 1.2, sr);
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const click = t < 0.002 ? 1 - t / 0.002 : 0;
    out[i] = click * 0.8 + bp.process(noise()) * Math.exp(-t / 0.025) * 1.5;
  }
  fadeEdges(out, sr, 0.0005, 0.01);
  return normalize(out, 0.5);
}

/** Two seconds of looping comms static. */
export function renderStatic(sr: number, rng: Rng): Buf {
  const out = makeBuf(sr, 2);
  const noise = white(rng);
  const crackle = rng.fork('crackle');
  const bp = new Biquad('bandpass', 1800, 0.6, sr);
  for (let i = 0; i < out.length; i++) {
    const pop = crackle.next() < 0.0008 ? crackle.range(-1, 1) * 4 : 0;
    out[i] = bp.process(noise() + pop);
  }
  // Crossfade the ends so the loop is seamless.
  const f = Math.round(sr * 0.05);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    out[i] = out[i]! * k + out[out.length - f + i]! * (1 - k);
  }
  return normalize(out.subarray(0, out.length - f).slice(), 0.5);
}

/** The static bed's level under a key-up, where a spoken line has it at 0.05 under its voice (tuned by ear). */
const KEY_UP_BED = 0.14;
/** The opening and closing squelch's level into the radio chain. */
const SQUELCH_LEVEL = 0.6;

/** The radio colour: the player's own is full band; a speaker in the room (`handset`) is narrower. */
const OWN_RADIO_BAND = { low: 300, high: 3400 };
const HANDSET_BAND = { low: 450, high: 2800 };
/**
 * A handset's level after its radio chain. The chain itself adds about 3-4 dB, so these put a console's speaker at the
 * level of the voice as recorded, and a handheld on someone's chest at about half of it.
 */
const HANDSET_LEVEL = { handheld: 0.38, speaker: 0.65 } as const;

/** Band limits, a nasal peak, overdrive and compression into `out`. Sound goes in at the first node. */
function radioNodes(ctx: BaseAudioContext, band: { low: number; high: number }, out: AudioNode): AudioNode[] {
  const nodes: AudioNode[] = [
    new BiquadFilterNode(ctx, { type: 'highpass', frequency: band.low, Q: 0.7 }),
    new BiquadFilterNode(ctx, { type: 'lowpass', frequency: band.high, Q: 0.7 }),
    new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1600, Q: 1, gain: 4 }),
    new WaveShaperNode(ctx, { curve: radioCurve(3), oversample: '2x' }),
    new DynamicsCompressorNode(ctx, { threshold: -22, knee: 4, ratio: 6, attack: 0.003, release: 0.12 }),
    new GainNode(ctx, { gain: 1.3 }),
  ];
  nodes.reduce((a, b) => a.connect(b)).connect(out);
  return nodes;
}

/** Stop a source now and cut it from the graph. */
function silence(source: AudioBufferSourceNode): void {
  try {
    source.stop();
  } catch {
    /* already ended */
  }
  source.disconnect();
}

function radioCurve(drive = 3): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(n);
  const k = Math.max(0.5, drive);
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}

export interface WebAudioVoiceOptions {
  /** Voice level relative to master. */
  gain?: number;
  /** Room reverb send level for local voices (0..1). */
  reverbSend?: number;
  /** Base URL prefix for recorded VO paths. Defaults to Vite BASE_URL or '/'. */
  baseUrl?: string;
}

export class WebAudioVoicePlayer implements VoicePlayer {
  readonly output: GainNode;
  private readonly ctx: AudioContext;
  private readonly reverbIn: AudioNode | null;
  private readonly hold: AudioOut['hold'] | null;
  private readonly reverbSend: number;
  private readonly baseUrl: string;
  private readonly radioIn: GainNode;
  private readonly radioBed: GainNode;
  private readonly cache = new Map<string, AudioBuffer>();
  private readonly recorded = new Map<string, AudioBuffer>();
  private readonly pending = new Map<string, Promise<AudioBuffer | null>>();
  private readonly lastVariant = new Map<string, string>();
  private readonly squelch: AudioBuffer;
  private readonly staticBuf: AudioBuffer;
  private disposed = false;
  /** Live intercom inputs for a speaker position (voice-playback: Voices on a live intercom). */
  private intercomTap: ((p: { x: number; y: number; z: number }) => AudioNode[]) | null = null;

  constructor(out: AudioOut, opts: WebAudioVoiceOptions = {}) {
    this.ctx = out.ctx;
    this.reverbIn = out.reverbIn ?? null;
    this.hold = out.hold ?? null;
    this.reverbSend = opts.reverbSend ?? 0.16;
    const viteBase = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL;
    this.baseUrl = opts.baseUrl ?? viteBase ?? '/';
    const ctx = this.ctx;
    this.output = new GainNode(ctx, { gain: opts.gain ?? 1 });
    this.output.connect(out.master);

    // Radio chain, shared by every radio line.
    this.radioIn = new GainNode(ctx, { gain: 1 });
    const first = radioNodes(ctx, OWN_RADIO_BAND, this.output)[0]!;
    this.radioIn.connect(first);
    this.radioBed = new GainNode(ctx, { gain: 1 });
    this.radioBed.connect(first);

    this.squelch = this.toBuffer(renderSquelch(ctx.sampleRate, new Rng('squelch')));
    this.staticBuf = this.toBuffer(renderStatic(ctx.sampleRate, new Rng('static')));
  }

  /** Where live intercoms take local voices from; the game passes the engine's `intercomInputs`. */
  setIntercomTap(fn: ((p: { x: number; y: number; z: number }) => AudioNode[]) | null): void {
    this.intercomTap = fn;
  }

  /** Pre-render procedural buffers for lines (call during loading, spread over idle time). */
  prewarm(reqs: Iterable<Omit<PlayRequest, 'at'>>): void {
    for (const r of reqs) {
      if (!r.line.audio) this.buffer(r);
    }
  }

  /**
   * Fetch and decode recorded VO files referenced by `lines`, optionally prioritizing matching lines
   * and throttling concurrency with idle yields so decoding does not stutter active gameplay.
   */
  async loadLines(
    lines: Iterable<DialogueLine>,
    opts: number | { concurrency?: number; idle?: boolean; priority?: (line: DialogueLine) => boolean } = 2,
  ): Promise<number> {
    const cfg = typeof opts === 'number' ? { concurrency: opts, idle: false } : opts;
    const concurrency = Math.max(1, cfg.concurrency ?? 2);
    const useIdle = cfg.idle ?? typeof opts !== 'number';
    const allLines = [...lines];
    const ordered = cfg.priority
      ? [...allLines.filter(cfg.priority), ...allLines.filter((l) => !cfg.priority!(l))]
      : allLines;
    const urls = [...new Set(ordered.flatMap((l) => audioUrls(l.audio)))];
    let loaded = 0;
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < urls.length && !this.disposed) {
        const url = urls[next++]!;
        const buf = await this.loadAudio(url);
        if (buf) loaded++;
        if (useIdle && !this.disposed) await yieldIdle();
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, urls.length)) }, () => worker()));
    return loaded;
  }

  /** True if at least one recorded VO clip for this line is decoded and ready. */
  hasRecorded(line: DialogueLine): boolean {
    return audioUrls(line.audio).some((u) => this.recorded.has(u));
  }

  /** Decoded AudioBuffer for a loaded VO clip URL, if present (used by debug audition tools). */
  recordedBuffer(url: string): AudioBuffer | undefined {
    return this.recorded.get(url);
  }

  /** Audition a fragment of a decoded radio take, through the same filter as the full line. */
  radioExcerpt(line: DialogueLine, offset: number, duration: number): (() => void) | undefined {
    const clip = this.pickRecorded(line);
    if (!clip || this.disposed || offset < 0 || duration <= 0 || offset + duration > clip.duration) return;
    const source = new AudioBufferSourceNode(this.ctx, { buffer: clip });
    const envelope = new GainNode(this.ctx, { gain: 0 });
    const start = this.ctx.currentTime;
    const fade = Math.min(0.008, duration / 2);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(line.gain ?? 1, start + fade);
    envelope.gain.setValueAtTime(line.gain ?? 1, start + duration - fade);
    envelope.gain.linearRampToValueAtTime(0, start + duration);
    source.connect(envelope).connect(this.radioIn);
    source.onended = () => {
      source.disconnect();
      envelope.disconnect();
    };
    source.start(start, offset, duration);
    return () => source.stop();
  }

  private pickRecorded(line: DialogueLine): AudioBuffer | undefined {
    const urls = audioUrls(line.audio);
    if (urls.length === 0) return undefined;
    const ready: Array<[string, AudioBuffer]> = [];
    for (const u of urls) {
      const buf = this.recorded.get(u);
      if (buf) ready.push([u, buf]);
      else void this.loadAudio(u);
    }
    if (ready.length === 0) return undefined;
    if (ready.length === 1) return ready[0]![1];
    const prev = this.lastVariant.get(line.id);
    const pool = ready.filter(([u]) => u !== prev);
    const [url, buf] = (pool.length > 0 ? pool : ready)[Math.floor(Math.random() * (pool.length > 0 ? pool.length : ready.length))]!;
    this.lastVariant.set(line.id, url);
    return buf;
  }

  private loadAudio(url: string): Promise<AudioBuffer | null> {
    const cached = this.recorded.get(url);
    if (cached) return Promise.resolve(cached);
    const inflight = this.pending.get(url);
    if (inflight) return inflight;
    const job = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(this.baseUrl + url);
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
        if (this.disposed) return null;
        this.recorded.set(url, buf);
        return buf;
      } catch (err) {
        console.warn(`[voice] could not load VO "${url}"`, err);
        return null;
      } finally {
        this.pending.delete(url);
      }
    })();
    this.pending.set(url, job);
    return job;
  }

  play(req: PlayRequest): VoicePlayback {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.01;
    const recordedBuf = this.pickRecorded(req.line);
    const buffer = recordedBuf ?? this.buffer(req);
    const isPa = req.line.channel === 'pa';
    // A handset line is a radio voice that stands somewhere: placed like a local one, coloured like a small speaker.
    const ownRadio = req.line.channel === 'radio' && !req.handset;
    const position = ownRadio ? null : req.at?.();
    if (isPa && !position) {
      if (import.meta.env?.DEV) console.warn(`[voice] missing PA fixture for ${req.line.id}`);
      return { ...(recordedBuf ? { duration: recordedBuf.duration } : {}), stop() {} };
    }
    const src = new AudioBufferSourceNode(ctx, { buffer });
    const lineGain = new GainNode(ctx, { gain: (isPa ? 0.58 : 1) * (req.line.gain ?? 1) });
    const nodes: AudioNode[] = [src, lineGain];

    src.connect(lineGain);

    let panner: PannerNode | null = null;
    let hearGain: GainNode | null = null;
    let hearLp: BiquadFilterNode | null = null;
    let staticSrc: AudioBufferSourceNode | null = null;
    let bed: GainNode | null = null;
    let chime: AudioBufferSourceNode | null = null;
    let squelch: AudioBufferSourceNode | null = null;
    let leadIn = 0;

    // A handset has a radio chain of its own, which the room then places; its click and hiss go through it too.
    let radioInput = this.radioIn;
    let handsetOut: GainNode | null = null;
    if (req.handset) {
      handsetOut = new GainNode(ctx, { gain: HANDSET_LEVEL[req.handset] });
      radioInput = new GainNode(ctx, { gain: 1 });
      const chain = radioNodes(ctx, HANDSET_BAND, handsetOut);
      radioInput.connect(chain[0]!);
      nodes.push(radioInput, ...chain, handsetOut);
    }
    // The nodes outlive both the voice and the hiss, so a handset's closing click is still heard.
    let sounding = 1;
    const release = (): void => {
      if (--sounding === 0) for (const n of nodes) n.disconnect();
    };
    if (req.line.channel === 'radio') {
      lineGain.connect(radioInput);
      squelch = this.blip(t0, SQUELCH_LEVEL, radioInput);
      staticSrc = new AudioBufferSourceNode(ctx, { buffer: this.staticBuf, loop: true });
      bed = new GainNode(ctx, { gain: 0 });
      bed.gain.setTargetAtTime(0.05, t0, 0.02);
      staticSrc.connect(bed).connect(req.handset ? radioInput : this.radioBed);
      staticSrc.start(t0);
      const bedNode = bed;
      sounding++;
      this.owned(staticSrc, () => {
        bedNode.disconnect();
        release();
      });
    }
    if (ownRadio) {
      // Voice starts just after the squelch.
      src.start(t0 + 0.07);
    } else {
      let localOut: AudioNode = handsetOut ?? lineGain;
      if (isPa) {
        const hp = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 340, Q: 0.7 });
        const lp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 3900, Q: 0.7 });
        const mid = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1450, gain: 2.2, Q: 0.9 });
        localOut = lineGain.connect(hp).connect(lp).connect(mid);
        nodes.push(hp, lp, mid);
        // The PA emote is itself the chime. Prefix it only when there is a voice take.
        if (req.line.paChime && recordedBuf) {
          chime = new AudioBufferSourceNode(ctx, { buffer: this.buffer(req) });
          chime.connect(lineGain);
          this.owned(chime);
          chime.start(t0);
          nodes.push(chime);
          leadIn = 0.82;
        }
      }
      if (position && !isPa && this.intercomTap) {
        // The room mic hears the voice as spoken: dry, before distance, walls or glass.
        for (const input of this.intercomTap(position)) lineGain.connect(input);
      }
      if (position) {
        // Local voices use equal-power panning + wide 4 m reference radius + gentle 0.6 rolloff so speakers
        // behind the player or across a room stay clear (voice-playback: Local channel, medbay-volumetric-fog D6).
        panner = new PannerNode(ctx, {
          panningModel: isPa ? 'HRTF' : 'equalpower',
          distanceModel: 'inverse',
          refDistance: isPa ? 3 : LOCAL_VOICE_REF_M,
          maxDistance: isPa ? 40 : 10000,
          rolloffFactor: isPa ? 1 : LOCAL_VOICE_ROLLOFF,
          positionX: position.x,
          positionY: position.y,
          positionZ: position.z,
        });
        localOut.connect(panner);
        nodes.push(panner);
        localOut = panner;
        if (!isPa) {
          // Walls, doorways and the way round (voice-playback: Voices carry through the station), ramped per frame.
          hearLp = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: OPEN_CUTOFF_HZ, Q: 0.7 });
          hearGain = new GainNode(ctx, { gain: 1 });
          localOut = localOut.connect(hearLp).connect(hearGain);
          nodes.push(hearLp, hearGain);
        }
      }
      localOut.connect(this.output);
      if (this.reverbIn && this.reverbSend > 0) {
        const send = new GainNode(ctx, { gain: req.reflection ?? this.reverbSend * (isPa ? 0.7 : 1) });
        if (req.reflection) {
          for (const delayTime of [0.138, 0.284]) {
            const delay = new DelayNode(ctx, { delayTime });
            const echo = new GainNode(ctx, { gain: req.reflection * (delayTime < 0.2 ? 0.46 : 0.23) });
            localOut.connect(delay).connect(echo).connect(this.output);
            echo.connect(this.reverbIn);
            nodes.push(delay, echo);
          }
        }
        localOut.connect(send).connect(this.reverbIn);
        nodes.push(send);
      }
      src.start(t0 + (req.handset ? 0.07 : leadIn));
    }

    this.owned(src, release);

    // A screaming kill victim's jaw follows the take that is playing (voss-death-scene D11).
    const loudness = recordedBuf && req.line.emote === 'scream' ? loudnessEnvelope(recordedBuf.getChannelData(0), recordedBuf.sampleRate) : null;

    let stopped = false;
    return {
      // Real VO clips extend the subtitle/queue timer so speech is never cut off mid-word.
      ...(recordedBuf ? { duration: recordedBuf.duration + leadIn + (req.line.channel === 'radio' ? 0.16 : 0.08) } : {}),
      ...(loudness ? { loudness } : {}),
      update: () => {
        // A wall PA stays at its grille; a following one (aboard the train) travels with the listener.
        if ((isPa && !req.follow) || !panner || !req.at) return;
        const p = req.at();
        if (!p) return;
        const t = ctx.currentTime;
        if (isPa) {
          // No glide: the listener can jump (a ride's stage hand-off), and a lagging source would dip in level.
          panner.positionX.setValueAtTime(p.x, t);
          panner.positionY.setValueAtTime(p.y, t);
          panner.positionZ.setValueAtTime(p.z, t);
          return;
        }
        panner.positionX.setTargetAtTime(p.x, t, 0.02);
        panner.positionY.setTargetAtTime(p.y, t, 0.02);
        panner.positionZ.setTargetAtTime(p.z, t, 0.02);
      },
      setAudibility: (gain, cutoffHz) => {
        if (!hearGain || !hearLp || stopped) return;
        const t = ctx.currentTime;
        // ~80 ms to settle, so crossing a doorway or a door swinging shut never clicks.
        // Above 1 only for a projected voice (voice-playback: A scene can project a voice).
        hearGain.gain.setTargetAtTime(Math.max(0, Math.min(MAX_PROJECTION_GAIN, gain)), t, HEAR_RAMP_S);
        hearLp.frequency.setTargetAtTime(Math.min(OPEN_CUTOFF_HZ, Number.isFinite(cutoffHz) ? cutoffHz : OPEN_CUTOFF_HZ), t, HEAR_RAMP_S);
      },
      stop: (interrupted) => {
        if (stopped) return;
        stopped = true;
        // Asked for while held, a stop is immediate: a fade or a closing squelch would be heard after the release.
        if (this.hold?.held) {
          for (const s of [src, chime, staticSrc, squelch]) if (s) silence(s);
          return;
        }
        const t = ctx.currentTime;
        if (interrupted) lineGain.gain.setTargetAtTime(0, t, 0.015);
        const cleanupAt = t + (interrupted ? 0.1 : 0.15);
        chime?.stop(cleanupAt);
        if (staticSrc) {
          this.blip(t, SQUELCH_LEVEL, radioInput);
          bed?.gain.setTargetAtTime(0, t, 0.02);
          staticSrc.stop(t + 0.08);
        }
        try {
          src.stop(cleanupAt);
        } catch {
          /* already ended */
        }
      },
    };
  }

  /**
   * A radio key-up with no voice (ep02-security-room-hails D10): the opening squelch, the static bed for `seconds`, then the
   * closing squelch, as if someone keyed the radio and said nothing. `gain` scales the whole of it. Its `duration` is the
   * whole call with the closing squelch; `stop` cuts it at once, also before it has started sounding.
   */
  keyUp(seconds: number, gain = 1): VoicePlayback {
    const ctx = this.ctx;
    const level = Math.max(0, gain);
    const t0 = ctx.currentTime + 0.01;
    const end = t0 + Math.max(0, seconds);
    const opening = this.blip(t0, SQUELCH_LEVEL * level);
    const closing = this.blip(end, SQUELCH_LEVEL * level);
    const staticSrc = new AudioBufferSourceNode(ctx, { buffer: this.staticBuf, loop: true });
    const bed = new GainNode(ctx, { gain: 0 });
    bed.gain.setTargetAtTime(KEY_UP_BED * level, t0, 0.02);
    bed.gain.setTargetAtTime(0, end, 0.02);
    staticSrc.connect(bed).connect(this.radioBed);
    staticSrc.start(t0);
    staticSrc.stop(end + 0.08);
    this.owned(staticSrc, () => bed.disconnect());
    let stopped = false;
    return {
      duration: end - t0 + 0.16,
      stop: () => {
        if (stopped) return;
        stopped = true;
        // Nothing of a key-up outlives its stop: the squelches not yet played are cancelled with the bed.
        for (const s of [opening, closing, staticSrc]) silence(s);
      },
    };
  }

  /** Bytes of decoded audio held: recorded VO, cached procedural renders, squelch and static. */
  decodedBytes(): number {
    let bytes = 0;
    const add = (b: AudioBuffer): void => {
      bytes += b.length * b.numberOfChannels * 4;
    };
    for (const b of this.recorded.values()) add(b);
    for (const b of this.cache.values()) add(b);
    add(this.squelch);
    add(this.staticBuf);
    return bytes;
  }

  /** Clear cached procedural renders. */
  clear(): void {
    this.cache.clear();
  }

  /** Disconnect audio nodes and drop all decoded VO and procedural buffers (session teardown). */
  dispose(): void {
    this.disposed = true;
    this.recorded.clear();
    this.cache.clear();
    this.pending.clear();
    this.lastVariant.clear();
    try {
      this.output.disconnect();
      this.radioIn.disconnect();
      this.radioBed.disconnect();
    } catch {
      /* already disconnected */
    }
  }

  private blip(at: number, level = SQUELCH_LEVEL, into: AudioNode = this.radioIn): AudioBufferSourceNode {
    const s = new AudioBufferSourceNode(this.ctx, { buffer: this.squelch });
    const g = new GainNode(this.ctx, { gain: level });
    s.connect(g).connect(into);
    this.owned(s, () => g.disconnect());
    s.start(at);
    return s;
  }

  /** A source this player starts: leaving a held moment drops it, and `done` runs once it has ended. */
  private owned(source: AudioBufferSourceNode, done?: () => void): void {
    const forget = this.hold?.track(() => silence(source));
    source.onended = () => {
      forget?.();
      done?.();
    };
  }

  private buffer(req: Omit<PlayRequest, 'at'>): AudioBuffer {
    const key = `${req.line.id}|${req.babble ? 'b' : ''}`;
    let buf = this.cache.get(key);
    if (!buf) {
      const emote: Emote = req.line.emote ?? 'neutral';
      const data = renderUtterance(this.ctx.sampleRate, req.profile, emote, req.line.id, req.babble ? { babbleText: req.line.text } : {});
      buf = this.toBuffer(data);
      this.cache.set(key, buf);
    }
    return buf;
  }

  private toBuffer(data: Buf): AudioBuffer {
    const b = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    b.copyToChannel(data, 0);
    return b;
  }
}
