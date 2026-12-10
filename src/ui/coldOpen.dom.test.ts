/** The cold open overlay itself (openspec intro-cold-open D2, D3, D10), on a minimal DOM and Web Audio stub. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

interface Node {
  tag: string;
  className: string;
  textContent: string;
  hidden: boolean;
  attrs: Record<string, string>;
  style: Record<string, string> & { setProperty(k: string, v: string): void };
  children: Node[];
  parent: Node | null;
  classList: { add(c: string): void; remove(c: string): void; toggle(c: string, on?: boolean): void; contains(c: string): boolean };
}

function node(tag: string): Node {
  const n: Node = {
    tag,
    className: '',
    textContent: '',
    hidden: false,
    attrs: {},
    style: Object.assign({} as Record<string, string>, { setProperty(k: string, v: string) { (n.style as Record<string, string>)[k] = v; } }) as Node['style'],
    children: [],
    parent: null,
    classList: {
      add: (c) => void (n.className = [...new Set([...n.className.split(' ').filter(Boolean), c])].join(' ')),
      remove: (c) => void (n.className = n.className.split(' ').filter((x) => x && x !== c).join(' ')),
      toggle: (c, on) => ((on ?? !n.classList.contains(c)) ? n.classList.add(c) : n.classList.remove(c)),
      contains: (c) => n.className.split(' ').includes(c),
    },
  };
  Object.assign(n, {
    setAttribute: (k: string, v: string) => void (n.attrs[k] = v),
    removeAttribute: (k: string) => void delete n.attrs[k],
    append: (...cs: Array<Node | string>) => {
      for (const c of cs) if (typeof c !== 'string') (n.children.push(c), (c.parent = n));
    },
    remove: () => {
      if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
      n.parent = null;
    },
  });
  return n;
}

const listeners = new Map<string, Set<(e: unknown) => void>>();
const frames: Array<(t: number) => void> = [];
const g = globalThis as Record<string, unknown>;
g['document'] = { createElement: node };
g['addEventListener'] = (t: string, fn: (e: unknown) => void) => (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(fn);
g['removeEventListener'] = (t: string, fn: (e: unknown) => void) => listeners.get(t)?.delete(fn);
g['requestAnimationFrame'] = (fn: (t: number) => void) => frames.push(fn);
g['cancelAnimationFrame'] = () => undefined;

const started: Array<{ what: string; at: number; stop?: number; loop?: boolean }> = [];
class Param {
  value = 0;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  cancelScheduledValues() {}
}
class FakeSource {
  buffer: { name: string };
  loop: boolean;
  rec: { what: string; at: number; stop?: number; loop?: boolean } | null = null;
  constructor(_ctx: unknown, o: { buffer: { name: string }; loop?: boolean }) {
    this.buffer = o.buffer;
    this.loop = !!o.loop;
  }
  connect<T>(n: T): T {
    return n;
  }
  start(at: number) {
    this.rec = { what: this.buffer.name, at, loop: this.loop };
    started.push(this.rec);
  }
  stop(at: number) {
    if (this.rec && this.rec.stop === undefined) this.rec.stop = at;
  }
}
class FakeGain {
  gain = new Param();
  connect<T>(n: T): T {
    return n;
  }
}
g['AudioBufferSourceNode'] = FakeSource;
g['GainNode'] = FakeGain;

const { ColdOpen } = await import('./coldOpen.ts');
const { readColdOpen } = await import('../data/readColdOpen.ts');
import type { ColdOpenSpec } from '../data/types/coldOpen.ts';

function make(opts: { audio?: boolean; reducedMotion?: boolean; reducedFlashing?: boolean; subtitles?: boolean; spec?: ColdOpenSpec } = {}) {
  started.length = 0;
  const parent = node('body');
  const ends: string[] = [];
  const clip = (name: string) => ({ name }) as unknown as AudioBuffer;
  const co = new ColdOpen(parent as unknown as HTMLElement, {
    spec: opts.spec ?? readColdOpen('ep01')!,
    audio:
      opts.audio === false
        ? null
        : { ctx: { currentTime: 10 } as BaseAudioContext, voice: {} as AudioNode, sfx: {} as AudioNode, clips: { call: clip('call'), bed: clip('bed'), squelch: clip('squelch') } },
    subtitles: opts.subtitles ?? true,
    reducedMotion: !!opts.reducedMotion,
    reducedFlashing: !!opts.reducedFlashing,
    skip: { seconds: 3, assist: false, keys: ['Space'], label: 'Space' },
    onEnd: (r) => ends.push(r),
  });
  return { co, parent, ends, root: parent.children[0]! };
}

const all = (n: Node): Node[] => [n, ...n.children.flatMap(all)];

test('without its clips the cold open runs as text on silence', () => {
  const { co, root } = make({ audio: false });
  co.start();
  assert.equal(started.length, 0);
  assert.ok(root.classList.contains('run'));
  co.dispose();
});

test('a full hold of the skip key ends the cold open; a released hold does not', () => {
  const a = make();
  a.co.start();
  for (let i = 0; i < 60; i++) a.co.stepSkip(1 / 30, true, i === 0);
  assert.equal(a.ends.length, 0, 'two seconds of a three-second hold');
  for (let i = 0; i < 60; i++) a.co.stepSkip(1 / 30, false);
  assert.equal(a.ends.length, 0, 'let go: it drains, no skip');
  for (let i = 0; i < 95; i++) a.co.stepSkip(1 / 30, true, i === 0);
  assert.deepEqual(a.ends, ['skipped']);
  a.co.stepSkip(1, true);
  assert.deepEqual(a.ends, ['skipped'], 'once');
  a.co.dispose();
});

/** What each subtitle shows before its text: the name set on it, and what kind of cue it is. */
function subtitleNames(root: Node): Array<[string, string]> {
  return all(root)
    .filter((n) => n.className.split(' ').includes('cold-open-sub'))
    .map((n) => [n.className.includes('gap') ? 'gap' : n.className.includes('caption') ? 'caption' : 'speech', /--caller:\"([^\"]*)\"/.exec(n.attrs['style'] ?? '')?.[1] ?? '']);
}

const withCues = (cues: ColdOpenSpec['call']['cues']): ColdOpenSpec => ({ ...readColdOpen('ep01')!, caller: 'Meridian', call: { duration: 8, cues } });

test('each line is captioned with its own speaker, or the episode\'s caller when it names none', () => {
  const { co, root } = make({
    spec: withCues([
      { at: 0, end: 2, text: 'One.' },
      { at: 2, end: 4, text: 'Two.', caller: 'TAG' },
      { at: 4, end: 6, text: 'Three.' },
    ]),
  });
  assert.deepEqual(subtitleNames(root), [
    ['speech', 'Meridian [radio]: '],
    ['speech', 'TAG [radio]: '],
    ['speech', 'Meridian [radio]: '],
  ]);
  co.dispose();
});

test('a dropout or a sound caption carries no name, even in a call that names a speaker', () => {
  const { co, root } = make({
    spec: withCues([
      { at: 0, end: 2, text: 'One.', caller: 'TAG' },
      { at: 2, end: 3, text: '', gap: true, caller: 'TAG' },
      { at: 3, end: 5, text: '[ four knocks ]', caption: true },
    ]),
  });
  assert.deepEqual(subtitleNames(root), [['speech', 'TAG [radio]: '], ['gap', ''], ['caption', '']]);
  co.dispose();
});
