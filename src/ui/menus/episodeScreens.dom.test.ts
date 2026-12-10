/** The New Game episode list and the Coming soon screen (episode-select spec; add-episode-select D2), on a minimal DOM stub. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EpisodeManifest } from '../../data/types/episode.ts';

type Listener = (e: unknown) => void;

class El {
  tag: string;
  className = '';
  hidden = false;
  attrs: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  own = '';
  private readonly listeners = new Map<string, Set<Listener>>();
  style = { setProperty: () => undefined };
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
  append(...cs: Array<El | string>): void {
    for (const c of cs) {
      const child = typeof c === 'string' ? Object.assign(new El('#text'), { own: c }) : c;
      child.parent = this;
      this.children.push(child);
    }
  }
  replaceChildren(...cs: El[]): void {
    this.children = [];
    this.append(...cs);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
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
  emit(type: string): void {
    for (const fn of [...(this.listeners.get(type) ?? [])]) fn({ target: this, preventDefault: () => undefined });
  }
  focus(): void {
    doc.activeElement = this;
  }
}

const doc = Object.assign(new El('#document'), { activeElement: null as El | null, hidden: false, createElement: (tag: string) => new El(tag) });
const g = globalThis as Record<string, unknown>;
g['document'] = doc;
g['requestAnimationFrame'] = () => 0;
g['cancelAnimationFrame'] = () => undefined;
g['addEventListener'] ??= () => undefined;
g['removeEventListener'] ??= () => undefined;

const { Menu } = await import('./menu.ts');
const { comingSoonWithCall, creditsListScreen, episodeListScreen, resumeChoice, titleCreditsChoice } = await import('./episodeScreens.ts');

const EP1: EpisodeManifest = {
  id: 'ep01',
  number: 1,
  title: 'Thalassa Deep',
  status: 'playable',
  description: 'A routine shift begins.',
  art: 'assets/episodes/ep01/card.webp',
  level: 'slice01',
  card: { title: 'EPISODE 1', sub: 'THALASSA DEEP' },
  startLoadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 36 } }, health: 100, items: [] },
};
const SOON: EpisodeManifest = { id: 'ep02', number: 2, title: 'Coming soon', status: 'comingSoon', art: 'assets/episodes/ep02/card.webp' };
const EP2_OUT: EpisodeManifest = { ...EP1, id: 'ep02', number: 2, title: 'Second', art: 'assets/episodes/ep02/card.webp' };

function rig(episodes: EpisodeManifest[], completed: string[] = [], playCall?: (e: EpisodeManifest, done: () => void) => void) {
  const root = new El('div');
  root.hidden = true;
  const menu = new Menu(root as unknown as HTMLElement);
  const chosen: string[] = [];
  const profile = { isCompleted: (id: string) => completed.includes(id) };
  menu.show(episodeListScreen({ episodes, profile, choose: (e) => chosen.push(e.id), playCall }));
  const panel = (): El => root.children[0]!;
  const cards = (): El[] => panel().querySelectorAll('.episode-card');
  return { root, menu, chosen, panel, cards, profile };
}

test('Coming soon: focusable, announced as Coming soon, its art under static; choosing it opens its screen and starts nothing', () => {
  const r = rig([EP1, SOON]);
  const soon = r.cards()[1]!;
  assert.equal(soon.attrs['aria-disabled'], undefined, 'an ordinary enabled button, so focus reaches it');
  assert.match(soon.attrs['aria-label']!, /Coming soon/);
  assert.ok(soon.querySelector('.episode-static-tile'));
  soon.emit('click');
  assert.deepEqual(r.chosen, []);
  const screen = r.panel();
  assert.equal(screen.querySelector('h1')!.textContent, 'EPISODE 2');
  assert.equal(screen.querySelector('.episode-soon-label')!.textContent, 'Coming soon');
  assert.ok(screen.querySelector('.episode-static-tile'));
  assert.equal(screen.querySelector('.episode-teaser'), null, 'no teaser written, no placeholder');
  const back = screen.querySelectorAll('button').find((b) => b.textContent === 'Back')!;
  back.emit('click');
  assert.equal(r.panel().querySelector('h1')!.textContent, 'New game');
});

test('every playable episode can start on a fresh profile', () => {
  const ep3 = { ...EP2_OUT, id: 'ep03', number: 3 };
  const r = rig([EP1, EP2_OUT, ep3]);
  for (const card of r.cards()) {
    assert.ok(card.classList.contains('playable'));
    assert.equal(card.attrs['aria-disabled'], undefined);
    assert.equal(card.querySelector('.episode-status'), null);
    card.emit('click');
  }
  assert.deepEqual(r.chosen, ['ep01', 'ep02', 'ep03']);
});

test('art that fails to load is dropped and the card stays usable', () => {
  const r = rig([EP1, SOON]);
  const one = r.cards()[0]!;
  one.querySelector('img')!.emit('error');
  assert.equal(one.querySelector('img'), null);
  assert.equal(one.querySelector('.episode-title')!.textContent, 'Thalassa Deep');
  one.emit('click');
  assert.deepEqual(r.chosen, ['ep01']);
});

test('Continue on an end-of-episode save: the next episode when playable, its Coming soon screen when not, never the finished one', () => {
  assert.deepEqual(resumeChoice({ next: null }, [EP1, SOON]), { kind: 'load' });
  assert.deepEqual(resumeChoice({ next: 'ep02' }, [EP1, SOON]), { kind: 'comingSoon', episode: SOON });
  assert.deepEqual(resumeChoice({ next: 'ep02' }, [EP1, EP2_OUT]), { kind: 'continue' });
});

test("Credits on the title: Episode 1's directly with one or no episode finished; a list of only the finished ones with more", () => {
  const EP3: EpisodeManifest = { ...EP1, id: 'ep03', number: 3, title: 'Third' };
  const record = (done: string[]) => ({ isCompleted: (id: string) => done.includes(id) });
  assert.deepEqual(titleCreditsChoice([EP1, SOON], record([])), { kind: 'play', episode: 'ep01' });
  assert.deepEqual(titleCreditsChoice([EP1, SOON], record(['ep01'])), { kind: 'play', episode: 'ep01' });
  const c = titleCreditsChoice([EP1, EP2_OUT, EP3], record(['ep01', 'ep02']));
  assert.equal(c.kind, 'list');
  assert.deepEqual(c.kind === 'list' ? c.episodes.map((e) => e.id) : null, ['ep01', 'ep02'], 'the unfinished Episode 3 is not listed');

  const root = new El('div');
  const menu = new Menu(root as unknown as HTMLElement);
  const played: string[] = [];
  menu.show(creditsListScreen([EP1, EP2_OUT], (id) => played.push(id)));
  const buttons = root.children[0]!.querySelectorAll('button');
  assert.deepEqual(buttons.map((b) => b.textContent), ['EPISODE 1: Thalassa Deep', 'EPISODE 2: Second']);
  buttons[1]!.emit('click');
  assert.deepEqual(played, ['ep02']);
});

const WITH_CALL: EpisodeManifest = { ...SOON, coldOpen: true };

/** A rig whose calls take the menu off the screen, as the shell's player does, and are held until the test lets them end. */
function callRig(episodes: EpisodeManifest[]) {
  const played: string[] = [];
  const ends: Array<() => void> = [];
  const held: { menu?: InstanceType<typeof Menu> } = {};
  const r = rig(episodes, [], (e, done) => (held.menu?.suspend(), played.push(e.id), ends.push(done)));
  held.menu = r.menu;
  const buttons = (): string[] => r.panel().querySelectorAll('button').map((b) => b.textContent);
  return { ...r, played, ends, buttons, endCall: () => ends.pop()!() };
}

