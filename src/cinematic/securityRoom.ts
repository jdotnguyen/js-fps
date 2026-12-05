/**
 * The Security Room (openspec ep02-ending-and-credits D1, D2, D4-D6, D8), Episode 2's credits scene. One lazily loaded
 * module that owns its canvas, renderer, assets and radio from creation to dispose:
 *
 * - **creation** (during the platform reunion, D6): the radio's track starts loading; `prepare()` loads the room.
 * - **`carry`**: the office radio, started at the episode's lead-in before the cut and faded out when the credits close.
 * - **`prelude`**: the pre-credits shot, on a canvas of its own inside `#credits` (D2), hard-cut in and out.
 * - **`midRoll`**: the snap-cut back to the room part way through the roll.
 *
 * Not ready at the cut, the screen holds black with the radio until it is. If loading fails, both shots are skipped and
 * nothing shows on screen. `dispose` frees everything, also mid-shot.
 */
import * as THREE from 'three';
import type { Settings } from '../core/settings.ts';
import type { FeedDraw } from '../render/cameraFeed.ts';
import type { CreditsScene } from '../app/creditsRun.ts';
import { PREPARE_CEILING_MS } from './player.ts';
import { createSecurityRoomRadio, OFFICE_RADIO_BARS, type RadioOutput, type SecurityRoomRadio, type SecurityRoomRadioDeps } from './securityRoomAudio.ts';
import { loadSecurityRoom, type SecurityRoomData } from './securityRoomData.ts';
import type { SecurityRoomStageAssets } from './securityRoomStage.ts';
import { midRollSeconds } from './securityRoomData.ts';
import { fitPrelude, preludeSeconds, sampleMidRoll, samplePrelude, type FocusSample, type ShotSample } from './securityRoomTimeline.ts';

/** Longest frame step the shots take, s: a hitch skips ahead rather than jumping Priya across the room. */
const MAX_STEP = 0.1;

/** What the scene draws with: a renderer of its own on the scene's canvas, the picture chain and the feed's CCTV pass. */
export interface SecurityRoomView {
  readonly draw: FeedDraw;
  /** Upload the textures and compile the materials, so the cut does not stall. */
  compile(): Promise<void>;
  /** Draw a frame with the shot's depth of field. */
  render(focus: FocusSample, dt: number): void;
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
  createRadio?: (output: RadioOutput, deps: SecurityRoomRadioDeps) => SecurityRoomRadio;
  warn(message: string): void;
}

export interface SecurityRoomOptions {
  /** The credits overlay's root (`#credits`): the scene's canvas goes in it. */
  parent: HTMLElement;
  /** The menu engine's context and its music bus (D5). */
  audio: RadioOutput;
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
  private readonly loading = new AbortController();
  private stage: SecurityRoomStageLike | null = null;
  private view: SecurityRoomView | null = null;
  private assets: { dispose(): void } | null = null;
  private stateNow: SecurityRoomState = 'idle';
  private settled: Promise<void> | null = null;
  /** The shot on screen: how to stop it. */
  private stopShot: (() => void) | null = null;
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
    if (this.data.prelude.fadeIn !== undefined) this.fadeIn = this.data.prelude.fadeIn;
    const createRadio = this.deps.createRadio ?? createSecurityRoomRadio;
    this.radio = createRadio(opts.audio, { load: (signal) => this.deps.loadRadio(signal), warn: this.deps.warn });
    this.carry = { start: (fadeIn) => this.radio.start(fadeIn), fadeOut: (seconds) => this.radio.fadeOut(seconds) };
    this.midRollPart = { at: this.data.midRoll.at, play: (signal) => this.playMidRoll(signal) };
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
    const reduced = this.opts.reducedMotion();
    const trackAt = this.radio.trackTime();
    const ctx = this.opts.audio.ctx;
    const d = trackAt === null ? this.data : { ...this.data, prelude: fitPrelude(this.data.prelude, trackAt, OFFICE_RADIO_BARS) };
    await this.shoot(preludeSeconds(d), (t) => samplePrelude(d, t, reduced), signal, trackAt === null ? undefined : () => ctx.currentTime);
  }

  /** The card on black: it fades in, holds and fades out (`prelude.card`), or until the credits close. */
  private showCard(signal: AbortSignal): Promise<void> {
    const el = this.card;
    const card = this.data.prelude.card;
    if (!el || !card || signal.aborted) return Promise.resolve();
    const win = this.deps.win;
    return new Promise<void>((resolve) => {
      let t = 0;
      let last: number | null = null;
      let frame = 0;
      const stop = (): void => {
        win.cancelAnimationFrame(frame);
        signal.removeEventListener('abort', stop);
        el.hidden = true;
        resolve();
      };
      const show = (): void => {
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
      el.hidden = false;
      frame = win.requestAnimationFrame(tick);
    });
  }

  /** The snap-cut: only a room already ready plays it, so the roll never waits on a black screen. */
  private async playMidRoll(signal: AbortSignal): Promise<void> {
    if (this.stateNow !== 'ready' || signal.aborted) return;
    await this.shoot(midRollSeconds(this.data.midRoll), (t) => sampleMidRoll(this.data, t), signal);
  }

  /**
   * Show the canvas and play a shot from its first frame to its last, or until the credits close. With `clock` (the
   * radio's audio clock, s) the shot's time is that clock's, so it keeps step with the music through a hitch; the body's
   * animation still steps at most `MAX_STEP` a frame.
   */
  private shoot(length: number, sample: (t: number) => ShotSample, signal: AbortSignal, clock?: () => number): Promise<void> {
    const stage = this.stage!;
    const view = this.view!;
    const win = this.deps.win;
    return new Promise<void>((resolve) => {
      let t = 0;
      let last: number | null = null;
      const from = clock?.() ?? 0;
      let frame = 0;
      const stop = (): void => {
        win.cancelAnimationFrame(frame);
        win.removeEventListener('resize', this.resize);
        signal.removeEventListener('abort', stop);
        this.canvas.hidden = true;
        this.stopShot = null;
        resolve();
      };
      // A blackout draws nothing: the canvas hides and the overlay's black shows through.
      const draw = (dt: number): boolean => {
        const s = sample(t);
        stage.apply(s, dt);
        stage.update(dt);
        if (!s.black) view.render(s.focus, dt);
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
          this.canvas.hidden = draw(dt);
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
    this.free();
    this.radio.dispose();
    this.canvas.remove();
    this.card?.remove();
  }
}
