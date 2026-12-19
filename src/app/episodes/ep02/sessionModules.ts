/**
 * Episode 2's session modules (episode-session-contract D1, D6), registered by `src/world/episodes/ep02.ts`. The entries
 * are tiny and static; each body loads only on a level it applies to. Registration order is hook order: the hide's view
 * is placed before the freight cutscene camera's, as it was in the session.
 */
import type { SessionModuleEntry } from '../../episodeSession.ts';
import { EP02_JUMPS } from './jumps.ts';

/** The research wing's synthesis hide: its locked, eased view and close breathing (`hideView.ts`). */
export const hideView: SessionModuleEntry = {
  id: 'ep02.hideView',
  applies: (level) => level.source.id === 'research_wing',
  load: () => import('./hideView.ts'),
};

/**
 * Freight Storage (ep02-research-wing D5): its encounter runs wherever the level has the hall. A level with the hall is
 * Episode 2's research wing, where Josh walks alone: the squad stays out of the whole level. It carries the wing's debug
 * jumps, which have always applied wherever the hall is.
 */
export const freight: SessionModuleEntry = {
  id: 'ep02.freight',
  applies: (level) => level.source.rooms.some((r) => r.id === 'freight_hall'),
  jumps: EP02_JUMPS,
  squad: 'hidden',
  load: () => import('./freight.ts'),
};

export const sessionModules: readonly SessionModuleEntry[] = [hideView, freight];
