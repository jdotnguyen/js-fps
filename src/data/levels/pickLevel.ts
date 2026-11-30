/**
 * Choosing one level among every level file, shared and per episode: the browser glob and the Node reader both use it,
 * so a level id defined twice fails the same way in both (episode-content-folders D3).
 */

/** A level's id from its file path: `.../slice01/slice01.level.ts` or `.../kit_test.json`. */
export const levelIdOf = (path: string): string => path.replace(/^.*\/|\.level\.ts$|\.json$/g, '');

/** The value for level `id` among `[id, where, value]` entries; throws naming both places when two define it. */
export function pickLevel<T>(entries: ReadonlyArray<readonly [id: string, where: string, value: T]>, id: string): T {
  const found = entries.filter(([k]) => k === id);
  if (found.length > 1) throw new Error(`Level '${id}' is defined twice: ${found.map(([, where]) => where).join(' and ')}`);
  if (!found[0]) throw new Error(`No level '${id}'. Known: ${[...new Set(entries.map(([k]) => k))].sort().join(', ')}`);
  return found[0][2];
}
