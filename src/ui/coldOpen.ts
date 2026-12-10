/**
 * The New Game cold open (cold-open spec, openspec intro-cold-open D1-D3, D10): on black, over radio static, two lines of
 * text, the episode's radio call cut off mid-word, a silence, the aftermath line and the card naming the gap (all of it the
 * episode's data, `ColdOpenSpec`). A shell overlay above
 * the loading screen, DOM, CSS and Web Audio only: the timeline is built once, the audio is scheduled on the context's
 * clock and every text node fades by CSS from the same start, so the session loading underneath cannot hitch it.
 * JavaScript wakes only at the end, on a skip, and to fill the skip prompt while the key is held. Styles: coldOpen.css.
 */
import { XBOX_ACTIONS, type GamepadInput } from '../core/gamepad.ts';
import { SkipHold } from '../script/skipHold.ts';
import type { ColdOpenSpec } from '../data/types/coldOpen.ts';
import { buildTimeline, FADE, type ColdOpenTimeline } from './coldOpenTimeline.ts';
import { h } from './dom.ts';
import { CutsceneUi } from './hud/cutsceneUi.ts';

/** The three decoded clips; null plays the cold open as text on silence (title preload failed, D5). */
export interface ColdOpenClips {
  call: AudioBuffer;
  bed: AudioBuffer;
  squelch: AudioBuffer;
}

export interface ColdOpenAudio {
  ctx: BaseAudioContext;
  /** Where the call and the squelch go (the menu engine's voice bus) and the static (its sfx bus). */
  voice: AudioNode;
  sfx: AudioNode;
  clips: ColdOpenClips;
}

export interface ColdOpenOptions {
  /** The starting episode's text and baked call (`coldOpen.json`, `coldOpenCall.json`). */
  spec: ColdOpenSpec;
  /** The default for `start`; the shell passes the clips there once they are decoded. */
  audio?: ColdOpenAudio | null;
  /** The menu's signal loss is still running: the black and the static fade in over it (D7). */
  arriving?: boolean;
  subtitles: boolean;
  reducedMotion: boolean;
  reducedFlashing: boolean;
  skip: { seconds: number; assist: boolean; keys: readonly string[]; label: string };
  gamepad?: GamepadInput;
  /** `ended`: the card ("THREE DAYS LATER") has faded to black. `skipped`: a full hold. Called once. */
  onEnd(reason: 'ended' | 'skipped'): void;
}

/** Seconds of the static bed's fade-in (it carries on from the menu's signal loss) and fade-out on a skip. */
const BED_IN = 0.4;
const BED_GAIN = 0.55;
/** Audio starts this far ahead of now, so the first cue is never in the past when it is scheduled. */
const LEAD = 0.05;
/** Seconds the skip hint shows after a key press or mouse move. */
const HINT = 2.5;

export class ColdOpen {
  readonly timeline: ColdOpenTimeline;
  private readonly root: HTMLElement;
  private readonly opts: ColdOpenOptions;
  private readonly skipUi: CutsceneUi;
  private readonly hold = new SkipHold();
  private readonly sources: AudioScheduledSourceNode[] = [];
  private bedGain: GainNode | null = null;
  private audio: ColdOpenAudio | null = null;
  private endTimer: ReturnType<typeof setTimeout> | null = null;
  private raf = 0;
  private lastFrame = 0;
  private hint = 0;
  private held = false;
  private pressed = false;
  private done = false;
  private offActivity: (() => void) | null = null;
  private offGamepad: (() => void) | null = null;
  private padHeld = false;

