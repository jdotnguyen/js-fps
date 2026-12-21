/**
 * The end credits as the shell runs them (end-credits spec; openspec post-credits-two-weeks-before D2, D3, D10;
 * ep02-ending-and-credits D3, D5, D6). Each episode's credits name their scene (`postCredits`), which the shell builds.
 *
 * Episode 1 (the Topside call, `afterCards`): the last scene's score carries under the headline cards and fades with the
 * last one, the scene plays between the cards and the scroll, and the menu theme comes in under the scroll.
 *
 * Episode 2 (the Security Room): the scene is prepared during the episode's last scene (`prepare`), starts its office
 * radio before the cut (`startCarry`), opens the credits (`prelude`) and returns mid-roll (`midRoll`). No score is
 * carried, and the menu theme is held until the credits close, when the radio fades out.
 *
 * Episode 5 (Tokyo): the last shift under the roll in place of a score, and the scene once the roll is over (`coda`).
 * From the title menu: the credits alone. This module sits in the entry chunk, so it only imports types and the registry.
 */
import type { MenuMusic } from '../audio/menuMusic.ts';
import type { ScorePlayer } from '../audio/scorePlayer.ts';
import type { EventBus } from '../core/events.ts';
import type { CreditsInterlude, CreditsShowOptions as OverlayOptions, EndCredits, EpisodeCredits } from '../ui/credits.ts';
import { eveningResult, type EveningResult } from '../game/eveningResult.ts';
import { creditsStaging } from './creditsScenes.ts';

type SceneParts = Pick<OverlayOptions, 'prelude' | 'fadeIn' | 'interlude' | 'midRoll' | 'coda'>;

/** Seconds the last scene's score takes to fade out, and the menu theme to fade in. */
export const CREDITS_SCORE_FADE = 3;
/** Fade-in of a scene's carried sound when the credits open without an episode lead-in to start it. */
const CARRY_FADE_IN = 0.3;

/**
 * A credits scene (ep02-ending-and-credits D3): loaded by `prepare`, freed by `dispose`, and any of the parts the
 * credits can play. Every `signal` aborts when the credits close.
 */
export interface CreditsScene {
  prepare(): Promise<void>;
  dispose(): void;
  /** Covers the screen before the first headline card. */
  prelude?(signal: AbortSignal): Promise<void>;
  /** The credits fade from the game to black over this many seconds before the prelude, instead of cutting in. */
  readonly fadeIn?: number;
  /** Plays between the last headline card and the roll (the Topside call). */
  afterCards?(signal: AbortSignal): Promise<void>;
  /** Interrupts the roll at `at` (0 to 1) of its travel. */
  midRoll?: { readonly at: number; play(signal: AbortSignal): Promise<void>; readonly lead?: { readonly seconds: number; cue(): void } } | undefined;
  /** Sound the scene keeps playing under the whole showing in place of a score (the office radio). */
  carry?: { start(fadeIn: number): void; fadeOut(seconds: number): void };
}

export interface CreditsRunDeps {
  /** The credits overlay (a lazy chunk). */
  load(): Promise<Pick<EndCredits, 'show'>>;
  /** An episode's credits (its `credits.json`, fetched lazily). */
  credits(episode: string): Promise<EpisodeCredits>;
  /** The roll after `episode` ran to its end (not closed early): the shell may offer the next episode (D7). */
  rollEnded?(episode: string): void;
  /**
   * The scene a `postCredits` id names, not yet prepared (a lazy chunk), or null for an id the shell does not know.
   * `sessionGone` resolves once no session holds `#game`.
   */
  evening?(): EveningResult | undefined;
  createScene(id: string, sessionGone: () => Promise<void>, evening?: EveningResult): Promise<CreditsScene | null>;
  menuMusic: Pick<MenuMusic, 'hold'>;
  /** The score the last session left behind, if any. */
  score(): Pick<ScorePlayer, 'playing' | 'fadeOutAll'> | null;
  /** That score is fading out and no session holds it: let go of it. */
  forgetScore(): void;
  inSession(): boolean;
  quitToTitle(): void;
  /** The shell's events: `game:mode` says when the title has been entered. */
  events: Pick<EventBus, 'on'>;
  /** Keep the title's background preparation waiting, so it stalls neither the scene's loading nor its frames. */
  holdPreparation(): () => void;
  /** The credits have closed. */
  closed(): void;
}

/** One showing of the credits: `episode` is whose (Episode 1 when absent); `fromSlice` is at the end of that episode. */
export interface CreditsShowOptions {
  instant?: boolean;
  fromSlice?: boolean;
  episode?: string;
}

