/**
 * The Security Room (openspec ep02-ending-and-credits D1, D2, D4-D6, D8), Episode 2's credits scene. One lazily loaded
 * module that owns its canvas, renderer, assets and radio from creation to dispose:
 *
 * - **creation** (during the platform reunion, D6): the radio's track starts loading; `prepare()` loads the room.
 * - **`carry`**: the office radio, started at the episode's lead-in before the cut and faded out when the credits close.
 * - **`prelude`**: the pre-credits shot, on a canvas of its own inside `#credits` (D2), hard-cut in and out.
 * - **`midRoll`**: the snap-cut back to the room part way through the roll.
 * - **the hails** (ep02-security-room-hails): Heins's unanswered calls over the desk radio, fired from each shot's cues, and
 *   from the roll's cues on the radio clock between the shots, captioned in the overlay when subtitles are on.
 * - **the door** (ep02-security-room-hails D11): a station door heard a bar before the snap-cut, from the roll's lead-in.
 *
 * Not ready at the cut, the screen holds black with the radio until it is. If loading fails, both shots are skipped and
 * nothing shows on screen. `dispose` frees everything, also mid-shot.
 */
import * as THREE from 'three';
import type { Settings } from '../core/settings.ts';
import type { Feed, FeedDraw } from '../render/cameraFeed.ts';
import type { CreditsScene } from '../app/creditsRun.ts';
import { PREPARE_CEILING_MS } from './player.ts';
import { createSecurityRoomRadio, OFFICE_RADIO_BARS, type RadioOutput, type SecurityRoomRadio, type SecurityRoomRadioDeps } from './securityRoomAudio.ts';
import { DOOR_LEAD_BARS, playDoor, type DoorPlayback } from './securityRoomDoor.ts';
import { hailSpeaker, loadSecurityRoom, loadSecurityRoomHails, type SecurityRoomData, type SecurityRoomHailCue } from './securityRoomData.ts';
import type { DialogueLine } from '../data/types/dialogue.ts';
import type { HailVoice } from './securityRoomVoice.ts';
import type { SecurityRoomStageAssets } from './securityRoomStage.ts';
import { midRollSeconds } from './securityRoomData.ts';
import { fitMidRoll, fitPrelude, preludeSeconds, sampleMidRoll, samplePrelude, type FocusSample, type ShotSample } from './securityRoomTimeline.ts';

/** Longest frame step the shots take, s: a hitch skips ahead rather than jumping Priya across the room. */
const MAX_STEP = 0.1;
/** The snap-cut's picture breaks up into TV static over its last this many seconds before the cut back to the roll. */
const STATIC_OUT = 0.45;
/** The static's own resolution, px: coarse grain scaled up to the screen. */
/** The radio's key-up squelch as the static starts, s: it ends as the roll cuts back in (the voice adds its closing blip). */
const STATIC_KEY_UP = 0.25;
const STATIC_SIZE = { w: 192, h: 108 } as const;
/** A call this late when the shot reaches it is not made (a hitch or a stall), as a late line is not acted in the cutscene player. */
const HAIL_LATE = 0.25;
/** How far past a bar line the radio may be and still count as on it, s: the first shot then cuts in at once. */
const BAR_TOLERANCE = 0.05;
/** A frame's slack when waiting for a bar line, s: the cut is made on the frame nearest it. */
const BAR_SLACK = 1 / 120;

/** What the scene draws with: a renderer of its own on the scene's canvas, the picture chain and the feed's CCTV pass. */
export interface SecurityRoomView {
  readonly draw: FeedDraw;
  /** Upload the textures and compile the materials, so the cut does not stall. */
  compile(): Promise<void>;
  /** Draw a frame with the shot's depth of field. */
  render(focus: FocusSample, dt: number): void;
  /** Draw a camera feed's finished picture over the whole view instead (a shot seen through the office's CCTV). */
  overlay?(feed: Feed): void;
  setSize(width: number, height: number, devicePixelRatio: number): void;
  /** Free the picture chain, the feed's pass and the renderer with its context. */
  dispose(): void;
}

