/**
 * The cold open's three clips, fetched and decoded on the title (openspec intro-cold-open D5, title-preload item
 * `audio:coldOpen`). The call is the starting episode's own (`coldOpen.json` names its clip); the static and the squelch
 * are shared. Decoding needs no GPU. A buffer is not tied to the context that decoded it, so the cold open plays them on
 * the menu engine. Any failure gives null, and the cold open then runs as text on silence.
 */
import { SAMPLE_URLS } from '../audio/sounds.ts';
import type { ColdOpenClips } from '../ui/coldOpen.ts';

/** The clips, and which call clip (`SAMPLE_URLS` key) they hold, so a New Game of another episode can tell they are not its own. */
export type PreparedColdOpenClips = ColdOpenClips & { clip: string };

/** `clip` is the episode's call (a key of `SAMPLE_URLS`, named by its `coldOpen.json`), or null to skip. */
export async function loadColdOpenClips(decode: (url: string) => Promise<AudioBuffer | null>, baseUrl = '', clip: string | null = 'coldOpenCall'): Promise<PreparedColdOpenClips | null> {
  if (clip === null) return null;
  const callUrl: unknown = (SAMPLE_URLS as Record<string, unknown>)[clip];
  if (typeof callUrl !== 'string') return null;
  const [call, bed, squelch] = await Promise.all([callUrl, SAMPLE_URLS.coldOpenStatic, SAMPLE_URLS.coldOpenSquelch].map((u) => decode(`${baseUrl}${u}`).catch(() => null)));
  return call && bed && squelch ? { call, bed, squelch, clip } : null;
}
