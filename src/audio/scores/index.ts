import type { Rng } from '../../core/rng.ts';
import type { RenderedScore } from '../scorePlayer.ts';
import { LAB_B_LOOP, renderLabB } from './labB.ts';
import { renderUpperDeck, UPPER_LOOP } from './upperDeck.ts';
import { MEDBAY_LOOP, renderMedbay } from './medbay.ts';

/** Generated scores by id (`data/scores.json` holds their cues). */
export const SCORE_RENDERS: Record<string, { title: string; seconds: number; render: (sr: number, rng: Rng) => RenderedScore }> = {
  upperDeck: { title: 'The Window Seat', seconds: UPPER_LOOP, render: renderUpperDeck },
  labB: { title: 'Lab B', seconds: LAB_B_LOOP, render: renderLabB },
  medbay: { title: 'Medical Bay', seconds: MEDBAY_LOOP, render: renderMedbay },
};
