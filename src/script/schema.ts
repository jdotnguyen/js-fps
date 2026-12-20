/** Validation for sequence JSON (ADR-0009), with readable paths in every error. */
import { ValidationError, arr, bool, obj, optional, record, scalar, str, type Validator } from '../core/validate.ts';
import { stepsV } from './actions.ts';
import { collectTags } from './tags.ts';
import type { SequenceDef } from './types.ts';

const id: Validator<string> = (v, p) => {
  const s = str(v, p);
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new ValidationError(p, `ids use letters, digits, _ and - only, got "${s}"`);
  return s;
};

/** A scene's room: one level room id, or a non-empty list of them (scene-presence). */
const roomsV: Validator<string | string[]> = (v, p) => {
  if (!Array.isArray(v)) return id(v, p);
  if (v.length === 0) throw new ValidationError(p, 'expected at least one room id');
  return arr(id)(v, p);
};

export const sequenceV = obj({
  id,
  trigger: optional(obj({ event: str, requires: optional(str), unless: optional(str), match: optional(record(scalar)), anywhere: optional(bool) })),
  skippable: optional(bool),
  skippableAfter: optional(id),
  once: optional(bool),
  room: optional(roomsV),
  exclusive: optional(str),
  resumeFromCheckpoint: optional(bool),
  debugSetup: optional(obj({ flags: optional(record(scalar)) })),
  steps: stepsV,
}) as Validator<SequenceDef>;

/**
 * Validate every sequence file. A file holds one sequence or an array of them; ids must
 * be unique across all files. Only return scripts for the requested episode and shared
 * scripts when loading a session. Otherwise another episode's restore hooks run here too.
 */
export function validateSequences(files: Record<string, unknown>, episode?: string): SequenceDef[] {
  const out: SequenceDef[] = [];
  const seen = new Map<string, string>();
  for (const [name, raw] of Object.entries(files)) {
    const owner = /(?:^|\/)episodes\/([^/]+)\/sequences\//.exec(name)?.[1];
    const list = Array.isArray(raw) ? arr(sequenceV)(raw, name) : [sequenceV(raw, name)];
    for (const [i, def] of list.entries()) {
      const where = Array.isArray(raw) ? `${name}[${i}]` : name;
      const prior = seen.get(def.id);
      if (prior) throw new ValidationError(`${where} > id`, `duplicate sequence id "${def.id}" (also in ${prior})`);
      // A tag names one moment to start the sequence at (scene-jumps spec), so it may appear once.
      const tags = new Map<string, string>();
      for (const { tag, at } of collectTags(def.steps, `${where} > steps`)) {
        const first = tags.get(tag);
        if (first) throw new ValidationError(at, `sequence "${def.id}" has the tag "${tag}" twice (also at ${first})`);
        tags.set(tag, at);
      }
      seen.set(def.id, where);
      if (!episode || !owner || owner === episode) out.push(def);
    }
  }
  return out;
}
