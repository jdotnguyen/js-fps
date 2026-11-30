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
const { creditsListScreen, episodeListScreen, episodeState, nextEpisodeScreen, resumeChoice, titleCreditsChoice } = await import('./episodeScreens.ts');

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

function rig(episodes: EpisodeManifest[], completed: string[] = [], unlocked: string[] = ['ep01']) {
  const root = new El('div');
  root.hidden = true;
  const menu = new Menu(root as unknown as HTMLElement);
  const chosen: string[] = [];
  const profile = { isCompleted: (id: string) => completed.includes(id), isUnlocked: (id: string) => unlocked.includes(id) };
  menu.show(episodeListScreen({ episodes, profile, choose: (e) => chosen.push(e.id) }));
  const panel = (): El => root.children[0]!;
  const cards = (): El[] => panel().querySelectorAll('.episode-card');
  return { root, menu, chosen, panel, cards, profile };
}

test('the list shows each episode in order with its art, number, title and description, and Episode 1 focused', () => {
  const r = rig([EP1, SOON]);
  assert.equal(r.panel().querySelector('h1')!.textContent, 'New game');
  const [one, two] = r.cards();
  assert.equal(one!.querySelector('img')!.attrs['src'], '/assets/episodes/ep01/card.webp');
  assert.equal(one!.querySelector('img')!.attrs['loading'], 'lazy');
  assert.equal(one!.querySelector('.episode-number')!.textContent, 'EPISODE 1');
  assert.equal(one!.querySelector('.episode-title')!.textContent, 'Thalassa Deep');
  assert.equal(one!.querySelector('.episode-desc')!.textContent, 'A routine shift begins.');
  assert.equal(doc.activeElement, one);
  assert.equal(two!.querySelector('.episode-number')!.textContent, 'EPISODE 2');
  one!.emit('click');
  assert.deepEqual(r.chosen, ['ep01']);
});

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

test('a teaser shows on the Coming soon screen once written', () => {
  const r = rig([EP1, { ...SOON, teaser: 'The lights go out below.' }]);
  r.cards()[1]!.emit('click');
  assert.equal(r.panel().querySelector('.episode-teaser')!.textContent, 'The lights go out below.');
});

test('a playable episode not yet unlocked is locked: "Finish Episode 1 to unlock", focusable, and choosing it does nothing', () => {
  const r = rig([EP1, EP2_OUT]);
  assert.equal(episodeState(EP2_OUT, r.profile), 'locked');
  const locked = r.cards()[1]!;
  assert.equal(locked.attrs['aria-disabled'], 'true');
  assert.equal(locked.querySelector('.episode-status')!.textContent, 'Finish Episode 1 to unlock');
  locked.emit('click');
  assert.deepEqual(r.chosen, []);
  assert.equal(r.panel().querySelector('h1')!.textContent, 'New game');
  const open = rig([EP1, EP2_OUT], ['ep01'], ['ep01', 'ep02']);
  open.cards()[1]!.emit('click');
  assert.deepEqual(open.chosen, ['ep02'], 'unlocked once Episode 1 is finished');
});

test('a finished episode shows a checkmark and "Completed"', () => {
  const r = rig([EP1, SOON], ['ep01'], ['ep01', 'ep02']);
  const one = r.cards()[0]!;
  assert.ok(one.classList.contains('completed'));
  assert.equal(one.querySelector('.episode-check')!.textContent, '✓');
  assert.match(one.querySelector('.episode-status')!.textContent, /Completed/);
  assert.match(one.attrs['aria-label']!, /Completed/);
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

test('the next-episode screen: the episode number and title, Continue focused, and Main menu back to the title', () => {
  const root = new El('div');
  const menu = new Menu(root as unknown as HTMLElement);
  const log: string[] = [];
  menu.show({ title: 'THALASSA', build: () => [] });
  menu.push(nextEpisodeScreen(EP2_OUT, () => log.push('continue')));
  const panel = root.children[0]!;
  assert.equal(panel.querySelector('h1')!.textContent, 'EPISODE 2: Second');
  const [cont, main] = panel.querySelectorAll('button');
  assert.equal(doc.activeElement, cont);
  cont!.emit('click');
  assert.deepEqual(log, ['continue']);
  main!.emit('click');
  assert.equal(root.children[0]!.querySelector('h1')!.textContent, 'THALASSA');
});

test("Credits on the title: Episode 1's directly with one or no episode finished; a list of only the finished ones with more", () => {
  const EP3: EpisodeManifest = { ...EP1, id: 'ep03', number: 3, title: 'Third' };
  const record = (done: string[]) => ({ isCompleted: (id: string) => done.includes(id), isUnlocked: () => true });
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
  assert.deepEqual(buttons.map((b) => b.textContent), ['EPISODE 1: Thalassa Deep', 'EPISODE 2: Second', 'Back']);
  buttons[1]!.emit('click');
  assert.deepEqual(played, ['ep02']);
});
