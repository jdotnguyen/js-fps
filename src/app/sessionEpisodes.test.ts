/**
 * Session modules are registered through #episode-world. Check the syntax tree so comments with design references
 * stay legal, while static, dynamic, side-effect and type-only imports all get the same check.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

function episodeReferences(source: string): string[] {
  const file = ts.createSourceFile('session.ts', source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  function visit(node: ts.Node): void {
    if (ts.isIdentifier(node) || ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) {
      const text = node.text;
      const episode = text.match(/(?:^|[^a-z0-9])(ep\d{2,})/i)?.[1]?.toLowerCase();
      // Shared episode data globs are allowed. A direct import, including a computed path, bypasses the registry.
      const folder = /(?:^|\/)episodes\//.test(text) && !text.includes('/episodes/*/');
      if (episode || folder) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        found.push(`line ${line + 1} names '${text}': use src/app/episodes/${episode ?? '<episode>'}/ and register through #episode-world`);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return found;
}

test('session.ts contains no episode id or import under an episode folder', () => {
  const found = episodeReferences(readFileSync(new URL('./session.ts', import.meta.url), 'utf8'));
  assert.deepEqual(found, [], `src/app/session.ts:\n  ${found.join('\n  ')}`);
});

test('the guard covers future episodes, computed imports and flags while allowing comments and shared data globs', () => {
  assert.deepEqual(episodeReferences([
    '// ep01 design decision',
    '/* ep03 */',
    "import { sessionModules } from '#episode-world';",
    "const data = import.meta.glob('../data/episodes/*/documents.json');",
  ].join('\n')), []);
  for (const code of [
    "import { entry } from './episodes/ep42/session.ts';",
    "import '../world/episodes/ep42.ts';",
    "const id = 'ep42';",
    "const module = import('../data/episodes/ep42/dialogue.ts');",
    'flags.ep42_done = true;',
  ]) assert.match(episodeReferences(code).join('\n'), /src\/app\/episodes\/ep42\//, code);
  assert.ok(episodeReferences('import(`./episodes/${id}/session.ts`)').length);
});
