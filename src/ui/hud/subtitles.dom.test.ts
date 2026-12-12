/** The in-game subtitle line with a clue word (examine-objects D11), on a minimal DOM stub. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../../core/events.ts';
import type { SettingsStore } from '../../core/settings.ts';

interface Node {
  tag: string;
  className: string;
  textContent: string;
  attrs: Record<string, string>;
  children: Node[];
  parent: Node | null;
}

function node(tag: string): Node {
  const n: Node = { tag, className: '', textContent: '', attrs: {}, children: [], parent: null };
  Object.assign(n, {
    setAttribute: (k: string, v: string) => void (n.attrs[k] = v),
    append: (...cs: Array<Node | string>) => {
      for (const c of cs) if (typeof c !== 'string') (n.children.push(c), (c.parent = n));
    },
    prepend: (c: Node) => (n.children.unshift(c), (c.parent = n)),
    remove: () => {
      if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
      n.parent = null;
    },
    replaceChildren: () => void (n.children = []),
  });
  return n;
}

(globalThis as Record<string, unknown>)['document'] = { createElement: node };
const { Subtitles } = await import('./subtitles.ts');

const text = (n: Node): string => n.textContent + n.children.map(text).join('');

test('a marked line shows no asterisks and has a clue span', () => {
  const parent = node('div');
  const events = new EventBus();
  new Subtitles(parent as unknown as HTMLElement, events, { get: () => ({ subtitles: true }) } as unknown as SettingsStore);
  events.emit('subtitle:show', {
    id: 'a', speaker: 'engineer', name: 'Giles', text: 'Turn the *cap* to the *mark*.', emote: null, channel: 'local', priority: 1, duration: 3,
  } as never);
  const row = parent.children[0]!.children[0]!;
  assert.ok(!text(row).includes('*'));
  assert.equal(text(row), 'Giles: Turn the cap to the mark.');
  const clues = row.children.filter((c) => c.className === 'subtitle-clue');
  assert.deepEqual(clues.map((c) => c.textContent), ['cap', 'mark']);
});

test('an unpaired asterisk is shown as written', () => {
  const parent = node('div');
  const events = new EventBus();
  new Subtitles(parent as unknown as HTMLElement, events, { get: () => ({ subtitles: true }) } as unknown as SettingsStore);
  events.emit('subtitle:show', {
    id: 'b', speaker: 'engineer', name: 'Giles', text: 'Level *3 only', emote: null, channel: 'local', priority: 1, duration: 3,
  } as never);
  const row = parent.children[0]!.children[0]!;
  assert.equal(text(row), 'Giles: Level *3 only');
  assert.ok(!row.children.some((c) => c.className === 'subtitle-clue'));
});
