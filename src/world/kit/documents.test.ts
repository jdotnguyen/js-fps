import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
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

test('sign-in stationery keeps its own document id and does not add an interaction for the pencil', () => {
  const out = build({ doc: 'visitor_log', look: 'clipboard', form: 'sign-in' });
  assert.equal(out.interactions?.length, 1);
  const emitted: unknown[] = [];
  out.interactions[0]!.use((event, data) => emitted.push([event, data]));
  assert.deepEqual(emitted, [['document:open', { id: 'visitor_log' }]]);
});

// readable-documents "Badges, vials and screens are readable too" (openspec ep02-jay-pass D9).
for (const look of ['badge', 'vial']) {
  test(`a ${look} lies on the floor and opens its document`, () => {
    const out = build({ doc: 'wing_josh_badge', look, prompt: 'Search the body' });
    let meshes = 0;
    out.object.traverse((o) => void ((o as { isMesh?: boolean }).isMesh && meshes++));
    assert.ok(meshes >= 3, `${look}: ${meshes} meshes`);
    assert.equal(out.interactions?.length, 1);
    assert.equal(out.interactions![0]!.prompt, 'Search the body');
  });
}

test('a screen draws nothing and still opens its page, its box standing upright', () => {
  const out = build({ doc: 'wing_hale_directive', look: 'screen', prompt: 'Read the screen' });
  let meshes = 0;
  out.object.traverse((o) => void ((o as { isMesh?: boolean }).isMesh && meshes++));
  assert.equal(meshes, 0);
  const it = out.interactions![0]!;
  assert.ok(it.box.max[1] - it.box.min[1] >= 0.4, 'upright');
  const emitted: Array<[string, unknown]> = [];
  it.use((e, p) => emitted.push([e, p]));
  assert.deepEqual(emitted, [['document:open', { id: 'wing_hale_directive' }]]);
});

// readable-documents "Archive folders are readable too" (openspec ep02-w4-story-archives D3).
test('a folder lies on the floor with a red band and sheets, and opens its document', () => {
  const out = build({ doc: 'wing_vault_transfers', look: 'folder', prompt: 'Read the folder' });
  let meshes = 0;
  const colours = new Set<number>();
  out.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      meshes++;
      colours.add((m.material as THREE.MeshStandardMaterial).color.getHex());
    }
  });
  assert.ok(meshes >= 10, `folder: ${meshes} meshes`);
  assert.ok(colours.has(0x9c2a22), 'a red band');
  assert.ok(colours.has(0xc9ae7c), 'buff card');
  assert.equal(out.interactions?.length, 1);
  const it = out.interactions![0]!;
  assert.equal(it.prompt, 'Read the folder');
  assert.ok(it.box.max[1] <= 0.3, 'a low box, so neighbouring folders stay separate');
  const emitted: Array<[string, unknown]> = [];
  it.use((e, p) => emitted.push([e, p]));
  assert.deepEqual(emitted, [['document:open', { id: 'wing_vault_transfers' }]]);
});
