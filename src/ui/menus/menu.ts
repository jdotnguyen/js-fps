import { GamepadNavigation, gamepadUsed, type GamepadFrame } from '../../core/gamepad.ts';
import { h } from '../dom.ts';

export interface Screen {
  title: string;
  subtitle?: string;
  /** Extra class on the panel, e.g. 'title-screen'. */
  variant?: string;
  /** Decorative art shown in place of the heading text; the text stays in the heading for screen readers. */
  titleArt?: () => Node;
  build(menu: Menu): Array<Node | null | false>;
  /** The screen supplies its own Back-like button (Cancel, Main menu), so the menu adds none. */
  ownBack?: boolean;
  /** Esc / Back on the root screen. Omit to make Esc do nothing there. */
  onBack?: () => void;
  /** Left/right navigation within a screen, e.g. browsing pictures. */
  onStep?: (step: -1 | 1) => void;
  /** A responsive grid of buttons followed by the menu's Back button. */
  gridNavigation?: boolean;
}

/** How a panel arrives when it opens from gameplay (pause-transitions). */
export type Entrance = 'visor';

export interface MenuOptions {
  /** Settings > Accessibility, read at each render and close. */
  reducedMotion?: () => boolean;
  reducedFlashing?: () => boolean;
}

/** Ends the entrance if no `animationend` does; the CSS timeline (menu.css) runs 400 ms. */
const ENTRANCE_TIMEOUT = 450;
/** The panel's last animation in each entrance, and so the one whose end is the entrance's. */
const ENTRANCE_ENDS: ReadonlySet<string> = new Set(['menu-visor-settle', 'menu-plain-fade']);
/** The longest a closing panel stays in the page. */
const LEAVE_TIMEOUT = 200;
/** When the title starts to decode, and how long it takes, ms (openspec animate-pause-menu D3, D6). */
const DECODE_DELAY = 80;
const DECODE_TIME = 160;
/** All one cell wide in the menu's monospace font, so the title never changes width. */
const GLYPHS = '#/\\<>=+01_';

const scramble = (text: string): string => text.replace(/\S/g, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!);

/**
 * A stack of menu screens rendered into one overlay. Keyboard: Tab/arrow keys move
 * focus, Enter/Space activate, Esc goes back.
 */
export class Menu {
  readonly root: HTMLElement;
  private readonly opts: MenuOptions;
  private stack: Screen[] = [];
  private panel: HTMLElement | null = null;
  private lastEntrance: Entrance | null = null;
  /** Set while an entrance is playing: ends it at once. */
  private stopEntrance: (() => void) | null = null;
  /** Set while the panel is closing: undoes the closing state. */
  private stopLeave: (() => void) | null = null;
  private readonly padNavigation = new GamepadNavigation();
  /** Set between `suspend` and `resume`: the stack is kept, nothing is drawn, and no input reaches the menu. */
  private suspended = false;
  /** Which focusable item had focus at `suspend`, and how deep the stack was, so `resume` can give it back. */
  private suspendedFocus: { index: number; depth: number } | null = null;

