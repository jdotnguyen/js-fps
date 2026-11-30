/**
 * The end credits as the shell runs them (end-credits spec; openspec post-credits-two-weeks-before D2, D3, D10). From
 * the slice: the last scene's score carries under the headline cards and fades with the last one, the post-credits scene
 * plays between the cards and the scroll, and the menu theme comes in under the scroll. From the title menu: the credits
 * alone. This module sits in the entry chunk, so it only imports types.
 */
import type { MenuMusic } from '../audio/menuMusic.ts';
import type { ScorePlayer } from '../audio/scorePlayer.ts';
import type { TopsideCall } from '../cinematic/topsideCall.ts';
import type { EventBus } from '../core/events.ts';
import type { CreditsInterlude, EndCredits, EpisodeCredits } from '../ui/credits.ts';

/** Seconds the last scene's score takes to fade out, and the menu theme to fade in. */
export const CREDITS_SCORE_FADE = 3;

export type CreditsScene = Pick<TopsideCall, 'prepare' | 'play' | 'dispose'>;

export interface CreditsRunDeps {
  /** The credits overlay (a lazy chunk). */
  load(): Promise<Pick<EndCredits, 'show'>>;
  /** An episode's credits (its `credits.json`, fetched lazily). */
  credits(episode: string): Promise<EpisodeCredits>;
  /** The roll after `episode` ran to its end (not closed early): the shell may offer the next episode (D7). */
  rollEnded?(episode: string): void;
  /** The post-credits scene, not yet prepared (a lazy chunk). `sessionGone` resolves once no session holds `#game`. */
  createScene(sessionGone: () => Promise<void>): Promise<CreditsScene>;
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
}

export function createCreditsRun(deps: CreditsRunDeps): CreditsRun {
  let open = false;
  let carriesScore = false;
  let themeHeld = false;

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

  const sessionGone = (): Promise<void> =>
    new Promise((resolve) => {
      if (!deps.inSession()) return resolve();
      const off = deps.events.on('game:mode', ({ mode }) => {
        if (mode !== 'title' || deps.inSession()) return;
        off();
        resolve();
      });
    });

  /** The post-credits scene for one showing of the credits: prepared from now, played when the cards end. */
  function sliceScene(): { interlude: CreditsInterlude; dispose: () => void } {
    const releasePreparation = deps.holdPreparation();
    let scene: CreditsScene | null = null;
    let disposed = false;
    let scoreSilent = Promise.resolve();
    const ready = deps.createScene(sessionGone).then((made) => {
      scene = made;
      if (disposed) made.dispose();
      // A failure is reported by `play`.
      else made.prepare().catch(() => undefined);
      return made;
    });
    ready.catch(() => undefined);
    return {
      interlude: {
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
            await (await ready).play(signal);
          } finally {
            // Played through or skipped as unplayable, the theme takes over. A close has seen to it already.
            if (!signal.aborted) {
              releaseTheme();
              releasePreparation();
            }
          }
        },
      },
      dispose: () => {
        disposed = true;
        // Also silences a bass hit still ringing under the scroll.
        scene?.dispose();
        releasePreparation();
      },
    };
  }

  return {
    get carriesScore() {
      return carriesScore;
    },
    show(opts = {}) {
      if (open) return Promise.resolve();
      open = true;
      const afterSlice = opts.instant === true || opts.fromSlice === true;
      carriesScore = afterSlice && deps.score()?.playing === true;
      const scene = opts.fromSlice ? sliceScene() : null;
      // The theme stays silent under the carried score, and until the scene is over.
      if (carriesScore || scene) {
        themeHeld = true;
        deps.menuMusic.hold(true);
      }
      const end = (): void => {
        open = false;
        fadeScore();
        releaseTheme();
        scene?.dispose();
      };
      const episode = opts.episode ?? 'ep01';
      return Promise.all([deps.load(), deps.credits(episode)])
        .then(([credits, data]) =>
          credits.show(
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
              ...(opts.instant !== undefined ? { instant: opts.instant } : {}),
              ...(opts.fromSlice !== undefined ? { fromSlice: opts.fromSlice } : {}),
              ...(scene ? { interlude: scene.interlude } : {}),
            },
          ),
        )
        .catch((err: unknown) => {
          end();
          console.error('[credits]', err);
        });
    },
  };
}
