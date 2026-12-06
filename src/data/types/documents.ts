import { arr, obj, oneOf, optional, record, str, validate, ValidationError, type Infer } from '../../core/validate.ts';

/**
 * Readable documents (spec readable-documents, openspec ep02-vault-checkpoint D4): papers in the world that a `document`
 * kit prop names and the player reads on a flat page. They live in the episode that uses them
 * (`data/episodes/<episode>/documents.json`); one used by more than one episode moves to a shared `data/documents.json`.
 *
 * `lines` are shown in a typewriter face with spaces kept, so a form's columns line up; an empty string is a blank line.
 * `kind` selects the presentation for a ruled form, plain memo, or terminal route map.
 */

const DOCUMENT_ID = /^[a-z][a-z0-9_]*$/;

const documentShape = {
  title: str,
  lines: arr(str),
  kind: optional(oneOf(['form', 'memo', 'map'] as const)),
};

export type DocumentDef = Infer<typeof documentShape> & { id: string };
export type DocumentTable = Readonly<Record<string, DocumentDef>>;

const fileValidator = record(obj(documentShape));

/** Validate one documents file. Ids are lower_snake; titles are not empty; a document has at least one line. */
export function validateDocuments(json: unknown, source: string): DocumentTable {
  const table = validate(fileValidator, json, source);
  const out: Record<string, DocumentDef> = {};
  for (const [id, def] of Object.entries(table)) {
    const p = `${source} > ${id}`;
    if (!DOCUMENT_ID.test(id)) throw new ValidationError(p, 'expected a lower_snake id');
    if (def.title.trim() === '') throw new ValidationError(`${p} > title`, 'empty title');
    if (def.lines.length === 0) throw new ValidationError(`${p} > lines`, 'a document needs at least one line');
    out[id] = { ...def, id };
  }
  return out;
}

/** Merge every documents file (by path) into one table. Throws naming both files when two define the same id. */
export function mergeDocuments(files: Readonly<Record<string, unknown>>): DocumentTable {
  const out: Record<string, DocumentDef> = {};
  const from = new Map<string, string>();
  for (const [file, json] of Object.entries(files)) {
    for (const [id, def] of Object.entries(validateDocuments(json, file))) {
      const first = from.get(id);
      if (first !== undefined) throw new ValidationError(`${file} > ${id}`, `duplicate document id "${id}" (also in ${first})`);
      from.set(id, file);
      out[id] = def;
    }
  }
  return out;
}