  constructor(parent: HTMLElement, opts: ColdOpenOptions) {
    this.opts = opts;
    this.timeline = buildTimeline(opts.spec, { subtitles: opts.subtitles });
    const cls = ['cold-open', opts.reducedMotion ? 'reduced-motion' : '', opts.reducedFlashing ? 'reduced-flashing' : '', opts.arriving ? 'from-signal-loss' : ''].filter(Boolean).join(' ');
    // Every node is in the DOM from the start; each fades on its own CSS delay (D2).
    const texts = this.timeline.texts.map((t) => fading('p', `cold-open-text cold-open-${t.id}`, t.at, t.out, t.fade, t.text));
    const subs = this.timeline.subtitles.map((s) =>
      fading('p', `cold-open-sub${s.gap ? ' gap' : s.caption ? ' caption' : ''}`, s.at, s.end, 0.08, s.gap ? '[ static ]' : s.text, s.caller ? `--caller:${JSON.stringify(`${s.caller} [radio]: `)}` : ''),
    );
    const noise = h('div', { class: 'cold-open-noise', style: `--cut:${this.timeline.cutAt}s` }, h('div', { class: 'cold-open-noise-tile' }));
    this.root = h(
      'div',
      { class: cls, role: 'region', 'aria-label': 'Opening' },
      noise,
      h('div', { class: 'cold-open-lines' }, ...texts),
      h('div', { class: 'cold-open-subs', 'aria-live': 'polite' }, ...subs),
    );
    this.skipUi = new CutsceneUi(this.root);
    parent.append(this.root);
  }

  /** Start everything from one instant. */
  start(audio: ColdOpenAudio | null = this.opts.audio ?? null): void {
    if (this.done || this.root.classList.contains('run')) return;
    const t = this.timeline;
    const a = (this.audio = audio);
    let audioLead = 0;
    if (a) {
      const t0 = a.ctx.currentTime + LEAD;
      audioLead = LEAD;
      const bed = new AudioBufferSourceNode(a.ctx, { buffer: a.clips.bed, loop: true });
      this.bedGain = new GainNode(a.ctx, { gain: 0 });
      this.bedGain.gain.setValueAtTime(0, t0);
      this.bedGain.gain.linearRampToValueAtTime(BED_GAIN, t0 + BED_IN);
      bed.connect(this.bedGain).connect(a.sfx);
      bed.start(t0 + t.staticFrom);
      // The cut-off: the static stops dead with the squelch.
      bed.stop(t0 + t.staticTo);
      const call = new AudioBufferSourceNode(a.ctx, { buffer: a.clips.call });
      call.connect(a.voice);
      call.start(t0 + t.callAt);
      const squelch = new AudioBufferSourceNode(a.ctx, { buffer: a.clips.squelch });
      squelch.connect(a.voice);
      squelch.start(t0 + t.cutAt);
      this.sources.push(bed, call, squelch);
    }
    // The CSS clock starts on this frame's style pass; it trails the audio by the scheduling lead only.
    this.root.style.setProperty('--lead', `${audioLead}s`);
    this.root.classList.add('run');
    this.endTimer = setTimeout(() => this.finish('ended'), (t.total + audioLead) * 1000);
    addEventListener('keydown', this.onKey, true);
    addEventListener('keyup', this.onKey, true);
    this.opts.gamepad?.quarantine();
    this.offGamepad = this.opts.gamepad?.onFrame((frame) => {
      const button = XBOX_ACTIONS.skipCutscene!;
      const held = frame.down.has(button);
      const pressed = frame.pressed.has(button);
      if (held === this.padHeld && !pressed) return;
      this.padHeld = held;
      this.pressed ||= pressed;
      this.hint = HINT;
      this.wake();
    }) ?? null;
    this.offActivity = this.skipUi.onActivity(() => {
      this.hint = HINT;
      this.wake();
    });
  }

  /** Fade the overlay out (a handoff into the loading screen), then remove it. */
  fadeOut(seconds = 0.6): Promise<void> {
    this.stopAudio(seconds);
    this.root.style.transition = `opacity ${seconds}s ease`;
    this.root.style.opacity = '0';
    return new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  }

