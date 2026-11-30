import type { SceneTimers } from '../core/sceneTimers.ts';
import { h } from './dom.ts';
import { createTitleWordmark, type TitleWordmarkOptions } from './menus/titleWordmark.ts';

/** A card whose title is the game's name shows its logo (the title screen's wordmark) instead of the text. */
const LOGO_TITLE = 'THALASSA';
/** The card's fade (opacity transition, below), after which a hidden card drops its animated logo. */
const FADE_MS = 1200;

/**
 * The slice's title card (ADR-0014 beat 8): white lettering on black over everything, held for a few
 * seconds, then it fades out. Styled inline so no stylesheet has to know about it. Text, not colour alone.
 */
export class TitleCard {
  private readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly sub: HTMLElement;
  /** Cancels the hold; the hold counts play time (game-pause). */
  private cancelHold: (() => void) | null = null;
  private readonly timers: Pick<SceneTimers, 'after'>;
  private dropLogo: ReturnType<typeof setTimeout> | null = null;
  private readonly logoOpts: TitleWordmarkOptions;

  constructor(parent: HTMLElement, timers: Pick<SceneTimers, 'after'>, logoOpts: Partial<TitleWordmarkOptions> = {}) {
    this.timers = timers;
    this.logoOpts = { reducedFlashing: logoOpts.reducedFlashing ?? (() => false), reducedMotion: logoOpts.reducedMotion ?? (() => false) };
    this.title = h('div', { class: 'title-card-title' });
    this.sub = h('div', { class: 'title-card-sub' });
    this.root = h('div', { class: 'title-card', role: 'status', 'aria-live': 'assertive' }, this.title, this.sub);
    Object.assign(this.root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '900',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#000',
      color: '#e8eef2',
      opacity: '0',
      pointerEvents: 'none',
      transition: 'opacity 1.2s ease',
      fontFamily: 'inherit',
      textAlign: 'center',
    });
    Object.assign(this.title.style, { fontSize: '3.2rem', letterSpacing: '0.4em', fontWeight: '300', paddingLeft: '0.4em' });
    Object.assign(this.sub.style, { marginTop: '1.2rem', fontSize: '1rem', letterSpacing: '0.25em', opacity: '0.7' });
    parent.append(this.root);
  }

  /**
   * Fade in, hold, fade out. A new card replaces the old one. `overPlay`: over live play (the episode card), the
   * lettering sits on a soft dark glow instead of black, so the player is never blinded while in control.
   */
  show(title: string, sub: string, seconds: number, opts: { overPlay?: boolean } = {}): void {
    this.root.style.background = opts.overPlay ? 'radial-gradient(ellipse at center, rgb(0 0 0 / 0.62) 0%, rgb(0 0 0 / 0.35) 38%, rgb(0 0 0 / 0) 70%)' : '#000';
    this.cancelHold?.();
    if (this.dropLogo !== null) clearTimeout(this.dropLogo);
    this.dropLogo = null;
    if (title === LOGO_TITLE) {
      // The logo animates on a canvas: built per showing, and dropped once the card has faded (see fadeOut).
      this.title.replaceChildren(h('span', { class: 'sr-only', text: title }), createTitleWordmark(this.logoOpts));
      Object.assign(this.title.style, { width: 'min(70vw, 44rem)', letterSpacing: 'normal', paddingLeft: '0' });
    } else {
      this.title.textContent = title;
      Object.assign(this.title.style, { width: '', letterSpacing: '0.4em', paddingLeft: '0.4em' });
    }
    this.sub.textContent = sub;
    this.sub.hidden = sub === '';
    this.root.style.opacity = '1';
    const done = (): void => {
      this.cancelHold = null;
      this.fadeOut();
    };
    // Dropped with the moment (a restart or quit), the card goes at once.
    this.cancelHold = this.timers.after(Math.max(0.5, seconds), done, done);
  }

  hide(): void {
    this.cancelHold?.();
    this.cancelHold = null;
    this.fadeOut();
  }

  /** Cancel pending timers and remove the card element (session teardown). */
  dispose(): void {
    this.cancelHold?.();
    this.cancelHold = null;
    if (this.dropLogo !== null) clearTimeout(this.dropLogo);
    this.dropLogo = null;
    this.title.replaceChildren();
    this.root.remove();
  }

  private fadeOut(): void {
    this.root.style.opacity = '0';
    if (this.dropLogo !== null) clearTimeout(this.dropLogo);
    this.dropLogo = setTimeout(() => {
      this.dropLogo = null;
      this.title.replaceChildren();
    }, FADE_MS);
  }
}
