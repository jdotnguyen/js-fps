import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import type { SoundName } from '../audio/sounds.ts';
import { TerminalSwitchboardScreen } from './terminalSwitchboard.ts';

/** Minimal fake DOM element sufficient to exercise the overlay in Node without jsdom. */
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

  setAttribute(k: string, v: string): void {
    this.attrs.set(k, v);
    if (k === 'hidden') this.hidden = true;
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
    if (!list) this.listeners.set(type, (list = []));
    list.push(fn);
  }

  removeEventListener(type: string, fn: (e: any) => void): void {
    const list = this.listeners.get(type);
    const i = list ? list.indexOf(fn) : -1;
    if (list && i >= 0) list.splice(i, 1);
  }

  dispatch(type: string, ev: Record<string, unknown> = {}): void {
    const e = { preventDefault() {}, stopPropagation() {}, ...ev };
    for (const fn of this.listeners.get(type) ?? []) fn(e);
  }

  /** Depth-first search for the first element with a given attribute value. */
  find(attr: string, value: string): FakeEl | null {
    if (this.attrs.get(attr) === value) return this;
    for (const c of this.children) {
      const hit = c.find(attr, value);
      if (hit) return hit;
    }
    return null;
  }

  focus(): void {}
  remove(): void {}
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

function setup(parent: FakeEl) {
  const events = new EventBus();
  const sounds: SoundName[] = [];
  const toggles: string[] = [];
  const completed: Array<{ id: string; switchboardId: string }> = [];
  let closed = 0;
  events.on('switchboard:toggle', (p) => toggles.push(p.switchId));
  events.on('switchboard:completed', (p) => completed.push(p));
  const screen = new TerminalSwitchboardScreen({
    parent: parent as unknown as HTMLElement,
    events,
    playSound: (name) => sounds.push(name),
    close: () => {
      closed++;
    },
    timings: { fadeMs: 0, solveHoldMs: 0 },
  });
  return { events, sounds, toggles, completed, screen, closed: () => closed };
}

test('the switchboard opens on game:switchboard, plays hover/select audio per row, and backs out on Escape keeping flipped switches', () => {
  withFakeDom((parent) => {
    const t = setup(parent);
    assert.equal(t.screen.isOpen, false);
    t.events.emit('game:switchboard', { id: 'w12_terminal', switchboardId: 'r16_track_override' });
    assert.equal(t.screen.isOpen, true);
    assert.deepEqual(t.sounds, ['terminalBoot']);

    const root = parent.children[0]!;
    const readout = root.find('data-switch', 'traction_bus')!;
    assert.equal(readout.children[1]!.textContent, 'CUT (ADMIN OVERRIDE)');

    t.screen.hoverSwitch('traction_bus');
    t.screen.hoverSwitch('traction_bus');
    t.screen.hoverSwitch('maint_door');
    root.dispatch('keydown', { code: 'Digit1' });
    t.screen.hoverSwitch('traction_bus');
    assert.deepEqual(t.sounds, ['terminalBoot', 'uiHover', 'uiHover', 'uiSelect'], 'an engaged row no longer hovers');
    assert.deepEqual(t.toggles, ['traction_bus']);
    assert.equal(t.screen.current?.isEngaged('traction_bus'), true);
    assert.equal(readout.children[1]!.textContent, 'ONLINE', 'the readout updates as the switch flips');

    root.dispatch('keydown', { code: 'Escape' });
    assert.equal(t.screen.isOpen, false);
    assert.equal(t.closed(), 1);
    assert.equal(t.completed.length, 0, 'backing out never completes');

    t.events.emit('game:switchboard', { id: 'w12_terminal', switchboardId: 'r16_track_override' });
    assert.equal(t.screen.current?.isEngaged('traction_bus'), true, 'flipped switches stay flipped until level reset');
    root.dispatch('keydown', { code: 'Escape' });

    t.events.emit('level:reset' as never, {} as never);
    t.events.emit('game:switchboard', { id: 'w12_terminal', switchboardId: 'r16_track_override' });
    assert.equal(t.screen.current?.isEngaged('traction_bus'), false, 'a level reset clears them');
    t.screen.dispose();
  });
});

test('engaging the last override plays terminalSolved, closes, and emits switchboard:completed once', () => {
  withFakeDom((parent) => {
    const t = setup(parent);
    t.events.emit('game:switchboard', { id: 'w12_terminal', switchboardId: 'r16_track_override' });
    t.screen.engage('traction_bus');
    t.screen.engage('maint_door');
    assert.equal(t.completed.length, 0);
    t.screen.engage('car_b_interlock');
    assert.deepEqual(t.toggles, ['traction_bus', 'maint_door', 'car_b_interlock']);
    assert.deepEqual(t.completed, [{ id: 'w12_terminal', switchboardId: 'r16_track_override' }]);
    assert.equal(t.screen.isOpen, false);
    assert.equal(t.closed(), 1);
    assert.equal(t.sounds.filter((s) => s === 'terminalSolved').length, 1);
    t.screen.dispose();
  });
});
