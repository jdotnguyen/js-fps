import keymapJson from '../data/keymap.json';
import difficultyJson from '../data/difficulty.json';
import itemsJson from '../data/items.json';
import uiTextJson from '../data/dialogue/ui.json';
import scoresJson from '../data/scores.json';
import { validateKeymap } from '../data/types/keymap.ts';
import { validateDifficultyTable } from '../data/types/difficulty.ts';
import { validateItemTable } from '../data/types/items.ts';
import { validateUiText } from '../data/types/uiText.ts';
import { validateScoreTable } from '../data/types/scores.ts';
import { EventBus } from '../core/events.ts';
import { GamepadInput, gamepadUsed, startGamepadPolling } from '../core/gamepad.ts';
import type { MemProbe } from '../core/memProbe.ts';
import { SettingsStore, type Settings } from '../core/settings.ts';
import { persistentStore } from '../core/storage.ts';
import { ProfileStore } from '../game/profile.ts';
import { EPISODES, episodeAfter, loadEpisodeCredits } from './episodes.ts';
import { nextEpisodeScreen } from '../ui/menus/episodeScreens.ts';
import { validate } from '../core/validate.ts';
import { readDetailFlag } from '../actors/detailPass.ts';
import { AudioEngine, UI_SOUND_NAMES } from '../audio/engine.ts';
import { MenuMusic } from '../audio/menuMusic.ts';
import { applyBusVolumes } from '../audio/volume.ts';
import type { ScorePlayer } from '../audio/scorePlayer.ts';
import { SaveStore } from '../game/save.ts';
import { createMenus } from '../ui/menus/screens.ts';
import { TitleBackdrop2D } from '../ui/menus/titleBackdrop.ts';
import { LoadingScreen } from '../ui/loadingScreen.ts';
import type { EndCredits } from '../ui/credits.ts';
import { startSplash } from '../ui/splash.ts';
import { SessionCoordinator } from './coordinator.ts';
import { createCreditsRun } from './creditsRun.ts';
import { createCreditsScene, type CreditsSceneMakers } from './creditsScenes.ts';
import { runColdOpen } from './coldOpenRun.ts';
import type { ColdOpenRun } from './coordinator.ts';
import type { EpisodeManifest } from '../data/types/episode.ts';
import { keyLabel } from '../ui/hud/keyLabel.ts';
import '../ui/styles/coldOpen.css';
import { coldOpenFor } from './coldOpens.ts';
import type { PreparedColdOpenClips } from './coldOpenClips.ts';
import { DEFAULT_LEVEL, parseLaunchPlan } from './launch.ts';
import { IdleGate, TITLE_SLICE_MS } from './titleIdle.ts';
import { TitleArming } from './titleArming.ts';
import { ITEMS, realSharedLoaders } from './titlePrepare.ts';
import { probeGpuLimits } from '../render/gpuProbe.ts';

function el<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`index.html is missing ${selector}`);
  return found;
}

function showBootError(err: unknown): void {
  const box = document.querySelector<HTMLElement>('#boot-error');
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(err);
  if (!box) return;
  box.textContent = `The game could not start.\n\n${message}`;
  box.hidden = false;
}

/**
 * Fast shell-only application boot (session-loading spec):
 * initializes settings, saves, UI audio, MenuMusic, splash, 2D title backdrop, and `#menu`
 * with zero WebGL context and zero 3D/level downloads until the player starts/loads a session
 * (or opens a debug/sandbox auto-load URL).
 */
