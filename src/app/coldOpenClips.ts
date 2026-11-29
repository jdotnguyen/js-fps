/**
 * The cold open's three clips, fetched and decoded on the title (openspec intro-cold-open D5, title-preload item
 * `audio:coldOpen`). Decoding needs no GPU. A buffer is not tied to the context that decoded it, so the cold open plays
 * them on the menu engine. Any failure gives null, and the cold open then runs as text on silence.
 */
import { SAMPLE_URLS } from '../audio/sounds.ts';
import type { ColdOpenClips } from '../ui/coldOpen.ts';

export async function loadColdOpenClips(decode: (url: string) => Promise<AudioBuffer | null>, baseUrl = ''): Promise<ColdOpenClips | null> {
  const [call, bed, squelch] = await Promise.all(
    [SAMPLE_URLS.coldOpenCall, SAMPLE_URLS.coldOpenStatic, SAMPLE_URLS.coldOpenSquelch].map((u) => decode(`${baseUrl}${u}`).catch(() => null)),
  );
  return call && bed && squelch ? { call, bed, squelch } : null;
}
