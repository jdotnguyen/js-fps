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

/** Playing an episode's radio call from its Coming soon entry (episode-select spec; openspec episode-radio-intros D7). */
export interface CallDeps {
  /**
   * Play `episode`'s call with no game, then call `done` once, when it has ended or been skipped. The menu breaks up in
   * signal loss first, so the player suspends it (`Menu.suspend`) itself, when the picture goes; `done` pushes the episode's
   * screen and resumes it. A request while a call is playing is ignored, and then `done` is never called. Absent: no Coming
   * soon entry plays a call.
   */
  playCall?: ((episode: EpisodeManifest, done: () => void) => void) | undefined;
}

export interface EpisodeMenuDeps extends CallDeps {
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
    if (comingSoon) chooseComingSoon(e, menu, d);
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
    build: () => [
      ...done.map((e, i) => button(`${episodeLabel(e)}: ${e.title}`, () => play(e.id), i === 0 ? { autofocus: true } : {})),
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
    ownBack: true,
    build: (m) => [
      art(e, false),
      e.description ? h('p', { class: 'menu-text', text: e.description }) : null,
      button('Continue', onContinue, { autofocus: true }),
      button('Main menu', () => m.back()),
    ],
  };
}

/** The button on a Coming soon screen that plays the episode's call. `label` is read at each draw. */
export interface CallButton {
  readonly label: string;
  play(): void;
}

/**
 * A Coming soon episode: its art under static, "Coming soon", its teaser if written, the button that plays its call when it
 * has one, and Back. Starts nothing.
 */
export function comingSoonScreen(e: EpisodeManifest, call?: CallButton): Screen {
  return {
    title: episodeLabel(e),
    variant: 'episode-soon',
    build: () => [
      art(e, true),
      h('p', { class: 'episode-soon-label', text: 'Coming soon' }),
      e.teaser ? h('p', { class: 'menu-text episode-teaser', text: e.teaser }) : null,
      call ? button(call.label, call.play, { autofocus: true }) : null,
    ],
  };
}

/**
 * The Coming soon screen of `e` with its button when it has a call and `d` can play one. `played`: the call has just been
 * heard, so the button reads Replay transmission; otherwise (reached from Continue or Load) Play transmission.
 */
export function comingSoonWithCall(e: EpisodeManifest, menu: Menu, d: CallDeps, played = false): Screen {
  if (!d.playCall || !e.coldOpen) return comingSoonScreen(e);
  let heard = played;
  return comingSoonScreen(e, {
    get label() {
      return heard ? 'Replay transmission' : 'Play transmission';
    },
    play: () => {
      heard = true;
      playCallThenShow(e, menu, d, true);
    },
  });
}

/**
 * A Coming soon entry chosen from the list: its call plays first when it has one, then its screen shows; with no call (or
 * none playable here) its screen opens at once.
 */
export function chooseComingSoon(e: EpisodeManifest, menu: Menu, d: CallDeps): void {
  if (d.playCall && e.coldOpen) playCallThenShow(e, menu, d, false);
  else menu.push(comingSoonScreen(e));
}

/** Play the call; when it is done push the episode's screen unless it is already the one drawn, and resume the menu. */
function playCallThenShow(e: EpisodeManifest, menu: Menu, d: CallDeps, onScreen: boolean): void {
  if (!d.playCall || !menu.visible) return;
  d.playCall(e, () => {
    if (!onScreen) menu.push(comingSoonWithCall(e, menu, d, true));
    menu.resume();
  });
}
