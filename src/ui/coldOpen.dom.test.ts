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

function make(opts: { audio?: boolean; reducedMotion?: boolean; reducedFlashing?: boolean; subtitles?: boolean } = {}) {
  started.length = 0;
  const parent = node('body');
  const ends: string[] = [];
  const clip = (name: string) => ({ name }) as unknown as AudioBuffer;
  const co = new ColdOpen(parent as unknown as HTMLElement, {
    spec: readColdOpen('ep01')!,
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

test('every text node is in the DOM from the start, timed by CSS from the one start', () => {
  const { co, root } = make();
  const texts = all(root).filter((n) => n.className.includes('cold-open-text'));
  assert.equal(texts.length, 4);
  for (const [i, n] of texts.entries()) assert.ok(n.attrs["style"]!.includes(`--at:${co.timeline.texts[i]!.at}s`), n.attrs["style"]);
  assert.equal(all(root).filter((n) => n.classList.contains('cold-open-sub')).length, co.timeline.subtitles.length);
  // The subtitles name the episode's caller (its coldOpen.json), never a name fixed in the stylesheet.
  const subs = all(root).find((n) => n.className === 'cold-open-subs')!;
  assert.ok(subs.attrs['style']!.includes('--caller:"Halcyon [radio]: "'), subs.attrs['style']);
  assert.ok(!root.classList.contains('run'));
  co.start();
  assert.ok(root.classList.contains('run'), 'one class starts every fade');
  co.dispose();
});

test('audio is scheduled on the context clock at start: the bed to the cut-off, the call, the squelch on the cut', () => {
  const { co } = make();
  co.start();
  const t0 = 10.05;
  const by = (w: string) => started.find((s) => s.what === w)!;
  assert.ok(Math.abs(by('bed').at - t0) < 1e-9 && by('bed').loop);
  assert.ok(Math.abs(by('bed').stop! - (t0 + co.timeline.cutAt)) < 1e-9, 'the static stops dead on the cut');
  assert.ok(Math.abs(by('call').at - (t0 + co.timeline.callAt)) < 1e-9);
  assert.ok(Math.abs(by('squelch').at - (t0 + co.timeline.cutAt)) < 1e-9);
  co.dispose();
});

test('without its clips the cold open runs as text on silence', () => {
  const { co, root } = make({ audio: false });
  co.start();
  assert.equal(started.length, 0);
  assert.ok(root.classList.contains('run'));
  co.dispose();
});

test('reduced motion and reduced flashing mark the overlay for their still and flicker-free noise', () => {
  assert.ok(make({ reducedMotion: true }).root.classList.contains('reduced-motion'));
  assert.ok(make({ reducedFlashing: true }).root.classList.contains('reduced-flashing'));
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
