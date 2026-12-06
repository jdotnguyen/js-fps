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

// ---------------------------------------------------------------- prelude and mid-roll (ep02-ending-and-credits D4)

/** A scene the test ends by hand: `play` as `EndCredits` calls it for a prelude or a mid-roll scene. */
function scene() {
  const i = interlude();
  return {
    log: i.log,
    get signal() {
      return i.signal;
    },
    end: i.end,
    fail: i.fail,
    play: i.hook.play,
  };
}

/** Drive the visor loop on a clock of its own: every frame is 50 ms (the loop's longest step). */
function clock(t: TestContext) {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  return {
    frames(n: number): void {
      for (let k = 0; k < n; k++) {
        now += 50;
        const due = [...frames.values()];
        frames = new Map();
        for (const fn of due) fn(now);
      }
    },
  };
}

/** The roll's offset as the track's transform says it. */
function offset(r: ReturnType<typeof rig>): number {
  const m = /translate3d\(0, (-?[\d.]+)px/.exec(r.stage.find('credits-scroll-track')!.style.transform);
  return Number(m![1]);
}

/** The stub's roll: the mask is 600 px tall and the track 2000 px, so it travels from 624 to -2040. */
const ROLL_FROM = 624;
const ROLL_TO = -2040;
const pauseAt = (at: number): number => ROLL_FROM - at * (ROLL_FROM - ROLL_TO);

test('a prelude covers the screen before the first card, with hard cuts in and out', async (t) => {
  const r = rig(t);
  const p = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, instant: true, fromSlice: true, prelude: p.play });
  assert.deepEqual(p.log, ['play'], 'it starts at once');
  assert.ok(r.root.classList.contains('snap') && r.root.classList.contains('interlude'), 'the visor, controls and cards are gone from the first frame');
  assert.ok(!r.root.classList.contains('fading'), 'nothing fades');
  assert.equal(r.stage.children.length, 0);
  await r.tick(600_000);
  assert.equal(r.stage.find('credits-card'), null, 'the cards wait for it');
  assert.deepEqual(press('Enter'), { prevented: true, stopped: true }, 'other keys go nowhere');
  p.end();
  await r.flush();
  assert.ok(!r.root.classList.contains('snap') && !r.root.classList.contains('interlude'), 'cut back at once');
  const card = r.stage.find('credits-card');
  assert.ok(card, 'the first card is up');
  assert.equal(card.textContent, `${EP01_CREDITS.headline[1]!.eyebrow}${EP01_CREDITS.headline[1]!.title}`, 'the first card after the logo, as at any episode end');
  r.credits.hide();
});

test('a prelude with a fade-in: plain black fades in over the game first, then the prelude plays, and the showing settles once covered', async (t) => {
  const r = rig(t);
  const p = scene();
  let covered = false;
  void r.credits.show(undefined, { credits: EP01_CREDITS, instant: true, fromSlice: true, prelude: p.play, fadeIn: 1.5 }).then(() => void (covered = true));
  assert.ok(r.root.classList.contains('covering') && r.root.classList.contains('snap'), 'plain black, nothing on it');
  assert.ok(!r.root.classList.contains('instant'), 'it fades, not cuts');
  assert.equal(r.root.vars['--credits-cover'], '1.5s');
  assert.deepEqual(p.log, [], 'the prelude waits for the fade');
  await r.tick(1400);
  assert.equal(covered, false);
  assert.deepEqual(p.log, []);
  await r.tick(200);
  assert.equal(covered, true, 'covered: the game underneath can go');
  assert.deepEqual(p.log, ['play']);
  assert.ok(!r.root.classList.contains('covering'));
  r.credits.hide();
  assert.ok(!r.root.classList.contains('covering'));
});

test('a prelude that rejects goes straight to the cards', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const r = rig(t);
  const p = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, instant: true, fromSlice: true, prelude: p.play });
  p.fail(new Error('assets failed'));
  await r.flush();
  assert.ok(r.stage.find('credits-card'));
  assert.ok(!r.root.classList.contains('snap'));
  assert.equal(warn.mock.callCount(), 1);
  r.credits.hide();
});

