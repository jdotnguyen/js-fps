/**
 * The one-word verb under the crosshair while examining (change `examine-objects` D4): Press, Twist, Slide, Open or
 * Take for the part the dot is on. A small label in the interact prompt's style (styles/hud.css `.examine-verb`).
 */
export class ExamineVerb {
  readonly el: HTMLElement;
  private text: string | null = null;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'examine-verb';
    this.el.setAttribute('aria-live', 'polite');
    this.el.hidden = true;
    parent.append(this.el);
  }

  /** Show `verb`, or nothing. */
  set(verb: string | null): void {
    if (verb === this.text) return;
    this.text = verb;
    this.el.textContent = verb ?? '';
    this.el.hidden = verb === null;
  }

  dispose(): void {
    this.el.remove();
  }
}
