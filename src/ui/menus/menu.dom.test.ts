/** The menu's entrance, close and decoding title (openspec animate-pause-menu D2, D5, D6, D8), on a minimal DOM stub. */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';

type Listener = (e: unknown) => void;

class El {
  tag: string;
  offsetTop = 0;
  className = '';
  hidden = false;
  inert = false;
  attrs: Record<string, string> = {};
  vars: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  private own = '';
  private readonly listeners = new Map<string, Set<Listener>>();
  style = { setProperty: (k: string, v: string) => void (this.vars[k] = v) };
  classList = {
    add: (c: string) => void (this.className = [...new Set([...this.classes(), c])].join(' ')),
    remove: (c: string) => void (this.className = this.classes().filter((x) => x !== c).join(' ')),
    toggle: (c: string, on: boolean) => (on ? this.classList.add(c) : this.classList.remove(c)),
    contains: (c: string) => this.classes().includes(c),
  };
  constructor(tag: string) {
    this.tag = tag;
  }
  private classes(): string[] {
    return this.className.split(' ').filter(Boolean);
  }
  get textContent(): string {
    return this.own + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v: string) {
    this.own = v;
    this.children = [];
  }
  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }
  removeAttribute(k: string): void {
    delete this.attrs[k];
  }
  append(...cs: Array<El | string>): void {
    for (const c of cs) {
      const child = typeof c === 'string' ? Object.assign(new El('#text'), { own: c }) : c;
      child.parent = this;
      this.children.push(child);
    }
  }
  replaceChildren(...cs: El[]): void {
    if (this.contains(doc.activeElement) && doc.activeElement !== this) doc.activeElement = null;
    for (const c of this.children) c.parent = null;
    this.children = [];
    this.append(...cs);
  }
  contains(other: El | null): boolean {
    for (let n = other; n; n = n.parent) if (n === this) return true;
    return false;
  }
  all(): El[] {
    return this.children.flatMap((c) => [c, ...c.all()]);
  }
  private matches(selector: string): boolean {
    return selector.split(',').some((s) => {
      const part = s.trim();
      if (part === '[autofocus]') return 'autofocus' in this.attrs;
      if (part.startsWith('.')) return this.classList.contains(part.slice(1));
      return this.tag === part.split(':')[0];
    });
  }
  querySelector(selector: string): El | null {
    return this.all().find((n) => n.matches(selector)) ?? null;
  }
  querySelectorAll(selector: string): El[] {
    return this.all().filter((n) => n.matches(selector));
  }
  addEventListener(type: string, fn: Listener): void {
    (this.listeners.get(type) ?? this.listeners.set(type, new Set()).get(type)!).add(fn);
  }
  removeEventListener(type: string, fn: Listener): void {
    this.listeners.get(type)?.delete(fn);
  }
  emit(type: string, e: Record<string, unknown> = {}): void {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn({ target: this, preventDefault: () => undefined, ...e });
  }
  focus(): void {
    doc.activeElement = this;
  }
  blur(): void {
    if (doc.activeElement === this) doc.activeElement = null;
  }
}

const doc = Object.assign(new El('#document'), {
  activeElement: null as El | null,
  createElement: (tag: string) => new El(tag),
});
let frames = new Map<number, (now: number) => void>();
let nextFrame = 0;
const g = globalThis as Record<string, unknown>;
g['document'] = doc;
g['requestAnimationFrame'] = (fn: (now: number) => void) => (frames.set(++nextFrame, fn), nextFrame);
g['cancelAnimationFrame'] = (id: number) => void frames.delete(id);

const { Menu } = await import('./menu.ts');
const { button } = await import('../dom.ts');
type Screen = import('./menu.ts').Screen;

function make(t: TestContext, opts: { reducedMotion?: boolean; reducedFlashing?: boolean } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  doc.hidden = false;
  doc.activeElement = null;
  frames = new Map();
  const root = new El('div');
  root.hidden = true;
  const menu = new Menu(root as unknown as HTMLElement, {
    reducedMotion: () => !!opts.reducedMotion,
    reducedFlashing: () => !!opts.reducedFlashing,
  });
  const clicks: string[] = [];
  const sub: Screen = { title: 'Settings', build: () => [button('Back', () => clicks.push('back')) as unknown as Node] };
  const pause: Screen = {
    title: 'Save station',
    build: () => ['Resume', 'Settings', 'Quit'].map((l) => button(l, () => clicks.push(l)) as unknown as Node),
  };
  const panel = (): El => root.children[0]!;
  const heading = (): El => panel().querySelector('h1')!;
  return { root, menu, clicks, sub, pause, panel, heading };
}

/** What a screen reader reads: everything not hidden from it. */
const spoken = (n: El): string =>
  n.attrs['aria-hidden'] === 'true' ? '' : n.children.length ? n.children.map(spoken).join('') : n.textContent;

