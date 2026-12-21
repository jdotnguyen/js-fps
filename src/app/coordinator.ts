import type { DifficultyId } from '../data/types/difficulty.ts';
import type { SaveData } from '../game/save.ts';
import type { MenuGameAdapter } from '../ui/menus/screens.ts';
import type { PlaySession, SessionIntent } from './session.ts';
import type { TitlePreload } from './titlePreload.ts';

/** A running cold open, as the shell made it (openspec intro-cold-open D6). */
export interface ColdOpenRun {
  /** `ended`: it played through to black. `skipped`: a full skip hold. */
  readonly ended: Promise<'ended' | 'skipped'>;
  /** Fade the overlay out (into the loading screen or the intro). */
  fadeOut(): Promise<void>;
  /** Remove it at once and release the menu music it held; safe to call again. */
  stop(): void;
}

export interface SessionLifecycleHost {
  showTitleBackdrop(): void;
  hideTitleBackdrop(): void;
  showTitleMenu(): void;
  hideMenu(): void;
  showLoading(title: string): void;
  /** Reset the loading screen for a load it does not show yet (under the cold open). */
  prepareLoading?(title: string): void;
  /** Show the loading screen at the progress it has reached (the cold open ended or was skipped first). */
  revealLoading?(): void;
  /** New Game from the title menu: the signal loss and the cold open, or null for none (a debug jump or scene URL). */
  startColdOpen?(preload: TitlePreload | null, episode: string | undefined): ColdOpenRun | null;
  hideLoading(): Promise<void>;
  showLoadError(message: string, onBack: () => void): void;
  setTitleMusic(): void;
  /** `preload` is what the title prepared for this load, or null (auto-load URLs, or no preparation). The session adopts what matches. */
  createSession(intent: SessionIntent, preload: TitlePreload | null): Promise<PlaySession>;
  /** A fresh holder for the title being entered, with its preparation started; null when nothing should be prepared. */
  createPreload?(): TitlePreload | null;
  /** An episode's starting level and whether New Game plays its cold open (its manifest; add-episode-select D2). */
  episode?(id: string): {
    level?: string | undefined;
    coldOpen?: boolean | undefined;
    additionalLevels?: readonly { level: string; cinematic?: string | undefined }[] | undefined;
  } | null;
}

/**
 * Coordinates the shell <-> play-session lifecycle: ensures only one load runs at a time,
 * disposes the active session completely on Quit to title, and recovers cleanly from load errors.
 */
export class SessionCoordinator {
  private session: PlaySession | null = null;
  private loading = false;
  private preload: TitlePreload | null = null;
  private readonly host: SessionLifecycleHost;

  constructor(host: SessionLifecycleHost) {
    this.host = host;
  }

  get active(): PlaySession | null {
    return this.session;
  }

  /** What the title currently holds for the next load; null while a session has it or none was made. */
  get currentPreload(): TitlePreload | null {
    return this.preload;
  }

  get isLoading(): boolean {
    return this.loading;
  }

  /** Arm title-preload without entering the title menu (e.g. while the splash plays before an auto-load). */
  armPreload(): void {
    this.preload?.dispose();
    this.preload = this.host.createPreload?.() ?? null;
  }

  /** Enter the lightweight non-WebGL title state, disposing any active session first. */
  enterTitle(): void {
    if (this.session) {
      const s = this.session;
      this.session = null;
      try {
        s.dispose();
      } catch (err) {
        // A half-torn-down session must not leave its last frame on screen: log it and carry on to the title.
        console.error('[session] dispose failed', err);
      }
    }
    // A new holder per title: nothing a disposed session adopted is ever reused (title-preload spec).
    this.preload?.dispose();
    this.preload = this.host.createPreload?.() ?? null;
    this.host.setTitleMusic();
    this.host.showTitleBackdrop();
    this.host.showTitleMenu();
  }

  /** A live session alone can advance. Keep the last playable checkpoint on disk until the new visit makes its own. */
  transitionLevel(game: PlaySession['game'], levelId: string): Promise<boolean> {
    if (this.loading || this.session?.game !== game || this.session.levelId === levelId) return Promise.resolve(false);
    const visit = this.host.episode?.(game.episode)?.additionalLevels?.find(v => v.level === levelId);
    if (!visit) return Promise.resolve(false);
    return this.start({ kind: 'transition', levelId, save: game.snapshot('auto'), cinematic: visit.cinematic ?? null });
  }

