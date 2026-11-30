import { arr, bool, obj, optional, str, ValidationError, type Infer, type Validator } from '../../core/validate.ts';

/**
 * An episode's credits (`data/episodes/<id>/credits.json`, episode-content-folders D4): the headline cards the end
 * credits open on (and the intro shows one at a time as its opening credits), then the scrolling roll's sections in
 * order, and the post-credits scene, if any.
 */

const headlineShape = {
  eyebrow: optional(str),
  title: str,
  subtitle: optional(str),
  accent: optional(bool),
};
/** One headline card. Index 0 is the logo. */
export type HeadlineCredit = Infer<typeof headlineShape>;

const entryShape = { role: str, name: str };
export type CreditEntry = Infer<typeof entryShape>;

const modelShape = { asset: str, author: str, licence: str, usedAs: str };
export type ModelCredit = Infer<typeof modelShape>;

/** A roll section: role and name rows, or third-party model rows. */
export type CreditSection = { title: string; entries: CreditEntry[] } | { title: string; models: ModelCredit[] };

export interface EpisodeCredits {
  headline: HeadlineCredit[];
  sections: CreditSection[];
  postCredits?: string;
}

const entries = obj({ title: str, entries: arr(obj(entryShape)) });
const models = obj({ title: str, models: arr(obj(modelShape)) });

const section: Validator<CreditSection> = (v, p) => {
  const keys = v && typeof v === 'object' ? Object.keys(v) : [];
  if (keys.includes('entries') === keys.includes('models')) throw new ValidationError(p, 'a section has either "entries" or "models"');
  return keys.includes('models') ? models(v, p) : entries(v, p);
};

const shape = obj({ headline: arr(obj(headlineShape)), sections: arr(section), postCredits: optional(str) });

export const validateCredits: Validator<EpisodeCredits> = (v, p) => {
  const c = shape(v, p);
  if (c.headline.length === 0) throw new ValidationError(`${p} > headline`, 'needs at least the logo card');
  const titles = new Set<string>();
  c.sections.forEach((s, i) => {
    if (titles.has(s.title)) throw new ValidationError(`${p} > sections[${i}] > title`, `section "${s.title}" appears twice`);
    titles.add(s.title);
  });
  return c;
};