test('a Coming soon entry with a call plays it first, takes the menu off the screen, then shows its screen with Replay transmission and Back', () => {
  const r = callRig([EP1, WITH_CALL]);
  r.cards()[1]!.emit('click');
  assert.deepEqual(r.played, ['ep02']);
  assert.deepEqual(r.chosen, [], 'no game starts');
  assert.equal(r.menu.visible, false, 'the call has the screen');
  r.endCall();
  assert.equal(r.menu.visible, true);
  assert.equal(r.panel().querySelector('h1')!.textContent, 'EPISODE 2');
  assert.equal(r.panel().querySelector('.episode-soon-label')!.textContent, 'Coming soon');
  assert.deepEqual(r.buttons(), ['Replay transmission', 'Back']);
  r.panel().querySelectorAll('button')[1]!.emit('click');
  assert.equal(r.panel().querySelector('h1')!.textContent, 'New game', 'Back leads to the list');
});

test('Replay transmission plays the call again and ends on the same screen, not a second one', () => {
  const r = callRig([EP1, WITH_CALL]);
  r.cards()[1]!.emit('click');
  r.endCall();
  for (let i = 0; i < 2; i++) {
    r.panel().querySelectorAll('button')[0]!.emit('click');
    assert.equal(r.menu.visible, false);
    r.endCall();
    assert.deepEqual(r.buttons(), ['Replay transmission', 'Back']);
  }
  assert.deepEqual(r.played, ['ep02', 'ep02', 'ep02']);
  r.panel().querySelectorAll('button')[1]!.emit('click');
  assert.equal(r.panel().querySelector('h1')!.textContent, 'New game', 'one Back is enough');
});