  /** Stop at once (a load error, quitting); safe to call more than once. */
  dispose(): void {
    this.done = true;
    this.clearTimers();
    this.stopAudio(0);
    this.root.remove();
  }

  private finish(reason: 'ended' | 'skipped'): void {
    if (this.done) return;
    this.done = true;
    this.opts.gamepad?.quarantine();
    this.clearTimers();
    this.skipUi.setSkip(false, '', 0);
    this.opts.onEnd(reason);
  }

  private clearTimers(): void {
    if (this.endTimer !== null) clearTimeout(this.endTimer);
    this.endTimer = null;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    removeEventListener('keydown', this.onKey, true);
    removeEventListener('keyup', this.onKey, true);
    this.offActivity?.();
    this.offActivity = null;
    this.offGamepad?.();
    this.offGamepad = null;
  }

  private stopAudio(seconds: number): void {
    const ctx = this.audio?.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.bedGain) {
      const g = this.bedGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + Math.max(0.02, seconds));
    }
    for (const s of this.sources.splice(0)) {
      try {
        s.stop(now + Math.max(0.02, seconds));
      } catch {
        /* never started or already stopped */
      }
    }
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.done || !this.opts.skip.keys.includes(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'keydown') {
      if (!e.repeat) this.pressed = true;
      this.held = true;
    } else this.held = false;
    this.hint = HINT;
    this.wake();
  };

  /** Run the skip prompt while there is something to show; it sleeps again once the hint and the hold have drained. */
  private wake(): void {
    if (this.done || this.raf !== 0) return;
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    // Real time, stalls included: a hold during a long load task still counts the time the key was down.
    const dt = Math.min(1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.step(dt)) return;
    if (this.hint > 0 || this.hold.progress > 0 || this.hold.armed || this.held || this.padHeld) this.raf = requestAnimationFrame(this.frame);
    else this.skipUi.setSkip(false, '', 0);
  };

  /** One step of the skip hold; true when it fired. Exposed for tests through `stepSkip`. */
  private step(dt: number): boolean {
    const { seconds, assist } = this.opts.skip;
    const label = this.opts.gamepad ? `${this.opts.skip.label} / ${XBOX_ACTIONS.skipCutscene}` : this.opts.skip.label;
    const fired = this.hold.update(dt, { held: this.held || this.padHeld, pressed: this.pressed }, { seconds, assist });
    this.pressed = false;
    this.hint = Math.max(0, this.hint - dt);
    if (fired) {
      this.skipUi.setSkip(true, 'Skipping…', 1);
      this.finish('skipped');
      return true;
    }
    const text = this.hold.armed ? `Skipping… press [${label}] again to cancel` : assist ? `Press [${label}] to skip` : `Hold [${label}] to skip`;
    this.skipUi.setSkip(this.hint > 0 || this.hold.progress > 0 || this.hold.armed, text, this.hold.progress);
    return false;
  }

  /** Tests: feed the skip key's state for one step of `dt` seconds. */
  stepSkip(dt: number, held: boolean, pressed = false): void {
    if (this.done) return;
    this.held = held;
    this.pressed = this.pressed || pressed;
    this.step(dt);
  }

  get finished(): boolean {
    return this.done;
  }
}

/**
 * A text node that fades by CSS alone (coldOpen.css): the outer element fades in over `fade` from `at`, the inner one
 * out over `fade` from `out`. Two elements, so each animation's fill holds its own end before it starts. `extraStyle` is
 * more custom properties for the outer element (a subtitle's `--caller`, which the inner one inherits).
 */
function fading(tag: 'p', cls: string, at: number, out: number, fade: number, text: string, extraStyle = ''): HTMLElement {
  return h(tag, { class: `${cls} co-in`, style: `--at:${at}s;--fade:${fade}s${extraStyle ? `;${extraStyle}` : ''}` }, h('span', { class: 'co-out', style: `--out:${out}s;--fade:${fade}s`, text }));
}

export { FADE };
