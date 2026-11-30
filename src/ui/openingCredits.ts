/**
 * The intro's opening credits and station caption (intro-sequence spec "Opening credits", intro-cold-open D8): the
 * `credit` sequence action shows one headline card at a time; `cutscene:caption` shows the station caption in the upper
 * left. Owned by the session. The fades are CSS (`opening-credits` in hud.css); the controller only decides what is on.
 */
import type { EventBus } from '../core/events.ts';
import type { SceneTimers } from '../core/sceneTimers.ts';
import type { HeadlineCredit } from '../data/types/credits.ts';
import { h } from './dom.ts';
import { createTitleWordmark, type TitleWordmarkOptions } from './menus/titleWordmark.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** A scene's establishing caption, e.g. the station name and the time (intro-sequence spec). */
    'cutscene:caption': { text: string; detail?: string };
  }
}

/** Where a card shows: the logo (index 0) centred, the rest lower left above the subtitles. */
export type CardPlace = 'centre' | 'lower-left';

/** What draws the overlay. The DOM one is below; tests use a fake. */
export interface OpeningCreditsView {
  showCard(card: HeadlineCredit, place: CardPlace): void;
  hideCard(): void;
  showCaption(text: string, detail: string): void;
  hideCaption(): void;
  /** Gone at once, no fade (a skip). */
  clear(): void;
  dispose(): void;
}

/** Seconds a card is up, fade-in included (its fade-out follows, in CSS). */
export const CARD_SECONDS = { logo: 5, card: 4.5 } as const;
/** Seconds the station caption is up. */
export const CAPTION_SECONDS = 5.5;

export class OpeningCredits {
  private card: number | null = null;
  private cancelCard: (() => void) | null = null;
  private cancelCaption: (() => void) | null = null;
  private readonly offs: Array<() => void> = [];
  private readonly view: OpeningCreditsView;
  private readonly timers: Pick<SceneTimers, 'after'>;
  /** The episode's headline cards (its `credits.json`, episode-content-folders D4). Index 0 is the logo. */
  private readonly cards: readonly HeadlineCredit[];

  constructor(view: OpeningCreditsView, timers: Pick<SceneTimers, 'after'>, events: Pick<EventBus, 'on'>, cards: readonly HeadlineCredit[]) {
    this.view = view;
    this.cards = cards;
    this.timers = timers;
    this.offs.push(
      events.on('cutscene:caption', ({ text, detail }) => this.caption(text, detail ?? '')),
      // A skipped or dropped scene takes its cards with it.
      events.on('sequence:ended', ({ skipped, cancelled }) => {
        if (skipped || cancelled) this.clear();
      }),
      events.on('game:mode', ({ mode }) => {
        if (mode === 'title') this.clear();
      }),
    );
  }

  /** The card on screen (its index in the headline cards), or null. */
  get showing(): number | null {
    return this.card;
  }

  /** Show headline card `index`, replacing any card on screen. False for an unknown index. */
  show(index: number): boolean {
    const card = this.cards[index];
    if (!card) return false;
    this.cancelCard?.();
    this.card = index;
    this.view.showCard(card, index === 0 ? 'centre' : 'lower-left');
    const done = (): void => {
      this.cancelCard = null;
      this.card = null;
      this.view.hideCard();
    };
    this.cancelCard = this.timers.after(index === 0 ? CARD_SECONDS.logo : CARD_SECONDS.card, done, done);
    return true;
  }

  caption(text: string, detail: string): void {
    this.cancelCaption?.();
    this.view.showCaption(text, detail);
    const done = (): void => {
      this.cancelCaption = null;
      this.view.hideCaption();
    };
    this.cancelCaption = this.timers.after(CAPTION_SECONDS, done, done);
  }

  /** Remove any card and the caption at once. */
  clear(): void {
    this.cancelCard?.();
    this.cancelCaption?.();
    this.cancelCard = this.cancelCaption = null;
    this.card = null;
    this.view.clear();
  }

  dispose(): void {
    this.clear();
    for (const off of this.offs.splice(0)) off();
    this.view.dispose();
  }
}

/** The card's CSS fade-out, after which a hidden logo card drops its animated canvas. */
const FADE_MS = 1000;

/** The overlay's DOM: one card slot and one caption, styled by `.opening-credits` in hud.css. */
export class DomOpeningCreditsView implements OpeningCreditsView {
  private readonly root: HTMLElement;
  private readonly cardEl: HTMLElement;
  private readonly captionEl: HTMLElement;
  private dropCard: ReturnType<typeof setTimeout> | null = null;
  private readonly logo: TitleWordmarkOptions;

  constructor(parent: HTMLElement, logo: TitleWordmarkOptions) {
    this.logo = logo;
    this.cardEl = h('div', { class: 'opening-card', 'aria-hidden': 'true' });
    this.captionEl = h('div', { class: 'opening-caption', 'aria-hidden': 'true' });
    this.root = h('div', { class: 'opening-credits', role: 'status', 'aria-live': 'polite' }, this.cardEl, this.captionEl);
    parent.append(this.root);
  }

  showCard(card: HeadlineCredit, place: CardPlace): void {
    this.cancelDrop();
    const title =
      card.title === 'THALASSA'
        ? h('div', { class: 'opening-card-title opening-card-logo' }, h('span', { class: 'sr-only', text: card.title }), createTitleWordmark(this.logo))
        : h('div', { class: 'opening-card-title', text: card.title });
    this.cardEl.replaceChildren(
      card.eyebrow ? h('div', { class: 'opening-card-eyebrow', text: card.eyebrow }) : '',
      title,
      card.subtitle ? h('div', { class: 'opening-card-sub', text: card.subtitle }) : '',
    );
    this.cardEl.dataset['place'] = place;
    this.cardEl.removeAttribute('aria-hidden');
    // Restart the fade-in even when a card replaces one still on screen.
    this.cardEl.classList.remove('on');
    void this.cardEl.offsetWidth;
    this.cardEl.classList.add('on');
  }

  hideCard(): void {
    this.cardEl.classList.remove('on');
    this.cardEl.setAttribute('aria-hidden', 'true');
    this.cancelDrop();
    this.dropCard = setTimeout(() => {
      this.dropCard = null;
      this.cardEl.replaceChildren();
    }, FADE_MS);
  }

  showCaption(text: string, detail: string): void {
    this.captionEl.replaceChildren(h('div', { class: 'opening-caption-text', text }), detail ? h('div', { class: 'opening-caption-detail', text: detail }) : '');
    this.captionEl.removeAttribute('aria-hidden');
    this.captionEl.classList.add('on');
  }

  hideCaption(): void {
    this.captionEl.classList.remove('on');
    this.captionEl.setAttribute('aria-hidden', 'true');
  }

  clear(): void {
    this.cancelDrop();
    for (const el of [this.cardEl, this.captionEl]) {
      // No fade: the transition is off for this one change.
      el.classList.add('cut');
      el.classList.remove('on');
      el.setAttribute('aria-hidden', 'true');
      void el.offsetWidth;
      el.classList.remove('cut');
    }
    this.cardEl.replaceChildren();
  }

  dispose(): void {
    this.cancelDrop();
    this.root.remove();
  }

  private cancelDrop(): void {
    if (this.dropCard !== null) clearTimeout(this.dropCard);
    this.dropCard = null;
  }
}
