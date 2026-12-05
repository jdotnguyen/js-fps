/**
 * The New Game episode list and the Coming soon screen (episode-select spec; add-episode-select D2). Driven entirely by
 * the episode manifests: adding an episode needs no code here.
 */
import type { EpisodeManifest } from '../../data/types/episode.ts';
import { button, h } from '../dom.ts';
import type { Menu, Screen } from './menu.ts';

export interface EpisodeRecord {
  isCompleted(id: string): boolean;
}

export interface EpisodeMenuDeps {
  episodes: readonly EpisodeManifest[];
  profile: EpisodeRecord;
  /** A playable episode was chosen. Go on to the slot choice. */
  choose(episode: EpisodeManifest, menu: Menu): void;
}

/**
 * What picking a save up does (Continue, Load game; add-episode-select D7, D11): a save made in play loads; an
 * end-of-episode save continues into the next episode when it is playable, or shows its Coming soon screen.
 */
export function resumeChoice(
  save: { next: string | null },
  episodes: readonly EpisodeManifest[],
): { kind: 'load' } | { kind: 'continue' } | { kind: 'comingSoon'; episode: EpisodeManifest } {
  if (!save.next) return { kind: 'load' };
  const next = episodes.find((e) => e.id === save.next);
  if (!next) return { kind: 'load' };
  return next.status === 'playable' ? { kind: 'continue' } : { kind: 'comingSoon', episode: next };
}

/** "EPISODE 2". */
export const episodeLabel = (e: Pick<EpisodeManifest, 'number'>): string => `EPISODE ${e.number}`;

/**
 * The card art: fetched only when a screen showing it is built, so never in the startup bundle. One that fails to load is
 * dropped and the card shows on its plain background.
 */
function art(e: EpisodeManifest, staticOver: boolean): HTMLElement {
  const img = h('img', { class: 'episode-art-img', src: `/${e.art}`, alt: '', loading: 'lazy', decoding: 'async', 'aria-hidden': 'true' });
  img.addEventListener('error', () => img.remove());
  return h(
    'div',
    { class: `episode-art${staticOver ? ' episode-static' : ''}`, 'aria-hidden': 'true' },
    img,
    staticOver ? h('div', { class: 'episode-static-tile' }) : null,
  );
}

function card(e: EpisodeManifest, d: EpisodeMenuDeps, menu: Menu, autofocus: boolean): HTMLButtonElement {
  const comingSoon = e.status === 'comingSoon';
  const completed = !comingSoon && d.profile.isCompleted(e.id);
  const status =
    comingSoon
      ? h('span', { class: 'episode-status soon', text: 'Coming soon' })
      : completed
        ? h('span', { class: 'episode-status done' }, h('span', { class: 'episode-check', 'aria-hidden': 'true', text: '✓' }), ' Completed')
        : null;
  const label = [episodeLabel(e), e.title, comingSoon ? 'Coming soon' : completed ? 'Completed' : e.description]
    .filter(Boolean)
    .join('. ');
  const onClick = (): void => {
    if (comingSoon) menu.push(comingSoonScreen(e));
    else d.choose(e, menu);
  };
  return button('', onClick, {
    class: `menu-btn episode-card ${e.status}${completed ? ' completed' : ''}`,
    'aria-label': label,
    ...(autofocus ? { autofocus: true } : {}),
  },
    art(e, comingSoon),
    h(
      'span',
      { class: 'episode-text' },
      h('span', { class: 'episode-number', text: episodeLabel(e) }),
      h('span', { class: 'episode-title', text: e.title }),
      e.description && !comingSoon ? h('small', { class: 'episode-desc', text: e.description }) : null,
      status,
    ),
  );
}

/**
 * Credits on the title menu (end-credits spec; D9): only finished episodes' credits, so an unplayed episode is never
 * spoiled. One finished episode or none plays Episode 1's directly; more than one lists them.
 */
export function titleCreditsChoice(episodes: readonly EpisodeManifest[], profile: EpisodeRecord): { kind: 'play'; episode: string } | { kind: 'list'; episodes: EpisodeManifest[] } {
  const done = episodes.filter((e) => e.status === 'playable' && profile.isCompleted(e.id));
  return done.length > 1 ? { kind: 'list', episodes: done } : { kind: 'play', episode: episodes[0]?.id ?? 'ep01' };
}

/** The finished episodes whose credits can be played from the title (never with a post-credits scene). */
export function creditsListScreen(done: readonly EpisodeManifest[], play: (episode: string) => void): Screen {
  return {
    title: 'Credits',
    build: (m) => [
      ...done.map((e, i) => button(`${episodeLabel(e)}: ${e.title}`, () => play(e.id), i === 0 ? { autofocus: true } : {})),
      button('Back', () => m.back(), { class: 'menu-btn small' }),
    ],
  };
}

/** New game, first screen: every episode in number order. */
export function episodeListScreen(d: EpisodeMenuDeps): Screen {
  const first = d.episodes.find((e) => e.status === 'playable');
  return {
    title: 'New game',
    subtitle: 'Choose an episode.',
    variant: 'episode-list',
    build: (m) => [
      ...d.episodes.map((e) => card(e, d, m, e === first)),
      button('Back', () => m.back(), { class: 'menu-btn small' }),
    ],
  };
}

/**
 * The roll after an episode ran out and the next one is playable (episode-progression spec; D7): its art, number and
 * title, Continue and Main menu, with no countdown. Main menu and Escape go back to the title.
 */
export function nextEpisodeScreen(e: EpisodeManifest, onContinue: () => void): Screen {
  return {
    title: `${episodeLabel(e)}: ${e.title}`,
    variant: 'episode-next',
    build: (m) => [
      art(e, false),
      e.description ? h('p', { class: 'menu-text', text: e.description }) : null,
      button('Continue', onContinue, { autofocus: true }),
      button('Main menu', () => m.back()),
    ],
  };
}

/** A Coming soon episode, chosen: its art under static, "Coming soon", its teaser if written, and Back. Starts nothing. */
export function comingSoonScreen(e: EpisodeManifest): Screen {
  return {
    title: episodeLabel(e),
    variant: 'episode-soon',
    build: (m) => [
      art(e, true),
      h('p', { class: 'episode-soon-label', text: 'Coming soon' }),
      e.teaser ? h('p', { class: 'menu-text episode-teaser', text: e.teaser }) : null,
      button('Back', () => m.back(), { autofocus: true }),
    ],
  };
}
