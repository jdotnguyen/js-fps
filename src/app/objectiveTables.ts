import type { HighlightRefTable } from '../data/highlights.ts';

/**
 * Every episode's objective table, for the `prop:<id>` highlights a level keeps geometry for (ep01-wayfinding-signs D2).
 * A Vite glob, so browser only: Node tests give the world builders their own `loadObjectiveTables`.
 */
export const OBJECTIVE_TABLES: HighlightRefTable[] = Object.values(
  import.meta.glob<HighlightRefTable>('../data/episodes/*/objectives.json', { eager: true, import: 'default' }),
);
