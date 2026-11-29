import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import { TerminalPuzzleScreen } from './terminalPuzzle.ts';

/** Minimal fake DOM element sufficient to exercise TerminalPuzzleScreen in Node without jsdom. */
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

  get firstElementChild(): FakeEl | null {
    return this.children[0] ?? null;
  }

  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
    if (k === 'class') {
      this.classes = new Set(v.split(/\s+/).filter(Boolean));
    } else if (k === 'hidden') {
      this.hidden = true;
    }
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

function withFakeDom<T>(fn: (parent: HTMLElement) => T): T {
  const prevDoc = (globalThis as Record<string, unknown>)['document'];
  (globalThis as Record<string, unknown>)['document'] = {
    createElement: (tag: string) => new FakeEl(tag),
    createElementNS: (_ns: string, tag: string) => new FakeEl(tag),
  };
  try {
    return fn(new FakeEl('div') as unknown as HTMLElement);
  } finally {
    (globalThis as Record<string, unknown>)['document'] = prevDoc;
  }
}

test('TerminalPuzzleScreen opens on game:terminal, plays menu hover/click audio, and cancels cleanly on Escape', () => {
  withFakeDom((parent) => {
    const events = new EventBus();
    const sounds: SoundName[] = [];
    const solved: Array<{ id: string; puzzleId: string }> = [];
    let closed = 0;
    events.on('terminal:solved', (p) => solved.push(p));

    const screen = new TerminalPuzzleScreen({
      parent,
      events,
      playSound: (name) => sounds.push(name),
      close: () => {
        closed++;
      },
      timings: { fadeMs: 0, solveHoldMs: 0 },
    });

    assert.equal(screen.isOpen, false);
    events.emit('game:terminal', { id: 'r11_phase1_terminal', puzzleId: 'r11_phase1_a' });
    assert.equal(screen.isOpen, true);
    assert.deepEqual(sounds, ['terminalBoot']);

    // Hovering active tiles plays uiHover once per distinct tile; clicking plays uiSelect.
    screen.hoverTile(21);
    screen.hoverTile(21);
    screen.hoverTile(16);
    screen.rotateTile(21, 1);
    assert.deepEqual(sounds, ['terminalBoot', 'uiHover', 'uiHover', 'uiSelect']);

    // Pressing Escape cancels without emitting terminal:solved.
    const root = (parent as unknown as FakeEl).children[0]!;
    root.dispatch('keydown', { code: 'Escape' });
    assert.equal(closed, 1);
    assert.equal(screen.isOpen, false);
    assert.equal(solved.length, 0, 'cancel must not emit terminal:solved');
    assert.equal(sounds[sounds.length - 1], 'uiSelect');

    screen.dispose();
  });
});

test('TerminalPuzzleScreen solves r11_phase1_a, plays terminalSolved, closes, and emits terminal:solved', () => {
  withFakeDom((parent) => {
    const events = new EventBus();
    const sounds: SoundName[] = [];
    const solved: Array<{ id: string; puzzleId: string }> = [];
    let closed = 0;
    events.on('terminal:solved', (p) => solved.push(p));

    const screen = new TerminalPuzzleScreen({
      parent,
      events,
      playSound: (name) => sounds.push(name),
      close: () => {
        closed++;
      },
      timings: { fadeMs: 0, solveHoldMs: 0 },
    });

    events.emit('game:terminal', { id: 'r11_phase1_terminal', puzzleId: 'r11_phase1_a' });
    const targetRots: ReadonlyArray<[number, number]> = [
      [21, 3], [16, 0], [11, 1], [12, 2], [17, 0], [18, 3], [13, 0], [8, 1], [9, 3], [4, 1],
    ];
    for (const [idx, target] of targetRots) {
      while (screen.currentPuzzle && screen.currentPuzzle.rotAt(idx) !== target) {
        screen.rotateTile(idx, 1);
      }
    }

    assert.equal(closed, 1);
    assert.equal(screen.isOpen, false);
    assert.deepEqual(solved, [{ id: 'r11_phase1_terminal', puzzleId: 'r11_phase1_a' }]);
    assert.equal(sounds[0], 'terminalBoot');
    assert.equal(sounds[sounds.length - 1], 'terminalSolved');

    screen.dispose();
  });
});
