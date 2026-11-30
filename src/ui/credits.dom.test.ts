/** The credits' card sequence and its interlude (end-credits spec; openspec post-credits-two-weeks-before D2), on a minimal DOM stub. */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';

type Listener = (e: unknown) => void;

class El {
  tag: string;
  className = '';
  hidden = false;
  children: El[] = [];
  vars: Record<string, string> = {};
  style = { transform: '', setProperty: (name: string, value: string) => void (this.vars[name] = value) };
  offsetWidth = 800;
  clientWidth = 800;
  clientHeight = 600;
  scrollHeight = 2000;
  /** Visor frames drawn on this canvas. */
  draws = 0;
  private own = '';
  classList = {
    add: (...c: string[]) => void (this.className = [...new Set([...this.classes(), ...c])].join(' ')),
    remove: (...c: string[]) => void (this.className = this.classes().filter((x) => !c.includes(x)).join(' ')),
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
  setAttribute(): void {}
  append(...cs: Array<El | string>): void {
    for (const c of cs) this.children.push(typeof c === 'string' ? Object.assign(new El('#text'), { textContent: c }) : c);
  }
  replaceChildren(...cs: El[]): void {
    this.children = [];
    this.append(...cs);
  }
  find(className: string): El | null {
    for (const c of this.children) {
      if (c.classList.contains(className)) return c;
      const deeper = c.find(className);
      if (deeper) return deeper;
    }
    return null;
  }
  getContext(): unknown {
    // Every drawing call is a no-op; one `clearRect` per visor frame is counted.
    const sink: unknown = new Proxy(() => sink, { get: () => sink, set: () => true });
    return new Proxy({}, { get: (_, k) => (k === 'clearRect' ? () => void this.draws++ : () => sink), set: () => true });
  }
  addEventListener(): void {}
  removeEventListener(): void {}
  focus(): void {}
}

const keys = new Map<string, Set<Listener>>();
let frames = new Map<number, (now: number) => void>();
let nextFrame = 0;
const g = globalThis as Record<string, unknown>;
g['document'] = { createElement: (tag: string) => new El(tag) };
g['window'] = { innerWidth: 800, innerHeight: 600, devicePixelRatio: 1 };
g['matchMedia'] = () => ({ matches: false });
g['requestAnimationFrame'] = (fn: (now: number) => void) => (frames.set(++nextFrame, fn), nextFrame);
g['cancelAnimationFrame'] = (id: number) => void frames.delete(id);
g['addEventListener'] = (type: string, fn: Listener) => void (keys.get(type) ?? keys.set(type, new Set()).get(type)!).add(fn);
g['removeEventListener'] = (type: string, fn: Listener) => void keys.get(type)?.delete(fn);

const { EndCredits } = await import('./credits.ts');
const { default: creditsJson } = await import('../data/episodes/ep01/credits.json', { with: { type: 'json' } });
const { validateCredits } = await import('../data/types/credits.ts');
const { validate } = await import('../core/validate.ts');
const EP01_CREDITS = validate(validateCredits, creditsJson, 'data/episodes/ep01/credits.json');

/** Card on screen (900 in, 2100 hold), then its fade-out and the gap before the next. */
const SHOWN_MS = 3000;
const OUT_MS = 1150;
/** The slice's credits start on the first JUSTIN NGUYEN card (the cutscene has shown the title). */
const CARDS = 4;

function frame(): void {
  const due = [...frames.values()];
  frames = new Map();
  for (const fn of due) fn(performance.now());
}

/** Press a key as the browser would deliver it to the capture listener; returns what the credits did with it. */
function press(key: string): { prevented: boolean; stopped: boolean } {
  const done = { prevented: false, stopped: false };
  for (const fn of [...(keys.get('keydown') ?? [])]) fn({ key, preventDefault: () => (done.prevented = true), stopPropagation: () => (done.stopped = true) });
  return done;
}

function rig(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  keys.clear();
  frames = new Map();
  const parent = new El('body');
  const credits = new EndCredits(parent as unknown as HTMLElement);
  const root = parent.children[0]!;
  const stage = root.find('credits-stage')!;
  const visor = root.find('credits-visor')!;
  const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
  const tick = async (ms: number): Promise<void> => {
    t.mock.timers.tick(ms);
    await flush();
  };
  /** Run the headline cards to the end, stopping just before or after the last one's gap. */
  const cards = async (): Promise<void> => {
    for (let i = 0; i < CARDS; i++) {
      await tick(SHOWN_MS);
      await tick(OUT_MS);
    }
  };
  const scrolling = (): boolean => stage.find('credits-scroll-track') !== null;
  return { credits, root, stage, visor, flush, tick, cards, scrolling };
}

/** An interlude the test ends by hand, logging what the credits ask of it. */
function interlude() {
  const log: string[] = [];
  let signal: AbortSignal | null = null;
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  return {
    log,
    get signal() {
      return signal;
    },
    end: () => resolve(),
    fail: (e: Error) => reject(e),
    hook: {
      lastCardOut: () => void log.push('lastCardOut'),
      play: (s: AbortSignal) => {
        log.push('play');
        signal = s;
        return new Promise<void>((res, rej) => {
          resolve = res;
          reject = rej;
        });
      },
    },
  };
}

test('the interlude plays after the last card, with nothing of the credits showing, and the scroll waits for it', async (t) => {
  const r = rig(t);
  const i = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: i.hook });
  for (let n = 0; n < CARDS - 1; n++) {
    await r.tick(SHOWN_MS);
    await r.tick(OUT_MS);
  }
  assert.deepEqual(i.log, [], 'an earlier card fading out is not the last');
  assert.ok(!r.root.classList.contains('fading'), 'the screen holds while earlier cards come and go');
  await r.tick(SHOWN_MS);
  assert.deepEqual(i.log, ['lastCardOut'], 'said as the last card starts to fade');
  assert.ok(r.root.classList.contains('fading'), 'and the whole screen fades with it');
  assert.equal(r.root.vars['--credits-fade'], `${OUT_MS}ms`, 'over the time until the interlude starts');
  assert.ok(!r.root.classList.contains('interlude'), 'the visor and controls are still there to fade');
  await r.tick(OUT_MS - 1);
  assert.deepEqual(i.log, ['lastCardOut']);
  frame();
  const drawn = r.visor.draws;
  assert.ok(drawn > 0, 'the visor draws under the cards');
  await r.tick(1);
  assert.deepEqual(i.log, ['lastCardOut', 'play'], 'once the last card has gone');
  assert.ok(r.root.classList.contains('interlude'));
  assert.equal(r.stage.children.length, 0);
  frame();
  assert.equal(r.visor.draws, drawn, 'the hidden visor is not drawn');