test('Escape during the prelude closes the credits, the prelude told to stop first', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const r = rig(t);
  const p = scene();
  const atClose: boolean[] = [];
  void r.credits.show(() => atClose.push(p.signal!.aborted), { credits: EP01_CREDITS, instant: true, fromSlice: true, prelude: p.play });
  press('Escape');
  assert.deepEqual(atClose, [true]);
  assert.equal(r.credits.open, false);
  assert.ok(!r.root.classList.contains('snap'));
  p.fail(new Error('aborted'));
  await r.tick(600_000);
  assert.equal(r.stage.find('credits-card'), null, 'no card after the close');
  assert.equal(warn.mock.callCount(), 0);
});

test('the mid-roll scene pauses the roll, hidden, and it resumes from the same offset', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  const how: string[] = [];
  void r.credits.show((h) => how.push(h), { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play } });
  await r.cards();
  assert.equal(r.scrolling(), true);
  c.frames(10);
  assert.deepEqual(m.log, [], 'not yet');
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  assert.deepEqual(m.log, ['play']);
  const paused = offset(r);
  assert.equal(paused, Number(pauseAt(0.35).toFixed(1)), 'exactly on the point');
  assert.ok(r.root.classList.contains('snap') && r.root.classList.contains('interlude'), 'hard cut: the roll is hidden at once');
  c.frames(400);
  await r.tick(600_000);
  assert.equal(offset(r), paused, 'the roll does not move while the scene plays');
  assert.deepEqual(how, [], 'and it is not over');
  m.end();
  await r.flush();
  // Black for a moment, the roll held, then the black fades off it (as Episode 1's stinger leaves for its credits).
  assert.ok(r.root.classList.contains('snap') && r.root.classList.contains('interlude'), 'black after the scene');
  await r.tick(1490);
  c.frames(5);
  assert.ok(r.root.classList.contains('snap'), 'still black at 1.49 s');
  assert.equal(offset(r), paused, 'the roll held under it');
  await r.tick(10);
  assert.ok(!r.root.classList.contains('snap') && !r.root.classList.contains('interlude') && !r.root.classList.contains('fading'), 'the black fading off');
  assert.equal(offset(r), paused, 'the roll reappears at the line it showed');
  c.frames(1);
  assert.ok(offset(r) < paused && offset(r) > paused - 3, 'and scrolls on from there');
  c.frames(4000);
  await r.tick(1200);
  assert.deepEqual(how, ['ended'], 'the roll runs out as usual');
  assert.deepEqual(m.log, ['play'], 'the scene plays once');
});

test('fast-forward over the point still plays the mid-roll scene there', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play } });
  await r.cards();
  press(' ');
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  assert.deepEqual(m.log, ['play']);
  assert.equal(offset(r), Number(pauseAt(0.35).toFixed(1)), 'the frame that would have jumped past stops on it');
  r.credits.hide();
});

// ep02-security-room-hails D11: a warning sound a set time before the scene.
test('the mid-roll lead-in is called once, as the roll comes within its lead of the point, and before the scene plays', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  const led: number[] = [];
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play, lead: { seconds: 2, cue: () => led.push(offset(r)) } } });
  await r.cards();
  c.frames(10);
  assert.deepEqual(led, [], 'not yet');
  for (let n = 0; n < 2000 && led.length === 0; n++) c.frames(1);
  assert.equal(led.length, 1);
  // At 52 px a second, two seconds is 104 px from the point (give or take a frame's 2.6 px).
  assert.ok(Math.abs(led[0]! - pauseAt(0.35) - 104) <= 6, `called ${(led[0]! - pauseAt(0.35)).toFixed(1)} px from the point`);
  assert.deepEqual(m.log, [], 'the scene has not started');
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  assert.deepEqual(m.log, ['play']);
  assert.equal(led.length, 1, 'once');
  m.end();
  await r.flush();
  c.frames(4000);
  await r.tick(1200);
  assert.equal(led.length, 1, 'and not again as the roll runs on');
});