test('a Coming soon entry with no call opens its screen at once with no button to play one', () => {
  const r = callRig([EP1, SOON]);
  r.cards()[1]!.emit('click');
  assert.deepEqual(r.played, []);
  assert.equal(r.menu.visible, true);
  assert.deepEqual(r.buttons(), ['Back']);
});

test('without a way to play calls, even an episode that has one opens its screen at once', () => {
  const r = rig([EP1, WITH_CALL]);
  r.cards()[1]!.emit('click');
  assert.equal(r.panel().querySelector('h1')!.textContent, 'EPISODE 2');
  assert.deepEqual(r.panel().querySelectorAll('button').map((b) => b.textContent), ['Back']);
});

test('reached from Continue, the screen does not play by itself and offers Play transmission, then Replay once heard', () => {
  const played: string[] = [];
  const ends: Array<() => void> = [];
  const root = new El('div');
  root.hidden = true;
  const menu = new Menu(root as unknown as HTMLElement);
  const deps = { playCall: (e: EpisodeManifest, done: () => void) => (menu.suspend(), played.push(e.id), ends.push(done), undefined) };
  menu.show({ title: 'Title', build: () => [] });
  menu.push(comingSoonWithCall(WITH_CALL, menu, deps));
  const labels = (): string[] => root.children[0]!.querySelectorAll('button').map((b) => b.textContent);
  assert.deepEqual(played, [], 'nothing plays by itself');
  assert.deepEqual(labels(), ['Play transmission', 'Back']);
  root.children[0]!.querySelectorAll('button')[0]!.emit('click');
  assert.deepEqual(played, ['ep02']);
  ends.pop()!();
  assert.deepEqual(labels(), ['Replay transmission', 'Back']);
  root.children[0]!.querySelectorAll('button')[1]!.emit('click');
  assert.equal(root.children[0]!.querySelector('h1')!.textContent, 'Title', 'back to the menu under it');
});

test('a second press while a call is playing does nothing', () => {
  const r = callRig([EP1, WITH_CALL]);
  const card = r.cards()[1]!;
  card.emit('click');
  card.emit('click');
  assert.deepEqual(r.played, ['ep02'], 'the menu is off the screen and not visible');
});
