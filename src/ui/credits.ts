import { button, h } from './dom.ts';
import { createTitleWordmark } from './menus/titleWordmark.ts';
import type { CreditEntry, EpisodeCredits, HeadlineCredit, ModelCredit } from '../data/types/credits.ts';

export type { CreditEntry, EpisodeCredits, HeadlineCredit, ModelCredit };

/** How a showing ended: the roll ran out, or the player closed it (add-episode-select D11). */
export type CreditsClose = 'ended' | 'closed';

export interface CreditsOptions {
  reducedMotion?: () => boolean;
  reducedFlashing?: () => boolean;
  /** Where a roll picture's sound plays (the menu engine); without it the picture is silent. */
  audio?: () => { ctx: BaseAudioContext; out: AudioNode } | null;
}

/** A picture of an episode's own under the roll (Episode 5's last shift, lastShift.ts), in place of the visor. */
export type CreditsRollId = 'last_shift';
/** One showing's roll picture: drawn each frame at the roll's progress (0-1), then given the roll's end to close out. */
export interface CreditsRollPicture {
  frame(progress: number, dt: number): void;
  finish(signal: AbortSignal): Promise<void>;
  dispose(): void;
}

/** Something that plays inside one showing of the credits, between the last headline card and the scroll. */
export interface CreditsInterlude {
  /** The last headline card has started to fade out. */
  lastCardOut?: () => void;
  /**
   * The scroll starts when this resolves, or rejects (the interlude is skipped). The visor and controls are hidden
   * meanwhile. `signal` aborts when the credits close.
   */
  play: (signal: AbortSignal) => Promise<void>;
}

/**
 * A scene that interrupts the scrolling roll (ep02-ending-and-credits D4): when the roll has travelled `at` (0 to 1) of
 * its way, it pauses there, hidden, and the picture hard-cuts to `play`; when that settles, it hard-cuts back and the
 * roll scrolls on from the same place. A rejection resumes the roll at once. `signal` aborts when the credits close.
 */
export interface CreditsMidRoll {
  /** How far through the roll it cuts in, 0-1; 0 cuts in as the last headline card goes, before the roll has moved. */
  at: number;
  play: (signal: AbortSignal) => Promise<void>;
  /**
   * Called once, when the roll is `seconds` or less from `at` at its scroll speed (ep02-security-room-hails D11): a warning
   * sound before the cut. A close before then cancels it. At `at` 0 it is called over the last card instead.
   */
  lead?: { seconds: number; cue: () => void };
}

/** What one showing of the credits plays besides its cards and roll. */
export interface CreditsShowOptions {
  credits: EpisodeCredits;
  instant?: boolean;
  fromSlice?: boolean;
  /** Plays before the first headline card, entered and left by hard cuts (ep02-ending-and-credits D4). */
  prelude?: (signal: AbortSignal) => Promise<void>;
  /**
   * With a prelude: the credits fade in over the game to plain black over this many seconds, and only then does the
   * prelude play (the fade to black at the end of Episode 2). The returned promise settles once the fade is done.
   */
  fadeIn?: number;
  /** Plays between the last headline card and the roll, after a fade to black (the Topside call). */
  interlude?: CreditsInterlude;
  midRoll?: CreditsMidRoll;
  roll?: CreditsRollId;
  /** Plays once the roll and its picture's ending are over, entered by a hard cut; the credits end when it settles. */
  coda?: (signal: AbortSignal) => Promise<void>;
}

/** Longest wait for the credits' fade-in (`#credits` opacity, 700 ms in credits.css) before calling them shown. */
const COVER_FALLBACK_MS = 900;
const CARD_IN_MS = 900;
const CARD_HOLD_MS = 2100;
const CARD_OUT_MS = 900;
const CARD_GAP_MS = 250;
/** Black after a mid-roll scene before the roll fades back up (over `#credits::after`'s 1.2 s). */
const MID_ROLL_BLACK_MS = 1500;
const SCROLL_PX_PER_SEC = 52;
const FAST_FORWARD_MULT = 3.5;

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