  await r.tick(600_000);
  assert.equal(r.scrolling(), false, 'the scroll waits however long it takes');
  i.end();
  await r.flush();
  assert.equal(r.scrolling(), true);
  assert.ok(!r.root.classList.contains('interlude') && !r.root.classList.contains('fading'));
  assert.equal(i.signal!.aborted, false);
  frame();
  assert.ok(r.visor.draws > drawn, 'the visor is back');
  r.credits.hide();
});

test('an interlude that rejects is logged and skipped: the scroll starts', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const r = rig(t);
  const i = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: i.hook });
  await r.cards();
  i.fail(new Error('assets failed'));
  await r.flush();
  assert.equal(r.scrolling(), true);
  assert.ok(!r.root.classList.contains('interlude'));
  assert.equal(warn.mock.callCount(), 1);
  r.credits.hide();
});

test('Escape during the interlude aborts it before the close callback, and nothing scrolls', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const r = rig(t);
  const i = interlude();
  const atClose: boolean[] = [];
  void r.credits.show(() => atClose.push(i.signal!.aborted), { credits: EP01_CREDITS, fromSlice: true, interlude: i.hook });
  await r.cards();
  press('Escape');
  assert.deepEqual(atClose, [true], 'the interlude had been told to stop');
  assert.equal(r.credits.open, false);
  assert.ok(!r.root.classList.contains('interlude'));
  i.fail(new Error('aborted'));
  await r.flush();
  assert.equal(r.scrolling(), false);
  assert.equal(warn.mock.callCount(), 0, 'a close is not a failure');
});

test('a closed interlude that ends late does nothing to the credits opened after it', async (t) => {
  const r = rig(t);
  const first = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: first.hook });
  await r.cards();
  r.credits.hide();
  const second = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: second.hook });
  await r.cards();
  first.end();
  await r.flush();
  assert.equal(r.scrolling(), false, 'the second interlude is still playing');
  assert.ok(r.root.classList.contains('interlude'));
  second.end();
  await r.flush();
  assert.equal(r.scrolling(), true);
  r.credits.hide();
});

test('credits closed during the cards never start the interlude', async (t) => {
  const r = rig(t);
  const i = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: i.hook });
  await r.tick(SHOWN_MS);
  r.credits.hide();
  await r.tick(600_000);
  assert.deepEqual(i.log, []);
});

test('during the interlude the other keys go nowhere, so none starts a game on the menu underneath', async (t) => {
  const r = rig(t);
  const i = interlude();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, interlude: i.hook });
  assert.deepEqual(press('Enter'), { prevented: false, stopped: false }, 'the close button takes Enter under the cards');
  await r.cards();
  for (const key of ['Enter', ' ', 'ArrowDown', 'Tab']) assert.deepEqual(press(key), { prevented: true, stopped: true }, key);
  i.end();
  await r.flush();
  assert.deepEqual(press('Enter'), { prevented: false, stopped: false });
  r.credits.hide();
});

test('credits without an interlude go from the last card straight to the scroll', async (t) => {
  const r = rig(t);
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true });
  await r.cards();
  assert.equal(r.scrolling(), true);
  assert.ok(!r.root.classList.contains('interlude') && !r.root.classList.contains('fading'), 'and nothing fades to black');
  r.credits.hide();
});

test("a close reports how it ended: Escape is 'closed', so it never leads on to the next episode (add-episode-select D11)", async (t) => {
  const r = rig(t);
  const how: string[] = [];
  void r.credits.show((h) => how.push(h), { credits: EP01_CREDITS, fromSlice: true });
  await r.cards();
  press('Escape');
  assert.deepEqual(how, ['closed']);
  void r.credits.show((h) => how.push(h), { credits: EP01_CREDITS, fromSlice: true });
  await r.cards();
  r.credits.hide('ended');
  assert.deepEqual(how, ['closed', 'ended']);
});
