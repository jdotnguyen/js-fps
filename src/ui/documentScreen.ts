import type { EventBus } from '../core/events.ts';
import { GamepadNavigation, type GamepadFrame } from '../core/gamepad.ts';
import type { SoundName } from '../audio/sounds.ts';
import type { DocumentTable } from '../data/types/documents.ts';
import { h } from './dom.ts';

declare module '../core/events.ts' {
  interface EventMap {
    /** A `document` prop was used (readable-documents spec): the session opens the page. */
    'document:open': { id: string };
    /** A document's page was put down: the session sets `read:<id>`; a scene may wait for it. */
    'document:read': { id: string };
  }
}

export interface DocumentScreenDeps {
  parent: HTMLElement;
  events: EventBus;
  documents: DocumentTable;
  /** Play a UI sound (`uiSelect` as the page is put down). */
  playSound: (name: SoundName, gain?: number) => void;
  /** Resume play and lock the pointer again. */
  close: () => void;
}

/**
 * The flat page of a readable document (spec readable-documents, openspec ep02-vault-checkpoint D4). Opens on
 * `game:document` (the game is paused, as for the terminal puzzle): a sheet of paper over a dimmed screen, the title on
 * top and the lines below in a typewriter face with spaces kept. `E`, `Esc` or a click puts it down: the key is stopped
 * here so the game does not also see it, then play resumes and `document:read` is emitted.
 */
export class DocumentScreen {
  private readonly d: DocumentScreenDeps;
  private readonly root: HTMLElement;
  private readonly paper: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly unsubs: Array<() => void> = [];
  private openId: string | null = null;
  private readonly padNavigation = new GamepadNavigation();

  constructor(deps: DocumentScreenDeps) {
    this.d = deps;
    this.titleEl = h('h2', { class: 'doc-title', id: 'doc-title' });
    this.bodyEl = h('pre', { class: 'doc-body' });
    this.paper = h('article', { class: 'doc-paper' }, this.titleEl, this.bodyEl);
    this.hint = h('p', { class: 'doc-hint' });
    this.root = h(
      'div',
      { class: 'doc-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'doc-title', hidden: true, tabindex: -1 },
      this.paper,
      this.hint,
    );
    this.root.addEventListener('keydown', this.onKeyDown);
    this.root.addEventListener('click', this.onClick);
    deps.parent.append(this.root);
    this.unsubs.push(
      deps.events.on('game:document', ({ id }) => this.open(id)),
      // Anything else that leaves the pause (a restart, quitting) takes the page with it, unannounced.
      deps.events.on('game:mode', ({ mode }) => {
        if (mode !== 'paused') this.hide();
      }),
    );
  }

  get isOpen(): boolean {
    return this.openId !== null;
  }

  get currentId(): string | null {
    return this.openId;
  }

  controller(frame: GamepadFrame): void {
    if (!this.isOpen) return;
    if (frame.pressed.has('B')) this.putDown();
    else {
      const direction = this.padNavigation.read(frame);
      if (direction === 'Up' || direction === 'Down') this.paper.scrollTop += direction === 'Down' ? 60 : -60;
    }
  }

  open(id: string): void {
    const doc = this.d.documents[id];
    if (!doc) {
      console.warn(`[document] no document "${id}"`);
      this.d.close();
      return;
    }
    this.openId = id;
    this.titleEl.textContent = doc.title;
    this.bodyEl.textContent = doc.lines.join('\n');
    this.hint.textContent = doc.kind === 'map' ? '[E] / [Esc] / [B]  Close terminal' : '[E] / [Esc] / [B]  Put it down';
    this.paper.className = `doc-paper doc-${doc.kind ?? 'memo'}`;
    this.root.hidden = false;
    this.root.focus({ preventScroll: true });
    void this.root.offsetWidth;
    this.root.classList.add('visible');
  }

  /** Put the page down: resume play, then announce it was read. */
  putDown(): void {
    const id = this.openId;
    if (id === null) return;
    this.d.playSound('uiSelect');
    this.hide();
    this.d.close();
    this.d.events.emit('document:read', { id });
  }

  dispose(): void {
    for (const u of this.unsubs) u();
    this.unsubs.length = 0;
    this.root.removeEventListener('keydown', this.onKeyDown);
    this.root.removeEventListener('click', this.onClick);
    this.root.remove();
  }

  private hide(): void {
    this.openId = null;
    this.root.hidden = true;
    this.root.classList.remove('visible');
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyE' && e.code !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) this.putDown();
  };

  private readonly onClick = (): void => this.putDown();
}