test('push, back and refresh never replay the entrance, and keep the last one', (t) => {
  const { menu, pause, sub, panel, heading } = make(t);
  menu.show(pause, { entrance: 'visor' });
  for (const [what, act] of [
    ['push', () => menu.push(sub)],
    ['back', () => menu.back()],
    ['refresh', () => menu.refresh()],
  ] as const) {
    act();
    assert.ok(!panel().classList.contains('menu-enter-visor') && !panel().classList.contains('menu-instant'), what);
    assert.equal(heading().children.length, 0, `${what}: no decoding heading`);
    assert.equal(menu.entrance, 'visor', what);
    assert.equal(frames.size, 0, `${what}: the old decode stopped`);
  }
});

test('a close with a leave is closed at once, takes no input, and empties after its animation', (t) => {
  const { root, menu, pause, panel } = make(t);
  menu.show(pause, { entrance: 'visor' });
  menu.hide({ leave: true });
  assert.equal(menu.visible, false);
  assert.equal(root.hidden, false, 'still drawn');
  assert.equal(root.inert, true);
  assert.equal(root.attrs['aria-hidden'], 'true');
  assert.equal(doc.activeElement, null, 'focus let go');
  assert.ok(panel().classList.contains('menu-leave') && !panel().classList.contains('menu-enter-visor'), 'the entrance is cut short');
  assert.equal(menu.entrance, 'visor', 'kept for whatever reacts to the close');
  menu.back();
  menu.hide({ leave: true });
  assert.ok(panel().classList.contains('menu-leave'), 'a second close changes nothing');
  panel().emit('animationend', { animationName: 'menu-leave' });
  assert.equal(root.hidden, true);
  assert.equal(root.children.length, 0);
  assert.equal(root.inert, false);
  assert.ok(!('aria-hidden' in root.attrs) && !root.classList.contains('menu-leaving'));
});

test('a show during the leave restores a live panel, and the old leave does nothing more', (t) => {
  const { root, menu, pause, panel } = make(t);
  menu.show(pause, { entrance: 'visor' });
  menu.hide({ leave: true });
  const old = panel();
  const opened: boolean[] = [];
  let hidden = root.hidden;
  Object.defineProperty(root, 'hidden', { get: () => hidden, set: (v: boolean) => (opened.push(v), (hidden = v)) });
  menu.show(pause, { entrance: 'visor' });
  assert.deepEqual(opened, [true, false], 'seen as a new opening by whatever watches `hidden`');
  assert.notEqual(panel(), old);
  assert.equal(menu.visible, true);
  assert.equal(root.inert, false);
  assert.ok(!('aria-hidden' in root.attrs) && !root.classList.contains('menu-leaving'));
  assert.ok(panel().classList.contains('menu-enter-visor'));
  assert.equal(doc.activeElement, panel().querySelector('.menu-btn'));
  old.emit('animationend', { animationName: 'menu-leave' });
  t.mock.timers.tick(200);
  assert.equal(root.hidden, false);
  assert.equal(root.children.length, 1);
});

test('a plain hide is immediate, forgets the entrance, and a leave after it does nothing', (t) => {
  const { root, menu, pause } = make(t);
  menu.show(pause, { entrance: 'visor' });
  menu.hide();
  assert.equal(root.hidden, true);
  assert.equal(root.children.length, 0);
  assert.equal(menu.entrance, null);
  assert.equal(frames.size, 0);
  menu.hide({ leave: true });
  assert.equal(root.hidden, true);
  assert.equal(menu.entrance, null);
  assert.ok(!root.classList.contains('menu-leaving'));
});

test('a hidden tab gets the panel finished, with no leave', (t) => {
  const { root, menu, pause, panel, heading } = make(t);
  doc.hidden = true;
  menu.show(pause, { entrance: 'visor' });
  assert.ok(panel().classList.contains('menu-instant') && !panel().classList.contains('menu-enter-visor'));
  assert.equal(menu.entrance, 'visor');
  assert.equal(heading().children[1]!.textContent, 'Save station');
  assert.equal(frames.size, 0);
  menu.hide({ leave: true });
  assert.equal(root.hidden, true);
});

test('a tab hidden part way through finishes the entrance, or the leave', (t) => {
  const { root, menu, pause, panel, heading } = make(t);
  menu.show(pause, { entrance: 'visor' });
  doc.hidden = true;
  doc.emit('visibilitychange');
  assert.ok(panel().classList.contains('menu-instant') && !panel().classList.contains('menu-enter-visor'));
  assert.equal(heading().children[1]!.textContent, 'Save station');
  doc.hidden = false;
  menu.show(pause, { entrance: 'visor' });
  menu.hide({ leave: true });
  doc.hidden = true;
  doc.emit('visibilitychange');
  assert.equal(root.hidden, true);
});