/** The stage as the scene drives it (securityRoomStage.ts). */
export interface SecurityRoomStageLike {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  apply(sample: ShotSample, dt: number): void;
  update(dt: number): void;
  /** The office camera's feed while a shot is seen through it. */
  readonly cctv?: Feed | null;
  /** The office camera's signal lost (its static) or back. */
  cctvStatic?(on: boolean): void;
  dispose(): void;
}

export interface SecurityRoomWindow {
  readonly innerWidth: number;
  readonly innerHeight: number;
  readonly devicePixelRatio: number;
  requestAnimationFrame(fn: (time: number) => void): number;
  cancelAnimationFrame(id: number): void;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  addEventListener(type: 'resize', fn: () => void): void;
  removeEventListener(type: 'resize', fn: () => void): void;
}

export interface SecurityRoomDeps {
  win: SecurityRoomWindow;
  loadAssets(data: SecurityRoomData, signal: AbortSignal): Promise<SecurityRoomStageAssets & { dispose(): void }>;
  createStage(data: SecurityRoomData, assets: SecurityRoomStageAssets, draw: FeedDraw): SecurityRoomStageLike;
  createView(canvas: HTMLCanvasElement, quality: Settings['quality'], scene: THREE.Scene, camera: THREE.PerspectiveCamera): SecurityRoomView;
  /** Fetch and decode the radio's track. */
  loadRadio(signal: AbortSignal): Promise<AudioBuffer>;
  /** Fetch and decode the station door's sound; without one no door is heard. */
  loadDoor?: (signal: AbortSignal) => Promise<AudioBuffer>;
  createRadio?: (output: RadioOutput, deps: SecurityRoomRadioDeps) => SecurityRoomRadio;
  /** Heins's voice over the desk radio (securityRoomVoice.ts); without one the calls are not made. */
  createVoice?: (output: RadioOutput) => HailVoice;
  warn(message: string): void;
}

export interface SecurityRoomOptions {
  /** The credits overlay's root (`#credits`): the scene's canvas goes in it. */
  parent: HTMLElement;
  /** The menu engine's context and its music bus (D5). */
  audio: RadioOutput;
  /** The menu engine's context and its voice bus, for Heins's calls. */
  voice: RadioOutput;
  /** The menu engine's context and its sfx bus, for the door. */
  sfx: RadioOutput;
  /** Whether subtitles are on: the calls are captioned only then. */
  subtitles: () => boolean;
  quality: Settings['quality'];
  reducedMotion: () => boolean;
  data?: SecurityRoomData;
  deps: SecurityRoomDeps;
}

export type SecurityRoomState = 'idle' | 'loading' | 'ready' | 'failed' | 'disposed';

export class SecurityRoom implements CreditsScene {
  private readonly data: SecurityRoomData;
  private readonly deps: SecurityRoomDeps;
  private readonly canvas: HTMLCanvasElement;
  /** Where we are, shown on black before the shots (`prelude.card`); null without one. */
  private readonly card: HTMLElement | null = null;
  private readonly radio: SecurityRoomRadio;
  /** Heins's calls: her voice, the lines, and where they are captioned. */
  private readonly voice: HailVoice | null;
  private readonly hails: ReadonlyMap<string, DialogueLine>;
  private readonly captions: HTMLElement;
  /** The static the snap-cut dissolves into, and its 2D context (none where the browser gives no canvas, so the cut is plain). */
  private readonly staticEl: HTMLCanvasElement;
  private readonly staticCtx: CanvasRenderingContext2D | null;
  private staticImage: ImageData | null = null;
  /** The squelch sounding as the snap-cut breaks up (null before it starts, and again once the shot ends). */
  private staticSound: { stop(interrupted: boolean): void; until: number } | null = null;
  private readonly loading = new AbortController();
  private stage: SecurityRoomStageLike | null = null;
  private view: SecurityRoomView | null = null;
  private assets: { dispose(): void } | null = null;
  private stateNow: SecurityRoomState = 'idle';
  private settled: Promise<void> | null = null;
  /** The shot on screen: how to stop it. */
  private stopShot: (() => void) | null = null;
  /** The roll's calls, while they run: how to stop them (D9). */
  private stopRoll: (() => void) | null = null;
  /** The station door's sound, decoded, and the one sounding now. */
  private doorSound: AudioBuffer | null = null;
  private door: DoorPlayback | null = null;
  readonly carry: NonNullable<CreditsScene['carry']>;
  /** The credits fade from the game to black over this before the prelude, instead of cutting (`prelude.fadeIn`). */
  readonly fadeIn?: number;
  private readonly midRollPart: NonNullable<CreditsScene['midRoll']>;

