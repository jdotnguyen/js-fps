import type { EventBus } from '../../core/events.ts';
import type { SettingsStore } from '../../core/settings.ts';
import { h } from '../dom.ts';

/** Speaker name colours (ADR-0012: name in their colour). Unknown speakers use the visor colour. */
const COLORS: Record<string, string> = { engineer: '#ffc27a', medic: '#8fd0ff', player: '#b9f5c9', pa: '#d0d0d0', chief: '#d6a8ff', nurse: '#ffb3c7' };

/** A run of subtitle text: `clue` when the author wrapped it in asterisks (`*word*`, examine-objects D11). */
export interface ClueRun {
  text: string;
  clue: boolean;
}

/**
 * Splits a line at its `*word*` pairs. The asterisks are dropped from a pair; one with no partner (or with
 * a space just inside it, as in "Level *3 only") stays as written.
 */
export function parseClues(text: string): ClueRun[] {
  const runs: ClueRun[] = [];
  let last = 0;
  for (const m of text.matchAll(/\*(?=\S)([^*]*?\S)\*/g)) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index), clue: false });
    runs.push({ text: m[1]!, clue: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) runs.push({ text: text.slice(last), clue: false });
  return runs;
}

/** The line's text as spans, a clue word in the `subtitle-clue` class. Text goes in as text, never as markup. */
export function clueSpans(text: string): HTMLElement[] {
  return parseClues(text).map((r) => h('span', r.clue ? { class: 'subtitle-clue', text: r.text } : { text: r.text }));
}

/**
 * Subtitles (ADR-0012), bottom centre: the speaker's name in their colour, two lines max,
 * on a background box. Driven by the speech manager's `subtitle:show/hide`;
 * hidden when the Subtitles setting is off.
 */
export class Subtitles {
  private readonly el: HTMLElement;
  private readonly lines = new Map<string, HTMLElement>();

  constructor(parent: HTMLElement, events: EventBus, settings: SettingsStore) {
    this.el = h('div', { class: 'subtitles', 'aria-live': 'polite' });
    parent.append(this.el);
    events.on('subtitle:show', (s) => {
      if (!settings.get().subtitles) return;
      this.lines.get(s.id)?.remove();
      const row = h(
        'p',
        { class: `subtitle${s.channel === 'radio' ? ' radio' : ''}` },
        h('span', { class: 'subtitle-name', style: `color:${COLORS[s.speaker] ?? 'var(--visor)'}`, text: `${s.name}${s.channel === 'radio' ? ' [radio]' : ''}: ` }),
        ...clueSpans(s.text),
      );
      this.lines.delete(s.id);
      if (this.lines.size >= 2) {
        const oldest = this.lines.keys().next().value!;
        this.lines.get(oldest)?.remove();
        this.lines.delete(oldest);
      }
      this.lines.set(s.id, row);
      if (s.channel === 'pa') this.el.prepend(row);
      else this.el.append(row);
    });
    events.on('subtitle:hide', ({ id }) => {
      this.lines.get(id)?.remove();
      this.lines.delete(id);
    });
    events.on('game:mode', ({ mode }) => {
      if (mode === 'title') this.clear();
    });
  }

  clear(): void {
    this.el.replaceChildren();
    this.lines.clear();
  }
}