export async function bootApp(): Promise<void> {
  const splash = startSplash(document.querySelector<HTMLElement>('#splash'));
  const gamepad = new GamepadInput();
  let stopGamepad: (() => void) | undefined;
  try {
    const launch = parseLaunchPlan(location.search);
    readDetailFlag(location.search);

    const shellEvents = new EventBus();
    const settings = new SettingsStore(shellEvents);
    const keymap = validate(validateKeymap, keymapJson, 'data/keymap.json');
    const difficulties = validate(validateDifficultyTable, difficultyJson, 'data/difficulty.json');
    const itemTable = validate(validateItemTable, itemsJson, 'data/items.json');
    const uiText = validate(validateUiText, uiTextJson, 'data/dialogue/ui.json');
    const scores = validate(validateScoreTable, scoresJson, 'data/scores.json');

    // One store for the saves and the episode record, so a scratch session keeps both in the same memory (profile.ts).
    const playerStore = persistentStore(launch.scratch);
    const saves = new SaveStore(playerStore);
    const profile = new ProfileStore(playerStore);
    if (launch.scratch) {
      const badge = document.createElement('div');
      badge.textContent = 'SCRATCH SESSION · SAVES NOT KEPT';
      badge.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:30;font:11px monospace;letter-spacing:.08em;color:#9fd;opacity:.7;pointer-events:none;';
      document.body.appendChild(badge);
      console.info('[save] scratch session: saves and tutorial progress stay in memory');
    }

    const memProbe: MemProbe | null = launch.memprobe ? (await import('../core/memProbe.ts')).installMemProbe() : null;

    // `?vmlab` bypasses the shell and launches the viewmodel lab directly.
    if (launch.vmlab) {
      const prompt = document.querySelector<HTMLElement>('#prompt');
      if (prompt) prompt.hidden = true;
      document.querySelector<HTMLElement>('#ui')?.setAttribute('hidden', '');
      document.querySelector<HTMLElement>('#menu')?.setAttribute('hidden', '');
      const [{ createRenderer }, { runLab }] = await Promise.all([import('../render/renderer.ts'), import('../render/viewmodel/lab.ts')]);
      const renderer = createRenderer(el<HTMLCanvasElement>('#game'), settings.get());
      await runLab(renderer);
      return;
    }

    // Boot audio with UI sounds + MenuMusic only (no gameplay SFX synthesis or 140-file sample storm on title).
    // Two outputs (game-pause): `audio` carries the scene (and the splash) and is held while the game is frozen;
    // `menuAudio` carries the menu theme and interface sounds and is never held.
    const audio = new AudioEngine();
    const menuAudio = new AudioEngine();
    console.info(`[boot] UI sounds rendered in ${menuAudio.renderSounds(UI_SOUND_NAMES).toFixed(0)} ms`);
    void menuAudio.loadUiSamples();
    const applyShellVolume = (): void => {
      const s = settings.get();
      for (const engine of [audio, menuAudio]) {
        engine.setMasterVolume(s.masterVolume);
        applyBusVolumes(engine, s);
      }
    };
    applyShellVolume();

    splash.attachAudio(audio);
    const menuMusic = new MenuMusic(menuAudio, audio, 'title');
    menuMusic.start();
    const audioBytes = (): number => audio.decodedBytes() + menuAudio.decodedBytes() + menuMusic.decodedBytes();
    memProbe?.attach({ threeInfo: () => ({ geometries: 0, textures: 0 }), audioBytes });
    // Browsers start audio only from a gesture; the engine ignores this while it is held.
    const unlockAudio = (): void => {
      void audio.resume();
      void menuAudio.resume();
    };
    addEventListener('pointerdown', unlockAudio, { capture: true });
    addEventListener('keydown', unlockAudio, { capture: true });

    const backdrop = new TitleBackdrop2D(document.body, {
      reducedMotion: () => settings.get().reducedMotion,
      reducedFlashing: () => settings.get().reducedFlashing,
    });
    const loadingScreen = new LoadingScreen(document.body, {
      reducedMotion: () => settings.get().reducedMotion,
    });
    shellEvents.on('settings:changed', () => {
      if (!coordinator.active) applyShellVolume();
      backdrop.refresh();
      arming.qualityChanged(); // a new graphics quality discards what the title made for the old one
    });

    // End credits (lazy chunk).
    const menuRoot = el<HTMLElement>('#menu');
    let credits: EndCredits | null = null;
    let creditsLoad: Promise<EndCredits> | null = null;
    const loadCredits = (): Promise<EndCredits> =>
      (creditsLoad ??= Promise.all([import('../ui/credits.ts'), import('../ui/styles/credits.css')]).then(([{ EndCredits: Ctor }]) => {
        // Each showing brings its episode's credits (add-episode-select D11).
        credits = new Ctor(document.body, {
          reducedMotion: () => settings.get().reducedMotion,
          reducedFlashing: () => settings.get().reducedFlashing,
        });
        return credits;
      }).catch((e: unknown) => {
        creditsLoad = null; // try again the next time they are opened
        throw e;
      }));
    let activeScore: ScorePlayer | null = null;
    const idle = new IdleGate();
    const sceneReducedMotion = (): boolean => settings.get().reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The scenes episodes' credits name (ep02-ending-and-credits D3), each its own lazy chunk.
    const creditsScenes: CreditsSceneMakers = {
      kessler_call: async (sessionGone) => {
        const [{ createKesslerCall }] = await Promise.all([import('../cinematic/kesslerCall.ts'), import('../ui/styles/cinematic.css')]);
        const s = settings.get();
        return createKesslerCall({
          canvas: () => sessionGone().then(() => el<HTMLCanvasElement>('#game')),
          audio: { ctx: menuAudio.ctx, out: menuAudio.master, volumes: { voice: s.voiceVolume, music: s.musicVolume, sfx: s.sfxVolume } },
          quality: s.quality,
          reducedMotion: sceneReducedMotion,
          subtitles: () => settings.get().subtitles,
        });
      },
      topside_call: async (sessionGone) => {
        const [{ TopsideCall }] = await Promise.all([import('../cinematic/topsideCall.ts'), import('../ui/styles/cinematic.css')]);
        const s = settings.get();
        const call = new TopsideCall({
          // Looked up late: the session leaves a fresh `#game` behind when it goes.
          canvas: () => sessionGone().then(() => el<HTMLCanvasElement>('#game')),
          audio: { ctx: menuAudio.ctx, out: menuAudio.master, volumes: { voice: s.voiceVolume, music: s.musicVolume, sfx: s.sfxVolume } },
          quality: s.quality,
          reducedMotion: sceneReducedMotion,
          subtitles: () => settings.get().subtitles,
        });
        return { prepare: () => call.prepare(), afterCards: (signal) => call.play(signal), dispose: () => call.dispose() };
      },
      // Its own canvas in the credits overlay (D2), and the office radio on the menu engine's music bus (D5).
      security_room: async () => {
        const [{ createSecurityRoom }, overlay] = await Promise.all([import('../cinematic/securityRoomBrowser.ts'), loadCredits()]);
        return createSecurityRoom({
          parent: overlay.root,
          audio: { ctx: menuAudio.ctx, out: menuAudio.buses.music },
          // Heins's calls over the desk radio, and their captions (ep02-security-room-hails).
          voice: { ctx: menuAudio.ctx, out: menuAudio.buses.voice },
          // The station door heard a bar before the snap-cut.
          sfx: { ctx: menuAudio.ctx, out: menuAudio.buses.sfx },
          subtitles: () => settings.get().subtitles,
          quality: settings.get().quality,
          reducedMotion: sceneReducedMotion,
        });
      },
      surface_packets: async (sessionGone, evening) => {
        const [{ createSurfacePackets }, overlay] = await Promise.all([import('../cinematic/surfacePackets.ts'), loadCredits()]);
        return createSurfacePackets({
          sessionGone, evening,
          parent: overlay.root,
          ctx: menuAudio.ctx,
          voice: menuAudio.buses.voice,
          ambience: menuAudio.buses.ambience,
          baseUrl: import.meta.env.BASE_URL,
          reducedMotion: sceneReducedMotion,
        });
      },
      // Episode 3 carries the buoy through the roll. A radio answers on black.
      relay_buoy: async () => {
        const [{ createRelayBuoyScene }, overlay] = await Promise.all([import('../cinematic/relayBuoyScene.ts'), loadCredits()]);
        return createRelayBuoyScene({
          parent: overlay.root,
          audio: { ctx: menuAudio.ctx, out: menuAudio.buses.ambience, voice: menuAudio.buses.voice },
          subtitles: () => settings.get().subtitles,
          baseUrl: import.meta.env.BASE_URL,
          reducedMotion: sceneReducedMotion,
        });
      },
    };
    // The credits, with the slice's score and its post-credits scene (creditsRun.ts).
    const creditsRun = createCreditsRun({
      load: loadCredits,
      credits: loadEpisodeCredits,
      rollEnded: (finished) => offerNextEpisode(finished),
      evening: () => coordinator.active?.game.evening,
      createScene: (id, sessionGone, evening) => createCreditsScene(creditsScenes, id, sessionGone, evening),
      menuMusic,
      score: () => activeScore,
      forgetScore: () => void (activeScore = null),
      inSession: () => coordinator.active !== null,
      quitToTitle: () => coordinator.menuAdapter().quitToTitle(),
      events: shellEvents,
      holdPreparation: () => idle.hold(),
      closed: () => {
        if (!menuRoot.hidden) menuRoot.querySelector<HTMLElement>('[autofocus], button, input, select')?.focus();
      },
    });

    let coordinator!: SessionCoordinator;

    // What the title prepares for the first load (title-preload spec): armed on each title, held off the menu's back.
    // Work that cannot be cut into small steps (preparing the cast's body models) waits for the splash to end: nothing
    // animates on the title after it, so those stalls land where they are not seen.
    let splashOver!: () => void;
    const afterSplash = new Promise<void>((resolve) => (splashOver = resolve));
    const idleAfterSplash = async (): Promise<void> => {
      await afterSplash;
      await idle.wait();
    };
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) menuRoot.addEventListener(type, () => idle.touch(), { capture: true, passive: true });
    const autoLevel = launch.autoLoad?.levelParam;
    const autoIsStation = !autoLevel || (autoLevel !== 'demo' && autoLevel !== 'lab' && autoLevel !== 'corner');
    let pendingAutoLoad = launch.autoLoad !== null;
    const arming = new TitleArming({
      defaultLevel: autoIsStation && autoLevel ? autoLevel : DEFAULT_LEVEL,
      quality: () => settings.get().quality,
      probe: () => probeGpuLimits(),
      worldAllowed: !launch.checker && !launch.reducedGore && autoIsStation,
      current: () => coordinator.currentPreload,
      loaders: (preload, limits) => {
        const skipColdOpen = pendingAutoLoad;
        return realSharedLoaders({
          baseUrl: import.meta.env.BASE_URL,
          // The title prepares the call of the episode New Game starts first (the first playable one with a cold open);
          // direct auto-load URLs never run a cold open, while returning to the title later does.
          coldOpenClip: () => (skipColdOpen ? null : EPISODES.map((e) => (e.status === 'playable' ? coldOpenFor(e.id)?.clip : undefined)).find((c) => c !== undefined) ?? 'coldOpenCall'),
          physicsSetting: () => settings.get().physics,
          search: location.search,
          audio,
          menuAudio,
          yieldTo: idleAfterSplash,
          quality: () => preload.current.quality,
          world: () =>
            limits
              ? {
                  levelId: preload.current.levelId,
                  quality: preload.current.quality as Settings['quality'],
                  caps: { maxTextures: limits.maxTextures, maxFragmentUniforms: limits.maxFragmentUniforms },
                  itemTable,
                  uiText,
                  materials: () => preload.peek(ITEMS.materials),
                  yieldTo: idle.wait,
                  sliceMs: TITLE_SLICE_MS,
                }
              : null,
        });
      },
    });
    /**
     * A Coming soon entry's radio call, with no session (cold-open spec, openspec episode-radio-intros D7): the menu breaks
     * up and is suspended, the call plays over black, and `done` (the entry's screen, the menu back) runs under the overlay
     * as it fades. One call at a time: a request meanwhile is ignored.
     */
    let callRun: ColdOpenRun | null = null;
    const playCall = (episode: EpisodeManifest, done: () => void): void => {
      if (callRun) return;
      const spec = coldOpenFor(episode.id);
      if (!spec) return done();
      const clips = import('./coldOpenClips.ts').then(({ loadColdOpenClips }) => loadColdOpenClips((url) => menuAudio.decodeUrl(url), import.meta.env.BASE_URL, spec.clip));
      const run = (callRun = runColdOpen({
        spec,
        parent: document.body,
        menuRoot,
        hideMenu: () => menu.suspend(),
        hideBackdrop: () => backdrop.stop(),
        menuAudio,
        menuMusic,
        settings: () => settings.get(),
        skipKeys: keymap.skipCutscene,
        skipLabel: keyLabel(keymap.skipCutscene[0] ?? 'Space'),
        gamepad,
        clips,
      }));
      void run.ended.then(async () => {
        backdrop.start();
        done();
        await run.fadeOut();
        run.stop();
        callRun = null;
      });
    };
    // While one plays, the menu takes no key (the signal loss still shows it for a moment).
    menuRoot.addEventListener(
      'keydown',
      (e) => {
        if (!callRun) return;
        e.preventDefault();
        e.stopPropagation();
      },
      { capture: true },
    );
    const menu = createMenus(menuRoot, {
      game: {
        get slot() {
          return coordinator.menuAdapter().slot;
        },
        get difficulty() {
          return coordinator.menuAdapter().difficulty;
        },
        get playTime() {
          return coordinator.menuAdapter().playTime;
        },
        get location() {
          return coordinator.menuAdapter().location;
        },
        newGame: (episode, slot, difficulty) => coordinator.menuAdapter().newGame(episode, slot, difficulty),
        load: (save) => coordinator.menuAdapter().load(save),
        continueEpisode: (save) => coordinator.menuAdapter().continueEpisode(save),
        resume: () => coordinator.menuAdapter().resume(),
        setDifficulty: (id) => coordinator.menuAdapter().setDifficulty(id),
        manualSave: () => coordinator.menuAdapter().manualSave(),
        quitToTitle: () => coordinator.menuAdapter().quitToTitle(),
      },
      saves,
      settings,
      difficulties,
      events: shellEvents,
      resetTutorials: () => {
        if (coordinator.active) {
          coordinator.active.resetTutorials();
        } else {
          // Clear persisted tutorial profile directly when invoked from the title menu.
          void import('../ui/tutorials.ts').then(({ TutorialProfile }) => new TutorialProfile(persistentStore(launch.scratch)).clear());
        }
      },
      showCredits: (episode) => void creditsRun.show(episode ? { episode } : {}),
      episodes: EPISODES,
      profile,
      playCall,
    });

    /**
     * The roll after an episode ran out (episode-progression spec; D7): with the next episode playable and the slot's
     * end-of-episode autosave pointing at it, offer Continue / Main menu over the title. Otherwise the title shows, as now.
     */
    const offerNextEpisode = (finished: string): void => {
      const next = episodeAfter(finished);
      const end = saves.latest();
      if (!next || next.status !== 'playable' || !end || end.next !== next.id || coordinator.active) return;
      menu.push(nextEpisodeScreen(next, () => coordinator.menuAdapter().continueEpisode(end)));
    };

    coordinator = new SessionCoordinator({
      episode: (id) => EPISODES.find((e) => e.id === id) ?? null,
      showTitleBackdrop: () => backdrop.start(),
      hideTitleBackdrop: () => backdrop.stop(),
      showTitleMenu: () => shellEvents.emit('game:mode', { mode: 'title' }),
      hideMenu: () => menu.hide(),
      showLoading: (title) => loadingScreen.show(title),
      prepareLoading: (title) => loadingScreen.reset(title),
      revealLoading: () => loadingScreen.reveal(),
      // New Game from the menu (cold-open spec); never for a URL that jumps or runs a scene (a developer load).
      startColdOpen: (preload, episodeId) => {
        const spec = launch.autoLoad?.jump || launch.autoLoad?.seq ? null : coldOpenFor(episodeId ?? EPISODES[0]?.id ?? '');
        if (!spec) return null;
        // The title decoded the default episode's call; another episode's is decoded now (it waits on the signal loss).
        const prepared = preload?.peek<PreparedColdOpenClips | null>(ITEMS.coldOpenAudio) ?? null;
        const loadOwn = () => import('./coldOpenClips.ts').then(({ loadColdOpenClips }) => loadColdOpenClips((url) => menuAudio.decodeUrl(url), import.meta.env.BASE_URL, spec.clip));
        const clips = prepared ? prepared.then((c) => (c && c.clip === spec.clip ? c : loadOwn())) : loadOwn();
        return runColdOpen({
              spec,
              parent: document.body,
              menuRoot,
              hideMenu: () => menu.hide(),
              hideBackdrop: () => backdrop.stop(),
              menuAudio,
              menuMusic,
              settings: () => settings.get(),
              skipKeys: keymap.skipCutscene,
              skipLabel: keyLabel(keymap.skipCutscene[0] ?? 'Space'),
              gamepad,
              clips,
            });
      },
      hideLoading: () => loadingScreen.hide(),
      showLoadError: (msg, onBack) => {
        // A live visit may still own the shared canvas when its destination fails to load.
        if (document.pointerLockElement) document.exitPointerLock();
        loadingScreen.showError(msg, onBack);
      },
      createPreload: () => arming.create(),
      setTitleMusic: () => {
        if (!creditsRun.carriesScore) activeScore?.stopAll();
        menuMusic.setMode('title');
      },
      createSession: async (intent, preload) => {
        const { createPlaySession } = await import('./session.ts');
        return createPlaySession(
          {
            settings,
            saves,
            keymap,
            gamepad,
            difficulties,
            itemTable,
            uiText,
            scores,
            audio,
            menuAudio,
            audioBytes,
            menuMusic,
            shellEvents,
            memProbe,
            launch,
            loading: loadingScreen,
            showCredits: creditsRun.show,
            credits: creditsRun,
            profile,
            onQuitToTitle: () => coordinator.enterTitle(),
            onTransitionLevel: (game, levelId) => void coordinator.transitionLevel(game, levelId),
            setActiveScore: (s) => {
              if (activeScore && activeScore !== s) activeScore.stopAll();
              activeScore = s;
            },
            releaseActiveScore: (s) => {
              if (creditsRun.carriesScore && activeScore === s) return true;
              if (activeScore === s) activeScore = null;
              return false;
            },
          },
          intent,
          preload,
        );
      },
    });

    let controllerMenusReady = false;
    gamepad.onFrame((frame) => {
      if (credits?.visible) {
        if (frame.pressed.has('B')) {
          gamepad.quarantine();
          credits.hide();
        }
        return true;
      }
      if (!controllerMenusReady || !menu.visible || menuRoot.classList.contains('signal-loss')) return;
      if (gamepadUsed(frame)) idle.touch();
      if (frame.pressed.has('A') || frame.pressed.has('B') || frame.pressed.has('Menu')) gamepad.quarantine();
      if (frame.pressed.has('Menu') && coordinator.active?.game.mode === 'paused') coordinator.menuAdapter().resume();
      else menu.controller(frame);
      return true;
    });
    const usePointer = (): void => { gamepad.active = false; };
    const preferKeyboardInMenu = (): void => {
      if (menu.visible || coordinator.active?.game.mode === 'paused') usePointer();
    };
    addEventListener('pointerdown', usePointer, { capture: true });
    addEventListener('keydown', preferKeyboardInMenu, { capture: true });
    const stopPolling = startGamepadPolling(gamepad);
    stopGamepad = () => {
      stopPolling();
      removeEventListener('pointerdown', usePointer, { capture: true });
      removeEventListener('keydown', preferKeyboardInMenu, { capture: true });
    };

    // Menu UI hover / click / open sounds.
    const menuControl = (t: EventTarget | null): HTMLElement | null =>
      t instanceof Element ? t.closest<HTMLElement>('button:not([disabled]), select, input') : null;
    let lastMenuHover: HTMLElement | null = null;
    menuRoot.addEventListener('pointerover', (e) => {
      const c = menuControl(e.target);
      if (!c || c === lastMenuHover) return;
      lastMenuHover = c;
      if (menuAudio.hasSound('uiHover')) menuAudio.play('uiHover', { bus: 'ui', gain: 0.8, rate: 0.97 + Math.random() * 0.06 });
    });
    menuRoot.addEventListener('pointerout', (e) => {
      if (menuControl(e.target) === lastMenuHover && !menuControl(e.relatedTarget)) lastMenuHover = null;
    });
    menuRoot.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && menuControl(e.target) && menuAudio.hasSound('uiHover')) {
        menuAudio.play('uiHover', { bus: 'ui', gain: 0.8, rate: 0.97 + Math.random() * 0.06 });
      }
    });
    const playMenuOpen = (): void => {
      // Opened from gameplay, the visor engages instead (pause-transitions); the general sound stands in until its sample
      // is in.
      const visor = menu.entrance === 'visor' && menuAudio.hasSound('uiVisorEngage');
      try {
        if (visor) menuAudio.play('uiVisorEngage', { bus: 'ui', gain: 1, reverb: 0.1 });
        else menuAudio.play('uiMenuOpen', { bus: 'ui', gain: 0.8, reverb: 0.1 });
      } catch {
        /* sample not loaded (yet) */
      }
    };
    // Resuming from the pause menu or a save station. The map and terminal hid the menu, which forgot the entrance.
    shellEvents.on('game:mode', ({ mode, from }) => {
      if (from !== 'paused' || mode !== 'playing' || menu.entrance !== 'visor') return;
      // Quieter than the engage: the menu output is no longer dipped for the pause.
      if (menuAudio.hasSound('uiVisorDisengage')) menuAudio.play('uiVisorDisengage', { bus: 'ui', gain: 0.45, reverb: 0.1 });
    });
    let menuOpenPending = false;
    const onMenuShown = (): void => {
      if (credits?.open) return;
      if (menuAudio.ctx.state === 'running') playMenuOpen();
      else menuOpenPending = true;
    };
    new MutationObserver(() => {
      if (!menuRoot.hidden) onMenuShown();
    }).observe(menuRoot, { attributes: true, attributeFilter: ['hidden'] });
    const flushPendingMenuOpen = (): void => {
      if (!menuOpenPending) return;
      void menuAudio.resume().then(() => {
        if (!menuOpenPending) return;
        menuOpenPending = false;
        if (!menuRoot.hidden && !credits?.open) playMenuOpen();
      });
    };
    addEventListener('pointerdown', flushPendingMenuOpen, { capture: true, once: false });
    addEventListener('keydown', flushPendingMenuOpen, { capture: true, once: false });
    menuRoot.addEventListener('click', (e) => {
      if (menuControl(e.target)?.tagName === 'BUTTON' && menuAudio.hasSound('uiSelect')) {
        menuAudio.play('uiSelect', { bus: 'ui', gain: 0.65, reverb: 0.1 });
      }
    });

    // Expose shell booted state before finishing splash.
    if (launch.autoLoad) {
      // Dev/sandbox URL: arm preload during the splash, then launch session loading immediately after.
      coordinator.armPreload();
      pendingAutoLoad = false;
      await splash.finish();
      controllerMenusReady = true;
      splashOver();
      await coordinator.start({ kind: 'autoLoad', plan: launch.autoLoad });
    } else {
      coordinator.enterTitle();
      shellEvents.emit('game:booted', { at: performance.now() });
      await splash.finish();
      controllerMenusReady = true;
      splashOver();
    }
  } catch (err: unknown) {
    stopGamepad?.();
    splash.abort();
    showBootError(err);
  }
}