  private readonly opts: SecurityRoomOptions;

  constructor(opts: SecurityRoomOptions) {
    this.opts = opts;
    this.data = opts.data ?? loadSecurityRoom();
    this.deps = opts.deps;
    const doc = opts.parent.ownerDocument;
    this.canvas = doc.createElement('canvas');
    this.canvas.className = 'credits-scene';
    this.canvas.hidden = true;
    opts.parent.appendChild(this.canvas);
    const card = this.data.prelude.card;
    if (card) {
      const el = doc.createElement('div');
      el.className = 'credits-scene-card';
      el.hidden = true;
      const title = doc.createElement('div');
      title.className = 'credits-scene-card-title';
      title.textContent = card.title;
      el.append(title);
      if (card.sub) {
        const sub = doc.createElement('div');
        sub.className = 'credits-scene-card-sub';
        sub.textContent = card.sub;
        el.append(sub);
      }
      opts.parent.appendChild(el);
      this.card = el;
    }
    this.captions = doc.createElement('div');
    this.captions.className = 'credits-scene-subtitles';
    this.captions.setAttribute('aria-live', 'polite');
    this.captions.hidden = true;
    opts.parent.appendChild(this.captions);
    this.staticEl = doc.createElement('canvas');
    this.staticEl.className = 'credits-scene-static';
    this.staticEl.width = STATIC_SIZE.w;
    this.staticEl.height = STATIC_SIZE.h;
    this.staticEl.hidden = true;
    opts.parent.appendChild(this.staticEl);
    this.staticCtx = this.staticEl.getContext?.('2d') ?? null;
    this.hails = loadSecurityRoomHails();
    this.voice = this.deps.createVoice?.(opts.voice) ?? null;
    if (this.data.prelude.fadeIn !== undefined) this.fadeIn = this.data.prelude.fadeIn;
    const createRadio = this.deps.createRadio ?? createSecurityRoomRadio;
    this.radio = createRadio(opts.audio, { load: (signal) => this.deps.loadRadio(signal), warn: this.deps.warn });
    this.carry = { start: (fadeIn) => this.radio.start(fadeIn), fadeOut: (seconds) => this.radio.fadeOut(seconds) };
    // A bar before the snap-cut, a door opens in the room with the music radio (D11).
    this.midRollPart = { at: this.data.midRoll.at, play: (signal) => this.playMidRoll(signal), lead: { seconds: OFFICE_RADIO_BARS.bar * DOOR_LEAD_BARS, cue: () => this.playDoorLead() } };
  }

  get state(): SecurityRoomState {
    return this.stateNow;
  }

  /** The snap-cut is offered unless loading has already failed (the roll then runs without it). */
  get midRoll(): CreditsScene['midRoll'] {
    return this.stateNow === 'failed' ? undefined : this.midRollPart;
  }

  /** Load the room, build it and compile it; resolves once it is ready, rejects if it failed. Runs once. */
  prepare(): Promise<void> {
    this.settled ??= this.load();
    return this.settled;
  }

  private async load(): Promise<void> {
    if (this.stateNow === 'disposed') throw new Error('security room: disposed');
    this.stateNow = 'loading';
    const signal = this.loading.signal;
    const quiet = (what: string) => (err: unknown): void => {
      if (!signal.aborted) this.deps.warn(`[credits] security room ${what}: ${(err as Error)?.message ?? String(err)}`);
    };
    // Only what is cued is fetched: the recordings of the calls, and the door (a failure leaves that one silent).
    void this.voice?.load(this.cuedLines()).catch(quiet('voice'));
    void this.deps
      .loadDoor?.(signal)
      .then((buffer) => {
        if (signal.aborted) return;
        this.doorSound = buffer;
      })
      .catch(quiet('door'));
    try {
      const assets = await this.deps.loadAssets(this.data, signal);
      if (signal.aborted) {
        assets.dispose();
        signal.throwIfAborted();
      }
      this.assets = assets;
      // The feed draws through the view, which needs the stage's scene: hand the stage a draw that forwards to it.
      let draw: FeedDraw | null = null;
      const forward: FeedDraw = { scene: (f, c) => draw?.scene(f, c), look: (f, t) => draw?.look(f, t) };
      this.stage = this.deps.createStage(this.data, assets, forward);
      this.view = this.deps.createView(this.canvas, this.opts.quality, this.stage.scene, this.stage.camera);
      draw = this.view.draw;
      this.resize();
      await this.view.compile();
      signal.throwIfAborted();
      this.stateNow = 'ready';
    } catch (err) {
      // dispose() may have run while this awaited.
      if ((this.stateNow as SecurityRoomState) !== 'disposed') {
        this.stateNow = 'failed';
        this.free();
        if (!signal.aborted) this.deps.warn(`[credits] security room: ${(err as Error)?.message ?? String(err)}`);
      }
      throw err;
    }
  }

