import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { EMPTY_GAMEPAD, type GamepadFrame } from '../core/gamepad.ts';
import type { SoundName } from '../audio/sounds.ts';
import { getSignalLock } from '../game/signalLock.ts';
import { SignalLockScreen } from './signalTerminal.ts';

class FakeEl {
  readonly tagName: string;
  readonly style: Record<string, string> = {};
  readonly attrs = new Map<string, string>();
  readonly children: FakeEl[] = [];
  readonly listeners = new Map<string, Array<(e: any) => void>>();
  hidden = false;
  disabled = false;
  textContent = '';
  value = '';
  width = 560;
  height = 190;
  offsetWidth = 100;
  private classes = new Set<string>();
  readonly classList = {
    add: (...cs: string[]) => cs.forEach((c) => c && this.classes.add(c)),
    remove: (...cs: string[]) => cs.forEach((c) => c && this.classes.delete(c)),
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

  focus(): void {}
  remove(): void {}
}

function withFakeDom<T>(fn: (parent: FakeEl) => T): T {
  const prevDoc = (globalThis as Record<string, unknown>)['document'];
  (globalThis as Record<string, unknown>)['document'] = {
    createElement: (tag: string) => new FakeEl(tag),
  };
  try {
    return fn(new FakeEl('div'));
  } finally {
    if (prevDoc === undefined) delete (globalThis as Record<string, unknown>)['document'];
    else (globalThis as Record<string, unknown>)['document'] = prevDoc;
  }
}

function padFrame(pressed: string[]): GamepadFrame {
  return {
    ...EMPTY_GAMEPAD,
    connected: true,
    pressed: new Set(pressed as never),
  };
}

test('SignalLockScreen preserves tuning on Escape cancel, clears on level:reset, and emits 7 packets + signal:completed on solve', () => {
  withFakeDom((parent) => {
    const events = new EventBus();
    const sounds: SoundName[] = [];
    const packets: number[] = [];
    const completed: Array<{ id: string; lockId: string }> = [];
    let closed = 0;

    events.on('signal:packet', (p) => packets.push(p.sent));
    events.on('signal:completed', (p) => completed.push(p));

    const screen = new SignalLockScreen({
      parent: parent as unknown as HTMLElement,
      events,
      playSound: (name) => sounds.push(name),
      close: () => closed++,
      timings: { fadeMs: 0, solveHoldMs: 0, packetMs: 0 },
    });

    const def = getSignalLock('relay_tokyo_hold');
    events.emit('game:signal', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
    assert.equal(screen.isOpen, true);
    assert.ok(sounds.includes('terminalBoot'));

    // Tune partway and cancel via controller B -> keeps tuning, does not complete
    screen.setFrequency(def.targetFreq);
    assert.equal(screen.triggerFlush(), false, 'cannot flush with only frequency matched');
    assert.equal(screen.controller(padFrame(['B'])), true);
    assert.equal(screen.isOpen, false);
    assert.equal(closed, 1);
    assert.equal(completed.length, 0);

    // Reopen -> frequency preserved; finish tuning phase and flush all 7 packets
    events.emit('game:signal', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
    assert.equal(screen.current?.frequency, def.targetFreq);
    screen.setPhase(def.targetPhase);
    assert.equal(screen.controller(padFrame(['A'])), true);

    assert.deepEqual(packets, [1, 2, 3, 4, 5, 6, 7]);
    assert.deepEqual(completed, [{ id: 'relay_signal_console', lockId: 'relay_tokyo_hold' }]);
    assert.equal(screen.isOpen, false);
    assert.equal(closed, 2);

    // level:reset clears saved tuning back to initial defaults
    events.emit('level:reset' as never, {} as never);
    events.emit('game:signal', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' });
    assert.equal(screen.current?.frequency, def.initialFreq);
    assert.equal(screen.current?.phase, def.initialPhase);

    screen.dispose();
  });
});
