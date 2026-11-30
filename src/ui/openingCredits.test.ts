/** Opening credits and the station caption (intro-sequence spec "Opening credits", intro-cold-open D8). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import creditsJson from '../data/episodes/ep01/credits.json' with { type: 'json' };
import { CAPTION_SECONDS, CARD_SECONDS, OpeningCredits, type CardPlace, type OpeningCreditsView } from './openingCredits.ts';

/** Episode 1's headline cards (data/episodes/ep01/credits.json). */
const HEADLINE_CREDITS = creditsJson.headline;

interface Fake extends OpeningCreditsView {
  cards: Array<{ title: string; place: CardPlace }>;
  card: string | null;
  caption: string | null;
  cleared: number;
}

function setup(): { credits: OpeningCredits; view: Fake; timers: SceneTimers; events: EventBus } {
  const view: Fake = {
    cards: [],
    card: null,
    caption: null,
    cleared: 0,
    showCard(card, place) {
      this.cards.push({ title: card.eyebrow ?? card.title, place });
      this.card = card.eyebrow ?? card.title;
    },
    hideCard() {
      this.card = null;
    },
    showCaption(text, detail) {
      this.caption = `${text} / ${detail}`;
    },
    hideCaption() {
      this.caption = null;
    },
    clear() {
      this.card = this.caption = null;
      this.cleared++;
    },
    dispose() {},
  };
  const timers = new SceneTimers();
  const events = new EventBus();
  return { credits: new OpeningCredits(view, timers, events, HEADLINE_CREDITS), view, timers, events };
}

test('one card at a time: a new card replaces the one on screen, and each fades after its hold', () => {
  const { credits, view, timers } = setup();
  credits.show(1);
  assert.equal(view.card, HEADLINE_CREDITS[1]!.eyebrow);
  timers.update(1);
  credits.show(2);
  assert.equal(credits.showing, 2);
  assert.equal(view.card, HEADLINE_CREDITS[2]!.eyebrow, 'only the newer card is up');
  // The first card's hold no longer runs: card 2 stays its own full hold.
  timers.update(CARD_SECONDS.card - 0.5);
  assert.equal(view.card, HEADLINE_CREDITS[2]!.eyebrow);
  timers.update(1);
  assert.equal(view.card, null);
  assert.equal(credits.showing, null);
});

test('the logo is centred, the rest lower left', () => {
  const { credits, view } = setup();
  for (let i = 0; i < HEADLINE_CREDITS.length; i++) credits.show(i);
  assert.deepEqual(
    view.cards.map((c) => c.place),
    ['centre', 'lower-left', 'lower-left', 'lower-left', 'lower-left'],
  );
  assert.equal(credits.show(HEADLINE_CREDITS.length), false, 'an unknown card shows nothing');
});

test('a skipped or dropped intro clears the card and the caption at once', () => {
  const { credits, view, timers, events } = setup();
  credits.show(3);
  events.emit('cutscene:caption', { text: 'Thalassa Deep Research Station', detail: 'Docking Ring' });
  events.emit('sequence:ended', { id: 'intro_shift_change', cancelled: false, skipped: true });
  assert.equal(view.card, null);
  assert.equal(view.caption, null);
  assert.equal(credits.showing, null);
  // Nothing the cleared card had pending brings anything back.
  timers.update(10);
  assert.equal(view.card, null);
  credits.show(1);
  events.emit('sequence:ended', { id: 'intro_shift_change', cancelled: false, skipped: false });
  assert.equal(view.card, HEADLINE_CREDITS[1]!.eyebrow, 'an intro watched to its end leaves a card to its own fade');
  events.emit('sequence:ended', { id: 'intro_shift_change', cancelled: true, skipped: false });
  assert.equal(view.card, null);
});

test('cutscene:caption shows the station caption, then it fades', () => {
  const { view, timers, events } = setup();
  events.emit('cutscene:caption', { text: 'Thalassa Deep Research Station', detail: 'Docking Ring - 06:40 - Shift change' });
  assert.equal(view.caption, 'Thalassa Deep Research Station / Docking Ring - 06:40 - Shift change');
  timers.update(CAPTION_SECONDS - 0.1);
  assert.ok(view.caption);
  timers.update(0.2);
  assert.equal(view.caption, null);
});

test('back at the title, nothing stays on screen', () => {
  const { credits, view, events } = setup();
  credits.show(0);
  events.emit('game:mode', { mode: 'title' });
  assert.equal(view.card, null);
});