  /** Ready (true) or not to be (false), waiting no longer than the preparation ceiling or the close. */
  private whenReady(signal: AbortSignal): Promise<boolean> {
    if (this.stateNow === 'ready') return Promise.resolve(true);
    if (this.stateNow === 'failed' || this.stateNow === 'disposed') return Promise.resolve(false);
    const loaded = this.prepare().then(
      () => true,
      () => false,
    );
    return new Promise((resolve) => {
      const done = (ok: boolean): void => {
        this.deps.win.clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
        resolve(ok && !signal.aborted && this.stateNow === 'ready');
      };
      const onAbort = (): void => done(false);
      const timer = this.deps.win.setTimeout(() => done(false), PREPARE_CEILING_MS);
      signal.addEventListener('abort', onAbort, { once: true });
      void loaded.then(done);
    });
  }

  /**
   * The pre-credits shots. Black (with the radio) until the room is ready; skipped if it cannot be. With the radio
   * sounding, the shots are fitted to its bars and timed by its clock, so the cut to black lands on a downbeat.
   */
  async prelude(signal: AbortSignal): Promise<void> {
    // The card first, on black, while the room may still be loading; not for a room that will never show.
    if (this.stateNow !== 'failed' && this.stateNow !== 'disposed') await this.showCard(signal);
    if (!(await this.whenReady(signal))) return;
    // The first shot cuts in on a downbeat (D13), so its cut to black, fitted to the bars, does too.
    await this.untilBar(signal);
    if (signal.aborted) return;
    const reduced = this.opts.reducedMotion();
    const trackAt = this.radio.trackTime();
    const ctx = this.opts.audio.ctx;
    const d = trackAt === null ? this.data : { ...this.data, prelude: fitPrelude(this.data.prelude, trackAt, OFFICE_RADIO_BARS) };
    // The roll's calls are timed from the cut to black, which the shots reach this long from now (D9).
    this.startRoll(ctx.currentTime + preludeSeconds(d) - d.prelude.black, signal);
    await this.shoot(preludeSeconds(d), (t) => samplePrelude(d, t, reduced), signal, d.prelude.lines, trackAt === null ? undefined : () => ctx.currentTime);
  }

  /**
   * Wait for the radio's next bar line, so the shot after the card cuts in on a downbeat; the card's two bars end on one,
   * so this is no wait unless the load or a hitch has put it off. Not waited for without the radio sounding.
   */
  private untilBar(signal: AbortSignal): Promise<void> {
    const now = this.radio.trackTime();
    if (now === null || signal.aborted) return Promise.resolve();
    const bars = OFFICE_RADIO_BARS;
    const target = bars.first + Math.ceil((now - bars.first - BAR_TOLERANCE) / bars.bar) * bars.bar;
    if (now >= target - BAR_SLACK) return Promise.resolve();
    const win = this.deps.win;
    return new Promise<void>((resolve) => {
      let frame = 0;
      const done = (): void => {
        win.cancelAnimationFrame(frame);
        signal.removeEventListener('abort', done);
        resolve();
      };
      const tick = (): void => {
        const t = this.radio.trackTime();
        if (t === null || t >= target - BAR_SLACK) return done();
        frame = win.requestAnimationFrame(tick);
      };
      signal.addEventListener('abort', done, { once: true });
      frame = win.requestAnimationFrame(tick);
    });
  }

