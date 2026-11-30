/** Dialogue lines as the VO tools see them: which have words to check, and what was recorded either side of them. */
import { readFileSync } from 'node:fs';
import { chapterFiles } from '../../src/data/contentFolders.ts';
import type { DialogueChapter, DialogueLine } from '../../src/data/types/dialogue.ts';
import { isNonVerbalOnly } from './voBatches.ts';
import { latestByLine, type TakeEntry } from './voTakes.ts';

/** Every chapter's lines, shared and in every episode (episode-content-folders D2). */
export function readLines(): Map<string, DialogueLine> {
  const lines = chapterFiles().flatMap((f) => (JSON.parse(readFileSync(f.url, 'utf8')) as DialogueChapter).lines);
  return new Map(lines.map((l) => [l.id, l]));
}

/**
 * The recording of a line that speech-to-text can check: its single voice clip, when the line has words. Reaction
 * pools, `react_*` takes (screams, breaths) and lines with no recording have none.
 */
export function checkableClip(line: DialogueLine): string | null {
  const audio = line.audio;
  if (typeof audio !== 'string' || !audio.startsWith('assets/vo/') || audio.startsWith('assets/vo/react_')) return null;
  return isNonVerbalOnly(line) ? null : audio;
}

/** Subtitles of the lines cut from the same batch just before and after this one. */
export function neighbourTexts(id: string, takes: readonly TakeEntry[], lines: ReadonlyMap<string, DialogueLine>): { previous: string | undefined; next: string | undefined } {
  const batch = latestByLine(takes).get(id)?.lines ?? [];
  const at = batch.indexOf(id);
  const text = (other: string | undefined): string | undefined => (other === undefined ? undefined : lines.get(other)?.text);
  return { previous: at > 0 ? text(batch[at - 1]) : undefined, next: at >= 0 ? text(batch[at + 1]) : undefined };
}