function drawVisorBrackets(ctx: CanvasRenderingContext2D, w: number, h: number, alpha: number): void {
  const pad = Math.round(Math.min(w, h) * 0.045);
  const len = Math.round(Math.min(w, h) * 0.032);
  ctx.save();
  ctx.strokeStyle = `rgba(207, 232, 240, ${alpha})`;
  ctx.lineWidth = 1.5;
  const corners: Array<[number, number, number, number]> = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1],
  ];
  ctx.beginPath();
  for (const [cx, cy, sx, sy] of corners) {
    ctx.moveTo(cx + sx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * len);
  }
  ctx.stroke();

  ctx.font = '11px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillStyle = `rgba(207, 232, 240, ${alpha * 0.85})`;
  ctx.textBaseline = 'top';
  ctx.fillText('VISOR // OPTIC LINK', pad + 10, pad + 8);
  ctx.textAlign = 'right';
  ctx.fillText('DEPTH 3,840M', w - pad - 10, pad + 8);
  ctx.restore();
}

/**
 * End credits overlay: plays the visor atmosphere in the background while fading
 * headline title cards in/out, then smoothly scrolls the remaining credits.
 */
export class EndCredits {
  readonly root: HTMLElement;
  private readonly opts: CreditsOptions;
  private readonly canvas: HTMLCanvasElement;
  private readonly stage: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly motes: DustMote[];

  private active = false;
  private raf = 0;
  private timers: Array<ReturnType<typeof setTimeout>> = [];
  private fastForward = false;
  private onCloseCb: ((how: CreditsClose) => void) | null = null;
  /** This showing, aborted when it closes: its sequence must never carry on into a later one. */
  private showing: AbortController | null = null;
  private inInterlude = false;
  private scrollMask: HTMLElement | null = null;
  private scrollTrack: HTMLElement | null = null;
  private scrollY = 0;
  private scrollEndY = 0;
  private scrollStarted = false;
  private scrollDone = false;
  /** The mid-roll scene still to play, and the roll offset it plays at (set when the scroll starts). */
  private midRoll: CreditsMidRoll | null = null;
  private midRollY: number | null = null;
  /** The mid-roll's lead-in, until it has been called. */
  private midRollLead: CreditsMidRoll['lead'] | null = null;
  private roll: CreditsRollPicture | null = null;
  private coda: CreditsShowOptions['coda'] | null = null;
  private scrollStartY = 0;

  /** This showing's episode credits (`data/episodes/<id>/credits.json`, episode-content-folders D4). */
  private credits: EpisodeCredits = { headline: [], sections: [] };

