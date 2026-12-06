/**
 * An episode's opening cinematic as the session runs it (opening-cinematic and session-loading specs; openspec
 * ep02-sub-descent-cinematic D1, D3). The session loads under the cold open as always; one extra loading stage makes the
 * scene, builds its sets off screen and warms them (`prepare`). When the cold open hands off, the session stays held
 * (paused, silent, no HUD), the scene plays on the session's own renderer, and then the session is released and fades in
 * from black. What only the cinematic loaded is freed when it ends, is skipped, or fails; nothing it does can stop the
 * session from starting.
 *
 * The run knows nothing of the scene beyond `OpeningScene` (the shared cinematic player's lifecycle), so it is tested
 * with fakes, and a scene joins by name in `OPENING_SCENES`.
 */
import type * as THREE from 'three';
import type { Settings } from '../core/settings.ts';

/** What a scene gives the run: the shared player's lifecycle (`src/cinematic/player.ts`). */
export interface OpeningScene {
  /** Load the assets, build the sets off screen and compile their programs. Rejects, freed, when it cannot. */
  prepare(): Promise<void>;
  /** Show it on the borrowed renderer; resolves when it has ended or the signal aborted (a skip). Rejects, freed, when it cannot play. */
  play(signal: AbortSignal): Promise<void>;
  /** Free everything the scene loaded. Safe at any time, and more than once. */
  dispose(): void;
}

/** What a scene is made from: the session's renderer, borrowed (the picture gives its state back), and the settings it follows. */
export interface OpeningDeps {
  renderer: THREE.WebGLRenderer;
  audio: { ctx: AudioContext; out: AudioNode; volumes: { voice: number; music: number; sfx: number } };
  quality: Settings['quality'];
  reducedMotion: () => boolean;
  /** Reduced flashing: a scene's flicker holds steady (sub-descent-scene, "The signal breaks up"). */
  reducedFlashing: () => boolean;
  subtitles: () => boolean;
}

export type OpeningFactory = (deps: OpeningDeps) => Promise<OpeningScene>;

/** The scenes an episode's `openingCinematic` can name. Each is a lazy chunk, so the title never loads one. */
export const OPENING_SCENES: Readonly<Record<string, OpeningFactory>> = {
  // Episode 2: Josh's call in the personnel sub (openspec ep02-sub-descent-cinematic).
  sub_descent: async (deps) => {
    const [{ SubDescent }] = await Promise.all([import('../cinematic/subDescent.ts'), import('../ui/styles/cinematic.css')]);
    return new SubDescent({ ...deps, parent: document.body });
  },
  // Episode 3: Giles & Okafor in the Main Stairwell (openspec ep03-opening-and-cold-open).
  main_stairwell: async (deps) => {
    const [{ MainStairwell }] = await Promise.all([import('../cinematic/mainStairwell.ts'), import('../ui/styles/cinematic.css')]);
    return new MainStairwell({ ...deps, parent: document.body });
  },
};

/**
 * The opening cinematic a load plays, or null (opening-cinematic spec, "It plays on New Game only"): only a new game from
 * the title menu, of an episode that names one. Continue, Load game, a restart after death (a load), Continue from the
 * credits and developer URLs (an auto-load) never play it.
 */
export function openingCinematicFor(
  intent: { kind: string; episode?: string | undefined },
  episode: (id: string) => { openingCinematic?: string | undefined } | null,
  defaultEpisode: string,
): string | null {
  if (intent.kind !== 'newGame') return null;
  return episode(intent.episode ?? defaultEpisode)?.openingCinematic ?? null;
}

export type OpeningOutcome = 'ended' | 'skipped' | 'dropped';

/** The player's way out, held the skip hold time (the same prompt as the cold open and the intro). */
export interface OpeningSkip {
  /** Start listening; `skip()` is called once, on a full hold. */
  arm(skip: () => void): void;
  /** Stop listening and remove the prompt. */
  disarm(): void;
}

export interface OpeningRunDeps {
  /** The episode's `openingCinematic` id. */
  id: string;
  factories?: Readonly<Record<string, OpeningFactory>>;
  deps: () => OpeningDeps;
  skip: OpeningSkip;
  /** A black layer over the picture, up before the scene starts and kept until `release` has drawn the game's first frame. */
  black: { raise(): void; fadeOut(seconds: number): Promise<void> };
  warn?: (message: string, error?: unknown) => void;
}

/** Seconds the game takes to fade in from black once the cinematic is over. */
export const FADE_INTO_PLAY = 1.2;

export class OpeningRun {
  private readonly d: OpeningRunDeps;
  private scene: OpeningScene | null = null;
  private state: 'new' | 'prepared' | 'playing' | 'done' = 'new';
  private readonly warn: (message: string, error?: unknown) => void;

  constructor(d: OpeningRunDeps) {
    this.d = d;
    this.warn = d.warn ?? ((m, e) => console.warn(m, e));
  }

  /** True while there is a prepared scene still to play. */
  get ready(): boolean {
    return this.state === 'prepared';
  }

  /**
   * The loading stage: make the scene and prepare it. A failure is logged and the cinematic dropped, with what it loaded
   * freed; the load still completes and the session then starts as if the episode had none.
   */
  async prepare(): Promise<boolean> {
    if (this.state !== 'new') return this.ready;
    const factory = (this.d.factories ?? OPENING_SCENES)[this.d.id];
    if (!factory) {
      this.drop(`[opening] no scene "${this.d.id}"; the episode starts without it`);
      return false;
    }
    try {
      this.scene = await factory(this.d.deps());
      await this.scene.prepare();
      this.state = 'prepared';
      return true;
    } catch (error) {
      this.drop(`[opening] "${this.d.id}" could not be prepared; the episode starts without it`, error);
      return false;
    }
  }

  /**
   * Play it from the handoff, and free it however it ends. Resolves once the scene is over and, for 'ended' and 'skipped',
   * the caller should release the session; `release` is called with the black still up and the fade into play follows.
   * Never rejects: a scene that cannot play is dropped, and the session starts.
   */
  async play(release: () => void): Promise<OpeningOutcome> {
    const scene = this.scene;
    if (this.state !== 'prepared' || !scene) {
      release();
      return 'dropped';
    }
    this.state = 'playing';
    this.d.black.raise();
    const abort = new AbortController();
    let skipped = false;
    this.d.skip.arm(() => {
      skipped = true;
      abort.abort();
    });
    let outcome: OpeningOutcome;
    try {
      await scene.play(abort.signal);
      outcome = skipped ? 'skipped' : 'ended';
    } catch (error) {
      this.warn(`[opening] "${this.d.id}" failed while playing; the episode starts`, error);
      outcome = 'dropped';
    } finally {
      this.d.skip.disarm();
    }
    this.free();
    // The game's first frame is drawn under the black, then the black fades off it.
    release();
    await this.d.black.fadeOut(FADE_INTO_PLAY);
    return outcome;
  }

  /** The session is going away (quit, a load error): stop and free whatever the cinematic holds. */
  dispose(): void {
    this.d.skip.disarm();
    this.free();
  }

  private drop(message: string, error?: unknown): void {
    this.warn(message, error);
    this.free();
  }

  private free(): void {
    this.state = 'done';
    const scene = this.scene;
    this.scene = null;
    try {
      scene?.dispose();
    } catch (error) {
      this.warn(`[opening] "${this.d.id}" did not free cleanly`, error);
    }
  }
}