  constructor(root: HTMLElement, opts: MenuOptions = {}) {
    this.root = root;
    this.opts = opts;
    root.addEventListener('pointerdown', (e) => {
      root.classList.remove('controller-focus');
      // A click on bare panel keeps focus inside the menu, or Esc (heard on the root) would go unheard.
      if (e.target instanceof HTMLElement && !e.target.closest('button, input, select, label')) {
        requestAnimationFrame(() => {
          if (this.panel && !root.contains(document.activeElement)) this.panel.focus({ preventScroll: true });
        });
      }
    });
    root.addEventListener('keydown', (e) => {
      if (this.suspended) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        // The menu's alone, as on the map and terminal: reaching the game's own Esc, the press that resumes would pause
        // again at once. A held key acts once.
        e.stopPropagation();
        if (!e.repeat) this.back();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.moveFocus(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const screen = this.stack.at(-1);
        if (screen?.onStep || screen?.gridNavigation) {
          e.preventDefault();
          const step = e.key === 'ArrowRight' ? 1 : -1;
          if (screen.onStep) screen.onStep(step);
          else this.moveFocus(step, true);
        }
      }
    });
    // A hidden tab plays no animation: whatever is half way is finished, so it is never seen half way on return.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      if (this.stopLeave) this.clear();
      else if (this.stopEntrance) {
        this.panel?.classList.add('menu-instant');
        this.stopEntrance();
      }
    });
  }

  /** A screen is open. False as soon as a close starts, while the panel is still animating out. */
  get visible(): boolean {
    return !this.root.hidden && this.stack.length > 0 && !this.suspended;
  }

  controller(frame: GamepadFrame): void {
    if (this.suspended) return;
    if (gamepadUsed(frame)) this.root.classList.add('controller-focus');
    if (frame.pressed.has('B')) {
      this.back();
      return;
    }
    const direction = this.padNavigation.read(frame);
    const focused = document.activeElement;
    if (direction === 'Up' || direction === 'Down') this.moveFocus(direction === 'Down' ? 1 : -1);
    else if (direction === 'Left' || direction === 'Right') {
      const step = direction === 'Right' ? 1 : -1;
      const onStep = this.stack.at(-1)?.onStep;
      if (onStep) onStep(step);
      else if (focused instanceof HTMLInputElement && focused.type === 'range') {
        const value = focused.value;
        if (step > 0) focused.stepUp();
        else focused.stepDown();
        if (focused.value !== value) {
          focused.dispatchEvent(new Event('input', { bubbles: true }));
          focused.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (focused instanceof HTMLSelectElement) {
        const next = Math.max(0, Math.min(focused.options.length - 1, focused.selectedIndex + step));
        if (next !== focused.selectedIndex) {
          focused.selectedIndex = next;
          focused.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else this.moveFocus(step, true);
    }
    if (frame.pressed.has('A') && !direction) {
      const active = document.activeElement;
      if (active instanceof HTMLElement && this.root.contains(active)) active.click();
    }
  }

  /** The entrance of the last `show`, kept through an animated close; a plain `hide` forgets it. */
  get entrance(): Entrance | null {
    return this.lastEntrance;
  }

  show(screen: Screen, { entrance }: { entrance?: Entrance } = {}): void {
    // A show during a close is a new opening: toggling `hidden` lets whatever watches for one (the open sound) see it.
    if (this.endLeave()) this.root.hidden = true;
    this.suspended = false;
    this.suspendedFocus = null;
    this.lastEntrance = entrance ?? null;
    this.stack = [screen];
    this.render(this.lastEntrance);
  }

  push(screen: Screen): void {
    this.stack.push(screen);
    this.render();
  }

  /** Replace the top screen (e.g. after deleting a save). */
  refresh(): void {
    this.render();
  }

  back(): void {
    if (this.stack.length > 1) {
      this.stack.pop();
      this.render();
    } else {
      this.stack[0]?.onBack?.();
    }
  }

  /**
   * Close the menu. With `leave`, the panel animates out over whatever is behind it, taking no input: the menu counts as
   * closed from this call.
   */
  hide({ leave = false }: { leave?: boolean } = {}): void {
    if (leave && this.stopLeave) return;
    const panel = this.panel;
    if (!leave || !panel || !this.visible || document.hidden) {
      this.lastEntrance = null;
      this.clear();
      return;
    }
    this.stopEntrance?.();
    this.stack = [];
    this.applyAccessibility();
    const root = this.root;
    if (root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    root.inert = true;
    root.setAttribute('aria-hidden', 'true');
    root.classList.add('menu-leaving');
    panel.classList.add('menu-leave');
    const onEnd = (e: AnimationEvent): void => {
      if (e.target === panel) this.clear();
    };
    panel.addEventListener('animationend', onEnd);
    const timeout = setTimeout(() => this.clear(), LEAVE_TIMEOUT);
    this.stopLeave = () => {
      clearTimeout(timeout);
      panel.removeEventListener('animationend', onEnd);
      root.inert = false;
      root.removeAttribute('aria-hidden');
      root.classList.remove('menu-leaving');
    };
  }

  /**
   * Take the menu off the screen without closing it (a radio call played over it, episode-radio-intros D7): the stack is
   * kept, the overlay is emptied, and until `resume` the menu is not `visible` and takes no key or gamepad input. Screens
   * pushed or popped meanwhile change the stack only. Does nothing when the menu is closed or already suspended.
   */
  suspend(): void {
    if (this.suspended || !this.visible) return;
    const items = this.focusables();
    this.suspendedFocus = { index: items.indexOf(document.activeElement as HTMLElement), depth: this.stack.length };
    this.stopEntrance?.();
    this.suspended = true;
    this.panel = null;
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  /** Draw the top of the kept stack again, with focus where it was if that screen is still on top. Does nothing unless suspended. */
  resume(): void {
    if (!this.suspended) return;
    this.suspended = false;
    const at = this.suspendedFocus;
    this.suspendedFocus = null;
    this.render();
    if (at && at.index >= 0 && at.depth === this.stack.length) this.focusables()[at.index]?.focus();
  }

  /** Empty the overlay and hide it. */
  private clear(): void {
    this.stopEntrance?.();
    this.endLeave();
    this.suspended = false;
    this.suspendedFocus = null;
    this.stack = [];
    this.panel = null;
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  private endLeave(): boolean {
    const stop = this.stopLeave;
    if (!stop) return false;
    this.stopLeave = null;
    stop();
    return true;
  }

  private applyAccessibility(): void {
    this.root.classList.toggle('reduced-motion', this.opts.reducedMotion?.() ?? false);
    this.root.classList.toggle('reduced-flashing', this.opts.reducedFlashing?.() ?? false);
  }

  private render(entrance: Entrance | null = null): void {
    if (this.suspended) return;
    const screen = this.stack[this.stack.length - 1];
    if (!screen) return this.hide();
    this.stopEntrance?.();
    this.applyAccessibility();
    // An entrance's heading keeps the real title for screen readers beside the one that decodes on screen.
    const decoding = entrance && !screen.titleArt ? h('span', { 'aria-hidden': 'true', text: screen.title }) : null;
    const art = screen.titleArt?.() ?? decoding;
    const panel = h(
      'section',
      { class: `menu-panel ${screen.variant ?? ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'menu-title' },
      art
        ? h('h1', { id: 'menu-title' }, h('span', { class: 'sr-only', text: screen.title }), art)
        : h('h1', { id: 'menu-title', text: screen.title }),
      screen.subtitle ? h('p', { class: 'menu-sub', text: screen.subtitle }) : null,
      ...screen.build(this),
    );
    // Every screen above the root ends in a Back button (Esc and B do the same), so no screen needs its own.
    if (this.stack.length > 1 && !screen.ownBack) {
      const back = h('button', { class: 'menu-btn small menu-back', type: 'button', text: 'Back' });
      back.addEventListener('click', () => this.back());
      panel.append(back);
    }
    panel.tabIndex = -1;
    this.panel = panel;
    if (entrance) {
      if (document.hidden) panel.classList.add('menu-instant');
      else this.enter(panel, screen.title, decoding);
    }
    this.root.replaceChildren(panel);
    this.root.hidden = false;
    const first = panel.querySelector<HTMLElement>('[autofocus]') ?? panel.querySelector<HTMLElement>('button, input, select');
    (first ?? panel).focus();
  }

  /** Play the entrance on a new panel. The motion is CSS (menu.css); only the title's decode is scripted. */
  private enter(panel: HTMLElement, title: string, decoding: HTMLElement | null): void {
    panel.classList.add('menu-enter-visor');
    panel.querySelectorAll<HTMLElement>('.menu-btn').forEach((b, i) => b.style.setProperty('--i', String(i)));
    let frame: number | null = null;
    if (decoding && !(this.opts.reducedMotion?.() ?? false)) {
      let start: number | null = null;
      const tick = (now: number): void => {
        start ??= now;
        const done = Math.min(1, Math.max(0, (now - start - DECODE_DELAY) / DECODE_TIME));
        const resolved = Math.floor(done * title.length);
        decoding.textContent = title.slice(0, resolved) + scramble(title.slice(resolved));
        frame = done < 1 ? requestAnimationFrame(tick) : null;
      };
      decoding.textContent = scramble(title);
      frame = requestAnimationFrame(tick);
    }
    const onEnd = (e: AnimationEvent): void => {
      if (e.target === panel && ENTRANCE_ENDS.has(e.animationName)) this.stopEntrance?.();
    };
    panel.addEventListener('animationend', onEnd);
    const timeout = setTimeout(() => this.stopEntrance?.(), ENTRANCE_TIMEOUT);
    this.stopEntrance = () => {
      this.stopEntrance = null;
      clearTimeout(timeout);
      if (frame !== null) cancelAnimationFrame(frame);
      if (decoding) decoding.textContent = title;
      panel.removeEventListener('animationend', onEnd);
      panel.classList.remove('menu-enter-visor');
    };
  }

  private focusables(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('button:not([disabled]), input, select')];
  }

  private moveFocus(dir: number, horizontal = false): void {
    const items = this.focusables();
    if (items.length === 0) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (!horizontal && this.stack.at(-1)?.gridNavigation && i >= 0 && i < items.length - 1) {
      // Measure the current row width after any resize. The final button is outside the grid.
      const back = items.length - 1;
      let columns = 1;
      while (columns < back && items[columns]!.offsetTop === items[0]!.offsetTop) columns++;
      const row = Math.floor(i / columns) + dir;
      const target = row < 0 || row * columns >= back ? back : Math.min(i + dir * columns, back - 1);
      items[target]!.focus();
      return;
    }
    const next = items[(i + dir + items.length) % items.length];
    next?.focus();
  }
}