  constructor(parent: HTMLElement, opts: CreditsOptions = {}) {
    this.opts = opts;
    this.canvas = h('canvas', { class: 'credits-visor', 'aria-hidden': 'true' });
    this.stage = h('div', { class: 'credits-stage' });
    this.closeBtn = button('Close [ESC]', () => this.hide(), { class: 'credits-close-btn' });
    const controls = h(
      'div',
      { class: 'credits-controls' },
      h('span', { class: 'credits-hint', text: 'Hold Space to fast-forward' }),
      this.closeBtn,
    );
    this.root = h(
      'section',
      {
        id: 'credits',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'End credits',
        hidden: true,
      },
      this.canvas,
      this.stage,
      controls,
    );
    parent.append(this.root);

    this.motes = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41 + 17) % 100) / 100,
      vx: (((i % 5) - 2) * 0.003) + 0.002,
      vy: -0.003 - (i % 4) * 0.0015,
      r: 0.8 + (i % 3) * 0.65,
      phase: i * 0.7,
    }));
  }

  get visible(): boolean {
    return this.active;
  }

  /** The credits are open (covering, or fading in to cover, the screen). */
  get open(): boolean {
    return this.active;
  }

  /**
   * Open the credits. The returned promise settles once they fully cover the screen (their fade-in is done), so a
   * caller can change what is underneath without it showing through. `instant` skips the fade-in: for a screen that
   * is already black at the end of the slice. The cutscene has already shown the title, so this path starts on the
   * director credit.
   */
  show(onClose: ((how: CreditsClose) => void) | undefined, opts: CreditsShowOptions): Promise<void> {
    if (this.active) return Promise.resolve();
    this.active = true;
    this.credits = opts.credits;
    this.showing = new AbortController();
    this.onCloseCb = onClose ?? null;
    this.fastForward = false;
    this.scrollStarted = false;
    this.scrollDone = false;
    this.scrollMask = null;
    this.scrollTrack = null;
    this.midRoll = opts.midRoll ?? null;
    this.midRollY = null;
    this.midRollLead = opts.midRoll?.lead ?? null;
    this.coda = opts.coda ?? null;
    this.stage.replaceChildren();
    if (opts.roll === 'last_shift') {
      // Loaded over the headline cards, so it is ready (and its sound decoded) when the roll starts.
      const signal = this.showing.signal;
      void import('./lastShift.ts').then(({ createLastShift }) => {
        if (!signal.aborted) this.roll = createLastShift({ parent: this.root, before: this.stage, audio: this.opts.audio?.() ?? null, reducedMotion: () => this.isReducedMotion() });
      }, (err: unknown) => console.warn('[credits] last shift skipped', err));
    }

    this.root.hidden = false;
    // A fade to black before a prelude: plain black, nothing on it, fading in over the game.
    const cover = opts.prelude && opts.fadeIn ? opts.fadeIn : 0;
    this.root.style.setProperty('--credits-cover', `${cover}s`);
    this.root.classList.toggle('covering', cover > 0);
    this.root.classList.toggle('instant', opts.instant === true && cover === 0);
    if (opts.instant && cover === 0) this.root.classList.add('visible');
    else {
      requestAnimationFrame(() => {
        if (this.active) this.root.classList.add('visible');
      });
    }
    this.closeBtn.focus();

    addEventListener('keydown', this.onKeyDown, { capture: true });
    addEventListener('keyup', this.onKeyUp, { capture: true });
    this.root.addEventListener('wheel', this.onWheel, { passive: true });

    this.startVisorLoop();
    const headline = this.credits.headline;
    const cards = opts.instant || opts.fromSlice ? headline.slice(1) : headline;
    // The prelude covers the screen from the first frame: no card shows before it.
    if (opts.prelude) this.enterScene();
    const showing = this.showing.signal;
    if (cover > 0) {
      return this.wait(cover * 1000).then(() => {
        if (showing.aborted) return;
        this.root.classList.remove('covering');
        void this.runSequence(cards, showing, opts.interlude, opts.prelude);
      });
    }
    void this.runSequence(cards, showing, opts.interlude, opts.prelude);
    if (opts.instant) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const done = (): void => {
        clearTimeout(timer);
        this.root.removeEventListener('transitionend', onEnd);
        resolve();
      };
      const onEnd = (e: TransitionEvent): void => {
        if (e.target === this.root && e.propertyName === 'opacity') done();
      };
      // Reduced motion (or a missed event) has no transition to wait for: never hold the caller past the CSS fade.
      const timer = setTimeout(done, COVER_FALLBACK_MS);
      this.root.addEventListener('transitionend', onEnd);
    });
  }

  /** Close the credits: `ended` when the roll has run out, `closed` for Escape or Close (the default). */
  hide(how: CreditsClose = 'closed'): void {
    if (!this.active) return;
    this.active = false;
    this.fastForward = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    // Before the close callback, so an interlude has stopped its sound and picture by the time the caller moves on.
    this.showing?.abort();
    this.showing = null;
    this.endInterlude();

    removeEventListener('keydown', this.onKeyDown, { capture: true });
    removeEventListener('keyup', this.onKeyUp, { capture: true });
    this.root.removeEventListener('wheel', this.onWheel);

    this.root.classList.remove('visible', 'instant', 'covering');
    this.root.hidden = true;
    this.stage.replaceChildren();
    this.scrollMask = null;
    this.scrollTrack = null;
    this.midRoll = null;
    this.midRollY = null;
    this.midRollLead = null;
    this.roll?.dispose();
    this.roll = null;
    this.coda = null;

    const cb = this.onCloseCb;
    this.onCloseCb = null;
    cb?.(how);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const id = setTimeout(() => {
        this.timers = this.timers.filter((t) => t !== id);
        resolve();
      }, ms);
      this.timers.push(id);
    });
  }

  private async runSequence(cards: readonly HeadlineCredit[], closed: AbortSignal, interlude?: CreditsInterlude, prelude?: CreditsShowOptions['prelude']): Promise<void> {
    if (prelude) {
      await this.runScene(prelude, closed, 'prelude');
      if (closed.aborted) return;
    }
    const reduced = this.isReducedMotion();
    const fadeInMs = reduced ? 250 : CARD_IN_MS;
    const holdMs = reduced ? 1500 : CARD_HOLD_MS;
    const fadeOutMs = reduced ? 250 : CARD_OUT_MS;

    for (const [index, card] of cards.entries()) {
      if (closed.aborted) return;
      const el = h(
        'div',
        { class: `credits-card${card.accent ? ' accent' : ''}` },
        card.eyebrow ? h('div', { class: 'credits-card-eyebrow', text: card.eyebrow }) : null,
        card.title === 'THALASSA'
          ? // The game's name is its logo (the title screen's failing-display wordmark); the text stays for screen readers.
            h(
              'div',
              { class: 'credits-card-title credits-card-logo' },
              h('span', { class: 'sr-only', text: card.title }),
              createTitleWordmark({ reducedFlashing: () => this.opts.reducedFlashing?.() ?? false, reducedMotion: () => this.isReducedMotion() }),
            )
          : h('div', { class: 'credits-card-title', text: card.title }),
        card.subtitle ? h('div', { class: 'credits-card-sub', text: card.subtitle }) : null,
      );
      this.stage.replaceChildren(el);
      // Force layout before adding .active so the fade-in transition triggers.
      void el.offsetWidth;
      el.classList.add('active');
      if (index === cards.length - 1 && !interlude) this.leadOverLastCard(fadeInMs + holdMs + fadeOutMs + CARD_GAP_MS, closed);
      await this.wait(fadeInMs + holdMs);
      if (closed.aborted) return;
      el.classList.remove('active');
      if (index === cards.length - 1 && interlude) {
        // The whole screen goes to black with the last card, and is black when the interlude takes over.
        this.root.style.setProperty('--credits-fade', `${fadeOutMs + CARD_GAP_MS}ms`);
        this.root.classList.add('fading');
        interlude.lastCardOut?.();
      }
      await this.wait(fadeOutMs + CARD_GAP_MS);
    }

    if (closed.aborted) return;
    if (interlude) {
      await this.runInterlude(interlude, closed);
      if (closed.aborted) return;
    }
    this.startScroll();
  }

  /**
   * A mid-roll scene at the very start of the roll (`at` 0) cuts in as the last card goes, before the roll has scrolled: its
   * lead plays over that card, `lead.seconds` before the card is gone (at once if the card is shorter), once.
   */
  private leadOverLastCard(cardMs: number, closed: AbortSignal): void {
    const lead = this.midRollLead;
    if (!lead || !this.midRoll || this.midRoll.at > 0) return;
    void this.wait(Math.max(0, cardMs - lead.seconds * 1000)).then(() => {
      if (closed.aborted || this.midRollLead !== lead) return;
      this.midRollLead = null;
      try {
        lead.cue();
      } catch (err) {
        console.warn('[credits] mid-roll lead skipped', err);
      }
    });
  }

  private async runInterlude(interlude: CreditsInterlude, closed: AbortSignal): Promise<void> {
    this.inInterlude = true;
    this.stage.replaceChildren();
    this.root.classList.add('interlude');
    try {
      await interlude.play(closed);
    } catch (err) {
      if (!closed.aborted) console.warn('[credits] interlude skipped', err);
    }
    // A close has ended it already, and the credits may be showing again.
    if (!closed.aborted) this.endInterlude();
  }

  private endInterlude(): void {
    this.inInterlude = false;
    this.root.classList.remove('interlude', 'fading', 'snap');
  }

  /**
   * Hard-cut to a scene (ep02-ending-and-credits D4): the visor, controls, cards and roll vanish at once (`snap`, no
   * transition), and keys other than Escape go nowhere.
   */
  private enterScene(): void {
    this.inInterlude = true;
    this.root.classList.add('interlude', 'snap');
  }

  /**
   * Play a prelude or mid-roll scene, entered by a hard cut. A prelude is left by a hard cut too; a mid-roll scene that
   * played (`fadeBack`) is left on black, which holds `MID_ROLL_BLACK_MS` and then fades off the roll, as Episode 1's
   * stinger leaves for its credits. A rejection only skips it, straight back to the roll.
   */
  private async runScene(play: (signal: AbortSignal) => Promise<void>, closed: AbortSignal, what: string, fadeBack = false): Promise<void> {
    this.enterScene();
    let played = true;
    try {
      await play(closed);
    } catch (err) {
      played = false;
      if (!closed.aborted) console.warn(`[credits] ${what} skipped`, err);
    }
    if (closed.aborted) return;
    if (!fadeBack || !played) return this.endInterlude();
    await this.wait(MID_ROLL_BLACK_MS);
    if (closed.aborted) return;
    // Black laid over everything at once, the scene's snap taken off under it, then the black fades away.
    this.root.style.setProperty('--credits-fade', '0ms');
    this.root.classList.add('fading');
    this.inInterlude = false;
    this.root.classList.remove('interlude', 'snap');
    void this.root.offsetWidth;
    this.root.classList.remove('fading');
  }

  /** The roll has reached its mid-roll scene: hold it there, hidden, until the scene is over. */
  private playMidRoll(): void {
    const scene = this.midRoll;
    const closed = this.showing?.signal;
    this.midRoll = null;
    this.midRollY = null;
    this.midRollLead = null;
    if (!scene || !closed) return;
    void this.runScene(scene.play, closed, 'mid-roll scene', true);
  }

  private startScroll(): void {
    const entryRow = (r: CreditEntry): HTMLElement =>
      h('div', { class: 'credits-row' }, h('span', { class: 'credits-role', text: r.role }), h('span', { class: 'credits-name', text: r.name }));
    const modelRow = (m: ModelCredit): HTMLElement =>
      h(
        'div',
        { class: 'credits-model-row' },
        h('div', { class: 'credits-model-title' }, `${m.asset} — `, h('span', { class: 'credits-model-author', text: m.author })),
        h('div', { class: 'credits-model-meta', text: `${m.usedAs} · ${m.licence}` }),
      );
    const sections = this.credits.sections.map((s) =>
      h(
        'div',
        { class: 'credits-section' },
        h('h2', { class: 'credits-section-heading', text: s.title }),
        ...('models' in s ? s.models.map(modelRow) : s.entries.map(entryRow)),
      ),
    );

    const closing = h(
      'div',
      { class: 'credits-closing' },
      h('div', { class: 'credits-closing-title', text: 'THANKS FOR PLAYING' }),
      h('div', { class: 'credits-closing-sub', text: 'J00K80 // THALASSA' }),
    );

    const track = h(
      'div',
      { class: 'credits-scroll-track' },
      ...sections,
      closing,
    );
    const mask = h('div', { class: 'credits-scroll-mask' }, track);
    this.stage.replaceChildren(mask);

    this.scrollMask = mask;
    this.scrollTrack = track;
    const maskH = mask.clientHeight || window.innerHeight * 0.78;
    const trackH = track.scrollHeight;
    this.scrollY = this.scrollStartY = maskH + 24;
    this.scrollEndY = -trackH - 40;
    if (this.midRoll) {
      const at = Math.min(1, Math.max(0, this.midRoll.at));
      this.midRollY = this.scrollY - at * (this.scrollY - this.scrollEndY);
    }
    this.scrollStarted = true;
    track.style.transform = `translate3d(0, ${this.scrollY.toFixed(1)}px, 0)`;
  }

  /** The roll has run out: its picture's ending, then the coda (a hard cut), then the close. */
  private async endRoll(closed: AbortSignal): Promise<void> {
    await this.wait(1200);
    if (this.roll && !closed.aborted) await this.roll.finish(closed).catch((err: unknown) => console.warn('[credits] roll ending skipped', err));
    if (this.coda && !closed.aborted) await this.runScene(this.coda, closed, 'post-credits scene');
    if (!closed.aborted) this.hide('ended');
  }

  private startVisorLoop(): void {
    const ctx = this.canvas.getContext('2d');
    const t0 = performance.now();
    let lastT = 0;

    const frame = (now: number): void => {
      if (!this.active) return;
      const t = (now - t0) / 1000;
      const dt = Math.min(0.05, Math.max(0, t - lastT));
      lastT = t;

      // Advance scrolling credits if Phase 2 is active. A mid-roll scene holds the roll still, and it cannot end then.
      if (this.scrollStarted && !this.scrollDone && this.scrollTrack && !this.inInterlude) {
        const speed = SCROLL_PX_PER_SEC * (this.fastForward ? FAST_FORWARD_MULT : 1);
        this.scrollY -= speed * dt;
        // A warning before the scene: once the roll is its lead from the point (at the speed it is going), once.
        const lead = this.midRollLead;
        if (lead && this.midRollY !== null && (this.scrollY - this.midRollY) / speed <= lead.seconds) {
          this.midRollLead = null;
          try {
            lead.cue();
          } catch (err) {
            console.warn('[credits] mid-roll lead skipped', err);
          }
        }
        if (this.midRollY !== null && this.scrollY <= this.midRollY) {
          // However fast the roll was going, it stops on the point: fast-forward never skips the scene.
          this.scrollY = this.midRollY;
          this.scrollTrack.style.transform = `translate3d(0, ${this.scrollY.toFixed(1)}px, 0)`;
          this.playMidRoll();
        } else if (this.scrollY <= this.scrollEndY) {
          this.scrollY = this.scrollEndY;
          this.scrollDone = true;
          if (this.showing) void this.endRoll(this.showing.signal);
        }
        this.scrollTrack.style.transform = `translate3d(0, ${this.scrollY.toFixed(1)}px, 0)`;
      }

      if (this.roll && this.scrollStarted && !this.inInterlude) this.roll.frame(Math.min(1, Math.max(0, (this.scrollStartY - this.scrollY) / (this.scrollStartY - this.scrollEndY))), dt);
      else if (ctx && !this.inInterlude) this.drawVisor(ctx, t, dt);
      this.raf = requestAnimationFrame(frame);
    };

    this.raf = requestAnimationFrame(frame);
  }

  private drawVisor(ctx: CanvasRenderingContext2D, t: number, dt: number): void {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const reducedMotion = this.isReducedMotion();
    const reducedFlashing = this.opts.reducedFlashing?.() ?? false;
    const pulse = reducedFlashing ? 0.92 : 0.88 + 0.08 * Math.sin(t * 0.9);

    // 1. Ambient station glow behind credits.
    const cx = w * 0.5;
    const cy = h * 0.48;
    const rad = Math.max(w, h) * 0.46;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    glow.addColorStop(0, `rgba(163, 230, 53, ${(0.055 * pulse).toFixed(3)})`);
    glow.addColorStop(0.45, `rgba(207, 232, 240, ${(0.045 * pulse).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(5, 9, 12, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // 2. Slow volumetric light sweep across the visor.
    if (!reducedMotion) {
      const cycle = (t % 11) / 11;
      const beamX = w * (-0.2 + 1.4 * cycle);
      const beamFade = Math.sin(cycle * Math.PI) * 0.65;
      if (beamFade > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const beam = ctx.createLinearGradient(beamX - w * 0.14, 0, beamX + w * 0.14, h);
        beam.addColorStop(0, 'rgba(207, 232, 240, 0)');
        beam.addColorStop(0.5, `rgba(207, 232, 240, ${(0.06 * beamFade).toFixed(3)})`);
        beam.addColorStop(1, 'rgba(207, 232, 240, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(beamX - w * 0.08, 0);
        ctx.lineTo(beamX + w * 0.08, 0);
        ctx.lineTo(beamX + w * 0.22, h);
        ctx.lineTo(beamX - w * 0.02, h);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Drifting underwater/station dust motes.
    for (const m of this.motes) {
      if (!reducedMotion) {
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
      }
      const mx = m.x * w;
      const my = m.y * h;
      const dist = Math.hypot((mx - cx) / (w * 0.48), (my - cy) / (h * 0.45));
      const vis = Math.max(0, Math.min(1, 1 - dist)) * (0.35 + 0.25 * Math.sin(t * 1.8 + m.phase));
      if (vis <= 0.02) continue;
      ctx.fillStyle = `rgba(207, 232, 240, ${(vis * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Worn security visor brackets & telemetry.
    drawVisorBrackets(ctx, w, h, 0.34);
  }

  private isReducedMotion(): boolean {
    return (this.opts.reducedMotion?.() ?? false) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.hide();
    } else if (this.inInterlude) {
      // With the controls hidden, a key must not reach the title menu under the credits and start a game.
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.fastForward = true;
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === ' ' || e.key === 'ArrowDown') {
      this.fastForward = false;
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.scrollStarted || this.scrollDone || !this.scrollTrack || !this.scrollMask || this.inInterlude) return;
    const maskH = this.scrollMask.clientHeight || window.innerHeight * 0.78;
    // Not past a mid-roll scene still to play: the next frame plays it there.
    this.scrollY = Math.min(maskH + 24, Math.max(this.midRollY ?? this.scrollEndY, this.scrollY - e.deltaY * 0.65));
    this.scrollTrack.style.transform = `translate3d(0, ${this.scrollY.toFixed(1)}px, 0)`;
  };
}
