import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { getChemPuzzle, solveChemPuzzle } from '../game/chemPuzzle.ts';
import { ChemPuzzleScreen, type ChemPuzzleSound } from './chemPuzzle.ts';

class FakeEl {
  readonly tagName: string;
  readonly style: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly children: FakeEl[] = [];
  readonly listeners = new Map<string, Array<(e: any) => void>>();
  hidden = false;
  disabled = false;
  textContent = '';
  offsetWidth = 100;
  private classes = new Set<string>();
  readonly classList = {
    add: (...cs: string[]) => cs.forEach((c) => c && this.classes.add(c)),
    remove: (...cs: string[]) => cs.forEach((c) => this.classes.delete(c)),
    toggle: (c: string, force?: boolean) => {
      const on = force ?? !this.classes.has(c);
      if (on) this.classes.add(c);
      else this.classes.delete(c);
      return on;
    },
    contains: (c: string) => this.classes.has(c),
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }

  set className(v: string) {
    this.classes = new Set(v.split(/\s+/).filter(Boolean));
  }

  get className(): string {
    return [...this.classes].join(' ');
  }

  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
    if (k === 'class') this.className = v;
    else if (k === 'hidden') this.hidden = true;
  }

  append(...nodes: Array<FakeEl | string>): void {
    for (const n of nodes) {
      if (typeof n === 'string') this.textContent += n;
      else this.children.push(n);
    }
  }

  replaceChildren(...nodes: FakeEl[]): void {
    this.children.length = 0;
    this.children.push(...nodes);
  }

  addEventListener(type: string, fn: (e: any) => void): void {
    let list = this.listeners.get(type);
    if (!list) {
      list = [];
      this.listeners.set(type, list);
    }
    list.push(fn);
  }

  removeEventListener(type: string, fn: (e: any) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    const i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
  }

  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const e = { preventDefault() {}, stopPropagation() {}, ...ev };
    for (const fn of this.listeners.get(type) ?? []) fn(e);
  }

  focus(): void {}
  remove(): void {}
}

function findAll(root: FakeEl, pred: (el: FakeEl) => boolean): FakeEl[] {
  const out: FakeEl[] = [];
  const walk = (el: FakeEl): void => {
    if (pred(el)) out.push(el);
    for (const c of el.children) walk(c);
  };
  walk(root);
  return out;
}

function withFakeDom<T>(fn: (parent: FakeEl) => T): T {
  const prevDoc = (globalThis as Record<string, unknown>)['document'];
  (globalThis as Record<string, unknown>)['document'] = {
    createElement: (tag: string) => new FakeEl(tag),
    createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
  };
  try {
    return fn(new FakeEl('div'));
  } finally {
    (globalThis as Record<string, unknown>)['document'] = prevDoc;
  }
}

test('ChemPuzzleScreen solves a variant via adjacent buttons, plays synthesis cues, and emits chemPuzzle:solved', () => {
  withFakeDom((parent) => {
    const events = new EventBus();
    const sounds: ChemPuzzleSound[] = [];
    const solvedEvents: Array<{ id: string; puzzleId: string; variantId: string; moves: number }> = [];
    let closedCount = 0;

    events.on('chemPuzzle:solved', (p) => solvedEvents.push(p));

    const screen = new ChemPuzzleScreen({
      parent: parent as unknown as HTMLElement,
      events,
      playSound: (kind) => sounds.push(kind),
      close: () => {
        closedCount++;
      },
      timings: { fadeMs: 0, pourMs: 0, equalizeHoldMs: 0, drainMs: 0, completeHoldMs: 0 },
    });

    events.emit('game:chemPuzzle', { id: 'synth_bench', puzzleId: 'ep02_josh_synth', variantIndex: 0 });
    assert.equal(screen.isOpen, true);

    const root = parent.children[0]!;
    const buttons = findAll(root, (el) => el.classList.contains('chem-pour-btn'));
    assert.equal(buttons.length, 4, 'left has 1 button, middle has 2, right has 1');

    const findBtn = (from: number, to: number): FakeEl => {
      const b = buttons.find((el) => el.attrs.get('data-from') === String(from) && el.attrs.get('data-to') === String(to));
      assert.ok(b, `missing pour button ${from}->${to}`);
      return b;
    };

    const def = getChemPuzzle('ep02_josh_synth', 0);
    const sol = solveChemPuzzle(def)!;
    for (const move of sol) {
      const btn = findBtn(move.from, move.to);
      assert.equal(btn.disabled, false);
      btn.dispatch('click');
    }

    assert.equal(screen.isOpen, false);
    assert.equal(closedCount, 1);
    assert.deepEqual(solvedEvents, [
      { id: 'synth_bench', puzzleId: 'ep02_josh_synth', variantId: 'ep02_josh_synth_a', moves: 5 },
    ]);
    assert.ok(sounds.includes('pour'));
    assert.ok(sounds.includes('equalized'));
    assert.ok(sounds.includes('synthesize'));
    assert.ok(sounds.includes('complete'));

    screen.dispose();
  });
});

test('ChemPuzzleScreen cancels cleanly on Escape and preserves liquid state on reopen', () => {
  withFakeDom((parent) => {
    const events = new EventBus();
    let solvedCount = 0;
    let closedCount = 0;
    events.on('chemPuzzle:solved', () => {
      solvedCount++;
    });

    const screen = new ChemPuzzleScreen({
      parent: parent as unknown as HTMLElement,
      events,
      close: () => {
        closedCount++;
      },
      timings: { fadeMs: 0, pourMs: 0, equalizeHoldMs: 0, drainMs: 0, completeHoldMs: 0 },
    });

    screen.open('synth_bench', 'ep02_josh_synth', 1);
    const root = parent.children[0]!;
    const btn = findAll(root, (el) => el.attrs.get('data-from') === '2' && el.attrs.get('data-to') === '1')[0]!;
    btn.dispatch('click');

    // Step back via Escape
    root.dispatch('keydown', { code: 'Escape' });
    assert.equal(screen.isOpen, false);
    assert.equal(closedCount, 1);
    assert.equal(solvedCount, 0);

    // Reopen same machine & variant: transfer count is preserved (1)
    screen.open('synth_bench', 'ep02_josh_synth', 1);
    const movesEl = findAll(root, (el) => el.classList.contains('chem-footer-moves'))[0]!;
    assert.equal(movesEl.textContent, 'TRANSFERS: 1');

    screen.dispose();
  });
});