test('a scene at the very start of the roll cuts in as the last card goes, before the roll moves, its lead over that card', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  const led: number[] = [];
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0, play: m.play, lead: { seconds: 3, cue: () => led.push(1) } } });
  for (let i = 0; i < CARDS - 1; i++) {
    await r.tick(SHOWN_MS);
    await r.tick(OUT_MS);
  }
  // The last card is up for SHOWN_MS + OUT_MS: its lead comes three seconds before it is gone.
  const leadAt = SHOWN_MS + OUT_MS - 3000;
  await r.tick(leadAt - 10);
  assert.deepEqual(led, [], 'not yet');
  await r.tick(20);
  assert.deepEqual(led, [1], 'three seconds before the last card is gone');
  assert.equal(r.scrolling(), false, 'over the card, not the roll');
  await r.tick(SHOWN_MS - leadAt - 10);
  await r.tick(OUT_MS);
  assert.equal(r.scrolling(), true);
  assert.deepEqual(m.log, [], 'the cut is on the roll\'s first frame');
  c.frames(1);
  assert.deepEqual(m.log, ['play']);
  assert.equal(offset(r), pauseAt(0), 'before a line of the roll has come up');
  assert.deepEqual(led, [1], 'the lead once');
  m.end();
  await r.flush();
  await r.tick(1500);
  c.frames(1);
  assert.ok(offset(r) < pauseAt(0), 'and after the black the roll scrolls on from its start');
  r.credits.hide();
});

test('a close during the last card cancels a lead over it', async (t) => {
  const r = rig(t);
  const m = scene();
  const led: number[] = [];
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0, play: m.play, lead: { seconds: 3, cue: () => led.push(1) } } });
  for (let i = 0; i < CARDS - 1; i++) {
    await r.tick(SHOWN_MS);
    await r.tick(OUT_MS);
  }
  press('Escape');
  await r.tick(600_000);
  assert.deepEqual(led, []);
  assert.deepEqual(m.log, []);
});

test('a close before the lead-in is due cancels it, and the scene never plays', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  const led: number[] = [];
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play, lead: { seconds: 2, cue: () => led.push(1) } } });
  await r.cards();
  c.frames(20);
  press('Escape');
  c.frames(600);
  assert.deepEqual(led, []);
  assert.deepEqual(m.log, []);
});

test('a lead-in that throws is skipped with a warning, and the scene still plays', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play, lead: { seconds: 2, cue: () => { throw new Error('no door'); } } } });
  await r.cards();
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  assert.deepEqual(m.log, ['play']);
  assert.equal(warn.mock.callCount(), 1);
  r.credits.hide();
});

test('a mid-roll scene that rejects lets the roll scroll on at once, with no error on screen', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play } });
  await r.cards();
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  const paused = offset(r);
  m.fail(new Error('not ready'));
  await r.flush();
  assert.ok(!r.root.classList.contains('snap'));
  c.frames(1);
  assert.ok(offset(r) < paused);
  assert.equal(warn.mock.callCount(), 1);
  r.credits.hide();
});

test('Escape during the mid-roll scene closes the credits and aborts the scene first', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  const how: Array<[string, boolean]> = [];
  void r.credits.show((h) => how.push([h, m.signal!.aborted]), { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play } });
  await r.cards();
  for (let n = 0; n < 2000 && m.log.length === 0; n++) c.frames(1);
  press('Escape');
  assert.deepEqual(how, [['closed', true]]);
  assert.ok(!r.root.classList.contains('snap'));
  m.fail(new Error('aborted'));
  await r.flush();
  assert.equal(warn.mock.callCount(), 0);
});

test('the wheel cannot scroll the roll past a mid-roll scene still to play', async (t) => {
  const c = clock(t);
  const r = rig(t);
  const m = scene();
  void r.credits.show(undefined, { credits: EP01_CREDITS, fromSlice: true, midRoll: { at: 0.35, play: m.play } });
  await r.cards();
  const wheel = (r.credits as unknown as { onWheel: (e: { deltaY: number }) => void }).onWheel;
  wheel({ deltaY: 100_000 });
  assert.equal(offset(r), Number(pauseAt(0.35).toFixed(1)));
  c.frames(1);
  assert.deepEqual(m.log, ['play']);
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
