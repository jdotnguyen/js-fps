import { h } from './dom.ts';

/** Short status messages ("Checkpoint", "Game saved") in the corner. */
export class Toasts {
  private readonly root: HTMLElement;
  private readonly stack: ResizeObserver;

  constructor(parent: HTMLElement) {
    this.root = h('div', { class: 'toasts', 'aria-live': 'polite' });
    parent.append(this.root);
    // Pickups can coincide with a checkpoint. Leave room for the actual
    // stack, including wrapped details, without measuring it every frame.
    this.stack = new ResizeObserver(([entry]) => {
      if (entry) parent.style.setProperty('--toast-stack-height', entry.contentRect.height + 'px');
    });
    this.stack.observe(this.root);
  }

  show(text: string, detail = '', ms = 2800): void {
    const t = h('div', { class: 'toast' }, h('strong', { text }), detail ? h('span', { text: detail }) : null);
    this.root.append(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => {
      t.classList.remove('in');
      setTimeout(() => t.remove(), 400);
    }, ms);
  }

  dispose(): void {
    this.stack.disconnect();
    this.root.parentElement?.style.removeProperty('--toast-stack-height');
    this.root.remove();
  }
}
