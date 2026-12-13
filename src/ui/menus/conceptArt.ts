import type { EpisodeManifest } from '../../data/types/episode.ts';
import { artThumbnail } from '../../data/conceptArt.ts';
import { button, h } from '../dom.ts';
import { episodeLabel } from './episodeScreens.ts';
import type { Screen } from './menu.ts';
import '../styles/conceptArt.css';

interface Artwork {
  title: string;
  image: string;
  alt: string;
  caption: string;
}

// This module and its catalogues load together only when Concept Art is opened.
const catalogues = import.meta.glob<Artwork[]>('../../data/episodes/*/conceptArt.json', { eager: true, import: 'default' });

export function conceptArtScreen(episodes: readonly EpisodeManifest[]): Screen {
  let selected: string | undefined;
  return {
    title: 'Concept Art',
    variant: 'art-collections',
    gridNavigation: true,
    subtitle: 'Some images reveal story events and alternate endings.',
    build: (menu) => episodes.map((episode) => {
      const works = catalogues[`../../data/episodes/${episode.id}/conceptArt.json`];
      if (!works?.length) return null;
      const image = h('img', { src: `/assets/episodes/${episode.id}/concept-art/cover.webp`, alt: '', decoding: 'async' });
      image.addEventListener('error', () => image.remove());
      return button(
        '',
        () => {
          selected = episode.id;
          menu.push(collection(episode, works));
        },
        { class: 'menu-btn art-collection', autofocus: episode.id === selected },
        image,
        h('span', { class: 'art-label', text: episodeLabel(episode) }),
        h('span', { class: 'art-name', text: episode.title }),
        h('span', { class: 'art-size', text: `${works.length} ${works.length === 1 ? 'image' : 'images'}` }),
      );
    }),
  };
}

function collection(episode: EpisodeManifest, works: Artwork[]): Screen {
  // The grid and both viewer sizes share a position, including after stepping while enlarged.
  let index = 0;
  const title = `${episodeLabel(episode)} · ${episode.title}`;
  const viewer = (expanded: boolean): Screen => {
    const stage = h('span', { class: 'art-stage' });
    const name = h('span', { class: 'art-name' });
    const caption = h('span', { class: 'art-caption' });
    const count = h('span', { class: 'art-label' });
    const draw = (step: number): void => {
      index = (index + step + works.length) % works.length;
      const work = works[index]!;
      name.textContent = work.title;
      caption.textContent = work.caption;
      count.textContent = `${index + 1} / ${works.length}`;
      const status = h('span', { class: 'art-status', text: 'Loading…' });
      const image = h('img', { id: 'art-image', alt: work.alt, decoding: 'async' });
      image.addEventListener('load', () => status.remove());
      image.addEventListener('error', () => {
        image.remove();
        status.textContent = 'Image unavailable';
      });
      stage.replaceChildren(status, image);
      image.src = `/${work.image}`;
    };
    return {
      title,
      variant: expanded ? 'art-viewer art-expanded' : 'art-viewer',
      ownBack: true,
      onStep: draw,
      build(menu) {
        draw(0);
        const picture = button(
          '',
          () => expanded ? menu.back() : menu.push(viewer(true)),
          { class: 'art-picture', autofocus: true, 'aria-label': expanded ? 'Show captions' : 'Enlarge artwork', 'aria-describedby': 'art-image art-details' },
          stage,
        );
        const details = h('div', { id: 'art-details', class: expanded ? 'sr-only' : 'art-details', 'aria-live': 'polite', 'aria-atomic': 'true' }, name, caption);
        if (expanded) return [picture, details];
        const controls = h('div', { class: 'art-controls' },
          button('←', () => draw(-1), { class: 'menu-btn', 'aria-label': 'Previous image' }),
          count,
          button('→', () => draw(1), { class: 'menu-btn', 'aria-label': 'Next image' }));
        return [
          button('Gallery', () => menu.back(), { class: 'menu-btn small menu-back' }),
          picture,
          details,
          controls,
        ];
      },
    };
  };
  return {
    title,
    variant: 'art-gallery',
    gridNavigation: true,
    build(menu) {
      const tiles = works.map((work, i) => {
        const image = h('img', { alt: '', decoding: 'async', loading: 'lazy' });
        const preview = h('span', { class: 'art-preview' }, image);
        image.addEventListener('error', () => { preview.textContent = 'Preview unavailable'; });
        image.src = `/${artThumbnail(work.image)}`;
        return button(
          '',
          () => {
            index = i;
            menu.push(viewer(false));
          },
          { class: 'menu-btn art-tile', autofocus: i === index },
          preview,
          h('span', { class: 'art-tile-title' },
            h('span', { class: 'art-label', text: String(i + 1).padStart(2, '0') }),
            work.title),
        );
      });
      return [h('div', { class: 'art-tiles' }, ...tiles)];
    },
  };
}
