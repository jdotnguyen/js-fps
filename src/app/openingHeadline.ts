import type { EpisodeCredits, HeadlineCredit } from '../data/types/credits.ts';

/**
 * The headline cards an intro's opening credits show: the running episode's own (episode-session-contract D10), loaded
 * during the loading screen. An episode with no credits yet shows none, and still loads.
 */
export async function openingHeadline(
  episode: string,
  load: (id: string) => Promise<Pick<EpisodeCredits, 'headline'>>,
): Promise<readonly HeadlineCredit[]> {
  try {
    return (await load(episode)).headline;
  } catch (err) {
    console.warn(`[credits] no opening credits for ${episode}:`, err instanceof Error ? err.message : err);
    return [];
  }
}
