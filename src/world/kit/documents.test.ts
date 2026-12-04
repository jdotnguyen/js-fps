import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOCUMENT_PIECES } from './documents.ts';
import type { PieceDef } from './types.ts';

// spec readable-documents (openspec ep02-vault-checkpoint D4): the `document` prop is a few flat meshes with one [E]
// interaction that emits `document:open` with its id.

const piece = DOCUMENT_PIECES[0]! as PieceDef;
const build = (params: Record<string, string>) => piece.generate(params, undefined as never, undefined as never);

for (const look of ['clipboard', 'sheet', 'papers']) {
  test(`a ${look} lies flat and opens its document`, () => {
    const out = build({ doc: 'wing_vault_signin', look, prompt: 'Read the sign-in sheet' });
    let meshes = 0;
    out.object.traverse((o) => void ((o as { isMesh?: boolean }).isMesh && meshes++));
    assert.ok(meshes >= 2, 'paper and print');
    assert.equal(out.interactions?.length, 1);
    const it = out.interactions![0]!;
    assert.equal(it.prompt, 'Read the sign-in sheet');
    const emitted: Array<[string, unknown]> = [];
    it.use((e, p) => emitted.push([e, p]));
    assert.deepEqual(emitted, [['document:open', { id: 'wing_vault_signin' }]]);
  });
}

test('no document, no interaction', () => {
  assert.equal(build({ look: 'sheet' }).interactions?.length ?? 0, 0);
});