  /** The card on black: it fades in, holds and fades out (`prelude.card`), or until the credits close. */
  private showCard(signal: AbortSignal): Promise<void> {
    const el = this.card;
    const card = this.data.prelude.card;
    if (!el || !card || signal.aborted) return Promise.resolve();
    const win = this.deps.win;
    return new Promise<void>((resolve) => {
      // Black first for `before` s (the clock starts that far below 0), then the card.
      let t = -(card.before ?? 0);
      let last: number | null = null;
      let frame = 0;
      const stop = (): void => {
        win.cancelAnimationFrame(frame);
        signal.removeEventListener('abort', stop);
        el.hidden = true;
        resolve();
      };
      const show = (): void => {
        el.hidden = t < 0;
        const ramp = card.fade > 0 ? Math.min(t / card.fade, (card.seconds - t) / card.fade) : 1;
        el.style.opacity = String(Math.min(1, Math.max(0, ramp)));
      };
      const tick = (now: number): void => {
        t += last === null ? 0 : Math.max(0, (now - last) / 1000);
        last = now;
        if (t >= card.seconds) return stop();
        show();
        frame = win.requestAnimationFrame(tick);
      };
      signal.addEventListener('abort', stop, { once: true });
      show();
      frame = win.requestAnimationFrame(tick);
    });
  }

  /** The snap-cut: only a room already ready plays it, so the roll never waits on a black screen. */
  private async playMidRoll(signal: AbortSignal): Promise<void> {
    if (this.stateNow !== 'ready' || signal.aborted) return;
    // A call still going over the credits does not carry into the room (the caption goes at each cut).
    this.stopRoll?.();
    // With the radio sounding, the shot is fitted to its bars and timed by its clock, so the cut back to the roll lands on a downbeat.
    const trackAt = this.radio.trackTime();
    const ctx = this.opts.audio.ctx;
    const d = trackAt === null ? this.data : { ...this.data, midRoll: fitMidRoll(this.data.midRoll, trackAt, OFFICE_RADIO_BARS) };
    // Its last moments break up into TV static, with the radio's squelch (the picture's flicker is left out under reduced motion), then the roll cuts back in.
    await this.shoot(midRollSeconds(d.midRoll), (t) => sampleMidRoll(d, t), signal, d.midRoll.lines, trackAt === null ? undefined : () => ctx.currentTime, STATIC_OUT);
  }

  /** Show (or clear) the caption for a call: its speaker, as the HUD names a radio voice, then its words; only with subtitles on. */
  private caption(line: DialogueLine | null): void {
    const el = this.captions;
    if (!line || !this.opts.subtitles()) {
      el.replaceChildren();
      el.hidden = true;
      return;
    }
    const doc = el.ownerDocument;
    const row = doc.createElement('p');
    row.className = 'subtitle radio';
    const name = doc.createElement('span');
    name.className = 'subtitle-name';
    name.textContent = `${hailSpeaker(line.speaker).name} [radio]: `;
    const words = doc.createElement('span');
    words.textContent = line.text;
    row.append(name, words);
    el.replaceChildren(row);
    el.hidden = false;
  }

  /**
   * Heins's calls for one run of cues (a shot's, or the roll's): each cue is made once when the run's time reaches it (not if
   * it is more than `HAIL_LATE` late, or its recording did not load), at its own gain. A line is captioned for as long as it
   * plays; a key-up (no voice) has no caption. A call still going when the run stops is cut off. `done` says every cue has
   * been made or passed and nothing is still sounding.
   */
  private startHails(cues: readonly SecurityRoomHailCue[]): { update(t: number): void; stop(): void; done(): boolean } {
    const voice = this.voice;
    const pending = [...cues];
    let playing: { until: number; stop(interrupted: boolean): void; captioned: boolean } | null = null;
    // Only a call of this run is stopped, and only its own caption cleared: another run's is left alone.
    const finish = (interrupted: boolean): void => {
      if (!playing) return;
      const call = playing;
      playing = null;
      call.stop(interrupted);
      if (call.captioned) this.caption(null);
    };
    return {
      update: (t) => {
        if (playing && t >= playing.until) finish(false);
        while (pending.length > 0 && t >= pending[0]!.at) {
          const cue = pending.shift()!;
          if (!voice || t - cue.at > HAIL_LATE) continue;
          if (cue.keyUp !== undefined) {
            finish(true);
            const call = voice.keyUp(cue.keyUp, cue.gain);
            playing = { until: t + call.duration, stop: call.stop, captioned: false };
            continue;
          }
          const line = cue.id === undefined ? undefined : this.hails.get(cue.id);
          if (!line || !voice.has(line)) continue;
          finish(true);
          const call = voice.play(line, cue.gain);
          playing = { until: t + call.duration, stop: call.stop, captioned: true };
          this.caption(line);
        }
      },
      stop: () => finish(true),
      done: () => pending.length === 0 && playing === null,
    };
  }