export interface CreditsRun {
  /** Open the credits; resolves once they cover the screen (`EndCredits.show`). Never rejects. */
  show(opts?: CreditsShowOptions): Promise<void>;
  /** The last scene's score is playing under the credits, so entering the title must not stop it. */
  readonly carriesScore: boolean;
  /**
   * Build and prepare `episode`'s credits scene ahead of its end (D6). At most one is kept: preparing another
   * episode's frees the first.
   */
  prepare(episode: string): void;
  /** Start the sound `episode`'s scene carries under its credits, fading in over `seconds` (D5), preparing it if need be. */
  startCarry(episode: string, seconds: number): void;
  /** The session ended without reaching the credits: free the scene prepared for them, if any. */
  discard(): void;
}

/** A credits scene being made for one episode's credits. */
interface Slot {
  readonly episode: string;
  /** The scene, made but not necessarily prepared; null when the episode has none. Never rejects. */
  readonly ready: Promise<CreditsScene | null>;
  made: CreditsScene | null;
  disposed: boolean;
  /** Its carried sound has been asked to start. */
  carrying: boolean;
  dispose(): void;
  releasePreparation(): void;
}

export function createCreditsRun(deps: CreditsRunDeps): CreditsRun {
  let open = false;
  let carriesScore = false;
  let themeHeld = false;
  /** Prepared for an episode's end and not yet adopted by a showing (D6). */
  let prepared: Slot | null = null;

  const fadeScore = (): void => {
    if (!carriesScore) return;
    carriesScore = false;
    deps.score()?.fadeOutAll(CREDITS_SCORE_FADE);
    if (!deps.inSession()) deps.forgetScore();
  };
  const releaseTheme = (): void => {
    if (!themeHeld) return;
    themeHeld = false;
    deps.menuMusic.hold(false, CREDITS_SCORE_FADE);
  };

  /** Make `episode`'s credits scene (the one its `postCredits` names) and start preparing it at once. */
  function makeSlot(episode: string): Slot {
    const evening = episode === 'ep04' ? eveningResult(deps.evening?.()) : undefined;
    const release = deps.holdPreparation();
    let released = false;
    let releaseWait: (() => void) | undefined;
    let waiting: Promise<void> | undefined;
    const sessionGone = () => waiting ??= new Promise<void>(resolve => {
      if (!deps.inSession() || released) return resolve();
      const off = deps.events.on('game:mode', ({ mode }) => {
        if (mode === 'title' && !deps.inSession()) releaseWait?.();
      });
      releaseWait = () => {
        off();
        releaseWait = undefined;
        resolve();
      };
    });
    const slot: Slot = {
      episode,
      made: null,
      disposed: false,
      carrying: false,
      ready: deps
        .credits(episode)
        .then((data) => (data.postCredits ? deps.createScene(data.postCredits, sessionGone, evening) : null))
        .then((made) => {
          slot.made = made;
          if (!made) return null;
          if (slot.disposed) made.dispose();
          // A failure is reported by whatever plays it.
          else made.prepare().catch(() => undefined);
          return made;
        })
        .catch(() => null),
      releasePreparation: () => {
        if (released) return;
        released = true;
        release();
      },
      dispose: () => {
        slot.disposed = true;
        // Also silences a bass hit still ringing under the scroll, and the carried radio.
        slot.made?.dispose();
        releaseWait?.();
        slot.releasePreparation();
      },
    };
    return slot;
  }

  /** The scene prepared for `episode`'s credits, taken by the showing that plays it. */
  function adopt(episode: string): Slot | null {
    const slot = prepared;
    prepared = null;
    if (slot && slot.episode !== episode) {
      slot.dispose();
      return null;
    }
    return slot;
  }

  /**
   * Episode 1's way (post-credits-two-weeks-before D2): the scene is still being made when the credits open, so only its
   * `afterCards` is offered, and the score carried under the cards fades with the last one.
   */
  function afterCardsInterlude(slot: Slot): CreditsInterlude {
    let scoreSilent = Promise.resolve();
    return {
      lastCardOut: () => {
        if (!carriesScore) return;
        scoreSilent = new Promise((resolve) => setTimeout(resolve, CREDITS_SCORE_FADE * 1000));
        fadeScore();
      },
      play: async (signal) => {
        try {
          // The screen stays black until the score has gone: the scene opens on its card in silence.
          await scoreSilent;
          if (signal.aborted) return;
          const scene = await slot.ready;
          if (!scene?.afterCards) throw new Error('credits: no scene to play after the cards');
          await scene.afterCards(signal);
        } finally {
          // Played through or skipped as unplayable, the theme takes over. A close has seen to it already.
          if (!signal.aborted) {
            releaseTheme();
            slot.releasePreparation();
          }
        }
      },
    };
  }

  /** A scene staged after the roll (Episode 5's Tokyo): its `afterCards` once the roll is over; the credits then end. */
  const afterRollCoda = (slot: Slot) => async (signal: AbortSignal): Promise<void> => {
    const scene = await slot.ready;
    if (!scene?.afterCards) throw new Error('credits: no scene to play after the roll');
    await scene.afterCards(signal);
  };

  /** The parts of a scene already made, mapped onto the overlay's options (D3). */
  function sceneParts(slot: Slot, scene: CreditsScene, afterRoll: boolean): SceneParts {
    const parts: SceneParts = {};
    if (scene.prelude) parts.prelude = (signal) => scene.prelude!(signal);
    if (scene.prelude && scene.fadeIn) parts.fadeIn = scene.fadeIn;
    if (scene.afterCards && afterRoll) parts.coda = afterRollCoda(slot);
    else if (scene.afterCards) parts.interlude = afterCardsInterlude(slot);
    if (scene.midRoll) {
      const lead = scene.midRoll.lead;
      parts.midRoll = { at: scene.midRoll.at, play: (signal) => scene.midRoll!.play(signal), ...(lead ? { lead: { seconds: lead.seconds, cue: () => lead.cue() } } : {}) };
    }
    return parts;
  }

  const prepare = (episode: string): Slot => {
    if (prepared?.episode === episode && !prepared.disposed) return prepared;
    prepared?.dispose();
    return (prepared = makeSlot(episode));
  };

  return {
    get carriesScore() {
      return carriesScore;
    },
    prepare: (episode) => void prepare(episode),
    startCarry: (episode, seconds) => {
      // Once the credits have opened, the showing has seen to it.
      if (open) return;
      const slot = prepare(episode);
      if (slot.carrying) return;
      slot.carrying = true;
      void slot.ready.then((scene) => {
        if (!slot.disposed) scene?.carry?.start(seconds);
      });
    },
    discard: () => {
      prepared?.dispose();
      prepared = null;
    },
    show(opts = {}) {
      if (open) return Promise.resolve();
      open = true;
      const episode = opts.episode ?? 'ep01';
      const afterSlice = opts.instant === true || opts.fromSlice === true;
      // A scene prepared for this episode's end is played; one prepared for another is freed.
      const adopted = adopt(episode);
      const slot = opts.fromSlice ? (adopted ?? makeSlot(episode)) : null;
      if (!opts.fromSlice) adopted?.dispose();
      // A scene that carries its own sound never has a score under it (D5).
      carriesScore = afterSlice && !slot?.carrying && !slot?.made?.carry && deps.score()?.playing === true;
      // The theme stays silent under the carried score, and until the scene is over (or, carrying, until the close).
      if (carriesScore || slot) {
        themeHeld = true;
        deps.menuMusic.hold(true);
      }
      const end = (): void => {
        open = false;
        fadeScore();
        // The carried sound fades as the theme comes back, as Episode 1's score hands over to it.
        slot?.made?.carry?.fadeOut(CREDITS_SCORE_FADE);
        releaseTheme();
        slot?.dispose();
      };
      // A prepared scene is made by now (or about to be): the credits open with all its parts. Otherwise its parts
      // are not known yet, and only the scene after the cards is offered (Episode 1).
      const known = adopted ? adopted.ready : Promise.resolve(undefined);
      return Promise.all([deps.load(), deps.credits(episode), known])
        .then(([credits, data, scene]) => {
          const staging = creditsStaging(data.postCredits);
          let parts: SceneParts = {};
          if (slot && scene === undefined) parts = staging.afterRoll ? { coda: afterRollCoda(slot) } : { interlude: afterCardsInterlude(slot) };
          else if (slot && scene) {
            parts = sceneParts(slot, scene, staging.afterRoll === true);
            if (scene.carry) {
              // Its sound replaces any score: it never carries one, and its own starts now if the episode did not.
              fadeScore();
              if (!slot.carrying) {
                slot.carrying = true;
                scene.carry.start(CARRY_FADE_IN);
              }
            }
          }
          // A roll picture brings its own sound: any score fades under the cards, and the theme waits for the close.
          if (staging.roll) {
            fadeScore();
            if (!themeHeld) deps.menuMusic.hold(true);
            themeHeld = true;
          }
          return credits.show(
            (how) => {
              // The episode is over: closing its credits, even before they have covered the screen, ends the game at once,
              // so it is never seen again (end-credits spec). Before the score fades, so the session leaves it playing.
              if (afterSlice && deps.inSession()) deps.quitToTitle();
              end();
              deps.closed();
              // Only a roll that ran out leads on to the next episode; Escape goes to the main menu (D7).
              if (opts.fromSlice && how === 'ended') deps.rollEnded?.(episode);
            },
            {
              credits: data,
              ...(staging.roll ? { roll: staging.roll } : {}),
              ...(opts.instant !== undefined ? { instant: opts.instant } : {}),
              ...(opts.fromSlice !== undefined ? { fromSlice: opts.fromSlice } : {}),
              ...parts,
            },
          );
        })
        .catch((err: unknown) => {
          end();
          console.error('[credits]', err);
        });
    },
  };
}
