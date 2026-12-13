import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { ValidationError } from '../../core/validate.ts';
import { chapterFiles } from '../contentFolders.ts';
import { EXAMINE_OBJECTS } from '../examine/index.ts';
import { stateCount, validateExamineObject } from './examine.ts';
import { validateItemTable } from './items.ts';

const items = validateItemTable(JSON.parse(readFileSync(new URL('../items.json', import.meta.url), 'utf8')), 'items');
const lineIds = new Set(
  chapterFiles().flatMap((f) => (JSON.parse(readFileSync(f.url, 'utf8')) as { lines: { id: string }[] }).lines.map((l) => l.id)),
);

const press = (id: string, extra: object = {}) => ({ id, kind: 'press', latch: true, ...extra });
const take = (id: string, extra: object = {}) => ({ id, kind: 'take', result: { flag: 'f' }, ...extra });
const object = (parts: object[], id = 'thing') => ({ id, name: 'Thing', parts });

function fails(def: unknown, ...mentions: (string | RegExp)[]): void {
  assert.throws(
    () => validateExamineObject(def, 'test'),
    (e: unknown) => {
      assert.ok(e instanceof ValidationError, String(e));
      for (const m of mentions) assert.match(e.message, typeof m === 'string' ? new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : m);
      return true;
    },
  );
}

describe('validateExamineObject', () => {
  it('accepts a small valid object', () => {
    validateExamineObject(object([press('a'), take('t', { requires: [{ part: 'a', state: 1 }] })]), 'test');
  });

  it('rejects a requirement cycle, naming the object and both parts', () => {
    fails(
      object([press('a', { requires: [{ part: 'b', state: 1 }] }), press('b', { requires: [{ part: 'a', state: 1 }] }), take('t')], 'loopy'),
      'loopy',
      /"a".*"b"|"b".*"a"/,
    );
  });

  it('rejects a cycle that runs through hiddenUntil, and a part that requires itself', () => {
    fails(
      object([press('a', { hiddenUntil: [{ part: 'b', state: 1 }] }), press('b', { requires: [{ part: 'a', state: 1 }] }), take('t')], 'loopy'),
      'requirement cycle',
    );
    fails(object([press('a', { requires: [{ part: 'a', state: 1 }] }), take('t')]), 'requirement cycle', '"a" -> "a"');
  });

  it('rejects an unknown part id, naming the object and the parts', () => {
    fails(object([press('a', { requires: [{ part: 'ghost', state: 1 }] }), take('t')], 'oddity'), 'oddity', '"a"', '"ghost"');
    fails(object([press('a'), take('t', { hiddenUntil: [{ part: 'ghost', state: 0 }] })], 'oddity'), 'oddity', 'hiddenUntil', '"ghost"');
  });

  it('rejects duplicate part ids', () => {
    fails(object([press('a'), press('a'), take('t')], 'twice'), 'twice', '"a"');
  });

  it('rejects states out of range for the referenced part', () => {
    const dial = { id: 'dial', kind: 'twist', notches: 10 };
    fails(object([dial, take('t', { requires: [{ part: 'dial', state: 10 }] })], 'lock'), 'lock', '"dial"', '0..9');
    fails(object([{ id: 'p', kind: 'press' }, take('t', { requires: [{ part: 'p', state: 1 }] })]), '"p"', '0..0');
    fails(object([{ id: 'h', kind: 'hinge', axis: [0, 1, 0], angle: 90 }, take('t', { requires: [{ part: 'h', state: 2 }] })]), '"h"', '0..1');
  });

  it('rejects a requirement on a notice, which has no state', () => {
    const notice = { id: 'n', kind: 'notice', line: 'x', cone: 30, face: [0, 0, 1] };
    fails(object([notice, take('t', { requires: [{ part: 'n', state: 0 }] })]), '"n"', 'notice');
  });

  it('rejects fields a kind does not use and fields a kind needs', () => {
    fails(object([press('a', { notches: 4 }), take('t')]), 'no "notches"');
    fails(object([{ id: 'd', kind: 'twist' }, take('t')]), 'needs "notches"');
    fails(object([{ id: 'n', kind: 'notice', line: 'x' }, take('t')]), 'needs');
    fails(object([{ id: 't', kind: 'take' }]), 'needs "result"');
    fails(object([take('t', { result: {} })]), 'item, a flag or both');
  });

  it('rejects a twist start outside its notches, and an object that gives nothing', () => {
    fails(object([{ id: 'd', kind: 'twist', notches: 4, start: 4 }, take('t')]), 'start 4');
    fails(object([press('a')]), 'no take part');
  });

  it('counts states per kind', () => {
    const parts = validateExamineObject(
      object([press('a'), { id: 'b', kind: 'press' }, { id: 'c', kind: 'twist', notches: 8 }, take('t')]),
      'test',
    ).parts;
    assert.deepEqual(parts.map(stateCount), [2, 1, 8, 2]);
  });
});

describe('the listed examine objects', () => {
  it('lists the three test objects, each id its file name', () => {
    for (const id of ['id_holder', 'padlock3', 'release_capsule']) assert.equal(EXAMINE_OBJECTS[id]?.id, id);
  });

  it('allows only reward-free objects to opt out of the puzzle rules', () => {
    const keepsake = { ...object([]), keepsake: true };
    assert.equal(validateExamineObject(keepsake, 'test').keepsake, true);
    fails({ ...keepsake, parts: [take('key')] }, 'keepsakes');
    fails(object([]), 'no parts');
  });

  it('every notice line is a dialogue line and every result item is an item', () => {
    for (const def of Object.values(EXAMINE_OBJECTS)) {
      for (const part of def.parts) {
        if (part.kind === 'notice') assert.ok(lineIds.has(part.line as string), `${def.id} > ${part.id}: no dialogue line "${part.line}"`);
        if (part.kind === 'take' && part.result?.item !== undefined) assert.ok(part.result.item in items, `${def.id} > ${part.id}: no item "${part.result.item}"`);
      }
    }
  });

  it('the test notice lines mark their clue words', () => {
    const lines = chapterFiles().flatMap((f) => (JSON.parse(readFileSync(f.url, 'utf8')) as { lines: { id: string; text: string; speaker: string; audio: unknown }[] }).lines);
    for (const id of ['exam_test_capsule_cap', 'exam_test_padlock_digits']) {
      const line = lines.find((l) => l.id === id);
      assert.ok(line, id);
      assert.equal(line.speaker, 'player');
      assert.equal(line.audio, null);
      assert.match(line.text, /\*[^*]+\*/);
    }
  });
});