  /**
   * The roll's calls (D9): from `base`, the radio clock's time of the cut to black, the cues run on their own frame loop, since
   * no shot is drawn over the cards. It ends when the last call has, or at a close.
   */
  private startRoll(base: number, signal: AbortSignal): void {
    this.stopRoll?.();
    const cues = this.data.roll.lines;
    if (cues.length === 0 || signal.aborted) return;
    const win = this.deps.win;
    const ctx = this.opts.audio.ctx;
    const hails = this.startHails(cues);
    let frame = 0;
    const stop = (): void => {
      win.cancelAnimationFrame(frame);
      signal.removeEventListener('abort', stop);
      hails.stop();
      if (this.stopRoll === stop) this.stopRoll = null;
    };
    const tick = (): void => {
      try {
        hails.update(ctx.currentTime - base);
        if (hails.done()) return stop();
      } catch (err) {
        this.deps.warn(`[credits] security room: ${(err as Error)?.message ?? String(err)}`);
        return stop();
      }
      frame = win.requestAnimationFrame(tick);
    };
    this.stopRoll = stop;
    signal.addEventListener('abort', stop, { once: true });
    frame = win.requestAnimationFrame(tick);
  }

  /** The lines the cues play, so only their recordings are fetched. */
  private cuedLines(): DialogueLine[] {
    const ids = new Set<string>();
    for (const cue of [...this.data.prelude.lines, ...this.data.roll.lines, ...this.data.midRoll.lines]) if (cue.id !== undefined) ids.add(cue.id);
    return [...ids].flatMap((id) => this.hails.get(id) ?? []);
  }

  /** The roll is a bar from the snap-cut: a door opens in the room (D11), only for a room that will show. */
  private playDoorLead(): void {
    if (this.stateNow !== 'ready' || !this.doorSound) return;
    this.door?.stop();
    this.door = playDoor(this.opts.sfx, this.doorSound);
  }

  /**
   * Show the canvas and play a shot from its first frame to its last, or until the credits close, making its calls (`cues`)
   * as it goes. With `clock` (the
   * radio's audio clock, s) the shot's time is that clock's, so it keeps step with the music through a hitch; the body's
   * animation still steps at most `MAX_STEP` a frame.
   */
  private shoot(length: number, sample: (t: number) => ShotSample, signal: AbortSignal, cues: readonly SecurityRoomHailCue[], clock?: () => number, staticOut = 0): Promise<void> {
    const stage = this.stage!;
    const view = this.view!;
    const win = this.deps.win;
    return new Promise<void>((resolve) => {
      let t = 0;
      let last: number | null = null;
      const from = clock?.() ?? 0;
      let frame = 0;
      const hails = this.startHails(cues);
      const stop = (): void => {
        hails.stop();
        win.cancelAnimationFrame(frame);
        win.removeEventListener('resize', this.resize);
        signal.removeEventListener('abort', stop);
        this.canvas.hidden = true;
        this.staticEl.hidden = true;
        // Only a squelch still sounding is cut (a close mid-static); one that has run its course is left to end.
        if (this.staticSound && this.opts.audio.ctx.currentTime < this.staticSound.until) this.staticSound.stop(true);
        this.staticSound = null;
        this.stopShot = null;
        resolve();
      };
      // A blackout draws nothing: the canvas hides and the overlay's black shows through.
      const draw = (dt: number): boolean => {
        const s = sample(t);
        stage.apply(s, dt);
        stage.update(dt);
        // A shot seen through the office's CCTV draws its feed (rendered by the stage at the camera's own rate) instead.
        const cctv = s.cctv ? stage.cctv : null;
        if (!s.black) {
          if (cctv && view.overlay) view.overlay(cctv);
          else view.render(s.focus, dt);
        }
        return s.black;
      };
      const tick = (now: number): void => {
        try {
          const was = t;
          if (clock) t = Math.max(t, clock() - from);
          else t += last === null ? 0 : Math.max(0, (now - last) / 1000);
          last = now;
          const dt = Math.min(MAX_STEP, t - was);
          if (!clock) t = was + dt;
          if (t >= length) return stop();
          hails.update(t);
          this.canvas.hidden = draw(dt);
          if (staticOut > 0) this.staticFrame((t - (length - staticOut)) / staticOut);
          frame = win.requestAnimationFrame(tick);
        } catch (err) {
          this.deps.warn(`[credits] security room: ${(err as Error)?.message ?? String(err)}`);
          stop();
        }
      };
      if (signal.aborted) return resolve();
      this.stopShot = stop;
      signal.addEventListener('abort', stop, { once: true });
      win.addEventListener('resize', this.resize);
      this.resize();
      // The first frame is drawn before the canvas shows, so the cut lands on the room, never on a blank frame.
      let black: boolean;
      try {
        black = draw(0);
      } catch (err) {
        this.deps.warn(`[credits] security room: ${(err as Error)?.message ?? String(err)}`);
        return stop();
      }
      this.canvas.hidden = black;
      frame = win.requestAnimationFrame(tick);
    });
  }

