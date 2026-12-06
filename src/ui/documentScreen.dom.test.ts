/** The readable-document page with the terminal `map` kind (openspec ep02-jay-encounters D1), on a minimal DOM stub. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventBus } from '../core/events.ts';
import { validateDocuments } from '../data/types/documents.ts';

type Listener = (e: unknown) => void;
interface FakeEl {
  tag: string;
  className: string;
  textContent: string;
  hidden: boolean;
  attrs: Record<string, string>;
  children: FakeEl[];
  listeners: Record<string, Listener[]>;
  classList: { add(c: string): void; remove(c: string): void };
  offsetWidth: number;
}

function el(tag: string): FakeEl {
  const n = {
    tag,
    className: '',
    textContent: '',
    hidden: false,
    attrs: {} as Record<string, string>,
    children: [] as FakeEl[],
    listeners: {} as Record<string, Listener[]>,
    offsetWidth: 0,
    classList: {
      add: (c: string) => void (n.className = [...new Set([...n.className.split(' ').filter(Boolean), c])].join(' ')),
      remove: (c: string) => void (n.className = n.className.split(' ').filter((x) => x && x !== c).join(' ')),
    },
    setAttribute: (k: string, v: string) => void (n.attrs[k] = v),
    append: (...cs: Array<FakeEl | string>) => {
      for (const c of cs) if (typeof c !== 'string') n.children.push(c);
    },
    addEventListener: (type: string, fn: Listener) => void (n.listeners[type] ??= []).push(fn),
    removeEventListener: () => {},
    focus: () => {},
    remove: () => {},
  };
  return n as FakeEl;
}

const find = (root: FakeEl, cls: string): FakeEl | undefined => {
  if (root.className.split(' ').includes(cls)) return root;
  for (const c of root.children) {
    const f = find(c, cls);
    if (f) return f;
  }
  return undefined;
};

const ep02Docs = validateDocuments(JSON.parse(readFileSync(new URL('../data/episodes/ep02/documents.json', import.meta.url), 'utf8')), 'ep02/documents.json');

test('the berth routing terminal is a map: its tree lines up in the fixed-width face, statuses in one column', () => {
  const doc = ep02Docs['wing_dock_routes']!;
  assert.equal(doc.kind, 'map');
  for (const line of doc.lines) assert.ok(line.length <= 40, `fits the terminal: "${line}"`);
  const statusCols = doc.lines.filter((l) => / (EMPTY|SEALED)$/.test(l)).map((l) => l.search(/(EMPTY|SEALED)$/));
  assert.equal(statusCols.length, 2);
  assert.equal(new Set(statusCols).size, 1, 'EMPTY and SEALED share a column');
  assert.ok(doc.lines.some((l) => l.includes('R16a Platform')), 'the route ends at the platform');
});

test('a map opens on the terminal styling with its own hint, and E, Esc or a click closes it and reports it read', async () => {
  const g = globalThis as Record<string, unknown>;
  const savedDoc = g['document'];
  g['document'] = { createElement: (tag: string) => el(tag) };
  try {
    const { DocumentScreen } = await import('./documentScreen.ts');
    for (const close of ['KeyE', 'Escape', 'click'] as const) {
      const events = new EventBus();
      const read: string[] = [];
      events.on('document:read', ({ id }) => void read.push(id));
      const parent = el('div');
      let closed = 0;
      const screen = new DocumentScreen({ parent: parent as never, events, documents: ep02Docs, playSound: () => {}, close: () => void closed++ });
      const root = parent.children[0]!;
      events.emit('game:document', { id: 'wing_dock_routes' });
      assert.equal(screen.isOpen, true);
      assert.ok(find(root, 'doc-paper')!.className.includes('doc-map'), 'terminal styling');
      assert.match(find(root, 'doc-hint')!.textContent, /Close terminal/);
      assert.match(find(root, 'doc-body')!.textContent, /Keeper's Service Hall/);
      if (close === 'click') root.listeners['click']![0]!({});
      else root.listeners['keydown']![0]!({ code: close, repeat: false, preventDefault() {}, stopPropagation() {} });
      assert.equal(screen.isOpen, false, close);
      assert.equal(closed, 1);
      assert.deepEqual(read, ['wing_dock_routes']);
      // A paper document keeps its paper hint.
      events.emit('game:document', { id: 'wing_vault_signin' });
      assert.match(find(root, 'doc-hint')!.textContent, /Put it down/);
      assert.ok(!find(root, 'doc-paper')!.className.includes('doc-map'));
      screen.dispose();
    }
  } finally {
    g['document'] = savedDoc;
  }
});