  /** Start a new game, load a save, or auto-launch a debug/sandbox session. */
  async start(intent: SessionIntent): Promise<boolean> {
    if (this.loading) return false;
    // Loading a save from the pause menu within the same already-loaded level restores immediately
    // once the destination's immediate gameplay audio is ready.
    if (intent.kind === 'load' && this.session && (this.session.levelId === null || this.session.levelId === intent.save.level)) {
      this.loading = true;
      try {
        await this.session.prepareLoad?.(intent.save);
        this.session.game.load(intent.save);
        return true;
      } finally {
        this.loading = false;
      }
    }

    this.loading = true;
    if (this.session) {
      const prev = this.session;
      this.session = null;
      prev.dispose();
    }

    const preload = this.preload;
    this.preload = null;
    // New Game from the menu: the cold open stands in for the loading screen, and the session waits behind it (D6). The
    // run hides the menu and backdrop itself, once its signal loss has torn them into static.
    const cold = intent.kind === 'newGame' && intent.coldOpen ? (this.host.startColdOpen?.(preload, intent.episode) ?? null) : null;
    if (!cold) {
      this.host.hideMenu();
      this.host.hideTitleBackdrop();
    }
    const title =
      intent.kind === 'load'
        ? `LOADING // ${(intent.save.location || 'SECTION 07').toUpperCase()}`
        : intent.kind === 'autoLoad' && intent.plan.levelParam
          ? `LOADING // ${intent.plan.levelParam.toUpperCase()}`
          : 'THALASSA // DEPLOYING';
    if (cold) this.host.prepareLoading?.(title);
    else this.host.showLoading(title);

    try {
      const loading = this.host.createSession(cold && intent.kind === 'newGame' ? { ...intent, held: true } : intent, preload);
      const next = cold ? await this.throughColdOpen(cold, loading) : await loading;
      this.session = next;
      this.loading = false;
      preload?.dispose(); // releases whatever the session did not adopt; adopted items are the session's now
      await this.host.hideLoading();
      // No cold open to hand off from, but the episode has an opening cinematic: the held session starts it now.
      if (!cold && next.opening) next.start?.();
      return true;
    } catch (err) {
      this.loading = false;
      cold?.stop();
      preload?.dispose();
      console.error('[session] failed to load', err);
      const message = err instanceof Error ? err.message : String(err);
      this.host.showLoadError(message, () => {
        void this.host.hideLoading().then(() => this.enterTitle());
      });
      return false;
    }
  }

  /**
   * The handoffs (cold-open spec): the session starts once the cold open is over. Played through with the session ready,
   * the cold open has already faded to black and the intro fades in from black. Skipped with it ready, the intro starts
   * and the cold open fades off it. Over (either way) before the load is done, the loading screen shows at the progress
   * reached and the session starts when ready. A failed load rejects at once: the caller stops the cold open.
   */
  private async throughColdOpen(cold: ColdOpenRun, loading: Promise<PlaySession>): Promise<PlaySession> {
    let ready: PlaySession | null = null;
    const loaded = loading.then((s) => (ready = s));
    const first = await Promise.race([cold.ended.then((how) => ({ how })), loaded.then(() => null)]);
    const how = first ? first.how : await cold.ended;
    const session = ready as PlaySession | null;
    if (session) {
      session.start?.();
      if (how === 'skipped') await cold.fadeOut();
      cold.stop();
      return session;
    }
    this.host.revealLoading?.();
    await cold.fadeOut();
    cold.stop();
    const s = await loading;
    s.start?.();
    return s;
  }

  /** Menu adapter exposed to `createMenus`, delegating title actions to `start` and pause actions to the active session. */
  menuAdapter(): MenuGameAdapter {
    const self = this;
    return {
      get slot() {
        return self.session?.game.slot ?? 0;
      },
      get difficulty(): DifficultyId {
        return self.session?.game.difficulty ?? 'standard';
      },
      get playTime() {
        return self.session?.game.playTime ?? 0;
      },
      get location() {
        return self.session?.game.location ?? '';
      },
      newGame(episode: string, slot: number, difficulty: DifficultyId) {
        // The episode's own level, and its cold open only when it has one (cold-open, session-loading specs).
        const e = self.host.episode?.(episode) ?? null;
        void self.start({ kind: 'newGame', episode, slot, difficulty, coldOpen: e ? e.coldOpen === true : true, ...(e?.level ? { levelParam: e.level } : {}) });
      },
      load(save: SaveData) {
        void self.start({ kind: 'load', save });
      },
      continueEpisode(save: SaveData) {
        // No cold open: that is the finished episode's (cold-open spec).
        if (save.next) void self.start({ kind: 'nextEpisode', save });
      },
      resume() {
        self.session?.game.resume();
      },
      setDifficulty(id: DifficultyId) {
        self.session?.game.setDifficulty(id);
      },
      manualSave() {
        self.session?.game.manualSave();
      },
      quitToTitle() {
        if (self.session) {
          self.session.game.quitToTitle();
        } else {
          self.enterTitle();
        }
      },
    };
  }
}
