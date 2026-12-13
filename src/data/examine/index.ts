import { validateExamineObject, type ExamineObjectDef } from '../types/examine.ts';
import idHolder from './id_holder.json' with { type: 'json' };
import paperback from './ud_book.json' with { type: 'json' };
import handheld from './ud_handheld.json' with { type: 'json' };
import worklist from './ud_note.json' with { type: 'json' };
import halcyon from './ud_ship.json' with { type: 'json' };
import medbay from './ud_photo.json' with { type: 'json' };
import doubles from './ud_pool.json' with { type: 'json' };
import home from './ud_home.json' with { type: 'json' };
import padlock3 from './padlock3.json' with { type: 'json' };
import releaseCapsule from './release_capsule.json' with { type: 'json' };

/** Every examinable object definition, one file each (change `examine-objects`). Add a new file here. */
export const EXAMINE_FILES = [
  ['data/examine/ud_book.json', paperback],
  ['data/examine/ud_handheld.json', handheld],
  ['data/examine/ud_note.json', worklist],
  ['data/examine/ud_ship.json', halcyon],
  ['data/examine/ud_photo.json', medbay],
  ['data/examine/ud_pool.json', doubles],
  ['data/examine/ud_home.json', home],
  ['data/examine/id_holder.json', idHolder],
  ['data/examine/padlock3.json', padlock3],
  ['data/examine/release_capsule.json', releaseCapsule],
] as const;

/** The validated definitions by object id. Loading fails on a bad object or on a file whose id is not its name. */
export const EXAMINE_OBJECTS: Readonly<Record<string, ExamineObjectDef>> = (() => {
  const out: Record<string, ExamineObjectDef> = {};
  for (const [path, json] of EXAMINE_FILES) {
    const def = validateExamineObject(json, path);
    const expected = path.slice(path.lastIndexOf('/') + 1, -'.json'.length);
    if (def.id !== expected) throw new Error(`${path}: the object id "${def.id}" must match the file name "${expected}"`);
    if (def.id in out) throw new Error(`${path}: examine object "${def.id}" is defined twice`);
    out[def.id] = def;
  }
  return out;
})();