test('Esc is the menu’s own: it goes back or resumes, never reaches the game, and a held key acts once', (t) => {
  const { root, menu, pause, sub, heading } = make(t);
  let resumed = 0;
  let stopped = 0;
  const esc = (repeat = false): void => root.emit('keydown', { key: 'Escape', repeat, stopPropagation: () => stopped++ });
  menu.show({ ...pause, onBack: () => resumed++ }, { entrance: 'visor' });
  menu.push(sub);
  esc();
  assert.equal(heading().textContent, 'Save station', 'back from the sub-screen');
  assert.equal(resumed, 0);
  esc(true);
  assert.equal(resumed, 0, 'a repeat does nothing');
  esc();
  assert.equal(resumed, 1);
  assert.equal(stopped, 3, 'every press stays in the menu, repeats too');
});

const pad = (pressed: string[], down: string[] = []) =>
  ({ connected: true, down: new Set(down), pressed: new Set(pressed), move: { x: 0, y: 0 }, look: { x: 0, y: 0 } }) as unknown as Parameters<InstanceType<typeof Menu>['controller']>[0];

test('a grid follows the current columns, including a short last row and Back', (t) => {
  const { root, menu, pause, panel } = make(t);
  menu.show(pause);
  menu.push({ ...pause, gridNavigation: true });
  const items = panel().querySelectorAll('button');
  items[2]!.offsetTop = 100;
  root.emit('keydown', { key: 'ArrowRight' });
  assert.equal(doc.activeElement, items[1]);
  menu.controller(pad([], ['Down']));
  assert.equal(doc.activeElement, items[2]);
  root.emit('keydown', { key: 'ArrowDown' });
  assert.equal(doc.activeElement, items[3]);
  root.emit('keydown', { key: 'ArrowDown' });
  assert.equal(doc.activeElement, items[0]);
  items[1]!.offsetTop = 50;
  root.emit('keydown', { key: 'ArrowDown' });
  assert.equal(doc.activeElement, items[1]);
});

test('horizontal navigation only reaches the current visible screen', (t) => {
  const { root, menu, sub, pause } = make(t);
  const steps: number[] = [];
  menu.show(pause);
  menu.push({ ...sub, onStep: (step) => steps.push(step) });
  root.emit('keydown', { key: 'ArrowRight' });
  menu.controller(pad([], ['Left']));
  menu.suspend();
  root.emit('keydown', { key: 'ArrowLeft' });
  menu.controller(pad([], ['Right']));
  menu.resume();
  menu.back();
  root.emit('keydown', { key: 'ArrowRight' });
  assert.deepEqual(steps, [1, -1]);
});

test('a suspended menu is not visible, draws nothing and takes no key or gamepad input, and resume gives the same screen back', (t) => {
  const { root, menu, pause, sub, clicks, heading, panel } = make(t);
  let backs = 0;
  menu.show({ ...pause, onBack: () => backs++ });
  menu.push(sub);
  const buttons = () => panel().querySelectorAll('button');
  (buttons()[0] as unknown as El).focus();
  menu.suspend();
  assert.equal(menu.visible, false);
  assert.equal(root.hidden, true);
  assert.equal(root.children.length, 0);
  root.emit('keydown', { key: 'Escape', repeat: false, stopPropagation: () => undefined });
  menu.controller(pad(['B']));
  menu.controller(pad(['A']));
  assert.deepEqual(clicks, [], 'the gamepad pressed nothing');
  assert.equal(backs, 0);
  menu.resume();
  assert.equal(menu.visible, true);
  assert.equal(heading().textContent, 'Settings', 'the screen that was on top');
  assert.equal(doc.activeElement, buttons()[0], 'focus is where it was');
  menu.back();
  assert.equal(heading().textContent, 'Save station', 'the stack under it was kept');
});

test('screens pushed while suspended are drawn only on resume, with the first item focused', (t) => {
  const { root, menu, pause, sub, heading, panel } = make(t);
  menu.show(pause);
  menu.suspend();
  menu.push(sub);
  assert.equal(root.children.length, 0, 'not drawn while suspended');
  menu.resume();
  assert.equal(heading().textContent, 'Settings');
  assert.equal(doc.activeElement, panel().querySelector('button'));
});

test('suspend does nothing on a closed menu, resume does nothing unless suspended, and hide and show end a suspension', (t) => {
  const { root, menu, pause } = make(t);
  menu.suspend();
  menu.resume();
  assert.equal(menu.visible, false);
  assert.equal(root.hidden, true);
  menu.show(pause);
  menu.resume();
  assert.equal(menu.visible, true);
  menu.suspend();
  menu.hide();
  menu.resume();
  assert.equal(menu.visible, false, 'a hidden menu stays hidden');
  menu.show(pause);
  menu.suspend();
  menu.show(pause);
  assert.equal(menu.visible, true, 'a new show is not suspended');
});