  /**
   * One frame of the TV static: `p` is how far into it the shot is (0 to 1; below 0 none). Grey noise that thickens over the
   * picture until it is all there is, with the picture's last frame cut away to it, not faded.
   */
  private staticFrame(p: number): void {
    const el = this.staticEl;
    if (p <= 0) {
      el.hidden = true;
      return;
    }
    // The squelch comes once, as the static starts.
    if (!this.staticSound && this.voice) {
      const call = this.voice.keyUp(STATIC_KEY_UP);
      this.staticSound = { stop: call.stop, until: this.opts.audio.ctx.currentTime + call.duration };
    }
    if (this.opts.reducedMotion()) return;
    // Seen through the office camera, its own feed loses the signal: the CCTV's pale green grain, as Episode 1's stinger ends.
    const stage = this.stage;
    if (stage?.cctv && stage.cctvStatic) {
      stage.cctvStatic(true);
      return;
    }
    const ctx = this.staticCtx;
    if (ctx) {
      const image = (this.staticImage ??= ctx.createImageData(STATIC_SIZE.w, STATIC_SIZE.h));
      const px = image.data;
      for (let i = 0; i < px.length; i += 4) {
        const v = 40 + Math.random() * 215;
        px[i] = v;
        px[i + 1] = v;
        px[i + 2] = v;
        px[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    }
    // A flicker of strength, not a smooth fade: the picture tears through it before the noise takes the frame.
    el.style.opacity = String(Math.min(1, 0.25 + p * 0.9) * (0.75 + Math.random() * 0.25));
    el.hidden = false;
  }

  private readonly resize = (): void => {
    const win = this.deps.win;
    if (!this.view || !this.stage) return;
    this.stage.camera.aspect = win.innerWidth / Math.max(1, win.innerHeight);
    this.stage.camera.updateProjectionMatrix();
    this.view.setSize(win.innerWidth, win.innerHeight, win.devicePixelRatio);
  };

  /** Free the picture, the stage and the assets (the radio and canvas stay until `dispose`). */
  private free(): void {
    this.stopShot?.();
    this.stage?.dispose();
    this.stage = null;
    this.view?.dispose();
    this.view = null;
    this.assets?.dispose();
    this.assets = null;
  }

  dispose(): void {
    if (this.stateNow === 'disposed') return;
    this.stateNow = 'disposed';
    this.loading.abort();
    this.stopRoll?.();
    this.door?.stop();
    this.door = null;
    this.doorSound = null;
    this.free();
    this.radio.dispose();
    this.voice?.dispose();
    this.canvas.remove();
    this.card?.remove();
    this.captions.remove();
    this.staticEl.remove();
  }
}
